// Build the classroom first. TEST_DATABASE_URL must allow CREATEDB on 127.0.0.1.
// Optional RECOVERY_RESTART=1 and RECOVERY_SIGNAL_DIR=<empty directory>:
// after ready appears, restart the disposable cluster, then create continue.
import { fixturePort } from './helpers.mjs'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { startClassroom } from '../src/classroom.js'
import { createDb } from '../src/db.js'
import { client } from './helpers.mjs'
import { digest, restore, snapshot } from './recovery-helper.mjs'

const { TEST_DATABASE_URL, RECOVERY_RESTART, RECOVERY_SIGNAL_DIR: signals } = process.env
assert.ok(URL.canParse(TEST_DATABASE_URL), 'Set TEST_DATABASE_URL')
const admin = new URL(TEST_DATABASE_URL)
assert.ok(['postgres:', 'postgresql:'].includes(admin.protocol) && admin.hostname === '127.0.0.1' &&
  !admin.search && !admin.hash && /^\/[a-zA-Z0-9_]+$/.test(admin.pathname), 'Use a local PostgreSQL URL without overrides')
const created = []
const random = () => randomBytes(16).toString('hex')
const teacherAccount = { login: 'restore_teacher', name: 'Teacher', password: random() }
const studentAccount = { login: 'restore_student', name: 'Student', password: random() }
const assignment = {
  courseId: 'demo', lessonId: 'throw', taskIds: ['tower'], groupName: '10A',
  title: 'Tower', notes: 'Include units.', requestId: 'first',
}
const review = { score: 2, maxScore: 3, marks: [{ x: 0.2, y: 0.8 }, { x: 0.5, y: 0.1 }], comment: 'Explain this step.' }
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')

async function withPool(url, run) {
  const pool = createDb(url)
  try { return await run(pool) } finally { await pool.end() }
}

async function createDatabase() {
  const name = 'recovery_' + random()
  await withPool(admin.href, async pool => {
    await pool.query('CREATE DATABASE ' + name + ' TEMPLATE template0')
    created.push(name)
  })
  return new URL('/' + name, admin).href
}

async function classroom(databaseUrl, run) {
  const server = await startClassroom({ databaseUrl, port: fixturePort() })
  try { return await run(server, client(server), client(server)) } finally { await server.close() }
}

async function api(browser, path, data) {
  const response = await (data ? browser.post('api/' + path, data) : browser.get('api/' + path))
  assert.equal(response.status, 200, path)
  return response.body
}

async function sendPhoto(student, assignmentId, requestId) {
  const query = new URLSearchParams({ course: 'demo', task: 'tower', assignmentId, submit: '1', requestId })
  const response = await student.fetch('api/attachments?' + query, {
    method: 'POST', headers: { 'content-type': 'image/png', 'x-edu': '1' }, body: png,
  })
  assert.equal(response.status, 200)
  return (await response.json()).id
}

async function seed(server, teacher, student) {
  const { user: staff } = await api(teacher, 'classroom/setup', teacherAccount)
  const invite = await api(teacher, 'teacher/invites', { group: assignment.groupName, uses: 1 })
  const { user: pupil } = await api(student, 'register', { ...studentAccount, invite: invite.code })
  assert.equal(staff.role, 'teacher')
  assert.equal(pupil.role, 'student')
  const { id: assignmentId } = await api(teacher, 'teacher/assignments', assignment)
  const task = { assignmentId, course: 'demo', task: 'tower' }
  assert.equal((await api(student, 'task/submit', { ...task, input: ['3'] })).kind, 'wrong')
  assert.equal((await api(student, 'task/hint', task)).kind, 'hint')
  const result = await api(student, 'task/submit', { ...task, input: ['2.3'] })
  assert.equal(result.kind, 'correct')
  assert.equal(result.state.xp, 11)
  const requestId = randomUUID()
  const submissionId = await sendPhoto(student, assignmentId, requestId)
  const { attachmentId } = (await api(student, 'submissions')).submissions[0]
  await api(teacher, 'teacher/reviews', { ...review, submissionId })
  const expected = { staff, pupil, assignmentId, attachmentId, submissionId, requestId, inviteId: invite.id }
  expected.assignments = await api(student, 'assignments')
  assert.equal(expected.assignments.assignments[0].id, assignmentId)
  await verify(server, teacher, student, expected)
  return expected
}

async function verify(server, teacher, student, expected) {
  const { pupil, submissionId, assignmentId, attachmentId } = expected
  assert.deepEqual(await api(student, 'assignments'), expected.assignments)
  assert.equal(await sendPhoto(student, assignmentId, expected.requestId), submissionId)
  const history = await api(student, 'submissions')
  assert.deepEqual(history, await api(teacher, 'teacher/submissions'))
  assert.equal(history.submissions.length, 1)
  const item = history.submissions[0]
  assert.deepEqual([item.id, item.assignmentId, item.studentId, item.attachmentId, item.xp, item.review],
    [submissionId, assignmentId, pupil.id, attachmentId, 11, review])
  const photo = await teacher.fetch('api/teacher/submissions/' + submissionId + '/photo')
  assert.equal(photo.status, 200)
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), png)
  const args = [pupil.id, 'demo', 'tower']
  const where = ' WHERE user_id=$1 AND course_id=$2 AND task_id=$3'
  const query = async sql => (await server.pool.query(sql + where + ' ORDER BY 1', args)).rows
  assert.deepEqual(await query('SELECT status, xp FROM task_state'), [{ status: 'correct', xp: 11 }])
  const journal = await query('SELECT id, kind, input FROM events')
  assert.deepEqual(journal.map(e => [e.kind, e.input]), [['wrong', ['3']], ['hint', null], ['correct', ['2.3']]])
}

async function reopen(url, expected) {
  await classroom(url, async (server, teacher, student) => {
    assert.equal((await api(teacher, 'classroom/status')).setup, false)
    assert.deepEqual((await api(teacher, 'login', teacherAccount)).user, expected.staff)
    assert.deepEqual((await api(student, 'login', studentAccount)).user, expected.pupil)
    await verify(server, teacher, student, expected)
    assert.equal((await api(teacher, 'teacher/assignments', assignment)).id, expected.assignmentId)
    const next = await api(teacher, 'teacher/assignments', { ...assignment, title: 'Next', requestId: 'second' })
    assert.equal(next.id, expected.assignmentId + 1)
    assert.equal((await api(student, 'assignments')).assignments[0].id, next.id)
    const invite = await api(teacher, 'teacher/invites', { group: assignment.groupName })
    assert.equal(invite.id, expected.inviteId + 1)
    const { user } = await api(client(server), 'register', { ...studentAccount, login: 'new_student', invite: invite.code })
    assert.equal(user.id, expected.pupil.id + 1)
  })
}

async function restartCheckpoint() {
  if (RECOVERY_RESTART !== '1') return
  assert.deepEqual(await readdir(signals), [], 'Use a fresh signal directory')
  await writeFile(join(signals, 'ready'), '', { flag: 'wx' })
  console.log('RESTART_READY')
  const deadline = Date.now() + 300000
  while (!(await readdir(signals)).includes('continue')) {
    assert.ok(Date.now() < deadline, 'Restart timed out')
    await delay(500)
  }
}

const folder = await mkdtemp(join(tmpdir(), 'classroom-recovery-'))
try {
  const source = await createDatabase()
  const expected = await classroom(source, seed)
  const file = join(folder, 'synthetic.json')
  const backup = await withPool(source, snapshot)
  const checksum = digest(backup)
  await writeFile(file, backup, { mode: 0o600, flag: 'wx' })
  await restartCheckpoint()
  assert.equal(digest(await withPool(source, snapshot)), checksum, 'Source data changed while disconnected')
  await reopen(source, expected)
  console.log('Source reopened, accounts, grades, photo, review and next writes passed')
  const target = await createDatabase()
  const saved = await readFile(file, 'utf8')
  assert.equal(digest(saved), checksum, 'Backup checksum')
  await withPool(target, pool => restore(pool, saved))
  assert.equal(digest(await withPool(target, snapshot)), checksum, 'Restored rows and sequences')
  await reopen(target, expected)
  console.log('Logical restore passed, all tables and sequences matched, fresh logins and next writes passed')
} finally {
  await rm(folder, { recursive: true, force: true })
  for (const name of created) await withPool(admin.href, pool => pool.query('DROP DATABASE ' + name))
}
