#requires -Version 7.0
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Path)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
try {
    if (!$IsWindows) { throw 'Unsupported host' }
    if (-not ('DDPhysBackupInspector' -as [type])) {
        Add-Type -ReferencedAssemblies System.Text.Json,System.Memory,System.Collections,System.Text.RegularExpressions,System.Security.Cryptography,System.Security.Cryptography.Algorithms,System.Security.Cryptography.Primitives,System.ComponentModel.Primitives,System.IO.FileSystem.DriveInfo,System.Text.Encoding.Extensions -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Globalization;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using Microsoft.Win32.SafeHandles;

public static class DDPhysBackupInspector {
    const string Runtime = @"D:\Codex-work\DDPHYS-Backend-Runtime\";
    const string Format = "DDPHYS classroom v1";
    static void Require(bool valid) {
        if (!valid) throw new InvalidDataException();
    }
    static void DirectoryOnly(string path) {
        Require((File.GetAttributes(path) & (FileAttributes.Directory | FileAttributes.ReparsePoint))
            == FileAttributes.Directory);
    }
    static string Resolve(string input) {
        string path = input.Replace('/', '\\').TrimEnd('\\');
        Require(path.StartsWith(Runtime, StringComparison.OrdinalIgnoreCase));
        string relative = path.Substring(Runtime.Length);
        Require(relative.StartsWith(@"backup-test\", StringComparison.OrdinalIgnoreCase)
            || relative.StartsWith(@"classroom\backups\", StringComparison.OrdinalIgnoreCase));
        string[] parts = path.Substring(3).Split('\\');
        string current = @"D:\";
        Require(new DriveInfo(current).DriveType == DriveType.Fixed);
        DirectoryOnly(current);
        foreach (string part in parts) {
            Require(part.Length > 0 && part.IndexOfAny(Path.GetInvalidFileNameChars()) < 0
                && !part.EndsWith(".", StringComparison.Ordinal) && !part.EndsWith(" ", StringComparison.Ordinal)
                && !part.EndsWith(".incomplete", StringComparison.OrdinalIgnoreCase)
                && !part.Equals("local-state", StringComparison.OrdinalIgnoreCase));
            current = Path.Combine(current, part);
            DirectoryOnly(current);
        }
        return current;
    }

    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool GetFileInformationByHandle(SafeFileHandle handle, [Out] uint[] info);
    static FileStream Open(string path) {
        Require((File.GetAttributes(path) & (FileAttributes.Directory | FileAttributes.ReparsePoint)) == 0);
        var file = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        try {
            var info = new uint[13];
            Require(GetFileInformationByHandle(file.SafeFileHandle, info) && info[10] == 1);
            return file;
        } catch { file.Dispose(); throw; }
    }
    static void Keys(JsonElement obj, params string[] names) {
        var remaining = new HashSet<string>(names, StringComparer.Ordinal);
        foreach (var field in obj.EnumerateObject()) Require(remaining.Remove(field.Name));
        Require(remaining.Count == 0);
    }
    // PostgreSQL 17 Windows x64 layout used by backup.ps1.
    static void Shutdown(FileStream file) {
        Require(file.Length == 8192);
        byte[] b = new BinaryReader(file).ReadBytes(8192);
        Require(b.Length == 8192 && BitConverter.ToUInt32(b,8) == 1700 && BitConverter.ToUInt32(b,16) == 1);
        uint crc = uint.MaxValue;
        for (int i=0; i<288; i++) {
            crc ^= b[i];
            for (int j=0; j<8; j++) crc = (crc >> 1) ^ ((crc & 1) == 0 ? 0u : 0x82F63B78u);
        }
        Require(~crc == BitConverter.ToUInt32(b,288));
    }
    static string ReadText(FileStream file, int limit) {
        Require(file.Length <= limit);
        using (var reader = new StreamReader(file, new UTF8Encoding(false,true), true, 1024, true))
            return reader.ReadToEnd();
    }
    static void Verify(FileStream file, string name, JsonElement record, SHA256 sha) {
        Require(file.Length == record.GetProperty("bytes").GetInt64());
        string hash = BitConverter.ToString(sha.ComputeHash(file)).Replace("-", "");
        Require(hash == record.GetProperty("sha256").GetString());
        file.Position = 0;
        switch (name) {
            case @"data\global\pg_control": Shutdown(file); break;
            case @"data\.classroom": Require(ReadText(file,64).TrimEnd('\r','\n') == Format); break;
            case @"data\PG_VERSION": Require(ReadText(file,64).TrimEnd('\r','\n') == "17"); break;
            case "password.dpapi":
                Require(Regex.IsMatch(ReadText(file,16384),
                    @"\A01000000d08c9ddf0115d1118c7a00c04fc297eb(?:[a-f0-9]{2}){100,}\r?\n?\z",
                    RegexOptions.IgnoreCase | RegexOptions.CultureInvariant));
                break;
        }
    }

    public static string Inspect(string input) {
        string root = Resolve(input);
        using (var manifest = Open(Path.Combine(root,"manifest.json")))
        using (var doc = JsonDocument.Parse(manifest))
        using (var sha = SHA256.Create()) {
            var m = doc.RootElement;
            Keys(m,"format","utc","postgres","state","directories","files");
            Require(m.GetProperty("format").GetString() == Format &&
                m.GetProperty("postgres").GetInt32() == 17 &&
                m.GetProperty("state").GetString() == "DB_SHUTDOWNED");
            DateTime utc;
            Require(DateTime.TryParseExact(m.GetProperty("utc").GetString(),"o",
                CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out utc) && utc.Kind == DateTimeKind.Utc);
            var dirs = new HashSet<string>(StringComparer.Ordinal);
            var files = new Dictionary<string,JsonElement>(StringComparer.Ordinal);
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var item in m.GetProperty("directories").EnumerateArray()) {
                string name = item.GetString();
                Require((name == "data" || name.StartsWith(@"data\",StringComparison.Ordinal)) && names.Add(name));
                dirs.Add(name);
            }
            foreach (var item in m.GetProperty("files").EnumerateArray()) {
                Keys(item,"path","bytes","sha256");
                string name = item.GetProperty("path").GetString();
                Require((name == "password.dpapi" || name.StartsWith(@"data\",StringComparison.Ordinal))
                    && !name.Equals(@"data\postmaster.pid",StringComparison.OrdinalIgnoreCase) && names.Add(name));
                files.Add(name,item);
            }
            foreach (string key in new[]{"data",@"data\global",@"data\base",@"data\pg_wal"})
                Require(dirs.Contains(key));
            foreach (string key in new[]{"password.dpapi",@"data\.classroom",@"data\PG_VERSION",@"data\global\pg_control"})
                Require(files.ContainsKey(key));

            // Only open names obtained from disk. Manifest strings are lookup keys only.
            int count = files.Count, folders = dirs.Count;
            bool foundManifest = false;
            var pending = new Stack<string>();
            pending.Push(root);
            while (pending.Count != 0) {
                string folder = pending.Pop();
                DirectoryOnly(folder);
                foreach (var entry in new DirectoryInfo(folder).EnumerateFileSystemInfos()) {
                    Require((entry.Attributes & FileAttributes.ReparsePoint) == 0 &&
                        !entry.Name.EndsWith(".",StringComparison.Ordinal) && !entry.Name.EndsWith(" ",StringComparison.Ordinal));
                    string name = entry.FullName.Substring(root.Length + 1);
                    if ((entry.Attributes & FileAttributes.Directory) != 0) {
                        Require(dirs.Remove(name));
                        pending.Push(entry.FullName);
                    } else if (name == "manifest.json") {
                        foundManifest = true;
                    } else {
                        JsonElement record;
                        Require(files.TryGetValue(name,out record));
                        using (var file = Open(entry.FullName)) Verify(file,name,record,sha);
                        files.Remove(name);
                    }
                }
            }
            Require(foundManifest && files.Count == 0 && dirs.Count == 0);
            return "OK files=" + count + " directories=" + folders;
        }
    }
}
"@
    }
    [DDPhysBackupInspector]::Inspect($Path)
    exit 0
} catch {
    [Console]::Error.WriteLine('FAIL Backup inspection failed.')
    exit 1
}
