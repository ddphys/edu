import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import {
  chmodSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, symlinkSync, unlinkSync, writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preflight, supported } from './preflight.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const example = JSON.parse(readFileSync(join(here, 'preflight.example.json'), 'utf8'))
// Only fixture construction reads the lab. No server imports or student records.
const migrations = ['001', '002'].map(id =>
  readFileSync(join(here, '../../server', id + '.sql'), 'utf8'))

function fixture(t) {
  const root = mkdtempSync(join(here, 'stage-'))
  t.after(() => {
    assert.equal(dirname(root), here)
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  })
  const at = (...parts) => join(root, ...parts)
  for (const dir of ['data', 'backups', 'web']) mkdirSync(at(dir))
  const config = patch => writeFileSync(at('preflight.json'), JSON.stringify({ ...example, ...patch }))
  config({})
  writeFileSync(at('data', '.volume-id'), example.volumeId)
  writeFileSync(at('web', 'index.html'), '<!doctype html>')
  const path = at('data', 'pilot.sqlite')
  const run = sql => {
    const db = new DatabaseSync(path)
    try { db.exec(sql) } finally { db.close() }
  }
  run(migrations.join('\n') + "\nINSERT INTO users(role,name) VALUES('teacher','synthetic-only')")
  const cli = (...options) => spawnSync(process.execPath, [...options, join(here, 'preflight.mjs'), root],
    { encoding: 'utf8' })
  return { root, at, path, config, run, cli }
}

function clean({ at }) {
  assert.deepEqual(readdirSync(at('backups')), [])
  assert.deepEqual(readdirSync(at('data')).sort(), ['.volume-id', 'pilot.sqlite'])
}

async function rejects(root, gate) {
  assert.deepEqual(await preflight(root), { offline: 'FAIL', gate, deployment: 'NO_GO' })
}

test('approved runtime only, stop by scheduled end of support', () => {
  const date = Date.UTC(2026, 11, 27)
  assert.ok(supported('24.24.0', 'Krypton', date))
  assert.ok(!supported('24.24.0', 'Krypton', Date.UTC(2028, 3, 30)))
  assert.ok(!supported('24.24.0', undefined, date))
  for (const v of ['22.0.0', '24.0.0', '24.24.0-rc.1', '26.0.0']) {
    assert.ok(!supported(v, 'Krypton', date))
  }
})

test('real lab v2, repeatable CLI, byte-identical source and no scratch residue', async t => {
  const f = fixture(t)
  const before = readFileSync(f.path)
  const result = f.cli()
  assert.equal(result.status, 0, result.stdout)
  const pass = { offline: 'PASS', deployment: 'NO_GO' }
  assert.deepEqual(JSON.parse(result.stdout), pass)
  assert.deepEqual(await preflight(f.root), pass)
  assert.deepEqual(readFileSync(f.path), before)
  clean(f)
})

test('malformed, duplicate, extra, missing or unsafe config never passes or leaks', async t => {
  const { root, config, at, cli } = fixture(t)
  const secret = 'PREFLIGHT_SENTINEL_DO_NOT_ECHO'
  for (const patch of [
    { bind: '0.0.0.0' }, { bind: '::' }, { bind: 'localhost' }, { stopped: false },
    { writers: 2 }, { schema: '2' }, { schema: 1 }, { node: '26.0.0' },
    { storage: 'unknown' }, { storage: undefined }, { volumeId: null },
    { database: ':memory:' }, { database: 'web/pilot.sqlite' }, { database: '../pilot.sqlite' },
    { backup: 'data' }, { backup: 'WEB' }, { web: '.' }, { web: 'web/../data' },
    { mode: 'production' }, { password: secret }
  ]) {
    config(patch)
    await rejects(root, 'config')
  }
  for (const source of [JSON.stringify({ ...example, key: secret }), '{' + secret,
    '{"bind":"0.0.0.0",' + JSON.stringify(example).slice(1)]) {
    writeFileSync(at('preflight.json'), source)
    const result = cli()
    assert.equal(result.status, 1)
    assert.deepEqual(JSON.parse(result.stdout), { offline: 'FAIL', gate: 'config', deployment: 'NO_GO' })
    assert.ok(!(result.stdout + result.stderr).includes(secret))
  }
})

test('missing volume, wrong marker, absent or busy database and nonempty backup destination', async t => {
  const { root, at, path } = fixture(t)
  for (const name of ['-journal', '-wal', '-shm']) {
    writeFileSync(path + name, '')
    await rejects(root, 'storage')
    unlinkSync(path + name)
  }
  const old = at('backups', 'existing.sqlite')
  writeFileSync(old, 'preserve')
  await rejects(root, 'storage')
  assert.equal(readFileSync(old, 'utf8'), 'preserve')
  unlinkSync(old)
  const marker = at('data', '.volume-id')
  writeFileSync(marker, 'unverified')
  await rejects(root, 'storage')
  unlinkSync(marker)
  await rejects(root, 'storage')
  writeFileSync(marker, example.volumeId)
  unlinkSync(path)
  await rejects(root, 'storage')
  assert.deepEqual(readdirSync(at('data')), ['.volume-id'])
  rmSync(at('data'), { recursive: true })
  await rejects(root, 'storage')
})

test('read-only database fails without writing', async t => {
  const { root, path } = fixture(t)
  chmodSync(path, 0o444)
  try { await rejects(root, 'storage') } finally { chmodSync(path, 0o600) }
})

test('hard links, nested web links, junctions and private web files rejected', async t => {
  const { root, path, at } = fixture(t)
  const asset = at('web', 'file.mjs')
  linkSync(path, asset)
  await rejects(root, 'storage')
  unlinkSync(asset)
  for (const name of ['answers.json', 'checks.mjs', 'NOTES.md']) {
    writeFileSync(at('web', name), '{}')
    await rejects(root, 'web')
    unlinkSync(at('web', name))
  }
  const alias = at('web', 'nested')
  symlinkSync(at('data'), alias, 'junction')
  await rejects(root, 'web')
  await rejects(alias, 'stage')
  unlinkSync(alias)
  rmSync(at('backups'), { recursive: true })
  symlinkSync(at('web'), at('backups'), 'junction')
  await rejects(root, 'storage')
})

test('corruption, stale, future, incomplete or forged schema and broken foreign keys', async t => {
  const { root, path, run } = fixture(t)
  for (const sql of [
    'PRAGMA user_version=1', 'PRAGMA user_version=3', 'DROP TABLE credentials',
    'DROP TRIGGER immutable_revision',
    "PRAGMA foreign_keys=OFF; INSERT INTO sessions VALUES('fake',42,43,0)"
  ]) {
    unlinkSync(path)
    run(migrations.join('\n') + '\n' + sql)
    await rejects(root, 'database')
  }
  unlinkSync(path)
  run('PRAGMA user_version=2')
  await rejects(root, 'database')
  writeFileSync(path, Buffer.alloc(1024, 97))
  await rejects(root, 'database')
})

test('restore failure is fatal, removes both temporary copies and preserves source', async t => {
  const f = fixture(t)
  const bytes = readFileSync(f.path)
  const original = DatabaseSync.prototype.exec
  let reached = false
  t.mock.method(DatabaseSync.prototype, 'exec', function (sql) {
    if (sql.includes('CREATE TABLE restore_probe')) {
      reached = true
      throw new Error('simulated failed commit')
    }
    return original.call(this, sql)
  })
  await rejects(f.root, 'backup-restore')
  assert.ok(reached)
  clean(f)
  assert.deepEqual(readFileSync(f.path), bytes)
})
