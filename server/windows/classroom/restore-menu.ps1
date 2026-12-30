#requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Verify', 'Restore')]
    [string]$Mode
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$backupRoot = 'D:\Codex-work\DDPHYS-Backend-Runtime\classroom\backups'
$pwsh = Join-Path $PSHOME 'pwsh.exe'

try {
    $root = Get-Item -LiteralPath $backupRoot -ErrorAction Stop
    if (!$root.PSIsContainer -or ($root.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Invalid backup directory'
    }
    $backups = @(Get-ChildItem -LiteralPath $backupRoot -Directory |
        Where-Object {
            $_.Name -cmatch '\A[0-9]{8}-[0-9]{9}Z-[a-f0-9]{32}\z' -and
            !($_.Attributes -band [IO.FileAttributes]::ReparsePoint)
        } |
        Sort-Object -Property Name -Descending)
} catch {
    Write-Host 'Не удалось открыть папку копий. См. «Копии.md».'
    exit 1
}

if ($backups.Count -eq 0) {
    Write-Host 'Готовых копий нет.'
    exit 0
}

if ($Mode -eq 'Restore') {
    Write-Host 'Восстановление базы из копии'
} else {
    Write-Host 'Проверка копии'
}

for ($index = 0; $index -lt $backups.Count; $index++) {
    Write-Host ('{0}. {1}' -f ($index + 1), $backups[$index].Name)
}

while ($true) {
    $answer = Read-Host 'Введите номер копии или 0 для выхода'
    if ([string]::IsNullOrWhiteSpace($answer) -or $answer -eq '0') { exit 0 }

    $number = 0
    if ($answer -cmatch '\A[0-9]+\z' -and [int]::TryParse($answer, [ref]$number) -and
        $number -ge 1 -and $number -le $backups.Count) {
        break
    }
    Write-Host 'Введите номер из списка.'
}

$backup = $backups[$number - 1]
& $pwsh -NoLogo -NoProfile -NonInteractive -File "$PSScriptRoot\inspect-backup.ps1" -Path $backup.FullName
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Проверка копии не пройдена. См. «Копии.md».'
    exit 1
}
Write-Host 'Проверка копии пройдена.'
if ($Mode -eq 'Verify') { exit 0 }

Write-Host "Выбранная копия: $($backup.Name)"
Write-Host 'Для восстановления сайт должен быть остановлен, а папка local-state\data должна отсутствовать.'
Write-Host 'При следующем запуске сайта входы будут сброшены, а прежние приглашения перестанут действовать.'
Write-Host '1. Восстановить'
Write-Host '0. Отмена'
$confirmation = Read-Host 'Введите 1 для восстановления'
if ($confirmation -cne '1') {
    Write-Host 'Восстановление отменено.'
    exit 0
}

& $pwsh -NoLogo -NoProfile -NonInteractive -File "$PSScriptRoot\restore.ps1" -BackupName $backup.Name
exit $LASTEXITCODE
