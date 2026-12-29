#requires -Version 7.0
# Query each volume's current device number without opening it for reading or writing.
# https://learn.microsoft.com/windows/win32/api/winioctl/ni-winioctl-ioctl_storage_get_device_number
if (-not ('DDPhysDiskIdentity' -as [type])) {
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
public static class DDPhysDiskIdentity {
 [StructLayout(LayoutKind.Sequential)]
 struct Device { public uint type, number, partition; }
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint mode, uint flags, IntPtr template);
 [DllImport("kernel32.dll",SetLastError=true)]
 static extern bool DeviceIoControl(SafeFileHandle h,uint cmd,IntPtr input,int inputSize,out Device output,int size,out uint returned,IntPtr overlap);
 public static uint Number(char drive) {
   if(drive!='C' && drive!='D') throw new ArgumentException();
   using (var h=CreateFileW(@"\\.\"+drive+":",0,7,IntPtr.Zero,3,0,IntPtr.Zero)) {
     Device d; uint read;
     if(h.IsInvalid || !DeviceIoControl(h,0x2d1080,IntPtr.Zero,0,out d,12,out read,IntPtr.Zero) ||
        read!=12 || d.type!=7 || d.number==uint.MaxValue) throw new InvalidOperationException("Disk identity unavailable");
     return d.number;
   }
 }
}
"@
}
function Assert-DDPhysDisks {
    $first=[DDPhysDiskIdentity]::Number('C')
    $second=[DDPhysDiskIdentity]::Number('D')
    if ($first -eq $second) { throw 'Для резервных копий нужны два физических диска.' }
}
