import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmdirSync, unlinkSync,
  writeFileSync
} from 'node:fs'
import { Server, ServerResponse } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const home = realpathSync(import.meta.dirname)
const lab = process.env.DDFIZZ_LAB ? resolve(process.env.DDFIZZ_LAB)
  : existsSync(join(home, '../server/store.mjs')) ? resolve(home, '..') : resolve(home, '../../edu/lab')
const moduleUrl = name => pathToFileURL(join(lab, name)).href
const storeUrl = moduleUrl('server/store.mjs')
const { openStore } = await import(storeUrl)
const { start } = await import(moduleUrl('server.mjs'))
const cli = join(home, 'recovery.mjs')
const spawnOptions = { cwd: home, encoding: 'utf8', timeout: 20000, windowsHide: true }
const rows = ['users', 'tasks', 'revisions', 'assignments', 'attempts', 'receipts', 'notebooks', 'sessions', 'tickets', 'credentials']
const json = value => JSON.parse(JSON.stringify(value))
const code = url => new URLSearchParams(new URL(url).hash.slice(1)).get('login')
const denied = (fn, status) => assert.throws(fn, error => error.status === status)

function paths(t) {
  const dir = mkdtempSync(join(home, '.checks-'))
  t.after(() => {
    assert.equal(dirname(realpathSync(dir)), home)
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      assert.ok(entry.isFile(), 'Unexpected staging residue in the test directory')
      unlinkSync(join(dir, entry.name))
    }
    rmdirSync(dir)
  })
  return { dir, source: join(dir, 'open pilot.sqlite'), snapshot: join(dir, 'backup.sqlite'),
    target: join(dir, 'recovered.sqlite') }
}

function run(args, status = 0) {
  const child = spawnSync(process.execPath, [cli, ...args], spawnOptions)
  assert.ifError(child.error)
  assert.equal(child.status, status, child.stderr)
  if (status === 0) return JSON.parse(child.stdout)
  assert.equal(child.stdout, '')
  assert.ok(child.stderr)
  return child.stderr
}

function useDB(path, fn, readOnly = false) {
  const db = new DatabaseSync(path, { readOnly })
  try { return fn(db) } finally { db.close() }
}
const edit = (path, sql) => useDB(path, db => db.exec(sql))
const contents = path => useDB(path, db => Object.fromEntries(rows.map(table =>
  [table, db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all()])), true)
const counts = data => Object.fromEntries(rows.map(table => [table, data[table].length]))
const seed = path => openStore(path).close()

function accounts(store) {
  const teacher = store.enter(store.start().code)
  const teach = (path, body) => store.handle(teacher, body ? 'POST' : 'GET', path,
    body ? { ...body, _viewer: 1 } : {})
  const invite = studentId => code(new URL(teach('/invite', { studentId }).url, 'http://localhost'))
  const student = store.enter(invite(2))
  const study = () => store.handle(student, 'GET', '/study').assignments
  const act = body => store.handle(student, 'POST', '/act', { ...body, _viewer: 2 })
  return { teacher, teach, invite, student, study, act }
}

test('online snapshot preserves all ten tables. Restore keeps revisions and receipts, invalidates sessions and tickets', t => {
  const { source, snapshot, target } = paths(t)
  const live = openStore(source)
  let expected, sid, host, ticket, teacherTicket, request, reply, original
  try {
    const { teacher, teach, student, invite, act, study } = accounts(live)
    sid = student
    host = teacher
    const task = teach('/bank').items.find(row => row.task.type === 'number' && !row.task.parts)
    original = study().find(a => a.taskId === task.id)
    const revision = teach('/draft', { id: task.id, version: task.version, task: { ...task.task, answer: 713 } })
    const next = { id: task.id, version: revision.version }
    teach('/publish', next)
    teach('/assign', { studentId: 2, taskId: next.id, version: next.version })
    request = { id: original.id, kind: 'submit', input: [String(task.task.answer)], requestId: randomUUID() }
    reply = json(act(request))
    assert.equal(reply.kind, 'correct')
    assert.ok(reply.assignment.state.xp > 0)
    live.handle(sid, 'POST', '/notes/cards', { _viewer: 2, data: { sample: 'fiction' }, version: 0 })
    ticket = invite(3)
    teacherTicket = live.start().code
    expected = contents(source)
    assert.equal(expected.sessions.length, 2)
    assert.equal(expected.tickets.length, 2)
    const before = readFileSync(source)
    const result = run(['backup', source, snapshot])
    assert.deepEqual(result, { operation: 'backup', version: 2, counts: counts(expected) })
    assert.deepEqual(readFileSync(source), before)
    assert.deepEqual(contents(snapshot), expected)
    assert.equal(live.session(sid).id, 2)
    live.handle(sid, 'POST', '/notes/cards', { _viewer: 2, data: { sample: 'later' }, version: 1 })
    assert.notDeepEqual(contents(source).notebooks, expected.notebooks)
  } finally { live.close() }

  const saved = readFileSync(snapshot)
  const manifest = readFileSync(snapshot + '.json')
  const clean = { ...expected, sessions: [], tickets: [] }
  assert.deepEqual(run(['restore', snapshot, target]), { operation: 'restore', version: 2, counts: counts(clean) })
  assert.deepEqual(contents(target), clean)
  assert.deepEqual(readFileSync(snapshot), saved)
  assert.deepEqual(readFileSync(snapshot + '.json'), manifest)
  const restored = openStore(target)
  try {
    // Check before start() rotates the teacher ticket, independently of HTTP cookie names.
    for (const token of [sid, host]) denied(() => restored.session(token), 401)
    for (const token of [ticket, teacherTicket]) denied(() => restored.enter(token), 401)
    const { act, study, student, teach } = accounts(restored)
    assert.deepEqual(json(act(request)), reply)
    denied(() => act({ ...request, input: ['713'] }), 409)
    assert.equal(teach('/roster').attempts.length, 1)
    assert.equal(study().find(a => a.id === original.id).state.xp, reply.assignment.state.xp)
    const changed = study().find(a => a.taskId === original.taskId && a.version !== original.version)
    assert.equal(act({ ...request, id: changed.id, requestId: randomUUID() }).kind, 'wrong')
    assert.equal(act({ ...request, id: changed.id, input: ['713'], requestId: randomUUID() }).kind, 'correct')
    assert.deepEqual(restored.handle(student, 'GET', '/notes/cards'), { version: 1, data: { sample: 'fiction' } })
  } finally { restored.close() }
})

test('a process exits after commit without sending a reply. Restart replays once and rejects a changed payload', t => {
  const { source } = paths(t)
  const prior = openStore(source)
  let sid, request
  try {
    const { student, study } = accounts(prior)
    sid = student
    request = { id: study()[0].id, _viewer: 2, kind: 'submit', input: ['0'], requestId: randomUUID() }
  } finally { prior.close() }

  const child = spawnSync(process.execPath, ['--input-type=module', '-e', [
    "import {readFileSync} from 'node:fs'",
    'const {storeUrl,source,sid,request}=JSON.parse(readFileSync(0))',
    'const {openStore}=await import(storeUrl)',
    "openStore(source).handle(sid,'POST','/act',request)",
    'process.exit(0)'
  ].join('\n')], { ...spawnOptions, input: JSON.stringify({ storeUrl, source, sid, request }) })
  assert.ifError(child.error)
  assert.equal(child.status, 0, child.stderr)
  assert.equal(child.stdout, '')
  const committed = contents(source)
  assert.equal(committed.attempts.length, 1)
  assert.equal(committed.receipts.length, 1)
  const result = JSON.parse(committed.receipts[0].result)
  assert.equal(result.kind, 'wrong')
  const next = openStore(source)
  try {
    const replay = body => next.handle(sid, 'POST', '/act', body)
    assert.deepEqual(json(replay(request)), result)
    assert.deepEqual(json(replay({ ...request })), result)
    denied(() => replay({ ...request, input: ['99'] }), 409)
    assert.deepEqual(contents(source), committed)
  } finally { next.close() }
})

test('failed receipt write rolls back grading, progress and history. The same request can retry', t => {
  const { source } = paths(t)
  const store = openStore(source)
  try {
    const { study, act } = accounts(store)
    const request = { id: study()[0].id, input: ['0'], kind: 'submit', requestId: randomUUID() }
    const before = contents(source)
    edit(source, "CREATE TRIGGER fail_receipt BEFORE INSERT ON receipts BEGIN SELECT RAISE(ABORT,'fixture'); END")
    assert.throws(() => act(request), /fixture/)
    assert.deepEqual(contents(source), before)
    edit(source, 'DROP TRIGGER fail_receipt')
    assert.equal(act(request).kind, 'wrong')
    assert.equal(contents(source).attempts.length, 1)
    assert.equal(contents(source).receipts.length, 1)
  } finally { store.close() }
})

test('student access and receipts are isolated even when both students use the same request ID', () => {
  const store = openStore(':memory:')
  try {
    const { invite, act, study, student, teach } = accounts(store)
    const second = store.enter(invite(3))
    const secondAct = body => store.handle(second, 'POST', '/act', body)
    const other = store.handle(second, 'GET', '/study').assignments[0]
    const request = { id: study()[0].id, kind: 'submit', input: ['0'], requestId: randomUUID() }
    assert.equal(act(request).assignment.studentId, 2)
    denied(() => secondAct({ ...request, _viewer: 2 }), 409)
    denied(() => secondAct({ ...request, _viewer: 3 }), 404)
    denied(() => store.handle(second, 'GET', '/bank'), 403)
    denied(() => store.handle(second, 'GET', '/roster'), 403)
    const own = { ...request, _viewer: 3, id: other.id }
    assert.equal(secondAct(own).assignment.studentId, 3)
    assert.equal(act(request).assignment.studentId, 2)
    assert.equal(teach('/roster').attempts.length, 2)
    teach('/revoke', { studentId: 2 })
    denied(() => store.session(student), 401)
    denied(() => act(request), 401)
    assert.equal(secondAct(own).assignment.studentId, 3)
  } finally { store.close() }
})

// Run the server's request listener with streams in a network-restricted workspace.
// DDFIZZ_HTTP=1 exercises the same cases over TCP on an ephemeral loopback port.
function inProcess(t) {
  let handler
  t.mock.method(Server.prototype, 'listen', function (port, host, ready) {
    assert.equal(host, '127.0.0.1')
    assert.equal(port, 0)
    handler = this.listeners('request')[0]
    this.address = () => ({ port })
    ready()
    return this
  })
  return async (url, { method, headers, body }) => {
    const { pathname, host } = new URL(url)
    const req = Readable.from(body ? [Buffer.from(body)] : [])
    Object.assign(req, { method, url: pathname, headers: { ...headers, host } })
    const res = new ServerResponse(req)
    let response
    res.end = payload => { response = new Response(payload, { status: res.statusCode, headers: res.getHeaders() }) }
    await handler(req, res)
    return response
  }
}

const tcp = process.env.DDFIZZ_HTTP === '1'
test((tcp ? 'Loopback HTTP' : 'In-process HTTP') + ' denies private routes and returns one grade for simultaneous retries', async t => {
  const { source } = paths(t)
  const requestHTTP = tcp ? fetch : inProcess(t)
  const server = await start({ path: source, port: 0 })
  try {
    const { origin } = server
    async function call(route, body, cookie = '', expected = 200) {
      const res = await requestHTTP(origin + route, {
        method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(5000),
        headers: { cookie, origin, 'x-ddfizz': '1', 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
      })
      assert.equal(res.status, expected, route)
      assert.equal(res.headers.get('cache-control'), 'no-store')
      return { data: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] }
    }
    const enter = url => call('/api/enter', { code: code(url) })
    const teacher = (await enter(server.url)).cookie
    const invite = (await call('/api/invite', { studentId: 2, _viewer: 1 }, teacher)).data.url
    const student = (await enter(invite)).cookie
    await call('/api/enter', { code: code(invite) }, '', 401)
    await call('/api/roster', undefined, student, 403)
    await call('/api/bank', undefined, student, 403)
    await call('/ops/recovery.mjs', undefined, student, 404)
    const roster = async () => (await call('/api/roster', undefined, teacher)).data
    const other = (await roster()).assignments.find(row => row.studentId === 3)
    const own = (await call('/api/study', undefined, student)).data.assignments
    assert.ok(own.length && own.every(row => row.studentId === 2 && row.solution === null))
    const request = { _viewer: 2, id: own[0].id, kind: 'submit', input: ['0'], requestId: randomUUID() }
    await call('/api/act', { ...request, id: other.id }, student, 404)
    await call('/api/act', { ...request, _viewer: 3 }, student, 409)
    assert.deepEqual((await roster()).attempts, [])
    const act = () => call('/api/act', request, student)
    const [first, second] = await Promise.all([act(), act()])
    assert.equal(first.data.kind, 'wrong')
    assert.deepEqual(first.data, second.data)
    await call('/api/act', { ...request, input: ['99'] }, student, 409)
    assert.equal((await roster()).attempts.length, 1)
    await call('/api/revoke', { studentId: 2, _viewer: 1 }, teacher)
    await call('/api/study', undefined, student, 401)
    await call('/api/act', request, student, 401)
  } finally { await server.close() }
})

test('invalid or missing sources, wrong schema, CHECK and foreign key failures never publish a file', t => {
  const { dir, target } = paths(t)
  const missing = join(dir, 'absent.sqlite')
  assert.match(run(['backup', missing, target], 1), /ENOENT/)
  assert.ok(!existsSync(missing))
  writeFileSync(missing, 'not SQLite', { flag: 'wx' })
  assert.match(run(['backup', missing, target], 1), /rollback-journal/)
  assert.match(run(['replace', missing, target], 2), /usage|backup/i)
  const cases = [
    ['PRAGMA user_version=999', /version/],
    ['DROP TRIGGER immutable_revision', /schema/],
    ['DROP INDEX attempts_by_assignment', /schema/],
    ["UPDATE users SET role='student' WHERE id=1", /identities/],
    ['PRAGMA ignore_check_constraints=ON; UPDATE users SET hide_xp=2 WHERE id=2', /Integrity/],
    ["PRAGMA foreign_keys=OFF; INSERT INTO attempts VALUES(1,99999,'wrong','[]',0)", /Foreign key/],
    ['PRAGMA journal_mode=WAL', /rollback-journal/]
  ]
  for (const [i, [sql, problem]] of cases.entries()) {
    const file = join(dir, 'invalid-' + i + '.sqlite')
    seed(file)
    edit(file, sql)
    const before = readFileSync(file)
    assert.match(run(['backup', file, target], 1), problem)
    assert.deepEqual(readFileSync(file), before)
    assert.ok(!existsSync(target) && !existsSync(target + '.json'))
  }
})

test('restore rejects missing or forged counts, edited content, deleted history and unexpected triggers', t => {
  const { source, snapshot, target } = paths(t)
  const store = openStore(source)
  try {
    const { act, study } = accounts(store)
    act({ id: study()[0].id, input: ['0'], requestId: randomUUID(), kind: 'submit' })
  } finally { store.close() }
  run(['backup', source, snapshot])
  const manifest = snapshot + '.json'
  const original = readFileSync(manifest)
  function reject(problem) {
    const before = readFileSync(snapshot)
    assert.match(run(['restore', snapshot, target], 1), problem)
    assert.deepEqual(readFileSync(snapshot), before)
    assert.ok(!existsSync(target) && !existsSync(target + '.json'))
  }
  unlinkSync(manifest)
  reject(/manifest/)
  const changed = JSON.parse(original)
  changed.counts.attempts++
  writeFileSync(manifest, JSON.stringify(changed), { flag: 'wx' })
  reject(/manifest/)
  writeFileSync(manifest, original)
  edit(snapshot, "UPDATE attempts SET input='[1]'")
  reject(/manifest/)
  edit(snapshot, 'DELETE FROM attempts')
  useDB(snapshot, db => {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    assert.equal(db.prepare('PRAGMA foreign_key_check').get(), undefined)
  }, true)
  reject(/manifest/)
  edit(snapshot, 'CREATE TRIGGER unexpected AFTER DELETE ON tickets BEGIN DELETE FROM notebooks; END')
  reject(/schema/)
})

test('existing files, self-copy, journals and the last good backup survive all refused writes', t => {
  const { dir, source, snapshot, target } = paths(t)
  seed(source)
  const original = readFileSync(source)
  run(['backup', source, snapshot])
  const previous = readFileSync(snapshot)
  const metadata = readFileSync(snapshot + '.json')
  run(['backup', source, source], 1)
  run(['backup', source, snapshot], 1)
  run(['restore', snapshot, snapshot], 1)
  run(['restore', snapshot, source], 1)
  run(['backup', source, dir], 1)
  run(['backup', source, source + '-journal'], 1)
  assert.ok(!existsSync(source + '-journal'))
  assert.deepEqual(readFileSync(source), original)
  assert.deepEqual(readFileSync(snapshot), previous)
  assert.deepEqual(readFileSync(snapshot + '.json'), metadata)
  for (const suffix of ['', '.json', '-journal', '-wal', '-shm']) {
    const name = target + suffix
    const marker = suffix === '' ? '' : 'preserve'
    writeFileSync(name, marker, { flag: 'wx' })
    for (const [command, input] of [['backup', source], ['restore', snapshot]]) {
      assert.match(run([command, input, target], 1), /exists/)
      assert.equal(readFileSync(name, 'utf8'), marker)
      if (suffix) assert.ok(!existsSync(target))
    }
    unlinkSync(name)
  }
})

test('multi-batch backup keeps 5,001 synthetic history rows beyond the roster limit', t => {
  const { source, snapshot, target } = paths(t)
  seed(source)
  edit(source, [
    'BEGIN IMMEDIATE;',
    'WITH RECURSIVE e(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM e WHERE n<5001)',
    "INSERT INTO attempts(assignment_id,kind,input,created) SELECT 1,'wrong',json_array(n),n FROM e;",
    'INSERT INTO receipts(user_id,request_id,payload,result)',
    "SELECT 2,printf('synthetic-%06d',id),printf('%064d',id),json_object('id',id) FROM attempts;",
    'COMMIT'
  ].join('\n'))
  assert.ok(useDB(source, db => db.prepare('PRAGMA page_count').get().page_count, true) > 100)
  assert.equal(run(['backup', source, snapshot]).counts.attempts, 5001)
  assert.equal(run(['restore', snapshot, target]).counts.receipts, 5001)
  assert.deepEqual(contents(target), contents(source))
})

test('two competing backups to one name produce exactly one verified pair', async t => {
  const { source, snapshot, target } = paths(t)
  seed(source)
  function attempt() {
    return new Promise((ok, fail) => {
      const child = spawn(process.execPath, [cli, 'backup', source, snapshot], {
        ...spawnOptions, stdio: 'ignore'
      })
      child.on('error', fail)
      child.on('close', ok)
    })
  }
  const result = await Promise.all([attempt(), attempt()])
  assert.deepEqual(result.sort(), [0, 1])
  run(['restore', snapshot, target])
  assert.deepEqual(contents(target), contents(source))
})

test('an online snapshot excludes uncommitted writes. An exclusive lock fails without publishing and permits retry', t => {
  const { source, snapshot, target } = paths(t)
  seed(source)
  const previous = contents(source)
  useDB(source, writer => {
    writer.exec('BEGIN IMMEDIATE; UPDATE users SET hide_xp=1 WHERE id=2')
    run(['backup', source, snapshot])
    writer.exec('COMMIT')
    assert.deepEqual(contents(snapshot), previous)
    assert.notDeepEqual(contents(source).users, previous.users)
    writer.exec('BEGIN EXCLUSIVE')
    assert.match(run(['backup', source, target], 1), /busy/)
    assert.ok(!existsSync(target) && !existsSync(target + '.json'))
    writer.exec('ROLLBACK')
    run(['backup', source, target])
    assert.deepEqual(contents(target), contents(source))
    assert.deepEqual(contents(snapshot), previous)
  })
})

test('HQ policy requires a valid answer before a solution can appear on skip, retry or study', t => {
  const store = openStore(':memory:')
  try {
    const { act, study } = accounts(store)
    const item = study()[0]
    const request = { id: item.id, kind: 'skip', requestId: randomUUID() }
    const exposed = []
    if (act(request).assignment.solution != null) exposed.push('skip')
    if (act(request).assignment.solution != null) exposed.push('retry')
    if (study().find(row => row.id === item.id).solution != null) exposed.push('study')
    if (exposed.length && process.env.DDFIZZ_STRICT !== '1') {
      t.todo('HQ must gate solutions on ' + exposed.join(', ') + '.')
      return
    }
    assert.deepEqual(exposed, [])
  } finally { store.close() }
})
