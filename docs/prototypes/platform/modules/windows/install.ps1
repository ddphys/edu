#requires -Version 7.0
[CmdletBinding()]
param([switch]$Refresh)
$ErrorActionPreference='Stop'
$runtime='D:\Codex-work\DDPHYS-Backend-Runtime'
$backend='D:\Codex-work\DDPHYS-Backend\server\windows'
$module=Split-Path -Parent $PSScriptRoot
$work="$runtime\standby"
$node="$runtime\node_modules\node-win-x64\bin\node.exe"
$c='C:\ProgramData\DDPHYS-Modules-Recovery'
$d='D:\DDPHYS-Modules'
$login=[Security.Principal.WindowsIdentity]::GetCurrent().User
. "$backend\disk-number.ps1"
Assert-DDPhysDisks
if ((Get-PSDrive C).Free -lt 3GB -or [IO.DriveInfo]::new('C').DriveFormat -ne 'NTFS') { throw 'Проверьте диски.' }
foreach ($path in @('C:\ProgramData','D:\Codex-work',$runtime,"$runtime\classroom",$backend,$PSScriptRoot)) {
    if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Ссылка на другую папку.' }
}
$acl=[Security.AccessControl.DirectorySecurity]::new()
$acl.SetOwner($login)
$acl.SetAccessRuleProtection($true,$false)
foreach($id in @($login,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($id,'FullControl','ContainerInherit, ObjectInherit','None','Allow'))
}
foreach ($path in @($work,$c,$d)){
    if ($Refresh) {
        if (-not (Test-Path -LiteralPath $path -PathType Container)) { throw 'Установка не найдена.' }
    } elseif (Test-Path -LiteralPath $path) { throw 'Повторная инициализация запрещена.' }
}
foreach ($path in @($work,$c,$d)){
    if (-not $Refresh) { $null=[IO.FileSystemAclExtensions]::CreateDirectory($acl,$path) }
    $actual=Get-Acl -LiteralPath $path
    if (((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $actual.AreAccessRulesProtected -or
        $actual.GetSecurityDescriptorSddlForm('Access') -ne $acl.GetSecurityDescriptorSddlForm('Access')) { throw 'Права на папку не подтверждены.' }
}
if(-not $Refresh) {
    & $node -e 'require(process.argv[1]).initialize(process.argv[2],process.argv[3])' "$PSScriptRoot\store.cjs" $c $d
    if($LASTEXITCODE){ throw 'Ошибка инициализации. Повторно хранилище не создавайте.' }
    $null=New-Item -ItemType Directory -Path "$c\modules"
}
if(-not (Test-Path "$c\recovery.key") -or -not (Test-Path "$d\channel.json")){throw 'Остановлено. Проверьте ключ и канал.'}
function Install-Asset($Source,$Target) {
    if ((Get-Item -LiteralPath $Source).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Ссылка.' }
    $stage=$Target+'.'+[Guid]::NewGuid().ToString('N')+'.tmp'
    Copy-Item -LiteralPath $Source -Destination $stage
    if ((Get-FileHash -LiteralPath $Source).Hash -ne (Get-FileHash -LiteralPath $stage).Hash) { throw 'Ошибка копирования файла.' }
    [IO.File]::Move($stage,$Target,$true)
}
$lock=[IO.File]::Open("$work\worker.lock",'OpenOrCreate','ReadWrite','None')
try {
if (-not (Test-Path -LiteralPath "$work\powershell-7")) {
    if ((Get-PSDrive D).Free -lt 3GB -or (Get-ChildItem $PSHOME -Recurse -Force -Attributes ReparsePoint)) { throw 'Проверьте установку PowerShell.' }
    $null=New-Item -ItemType Directory -Path "$work\powershell-7"
    foreach($item in Get-ChildItem $PSHOME -Force){Copy-Item -LiteralPath $item.FullName -Destination "$work\powershell-7" -Recurse}
}
if (-not (Test-Path -LiteralPath "$work\powershell-7\pwsh.exe")) { throw 'PowerShell не установлен.' }
Install-Asset "$backend\classroom\classroom.ps1" "$runtime\classroom\checkpoint.ps1"
Install-Asset "$backend\health.cjs" "$work\health.cjs"
Install-Asset "$backend\health.css" "$work\health.css"
Install-Asset "$backend\disk-number.ps1" "$work\disk-number.ps1"
Install-Asset "$PSScriptRoot\collect.cjs" "$work\collect.cjs"
Install-Asset "$PSScriptRoot\store.cjs" "$work\store.cjs"
Install-Asset "$PSScriptRoot\store.cjs" "$c\store.cjs"
Install-Asset "$backend\standby.ps1" "$work\standby.ps1"
if(-not (Test-Path -LiteralPath "$c\node.exe") -or (Get-FileHash -LiteralPath "$c\node.exe").Hash -ne (Get-FileHash -LiteralPath $node).Hash){Install-Asset $node "$c\node.exe"}
Install-Asset "$PSScriptRoot\status.ps1" "$work\status.ps1"
Install-Asset "$PSScriptRoot\howto.html" "$c\Памятка преподавателю.html"
@('@echo off','setlocal','chcp 65001 >nul','"%~dp0powershell-7\pwsh.exe" -NoProfile -NonInteractive -File "%~dp0status.ps1"','pause')|Set-Content -LiteralPath "$work\Проверить состояние.cmd" -Encoding Ascii
foreach($file in @('index.html','guide.html')){Install-Asset "$module\$file" "$c\modules\$file"}
Install-Asset "$module\..\index.html" "$c\index.html"
Install-Asset "$PSScriptRoot\recovery.md" "$c\Как вернуть модули.txt"
@('@echo off','setlocal','chcp 65001 >nul','set "NODE_OPTIONS="','set "NODE_PATH="','cd /d "%~dp0" || exit /b 1','"%~dp0node.exe" "%~dp0store.cjs"','pause')|Set-Content -LiteralPath "$c\Восстановить модули.cmd" -Encoding Ascii
@('@echo off','setlocal','chcp 65001 >nul','set "NODE_OPTIONS="','set "NODE_PATH="','cd /d "%~dp0" || exit /b 1','"%~dp0node.exe" "%~dp0store.cjs" --audit','set "rc=%errorlevel%"','pause','exit /b %rc%')|Set-Content -LiteralPath "$c\Проверить модули.cmd" -Encoding Ascii
Write-Output 'Хранилище и второй комплект программы установлены. Ключ не зависит от профиля Windows.'
} finally { $lock.Dispose() }
