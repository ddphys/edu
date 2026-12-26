import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { request, Server } from 'node:http'
import { duplexPair } from 'node:stream'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server.mjs'

// Exercise both HTTP parsers and the actual handler without binding a port.
// Only listen/address are virtual. Restore the prototype before sending requests.
async function boot(t, path, now) {
  let server
  const listen = t.mock.method(Server.prototype, 'listen', function (port, host, ready) {
    assert.equal(port, 0)
    assert.equal(host, '127.0.0.1')
    server = this
    this.address = () => ({ address: host, port: 43127 })
    ready()
    return this
  })
  let app
  try {
    app = await start({ path, port: 0, now })
  } finally {
    listen.mock.restore()
  }
  t.after(() => app?.close())

  function createConnection() {
    const [client, peer] = duplexPair()
    server.emit('connection', peer)
    return client
  }
  async function send(route, body, headers = {}) {
    const method = body === undefined ? 'GET' : 'POST'
    const res = await new Promise((resolve, reject) => {
      const req = request(app.origin + route, {
        method, createConnection,
        headers: { Origin: app.origin, 'X-DDFizz': '1', 'Content-Type': 'application/json', ...headers }
      }, resolve)
      req.on('error', reject)
      req.end(JSON.stringify(body))
    })
    let text = ''
    res.setEncoding('utf8')
    for await (const chunk of res) text += chunk
    assert.equal(res.headers['cache-control'], 'no-store', route)
    if (route.startsWith('/api/')) assert.match(res.headers['content-type'], /^application\/json\b/)
    const value = res.headers['content-type'].startsWith('application/json') ? JSON.parse(text) : text
    if (res.statusCode >= 400) {
      assert.deepEqual(Object.keys(value), ['message'], route)
      assert.ok(typeof value.message === 'string' && value.message.length > 0)
      assert.equal(res.headers['set-cookie'], undefined)
    }
    return { status: res.statusCode, value, headers: res.headers }
  }

  function client(user, cookie) {
    function raw(route, body, headers) {
      const data = body === undefined ? undefined : { _viewer: user.id, ...body }
      return send('/api' + route, data, { Cookie: cookie, 'X-Viewer': String(user.id), ...headers })
    }
    async function api(route, body, status = 200, headers) {
      const result = await raw(route, body, headers)
      assert.equal(result.status, status, route + ' returned ' + result.status + ', expected ' + status)
      return result.value
    }
    return { user, raw, api, switchTo: async id => client(await api('/preview', { id }), cookie) }
  }
  function enter(url) {
    const link = new URL(url)
    assert.equal(link.origin, app.origin)
    assert.equal(link.search, '')
    assert.ok(link.hash.startsWith('#login='))
    return send('/api/enter', { code: link.hash.slice(7) })
  }
  function authenticated(result) {
    assert.equal(result.status, 200)
    const [cookie] = result.headers['set-cookie']
    assert.match(cookie, /;\s*HttpOnly\b/i)
    assert.match(cookie, /;\s*SameSite=Strict\b/i)
    assert.match(cookie, /;\s*Path=\/api\b/i)
    return client(result.value, cookie.split(';')[0])
  }
  const teacher = authenticated(await enter(app.url))
  assert.equal(teacher.user.role, 'teacher')
  const invite = studentId => teacher.api('/invite', { studentId })
  async function login(studentId) {
    const student = authenticated(await enter((await invite(studentId)).url))
    assert.equal(student.user.role, 'student')
    assert.equal(student.user.id, studentId)
    assert.equal(student.user.canPreview, false)
    return student
  }
  async function pupil(name = 'Audit A') {
    return login((await teacher.api('/student', { name })).id)
  }
  return { teacher, enter, authenticated, invite, login, pupil, send, async close() {
    await app.close()
    app = null
  } }
}

async function pilot(t, { inspect = false } = {}) {
  let time = 1_800_000_000_000
  const now = () => time
  const advance = ms => { time += ms }
  // A second connection keeps this unique memory database alive across server restarts.
  const path = inspect ? 'file:audit-' + randomUUID() + '?mode=memory&cache=shared' : ':memory:'
  const db = inspect ? new DatabaseSync(path) : null
  if (db) {
    t.after(() => db.close())
    assert.equal(db.location(), null)
  }
  const open = () => boot(t, path, now)
  return { ...await open(), db, open, now, advance }
}

const numeric = (title = 'Scalar') => ({
  title, level: 3, topic: 'Audit', text: 'Synthetic ' + title, type: 'number',
  answer: -12.5, tolerance: 0.01, hints: ['first-private-cue', 'second-private-cue'],
  solution: 'private-solution-' + title
})
const choice = multiple => ({
  title: 'Selection', level: 3, topic: 'Audit', text: 'Synthetic selection', type: 'choice',
  options: ['north', 'east', 'south', 'west'], multiple, correct: multiple ? [1, 3] : [2],
  hints: [], solution: 'private-selection-solution'
})
const action = (id, kind, input) => ({ id, kind, ...(input === undefined ? {} : { input }), requestId: randomUUID() })
const answer = (id, text) => action(id, 'submit', [text])
const assign = (teacher, student, item) =>
  teacher.api('/assign', { studentId: student.user.id, taskId: item.id, version: item.version })
async function give(teacher, student, task = numeric()) {
  const { id: taskId, version } = await teacher.api('/draft', { task })
  const item = await teacher.api('/publish', { id: taskId, version })
  const { id } = await assign(teacher, student, item)
  return { id, item }
}
async function only(student) {
  const result = await student.api('/study')
  assert.deepEqual(Object.keys(result), ['assignments'])
  assert.equal(result.assignments.length, 1)
  return result.assignments[0]
}
function winner(results, failure = 409) {
  assert.deepEqual(results.map(r => r.status).sort(), [200, failure])
  return results.find(r => r.status === 200)
}
function publicOnly(row, { hints = [], solution = null } = {}) {
  assert.deepEqual(Object.keys(row).sort(),
    ['hints', 'id', 'solution', 'state', 'studentId', 'task', 'taskId', 'updatedAt', 'version'])
  const allowed = ['status', 'errors', 'hintsUsed', 'okParts', 'tried', 'xp', 'lockUntil']
  assert.ok(Object.keys(row.state).every(key => allowed.includes(key)))
  assert.deepEqual(row.hints, hints)
  assert.equal(row.state.hintsUsed, hints.length)
  assert.equal(row.solution, solution)
  assert.doesNotMatch(JSON.stringify(row), /"(answer|answers|correct|tolerance|attempts|input|private|rubric)":/)
}

test('HTTP boundaries reject unauthenticated, foreign, stale and mislabelled requests', async t => {
  const { teacher, send } = await pilot(t)
  assert.equal((await send('/api/me')).status, 401)
  assert.equal((await send('/api/roster')).status, 401)
  await teacher.api('/bank', undefined, 403, { 'X-DDFizz': '' })
  await teacher.api('/me', undefined, 403, { Host: 'foreign.invalid' })
  const update = { hideXp: true }
  for (const Origin of ['', 'http://foreign.invalid']) await teacher.api('/settings', update, 403, { Origin })
  await teacher.api('/settings', update, 415, { 'Content-Type': 'text/plain' })
  await teacher.api('/settings', { ...update, _viewer: undefined }, 409)
  assert.equal((await teacher.api('/me')).hideXp, false)
  assert.equal((await send('/app.mjs')).status, 200)
  for (const route of ['/server.mjs', '/server/seed.mjs', '/server/001.sql', '/server/store.mjs',
    '/data/pilot.sqlite', '/src/api/engine.js', '/public/content/answers.json', '/audit/checks.mjs']) {
    assert.equal((await send(route)).status, 404, route)
  }
  const logout = await teacher.raw('/exit', {})
  assert.equal(logout.status, 200)
  assert.match(logout.headers['set-cookie'][0], /Max-Age=0\b/i)
  await teacher.api('/bank', undefined, 401)
  await teacher.api('/settings', update, 401)
})

test('single-use invitations race, expire at the boundary and revoke across sessions', async t => {
  const { teacher, enter, invite, authenticated, login, now, advance } = await pilot(t)
  const { id: studentId } = await teacher.api('/student', { name: 'Audit A' })
  const old = await invite(studentId)
  const latest = await invite(studentId)
  assert.equal((await enter(old.url)).status, 401)
  assert.equal(latest.expiresAt, now() + 600_000)
  advance(latest.expiresAt - now())
  assert.equal((await enter(latest.url)).status, 401)
  const fresh = await invite(studentId)
  const first = authenticated(winner(await Promise.all([enter(fresh.url), enter(fresh.url)]), 401))
  assert.equal(first.user.id, studentId)
  assert.equal((await enter(fresh.url)).status, 401)
  const second = await login(studentId)
  const { id } = await give(teacher, first)
  const request = answer(id, '0')
  const saved = await first.api('/act', request)
  assert.deepEqual(await second.api('/act', request), saved)
  const pending = await invite(studentId)
  await teacher.api('/revoke', { studentId })
  for (const client of [first, second]) {
    await client.api('/study', undefined, 401)
    await client.api('/notes/cards', undefined, 401)
    await client.api('/act', request, 401)
    await client.api('/settings', { hideXp: true }, 401)
  }
  assert.equal((await enter(pending.url)).status, 401)
  const renewed = await login(studentId)
  assert.deepEqual(await only(renewed), saved.assignment)
  advance(8 * 3_600_000 - 1)
  await renewed.api('/me')
  advance(1)
  await renewed.api('/study', undefined, 401)
  await renewed.api('/act', request, 401)
})

test('roles, assignments, receipts, settings and attempt history are scoped to the active learner', async t => {
  const { teacher, pupil } = await pilot(t)
  const a = await pupil(), b = await pupil('Audit B')
  const { id, item } = await give(teacher, a)
  const other = await give(teacher, b, numeric('B only'))
  const ref = { id: item.id, version: item.version }
  const studentId = b.user.id
  const request = answer(id, '85761')
  const before = await teacher.api('/roster')
  for (const [route, data] of [
    ['/roster'], ['/bank'], ['/picks'], ['/picks', { version: 0, data: {} }],
    ['/preview', { id: teacher.user.id }], ['/draft', { task: numeric() }], ['/publish', ref],
    ['/student', { name: 'Audit C' }], ['/invite', { studentId }], ['/revoke', { studentId }],
    ['/assign', { taskId: item.id, version: item.version, studentId }],
    ['/import', { requestId: randomUUID(), tasks: [numeric()] }]
  ]) await a.api(route, data, 403)
  await teacher.api('/study', undefined, 403)
  await teacher.api('/act', request, 403)
  await a.api('/act', { ...request, id: other.id, studentId }, 404)
  await a.api('/act', { ...request, _viewer: studentId }, 409)
  assert.deepEqual(await teacher.api('/roster'), before)
  assert.equal((await only(a)).id, id)
  assert.equal((await only(b)).id, other.id)
  const wrong = await a.api('/act', request)
  assert.equal(wrong.kind, 'wrong')
  await b.api('/act', request, 404)
  const correct = await b.api('/act', { ...request, id: other.id, input: ['-12.5'] })
  assert.equal(correct.kind, 'correct')
  assert.deepEqual(await a.api('/act', request), wrong)
  assert.doesNotMatch(JSON.stringify(await only(a)), /85761|B only|attempts/)
  assert.doesNotMatch(JSON.stringify(await only(b)), /85761|attempts/)
  await a.api('/settings', { hideXp: true, studentId })
  assert.equal((await a.api('/me')).hideXp, true)
  assert.equal((await b.api('/me')).hideXp, false)
  const { attempts } = await teacher.api('/roster')
  assert.deepEqual(attempts.map(r => [r.studentId, r.assignmentId, r.kind, r.input]), [
    [studentId, other.id, 'correct', ['-12.5']], [a.user.id, id, 'wrong', ['85761']]
  ])
})

test('preview drops teacher routes and rejects stale reads and writes in either direction', async t => {
  const { teacher } = await pilot(t)
  const preview = await teacher.switchTo(2)
  assert.equal(preview.user.role, 'student')
  await preview.api('/bank', undefined, 403)
  await preview.api('/roster', undefined, 403)
  await preview.api('/study')
  await teacher.api('/me', undefined, 409)
  await teacher.api('/settings', { hideXp: true }, 409, { 'X-Viewer': '' })
  assert.equal((await preview.api('/me')).hideXp, false)
  const back = await preview.switchTo(teacher.user.id)
  await back.api('/bank')
  await preview.api('/study', undefined, 409)
  await preview.api('/notes/cards', { version: 0, data: { stale: true } }, 409)
  assert.deepEqual(await back.api('/notes/cards'), { data: {}, version: 0 })
})

test('multipart grading keeps keys private, stages hints and preserves solved fields and earned XP', async t => {
  const { teacher, pupil } = await pilot(t)
  const student = await pupil()
  const { answer: key, tolerance, ...fields } = numeric('Pair')
  const task = { ...fields, parts: [{ label: 'A', answer: key, tolerance }, { label: 'B', answer: 73 }] }
  const { id } = await give(teacher, student, task)
  const initial = await only(student)
  publicOnly(initial)
  assert.deepEqual(initial.task, {
    title: 'Pair', level: 3, topic: 'Audit', text: 'Synthetic Pair', type: 'number',
    parts: [{ label: 'A' }, { label: 'B' }], hintCount: 2
  })
  const hint = action(id, 'hint')
  const [first, retry] = await Promise.all([student.api('/act', hint), student.api('/act', hint)])
  assert.deepEqual(retry, first)
  assert.equal(first.kind, 'hint')
  const hints = [task.hints[0]]
  publicOnly(first.assignment, { hints })
  const submit = input => student.api('/act', action(id, 'submit', input))
  const invalid = await submit(['-12.50', '3 m'])
  assert.equal(invalid.kind, 'invalid')
  assert.deepEqual(invalid.assignment.state, first.assignment.state)
  const wrong = await submit(['−12,51', '85761'])
  assert.equal(wrong.kind, 'wrong')
  assert.deepEqual(wrong.assignment.state.okParts, [true, false])
  assert.equal(wrong.assignment.state.errors, 1)
  publicOnly(wrong.assignment, { hints })
  assert.deepEqual(await only(student), wrong.assignment)
  const correct = await submit(['', '73'])
  assert.equal(correct.kind, 'correct')
  assert.deepEqual(correct.assignment.state.okParts, [true, true])
  assert.equal(correct.assignment.state.xp, 11) // Level 3 gives 20, less 5 for one hint and 4 for one error.
  publicOnly(correct.assignment, { hints, solution: task.solution })
  assert.deepEqual(await student.api('/act', hint), first)
  assert.deepEqual(await only(student), correct.assignment)
  assert.doesNotMatch(JSON.stringify([first, invalid, wrong, correct]), /second-private-cue|85761/)
  assert.deepEqual((await teacher.api('/roster')).attempts.map(a => a.kind), ['correct', 'wrong', 'invalid', 'hint'])
})

test('choice grading conceals keys, remembers rejected single choices and accepts unordered sets', async t => {
  const { teacher, pupil } = await pilot(t)
  const student = await pupil()
  const single = await give(teacher, student, choice(false))
  const multi = await give(teacher, student, choice(true))
  for (const row of (await student.api('/study')).assignments) publicOnly(row)
  const submit = (id, input) => student.api('/act', action(id, 'submit', input))
  const wrong = await submit(single.id, [1])
  publicOnly(wrong.assignment)
  assert.deepEqual(wrong.assignment.state.tried, [1])
  const repeat = await submit(single.id, [1])
  assert.equal(repeat.kind, 'invalid')
  assert.equal(repeat.assignment.state.errors, 1)
  const right = await submit(single.id, [2])
  publicOnly(right.assignment, { solution: choice(false).solution })
  assert.equal(right.assignment.state.xp, 16)
  await student.api('/act', action(multi.id, 'submit', [1, 1]), 400)
  const partial = await submit(multi.id, [1])
  assert.equal(partial.kind, 'wrong')
  publicOnly(partial.assignment)
  assert.deepEqual(partial.assignment.state.tried ?? [], [])
  const full = await submit(multi.id, [3, 1])
  assert.equal(full.kind, 'correct')
  assert.equal(full.assignment.state.xp, 16)
  publicOnly(full.assignment, { solution: choice(true).solution })
})

// The pilot requires an answer before release. Legacy engine completion alone is insufficient.
for (const scenario of ['fresh', 'hint and invalid input']) {
  test('no solution without a valid answer on skip, retry, later action or study (' + scenario + ')', async t => {
    const { teacher, pupil } = await pilot(t)
    const student = await pupil()
    const { id } = await give(teacher, student)
    if (scenario !== 'fresh') {
      await student.api('/act', action(id, 'hint'))
      assert.equal((await student.api('/act', answer(id, 'invalid'))).kind, 'invalid')
    }
    const request = action(id, 'skip')
    const skipped = await student.api('/act', request)
    const replay = await student.api('/act', request)
    const later = await student.api('/act', answer(id, '-12.5'))
    const study = await only(student)
    assert.equal(skipped.kind, 'skipped')
    assert.equal(later.kind, 'noop')
    assert.equal(study.state.xp, 0)
    assert.equal(study.state.status, 'skipped')
    assert.deepEqual(replay, skipped)
    assert.equal((await teacher.api('/roster')).attempts.filter(a => a.kind === 'skipped').length, 1)
    const replies = { skip: skipped.assignment, replay: replay.assignment, noop: later.assignment, study }
    const leaks = Object.keys(replies).filter(k => replies[k].solution !== null)
    assert.deepEqual(leaks, [], 'Solution exposed without a valid answer via ' + leaks.join(', '))
    for (const row of Object.values(replies)) publicOnly(row, {
      hints: scenario === 'fresh' ? [] : [numeric().hints[0]]
    })
  })
}
