import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { lstat, mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'

const role = 'ddphys_classroom'
const host = '127.0.0.1'
const hba = [
  `host ${role} ${role} 127.0.0.1/32 scram-sha-256`,
  'host all all 0.0.0.0/0 reject',
  'host all all ::/0 reject',
  '',
].join('\n')
const settings = [
  'max_connections=16', 'shared_buffers=16MB', 'min_wal_size=8MB',
  'max_wal_size=24MB', 'temp_file_limit=8MB', 'password_encryption=scram-sha-256',
  'log_statement=none', 'log_min_error_statement=panic',
  'log_parameter_max_length_on_error=0', 'lc_messages=C',
].flatMap(value => ['-c', value])

function check(ok, message = 'PostgreSQL recovery identity mismatch') {
  if (!ok) throw new Error(message)
}

function samePath(a, b) {
  return isAbsolute(a) && resolve(a).toLowerCase() === resolve(b).toLowerCase()
}

async function regular(path, directory = false) {
  const info = await lstat(path)
  check(directory ? info.isDirectory() : info.isFile() && info.nlink === 1)
  check(samePath(await realpath(path), path))
}

async function read(path) {
  await regular(path)
  return readFile(path, 'utf8')
}

function create(path, text) {
  return writeFile(path, text, { flag: 'wx', mode: 0o600 })
}

async function context({ bin, state, port }, fresh = false) {
  check(process.platform === 'win32' && isAbsolute(bin) && isAbsolute(state))
  check(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid PostgreSQL port')
  bin = resolve(bin)
  state = resolve(state)
  await regular(bin, true)
  for (const name of ['postgres.exe', 'initdb.exe', 'pg_ctl.exe']) await regular(join(bin, name))
  if (fresh) await mkdir(state, { mode: 0o700 })
  await regular(state, true)
  const data = join(state, 'data')
  const passwordFile = join(state, 'password')
  const marker = join(state, 'rescue.json')
  const pidFile = join(data, 'postmaster.pid')
  const { SystemRoot } = process.env
  check(SystemRoot && isAbsolute(SystemRoot))
  const options = {
    cwd: state, windowsHide: true, shell: false,
    env: {
      SystemRoot, WINDIR: SystemRoot, PATH: `${bin};${join(SystemRoot, 'System32')}`, TEMP: state, TMP: state,
      LC_ALL: 'C', PGDATA: data, PGPORT: String(port),
    },
  }
  const ctx = { bin, state, port, data, options, marker, passwordFile, pidFile }
  if (fresh) return ctx
  await regular(data, true)
  check(await read(marker) === '{"format":"ddphys-rescue-pg17-v1"}\n')
  check((await read(join(data, 'PG_VERSION'))).trim() === '17')
  check(await read(join(data, 'pg_hba.conf')) === hba)
  const password = (await read(passwordFile)).trim()
  check(/^[a-f0-9]{64}$/.test(password))
  ctx.url = `postgresql://${role}:${password}@${host}:${port}/${role}`
  return ctx
}

function run(ctx, tool, args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn(join(ctx.bin, tool), args, {
      ...ctx.options, stdio: ['pipe', 'ignore', 'pipe'],
    })
    let failed = false
    let tail = ''
    child.stderr.on('data', chunk => {
      tail += chunk.toString()
      if (/\b(ERROR|FATAL|PANIC):/.test(tail)) failed = true
      tail = tail.slice(-12)
    })
    child.stdin.on('error', () => { failed = true })
    child.on('error', reject)
    child.on('close', code => {
      if (code === 0 && !failed) resolve()
      else reject(new Error(`${tool} failed during PostgreSQL recovery`))
    })
    child.stdin.end(input)
  })
}

export async function makeCluster(args) {
  const ctx = await context(args, true)
  const { data, passwordFile, marker } = ctx
  const password = randomBytes(32).toString('hex')
  await create(passwordFile, password + '\n')
  await run(ctx, 'initdb.exe', [
    '-D', data, '--username=ddphys_admin', '--auth=scram-sha-256',
    '--pwfile', passwordFile, '--encoding=UTF8', '--locale=C', '--wal-segsize=4', '--no-clean',
  ])
  check((await read(join(data, 'PG_VERSION'))).trim() === '17')
  const rules = join(data, 'pg_hba.conf')
  await rename(rules, join(data, 'pg_hba.initdb'))
  await create(rules, hba)
  await run(ctx, 'postgres.exe', ['--single', '-D', data, ...settings, 'postgres'], [
    'ALTER ROLE ddphys_admin PASSWORD NULL;',
    `CREATE ROLE ${role} LOGIN PASSWORD '${password}';`,
    `CREATE DATABASE ${role} OWNER ${role};`,
    '',
  ].join('\n'))
  await create(marker, '{"format":"ddphys-rescue-pg17-v1"}\n')
}

async function pidRecord(ctx) {
  try {
    const [pid, data, started, port, , address, , status] = (await read(ctx.pidFile)).split(/\r?\n/)
    if (status?.trim() !== 'ready') return null
    check(/^[1-9]\d*$/.test(pid) && /^[1-9]\d*$/.test(started))
    check(samePath(data, ctx.data) && port === String(ctx.port) && address === host)
    return { pid: Number(pid), started, file: join(ctx.state, `launch-${pid}-${started}.json`) }
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function authenticate(ctx, record, token) {
  const client = new pg.Client({
    connectionString: ctx.url, connectionTimeoutMillis: 5000, query_timeout: 5000,
    options: '-c search_path=pg_catalog', ssl: false, sslnegotiation: 'postgres',
  })
  client.on('error', () => {})
  try {
    await client.connect()
    const { rows: [row] } = await client.query(`
      SELECT current_setting('rescue.instance') AS token, inet_server_addr() AS address,
             inet_server_port() AS port, current_database() AS db, current_user AS username
    `)
    check(row.token === token && row.address === host && row.port === ctx.port)
    check(row.db === role && row.username === role)
  } catch {
    throw new Error('Cannot verify the live recovery database')
  } finally {
    await client.end()
  }
  check((await pidRecord(ctx))?.file === record.file)
}

async function shutdown(ctx, record, token) {
  await authenticate(ctx, record, token)
  await run(ctx, 'pg_ctl.exe', ['-D', ctx.data, '-m', 'fast', '-w', '-t', '30', 'stop'])
}

export async function stopCluster(args) {
  const ctx = await context(args)
  const record = await pidRecord(ctx)
  check(record, 'No ready recovery database')
  const receipt = JSON.parse(await read(record.file))
  check(receipt.bin === ctx.bin && receipt.data === ctx.data && receipt.port === ctx.port)
  check(receipt.pid === record.pid && receipt.started === record.started && /^[a-f0-9]{64}$/.test(receipt.token))
  await shutdown(ctx, record, receipt.token)
}

export async function startCluster(args) {
  const ctx = await context(args)
  try {
    await lstat(ctx.pidFile)
    throw new Error('Recovery database already running or stale PID file present')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const token = randomBytes(32).toString('hex')
  const child = spawn(join(ctx.bin, 'postgres.exe'), [
    '-D', ctx.data, '-h', host, '-p', String(ctx.port), ...settings, '-c', `rescue.instance=${token}`,
  ], { ...ctx.options, detached: true, stdio: 'ignore' })
  await new Promise((resolve, reject) => {
    child.once('spawn', resolve)
    child.once('error', reject)
  })
  try {
    return await waitForReady(ctx, child, token)
  } catch (error) {
    // Only this launcher holds the original process handle before authentication.
    if (child.exitCode === null && child.signalCode === null) {
      try {
        const [pid, data] = (await read(ctx.pidFile)).split(/\r?\n/)
        check(pid === String(child.pid) && samePath(data, ctx.data))
        if (child.exitCode === null && child.signalCode === null) {
          await run(ctx, 'pg_ctl.exe', ['-D', ctx.data, '-m', 'fast', '-w', '-t', '30', 'stop'])
        }
      } catch (cleanupError) {
        if (child.exitCode === null && child.signalCode === null) {
          throw new AggregateError([error, cleanupError], 'Recovery startup failed. Shutdown unconfirmed.')
        }
      }
    }
    throw error
  } finally {
    child.unref()
  }
}

async function waitForReady(ctx, child, token) {
  const deadline = Date.now() + 30000
  while (Date.now() < deadline) {
    check(child.exitCode === null && child.signalCode === null, 'Recovery PostgreSQL exited during startup')
    const record = await pidRecord(ctx)
    if (record) {
      check(record.pid === child.pid)
      const { bin, data, port } = ctx
      const { pid, started } = record
      await create(record.file, JSON.stringify({ bin, data, port, pid, started, token }))
      await authenticate(ctx, record, token)
      return { url: ctx.url, stop: () => shutdown(ctx, record, token) }
    }
    await delay(100)
  }
  throw new Error('Recovery PostgreSQL startup timed out')
}
