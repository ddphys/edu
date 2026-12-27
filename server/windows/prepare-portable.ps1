[CmdletBinding()]
param([switch]$Drill)
$ErrorActionPreference = 'Stop'
$backend = (Resolve-Path "$PSScriptRoot\..\..").Path
$runtime = 'D:\Codex-work\DDPHYS-Backend-Runtime'
$root = if ($Drill) { 'C:\ProgramData\DDPHYS-Drill-' + [Guid]::NewGuid().ToString('N') } else { 'C:\ProgramData\DDPHYS-Recovery' }
if ($backend -ne 'D:\Codex-work\DDPHYS-Backend' -or (Test-Path -LiteralPath $root)) { throw 'Unexpected checkout or destination already exists' }
if ((Get-Partition -DriveLetter C).DiskNumber -eq (Get-Partition -DriveLetter D).DiskNumber) { throw 'Separate physical disks required' }
if ((Get-Volume -DriveLetter C).FileSystem -ne 'NTFS' -or (Get-PSDrive C).Free -lt 3GB) { throw 'Insufficient space or missing NTFS permissions' }
foreach ($path in @('C:\ProgramData', 'D:\Codex-work', $backend, $runtime, "$runtime\classroom", "$runtime\classroom\local-state")) {
    if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected redirected directory' }
}
$owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetOwner($owner)
$acl.SetAccessRuleProtection($true, $false)
foreach ($sid in @($owner, [Security.Principal.SecurityIdentifier]::new('S-1-5-18'), [Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))) {
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
        $sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
}
if ($PSVersionTable.PSEdition -eq 'Desktop') {
    $null = [IO.Directory]::CreateDirectory($root, $acl)
} else {
    $null = [IO.FileSystemAclExtensions]::CreateDirectory($acl, $root)
}
$actual = Get-Acl -LiteralPath $root
if (-not $actual.AreAccessRulesProtected -or $actual.GetSecurityDescriptorSddlForm('Access') -ne $acl.GetSecurityDescriptorSddlForm('Access')) { throw 'Unexpected access list' }
if (Get-ChildItem -LiteralPath $root -Force) { throw 'Destination not empty' }
$kit = "$root\kit"
$app = "$kit\app"
foreach ($path in 'keys','archives','temp','kit\app\server\classroom','kit\app\scripts','kit\app\node_modules','kit\app\public\content\courses') {
    $null = New-Item -ItemType Directory -Path "$root\$path" -Force
}
function Copy-KitDirectory([string]$Source,[string]$Target) {
    if (((Get-Item -LiteralPath $Source -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -or
        (Get-ChildItem -LiteralPath $Source -Recurse -Force -Attributes ReparsePoint | Select-Object -First 1)) {
        throw 'Kit input must contain only regular files and directories'
    }
    Copy-Item -LiteralPath $Source -Destination $Target -Recurse -Force
}
Copy-Item -LiteralPath "$runtime\node_modules\node-win-x64\bin\node.exe" -Destination "$kit\node.exe"
Copy-KitDirectory "$runtime\node_modules\@embedded-postgres\windows-x64\native" "$kit\postgres"
foreach ($dir in 'node_modules\katex','server\node_modules','server\src','server\migrations','server\shared','server\classroom\dist','src','public\content\courses\demo') {
    Copy-KitDirectory "$backend\$dir" "$app\$dir"
}
foreach ($file in 'package.json','scripts\content-fs.js','server\package.json','server\rescue.mjs') {
    Copy-Item -LiteralPath "$backend\$file" -Destination "$app\$file"
}
if ($Drill) {
    $null = New-Item -ItemType Directory -Path "$app\server\test"
    foreach ($file in 'recovery-helper.mjs','rescue-child.mjs') {
        Copy-Item -LiteralPath "$backend\server\test\$file" -Destination "$app\server\test\$file"
    }
}
function New-RecoveryShortcut([string]$Name, [string]$Mode) {
    @(
        '@echo off'
        'setlocal'
        'chcp 65001 >nul'
        'cd /d "%~dp0" || exit /b 1'
        'set "NODE_OPTIONS="'
        'set "NODE_PATH="'
        'set "TEMP=%~dp0temp"'
        'set "TMP=%~dp0temp"'
        'set "PATH=%SystemRoot%\System32"'
        ('"%~dp0kit\node.exe" "%~dp0kit\app\server\rescue.mjs" ' + $Mode)
        'if errorlevel 1 (pause & exit /b 1)'
        $(if ($Mode) { 'pause' } else { 'exit /b 0' })
    ) | Set-Content -LiteralPath "$root\$Name.cmd" -Encoding Ascii
}
New-RecoveryShortcut 'Восстановить класс' ''
New-RecoveryShortcut 'Проверить копию' 'check'
Copy-Item -LiteralPath "$PSScriptRoot\recovery.html" -Destination "$root\Как восстановить класс.html"
& "$kit\node.exe" "$app\server\rescue.mjs" init
if ($LASTEXITCODE -or -not (Test-Path -LiteralPath "$root\vault.json")) { throw 'Could not initialize recovery vault' }
Write-Output $root
