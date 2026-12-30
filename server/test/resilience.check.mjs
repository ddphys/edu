import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { contentToFiles } from '../../src/content/format.js'
import { DEFAULT_XP_RULES } from '../../src/lib.js'
import { tx } from '../src/db.js'
import { createInvite } from '../src/teacher.js'
import { client, startServer, requireLocalTestDatabase } from './helpers.mjs'

const assignment = { courseId: 'qa-integrity', lessonId: 'work', groupName: '10A', title: 'Practice', taskIds: ['sum'] }
const feedback = { score: 1, maxScore: 2, comment: 'Show your steps.', marks: [{ x: 0.1, y: 0.9 }] }

async function expect(request, status = 200) {
  const result = await request
  assert.equal(result.status, status, result.body?.error)
  return result.body
}

const publish = async teacher => (await expect(teacher.post('api/teacher/assignments', assignment))).id
const queue = async teacher => (await expect(teacher.get('api/teacher/queue'))).submissions
const history = async student => (await expect(student.get('api/submissions'))).submissions
const review = (teacher, submissionId, status) =>
  expect(teacher.post('api/teacher/reviews', { submissionId, ...feedback }), status)

async function fixture(t, { pending = true } = {}) {
  requireLocalTestDatabase()
  const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-integrity-'))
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
      ...DEFAULT_XP_RULES, id: assignment.courseId, title: 'Practice',
      lessons: [{ id: assignment.lessonId, title: 'Practice', tasks: [
        { id: 'sum', title: 'Sum', text: '2 + 3', answer: 5, attach: true },
      ] }],
    }],
  })
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(contentDir, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(data))
  }
  server = await startServer({ distDir, env: { GUESTS: 'false', CONTENT_DIR: contentDir } })
  async function register(login, role) {
    const browser = client(server)
    const { code } = await createInvite(server.pool, { role, group: assignment.groupName })
    const { user } = await expect(browser.post('api/register', { invite: code, login, name: login, password: 'fixture-only' }))
    return { ...browser, user }
  }
  const teacher = await register('qa_teacher', 'teacher')
  const student = await register('qa_student', 'student')
  async function upload(assignmentId, name) {
    const params = new URLSearchParams({ course: assignment.courseId, task: 'sum', assignmentId, name })
    const response = await student.fetch('api/attachments?' + params, {
      method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-edu': '1' },
      body: Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.from(name)]),
    })
    assert.equal(response.status, 200)
    return (await response.json()).find(photo => photo.name === name)
  }
  const submit = (assignmentId, attachmentId, status) =>
    expect(student.post('api/submissions', { assignmentId, attachmentId }), status)
  const assignmentId = await publish(teacher)
  if (!pending) return { pool: server.pool, teacher, student, assignmentId, register }
  const photo = await upload(assignmentId, 'first.jpg')
  const { id } = await submit(assignmentId, photo.id)
  return { pool: server.pool, teacher, student, assignmentId, photo, id, register, upload, submit }
}

test('a group transfer preserves pending work and feedback but blocks further submissions', async t => {
  const { pool, teacher, student, assignmentId, id, upload, submit } = await fixture(t)
  const draft = await upload(assignmentId, 'draft.jpg')
  const pending = await history(student)
  assert.deepEqual(pending.map(s => [s.id, s.groupName, s.review]), [[id, assignment.groupName, null]])
  await pool.query("UPDATE users SET group_name = '10B' WHERE id = $1", [student.user.id])
  assert.deepEqual((await expect(student.get('api/assignments'))).assignments, [])
  await expect(student.get(`api/assignments/${assignmentId}/lesson`), 404)
  assert.deepEqual(await queue(teacher), pending)
  await review(teacher, id)
  await submit(assignmentId, draft.id, 404)
  assert.deepEqual(await queue(teacher), [])
  assert.deepEqual(await history(student), [{ ...pending[0], review: feedback }])
  await expect(student.delete(draft.url))
})

test('teachers assigning the same task to one group can review only their own submissions', async t => {
  const { teacher, student, id, photo, register, upload, submit } = await fixture(t)
  const other = await register('qa_other', 'teacher')
  const second = await publish(other)
  const next = await upload(second, 'second.jpg')
  const { id: nextId } = await submit(second, next.id)
  for (const [owner, ownId, foreignId, foreignPhoto] of [[teacher, id, nextId, next], [other, nextId, id, photo]]) {
    await review(owner, foreignId, 404)
    await expect(owner.get(foreignPhoto.url), 404)
    await expect(owner.get(`api/teacher/submissions/${foreignId}/photo`), 404)
    assert.deepEqual((await queue(owner)).map(s => s.id), [ownId])
  }
  await review(other, nextId)
  assert.deepEqual((await history(student)).map(s => [s.id, s.review]), [[nextId, feedback], [id, null]])
  assert.deepEqual((await queue(teacher)).map(s => s.id), [id])
  assert.deepEqual(await queue(other), [])
})

test('a deferred photo constraint rolls back an earlier review deletion at commit', async t => {
  const { pool, teacher, student, photo, id } = await fixture(t)
  await review(teacher, id)
  const before = await history(student)
  assert.deepEqual(before[0].review, feedback)
  async function bytes() {
    const response = await student.fetch(photo.url)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /^image\/jpeg\b/)
    return Buffer.from(await response.arrayBuffer())
  }
  const original = await bytes()
  await assert.rejects(tx(pool, async db => {
    assert.equal((await db.query('DELETE FROM homework_reviews WHERE submission_id = $1', [id])).rowCount, 1)
    assert.equal((await db.query('DELETE FROM attachments WHERE id = $1', [photo.id])).rowCount, 1)
  }), { code: '23503', constraint: 'homework_submissions_photo_fk' })
  assert.deepEqual(await history(student), before)
  assert.deepEqual(await queue(teacher), [])
  assert.deepEqual(await bytes(), original)
})

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const alternate = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64')

async function atomic(student, assignmentId, requestId, body = png) {
  const params = new URLSearchParams({ course: assignment.courseId, task: 'sum', submit: '1', requestId })
  if (assignmentId !== undefined) params.set('assignmentId', assignmentId)
  const response = await student.fetch('api/attachments?' + params, {
    method: 'POST', headers: { 'content-type': 'image/png', 'x-edu': '1' }, body,
  })
  return { status: response.status, body: await response.json() }
}

async function stored(pool) {
  return (await pool.query(`
    SELECT s.id, p.data FROM attachments p
    FULL JOIN homework_submissions s ON s.attachment_id = p.id ORDER BY s.id
  `)).rows
}

test('atomic retries preserve the original submission after review and require current group access', async t => {
  const { pool, teacher, student, assignmentId } = await fixture(t, { pending: false })
  const requestId = randomUUID()
  const retry = () => expect(atomic(student, assignmentId, requestId))
  const [first, duplicate] = await Promise.all([retry(), retry()])
  assert.ok(Number.isSafeInteger(first.id) && first.id > 0)
  assert.deepEqual(duplicate, first)
  assert.deepEqual((await queue(teacher)).map(s => s.id), [first.id])
  await review(teacher, first.id)
  assert.deepEqual(await retry(), first)
  await expect(atomic(student, assignmentId, requestId, alternate), 409)
  await expect(atomic(student, await publish(teacher), requestId), 409)
  await pool.query("UPDATE users SET group_name = '10B' WHERE id = $1", [student.user.id])
  await expect(atomic(student, assignmentId, requestId), 404)
  assert.deepEqual(await stored(pool), [{ id: first.id, data: png }])
  assert.deepEqual((await history(student)).map(s => [s.id, s.review]), [[first.id, feedback]])
  assert.deepEqual(await queue(teacher), [])
})

test('two distinct atomic uploads race for one pending slot without leaving a draft', async t => {
  const { pool, teacher, student, assignmentId } = await fixture(t, { pending: false })
  const images = [png, alternate]
  const keys = images.map(() => randomUUID())
  const attempts = await Promise.all(images.map((body, i) => atomic(student, assignmentId, keys[i], body)))
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409])
  const winner = attempts.findIndex(r => r.status === 200)
  const { id } = attempts[winner].body
  assert.deepEqual(await stored(pool), [{ id, data: images[winner] }])
  assert.deepEqual((await queue(teacher)).map(s => [s.id, s.assignmentId, s.studentId]), [[id, assignmentId, student.user.id]])
  await review(teacher, id)
  const loser = 1 - winner
  const next = await expect(atomic(student, assignmentId, keys[loser], images[loser]))
  assert.notEqual(next.id, id)
  assert.deepEqual(await stored(pool), [{ id, data: images[winner] }, { id: next.id, data: images[loser] }])
})

test('invalid atomic parameters and a failed submission insert leave no photo or consumed request ID', async t => {
  const { pool, teacher, student, assignmentId } = await fixture(t, { pending: false })
  const requestId = randomUUID()
  await expect(atomic(student, undefined, requestId), 400)
  await expect(atomic(student, assignmentId, 'bad-request-id'), 400)
  assert.deepEqual(await stored(pool), [])
  // Force a conflict after the photo has been written in this disposable database.
  await pool.query(`
    CREATE FUNCTION reject_submission() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'fixture conflict' USING ERRCODE = '23505';
    END; $$;
    CREATE TRIGGER reject_submission AFTER INSERT ON homework_submissions
      FOR EACH ROW EXECUTE FUNCTION reject_submission();
  `)
  await expect(atomic(student, assignmentId, requestId), 409)
  assert.deepEqual(await stored(pool), [])
  assert.deepEqual(await queue(teacher), [])
  await pool.query('DROP TRIGGER reject_submission ON homework_submissions')
  const { id } = await expect(atomic(student, assignmentId, requestId))
  assert.deepEqual(await stored(pool), [{ id, data: png }])
  assert.deepEqual((await queue(teacher)).map(s => s.id), [id])
})
