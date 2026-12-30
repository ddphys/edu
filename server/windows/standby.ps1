#requires -Version 7.0
[CmdletBinding()]
param([switch]$Loop)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference=$false
$root='D:\Codex-work\DDPHYS-Backend-Runtime'
$source='D:\DDPHYS-Modules'
$kit='C:\ProgramData\DDPHYS-Modules-Recovery'
$vault='C:\ProgramData\DDPHYS-Recovery'
$pg="$root\classroom\local-state\data"
$node="$root\node_modules\node-win-x64\bin\node.exe"
if ($PSScriptRoot -ne "$root\standby") { throw 'Установите фоновое копирование в рабочую папку.' }
foreach ($name in 'NODE_OPTIONS','NODE_PATH','DATABASE_URL','PGPASSWORD','PGSERVICE','NODE_USE_ENV_PROXY'){
    [Environment]::SetEnvironmentVariable($name,$null,'Process')
}
function Assert-FixedFolder([string]$Path) {
    $folder=Get-Item -LiteralPath $Path -Force
    if ((-not $folder.PSIsContainer) -or $folder.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Неверная папка' }
}
function Publish-Report([string]$Path,$Body) {
    $tmp=$Path+'.'+[Guid]::NewGuid().ToString('N')+'.partial'
    [IO.File]::WriteAllText($tmp,($Body|ConvertTo-Json -Depth 5 -Compress),[Text.UTF8Encoding]::new($false))
    [IO.File]::Move($tmp,$Path,$true)
}
function Save-Database {
    foreach ($dir in @("$root\classroom","$root\classroom\local-state",$pg,"$pg\global",$vault,"$vault\kit")) { Assert-FixedFolder $dir }
    $control="$pg\global\pg_control"
    $marker="$PSScriptRoot\idle.json"
    $day=[DateTime]::UtcNow.ToString('yyyy-MM-dd')
    $idle=-not (Test-Path -LiteralPath "$pg\postmaster.pid")
    $reuse=$false
    if ($idle -and (Test-Path -LiteralPath $marker)) {
        try {
            $old=Get-Content -LiteralPath $marker -Raw|ConvertFrom-Json
            $reuse=($old.format -eq 2 -and $old.day -eq $day -and $old.control -eq (Get-FileHash -LiteralPath $control).Hash -and
                $old.last -eq (Get-FileHash -LiteralPath "$vault\last.json").Hash -and
                (Test-Path -LiteralPath "$vault\archives\$($old.name)" -PathType Leaf))
        } catch { $reuse=$false }
    }
    if (-not $reuse) {
        $receipt=& "$PSHOME\pwsh.exe" -NonInteractive -NoProfile -File "$root\classroom\checkpoint.ps1" -Action Checkpoint 2>$null
        if ($LASTEXITCODE) { throw 'Копия класса не подтверждена' }
    }
    & "$vault\kit\node.exe" "$vault\kit\app\server\rescue.mjs" check *> $null
    if ($LASTEXITCODE) { throw 'Повреждена копия класса' }
    $last=Get-Content -LiteralPath "$vault\last.json" -Raw|ConvertFrom-Json
    if ($last.name -cnotmatch '^auto-[0-9]{13}-[a-f0-9]{24}\.ddphys$' -or
        -not (Test-Path -LiteralPath "$vault\archives\$($last.name)" -PathType Leaf)) { throw 'Нет подтверждённой копии' }
    if (-not $reuse -and $receipt -and -not (Test-Path -LiteralPath "$pg\postmaster.pid")) {
        $proof=$receipt | Select-Object -Last 1 | ConvertFrom-Json
        if ($proof.name -eq $last.name -and $proof.control -eq (Get-FileHash -LiteralPath $control).Hash -and
            $proof.last -eq (Get-FileHash -LiteralPath "$vault\last.json").Hash) {
            $proof | Add-Member -NotePropertyName format -NotePropertyValue 2
            Publish-Report $marker $proof
        }
    }
    return @{state=$(if ($reuse){'verified'}else{'checkpoint'});created=$last.created}
}
function Invoke-Standby {
    $status=@{checked=[DateTime]::UtcNow.ToString('o');postgres=@{state='failed'};modules=@{state='failed'}}
    try {
        foreach ($dir in @('C:\ProgramData','D:\Codex-work',$root,$PSScriptRoot)) { Assert-FixedFolder $dir }
        . "$PSScriptRoot\disk-number.ps1"
        Assert-DDPhysDisks
        try {
            Assert-FixedFolder $source
            Assert-FixedFolder $kit
            $json=& $node "$PSScriptRoot\collect.cjs"
            if ($LASTEXITCODE) { throw 'Проверьте копии модулей' }
            $status.modules=$json|ConvertFrom-Json -AsHashtable -Depth 5
            if ($status.modules.state -cnotin 'waiting','created','verified','degraded','failed' -or !$status.modules.checked) {
                throw 'Нет результата проверки модулей'
            }
        } catch { $status.modules=@{state='failed'} }
        try { $status.postgres=Save-Database } catch { $status.postgres=@{state='failed'} }
    } finally {
        try { $status.freeBytes=[IO.DriveInfo]::new('C').AvailableFreeSpace } catch {}
        $status.finished=[DateTime]::UtcNow.ToString('o')
        Publish-Report "$PSScriptRoot\status.json" $status
        # Publish the offline page after both independent jobs. A display failure
        # cannot prevent the backups or replace a failed result with a success.
        & $node "$PSScriptRoot\health.cjs"
        if ($LASTEXITCODE) { throw 'Не обновлена страница состояния копий.' }
    }
    if ($status.postgres.state -eq 'failed' -or $status.modules.state -in 'failed','degraded') { throw 'Посмотрите отчёт фонового копирования.' }
}
do {
    if (Test-Path -LiteralPath "$PSScriptRoot\disabled") { exit 0 }
    try {
        $lock=[IO.File]::Open("$PSScriptRoot\worker.lock",'OpenOrCreate','ReadWrite','None')
        try { Invoke-Standby } finally { $lock.Dispose() }
    } catch { if (-not $Loop) { exit 1 } }
    if ($Loop) { Start-Sleep -Seconds 600 }
} while ($Loop)
