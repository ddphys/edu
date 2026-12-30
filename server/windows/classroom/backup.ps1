#requires -Version 5.0
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$stage = 'Проверьте путь к сайту и доступ к диску D.'
$root = 'D:\Codex-work\DDPHYS-Backend-Runtime\classroom'
$state = "$root\local-state"
$data = "$state\data"
$backups = "$root\backups"
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User

function Assert-Directory([string]$Path) {
    $flags = [IO.File]::GetAttributes($Path)
    if (($flags -band 0x410) -ne 0x10) { throw 'Нужна обычная папка без ссылок.' }
}

function New-PrivateDirectory([string]$Path) {
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    $acl.SetOwner($sid)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
        $sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
    [ClassroomColdCopy]::CreatePrivate($Path, $acl.GetSecurityDescriptorBinaryForm())
}

function Assert-PrivateDirectory([string]$Path) {
    Assert-Directory $Path
    $acl = Get-Acl -LiteralPath $Path
    $type = [Security.Principal.SecurityIdentifier]
    $rules = $acl.GetAccessRules($true, $true, $type)
    if (!$acl.AreAccessRulesProtected -or $acl.GetOwner($type) -ne $sid -or
        $rules.Count -ne 1 -or $rules[0].IdentityReference -ne $sid -or
        $rules[0].AccessControlType -ne 'Allow' -or $rules[0].InheritanceFlags -ne 3 -or
        $rules[0].PropagationFlags -ne 0 -or $rules[0].FileSystemRights -ne 'FullControl') {
        throw 'Не удалось подтвердить закрытый доступ к папке копий.'
    }
}

function Assert-Stopped {
    foreach ($path in @("$data\postmaster.pid", "$state\api.json")) {
        if ([ClassroomColdCopy]::Exists($path)) {
            throw 'Найден признак работы сайта или базы. Выполните `Остановить.cmd».'
        }
    }
    foreach ($listener in [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()) {
        if ($listener.Port -in 4317,55437) { throw 'Порт сайта или базы занят.' }
    }
}

function Copy-Tree([string]$Relative) {
    $source = "$state\$Relative"
    Assert-Directory $source
    [ClassroomColdCopy]::CreatePrivate("$partial\$Relative", $null)
    $directories.Add($Relative)
    foreach ($entry in [IO.DirectoryInfo]::new($source).GetFileSystemInfos()) {
        if (($entry.Attributes -band 0x400) -or $entry.Name -match '[. ]$|:') {
            throw 'Обнаружена ссылка или недопустимое имя.'
        }
        $child = "$Relative\$($entry.Name)"
        if ($entry.Attributes -band 0x10) { Copy-Tree $child }
        else { Copy-VerifiedFile $child }
    }
}

function Copy-VerifiedFile([string]$Relative) {
    $target = "$partial\$Relative"
    $stream = [ClassroomColdCopy]::ReadSingle("$state\$Relative")
    try {
        $outputFile = [IO.File]::Open($target, 'CreateNew', 'Write', 'None')
        try { $stream.CopyTo($outputFile) } finally { $outputFile.Dispose() }
        $stream.Position = 0
        $hash = [ClassroomColdCopy]::Digest($stream)
        $check = [ClassroomColdCopy]::ReadSingle($target)
        try {
            if ($check.Length -ne $stream.Length -or [ClassroomColdCopy]::Digest($check) -ne $hash) {
                throw 'Размер или контрольная сумма копии не совпадает с оригиналом.'
            }
        } finally { $check.Dispose() }
        $files.Add([ordered]@{path=$Relative; bytes=$stream.Length; sha256=$hash})
    } finally { $stream.Dispose() }
}

try {
    if ($PSScriptRoot -ne $root -or $PSCommandPath -ne "$root\backup.ps1") {
        throw 'Запустите `Копия.cmd» из исходной папки учебного сайта.'
    }
    $drive = [IO.DriveInfo]::new('D')
    if ($drive.DriveType -ne 'Fixed' -or $drive.DriveFormat -ne 'NTFS') {
        throw 'Нужен локальный диск D с файловой системой NTFS.'
    }
    foreach ($path in @('D:\', 'D:\Codex-work', (Split-Path $root), $root, $state)) {
        Assert-Directory $path
    }
    if (-not ('ClassroomColdCopy' -as [type])) {
        Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
using System.Security.Cryptography;

public static class ClassroomColdCopy {
    [StructLayout(LayoutKind.Sequential)]
    struct SecurityAttributes {
        public int length;
        public IntPtr descriptor;
        public int inherit;
    }
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern bool CreateDirectory(string path, ref SecurityAttributes attributes);
    public static void CreatePrivate(string path, byte[] descriptor) {
        var pin = GCHandle.Alloc(descriptor, GCHandleType.Pinned);
        try {
            var sa = new SecurityAttributes();
            sa.length = Marshal.SizeOf(sa);
            sa.descriptor = descriptor == null ? IntPtr.Zero : pin.AddrOfPinnedObject();
            if (!CreateDirectory(path, ref sa)) throw new Win32Exception(Marshal.GetLastWin32Error());
        } finally { pin.Free(); }
    }
    public static bool Exists(string path) {
        try { File.GetAttributes(path); return true; }
        catch (FileNotFoundException) { return false; }
    }
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool GetFileInformationByHandle(SafeFileHandle handle, [Out] uint[] info);
    public static FileStream ReadSingle(string path) { return ReadSingle(path, false); }
    public static FileStream ReadSingle(string path, bool exclusive) {
        if ((File.GetAttributes(path) & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0)
            throw new IOException();
        var file = File.Open(path, FileMode.Open, FileAccess.Read, exclusive ? FileShare.None : FileShare.Read);
        try {
            var info = new uint[13];
            if (!GetFileInformationByHandle(file.SafeFileHandle, info) || info[10] != 1)
                throw new IOException();
            return file;
        } catch { file.Dispose(); throw; }
    }
    public static string Digest(Stream input) {
        using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(input)).Replace("-", "");
    }
    // PostgreSQL 17 Windows x64, src/include/catalog/pg_control.h.
    public static bool Shutdown(FileStream file) {
        byte[] b = new byte[8192];
        file.Position = 0;
        if (file.Length != b.Length || file.Read(b,0,b.Length) != b.Length ||
            BitConverter.ToUInt32(b,8) != 1700 || BitConverter.ToUInt32(b,16) != 1) return false;
        uint crc = uint.MaxValue;
        for (int i=0; i<288; i++) {
            crc ^= b[i];
            for (int j=0; j<8; j++) crc = (crc >> 1) ^ ((crc & 1) == 0 ? 0u : 0x82F63B78u);
        }
        return ~crc == BitConverter.ToUInt32(b,288);
    }
}
'@
    }
    $stage = 'Проверьте, завершены ли другие команды сайта и есть ли файл launcher.lock.'
    $lock = [ClassroomColdCopy]::ReadSingle("$state\launcher.lock", $true)
    try {
        Assert-Directory $data
        Assert-Stopped
        $stage = 'Проверьте принадлежность базы, версию, файл пароля и штатную остановку PostgreSQL 17.'
        foreach ($folder in 'global','base','pg_wal') { Assert-Directory "$data\$folder" }
        foreach ($pair in @{'data\.classroom'='DDPHYS classroom v1'; 'data\PG_VERSION'='17'}.GetEnumerator()) {
            $file = [ClassroomColdCopy]::ReadSingle("$state\$($pair.Key)")
            try {
                if ($file.Length -gt 64 -or [IO.File]::ReadAllText($file.Name).TrimEnd([char[]]"`r`n") -cne $pair.Value) {
                    throw 'Неизвестная база или версия.'
                }
            } finally { $file.Dispose() }
        }
        $secret = [ClassroomColdCopy]::ReadSingle("$state\password.dpapi")
        try {
            if ($secret.Length -gt 16384 -or [IO.File]::ReadAllText($secret.Name) -notmatch
                '\A01000000d08c9ddf0115d1118c7a00c04fc297eb(?:[a-f0-9]{2}){100,}\r?\n?\z') {
                throw 'Неизвестный формат файла пароля.'
            }
            $control = [ClassroomColdCopy]::ReadSingle("$data\global\pg_control")
            try {
                if (![ClassroomColdCopy]::Shutdown($control)) { throw 'Нет подтверждения штатной остановки.' }
                $stage = 'Проверьте права доступа к папке backups.'
                if (![ClassroomColdCopy]::Exists($backups)) { New-PrivateDirectory $backups }
                Assert-PrivateDirectory $backups
                $name = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmssfffZ') + '-' + [Guid]::NewGuid().ToString('N')
                $partial = "$backups\$name.incomplete"
                New-PrivateDirectory $partial
                $stage = "Проверьте место на диске, права и отсутствие ссылок. Незавершённая копия остаётся в $partial"
                Assert-PrivateDirectory $partial
                $files = [Collections.Generic.List[object]]::new()
                $directories = [Collections.Generic.List[string]]::new()
                Copy-Tree 'data'
                Copy-VerifiedFile 'password.dpapi'
                $manifest = [ordered]@{
                    format='DDPHYS classroom v1'; utc=[DateTime]::UtcNow.ToString('o')
                    postgres=17; state='DB_SHUTDOWNED'; directories=$directories; files=$files
                } | ConvertTo-Json -Depth 6
                $outFile = [IO.File]::Open("$partial\manifest.json", 'CreateNew', 'Write', 'None')
                try {
                    $bytes = [Text.Encoding]::UTF8.GetBytes($manifest)
                    $outFile.Write($bytes,0,$bytes.Length)
                    $outFile.Flush($true)
                } finally { $outFile.Dispose() }
                Assert-Stopped
                if (![ClassroomColdCopy]::Shutdown($control)) { throw 'Состояние базы изменилось.' }
                [IO.Directory]::Move($partial, "$backups\$name")
            } finally { $control.Dispose() }
        } finally { $secret.Dispose() }
    } finally { $lock.Dispose() }
    Write-Host "Копия готова. Проверено файлов — $($files.Count)."
    Write-Host "$backups\$name"
} catch {
    if ($_.Exception -is [Management.Automation.RuntimeException] -and $_.FullyQualifiedErrorId -eq $_.Exception.Message) {
        Write-Host $_.Exception.Message
    }
    Write-Host "Копия не создана. $stage"
    exit 1
}
