#requires -Version 7.0
using namespace System.Management.Automation.Language

# Run with pwsh -NoProfile -File server/test/standby-guard.check.ps1.
# Read source only. Never load the launcher's setup, dispatch or process controls.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = 'fixture:\classroom'
$sourceName = "$root\classroom.ps1"
function Read-GuardAst([string]$Text) {
    $tokens = $errors = $null
    $ast = [Parser]::ParseInput($Text, $sourceName, [ref]$tokens, [ref]$errors)
    if ($errors.Count) { throw $errors[0] }
    $ast
}

$source = Read-GuardAst ([IO.File]::ReadAllText("$PSScriptRoot/../windows/classroom/classroom.ps1"))
$guards = 'Assert-LocalPath', 'Get-DatabaseProcess', 'Invoke-IndependentCheckpoint'
$mocks = 'Get-Item', 'Test-Path', 'Get-Content', 'Get-Process', 'Get-Listener', 'Get-ApiProcess',
    'Start-Db', 'Save-FinalCheckpoint', 'Stop-Db'
$definitions = foreach ($name in $guards) {
    $matchesFound = @($source.EndBlock.Statements.Where({ $_ -is [FunctionDefinitionAst] -and $_.Name -eq $name }))
    if ($matchesFound.Count -ne 1) { throw "Expected one definition of $name" }
    $matchesFound[0].Extent.Text
}
$code = Read-GuardAst ($definitions -join [Environment]::NewLine)
# Fail before execution if a change adds an unmocked command or a new method call.
foreach ($node in $code.FindAll({ $true }, $true)) {
    if (($node -is [CommandAst] -and $node.GetCommandName() -notin ($guards + $mocks)) -or
        ($node -is [InvokeMemberExpressionAst] -and $node.Member.Extent.Text -notin 'Replace','ToUnixTimeSeconds','Abs') -or
        ($node -is [VariableExpressionAst] -and $node.VariablePath.IsDriveQualified) -or
        $node -is [RedirectionAst]) {
        throw "Unexpected operation in checkpoint guard: $($node.Extent.Text)"
    }
}

$Action = 'Checkpoint'
$state = "$root\local-state"
$data = "$state\data"
$credential = "$state\password.dpapi"
$vault = 'fixture:\vault'
$bin = 'fixture:\bin'
$pgPort = 50001
$apiPort = 50002
$required = $state, $data, $credential, "$data\.classroom", "$data\global\pg_control",
    "$root\.initialized", "$root\portable.enabled", $vault, "$vault\vault.json"
$stamp = "$data\postmaster.pid"
$epoch = [DateTimeOffset]::FromUnixTimeSeconds(1700000000)

function Get-Item {
    [CmdletBinding()]param($LiteralPath, [switch]$Force)
    if ($LiteralPath -eq $case['Missing']) { return }
    $attributes = if ($LiteralPath -eq $case['Link']) { [IO.FileAttributes]::ReparsePoint } else { 0 }
    @{ Attributes = $attributes }
}
function Test-Path($LiteralPath) {
    if ($LiteralPath -eq $stamp) { return $null -ne $world.Db }
    if ($LiteralPath -notin $required) { throw "Unexpected path: $LiteralPath" }
    $LiteralPath -ne $case['Missing']
}
function Get-Content {
    [CmdletBinding()]param($LiteralPath)
    if ($LiteralPath -eq "$data\.classroom") { return $case['Marker'] ?? 'DDPHYS classroom v1' }
    if ($LiteralPath -ne $stamp) { throw "Unexpected read: $LiteralPath" }
    "$($world.Db.Id)", $data, "$($world.Db.StartTime.ToUnixTimeSeconds())", "$pgPort"
}
function Get-Process {
    [CmdletBinding()]param($Id)
    if ($Id -ne $world.Db.Id) { throw 'Unexpected process lookup' }
    $world.Db
}
function Get-Listener($Port) {
    if ($Port -ne $apiPort) { throw 'Unexpected listener lookup' }
    $world.Listener
}
function Get-ApiProcess { $world.Api }
function Start-Db {
    $world.Calls += 'start'
    if ($case['StartFails']) { throw 'mock start failed' }
    if (-not $case['Unconfirmed']) { $world.Db = $db }
}
function Save-FinalCheckpoint {
    $world.Calls += 'save'
    switch ($case['DuringSave']) {
        'gone'     { $world.Db = $null }
        'newPid'   { $world.Db = $db.Clone(); $world.Db.Id++ }
        'reused'   { $world.Db = $db.Clone(); $world.Db.StartTime = $epoch.AddSeconds(1) }
        'api'      { $world.Api = $true }
        'listener' { $world.Listener = $true }
    }
    if ($case['SaveFails']) { throw 'mock save failed' }
}
function Stop-Db {
    $world.Calls += 'stop'
    $world.Db = $null
}

# A missing mock must never fall through to a real cmdlet.
foreach ($name in $mocks) {
    $command = Get-Command -Name $name -ListImported
    if ($command.CommandType -ne 'Function' -or $command.ScriptBlock.File -ne $PSCommandPath) {
        throw "Missing local mock: $name"
    }
}
. ($code.GetScriptBlock())
$totals = @{ Passed = 0 }
function Test-Guard([string]$Name, [hashtable]$Case, [string]$Calls = '', [string]$Failure = '') {
    $portable = -not $case['Disabled']
    $db = @{ Id = 123; StartTime = $epoch; Path = "$bin\postgres.exe" }
    $world = @{ Db = $null; Api = $case['Api']; Listener = $case['Listener']; Calls = @() }
    if ($case['Running']) { $world.Db = $db }
    if ($case['Foreign']) { $db.Path = 'fixture:\other\postgres.exe' }
    $actual = ''
    try { Invoke-IndependentCheckpoint } catch {
        if (-not $_.Exception.WasThrownFromThrowStatement) { throw }
        $actual = if ($_.InvocationInfo.ScriptName -eq $sourceName) { 'refused' } else { $_.Exception.Message }
    }
    $trace = $world.Calls -join ' '
    if ($trace -ne $Calls -or $actual -ne $Failure) {
        throw "$Name expected [$Calls] [$Failure], got [$trace] [$actual]"
    }
    $totals.Passed++
}

foreach ($path in $required) {
    Test-Guard "missing $path" @{ Missing = $path } -Failure refused
    Test-Guard "redirected $path" @{ Link = $path } -Failure refused
}
Test-Guard 'portable disabled' @{ Disabled = $true } -Failure refused
Test-Guard 'wrong marker case' @{ Marker = 'ddphys classroom v1' } -Failure refused
Test-Guard 'redirected PID file' @{ Running = $true; Link = $stamp } -Failure refused
Test-Guard 'foreign process' @{ Running = $true; Foreign = $true } -Failure refused
Test-Guard 'active API' @{ Api = $true } -Failure refused
Test-Guard 'busy API port' @{ Listener = $true } -Failure refused
Test-Guard 'existing database' @{ Running = $true } 'save'
Test-Guard 'existing database on error' @{ Running = $true; SaveFails = $true } 'save' 'mock save failed'
Test-Guard 'failed start' @{ StartFails = $true } 'start' 'mock start failed'
Test-Guard 'unconfirmed start' @{ Unconfirmed = $true } 'start' 'refused'
Test-Guard 'own database' @{} 'start save stop'
Test-Guard 'own database on error' @{ SaveFails = $true } 'start save stop' 'mock save failed'
foreach ($change in 'gone','newPid','reused','api','listener') {
    Test-Guard "ownership changed: $change" @{ DuringSave = $change } 'start save'
    Test-Guard "ownership changed on error: $change" @{ DuringSave = $change; SaveFails = $true } 'start save' 'mock save failed'
}
Write-Output "Checkpoint guard: $($totals.Passed) isolated checks passed."
