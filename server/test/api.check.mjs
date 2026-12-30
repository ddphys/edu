// Checks of the server against a real PostgreSQL: npm test --prefix server
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { promisify } from 'node:util'
import { createLocalApi } from '../../src/api/local.js'
import { memoryKv } from '../../src/api/progress.js'
import { createRemoteApi } from '../../src/api/remote.js'
import { canonical, parseText, serialize, blank, stamp } from '../../src/ege/data.js'
import { createLocalEgeStore } from '../../src/ege/store.js'
import { withServerSync } from '../../src/ege/sync.js'
import { courseTasks } from '../../src/lib.js'
import { mergeCourse } from '../../src/content/format.js'
import { hashPassword } from '../src/auth.js'
import { ROOT } from '../src/config.js'
import { importAtStart, importContent } from '../src/content.js'
import { createInvite } from '../src/teacher.js'
import { client, startServer } from './helpers.mjs'

const json = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content', file), 'utf8'))
const site = json('site.json')
const courses = site.courses.map((id) => mergeCourse(json(`courses/${id}/course.json`), json(`courses/${id}/answers.json`)))
const allTasks = courses.flatMap((c) => courseTasks(c).map((task) => ({ course: c, task })))
const numberTask = allTasks.find((x) => (x.task.type ?? 'number') === 'number' && !x.task.parts)
const [course, task] = [numberTask.course.id, numberTask.task.id]
const right = [String(numberTask.task.answer)]
const wrong = [String(numberTask.task.answer + 100)]

// The same content the site loads, read from disk
const source = {
  loadPublic: async () => ({ site, courses: site.courses.map((id) => json(`courses/${id}/course.json`)) }),
  loadPrivate: async (id) => json(`courses/${id}/answers.json`),
  imageUrl: (id, name) => `content/courses/${id}/images/${name}`,
}
const remoteFor = (browser, options = {}) => createRemoteApi({ source, kv: memoryKv(), fetch: browser.fetch, onAuthRequired: () => {}, ...options })

let server
before(async () => {
  server = await startServer()
  await server.pool.query('INSERT INTO users (login, name, password_hash, role) VALUES ($1, $1, $2, $3)', ['admin1', await hashPassword('admin-password'), 'admin'])
})
after(() => server?.destroy())

const teacher = async () => {
  const c = client(server)
  assert.equal((await c.post('api/login', { login: 'admin1', password: 'admin-password' })).status, 200)
  return c
}
const student = async (login, group = '10A') => {
  const c = client(server)
  const { code } = await createInvite(server.pool, { group })
  const r = await c.post('api/register', { invite: code, login, name: `Name ${login}`, password: 'password-123' })
  assert.equal(r.status, 200, r.body.error)
  return c
}

// http.request does not tidy up the path, unlike fetch
const raw = (pathname, headers = {}) =>
  new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.port, path: pathname, headers }, (res) => {
      let body = ''
      res.on('data', (d) => (body += d))
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }))
    }).on('error', reject)
  })

describe('answer keys stay on the server', () => {
  it('serves the site and the public part of courses', async () => {
    assert.match((await raw('/')).body, /<title>/)
    const pub = await raw(`/content/courses/${course}/course.json`)
    assert.equal(pub.status, 200)
    assert.doesNotMatch(pub.body, /"solution"|"correct"|"hints"/)
    assert.equal((await raw('/content/site.json')).status, 200)
    const image = courses.flatMap((c) => Object.keys(c.images ?? {}).map((n) => `/content/courses/${c.id}/images/${n}`))[0]
    assert.equal((await raw(image)).status, 200)
  })

  it('never gives answers.json to a visitor or a student, whatever the spelling', async () => {
    const file = `content/courses/${course}/answers.json`
    const spellings = [
      `/${file}`, `//${file}`, `/./${file}`, `/assets/../${file}`, `/assets/..%2f${file}`, `/assets/%2e%2e/${file}`,
      `/CONTENT/courses/${course}/answers.json`, `/Content/courses/${course}/answers.json`,
      `/content%2fcourses%2f${course}%2fanswers.json`, `/${file.replace('.json', '%2ejson')}`,
      `/content//courses/${course}/answers.json`, `/x/..%2f${file}`, `/${file}?x=1`, `/content/courses/${course}/images/..%2fanswers.json`,
    ]
    for (const p of spellings) {
      const r = await raw(p)
      assert.doesNotMatch(r.body, /"solution"/, `${p} gave the key (${r.status})`)
    }
    const s = await student('keys_student')
    assert.equal((await s.get(`content/courses/${course}/answers.json`)).status, 403)
    assert.equal((await (await teacher()).get(`content/courses/${course}/answers.json`)).status, 200)
  })

  it('refuses paths outside the site folder', async () => {
    for (const p of ['/..%2f..%2fetc%2fpasswd', '/assets/..%2f..%2f..%2fetc/passwd', '/.env', '/%00']) {
      const r = await raw(p)
      assert.ok(r.status === 404 || r.status === 400, `${p}: ${r.status}`)
    }
  })

  it('shows a problem without its answer until it is finished', async () => {
    const api = remoteFor(client(server))
    const shown = (await api.getRevealed(course, [task]))[task]
    assert.equal(shown.solution, null)
    assert.deepEqual(shown.hints, [])
    assert.doesNotMatch(JSON.stringify(shown), new RegExp(`"${String(numberTask.task.answer).replace('.', ',')}"`))
  })
})

describe('the same rules as without a server', () => {
  // Everything that depends on the clock or on the transport is dropped before comparing
  const plain = ({ stored, now, state, ...rest }) => ({ ...rest, state: state && { ...state, lockUntil: state.lockUntil > 0 } })
  const wrongInput = (t) => (t.type === 'choice' ? [(t.options.findIndex((_, i) => !t.correct.includes(i)) + t.options.length) % t.options.length] : (t.parts ?? [t]).map((p) => String(p.answer + 1000)))
  const rightInput = (t) => (t.type === 'choice' ? t.correct : (t.parts ?? [t]).map((p) => String(p.answer)))

  it(`gives identical results for all ${allTasks.length} problems`, async () => {
    const local = createLocalApi({ source, kv: memoryKv() })
    const remote = remoteFor(client(server))
    for (const [n, { course: c, task: t }] of allTasks.entries()) {
      const steps = [
        ['submitAnswer', t.type === 'choice' ? [] : (t.parts ?? [t]).map(() => '8 m/s')],
        ['submitAnswer', wrongInput(t)],
        ['takeHint'],
        ['submitAnswer', rightInput(t)],
        ['submitAnswer', rightInput(t)],
        ['skipTask'],
      ]
      if (n % 3 === 1) steps.splice(3, 1, ['skipTask'])
      for (const [method, input] of steps) {
        const args = input === undefined ? [c.id, t.id, { ms: 1000 }] : [c.id, t.id, input, { ms: 1000 }]
        const [a, b] = [await local[method](...args), await remote[method](...args)]
        assert.deepEqual(plain(b), plain(JSON.parse(JSON.stringify(a))), `${c.id}/${t.id} ${method}`)
      }
    }
    const [a, b] = [await local.getProgress(), await remote.getProgress()]
    assert.deepEqual(b.courses, JSON.parse(JSON.stringify(a.courses)))
    const strip = (j) => j.events.map(({ at, ...e }) => e)
    assert.deepEqual(strip(await remote.getAttempts()), strip(await local.getAttempts()))
  })

  it('pauses after repeated wrong answers, counted by the browser clock', async () => {
    const api = remoteFor(client(server))
    let last
    for (let i = 0; i < 3; i++) last = await api.submitAnswer(course, task, wrong)
    assert.ok(Math.abs(last.state.lockUntil - Date.now() - numberTask.course.cooldownSeconds * 1000) < 3000)
    assert.equal((await api.submitAnswer(course, task, right)).kind, 'locked')
  })

  it('answers video questions on the server', async () => {
    const found = courses.flatMap((c) => c.lessons.filter((l) => l.quiz?.length).map((l) => ({ c, l })))[0]
    if (!found) return
    const { c, l } = found
    const q = l.quiz[0]
    const api = remoteFor(client(server))
    const bad = (q.correct + 1) % q.options.length
    const first = await api.answerQuiz(c.id, l.id, 0, bad)
    assert.deepEqual([first.saved.ok, first.correct], [false, q.correct])
    // The correct option is known now, so a plain repeat must not turn the answer into a right one
    const again = await api.answerQuiz(c.id, l.id, 0, q.correct)
    assert.equal(again.saved.choice, bad)
    const retry = await api.answerQuiz(c.id, l.id, 0, q.correct, { retry: true })
    assert.equal(retry.saved.retried, true)
  })

  it('resets progress and keeps the journal', async () => {
    const api = remoteFor(client(server))
    await api.submitAnswer(course, task, right)
    const progress = await api.resetProgress(course)
    assert.equal(progress.courses[course], undefined)
    assert.deepEqual((await api.getAttempts()).events.map((e) => e.kind), ['correct', 'reset'])
  })
})

describe('no double counting', () => {
  it('counts a repeated request once', async () => {
    const c = client(server)
    const body = { course, task, input: wrong, requestId: 'same-request' }
    const a = await c.post('api/task/submit', body)
    const b = await c.post('api/task/submit', body)
    assert.equal(a.body.state.errors, 1)
    assert.equal(b.body.state.errors, 1)
    assert.equal((await c.get('api/attempts')).body.events.length, 1)
  })

  it('repeats a lost request with the same id', async () => {
    const browser = client(server)
    let drop = true
    const api = createRemoteApi({
      source, kv: memoryKv(), onAuthRequired: () => {},
      fetch: async (url, init) => {
        const response = await browser.fetch(url, init)
        if (drop && String(url).includes('task/submit')) {
          drop = false
          throw new TypeError('connection lost after the server answered')
        }
        return response
      },
    })
    await browser.post('api/task/hint', { course, task: 'no-such' }).catch(() => {})
    await api.saveSettings({ hideXp: true }) // creates the session
    await assert.rejects(api.submitAnswer(course, task, wrong))
    const again = await api.submitAnswer(course, task, wrong)
    assert.equal(again.state.errors, 1)
  })

  it('awards XP once for ten simultaneous correct answers', async () => {
    const c = client(server)
    await c.put('api/settings', { hideXp: false })
    const results = await Promise.all(Array.from({ length: 10 }, () => c.post('api/task/submit', { course, task, input: right })))
    assert.equal(results.filter((r) => r.body.kind === 'correct').length, 1)
    assert.equal(results.filter((r) => r.body.kind === 'noop').length, 9)
  })
})

describe('accounts', () => {
  it('refuses requests that another site could forge', async () => {
    const r = await fetch(`${server.base}api/task/skip`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ course, task }) })
    assert.equal(r.status, 403)
  })

  it('creates no account for a page view', async () => {
    const count = async () => (await server.pool.query('SELECT count(*) AS n FROM users')).rows[0].n
    const before = await count()
    const c = client(server)
    for (const url of ['api/me', 'api/progress', 'api/settings', 'api/attempts', 'api/export']) assert.equal((await c.get(url)).status, 200)
    assert.equal(await count(), before)
  })

  it('turns a guest into an account and keeps what was solved', async () => {
    const c = client(server)
    await c.post('api/task/submit', { course, task, input: right })
    const { code } = await createInvite(server.pool, { group: '11B' })
    const r = await c.post('api/register', { invite: code, login: 'Former_Guest', name: 'Ann', password: 'password-123' })
    assert.equal(r.status, 200)
    assert.deepEqual([r.body.user.guest, r.body.user.role, r.body.user.group], [false, 'student', '11B'])
    assert.equal((await c.get('api/progress')).body.progress.courses[course].tasks[task].status, 'correct')
    assert.equal((await client(server).post('api/register', { invite: code, login: 'second', name: 'B', password: 'password-123' })).status, 400)
  })

  // Return a real session snapshot only after a second tab has completed
  // registration. The transaction under test must recheck the guest row.
  async function raceGuestRegistration(t, login, competingRequest) {
    const guest = client(server)
    await guest.post('api/task/submit', { course, task, input: right })
    const original = (await guest.get('api/me')).body.user
    const before = (await guest.get('api/export')).body
    assert.ok(before.progress.courses[course].tasks[task].xp > 0)
    const { code, id } = await createInvite(server.pool, { group: '11B', uses: 2 })
    const body = { invite: code, login, name: login, password: 'password-123' }
    const query = server.pool.query.bind(server.pool)
    let winner
    t.mock.method(server.pool, 'query', async (...args) => {
      const snapshot = await query(...args)
      assert.equal(snapshot.rows[0].id, original.id)
      assert.equal(snapshot.rows[0].login, null)
      winner = await guest.post('api/register', body)
      return snapshot
    }, { times: 1 })
    const stale = await competingRequest(guest, body)
    assert.equal(winner?.status, 200)
    assert.equal(stale.status, 409)
    assert.equal((await server.pool.query('SELECT uses FROM invites WHERE id = $1', [id])).rows[0].uses, 1)
    const { user } = (await guest.get('api/me')).body
    assert.deepEqual([user.id, user.login], [original.id, login])
    const after = (await guest.get('api/export')).body
    assert.deepEqual(after.progress, before.progress)
    assert.deepEqual(after.attempts, before.attempts)
  }

  it('keeps the first guest registration and rolls back a competing invite use', async (t) => {
    await raceGuestRegistration(t, 'guest_race_first', (guest, body) =>
      guest.post('api/register', { ...body, login: 'guest_race_second' }))
  })

  it('does not transfer progress or attempts after another tab claimed the guest', async (t) => {
    const target = await student('guest_merge_target')
    await raceGuestRegistration(t, 'guest_merge_first', (guest) =>
      guest.post('api/login', { login: 'guest_merge_target', password: 'password-123' }))
    const record = (await target.get('api/export')).body
    assert.deepEqual(record.progress.courses, {})
    assert.deepEqual(record.attempts.events, [])
  })

  it('lets only one of two people take a single-use invite', async () => {
    const { code } = await createInvite(server.pool, {})
    const results = await Promise.all(['racer_a', 'racer_b'].map((login) => client(server).post('api/register', { invite: code, login, name: 'R', password: 'password-123' })))
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 400])
  })

  it('brings guest progress into the account on sign in, unless told not to', async () => {
    await student('returning')
    const guest = client(server)
    await guest.post('api/task/submit', { course, task, input: right })
    await guest.post('api/login', { login: 'RETURNING', password: 'password-123' })
    assert.equal((await guest.get('api/progress')).body.progress.courses[course].tasks[task].status, 'correct')

    await student('stranger')
    const shared = client(server)
    await shared.post('api/task/submit', { course, task, input: right })
    await shared.post('api/login', { login: 'stranger', password: 'password-123', keep: false })
    assert.deepEqual((await shared.get('api/progress')).body.progress.courses, {})
    await shared.post('api/logout')
    assert.equal((await shared.get('api/me')).body.user, null)
  })

  it('slows down password guessing', async () => {
    await student('guessed')
    const c = client(server)
    let status
    for (let i = 0; i < 12; i++) status = (await c.post('api/login', { login: 'guessed', password: 'nope-nope' })).status
    assert.equal(status, 429)
  })

  it('stores no password or session cookie as is', async () => {
    const dump = JSON.stringify([
      (await server.pool.query('SELECT password_hash FROM users')).rows,
      (await server.pool.query('SELECT token_hash FROM sessions')).rows,
      (await server.pool.query('SELECT code_hash FROM invites')).rows,
    ])
    assert.doesNotMatch(dump, /password-123|admin-password/)
  })
})

describe('progress collected before the server', () => {
  it('moves into the database once', async () => {
    const kv = memoryKv()
    const local = createLocalApi({ source, kv })
    await local.submitAnswer(course, task, wrong)
    await local.submitAnswer(course, task, right)
    await local.saveSettings({ hideXp: true })
    const before = await local.getProgress()

    const browser = client(server)
    const api = createRemoteApi({ source, kv, fetch: browser.fetch, onAuthRequired: () => {} })
    const after = await api.getProgress()
    assert.equal(after.courses[course].tasks[task].status, 'correct')
    assert.equal(after.courses[course].tasks[task].xp, before.courses[course].tasks[task].xp)
    assert.deepEqual((await api.getAttempts()).events.map((e) => e.kind), ['wrong', 'correct'])
    assert.equal((await api.getSettings()).hideXp, true)
    await createRemoteApi({ source, kv, fetch: browser.fetch }).getProgress()
    assert.equal((await api.getAttempts()).events.length, 2)
  })

  it('does not believe a forged "solved"', async () => {
    const c = client(server)
    const forged = { status: 'correct', xp: 100000, answers: wrong, okParts: [true] }
    await c.post('api/import', { progress: { courses: { [course]: { tasks: { [task]: forged } } } } })
    assert.deepEqual((await c.get('api/progress')).body.progress.courses, {})
    const pending = { status: 'pending', okParts: [true], errors: 1 }
    await c.post('api/import', { progress: { courses: { [course]: { tasks: { [task]: pending } } } } })
    assert.deepEqual((await c.post('api/revealed', { course, tasks: [task] })).body[task].answer, { parts: [null] })
  })
})

describe('trainers', () => {
  it('records reports, but not forged course events, and keeps them when offline', async () => {
    const browser = client(server)
    let online = false
    const api = createRemoteApi({
      source, kv: memoryKv(), onAuthRequired: () => {},
      fetch: (url, init) => (online ? browser.fetch(url, init) : Promise.reject(new TypeError('offline'))),
    })
    await api.logAttempt({ course: 'trainer-friction', task: 3, kind: 'wrong', input: ['slip'], ms: 1200 })
    online = true
    await api.logAttempt({ course: 'trainer-friction', task: 4, kind: 'correct', input: ['rest'], ms: 900 })
    assert.deepEqual((await api.getAttempts()).events.map((e) => [e.task, e.kind]), [['3', 'wrong'], ['4', 'correct']])
    const forged = await browser.post('api/log', { events: [{ course, task, kind: 'correct' }] })
    assert.equal(forged.body.saved, 0)
  })
})

describe('photos of solutions', () => {
  it('are visible to the author and the teacher only', async () => {
    const withPhoto = allTasks.find((x) => x.task.attach)
    const owner = await student('photographer')
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)])
    // No published problem allows photos yet: publish a copy of the course where one does
    let target = withPhoto && [withPhoto.course.id, withPhoto.task.id]
    if (!target) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-content-'))
      fs.cpSync(path.join(ROOT, 'public/content'), dir, { recursive: true })
      const file = path.join(dir, `courses/${course}/course.json`)
      const data = JSON.parse(fs.readFileSync(file, 'utf8'))
      for (const lesson of data.lessons) for (const t of (lesson.tasks ?? []).flatMap((x) => x.tasks ?? [x])) if (t.id === task) t.attach = true
      fs.writeFileSync(file, JSON.stringify(data))
      const result = await importContent(server.pool, dir)
      assert.deepEqual(result.changed, [course])
      fs.rmSync(dir, { recursive: true, force: true })
      target = [course, task]
    }
    const url = `api/attachments?course=${target[0]}&task=${target[1]}`
    const upload = (c, body, type = 'image/jpeg') => c.fetch(url, { method: 'POST', headers: { 'x-edu': '1', 'content-type': type }, body })
    const list = await (await upload(owner, jpeg)).json()
    assert.equal(list.length, 1)
    assert.equal((await owner.fetch(list[0].url)).status, 200)
    assert.equal((await client(server).get(list[0].url)).status, 404)
    assert.equal((await (await student('curious')).get(list[0].url)).status, 404)
    assert.equal((await (await teacher()).fetch(list[0].url)).status, 200)
    assert.equal((await upload(owner, Buffer.from('<svg/>'))).status, 400)
    for (let i = 0; i < 4; i++) await upload(owner, jpeg)
    assert.equal((await upload(owner, jpeg)).status, 409)
    assert.equal((await owner.delete(list[0].url)).body.length, 4)
  })
})

describe('the teacher', () => {
  it('sees students, frequent wrong answers and can reset a password', async () => {
    const s = await student('reported', '9C')
    await s.put('api/settings', { hideXp: true })
    await s.post('api/task/submit', { course, task, input: ['12345'] })
    const t = await teacher()
    const students = (await t.get('api/teacher/students')).body.students
    const row = students.find((x) => x.login === 'reported')
    assert.deepEqual([row.group, row.hideXp, row.solved], ['9C', true, 0])
    assert.ok(!students.some((x) => x.login === null), 'guests are left out by default')
    const problems = (await t.get(`api/teacher/problems?course=${course}`)).body.problems
    const problem = problems.find((p) => p.task === task)
    assert.ok(problem.frequentWrong.length && problem.wrong >= 1)
    assert.equal((await t.get(`api/teacher/students/${row.id}`)).body.attempts.events.length, 1)

    const { password } = (await t.post(`api/teacher/students/${row.id}/password`)).body
    assert.equal((await s.get('api/me')).body.user, null)
    assert.equal((await s.post('api/login', { login: 'reported', password })).status, 200)
    assert.equal((await t.delete(`api/teacher/students/${row.id}`)).status, 200)
    assert.equal((await server.pool.query('SELECT count(*) AS n FROM events WHERE user_id = $1', [row.id])).rows[0].n, 0)
  })

  it('is the only one with access to teacher data', async () => {
    const s = await student('nosy')
    for (const url of ['api/teacher/students', 'api/teacher/problems?course=demo', 'api/ege']) {
      assert.equal((await client(server).get(url)).status, 401, url)
      assert.equal((await s.get(url)).status, 403, url)
    }
    assert.equal((await s.post('api/teacher/invites', {})).status, 403)
  })

  it('merges the EGE form from two computers', async () => {
    const make = async () => {
      const t = await teacher()
      const store = withServerSync(createLocalEgeStore({ storage: memoryStorage(), win: null }), { fetch: t.fetch, delay: 5 })
      await store.ready
      return store
    }
    const a = await make()
    a.put('students', { id: 's1', name: 'Student One', goal: 80 })
    a.put('exams', { id: 'e1', studentId: 's1', title: 'Mock 1', scores: { 1: 1 } })
    await a.sync()
    const b = await make()
    assert.equal(b.getSnapshot().students[0].name, 'Student One')
    b.put('exams', { id: 'e1', studentId: 's1', title: 'Mock 1', scores: { 1: 1, 2: 1 } })
    await b.sync()
    await a.sync()
    assert.deepEqual(a.getSnapshot().exams[0].scores, { 1: 1, 2: 1 })
    a.remove('exams', 'e1')
    await a.sync()
    await b.sync()
    assert.equal(b.getSnapshot().exams.length, 0)
    assert.equal(a.getSnapshot().status, 'ok')
  })

  it('says that saving stopped when the teacher session ends', async () => {
    const t = await teacher()
    const store = withServerSync(createLocalEgeStore({ storage: memoryStorage(), win: null }), { fetch: t.fetch, delay: 5 })
    await store.ready
    await t.post('api/logout')
    store.put('students', { id: 's9', name: 'After Logout' })
    await store.sync()
    assert.equal(store.getSnapshot().status, 'err')
  })

  it('leaves the EGE form local without a teacher', async () => {
    const store = withServerSync(createLocalEgeStore({ storage: memoryStorage(), win: null }), { fetch: client(server).fetch })
    await store.ready
    store.put('students', { id: 's1', name: 'Local' })
    assert.equal(store.getSnapshot().status, 'ok')
  })
})

function memoryStorage() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }
}

describe('behind the HTTPS proxy', () => {
  it('marks the cookie secure for HTTPS and hides nothing behind a guest photo', async () => {
    const body = JSON.stringify({ hideXp: true })
    const headers = { 'content-type': 'application/json', 'x-edu': '1' }
    const over = await fetch(`${server.base}api/settings`, { method: 'PUT', headers: { ...headers, 'x-forwarded-proto': 'https' }, body })
    assert.match(over.headers.get('set-cookie'), /Secure/)
    assert.match(over.headers.get('set-cookie'), /HttpOnly/)
    const plainly = await fetch(`${server.base}api/settings`, { method: 'PUT', headers, body })
    assert.doesNotMatch(plainly.headers.get('set-cookie'), /Secure/)
    const photo = await client(server).fetch(`api/attachments?course=${course}&task=${task}`, { method: 'POST', headers: { 'x-edu': '1', 'content-type': 'image/jpeg' }, body: Buffer.from([0xff, 0xd8, 0xff]) })
    assert.equal(photo.status, 401)
  })
})

describe('operation', () => {
  it('keeps the previous courses when a new file is broken', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-content-'))
    fs.writeFileSync(path.join(dir, 'site.json'), '{ broken')
    const errors = []
    await importAtStart(server.pool, dir, { log: () => {}, error: (m) => errors.push(m) })
    assert.equal(errors.length, 1)
    assert.equal((await raw(`/content/courses/${course}/course.json`)).status, 200)
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('keeps everything across a restart', async () => {
    const c = await student('persistent')
    await c.post('api/task/submit', { course, task, input: right })
    await server.stop()
    await server.start()
    assert.equal((await c.get('api/progress')).body.progress.courses[course].tasks[task].status, 'correct')
  })

  it('administers from the command line', async () => {
    const run = (...args) =>
      promisify(execFile)(process.execPath, ['src/cli.js', ...args], { cwd: path.join(ROOT, 'server'), env: { ...process.env, DATABASE_URL: server.url } })
    assert.match((await run('user:create', '--login', 'from_cli')).stdout, /password \(shown once\)/)
    assert.match((await run('invite', '--group', '10A', '--uses', '25')).stdout, /account#invite=/)
    assert.match((await run('students')).stdout, /persistent/)
    assert.match((await run('problems', '--course', course)).stdout, /students/)
    await assert.rejects(run('user:delete', '--login', 'nobody'))
  })

  it('accepts no answers from strangers when guests are off', async () => {
    const closed = await startServer({ env: { GUESTS: 'false' } })
    try {
      let asked = 0
      const api = createRemoteApi({ source, kv: memoryKv(), fetch: client(closed).fetch, onAuthRequired: () => asked++ })
      await api.getProgress()
      await assert.rejects(api.submitAnswer(course, task, right), /приглашению/)
      assert.equal(asked, 1)
    } finally {
      await closed.destroy()
    }
  })
})
