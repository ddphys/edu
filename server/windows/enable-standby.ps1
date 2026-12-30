#requires -Version 7.0
[CmdletBinding()]
param([switch]$LoginShortcut,[switch]$Repair)
$ErrorActionPreference='Stop'
$worker='D:\Codex-work\DDPHYS-Backend-Runtime\standby'
$path="$worker\standby.ps1"
$task='DDPHYS - резервные копии'
$exe="$worker\powershell-7\pwsh.exe"
if (-not (Test-Path -LiteralPath $exe -PathType Leaf) -or ((Get-Item -LiteralPath "$worker\powershell-7").Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Проверьте локальную установку PowerShell 7.' }
$cli='-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$path+'"'
$user=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$startup=Join-Path ([Environment]::GetFolderPath('Startup')) ($task+'.lnk')
if (-not (Test-Path $path) -or (Get-FileHash $path).Hash -ne (Get-FileHash "$PSScriptRoot\standby.ps1").Hash) { throw 'Проверьте установку.' }
$last=Get-Content -LiteralPath "$worker\status.json" -Raw|ConvertFrom-Json
if ($last.postgres.state -notin 'verified','checkpoint' -or $last.modules.state -notin 'waiting','verified','created') { throw 'Сначала проверьте копирование.' }
$now=[DateTime]::UtcNow
if ([math]::Abs(($now-([DateTimeOffset]$last.finished).UtcDateTime).TotalMinutes) -gt 25) { throw 'Запустите проверку ещё раз.' }
$exists=Get-ScheduledTask -TaskName $task -TaskPath '\' -ErrorAction SilentlyContinue
if ((Test-Path -LiteralPath $startup) -or ($exists -and -not $Repair)) { throw 'Фоновое копирование уже настроено.' }
if ($Repair) {
    if ($LoginShortcut -or -not $exists -or $exists.State -eq 'Running' -or $exists.Actions.Count -ne 1 -or
        $exists.Actions[0].Arguments -cne $cli -or $exists.Actions[0].WorkingDirectory -ne $worker -or
        $exists.Principal.RunLevel -ne 'Limited' -or $exists.Principal.LogonType -ne 'Interactive') {
        throw 'Не удалось подтвердить принадлежность задания.'
    }
    $action=New-ScheduledTaskAction -Execute $exe -WorkingDirectory $worker -Argument $cli
    $null=Set-ScheduledTask -TaskName $task -TaskPath '\' -Action $action
    Start-ScheduledTask -TaskName $task -TaskPath '\'
}
elseif ($LoginShortcut) {
    $link=(New-Object -ComObject WScript.Shell).CreateShortcut($startup)
    $link.TargetPath=$exe
    $link.WorkingDirectory=$worker
    $link.Arguments=$cli+' -Loop'
    $link.Description='DDPHYS. Сохранение учебных работ на второй диск каждые 10 минут до выхода из Windows.'
    $link.Save()
    if (-not (Test-Path -LiteralPath $startup)) { throw 'Не удалось создать ярлык.' }
    $p=Start-Process -FilePath $exe -ArgumentList $link.Arguments -WorkingDirectory $worker -WindowStyle Hidden -PassThru
    Write-Output "Запуск при входе в Windows. Процесс $($p.Id)."
} else {
    $action=New-ScheduledTaskAction -Execute $exe -WorkingDirectory $worker -Argument $cli
    $triggers=@((New-ScheduledTaskTrigger -AtLogOn -User $user),(New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 10)))
    $principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
    $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 8)
    $null=Register-ScheduledTask -TaskName $task -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Description 'Проверка резервных копий класса и модулей DDPHYS на отдельном физическом диске при входе и каждые 10 минут.'
    Start-ScheduledTask -TaskName $task
}
$until=$now.AddSeconds(150)
while ([DateTime]::UtcNow -lt $until) {
    Start-Sleep -Seconds 2
    $check=Get-Content -LiteralPath "$worker\status.json" -Raw|ConvertFrom-Json
    if (([DateTimeOffset]$check.checked).UtcDateTime -lt $now) { continue }
    if ($check.postgres.state -notin 'checkpoint','verified' -or $check.modules.state -notin 'waiting','verified','created') { throw 'Первый проход выявил ошибку.' }
    Write-Output 'Новый запуск подтверждён.'
    if($check.modules.state -eq 'waiting'){Write-Output 'Модули ожидают первой передачи данных.'}
    return
}
throw 'Нет свежего отчёта планировщика.'
