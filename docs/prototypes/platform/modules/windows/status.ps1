#requires -Version 7.0
[CmdletBinding()]
param()

function Read-DDPhysReport([string]$Path) {
    try {
        $file = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
        if ($file.PSIsContainer -or $file.Length -gt 4096 -or $file.Attributes -band [IO.FileAttributes]::ReparsePoint) { return }
        for ($dir = $file.Directory; $dir; $dir = $dir.Parent) {
            if ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint) { return }
        }
        $data = ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($Path)) -AsHashtable -NoEnumerate -Depth 6 -ErrorAction Stop
        if ($data -is [Collections.IDictionary]) { return $data }
    } catch { return }
}

function Get-DDPhysSchedule([string]$Worker) {
    $name = 'DDPHYS - резервные копии'
    $schedule = @{ State = 'Unknown' }
    try {
        $schedule.Paused = Test-Path -LiteralPath "$Worker\disabled" -ErrorAction Stop
        $startup = [Environment]::GetFolderPath('Startup')
        if ($startup) { $schedule.Shortcut = Test-Path -LiteralPath "$startup\$name.lnk" -PathType Leaf -ErrorAction Stop }
    } catch {}
    try {
        $task = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction Stop -WarningAction SilentlyContinue
        $schedule.State = [string]$task.State
        $info = Get-ScheduledTaskInfo -TaskName $name -TaskPath '\' -ErrorAction Stop -WarningAction SilentlyContinue
        $schedule.LastRunTime = $info.LastRunTime
        $schedule.NextRunTime = $info.NextRunTime
        $schedule.LastTaskResult = $info.LastTaskResult
    } catch {
        if ($schedule.State -eq 'Unknown' -and $_.FullyQualifiedErrorId -like 'CmdletizationQuery_NotFound*') {
            $schedule.State = 'Missing'
        }
    }
    return $schedule
}

function ConvertTo-DDPhysTime($Value) {
    # PowerShell can deserialize ISO timestamps as DateTime or leave them as strings.
    if ($Value -is [datetime] -or $Value -is [datetimeoffset]) { return [datetimeoffset]$Value }
    if ($Value -isnot [string] -or $Value -cnotmatch '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|[+-]\d\d:\d\d)$') { return }
    $time = [datetimeoffset]::MinValue
    if ([datetimeoffset]::TryParse($Value, [cultureinfo]::InvariantCulture, 'None', [ref]$time)) { return $time }
}

function Format-DDPhysTime([datetimeoffset]$Time) {
    $Time.ToLocalTime().ToString('dd.MM.yyyy HH:mm', [cultureinfo]::InvariantCulture)
}

function Format-DDPhysCheck($Time, [datetimeoffset]$Now) {
    # Match the freshness window used by windows-link.js.
    if (!$Time) { return 'время проверки неизвестно, свежего подтверждения нет' }
    if ($Time -gt $Now.AddMinutes(5)) { return 'время проверки в будущем, проверьте часы' }
    $stamp = Format-DDPhysTime $Time
    if ($Time -lt $Now.AddMinutes(-25)) { return "$stamp · отчёт устарел, свежего подтверждения нет" }
    return $stamp
}

function Format-DDPhysCopy($Entry, $Checked, [datetimeoffset]$Now, [switch]$Classroom) {
    if ($Entry -is [array] -or $Entry.state -isnot [string]) { return 'нет данных о проверке' }
    if ($Entry.state -ceq 'failed') { return 'ошибка копирования или проверки' }
    if ($Classroom) {
        if ($Entry.state -cnotin 'verified','checkpoint') { return 'результат проверки неизвестен' }
        $date = ConvertTo-DDPhysTime $Entry.created
        $label = 'копия от'
    } else {
        if ($Entry.state -ceq 'waiting') { return 'ожидание первой передачи из браузера, на момент проверки копии не было' }
        if ($Entry.state -ceq 'degraded') { return 'часть архивов не прошла проверку' }
        if ($Entry.state -cnotin 'verified','created') { return 'результат проверки неизвестен' }
        $date = ConvertTo-DDPhysTime $Entry.date
        $label = 'данные от'
    }
    if (!$Checked -or !$date -or $date -gt $Checked.AddMinutes(5)) { return 'нет достоверного времени проверки или копии' }
    if ($Checked -lt $Now.AddMinutes(-25)) { return "последняя успешная проверка по старому отчёту, $label $(Format-DDPhysTime $date)" }
    return "проверка прошла успешно, $label $(Format-DDPhysTime $date)"
}

function Format-DDPhysStatus($Report, $Modules, $Task, [datetimeoffset]$Now) {
    "Резервные копии DDPHYS · местное время $(Format-DDPhysTime $Now)"
    if ($Task.Paused) { 'Фоновое копирование отключено.' }
    if ($Task.Shortcut) { 'Есть ярлык запуска при входе в Windows. Работу подтверждают только отчёты.' }
    $state = switch ($Task.State) {
        'Running'  { 'выполняется' }
        'Ready'    { 'готово к запуску' }
        'Queued'   { 'в очереди' }
        'Disabled' { 'отключено' }
        'Missing'  { 'не найдено' }
        default    { 'состояние неизвестно' }
    }
    "Задание Windows · $state"
    $last = ConvertTo-DDPhysTime $Task.LastRunTime
    $next = ConvertTo-DDPhysTime $Task.NextRunTime
    if ($Task.LastTaskResult -eq 0x41303) {
        'Задание ещё не запускалось.'
    } elseif ($last -and $last.Year -ge 2000) {
        $result = switch ($Task.LastTaskResult) {
            0       { 'завершено без ошибки' }
            0x41301 { 'выполняется' }
            default { 'успешное завершение не подтверждено' }
        }
        "Последний запуск · $(Format-DDPhysTime $last) · $result"
    }
    if ($next -and $next -gt $Now -and $Task.State -ne 'Disabled' -and !$Task.Paused) {
        "Следующий запуск по расписанию · $(Format-DDPhysTime $next)"
    }

    $start = ConvertTo-DDPhysTime $Report.checked
    $end = ConvertTo-DDPhysTime $Report.finished
    $check = ConvertTo-DDPhysTime $Modules.checked
    if (!$start -or !$end -or $end -lt $start) { $end = $null }
    if (!$Report) { 'Общий отчёт недоступен или повреждён.' }
    else { "Общая проверка · $(Format-DDPhysCheck $end $Now)" }
    if ($end -gt $Now.AddMinutes(5)) { $end = $null }
    "База класса · $(Format-DDPhysCopy $Report.postgres $end $Now -Classroom)"

    # collect.cjs publishes first. Do not merge reports from different runs.
    if (!$Modules) { 'Отчёт модулей недоступен или повреждён.' }
    else { "Проверка модулей · $(Format-DDPhysCheck $check $Now)" }
    if ($check -gt $Now.AddMinutes(5)) { $check = $null }
    $summary = Format-DDPhysCopy $Report.modules $end $Now
    $detail = Format-DDPhysCopy $Modules $check $Now
    $sameRun = $end -and $check -and $check -ge $start -and $check -le $end -and
        $Report.modules.state -is [string] -and $Report.modules.state -ceq $Modules.state -and
        (ConvertTo-DDPhysTime $Report.modules.date) -eq (ConvertTo-DDPhysTime $Modules.date) -and
        $summary -ceq $detail
    if ($Report -and !$sameRun) {
        "Модули по общему отчёту · $summary"
        if ($Modules) { 'Отчёты о модулях расходятся или относятся к разным проверкам.' }
    }
    if ($Modules) { "Модули · $detail" }
}

# Dot-sourcing exposes the formatter for in-memory tests without reading Windows state.
if ($MyInvocation.InvocationName -eq '.') { return }
$worker = 'D:\Codex-work\DDPHYS-Backend-Runtime\standby'
$report = Read-DDPhysReport "$worker\status.json"
$modules = Read-DDPhysReport 'D:\DDPHYS-Modules\status.json'
$task = Get-DDPhysSchedule $worker
Format-DDPhysStatus $report $modules $task ([datetimeoffset]::Now)
