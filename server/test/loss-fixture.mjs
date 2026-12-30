// The caller owns the disposable startClassroom instance. Keep accounts in memory.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'
import { client } from './helpers.mjs'

const groups = ['10A', '10B']
const lessons = {
  throw: ['tower', 'throw-time', 'throw-height-range', 'throw-double-speed', 'throw-graph', 'throw-statements'],
  incline: ['incline-acc', 'incline-mass'],
}

async function api(browser, path, body) {
  const url = 'api/' + path
  const result = await (body === undefined ? browser.get(url) : browser.post(url, body))
  assert.equal(result.status, 200, path)
  return result.body
}

async function register(browser, login, name, invite) {
  const account = { login, name, password: randomUUID() }
  const { user } = await api(browser, invite ? 'register' : 'classroom/setup', { ...account, invite })
  assert.equal(user.role, invite ? 'student' : 'teacher')
  // Keep passwords out of assertion diffs and JSON reports.
  return { user, async login(server) {
    const session = client(server)
    assert.deepEqual((await api(session, 'login', account)).user, user)
    assert.deepEqual((await api(session, 'me')).user, user)
    return session
  } }
}

async function seedAnswers(browser, student, plan, quizLesson) {
  const tasks = {}, quiz = {}, events = []
  for (const [task, kind, input, xp = 0] of plan) {
    const action = kind === 'hint' ? 'hint' : kind === 'skipped' ? 'skip' : 'submit'
    const lesson = task.startsWith('incline-') ? 'incline' : 'throw'
    const { id: assignmentId } = student.assignments.find(a => a.lessonId === lesson)
    const result = await api(browser, 'task/' + action, {
      course: 'demo', task, assignmentId, input, requestId: randomUUID(),
    })
    assert.equal(result.kind, kind, task)
    const previous = tasks[task]
    const errors = (previous?.errors ?? 0) + Number(kind === 'wrong')
    const hints = (previous?.hintsUsed ?? 0) + Number(kind === 'hint')
    const status = ['correct', 'skipped'].includes(kind) ? kind : 'pending'
    const s = result.state
    assert.deepEqual([s.status, s.xp, s.errors, s.hintsUsed], [status, xp, errors, hints], task)
    tasks[task] = s
    events.push({ task, kind: kind === 'skipped' ? 'skip' : kind, input, errors, hints })
  }
  if (quizLesson) {
    const lesson = quizLesson.id
    const { saved, correct } = await api(browser, 'quiz', { course: 'demo', lesson, index: 0, choice: 0 })
    assert.deepEqual(saved, { choice: 0, ok: correct === 0 })
    quiz[lesson] = { 0: saved }
  }
  student.progress = { version: 2, courses: { demo: { tasks, quiz } } }
  student.xp = Object.values(tasks).reduce((sum, t) => sum + t.xp, 0)
  student.attempts = (await api(browser, 'export')).attempts
  assert.deepEqual(student.attempts.events.map(({ task, kind, input, errors, hints }) =>
    ({ task, kind, input, errors, hints })), events)
}

// One valid RGB PNG fills the entire 3 MiB allowance. Use a deterministic pattern
// to exercise out-of-line PostgreSQL storage and detect truncation in the tail.
function limitPhoto() {
  const limit = 3 * 1024 * 1024
  const header = Buffer.alloc(13)
  const w = 1024, h = 1016, row = w * 3 + 1
  header.writeUInt32BE(w)
  header.writeUInt32BE(h, 4)
  header[8] = 8
  header[9] = 2
  const pixels = Buffer.alloc(row * h)
  let state = 513
  for (let i = 0; i < pixels.length; ++i) {
    if (i % row === 0) continue
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    pixels[i] = state >>> 24
  }
  function encode(type, data) {
    const b = Buffer.alloc(12 + data.length)
    b.writeUInt32BE(data.length)
    b.write(type, 4, 4, 'ascii')
    data.copy(b, 8)
    b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4)
    return b
  }
  const start = Buffer.from('89504e470d0a1a0a', 'hex')
  const image = Buffer.concat([start, encode('IHDR', header), encode('IDAT', deflateSync(pixels, {level: 0}))])
  const footer = encode('IEND', Buffer.alloc(0))
  const padding = Buffer.alloc(limit - image.length - 12 - footer.length, 0x58)
  padding.write('Comment\0', 0, 'ascii')
  const result = Buffer.concat([image, encode('tEXt', padding), footer])
  assert.equal(result.length, limit)
  return result
}

// Insert a distinct tEXt chunk before IEND so swapping two valid PNGs fails verification.
function photoBytes(index) {
  if (index === 2) return limitPhoto()
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  const data = Buffer.from('tEXtSubmission\0' + index)
  const chunk = Buffer.alloc(data.length + 8)
  chunk.writeUInt32BE(data.length - 4)
  data.copy(chunk, 4)
  chunk.writeUInt32BE(crc32(data), data.length + 4)
  return Buffer.concat([png.subarray(0, -12), chunk, png.subarray(-12)])
}

async function submit(browser, student, work) {
  const assignmentId = student.assignments.find(a => a.lessonId === 'throw').id
  const bytes = photoBytes(work.length + 1)
  const query = new URLSearchParams({ course: 'demo', task: 'tower', assignmentId, submit: '1', requestId: randomUUID() })
  const response = await browser.fetch('api/attachments?' + query, {
    method: 'POST', headers: { 'content-type': 'image/png', 'x-edu': '1' }, body: bytes,
  })
  assert.equal(response.status, 200)
  const { id } = await response.json()
  assert.ok(Number.isSafeInteger(id) && id > (work.at(-1)?.id ?? 0))
  const [row] = (await api(browser, 'submissions')).submissions
  assert.equal(row.id, id)
  assert.ok(row.attachmentId && !work.some(w => w.attachmentId === row.attachmentId))
  const item = { id, assignmentId, studentId: student.user.id, attachmentId: row.attachmentId,
    taskId: 'tower', xp: student.progress.courses.demo.tasks.tower.xp, review: null, bytes }
  work.push(item)
  return item
}

async function grade(teacher, item, score, comment) {
  const review = { score, maxScore: 3, comment, marks: [{ x: score / 4, y: 0.75 }, { x: 1, y: 0 }] }
  assert.equal((await api(teacher, 'teacher/reviews', { submissionId: item.id, ...review })).ok, true)
  item.review = review
}

export async function seedSchool(server) {
  const teacher = client(server)
  assert.equal((await api(teacher, 'classroom/status')).setup, true)
  const staff = await register(teacher, 'school_teacher', 'Teacher')
  const students = [], browsers = [], work = []
  for (const group of groups) {
    const { code } = await api(teacher, 'teacher/invites', { group, uses: 2 })
    assert.ok(code)
    for (const name of ['Alex', 'Sam']) {
      const browser = client(server)
      const student = await register(browser, 'school_' + students.length, name, code)
      assert.equal(student.user.group, group)
      students.push(student)
      browsers.push(browser)
    }
  }
  const invites = (await api(teacher, 'teacher/invites')).invites
  assert.deepEqual(invites.map(i => [i.group, i.uses, i.maxUses]), [['10B', 2, 2], ['10A', 2, 2]])
  const published = []
  for (const groupName of groups) {
    for (const [lessonId, taskIds] of Object.entries(lessons)) {
      const spec = { courseId: 'demo', groupName, lessonId, taskIds, title: groupName + ' ' + lessonId,
        notes: 'Show the calculation.\nInclude units.', dueAt: '2035-05-01T12:00:00.000Z' }
      const { id } = await api(teacher, 'teacher/assignments', { ...spec, requestId: randomUUID() })
      published.unshift({ id, ...spec })
    }
  }
  const { assignments } = await api(teacher, 'assignments')
  assert.equal(assignments.length, published.length)
  published.forEach((spec, i) => assert.deepEqual({ ...assignments[i], ...spec }, assignments[i]))
  const { course } = await api(teacher, 'assignments/' + assignments[0].id + '/lesson')
  // Synthetic test-only course. Leave the original lesson, answers and XP untouched.
  // The ordinary classroom hides this course again at restart, preserving its history.
  const quizCourse = { id: 'recovery', lessons: [{ id: 'units', tasks: [], quiz: [
    { question: 'SI unit of force', options: ['N', 's'] },
  ] }] }
  await server.pool.query(
    `WITH r AS (INSERT INTO content_revisions(course_id, hash, course, answers)
       VALUES ('recovery', 'unit-test', $1, $2) RETURNING id)
       INSERT INTO courses(id, position, revision_id) SELECT 'recovery', 1, id FROM r`,
    [quizCourse, { quiz: { units: [{ correct: 0 }] } }])
  const quizLesson = course.lessons.find(l => l.quiz?.length)
  const plans = [
    [['tower', 'wrong', ['3']], ['tower', 'hint'], ['tower', 'correct', ['2.3'], 11],
      ['throw-height-range', 'correct', ['5', '34.6'], 20], ['throw-statements', 'correct', [0, 2, 3], 10]],
    [['tower', 'correct', ['2.3'], 20], ['throw-graph', 'wrong', [0]], ['throw-graph', 'hint'],
      ['incline-mass', 'skipped']],
    [['tower', 'wrong', ['4']], ['tower', 'hint'], ['throw-height-range', 'wrong', ['5', '18']],
      ['incline-acc', 'correct', ['5'], 5]],
    [['tower', 'correct', ['2.3'], 20], ['throw-time', 'correct', ['2'], 10],
      ['throw-double-speed', 'correct', [3], 5], ['incline-mass', 'correct', [2], 5]],
  ]
  for (const [i, student] of students.entries()) {
    student.assignments = assignments.filter(a => a.groupName === student.user.group)
    await seedAnswers(browsers[i], student, plans[i], quizLesson)
    const choice = i % 2
    const {saved} = await api(browsers[i], 'quiz', { course: 'recovery', lesson: 'units', index: 0, choice })
    assert.deepEqual(saved, { choice, ok: choice === 0 })
    student.progress.courses.recovery = { tasks: {}, quiz: { units: { 0: saved } } }
  }
  assert.deepEqual(students.map(s => s.xp), [41, 20, 5, 40])
  assert.deepEqual(students[2].progress.courses.demo.tasks['throw-height-range'].okParts, [true, false])
  const send = i => submit(browsers[i], students[i], work)
  await grade(teacher, await send(0), 1, 'Correct the sign.\nCheck the units.')
  await grade(teacher, await send(0), 3, 'Correction accepted.')
  await send(1)
  await send(2)
  await grade(teacher, await send(3), 0, 'Show the intermediate steps.')
  const counts = {
    teachers: 1, groups: groups.length, invites: invites.length, students: students.length,
    assignments: assignments.length, submissions: work.length, photos: work.length,
    largestPhoto: Math.max(...work.map(item => item.bytes.length)),
    graded: work.filter(w => w.review).length, pending: work.filter(w => !w.review).length,
    marks: work.reduce((n, w) => n + (w.review?.marks.length ?? 0), 0),
    events: plans.flat().length, quizAnswers: students.length * (quizLesson ? 2 : 1),
    wrong: plans.flat().filter(([, kind]) => kind === 'wrong').length,
    hints: plans.flat().filter(([, kind]) => kind === 'hint').length,
    correct: plans.flat().filter(([, kind]) => kind === 'correct').length,
    skipped: plans.flat().filter(([, kind]) => kind === 'skipped').length,
    xp: students.reduce((sum, s) => sum + s.xp, 0),
  }
  return { staff, students, invites, assignments, course, work, counts }
}

async function checkPhoto(browser, path, bytes) {
  const response = await browser.fetch('api/' + path)
  assert.equal(response.status, 200, path)
  assert.equal(response.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
}

async function denied(browser, path, status) {
  assert.equal((await browser.get('api/' + path)).status, status, path)
}

async function checkSchool(server, expected) {
  const { staff, students, assignments, invites, course, work } = expected
  const anonymous = client(server)
  assert.equal((await api(anonymous, 'classroom/status')).setup, false)
  for (const path of ['submissions', 'teacher/queue', 'teacher/submissions', 'assignments'])
    await denied(anonymous, path, 401)
  const teacher = await staff.login(server)
  assert.deepEqual((await api(teacher, 'teacher/invites')).invites, invites)
  assert.deepEqual((await api(teacher, 'assignments')).assignments, assignments)
  const roster = (await api(teacher, 'teacher/students')).students
  assert.equal(roster.length, students.length)
  const history = (await api(teacher, 'teacher/submissions')).submissions
  assert.deepEqual(history.map(r => r.id), work.map(w => w.id).reverse())
  assert.deepEqual((await api(teacher, 'teacher/queue')).submissions,
    history.filter(r => r.review === null).reverse())
  const sessions = new Map()
  for (const student of students) {
    const { user, xp, progress, attempts } = student
    const browser = await student.login(server)
    sessions.set(user.id, browser)
    assert.equal(roster.find(r => r.id === user.id)?.xp, xp)
    const peers = students.filter(s => s.user.group === user.group)
    const place = 1 + peers.filter(s => s.xp > xp).length
    assert.deepEqual(await api(browser, 'classroom/rank'), { place, size: peers.length })
    const saved = await api(browser, 'export')
    assert.deepEqual(saved.progress, progress)
    assert.deepEqual(saved.attempts, attempts)
    const record = 'teacher/students/' + user.id
    assert.deepEqual(await api(teacher, record), { progress, attempts })
    await denied(anonymous, record, 401)
    await denied(browser, 'teacher/students/' + peers.find(p => p.user.id !== user.id).user.id, 403)
    assert.deepEqual((await api(browser, 'assignments')).assignments, student.assignments)
    for (const a of assignments) {
      const path = 'assignments/' + a.id + '/lesson'
      if (a.groupName === user.group) assert.deepEqual((await api(browser, path)).course, course)
      else await denied(browser, path, 404)
    }
    assert.deepEqual((await api(browser, 'submissions')).submissions, history.filter(r => r.studentId === user.id))
    await denied(browser, 'teacher/queue', 403)
    await denied(browser, 'teacher/submissions', 403)
  }
  for (const { bytes, ...item } of work) {
    const row = history.find(r => r.id === item.id)
    assert.deepEqual({ ...row, ...item }, row)
    const photo = 'teacher/submissions/' + item.id + '/photo'
    const attachment = 'attachments/' + item.attachmentId
    await checkPhoto(teacher, photo, bytes)
    await checkPhoto(sessions.get(item.studentId), attachment, bytes)
    await denied(anonymous, photo, 401)
    await denied(anonymous, attachment, 404)
    for (const [id, browser] of sessions) {
      if (id === item.studentId) continue
      await denied(browser, attachment, 404)
      await denied(browser, photo, 403)
    }
  }
  return { teacher, sessions }
}

// Fresh logins only. All evidence is read through GET requests.
export async function verifySchool(server, expected) {
  await checkSchool(server, expected)
}

export async function exerciseAfterRestore(server, expected) {
  const { teacher, sessions } = await checkSchool(server, expected)
  const work = expected.work.map(item => ({ ...item }))
  const pending = work.find(item => item.review === null)
  assert.ok(pending)
  await grade(teacher, pending, 2, 'Restored review. Add the missing unit.')
  const newIds = []
  for (const student of expected.students) {
    if (work.some(w => w.studentId === student.user.id && !w.review)) continue
    const item = await submit(sessions.get(student.user.id), student, work)
    newIds.push(item.id)
  }
  assert.equal(newIds.length, 3)
  await checkSchool(server, { ...expected, work })
  return { reviewedId: pending.id, newIds }
}
