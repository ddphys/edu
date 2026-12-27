#requires -Version 7.0
param([string]$BackupName)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$state = "$PSScriptRoot\local-state"
$backups = "$PSScriptRoot\backups"
$inspector = "$PSScriptRoot\inspect-backup.ps1"
$credential = "$state\password.dpapi"
$hint = 'Укажите имя готовой копии из папки backups через -BackupName.'
$stage = $null
$installed = $false
$handles = [Collections.Generic.List[IO.FileStream]]::new()

function Assert-Directory([string]$Path) {
    if (([IO.File]::GetAttributes($Path) -band 0x410) -ne 0x10) { throw 'Directory' }
}

function Assert-Private([string]$Path, [switch]$File) {
    if (!$File) { Assert-Directory $Path }
    $acl = Get-Acl -LiteralPath $Path
    $type = [Security.Principal.SecurityIdentifier]
    $rules = $acl.GetAccessRules($true, $true, $type)
    if ($acl.GetOwner($type) -ne $sid -or $rules.Count -ne 1 -or
        $rules[0].IdentityReference -ne $sid -or $rules[0].AccessControlType -ne 'Allow' -or
        $rules[0].FileSystemRights -ne 'FullControl' -or $rules[0].PropagationFlags -ne 0 -or
        (!$File -and (!$acl.AreAccessRulesProtected -or $rules[0].InheritanceFlags -ne 3))) {
        throw 'Permissions'
    }
}

function New-PrivateDirectory([string]$Path) {
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    $acl.SetOwner($sid)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
        $sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
    $null = [IO.FileSystemAclExtensions]::CreateDirectory($acl, $Path)
    Assert-Private $Path
}

function Assert-Target {
    foreach ($path in "$state\data","$state\api.json") {
        if ([RestoreFile]::Exists($path)) { throw 'Occupied' }
    }
    foreach ($listener in [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()) {
        if ($listener.Port -in 4317,55437) { throw 'Busy' }
    }
}

function Assert-Relative([string]$Name) {
    if ($Name -ceq 'password.dpapi' -or $Name -ceq 'data') { return }
    if (!$Name.StartsWith('data\', [StringComparison]::Ordinal) -or
        $Name -match '[/:*?"<>|\x00-\x1f]|[. ](\\|$)|\\\\|\\$' -or
        !$folders.Contains([IO.Path]::GetDirectoryName($Name))) { throw 'Path' }
}

function Assert-Hash([IO.FileStream]$Stream, $Record) {
    $Stream.Position = 0
    if ($Stream.Length -ne $Record.bytes -or
        (Get-FileHash -InputStream $Stream -Algorithm SHA256).Hash -ne $Record.sha256) { throw 'Digest' }
}

try {
    if (!$IsWindows -or $args.Count -or
        $BackupName -cnotmatch '\A[0-9]{8}-[0-9]{9}Z-[a-f0-9]{32}\z') { throw 'Name' }
    $source = "$backups\$BackupName"
    $hint = 'Проверьте диск NTFS, исходную папку и закрытый доступ к копии.'
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($PSScriptRoot))
    if ($drive.DriveType -ne 'Fixed' -or $drive.DriveFormat -ne 'NTFS') { throw 'Disk' }
    for ($dir = [IO.DirectoryInfo]::new($PSScriptRoot); $dir; $dir = $dir.Parent) {
        Assert-Directory $dir.FullName
    }
    Assert-Private $backups
    Assert-Private $source
    if (!('RestoreFile' -as [type])) {
        Add-Type -TypeDefinition @'
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
public static class RestoreFile {
    public static bool Exists(string path) {
        try { File.GetAttributes(path); return true; }
        catch (FileNotFoundException) { return false; }
    }
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool GetFileInformationByHandle(SafeFileHandle file, [Out] uint[] info);
    public static FileStream Open(string path, bool launcher = false) {
        bool exists = Exists(path);
        if (exists && (File.GetAttributes(path) & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0)
            throw new IOException();
        var file = launcher ? File.Open(path, exists ? FileMode.Open : FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None)
                            : File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        try {
            var info = new uint[13];
            if (!GetFileInformationByHandle(file.SafeFileHandle, info) || info[10] != 1) throw new IOException();
            return file;
        } catch { file.Dispose(); throw; }
    }
}
'@
    }
    $hint = 'Проверьте права local-state и дождитесь завершения других команд сайта.'
    if (![RestoreFile]::Exists($state)) { New-PrivateDirectory $state }
    Assert-Private $state
    $handles.Add([RestoreFile]::Open("$state\launcher.lock", $true))
    $hint = 'Нужна отсутствующая папка data, остановленный сайт и свободные порты 4317 и 55437.'
    Assert-Target

    # Pin the exact manifest inspected in the child process until promotion.
    $hint = 'Проверка копии не пройдена. Проверьте inspect-backup.ps1 и выбранную копию.'
    $handles.Add([RestoreFile]::Open($inspector))
    $manifestPath = "$source\manifest.json"
    $handles.Add([RestoreFile]::Open($manifestPath))
    & "$PSHOME\pwsh.exe" -NoProfile -NonInteractive -File $inspector -Path $source *> $null
    if ($LASTEXITCODE -ne 0) { throw 'Inspection' }
    $manifest = [IO.File]::ReadAllText($manifestPath) | ConvertFrom-Json
    $password = @($manifest.files | Where-Object path -CEQ 'password.dpapi')
    if ($password.Count -ne 1) { throw 'Credential' }
    $hint = 'Файл пароля отличается от копии или недоступен в этой учётной записи Windows.'
    $existing = [RestoreFile]::Exists($credential)
    if ($existing) {
        $current = [RestoreFile]::Open($credential)
        $handles.Add($current)
        Assert-Private $credential -File
        Assert-Hash $current $password[0]
    }

    $hint = 'Проверьте место на диске, права и целостность файлов копии.'
    $stage = "$state\restore-$([Guid]::NewGuid().ToString('N')).incomplete"
    New-PrivateDirectory $stage
    $folders = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($name in ($manifest.directories | Sort-Object Length)) {
        Assert-Relative $name
        if ($name -ceq 'password.dpapi' -or !$folders.Add($name)) { throw 'Folder' }
        Assert-Directory "$source\$name"
        if ([RestoreFile]::Exists("$stage\$name")) { throw 'Collision' }
        $null = [IO.Directory]::CreateDirectory("$stage\$name")
        Assert-Directory "$stage\$name"
    }
    foreach ($record in $manifest.files) {
        $name = $record.path
        Assert-Relative $name
        $inputFile = [RestoreFile]::Open("$source\$name")
        try {
            $outputFile = [IO.File]::Open("$stage\$name", 'CreateNew', 'Write', 'None')
            try {
                $inputFile.CopyTo($outputFile)
                $outputFile.Flush($true)
            } finally { $outputFile.Dispose() }
        } finally { $inputFile.Dispose() }
    }
    foreach ($record in $manifest.files) {
        $check = [RestoreFile]::Open("$stage\$($record.path)")
        try { Assert-Hash $check $record } finally { $check.Dispose() }
    }
    if ([RestoreFile]::Exists("$stage\data\postmaster.pid")) { throw 'PID' }
    $hint = 'Не удалось прочитать пароль копии в текущей учётной записи Windows.'
    $candidate = "$stage\password.dpapi"
    Assert-Private $candidate -File
    $secret = ConvertTo-SecureString -String ([IO.File]::ReadAllText($candidate).Trim())
    try { if (!$secret.Length) { throw 'Empty' } } finally { $secret.Dispose() }

    # Move without replacement. A failed final rename can leave only a matching credential installed.
    $hint = 'Проверьте, что сайт остановлен, папка data отсутствует и файлы доступны.'
    Assert-Target
    if (!$existing) {
        [IO.File]::Move($candidate, $credential)
        $installed = $true
        $current = [RestoreFile]::Open($credential)
        $handles.Add($current)
        Assert-Hash $current $password[0]
    }
    # Clear stale access on the next verified classroom startup, before accepting a request.
    $flag = [IO.File]::Open("$state\restore-pending", 'CreateNew', 'Write', 'None')
    $flag.Dispose()
    try {
        [IO.Directory]::Move("$stage\data", "$state\data")
    } catch {
        Remove-Item -LiteralPath "$state\restore-pending" -Force
        throw
    }
    Write-Host "База восстановлена из $BackupName. Сайт не запущен."
    try {
        if ($existing) { [IO.File]::Delete($candidate) }
        [IO.Directory]::Delete($stage, $false)
    } catch { Write-Host "Временная папка сохранена: $stage" }
} catch {
    Write-Host "База не восстановлена. $hint"
    if ($installed) { Write-Host 'Файл пароля из копии уже установлен.' }
    if ($stage) { Write-Host "Путь временной папки: $stage" }
    exit 1
} finally {
    foreach ($handle in $handles) { $handle.Dispose() }
}
