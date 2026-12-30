[CmdletBinding()]
param(
    [ValidateSet('Start', 'Stop', 'Restart', 'WithDb', 'Checkpoint')]
    [string]$Action = 'Start',
    [scriptblock]$Verify
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$runtime = Split-Path -Parent $PSScriptRoot
$backend = 'D:\Codex-work\DDPHYS-Backend'
$entry = 'server/classroom-start.mjs'
$bin = Join-Path $runtime 'node_modules\@embedded-postgres\windows-x64\native\bin'
$node = Join-Path $runtime 'node_modules\node-win-x64\bin\node.exe'
$state = Join-Path $PSScriptRoot 'local-state'
$data = Join-Path $state 'data'
$credential = Join-Path $state 'password.dpapi'
$apiStamp = Join-Path $state 'api.json'
$pgLog = Join-Path $state 'postgres.log'
$pgPort = 55437
$apiPort = 4317
$sizeLimit = 120000000
$vault = 'C:\ProgramData\DDPHYS-Recovery'
$portable = $pgPort -eq 55437 -and $PSScriptRoot -eq 'D:\Codex-work\DDPHYS-Backend-Runtime\classroom' -and
    (Test-Path -LiteralPath "$PSScriptRoot\portable.enabled" -PathType Leaf)

function Assert-LocalPath([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Путь ведёт в другую папку. Проверьте: $Path"
    }
}

function Initialize-LocalState {
    Assert-LocalPath $runtime
    Assert-LocalPath $PSScriptRoot
    Assert-LocalPath $state
    if (-not (Test-Path -LiteralPath $state)) {
        $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl = New-Object Security.AccessControl.DirectorySecurity
        $acl.SetAccessRuleProtection($true, $false)
        $acl.SetOwner($sid)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
            $sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
        if ($PSVersionTable.PSEdition -eq 'Desktop') {
            $null = [IO.Directory]::CreateDirectory($state, $acl)
        } else {
            $null = [IO.FileSystemAclExtensions]::CreateDirectory($acl, $state)
        }
    }
    foreach ($path in @($data, $credential, $apiStamp, $pgLog, "$state\launcher.lock")) {
        Assert-LocalPath $path
    }
}

function Get-DbPassword {
    $secret = ConvertTo-SecureString -String (Get-Content -LiteralPath $credential -Raw).Trim()
    [Net.NetworkCredential]::new('', $secret).Password
}

function Invoke-PgCommand([string]$Executable, [string[]]$Arguments) {
    $commandLine = ($Arguments | ForEach-Object { '"{0}"' -f $_ }) -join ' '
    $launch = [Diagnostics.ProcessStartInfo]::new($Executable, $commandLine)
    $launch.UseShellExecute = $false
    $launch.CreateNoWindow = $true
    $launch.RedirectStandardOutput = $true
    $launch.RedirectStandardError = $true
    $process = [Diagnostics.Process]::Start($launch)
    try {
        $output = $process.StandardOutput.ReadToEndAsync()
        $errors = $process.StandardError.ReadToEndAsync()
        # The server can inherit these pipes. Wait only for the command process.
        if (-not $process.WaitForExit(180000)) { throw 'Команда PostgreSQL выполняется слишком долго.' }
        $process.ExitCode
    } finally {
        $process.StandardOutput.Dispose()
        $process.StandardError.Dispose()
        $process.Dispose()
    }
}

function Initialize-Db {
    if (Test-Path -LiteralPath $data) {
        if ((Get-Content -LiteralPath "$data\.classroom" -ErrorAction SilentlyContinue) -ne 'DDPHYS classroom v1') {
            throw 'Не удалось подтвердить, что эта база данных относится к учебному сайту.'
        }
        return
    }

    if ((Test-Path -LiteralPath $credential) -or (Test-Path -LiteralPath "$PSScriptRoot\backups") -or (Test-Path -LiteralPath "$PSScriptRoot\.initialized")) {
        throw 'Данные класса отсутствуют. Запуск пустого класса заблокирован. Восстановите проверенную копию.'
    }

    if (-not (Test-Path -LiteralPath $credential)) {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $password = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
        $password | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString |
            Set-Content -LiteralPath $credential -Encoding Ascii
    }

    $initial = Join-Path $state ('init-' + [Guid]::NewGuid().ToString('N'))
    try {
        # The temporary directory is never served. Replace trust rules before promotion.
        $result = Invoke-PgCommand "$bin\initdb.exe" @(
            '-D', $initial, '--username=ddphys_admin', '--auth=trust',
            '--encoding=UTF8', '--locale=C', '--wal-segsize=4')
        if ($result -ne 0) { throw 'Не удалось создать базу данных PostgreSQL.' }
        Set-Content -LiteralPath "$initial\pg_hba.conf" -Encoding Ascii -Value @(
            'host ddphys_classroom ddphys_classroom 127.0.0.1/32 scram-sha-256'
            'host all all 0.0.0.0/0 reject'
        )
        Add-Content -LiteralPath "$initial\postgresql.conf" -Encoding Ascii -Value @(
            "listen_addresses = '127.0.0.1'"
            "port = $pgPort"
            'max_connections = 16'
            "shared_buffers = '16MB'"
            "min_wal_size = '8MB'"
            "max_wal_size = '24MB'"
            "temp_file_limit = '8MB'"
            "password_encryption = 'scram-sha-256'"
            'log_statement = none'
            'log_min_error_statement = panic'
            'log_parameter_max_length_on_error = 0'
            "lc_messages = 'C'"
        )

        $password = Get-DbPassword
        $setup = [Diagnostics.ProcessStartInfo]::new("$bin\postgres.exe", "--single -D ""$initial"" postgres")
        $setup.UseShellExecute = $false
        $setup.CreateNoWindow = $true
        $setup.RedirectStandardInput = $true
        $setup.RedirectStandardOutput = $true
        $setup.RedirectStandardError = $true
        $bootstrap = [Diagnostics.Process]::Start($setup)
        try {
            $output = $bootstrap.StandardOutput.ReadToEndAsync()
            $errors = $bootstrap.StandardError.ReadToEndAsync()
            $bootstrap.StandardInput.WriteLine("CREATE ROLE ddphys_classroom LOGIN PASSWORD '$password';")
            $bootstrap.StandardInput.WriteLine('CREATE DATABASE ddphys_classroom OWNER ddphys_classroom;')
            $bootstrap.StandardInput.Close()
            $bootstrap.WaitForExit()
            if ($bootstrap.ExitCode -ne 0 -or $errors.Result -match '\b(ERROR|FATAL|PANIC):') {
                throw 'Не удалось настроить учётную запись базы данных.'
            }
        } finally {
            $bootstrap.Dispose()
        }
        Set-Content -LiteralPath "$initial\.classroom" -Encoding Ascii -Value 'DDPHYS classroom v1'
        [IO.Directory]::Move($initial, $data)
    } finally {
        if (Test-Path -LiteralPath $initial) {
            Assert-LocalPath $initial
            $resolved = (Resolve-Path -LiteralPath $initial).ProviderPath
            if ($resolved -ne $initial -or [IO.Path]::GetDirectoryName($resolved) -ne $state) {
                throw 'Не удалось подтвердить путь к временной папке базы данных.'
            }
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}

function Get-Listener([int]$Port) {
    [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |
        Where-Object Port -EQ $Port
}

function Get-DatabaseProcess {
    if (-not (Test-Path -LiteralPath "$data\postmaster.pid")) { return }
    if ((Get-Content -LiteralPath "$data\.classroom" -ErrorAction SilentlyContinue) -ne 'DDPHYS classroom v1') {
        throw 'Не удалось подтвердить, что эта база данных относится к учебному сайту.'
    }
    Assert-LocalPath "$data\postmaster.pid"
    $info = @(Get-Content -LiteralPath "$data\postmaster.pid")
    if ($info.Count -lt 4 -or $info[0] -notmatch '^[0-9]+$' -or $info[2] -notmatch '^[0-9]+$' -or
        $info[1].Replace('/', '\') -ne $data -or $info[3] -ne $pgPort) {
        throw 'В данных PostgreSQL указан другой порт или другая папка.'
    }
    $process = Get-Process -Id ([int]$info[0]) -ErrorAction SilentlyContinue
    if (-not $process) { return }
    $started = [DateTimeOffset]$process.StartTime
    if ($process.Path -ne "$bin\postgres.exe" -or
        [math]::Abs($started.ToUnixTimeSeconds() - [long]$info[2]) -gt 5) {
        throw 'Не удалось подтвердить, что этот процесс PostgreSQL относится к учебному сайту.'
    }
    $process
}

function Start-Db {
    Initialize-Db
    $stampFile = "$PSScriptRoot\.initialized"
    Assert-LocalPath $stampFile
    if (-not (Test-Path -LiteralPath $stampFile)) {
        Set-Content -LiteralPath $stampFile -Encoding Ascii -Value 'DDPHYS classroom v1'
    }
    $size = (Get-ChildItem -LiteralPath $data -Force -Recurse -File | Measure-Object Length -Sum).Sum
    if ($size -ge $sizeLimit) { Write-Warning 'База занимает больше 120 МБ. Проверьте свободное место на диске D.' }
    $process = Get-DatabaseProcess
    if (-not $process) {
        if (Get-Listener $pgPort) { throw "Порт базы данных $pgPort уже занят." }
        if ($Action -ne 'Checkpoint') { Clear-Content -LiteralPath $pgLog -ErrorAction SilentlyContinue }
        $result = Invoke-PgCommand "$bin\pg_ctl.exe" @('-D', $data, '-l', $pgLog, '-w', '-t', '30', 'start')
        if ($result -ne 0) { throw 'База данных не запустилась. Подробности в файле local-state\postgres.log.' }
        $process = Get-DatabaseProcess
    }
    $listeners = @(Get-NetTCPConnection -LocalPort $pgPort -State Listen -ErrorAction SilentlyContinue)
    if (-not $process -or $listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or
        $listeners[0].OwningProcess -ne $process.Id) {
        throw 'Не удалось подтвердить, что база данных доступна только на этом компьютере.'
    }
    "postgresql://ddphys_classroom:$(Get-DbPassword)@127.0.0.1:$pgPort/ddphys_classroom"
}

function Stop-Db {
    if (-not (Get-DatabaseProcess)) { return }
    $result = Invoke-PgCommand "$bin\pg_ctl.exe" @('-D', $data, '-m', 'fast', '-w', '-t', '30', 'stop')
    if ($result -ne 0 -or (Get-DatabaseProcess)) {
        throw 'Не удалось остановить базу данных. Подробности в файле local-state\postgres.log.'
    }
}

function Get-ApiProcess {
    if (-not (Test-Path -LiteralPath $apiStamp)) { return }
    $stamp = Get-Content -LiteralPath $apiStamp -Raw | ConvertFrom-Json
    $process = Get-Process -Id ([int]$stamp.pid) -ErrorAction SilentlyContinue
    if ($process -and $process.Path -eq $node -and
        $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $stamp.started) {
        $process
    }
}

function Test-ApiListener([Diagnostics.Process]$Process) {
    $listeners = @(Get-NetTCPConnection -LocalPort $apiPort -State Listen -ErrorAction SilentlyContinue)
    if ($listeners.Count -eq 0) { return $false }
    if ($listeners.Count -eq 1 -and $listeners[0].LocalAddress -eq '127.0.0.1' -and
        $listeners[0].OwningProcess -eq $Process.Id) { return $true }
    throw "Порт $apiPort занят другим процессом или сайт доступен не только на этом компьютере."
}

function Stop-Api {
    $process = Get-ApiProcess
    if ($process) {
        if (-not $process.HasExited) { Stop-Process -InputObject $process -ErrorAction Stop }
        if (-not $process.WaitForExit(10000)) { throw 'Не удалось остановить учебный сайт.' }
    }
    if (Test-Path -LiteralPath $apiStamp) { Remove-Item -LiteralPath $apiStamp -Force }
}

function Save-FinalCheckpoint {
    if (-not $portable -or -not (Get-DatabaseProcess)) {
        if ($Action -eq 'Checkpoint') { throw 'Нет базы или второго диска для копирования.' }
        return
    }
    try {
        $save = [Diagnostics.ProcessStartInfo]::new($node, 'server/portable-save.mjs')
        $save.WorkingDirectory = $backend
        $save.UseShellExecute = $false
        $save.CreateNoWindow = $true
        foreach ($key in @($save.EnvironmentVariables.Keys)) {
            if ($key -like 'PG*' -or $key -in 'NODE_OPTIONS', 'NODE_PATH', 'NODE_USE_ENV_PROXY') {
                $save.EnvironmentVariables.Remove($key)
            }
        }
        $save.EnvironmentVariables['DATABASE_URL'] = Start-Db
        $save.EnvironmentVariables['DDPHYS_VAULT'] = $vault
        $process = [Diagnostics.Process]::Start($save)
        try {
            $process.WaitForExit()
            if ($process.ExitCode -ne 0) { throw 'Checkpoint failed' }
        } finally { $process.Dispose() }
    } catch {
        if ($Action -eq 'Checkpoint') { throw 'Фоновая копия базы не подтверждена.' }
        Write-Warning 'Последняя копия на диске C не подтверждена. Проверьте свободное место, ключ и права на папку восстановления.'
    }
}

function Start-Classroom {
    if (-not (Test-Path -LiteralPath (Join-Path $backend $entry) -PathType Leaf)) {
        throw 'Файл запуска учебного сайта пока не установлен.'
    }
    $existingApi = Get-ApiProcess
    if ($existingApi -and (Test-ApiListener $existingApi)) {
        Write-Host "Учебный сайт уже работает: http://127.0.0.1:$apiPort/"
        return
    }
    if ($existingApi -or (Get-Listener $apiPort)) { throw "Порт сайта $apiPort занят или сайт ещё запускается." }

    $dbWasRunning = $null -ne (Get-DatabaseProcess)
    $process = $null
    try {
        $url = Start-Db
        $launch = [Diagnostics.ProcessStartInfo]::new($node, $entry)
        $launch.WorkingDirectory = $backend
        $launch.UseShellExecute = $false
        $launch.CreateNoWindow = $true
        foreach ($key in @($launch.EnvironmentVariables.Keys)) {
            if ($key -like 'PG*' -or $key -in 'NODE_OPTIONS', 'NODE_PATH', 'NODE_USE_ENV_PROXY') {
                $launch.EnvironmentVariables.Remove($key)
            }
        }
        $launch.EnvironmentVariables.Remove('DDPHYS_VAULT')
        if ($portable) { $launch.EnvironmentVariables['DDPHYS_VAULT'] = $vault }
        $pending = "$state\restore-pending"
        Assert-LocalPath $pending
        $restored = Test-Path -LiteralPath $pending
        $launch.EnvironmentVariables['DDPHYS_AFTER_RESTORE'] = $(if ($restored) { '1' } else { '0' })
        $launch.EnvironmentVariables['DATABASE_URL'] = $url
        $launch.EnvironmentVariables['HOST'] = '127.0.0.1'
        $launch.EnvironmentVariables['PORT'] = [string]$apiPort
        $launch.EnvironmentVariables['GUESTS'] = 'false'
        $launch.EnvironmentVariables['DIST_DIR'] = 'server/classroom/dist'
        $launch.EnvironmentVariables['IMPORT_ON_START'] = 'false'
        $process = [Diagnostics.Process]::Start($launch)
        @{ pid = $process.Id; started = $process.StartTime.ToUniversalTime().Ticks.ToString() } |
            ConvertTo-Json -Compress | Set-Content -LiteralPath $apiStamp -Encoding Ascii

        $deadline = [DateTime]::UtcNow.AddSeconds(60)
        while (-not $process.HasExited -and [DateTime]::UtcNow -lt $deadline) {
            if ((Get-Listener $apiPort) -and (Test-ApiListener $process)) {
                if ($restored) { Remove-Item -LiteralPath $pending -Force }
                Write-Host "Учебный сайт запущен: http://127.0.0.1:$apiPort/"
                return
            }
            Start-Sleep -Milliseconds 200
        }
        throw "Учебный сайт не запустился на порту $apiPort."
    } catch {
        if ($process -and -not $process.HasExited) {
            Stop-Process -InputObject $process -ErrorAction Stop
            if (-not $process.WaitForExit(10000)) { throw 'Не удалось остановить учебный сайт.' }
        }
        if (Test-Path -LiteralPath $apiStamp) { Remove-Item -LiteralPath $apiStamp -Force }
        if (-not $dbWasRunning) { Stop-Db }
        throw
    }
}

function Invoke-IndependentCheckpoint {
    # The caller holds launcher.lock. Never initialize a new database on this path.
    foreach ($item in @($state,$data,$credential,"$data\.classroom","$data\global\pg_control","$PSScriptRoot\.initialized","$PSScriptRoot\portable.enabled",$vault,"$vault\vault.json")) {
        Assert-LocalPath $item
        if (-not (Test-Path -LiteralPath $item)) { throw 'Исходная база или хранилище недоступны.' }
    }
    if (-not $portable -or (Get-Content -LiteralPath "$data\.classroom") -cne 'DDPHYS classroom v1') { throw 'Неизвестный класс.' }
    $previous = Get-DatabaseProcess
    $startedHere = $null
    try {
        if (-not $previous) {
            if ((Get-Listener $apiPort) -or (Get-ApiProcess)) { throw 'Проверьте запущенный класс.' }
            $null = Start-Db
            $startedHere = Get-DatabaseProcess
            if (-not $startedHere) { throw 'Не удалось подтвердить запуск базы.' }
        }
        Save-FinalCheckpoint
    } finally {
        if ($startedHere) {
            $owned = Get-DatabaseProcess
            if ($owned -and $owned.Id -eq $startedHere.Id -and $owned.StartTime -eq $startedHere.StartTime -and
                -not (Get-ApiProcess) -and -not (Get-Listener $apiPort)) { Stop-Db }
        }
    }
}
if ($Action -eq 'Checkpoint' -and (-not $portable -or -not (Test-Path -LiteralPath "$data\global\pg_control" -PathType Leaf))) {
    throw 'Фоновая проверка не создаёт пустой класс. Проверьте доступ к исходной базе.'
}
if ($Action -eq 'WithDb' -and -not $Verify) { throw 'Для проверки передайте команду в параметре -Verify.' }
if ($Action -eq 'Stop' -and -not (Test-Path -LiteralPath $state)) {
    Write-Host 'Учебный сайт и база данных остановлены.'
    return
}
Initialize-LocalState

try {
    $lock = [IO.File]::Open("$state\launcher.lock", 'OpenOrCreate', 'ReadWrite', 'None')
} catch [IO.IOException] {
    throw 'Дождитесь завершения другой команды запуска, остановки или проверки.'
}
try {
    switch ($Action) {
        'Checkpoint' {
            $cold = -not (Get-DatabaseProcess)
            Invoke-IndependentCheckpoint
            if ($cold -and -not (Test-Path -LiteralPath "$data\postmaster.pid")) {
                # Capture both identities before releasing launcher.lock. A later
                # start or user checkpoint invalidates this receipt.
                $last=Get-Content -LiteralPath "$vault\last.json" -Raw | ConvertFrom-Json
                $proof=@{day=[DateTime]::UtcNow.ToString('yyyy-MM-dd')
                    control=(Get-FileHash -LiteralPath "$data\global\pg_control").Hash
                    last=(Get-FileHash -LiteralPath "$vault\last.json").Hash
                    name=$last.name}
                Write-Output ($proof|ConvertTo-Json -Compress)
            }
        }
        'Start' { Start-Classroom }
        'Stop' {
            Stop-Api
            Save-FinalCheckpoint
            Stop-Db
            Write-Host 'Учебный сайт и база данных остановлены.'
        }
        'Restart' {
            Stop-Api
            Save-FinalCheckpoint
            Stop-Db
            Start-Classroom
        }
        'WithDb' {
            $before = [Environment]::GetEnvironmentVariable('DATABASE_URL', 'Process')
            try {
                $env:DATABASE_URL = Start-Db
                & $Verify
            } finally {
                if ($null -eq $before) {
                    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
                } else {
                    $env:DATABASE_URL = $before
                }
            }
        }
    }
} finally {
    $lock.Dispose()
}
