import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { contentToFiles } from '../../src/content/format.js'
import { DEFAULT_XP_RULES } from '../../src/lib.js'
import { createInvite } from '../src/teacher.js'
import { client, startServer, requireLocalTestDatabase } from './helpers.mjs'

const course = 'qa-concurrent'
const task = 'sum'
const group = '11A'
const password = 'fixture-only'

async function fixture(t) {
  requireLocalTestDatabase()
  const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-concurrent-'))
  const contentDir = path.join(distDir, 'content')
  let server
  t.after(async () => {
    try {
      await server?.destroy()
    } finally {
      fs.rmSync(distDir, { recursive: true, force: true })
    }
  })
  const files = contentToFiles({
    site: { title: 'QA' },
    courses: [{
      ...DEFAULT_XP_RULES, id: course, title: 'QA',
      lessons: [{ id: 'practice', title: 'Practice', tasks: [{
        id: task, title: 'Sum', level: 3, text: '2 + 3', answer: 5,
        hints: ['Count up', 'Start at two'], solution: 'Five', attach: true,
      }] }],
    }],
  })
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(contentDir, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(data))
  }
  server = await startServer({ distDir, env: { GUESTS: 'false', CONTENT_DIR: contentDir } })
  return server
}

async function ok(request) {
  const { status, body } = await request
  assert.equal(status, 200, body?.error)
  return body
}

const register = (device, invite, login) =>
  device.post('api/register', { invite, login, name: login, password })

test('a shared invitation admits exactly its capacity and creates no rejected accounts', async (t) => {
  const server = await fixture(t)
  const { code } = await createInvite(server.pool, { group, uses: 2 })
  const devices = Array.from({ length: 5 }, () => client(server))
  const results = await Promise.all(devices.map((device, i) => register(device, code, 'racer_' + i)))
  assert.deepEqual(results.map(r => r.status).sort(), [200, 200, 400, 400, 400])
  const winners = []
  for (const [i, device] of devices.entries()) {
    const { user } = await ok(device.get('api/me'))
    if (results[i].status === 400) {
      assert.equal(user, null)
    } else {
      assert.deepEqual([user.login, user.group, user.role], ['racer_' + i, group, 'student'])
      winners.push(user.login)
    }
  }
  assert.deepEqual((await server.pool.query('SELECT uses FROM invites')).rows, [{ uses: 2 }])
  assert.deepEqual((await server.pool.query('SELECT login FROM users ORDER BY login')).rows.map(r => r.login), winners)
})

test('independent clicks based on the same task view cannot double-charge hints or errors', async (t) => {
  const server = await fixture(t)
  const teacher = client(server), a = client(server), b = client(server)
  const staff = await createInvite(server.pool, { role: 'teacher', group })
  const invite = await createInvite(server.pool, { group })
  await ok(register(teacher, staff.code, 'qa_staff'))
  const { user } = await ok(register(a, invite.code, 'qa_learner'))
  await ok(b.post('api/login', { login: user.login, password }))
  const { id: assignmentId } = await ok(teacher.post('api/teacher/assignments', {
    courseId: course, lessonId: 'practice', groupName: group, title: 'Practice', taskIds: [task],
  }))
  const old = { assignmentId, course, task, expected: { hintsUsed: 0, errors: 0 } }
  const race = (action, body) => Promise.all([a,b].map((device,i) =>
    ok(device.post('api/task/' + action, { ...body, requestId: action + i }))))
  const hints = await race('hint', old)
  assert.deepEqual(hints.map(r => r.state.hintsUsed), [1,1])
  assert.equal(hints.filter(r => r.outdated).length, 1)
  for (const h of hints) assert.deepEqual(h.revealed.hints, ['Count up'])
  const once = { ...old, expected: { hintsUsed: 1, errors: 0 } }
  const wrong = await race('submit', { ...once, input: ['4'] })
  assert.deepEqual(wrong.map(r => r.state.errors), [1,1])
  assert.equal(wrong.filter(r => r.outdated).length, 1)
  assert.equal((await ok(b.post('api/task/skip', once))).outdated, true)
  assert.equal((await a.post('api/task/hint', { ...old, expected: {hintsUsed: -1} })).status, 400)
  assert.equal((await a.post('api/task/hint', { ...once, requestId: 'hint0' })).status, 409)
  const next = await ok(a.post('api/task/hint', { ...old, expected: { hintsUsed: 1, errors: 1 } }))
  assert.equal(next.state.hintsUsed, 2)
  assert.equal((await ok(a.get('api/attempts'))).events.length, 3)
})

test('two sessions share one hint and award, with durable pending work and review history', async (t) => {
  const server = await fixture(t)
  const teacher = client(server)
  const phone = client(server)
  const desktop = client(server)
  const peer = client(server)
  const staff = await createInvite(server.pool, { role: 'teacher', group })
  const students = await createInvite(server.pool, { group, uses: 2 })
  await ok(register(teacher, staff.code, 'qa_teacher'))
  const { user } = await ok(register(phone, students.code, 'qa_student'))
  await ok(register(peer, students.code, 'qa_peer'))
  assert.deepEqual((await ok(desktop.post('api/login', { login: user.login, password }))).user, user)
  const { id: assignmentId } = await ok(teacher.post('api/teacher/assignments', {
    courseId: course, lessonId: 'practice', groupName: group, title: 'Practice', taskIds: [task],
  }))
  const action = { assignmentId, course, task }
  const hint = device => ok(device.post('api/task/hint', { ...action, requestId: 'one-hint' }))
  const hints = await Promise.all([hint(phone), hint(desktop)])
  for (const result of hints) {
    assert.equal(result.kind, 'hint')
    assert.equal(result.state.hintsUsed, 1)
    assert.deepEqual(result.revealed.hints, ['Count up'])
  }
  const answer = (device, requestId) => ok(device.post('api/task/submit', { ...action, input: ['5'], requestId }))
  const responses = await Promise.all([answer(phone, 'phone'), answer(desktop, 'desktop')])
  assert.deepEqual(responses.map(r => r.kind).sort(), ['correct', 'noop'])
  const state = responses[0].state
  assert.deepEqual(responses[1].state, state)
  assert.deepEqual([state.status, state.hintsUsed, state.xp], ['correct', 1, 15])
  const progress = async device => (await ok(device.get('api/progress'))).progress.courses
  const events = async device => (await ok(device.get('api/attempts'))).events
  const journal = await events(phone)
  assert.deepEqual(journal.map(e => e.kind), ['hint', 'correct'])
  async function checkAccounts() {
    for (const device of [phone, desktop]) {
      assert.deepEqual(await progress(device), { [course]: { tasks: { [task]: state }, quiz: {} } })
      assert.deepEqual(await events(device), journal)
    }
    assert.deepEqual(await progress(peer), {})
    assert.deepEqual(await events(peer), [])
    assert.deepEqual(await history(peer), [])
  }

  const history = async device => (await ok(device.get('api/submissions'))).submissions
  const queue = async () => (await ok(teacher.get('api/teacher/queue'))).submissions
  async function submitPhoto(device, bytes) {
    const response = await device.fetch('api/attachments?' + new URLSearchParams(action), {
      method: 'POST', body: bytes, headers: { 'content-type': 'image/jpeg', 'x-edu': '1' },
    })
    assert.equal(response.status, 200)
    const attachmentId = (await response.json()).at(-1).id
    return (await ok(device.post('api/submissions', { assignmentId, attachmentId }))).id
  }
  const bytes = Buffer.from([255, 216, 255, 224])
  const id = await submitPhoto(phone, bytes)
  const pending = await history(desktop)
  assert.deepEqual(pending.map(s => [s.id, s.review, s.xp]), [[id, null, 15]])
  const before = await queue()
  assert.deepEqual(before.map(s => s.id), [id])
  await checkAccounts()
  await server.stop()
  await server.start()
  assert.deepEqual(await queue(), before)
  assert.deepEqual(await history(phone), pending)
  const photo = await teacher.fetch('api/teacher/submissions/' + id + '/photo')
  assert.equal(photo.status, 200)
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), bytes)
  await checkAccounts()
  assert.deepEqual((await hint(desktop)).state, hints[0].state)
  assert.equal((await answer(desktop, 'phone')).kind, responses[0].kind)
  assert.equal((await answer(phone, 'fresh')).kind, 'noop')
  const review = { score: 1, maxScore: 2, marks: [], comment: 'Show the steps.' }
  await ok(teacher.post('api/teacher/reviews', { submissionId: id, ...review }))
  assert.deepEqual(await queue(), [])
  const next = await submitPhoto(desktop, Buffer.from([255, 216, 255, 225]))
  assert.deepEqual((await queue()).map(s => s.id), [next])
  for (const rows of [await history(phone), (await ok(teacher.get('api/teacher/submissions'))).submissions]) {
    assert.deepEqual(rows.map(s => [s.id, s.review, s.xp]), [[next, null, 15], [id, review, 15]])
  }
  await checkAccounts()
})
