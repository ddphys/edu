import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { contentToFiles, paths } from '../../src/content/format.js'
import { DEFAULT_XP_RULES } from '../../src/lib.js'
import { importContent } from '../src/content.js'
import { createInvite } from '../src/teacher.js'
import { client, startServer } from './helpers.mjs'

const course = 'qa-pinned'
const publish = 'api/teacher/assignments'
const assignment = {
  courseId: course, lessonId: 'motion', title: 'Motion', groupName: '11A',
  taskIds: ['speed', 'time'], notes: 'Read the graph.\nCheck units.', recording: 'https://youtu.be/qa_12345678',
  requestId: 'publish-1',
}

async function expect(request, status = 200) {
  const result = await request
  assert.equal(result.status, status, result.body?.error)
  if (status >= 400) assert.equal(typeof result.body.error, 'string')
  return result.body
}

async function fixture(t) {
  if (process.env.TEST_DATABASE_URL) {
    const url = new URL(process.env.TEST_DATABASE_URL)
    assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Use local PostgreSQL')
    for (const key of ['host', 'database', 'dbname']) assert.ok(!url.searchParams.has(key), 'Remove the database connection override')
  }
  // The public content path is independent of the build path. Isolate both explicitly.
  const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-assigned-'))
  const contentDir = path.join(distDir, 'content')
  let server
  t.after(async () => {
    try {
      await server?.destroy()
    } finally {
      fs.rmSync(distDir, { recursive: true, force: true })
    }
  })
  async function publishRevision(second = false) {
    const task = (id) => ({
      id, title: id, level: second ? 3 : 2, text: second ? 'Compute 5 + 4.' : 'Compute 5 + 2.',
      answer: second ? 9 : 7, hints: [second ? 'New hint' : 'Pinned hint', 'Another hint'],
      solution: second ? 'New solution' : 'Pinned solution', attach: id !== 'time',
    })
    const files = contentToFiles({
      site: { title: 'QA' },
      courses: [{
        ...DEFAULT_XP_RULES, id: course, title: 'Physics',
        lessons: [
          { id: 'motion', title: 'Motion', tasks: [task('time'), { title: 'Practice', tasks: [task('speed'), task('range')] }] },
          { id: 'forces', title: 'Forces', tasks: [task('force')] },
        ],
      }],
    })
    for (const [name, data] of Object.entries(files)) {
      const file = path.join(contentDir, name)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, JSON.stringify(data))
    }
    if (server) await importContent(server.pool, contentDir)
    return files[paths.course(course)]
  }
  const original = await publishRevision()
  server = await startServer({ distDir, env: { GUESTS: 'true', CONTENT_DIR: contentDir } })
  assert.equal(server.config.contentDir, contentDir)
  async function register(login, role = 'student', group = assignment.groupName) {
    const browser = client(server)
    const { code } = await createInvite(server.pool, { role, group })
    const { user } = await expect(browser.post('api/register', { invite: code, login, name: login, password: 'fixture-only' }))
    return { ...browser, user }
  }
  const teacher = await register('qa_teacher', 'teacher')
  const student = await register('qa_student')
  return { server, register, teacher, student, original, publishRevision }
}

test('assignment fields, lesson boundaries, ordered selection and idempotent publication', async (t) => {
  const { teacher, student, publishRevision } = await fixture(t)
  for (const fields of [
    { taskIds: [] }, { taskIds: 'speed' }, { taskIds: ['time', 'time'] }, { taskIds: ['speed', 'force'] },
    { taskIds: ['missing'] }, { taskIds: [null] }, { notes: [] }, { notes: 'x'.repeat(20001) },
    { recording: 'https://youtube.com.example.invalid/video' }, { recording: 'http://vk.com/video123' },
    { recording: 'https://youtube.com/watch' }, { recording: 'https://vk.com/away.php' },
    { recording: 'https://user@rutube.ru/video/x' }, { recording: 'https://youtu.be/' + 'x'.repeat(2048) },
  ]) await expect(teacher.post(publish, { ...assignment, ...fields }), 400)
  const [first, retry] = await Promise.all([expect(teacher.post(publish, assignment)), expect(teacher.post(publish, assignment))])
  assert.deepEqual(first, retry)
  for (const fields of [
    { taskIds: ['time', 'speed'] }, { taskIds: null }, { notes: 'Other notes' }, { recording: 'https://vkvideo.ru/video-1_2' },
  ]) await expect(teacher.post(publish, { ...assignment, ...fields }), 409)
  const { requestId, ...visible } = assignment
  for (const browser of [teacher, student]) {
    const { assignments } = await expect(browser.get('api/assignments'))
    assert.equal(assignments.length, 1)
    for (const [field, value] of Object.entries(visible)) assert.deepEqual(assignments[0][field], value)
    assert.equal(assignments[0].requestId, undefined)
  }
  const { taskIds, notes, recording, ...whole } = visible
  const all = await expect(teacher.post(publish, whole))
  const [defaultRow] = (await expect(student.get('api/assignments'))).assignments
  assert.deepEqual([defaultRow.taskIds, defaultRow.notes, defaultRow.recording], [null, '', ''])
  await expect(student.post('api/task/hint', { assignmentId: all.id, course, task: 'range' }))
  await expect(student.post('api/task/hint', { assignmentId: all.id, course, task: 'force' }), 404)
  for (const link of ['https://vk.com/video-1_2', 'https://rutube.ru/video/0123456789abcdef0123456789abcdef/']) {
    await expect(teacher.post(publish, { ...whole, taskIds: null, recording: link }))
  }
  await publishRevision(true)
  assert.deepEqual(await expect(teacher.post(publish, assignment)), first)
})

test('only the assigning teacher edits materials and publication retries preserve every edit', async (t) => {
  const { server, teacher, student, register, publishRevision } = await fixture(t)
  const otherTeacher = await register('qa_other', 'teacher')
  const created = await expect(teacher.post(publish, assignment))
  const url = `${publish}/${created.id}/materials`
  const read = async (browser) => (await expect(browser.get('api/assignments'))).assignments
  const [before] = await read(student)
  const edit = { notes: 'Check signs.\nCheck units.', recording: 'https://vkvideo.ru/video-1_2' }
  await expect(client(server).put(url, edit), 401)
  await expect(student.put(url, edit), 403)
  await expect(otherTeacher.put(url, edit), 404)
  const noHeader = await teacher.fetch(url, {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(edit),
  })
  assert.equal(noHeader.status, 403)
  for (const fields of [
    { notes: undefined }, { recording: undefined }, { notes: null }, { recording: 42 },
    { notes: 'x'.repeat(20001) }, { notes: 'invalid\0text' }, { recording: 'https://youtu.be/not-a-video-id' },
    { recording: 'https://vk.com/away.php' }, { recording: 'https://youtu.be/qa_12345678?' + 'x'.repeat(2048) },
  ]) await expect(teacher.put(url, { ...edit, ...fields }), 400)
  assert.deepEqual(await read(student), [before])
  await publishRevision(true)
  for (const next of [edit, edit, { notes: '', recording: '' }]) {
    assert.deepEqual(await expect(teacher.put(url, next)), { ok: true })
    // A retry compares what the teacher originally sent. It never writes over later edits.
    assert.deepEqual(await expect(teacher.post(publish, assignment)), created)
    await expect(teacher.post(publish, { ...assignment, ...next }), 409)
    for (const browser of [student, teacher]) assert.deepEqual(await read(browser), [{ ...before, ...next }])
  }
  const empty = { ...assignment, requestId: 'empty', notes: '', recording: '' }
  const second = await expect(teacher.post(publish, empty))
  await expect(teacher.put(`${publish}/${second.id}/materials`, edit))
  assert.deepEqual(await expect(teacher.post(publish, empty)), second)
  assert.equal((await read(student))[0].recording, edit.recording)
})

test('public lesson, grader, hints and event journal use the pinned revision', async (t) => {
  const { server, teacher, student, original, publishRevision } = await fixture(t)
  const { id: assignmentId } = await expect(teacher.post(publish, assignment))
  const [{ revisionId }] = (await expect(student.get('api/assignments'))).assignments
  const current = await publishRevision(true)
  assert.notDeepEqual(current, original)
  for (const browser of [teacher, student]) {
    const pinned = await expect(browser.get(`api/assignments/${assignmentId}/lesson`))
    assert.deepEqual(pinned, { course: original })
    assert.doesNotMatch(JSON.stringify(pinned), /Pinned hint|Pinned solution|"answers?":/)
  }
  const action = { course, assignmentId: String(assignmentId), task: 'speed' }
  const reveal = () => expect(student.post('api/revealed', { course, assignmentId, tasks: ['speed'] }))
  assert.deepEqual((await reveal()).speed, { hints: [], answer: { parts: [null] }, solution: null })
  const hint = () => expect(student.post('api/task/hint', { ...action, requestId: 'one-hint' }))
  for (const response of await Promise.all([hint(), hint()])) {
    assert.equal(response.state.hintsUsed, 1)
    assert.equal(response._assignment, undefined)
  }
  assert.deepEqual((await reveal()).speed.hints, ['Pinned hint'])
  const answer = (n) => expect(student.post('api/task/submit', { ...action, input: [n] }))
  assert.equal((await answer('9')).kind, 'wrong')
  const correct = await answer('7')
  assert.deepEqual([correct.kind, correct.state.xp], ['correct', 5])
  assert.deepEqual((await reveal()).speed, { hints: ['Pinned hint'], answer: { parts: ['7'] }, solution: 'Pinned solution' })
  const journal = await server.pool.query('SELECT kind, revision_id FROM events WHERE user_id = $1 ORDER BY id', [student.user.id])
  assert.deepEqual(journal.rows, ['hint', 'wrong', 'correct'].map((kind) => ({ kind, revision_id: revisionId })))
  const skipped = await expect(student.post('api/task/skip', { ...action, task: 'time' }))
  assert.deepEqual([skipped.kind, skipped.state.xp, skipped.revealed.solution], ['skipped', 0, 'Pinned solution'])
  const legacy = await expect(student.post('api/task/submit', { course, task: 'range', input: ['9'] }))
  assert.deepEqual([legacy.kind, legacy.state.xp], ['correct', 20])
})

test('assignment access and task membership are checked before returning even a cached answer', async (t) => {
  const { server, register, teacher, student } = await fixture(t)
  const { id: assignmentId } = await expect(teacher.post(publish, assignment))
  const otherTeacher = await register('qa_other', 'teacher')
  const outsider = await register('qa_outside', 'student', '11B')
  const guest = client(server)
  await expect(guest.put('api/settings', { hideXp: true }))
  const action = { assignmentId, course, task: 'speed', requestId: 'repeat' }
  const reveal = { assignmentId, course, tasks: ['speed'] }
  for (const [browser, access, grading] of [[guest, 401, 401], [otherTeacher, 404, 403], [outsider, 404, 404]]) {
    await expect(browser.get(`api/assignments/${assignmentId}/lesson`), access)
    await expect(browser.post('api/revealed', reveal), grading)
    await expect(browser.post('api/task/hint', action), grading)
  }
  await expect(teacher.post('api/task/hint', action), 403)
  await expect(student.post('api/task/hint', action))
  for (const task of ['range', 'force']) {
    await expect(student.post('api/revealed', { ...reveal, tasks: ['speed', task] }), 404)
    for (const path of ['hint', 'submit', 'skip']) await expect(student.post('api/task/' + path, { ...action, task }), 404)
  }
  await expect(student.post('api/task/hint', { ...action, course: 'other' }), 404)
  await expect(student.post('api/revealed', { ...reveal, course: 'other' }), 404)
  await expect(student.post('api/task/hint', { ...action, task: 'time' }), 409)
  await expect(student.post('api/task/skip', action), 409)
  await expect(student.post('api/task/hint', { ...action, assignmentId: undefined }), 409)
  await server.pool.query("UPDATE users SET group_name = '11B' WHERE id = $1", [student.user.id])
  await expect(student.post('api/task/hint', action), 404)
  await expect(student.post('api/revealed', reveal), 404)
})

test('photo upload, submission and teacher history respect assignment boundaries', async (t) => {
  const { teacher, student, register } = await fixture(t)
  const otherTeacher = await register('qa_other', 'teacher')
  const { id: assignmentId } = await expect(teacher.post(publish, assignment))
  async function upload(task, scope, status = 200) {
    const query = new URLSearchParams({ course, task })
    if (scope) query.set('assignmentId', scope)
    const res = await student.fetch('api/attachments?' + query, {
      method: 'POST', body: Buffer.from([255, 216, 255, 224]), headers: { 'content-type': 'image/jpeg', 'x-edu': '1' },
    })
    assert.equal(res.status, status)
    if (status === 200) return (await res.json()).at(-1).id
  }
  const submit = (attachmentId, status) => expect(student.post('api/submissions', { assignmentId, attachmentId }), status)
  await upload('range', assignmentId, 404)
  await upload('time', assignmentId, 403)
  await submit(await upload('range'), 400)
  const { id } = await submit(await upload('speed', assignmentId))
  const review = { score: 2, maxScore: 3, marks: [{ x: 0.2, y: 0.8 }], comment: 'Add the unit.' }
  await expect(teacher.post('api/teacher/reviews', { ...review, submissionId: id }))
  const next = await submit(await upload('speed', assignmentId))
  const path = 'api/teacher/submissions'
  const { submissions } = await expect(teacher.get(path))
  assert.deepEqual(submissions.map((s) => [s.id, s.review]), [[next.id, null], [id, review]])
  assert.deepEqual((await expect(teacher.get('api/teacher/queue'))).submissions, [submissions[0]])
  assert.deepEqual((await expect(otherTeacher.get(path))).submissions, [])
  await expect(student.get(path), 403)
})
