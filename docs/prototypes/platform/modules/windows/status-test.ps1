#requires -Version 7.0
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/status.ps1"

# All inputs are synthetic. No worker, disk or scheduler access.
$now = [datetimeoffset]'2026-01-01T12:00:00Z'
$date = '2026-01-01T11:00:00.000Z'
$success = 'проверка прошла успешно'
$old = @{ state = 'verified'; date = $date; checked = '2026-01-01T11:50:00.001Z' }
$report = @{
    checked = '2026-01-01T11:59:00.0000000Z'
    finished = '2026-01-01T12:00:00.0000000Z'
    modules = @{ state = 'failed'; reason = 'source' }
}

function Assert-DDPhysStatus($Name, $Report, $Modules, [string[]]$Include, [string[]]$Exclude) {
    $text = (Format-DDPhysStatus $Report $Modules @{ State = 'Unknown' } $now) -join [Environment]::NewLine
    foreach ($part in $Include) {
        if (!$text.Contains($part)) { throw "$Name missing '$part' in $text" }
    }
    foreach ($part in $Exclude) {
        if ($text.Contains($part)) { throw "$Name unexpected '$part' in $text" }
    }
}

Assert-DDPhysStatus 'source failure' $report $old 'источник' $success
$report.modules = @{ state = 'failed' }
Assert-DDPhysStatus 'disk check failed before collection' $report $old 'ошибка' $success
$report.modules = @{ state = 'degraded'; checked = '2026-01-01T11:59:01.121Z' }
Assert-DDPhysStatus 'damaged archive' $report $old 'часть архивов' $success
$report.modules = @{ state = 'failed'; reason = 'space'; checked = '2026-01-01T11:59:01.122Z' }
Assert-DDPhysStatus 'space failure' $report $old 'недостаточно места' $success
$new = @{ state = 'created'; checked = '2026-01-01T11:59:01.123Z'; date = $date }
Assert-DDPhysStatus 'newer success' $report $new $success
$report.modules = $new
$failure = @{ state = 'failed'; checked = '2026-01-01T11:59:01.124Z' }
Assert-DDPhysStatus 'newer module failure' $report $failure 'ошибка' $success
Assert-DDPhysStatus 'matching reports' $report $new $success 'расходятся'
$failure.checked = $new.checked
Assert-DDPhysStatus 'failure wins a tie' $report $failure 'ошибка' $success

# Exercise the same JSON conversion as Read-DDPhysReport without opening a file.
$json = @'
{
  "checked": "2026-01-01T11:59:00.1234567Z", "finished": "2026-01-01T12:00:00Z",
  "freeBytes": 3221225472,
  "modules": { "state": "verified", "date": "2026-01-01T11:00:00Z", "checked": "2026-01-01T11:59:00.123Z" }
}
'@
$parsed = ConvertFrom-Json -InputObject $json -AsHashtable -NoEnumerate -Depth 6
Assert-DDPhysStatus 'millisecond precision' $parsed $parsed.modules @($success, '3 ГиБ') 'расходятся'
$parsed.modules.checked = $null
Assert-DDPhysStatus 'explicit null is not legacy' $parsed $null 'нет достоверного времени' $success

# A long database check must not refresh the earlier module check.
$report.checked = '2026-01-01T11:30:00Z'
$slow = @{ state = 'verified'; date = $date; checked = '2026-01-01T11:34:59.999Z' }
$report.modules = $slow
Assert-DDPhysStatus 'over 25 minutes' $report $slow 'отчёт устарел' @($success, 'расходятся')
Assert-DDPhysStatus 'summary only' $report $null 'по старому отчёту' $success
$report.modules = @{ state = 'verified'; date = $date }
Assert-DDPhysStatus 'legacy matched' $report $slow 'по старому отчёту' @($success, 'расходятся')
Assert-DDPhysStatus 'legacy summary only' $report $null 'по старому отчёту' $success
$report.modules = @{ state = 'verified'; date = $date; checked = '2026-01-01T11:35:00.000Z' }
Assert-DDPhysStatus 'exactly 25 minutes' $report $null $success
Assert-DDPhysStatus 'standalone module report' $null $new $success
$report.checked = '2026-01-01T11:59:00Z'
$report.modules = @{ state = 'verified'; date = $date }
Assert-DDPhysStatus 'legacy short run' $report $null $success 'ГиБ'
foreach ($badTime in @($null, 'broken', '2026-01-01T11:58:59.000Z', '2026-01-01T12:00:01.000Z')) {
    $report.modules.checked = $badTime
    Assert-DDPhysStatus 'invalid or out of run' $report $null 'нет достоверного времени' $success
}

$report.modules = $new
foreach ($bytes in @(0, 3GB)) {
    $report.freeBytes = $bytes
    Assert-DDPhysStatus 'reserve' $report $new @('диске C:', 'резерв', '3 ГиБ') '5 ГиБ'
}
foreach ($bytes in @((3GB + 1), 5GB)) {
    $report.freeBytes = $bytes
    Assert-DDPhysStatus 'low space' $report $new @('диске C:', 'мало места', '5 ГиБ') '3 ГиБ'
}
foreach ($bytes in @((5GB + 1), $null, -1, '0', $false)) {
    $report.freeBytes = $bytes
    Assert-DDPhysStatus 'enough space or invalid measurement' $report $new $success 'ГиБ'
}

'DDPHYS status tests passed'
