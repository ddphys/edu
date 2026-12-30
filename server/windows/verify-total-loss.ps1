# Isolated verification. Never run the exercise on an existing classroom.
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
$r='D:\Codex-work\DDPHYS-Backend-Runtime'
$b='D:\Codex-work\DDPHYS-Backend'
$ps="$PSHOME\pwsh.exe"
$node=(Get-Command node.exe).Source
$worker=@{}
$trial='loss-'+[guid]::NewGuid().ToString('N')
$project="$r\backup-test\$trial"
$state="$project\local-state"
$signals="$project\signals"
$env:DDPHYS_LOSS_DIR=$signals
$env:LOSS_HTTP_PORT='48109'
function Assert-Trial {
    if($trial -cnotmatch '^loss-[0-9a-f]{32}$' -or $project -cne "D:\Codex-work\DDPHYS-Backend-Runtime\backup-test\$trial" -or
       (Resolve-Path -LiteralPath $project).ProviderPath -ne $project -or
       (Get-Content -LiteralPath "$project\.test" -Raw).Trim() -cne "disposable-$trial-$PID"){throw 'Unrecognized fixture'}
    foreach($folder in @('D:\Codex-work',$r,"$r\backup-test",$project)){
        if((Get-Item -LiteralPath $folder -Force).Attributes -band 0x400){throw 'Unexpected directory link'}
    }
}
function Confirm-Stopped {
    Assert-Trial
    if((Test-Path -LiteralPath "$state\data\postmaster.pid") -or (Test-Path -LiteralPath "$state\api.json") -or
      ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()|Where-Object Port -In 55461,48109)){
      throw 'Disposable test still active'
    }
}
function Run-Backup {
    & $ps -NoProfile -NonInteractive -File "$project\backup.ps1"
    if($LASTEXITCODE){throw 'Copy failed'}
}
function Check-Refusal([string]$file,[string[]]$parameters){
    & $ps -NoProfile -NonInteractive -File "$project\$file" @parameters *> $null
    if($LASTEXITCODE -eq 0){throw "Expected rejection in $file"}
}
if(Test-Path -LiteralPath $project){throw 'Unexpected existing fixture'}
foreach($folder in @('D:\Codex-work',$r,"$r\backup-test")){
    if((Get-Item -LiteralPath $folder -Force).Attributes -band 0x400){throw 'Unexpected directory link'}
}
New-Item -ItemType Directory -Path $project|Out-Null
New-Item -ItemType Directory -Path $signals|Out-Null
Set-Content -LiteralPath "$project\.test" -Encoding Ascii -Value "disposable-$trial-$PID"
Confirm-Stopped
Write-Host "Trial $trial"
foreach($script in 'classroom.ps1','backup.ps1','inspect-backup.ps1','restore.ps1','restore-menu.ps1'){
    $body=[IO.File]::ReadAllText("$r\classroom\$script")
    $body=$body.Replace("D:\Codex-work\DDPHYS-Backend-Runtime\classroom",$project).Replace('55437','55461').Replace('4317','48109')
    $body=$body.Replace('$runtime = Split-Path -Parent $PSScriptRoot','$runtime = ''D:\Codex-work\DDPHYS-Backend-Runtime''')
    [IO.File]::WriteAllText("$project\$script",$body,[Text.UTF8Encoding]::new($false))
}
try {
    & "$project\classroom.ps1" -Action WithDb -Verify {
        $worker.process=Start-Process -FilePath $node -ArgumentList 'server/test/loss.check.mjs' -WorkingDirectory $b -PassThru -WindowStyle Hidden -RedirectStandardOutput "$project\out.log" -RedirectStandardError "$project\err.log"
    }
    $lossProcess=$worker.process
    if(!$lossProcess){throw 'Could not track test worker'}
    $until=(Get-Date).AddMinutes(4)
    while(!(Test-Path -LiteralPath "$signals\ready") -and !$lossProcess.HasExited -and (Get-Date) -lt $until){Start-Sleep -Milliseconds 400}
    if(!(Test-Path -LiteralPath "$signals\ready")){throw 'Seed failed'}
    & "$project\classroom.ps1" -Action Stop
    Confirm-Stopped
    Run-Backup
    $first=Get-ChildItem -LiteralPath "$project\backups" -Directory|Select-Object -First 1
    & $ps -NoProfile -NonInteractive -File "$project\inspect-backup.ps1" -Path $first.FullName
    if($LASTEXITCODE){throw 'Backup validation failed'}
    Check-Refusal 'restore.ps1' @('-BackupName',$first.Name)
    Write-Host 'Existing data overwrite refused'
    Run-Backup
    $bad=Get-ChildItem -LiteralPath "$project\backups" -Directory|Where-Object Name -NE $first.Name|Select-Object -First 1
    if(!$bad -or $bad.Parent.FullName -ne "$project\backups"){throw 'Second copy missing'}
    [IO.File]::AppendAllText("$($bad.FullName)\data\postgresql.conf",'# damaged test copy')
    Check-Refusal 'inspect-backup.ps1' @('-Path',$bad.FullName)
    Confirm-Stopped
    # Remove only an owned disposable fixture, after the backup passed an independent inspection.
    $validated=(Resolve-Path -LiteralPath $state).ProviderPath
    if($validated -cne "D:\Codex-work\DDPHYS-Backend-Runtime\backup-test\$trial\local-state" -or
       (Get-Item -LiteralPath $state -Force).Attributes -band 0x400 -or
       (Get-ChildItem -LiteralPath $state -Recurse -Force -Attributes ReparsePoint) -or
       (Get-Content -LiteralPath "$state\data\.classroom" -Raw).Trim() -ne 'DDPHYS classroom v1' -or
       !(Select-String -LiteralPath "$state\data\postgresql.conf" -Pattern '^port = 55461$' -Quiet)){throw 'Unsafe fixture target'}
    Remove-Item -LiteralPath $validated -Recurse -Force
    if(Test-Path -LiteralPath $state){throw 'Partial fixture loss'}
    Write-Host 'Verified total loss of test cluster including local credential.'
    Check-Refusal 'classroom.ps1' @('-Action','Start')
    if(Test-Path -LiteralPath "$state\data"){throw 'Silent initialization'}
    Write-Host 'Silent empty replacement refused'
    Check-Refusal 'restore.ps1' @('-BackupName',$bad.Name)
    if(Test-Path -LiteralPath "$state\data"){throw 'Damaged copy promoted'}
    Write-Host 'Damaged backup refused'
    $ordered = @(Get-ChildItem -LiteralPath "$project\backups" -Directory | Sort-Object Name -Descending)
    $copyNumber = [Array]::IndexOf($ordered.FullName, $first.FullName)+1
    if (!$copyNumber) { throw 'Backup not found in menu' }
    "$copyNumber" | & $ps -NoProfile -File "$project\restore-menu.ps1" -Mode Verify
    if($LASTEXITCODE){throw 'Selection failed'}
    "$copyNumber", '1' | & $ps -NoProfile -File "$project\restore-menu.ps1" -Mode Restore
    if($LASTEXITCODE -or !(Test-Path -LiteralPath "$state\restore-pending")){throw 'Restore failed'}
    & "$project\classroom.ps1" -Action WithDb -Verify {
        Set-Content -LiteralPath "$signals\restored" -Value 'source removed, backup restored' -Encoding ascii
        if(!$worker.process.WaitForExit(200000) -or $worker.process.ExitCode){throw 'Data verification failed'}
    }
    & "$project\classroom.ps1" -Action Start
    $status = Invoke-RestMethod -Uri 'http://127.0.0.1:48109/api/classroom/status' -TimeoutSec 15 -NoProxy
    if ($status.setup -ne $false -or $null -ne $status.user -or (Test-Path -LiteralPath "$state\restore-pending")) {throw 'Startup after restore failed'}
    Write-Host 'PASS restored from backup with source absent, original launcher found existing accounts'
} finally {
    if($lossProcess -and !$lossProcess.HasExited -and $lossProcess.Path -eq $node){Stop-Process -InputObject $lossProcess}
    Assert-Trial
    & "$project\classroom.ps1" -Action Stop
    Get-Content -LiteralPath "$project\out.log" -ErrorAction SilentlyContinue
    Get-Content -LiteralPath "$project\err.log" -ErrorAction SilentlyContinue | Select-Object -First 15
}
