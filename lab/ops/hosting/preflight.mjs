import {
  closeSync, constants, copyFileSync, fsyncSync, lstatSync, mkdtempSync, openSync,
  readFileSync, readdirSync, realpathSync, rmdirSync, unlinkSync
} from 'node:fs'
import { join, parse, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

const runtime = '24.24.0'
const version = 2
// Exact sqlite_schema produced by the lab's 001.sql and 002.sql, normalized for CRLF.
const expectedSchema = '8cb4f477d6efd040bc2706d6fea213a9c9fdfdbbc1109f0f1bc6c92ca57aac7a'

function requireCheck(ok) {
  if (!ok) throw new Error('Rejected')
}

export function supported(node, lts, now) {
  return node === runtime && lts === 'Krypton' && now < Date.UTC(2028, 3, 30)
}

function entry(path, directory = false) {
  const stat = lstatSync(path)
  requireCheck(!stat.isSymbolicLink() && realpathSync.native(path) === path)
  requireCheck(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1)
  return stat
}

function stageRoot(input) {
  requireCheck(typeof input === 'string' && input.trim() && !/^[\\/]{2}/.test(input))
  const path = resolve(input)
  requireCheck(path !== parse(path).root && !/^[\\/]{2}/.test(path))
  if (process.platform === 'win32') requireCheck(/^[A-Za-z]:\\[^:]+$/.test(path))
  entry(path, true)
  return path
}

function smallFile(path) {
  requireCheck(entry(path).size <= 4096)
  return readFileSync(path, 'utf8')
}

function settings(root) {
  const source = smallFile(join(root, 'preflight.json'))
  const config = JSON.parse(source)
  // Reject duplicate keys, including escaped aliases, before trusting the last value.
  const compact = source.replace(/"(?:\\.|[^"\\])*"|\s+/g, part => part[0] === '"' ? part : '')
  requireCheck(JSON.stringify(config) === compact)
  const { volumeId } = config
  requireCheck(typeof volumeId === 'string' && /^[a-f0-9]{32}$/.test(volumeId))
  requireCheck(isDeepStrictEqual(config, {
    mode: 'synthetic-offline', bind: '127.0.0.1', node: runtime, schema: version,
    storage: 'persistent-local', volumeId, web: 'web', database: 'data/pilot.sqlite',
    backup: 'backups', writers: 1, stopped: true
  }))
  return volumeId
}

function layout(root, id) {
  const web = join(root, 'web'), data = join(root, 'data'), backups = join(root, 'backups')
  for (const dir of [web, data, backups]) entry(dir, true)
  requireCheck(smallFile(join(data, '.volume-id')).trim() === id)
  requireCheck(isDeepStrictEqual(readdirSync(data).sort(), ['.volume-id', 'pilot.sqlite']))
  requireCheck(readdirSync(backups).length === 0) // dedicated rehearsal destination
  const path = join(data, 'pilot.sqlite')
  const stat = entry(path)
  requireCheck(stat.size >= 512 && stat.size <= 64 * 1024 * 1024 && (stat.mode & 0o222))
  for (const dir of [data, backups]) requireCheck(lstatSync(dir).mode & 0o222)
  closeSync(openSync(path, 'r+')) // no create, truncate, migration or seed
  return { web, data, backups, path }
}

function inspectWeb(dir, depth = 0) {
  requireCheck(depth < 20)
  if (depth === 0) requireCheck(entry(join(dir, 'index.html')).size > 0)
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    const directory = lstatSync(path).isDirectory()
    entry(path, directory)
    if (directory) inspectWeb(path, depth + 1)
    else requireCheck(/\.(html|css|mjs|woff2|svg)$/.test(name) && name !== 'checks.mjs')
  }
}

function inspect(db) {
  db.exec('PRAGMA temp_store=MEMORY; PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
  const first = sql => Object.values(db.prepare(sql).get())[0]
  requireCheck(first('PRAGMA journal_mode') === 'delete')
  requireCheck(first('PRAGMA user_version') === version)
  const rows = db.prepare('SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name').all()
  const schema = JSON.stringify(rows).replaceAll('\\r\\n', '\\n')
  requireCheck(createHash('sha256').update(schema).digest('hex') === expectedSchema)
  requireCheck(first('PRAGMA integrity_check') === 'ok' && !db.prepare('PRAGMA foreign_key_check').get())
  // Compare all rows including receipts and private state without logging any values.
  const hash = createHash('sha256')
  for (const { type, name } of rows) {
    if (type !== 'table') continue
    const stmt = db.prepare('SELECT * FROM "' + name + '" ORDER BY rowid')
    stmt.setReadBigInts(true)
    hash.update(name + '\n')
    for (const row of stmt.iterate()) {
      hash.update(JSON.stringify(row, (_, v) => typeof v === 'bigint' ? String(v) : v) + '\n')
    }
  }
  return hash.digest('hex')
}

function flush(path) {
  entry(path)
  const fd = openSync(path, 'r+')
  try { fsyncSync(fd) } finally { closeSync(fd) }
}

function scratch(parent) {
  const dir = mkdtempSync(join(parent, 'probe-'))
  const path = join(dir, 'probe.sqlite')
  return {
    path,
    remove() {
      for (const suffix of ['', '-journal', '-shm', '-wal']) {
        try { unlinkSync(path + suffix) } catch (e) { if (e.code !== 'ENOENT') throw e }
      }
      rmdirSync(dir)
    }
  }
}

async function drill(sqlite, source, digest, { data, backups }) {
  const snapshot = scratch(backups)
  try {
    await sqlite.backup(source, snapshot.path)
    flush(snapshot.path)
    const restore = scratch(data)
    try {
      copyFileSync(snapshot.path, restore.path, constants.COPYFILE_EXCL)
      flush(restore.path)
      const db = new sqlite.DatabaseSync(restore.path)
      try {
        requireCheck(inspect(db) === digest)
        db.exec('PRAGMA query_only=OFF; PRAGMA synchronous=EXTRA; BEGIN IMMEDIATE; ' +
          'CREATE TABLE restore_probe(id INTEGER PRIMARY KEY); INSERT INTO restore_probe VALUES(1); COMMIT')
      } finally { db.close() }
      const check = new sqlite.DatabaseSync(restore.path, { readOnly: true })
      try { requireCheck(check.prepare('SELECT id FROM restore_probe').get().id === 1) }
      finally { check.close() }
    } finally { restore.remove() }
  } finally { snapshot.remove() }
}

export async function preflight(input) {
  let gate = 'runtime'
  try {
    requireCheck(supported(process.versions.node, process.release.lts, Date.now()))
    const sqlite = await import('node:sqlite')
    gate = 'stage'
    const root = stageRoot(input)
    gate = 'config'
    const id = settings(root)
    gate = 'storage'
    const paths = layout(root, id)
    gate = 'web'
    inspectWeb(paths.web)
    gate = 'database'
    const source = new sqlite.DatabaseSync(paths.path, { readOnly: true })
    try {
      const digest = inspect(source)
      gate = 'backup-restore'
      await drill(sqlite, source, digest, paths)
      requireCheck(inspect(source) === digest)
    } finally { source.close() }
    return { offline: 'PASS', deployment: 'NO_GO' }
  } catch {
    return { offline: 'FAIL', gate, deployment: 'NO_GO' }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const result = await preflight(process.argv.length === 3 ? process.argv[2] : undefined)
  console.log(JSON.stringify(result))
  process.exitCode = result.offline === 'PASS' ? 0 : 1
}
