// Point TEST_DATABASE_URL at a disposable local instance before running node --test server/test/homework.check.mjs.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { contentToFiles } from '../../src/content/format.js'
import { DEFAULT_XP_RULES } from '../../src/lib.js'
import { importContent } from '../src/content.js'
import { migrate } from '../src/db.js'
import { createInvite } from '../src/teacher.js'
import { client, startServer } from './helpers.mjs'

const courseId = 'qa-motion'
const lessonId = 'speed'
const taskId = 'distance'
const groupName = '10A'
const assignment = { courseId, lessonId, groupName, title: 'Show your work', dueAt: new Date(Date.now() + 7 * 864e5).toISOString() }
const review = { score: 3, maxScore: 4, comment: 'Include units.', marks: [{ x: 0, y: 1 }, { x: 0.25, y: 0.75 }] }
const assignPath = 'api/teacher/assignments'
const reviewPath = 'api/teacher/reviews'
const photoPath = (id) => `api/teacher/submissions/${id}/photo`

// Only the first course changes. The other keeps the original task IDs.
function writeCourses(dir, primaryTasks = [taskId, 'time']) {
  const task = (id) => ({ id, title: id, text: 'Compute 6 times 7.', answer: 42, solution: 'qa-private-solution', attach: true })
  const course = (id) => {
    const [speed, duration] = id === courseId ? primaryTasks : [taskId, 'time']
    return {
      ...DEFAULT_XP_RULES, id, title: id,
      lessons: [
        { id: lessonId, title: 'Speed', tasks: [{ title: 'Practice', tasks: [task(speed)] }] },
        { id: 'duration', title: 'Duration', tasks: [task(duration)] },
      ],
    }
  }
  const files = contentToFiles({ site: { title: 'QA' }, courses: [course(courseId), course('qa-other')] })
  for (const [file, data] of Object.entries(files)) {
    const target = path.join(dir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, JSON.stringify(data))
  }
}

async function ok(request) {
  const { status, body } = await request
  assert.ok(status >= 200 && status < 300, `HTTP ${status}: ${body?.error}`)
  return body
}

async function rejected(request, label, expected) {
  const { status, body } = await request
  if (expected) assert.equal(status, expected, label)
  assert.ok(status >= 400 && status < 500 && status !== 429, `${label}: HTTP ${status}`)
  assert.equal(typeof body.error, 'string', label)
  checkPrivacy(body)
}

async function school(t) {
  if (process.env.TEST_DATABASE_URL) {
    const url = new URL(process.env.TEST_DATABASE_URL)
    assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Use local PostgreSQL')
    for (const key of ['host', 'database', 'dbname']) assert.ok(!url.searchParams.has(key), `Remove the ${key} override`)
  }
  const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-homework-'))
  const contentDir = path.join(distDir, 'content')
  let server
  t.after(async () => {
    try {
      await server?.destroy()
    } finally {
      fs.rmSync(distDir, { recursive: true, force: true })
    }
  })
  writeCourses(contentDir)
  server = await startServer({ distDir, env: { GUESTS: 'false', CONTENT_DIR: contentDir } })
  async function register(login, role = 'student', group = groupName) {
    const browser = client(server)
    const { code } = await createInvite(server.pool, { role, group })
    const { user } = await ok(browser.post('api/register', { invite: code, login, name: login, password: 'fixture-only' }))
    assert.deepEqual([user.role, user.group, user.guest], [role, group, false])
    return { ...browser, user }
  }
  const teacher = await register('qa_teacher', 'teacher')
  const student = await register('qa_student')
  return { server, teacher, student, register, contentDir }
}

function checkPrivacy(body) {
  const privateField = /"(?:answers?|solution|hints|rubric|password_hash|token_hash|passwordHash|tokenHash)"\s*:|qa-private-solution/
  assert.ok(!privateField.test(JSON.stringify(body)), 'Private fields in homework JSON')
}

async function homework(request) {
  const body = await ok(request)
  checkPrivacy(body)
  return body
}

async function create(request) {
  const { id } = await homework(request)
  assert.ok(typeof id === 'string' || typeof id === 'number')
  assert.match(String(id), /^[1-9]\d*$/)
  return id
}

const assign = (teacher, data = assignment) => create(teacher.post(assignPath, data))
const submit = (student, assignmentId, photo) => create(student.post('api/submissions', { assignmentId, attachmentId: photo.id }))
const assignments = async (browser) => (await homework(browser.get('api/assignments'))).assignments
const submissions = async (student) => (await homework(student.get('api/submissions'))).submissions
const queue = async (teacher) => (await homework(teacher.get('api/teacher/queue'))).submissions

async function postPhoto(student, course = courseId, task = taskId, assignmentId) {
  const name = `${randomUUID()}.jpg`
  const bytes = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(name)])
  const query = new URLSearchParams({ course, task, name })
  if (assignmentId !== undefined) query.set('assignmentId', assignmentId)
  const response = await student.fetch(`api/attachments?${query}`, {
    method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-edu': '1' }, body: bytes,
  })
  return { status: response.status, body: await response.json(), name, bytes }
}

async function upload(...args) {
  const response = await postPhoto(...args)
  const photo = (await ok(response)).find((entry) => entry.name === response.name)
  assert.ok(photo?.id && photo.url)
  return { ...photo, bytes: response.bytes }
}

async function checkPhoto(browser, url, photo) {
  const response = await browser.fetch(url)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^image\/jpeg\b/)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), photo.bytes)
}

function checkLink(row, id, assignmentId, photo) {
  assert.ok(row, `Missing submission ${id}`)
  assert.equal(String(row.id), String(id))
  assert.equal(String(row.assignmentId), String(assignmentId))
  assert.equal(row.attachmentId, photo.id)
  assert.equal(row.taskId, taskId)
}

test('upgrading a populated schema preserves progress and photo bytes across repeated starts', async (t) => {
  const { server } = await school(t)
  const client = await server.pool.connect()
  // A private schema in this test's disposable database models a live installation of PR #55.
  const schema = 'upgrade_fixture'
  try {
    await client.query('CREATE SCHEMA ' + schema)
    await client.query('SET search_path TO ' + schema)
    await client.query(fs.readFileSync(new URL('../migrations/001_init.sql', import.meta.url), 'utf8'))
    await client.query(`CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
      INSERT INTO schema_migrations(name) VALUES ('001_init.sql');
      INSERT INTO users DEFAULT VALUES;
      INSERT INTO task_state(user_id, course_id, task_id, state) VALUES (1, 'fixture', 'one', '{"xp":8,"status":"correct"}');
      INSERT INTO attachments(user_id, course_id, task_id, name, mime, data)
        VALUES (1, 'fixture', 'one', 'fixture.jpg', 'image/jpeg', decode('ffd8ffe0', 'hex'))`)
    const single = { connect: async () => ({ query: client.query.bind(client), release() {} }) }
    const applied = []
    const migrations = ['001_init.sql', '002_homework.sql', '003_assigned.sql', '004_materials.sql', '005_submission_requests.sql', '006_classroom_groups.sql']
    for (let pass = 0; pass < 2; pass++) {
      await migrate(single, line => applied.push(line))
      const ledger = await client.query('SELECT name FROM schema_migrations ORDER BY name')
      assert.deepEqual(ledger.rows.map(r => r.name), migrations)
      for (const name of ['homework_assignments', 'homework_submissions', 'homework_reviews']) {
        assert.equal((await client.query('SELECT * FROM ' + name)).rowCount, 0)
      }
      const { rows } = await client.query(`SELECT xp, encode(data, 'hex') AS photo
        FROM task_state JOIN attachments USING(user_id, course_id, task_id)`)
      assert.deepEqual(rows, [{ xp: 8, photo: 'ffd8ffe0' }])
    }
    assert.equal(applied.length, migrations.length - 1)
  } finally {
    client.release(true)
  }
})

test('a teacher assigns a published lesson to one group and pins its revision', async (t) => {
  const { teacher, student, register, server, contentDir } = await school(t)
  const outsider = await register('qa_outside', 'student', '10B')
  const otherTeacher = await register('qa_other', 'teacher')
  const assignmentId = await assign(teacher)
  const visible = await assignments(student)
  assert.equal(visible.length, 1)
  assert.equal(String(visible[0].id), String(assignmentId))
  for (const key of ['title', 'courseId', 'lessonId', 'groupName']) assert.equal(visible[0][key], assignment[key], key)
  assert.equal(Date.parse(visible[0].dueAt), Date.parse(assignment.dueAt))
  assert.deepEqual((await assignments(teacher)).map((a) => String(a.id)), [String(assignmentId)])
  assert.deepEqual(await assignments(outsider), [])
  assert.deepEqual(await assignments(otherTeacher), [])

  const original = await upload(student)
  const revision = (await server.app.content.course(courseId)).revision
  writeCourses(contentDir, ['time', taskId])
  assert.deepEqual((await importContent(server.pool, contentDir)).changed, [courseId])
  assert.notEqual((await server.app.content.course(courseId)).revision, revision)
  const saved = await server.pool.query('SELECT revision_id FROM homework_assignments WHERE id = $1', [assignmentId])
  assert.equal(saved.rows[0].revision_id, revision)
  const movedIn = await upload(student, courseId, 'time')
  await rejected(student.post('api/submissions', { assignmentId, attachmentId: movedIn.id }), 'task added after assignment')
  const id = await submit(student, String(assignmentId), original)
  checkLink((await queue(teacher))[0], id, assignmentId, original)
})

test('only the assigned group can upload against a pinned task removed from the current course', async (t) => {
  const { teacher, student, register, server, contentDir } = await school(t)
  const outsider = await register('qa_outside', 'student', '10B')
  const assignmentId = await assign(teacher)
  writeCourses(contentDir, ['velocity', 'time'])
  assert.deepEqual((await importContent(server.pool, contentDir)).changed, [courseId])
  assert.equal((await server.app.content.course(courseId)).tasks.has(taskId), false)
  await rejected(postPhoto(student), 'removed task without assignment')
  await rejected(postPhoto(outsider, courseId, taskId, assignmentId), 'another group')
  await rejected(postPhoto(student, courseId, 'velocity', assignmentId), 'new task outside pinned lesson')
  await rejected(postPhoto(student, 'qa-other', taskId, assignmentId), 'same task ID in another course')
  const photo = await upload(student, courseId, taskId, assignmentId)
  const id = await submit(student, assignmentId, photo)
  checkLink((await queue(teacher))[0], id, assignmentId, photo)
  await checkPhoto(teacher, photoPath(id), photo)
})

test('concurrent assignment retries share one ID and a conflicting title cannot replace it', async (t) => {
  const { teacher, student } = await school(t)
  const data = { ...assignment, requestId: randomUUID() }
  const [first, retry] = await Promise.all([assign(teacher, data), assign(teacher, data)])
  assert.equal(String(retry), String(first))
  await rejected(teacher.post(assignPath, { ...data, title: 'Different lesson' }), 'conflicting requestId', 409)
  assert.deepEqual((await assignments(student)).map((a) => [String(a.id), a.title]), [[String(first), data.title]])
})

test('an administrator cannot delete a teacher who owns an assignment', async (t) => {
  const { teacher, server, register } = await school(t)
  const admin = await register('qa_admin', 'teacher')
  await server.pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.user.id])
  const id = await assign(teacher)
  await rejected(admin.delete(`api/teacher/students/${teacher.user.id}`), 'teacher owns assignments', 409)
  assert.deepEqual((await assignments(teacher)).map((a) => String(a.id)), [String(id)])
})

test('five reviewed photos leave room for a correction and at most five outstanding photos', async (t) => {
  const { teacher, student } = await school(t)
  const assignmentId = await assign(teacher)
  for (let i = 0; i < 5; i++) {
    const submissionId = await submit(student, assignmentId, await upload(student))
    await homework(teacher.post(reviewPath, { submissionId, ...review }))
  }
  const correction = await upload(student)
  const id = await submit(student, assignmentId, correction)
  for (let i = 0; i < 4; i++) await upload(student)
  await rejected(postPhoto(student), 'one pending submission plus four drafts', 409)
  checkLink((await queue(teacher))[0], id, assignmentId, correction)
  const history = await submissions(student)
  assert.equal(history.length, 6)
  assert.equal(history.filter((row) => row.review).length, 5)
})

test('two distinct eligible photos race for one pending submission, then the other remains usable', async (t) => {
  const { teacher, student } = await school(t)
  const assignmentId = await assign(teacher)
  const photos = [await upload(student), await upload(student)]
  assert.notEqual(photos[0].id, photos[1].id)
  const results = await Promise.all(photos.map(({ id }) => student.post('api/submissions', { assignmentId, attachmentId: id })))
  const winner = results[0].status === 409 ? 1 : 0
  const id = await create(results[winner])
  await rejected(results[1 - winner], 'another submission is pending', 409)
  const pending = await queue(teacher)
  assert.equal(pending.length, 1)
  checkLink(pending[0], id, assignmentId, photos[winner])
  await homework(teacher.post(reviewPath, { submissionId: id, ...review }))
  const other = photos[1 - winner]
  const next = await submit(student, assignmentId, other)
  checkLink((await queue(teacher))[0], next, assignmentId, other)
})

test('server grading, uploaded bytes and teacher feedback reach the right student without awarding review XP', async (t) => {
  const { teacher, student, server, register } = await school(t)
  const assignmentId = await assign(teacher)
  const answer = (browser, course, task, value) => ok(browser.post('api/task/submit', { course, task, input: [value] }))
  // Each decoy differs in one task_state key. Only the target submission follows a wrong answer.
  const peer = await register('qa_peer')
  for (const [browser, course, task] of [[peer, courseId, taskId], [student, 'qa-other', taskId], [student, courseId, 'time']]) {
    assert.equal((await answer(browser, course, task, '42')).kind, 'correct')
  }
  assert.equal((await answer(student, courseId, taskId, '41')).kind, 'wrong')
  const graded = await answer(student, courseId, taskId, '42')
  assert.equal(graded.kind, 'correct')
  const readState = async () => (await server.pool.query(
    'SELECT xp, state FROM task_state WHERE user_id = $1 AND course_id = $2 AND task_id = $3',
    [student.user.id, courseId, taskId],
  )).rows
  const before = await readState()
  assert.equal(before[0].xp, graded.state.xp)
  assert.ok(before[0].xp > 0)

  const photo = await upload(student)
  const id = await submit(student, assignmentId, photo)
  const pending = await submissions(student)
  assert.equal(pending.length, 1)
  checkLink(pending[0], id, assignmentId, photo)
  assert.equal(pending[0].review, null)
  assert.equal(pending[0].xp, before[0].xp)
  const work = await queue(teacher)
  assert.equal(work.length, 1)
  checkLink(work[0], id, assignmentId, photo)
  await checkPhoto(teacher, photoPath(id), photo)

  const feedback = { submissionId: String(id), ...review }
  assert.deepEqual(await homework(teacher.post(reviewPath, feedback)), { ok: true })
  await rejected(teacher.post(reviewPath, { ...feedback, score: 0 }), 'duplicate review')
  assert.deepEqual(await queue(teacher), [])
  const [reviewed] = await submissions(student)
  assert.deepEqual(reviewed.review, review)
  assert.equal(reviewed.xp, before[0].xp)
  assert.deepEqual(await readState(), before)
  await rejected(student.post('api/submissions', { assignmentId, attachmentId: photo.id }), 'reused photo')
  const secondAssignment = await assign(teacher, { ...assignment, title: 'More practice' })
  await rejected(student.post('api/submissions', { assignmentId: secondAssignment, attachmentId: photo.id }), 'reused on another assignment')

  const next = await upload(student)
  const nextId = await submit(student, assignmentId, next)
  assert.notEqual(String(nextId), String(id))
  const history = await submissions(student)
  assert.equal(history.length, 2)
  const first = history.find((row) => String(row.id) === String(id))
  const second = history.find((row) => String(row.id) === String(nextId))
  checkLink(first, id, assignmentId, photo)
  checkLink(second, nextId, assignmentId, next)
  assert.deepEqual(first.review, review)
  assert.equal(second.review, null)
  assert.deepEqual(history.map((row) => row.xp), [before[0].xp, before[0].xp])
  assert.deepEqual(await readState(), before)
  const remaining = await queue(teacher)
  assert.equal(remaining.length, 1)
  checkLink(remaining[0], nextId, assignmentId, next)
  await checkPhoto(teacher, photoPath(nextId), next)

  await ok(student.post('api/reset', { course: courseId }))
  assert.deepEqual(await readState(), [])
  const reset = await submissions(student)
  assert.equal(reset.length, 2)
  assert.ok(reset.every((row) => row.xp === 0 || row.xp === null))
  assert.deepEqual(reset.find((row) => String(row.id) === String(id)).review, review)
})

async function missingHeader(browser, url, body) {
  const response = await browser.fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  assert.equal(response.status, 403, url)
  assert.equal(typeof (await response.json()).error, 'string')
}

test('sessions, roles, assignment ownership and x-edu protect homework and both photo URLs', async (t) => {
  const { teacher, student, server, register } = await school(t)
  const visitor = client(server)
  const peer = await register('qa_peer')
  const otherTeacher = await register('qa_other', 'teacher')
  for (const url of ['api/assignments', 'api/submissions']) {
    await rejected(visitor.get(url), `anonymous ${url}`)
  }
  await rejected(teacher.get('api/submissions'), 'student role required to list submissions')
  for (const browser of [visitor, student]) {
    await rejected(browser.post(assignPath, assignment), 'teacher role required to assign')
    await rejected(browser.get('api/teacher/queue'), 'teacher role required for queue')
  }
  await missingHeader(teacher, assignPath, assignment)
  assert.deepEqual(await assignments(student), [])
  const assignmentId = await assign(teacher)
  const photo = await upload(student)
  const submission = { assignmentId, attachmentId: photo.id }
  await missingHeader(student, 'api/submissions', submission)
  await rejected(visitor.post('api/submissions', submission), 'anonymous submission')
  await rejected(peer.post('api/submissions', submission), 'classmate photo')
  const staffPhoto = await upload(teacher)
  await rejected(teacher.post('api/submissions', { assignmentId, attachmentId: staffPhoto.id }), 'student role required')
  assert.deepEqual(await queue(teacher), [])
  const id = await submit(student, assignmentId, photo)
  const feedback = { submissionId: id, ...review }
  await missingHeader(teacher, reviewPath, feedback)
  assert.deepEqual(await submissions(peer), [])
  assert.deepEqual(await queue(otherTeacher), [])
  for (const browser of [visitor, student, peer, otherTeacher]) {
    await rejected(browser.get(photoPath(id)), 'only the assigning teacher may use the review photo URL')
    await rejected(browser.post(reviewPath, feedback), 'only the assigning teacher may review')
  }
  for (const browser of [visitor, peer, otherTeacher]) {
    await rejected(browser.get(photo.url), 'submitted attachment read by a non-owner')
  }
  await rejected(student.delete(photo.url), 'deleting a submitted attachment')
  await checkPhoto(student, photo.url, photo)
  await checkPhoto(teacher, photo.url, photo)
  await checkPhoto(teacher, photoPath(id), photo)
  checkLink((await queue(teacher))[0], id, assignmentId, photo)
  assert.equal((await submissions(student))[0].review, null)
  assert.deepEqual(await homework(teacher.post(reviewPath, feedback)), { ok: true })
  assert.deepEqual(await submissions(peer), [])
  await rejected(student.delete(photo.url), 'deleting a reviewed attachment')
  await rejected(otherTeacher.get(photo.url), 'reading a reviewed attachment owned by another teacher')
  await checkPhoto(student, photo.url, photo)
  const draft = await upload(student)
  const remaining = await ok(student.delete(draft.url))
  assert.deepEqual(remaining.map((item) => item.id), [photo.id])
})

test('wrong groups, courses, lessons and malformed IDs cannot create submissions', async (t) => {
  const { teacher, student, register } = await school(t)
  const outsider = await register('qa_outside', 'student', '10B')
  for (const invalid of [
    { groupName: '  ' }, { title: '' }, { dueAt: 'not-a-date' }, { courseId: 'unknown' }, { lessonId: 'missing' },
  ]) {
    await rejected(teacher.post(assignPath, { ...assignment, ...invalid }), JSON.stringify(invalid))
  }
  assert.deepEqual(await assignments(teacher), [])
  const assignmentId = await assign(teacher)
  const outside = await upload(outsider)
  await rejected(outsider.post('api/submissions', { assignmentId, attachmentId: outside.id }), 'wrong group, own photo')
  const otherCourse = await upload(student, 'qa-other')
  const otherLesson = await upload(student, courseId, 'time')
  const photo = await upload(student)
  for (const [label, invalid] of [
    ['wrong course, same task ID', { attachmentId: otherCourse.id }],
    ['wrong lesson', { attachmentId: otherLesson.id }],
    ['unknown photo', { attachmentId: randomUUID() }],
    ['malformed UUID', { attachmentId: 'no-photo' }],
    ['malformed assignment', { assignmentId: 'bad-id' }],
    ['unknown assignment', { assignmentId: 999999 }],
  ]) {
    await rejected(student.post('api/submissions', { assignmentId, attachmentId: photo.id, ...invalid }), label)
  }
  assert.deepEqual(await submissions(student), [])
  assert.deepEqual(await submissions(outsider), [])
  assert.deepEqual(await queue(teacher), [])
  const id = await submit(student, assignmentId, photo)
  checkLink((await queue(teacher))[0], id, assignmentId, photo)
})

test('invalid reviews stay pending and concurrent writes create one submission and one review', async (t) => {
  const { teacher, student } = await school(t)
  const assignmentId = await assign(teacher)
  const photo = await upload(student)
  const race = async (browser, path, data) => {
    const results = await Promise.all([browser.post(path, data), browser.post(path, data)])
    const [winner, duplicate] = results.sort((a, b) => a.status - b.status)
    await rejected(duplicate, `duplicate ${path}`)
    return homework(winner)
  }
  const { id } = await race(student, 'api/submissions', { assignmentId, attachmentId: photo.id })
  const feedback = { submissionId: id, ...review }
  await rejected(teacher.get(photoPath('bad-id')), 'malformed photo path')
  for (const invalid of [
    { submissionId: 'bad-id' }, { submissionId: 999999 }, { score: -1 }, { score: 5 }, { score: 1.5 },
    { score: 0, maxScore: 0 }, { maxScore: 4.5 }, { comment: {} }, { marks: {} }, { marks: [null] },
    { marks: [{ x: 0 }] }, { marks: [{ x: -0.01, y: 1 }] }, { marks: [{ x: 0, y: 1.01 }] },
    { marks: [{ x: '0.5', y: 0 }] }, { marks: [{ x: 0, y: 1, extra: 1 }] },
  ]) {
    await rejected(teacher.post(reviewPath, { ...feedback, ...invalid }), JSON.stringify(invalid))
  }
  const work = await queue(teacher)
  assert.equal(work.length, 1)
  checkLink(work[0], id, assignmentId, photo)
  const zero = { score: 0, maxScore: 4, comment: 'Try again.', marks: [] }
  assert.deepEqual(await race(teacher, reviewPath, { submissionId: id, ...zero }), { ok: true })
  assert.deepEqual(await queue(teacher), [])
  const history = await submissions(student)
  assert.equal(history.length, 1)
  assert.deepEqual(history[0].review, zero)
  assert.ok(history[0].xp === 0 || history[0].xp === null)
})
