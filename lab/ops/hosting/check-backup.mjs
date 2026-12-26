#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { checkSetup } from './check-config.mjs'

// Synthetic only. Never accept a database path or run the HTTP launcher.
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const denied = error => error.status === 401

function inspect(db) {
  checkSetup(db)
  const rows = db.prepare('PRAGMA integrity_check').all()
  assert.ok(rows.length === 1 && rows[0].integrity_check === 'ok', 'Integrity failure')
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'Foreign key failure')
  for (const table of ['tasks','revisions','assignments','attempts','receipts','notebooks','sessions','tickets']) {
    db.prepare('SELECT 1 FROM ' + table + ' LIMIT 1').get()
  }
}

function readChecked(path) {
  const db = new DatabaseSync(path, { readOnly: true })
  try { inspect(db) } finally { db.close() }
}

function recover(operation, from, to, refusal) {
  const existed = existsSync(to)
  const script = fileURLToPath(new URL('../recovery.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [script, operation, from, to], {
    cwd: import.meta.dirname, encoding: 'utf8', windowsHide: true, timeout: 30000
  })
  assert.equal(result.status, refusal ? 1 : 0)
  if (refusal) {
    assert.match(result.stderr, refusal)
    if (!existed) {
      assert.equal(existsSync(to), false)
      assert.equal(existsSync(to + '.json'), false)
    }
    return
  }
  const report = JSON.parse(result.stdout)
  assert.equal(report.operation, operation)
  assert.equal(report.version, 2)
  assert.equal(report.counts.sessions, operation === 'backup' ? 2 : 0)
  assert.equal(report.counts.tickets, operation === 'backup' ? 1 : 0)
  assert.equal(report.counts.credentials, 1)
  assert.equal(report.counts.attempts, 1)
  assert.equal(report.counts.receipts, 1)
}

async function drill(dir) {
  const { openStore } = await import('../../server/store.mjs')
  const source = join(dir, 'source.sqlite')
  const snapshot = join(dir, 'snapshot.sqlite')
  const target = join(dir, 'restored.sqlite')
  const bad = join(dir, 'negative.sqlite')
  const account = { login: 'sample-operator', password: randomBytes(24).toString('hex') }
  const action = { _viewer: 2, id: 1, kind: 'hint', requestId: 'offline-hint-001' }
  recover('backup', source, snapshot, /ENOENT/)
  writeFileSync(bad, '', { flag: 'wx' })
  recover('backup', bad, snapshot, /rollback-journal/)
  unlinkSync(bad)
  let teacher, student, ticket, checksum
  const store = openStore(source)
  try {
    assert.throws(() => readChecked(source), /Teacher setup required/)
    const first = store.enter(store.start().code)
    teacher = await store.accounts.enroll(first, { ...account, _viewer: 1 })
    assert.equal(store.start(), null)
    const invite = id => store.handle(teacher, 'POST', '/invite',
      { _viewer: 1, studentId: id }, 'https://pilot.invalid:8443').url.split('#login=')[1]
    student = store.enter(invite(2))
    ticket = invite(3)
    assert.equal(ticket.length, 64)
    assert.equal(store.handle(student, 'POST', '/act', action).kind, 'hint')
    readChecked(source)
    recover('backup', source, snapshot)
    readChecked(snapshot)
    checksum = digest(snapshot)
    recover('backup', source, snapshot, /already exists/)
    // A later committed change must remain on the source only.
    store.handle(student, 'POST', '/settings', { _viewer: 2, hideXp: true })
    assert.equal(store.session(student).hideXp, true)
    // Restoring an older credential row also rolls back password changes.
    await store.accounts.enroll(teacher, { _viewer: 1, login: account.login,
      currentPassword: account.password, password: randomBytes(24).toString('hex') })
    await assert.rejects(() => store.accounts.login(account), denied)
  } finally { store.close() }

  const original = digest(source)
  recover('restore', snapshot, source, /already exists/)
  writeFileSync(bad, readFileSync(snapshot).subarray(0, 100), { flag: 'wx' })
  writeFileSync(bad + '.json', readFileSync(snapshot + '.json'), { flag: 'wx' })
  recover('restore', bad, target, /Recovery stopped/)
  assert.throws(() => readChecked(bad))
  unlinkSync(bad)
  writeFileSync(bad, readFileSync(snapshot), { flag: 'wx' })
  function change(sql) {
    const db = new DatabaseSync(bad)
    try { db.exec(sql) } finally { db.close() }
  }
  change('UPDATE users SET hide_xp=1 WHERE id=2')
  recover('restore', bad, target, /differ from the snapshot manifest/)
  change('PRAGMA user_version=999')
  recover('restore', bad, target, /Unsupported schema version/)
  change('PRAGMA user_version=2; PRAGMA foreign_keys=OFF; UPDATE attempts SET assignment_id=-1')
  recover('restore', bad, target, /Foreign key check failed/)

  recover('restore', snapshot, target)
  readChecked(target)
  const restored = openStore(target)
  try {
    assert.throws(() => restored.session(teacher), denied)
    assert.throws(() => restored.session(student), denied)
    assert.throws(() => restored.enter(ticket), denied)
    assert.equal(restored.start(), null)
    const sid = await restored.accounts.login(account)
    const invite = restored.handle(sid, 'POST', '/invite',
      { _viewer: 1, studentId: 2 }, 'https://pilot.invalid:8443')
    const fresh = restored.enter(invite.url.split('#login=')[1])
    assert.equal(restored.handle(fresh, 'POST', '/act', action).kind, 'hint')
    const roster = restored.handle(sid, 'GET', '/roster')
    assert.equal(roster.students.find(s => s.id === 2).hideXp, false)
    assert.equal(roster.attempts.length, 1)
    assert.equal(roster.attempts[0].kind, 'hint')
    assert.equal(roster.assignments.find(a => a.id === 1).hintsUsed, 1)
    restored.handle(sid, 'POST', '/settings', { _viewer: 1, hideXp: true })
  } finally { restored.close() }
  readChecked(target)
  const reopened = openStore(target)
  try {
    assert.equal(reopened.session(await reopened.accounts.login(account)).hideXp, true)
  } finally { reopened.close() }
  assert.ok(digest(source) === original && digest(snapshot) === checksum)
}

try {
  assert.equal(process.argv.length, 2)
  assert.equal(process.versions.node.split('.')[0], '24')
  const dir = mkdtempSync(join(import.meta.dirname, '.drill-'))
  try { await drill(dir) } finally {
    for (const entry of readdirSync(dir)) {
      if (/^(source|snapshot|restored|negative)\.sqlite(-journal|-wal|-shm|\.json)?$/.test(entry)) unlinkSync(join(dir, entry))
    }
    rmdirSync(dir)
  }
  console.log('PASS synthetic v2 backup, isolated restore, revoked tickets/sessions, login and persistent writes.')
  console.log('PASS replayed hint once. Refused missing/empty source, missing setup, overwrite, truncation, drift and broken references.')
  console.log('STOP before exposure. A password changed after backup worked again on restore.')
} catch (error) {
  const line = error.stack?.match(/check-backup\.mjs:(\d+):/)?.[1] ?? 'unknown'
  console.error('STOP synthetic backup drill failed near line ' + line + '. Check Node 24 and lab compatibility.')
  process.exitCode = 1
}
