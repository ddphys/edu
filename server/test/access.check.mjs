// Build the classroom first. TEST_DATABASE_URL must allow CREATEDB on 127.0.0.1.
import { fixturePort } from './helpers.mjs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { startClassroom } from '../src/classroom.js'
import { createDb } from '../src/db.js'
import { createInvite } from '../src/teacher.js'
import { client, requireLocalTestDatabase } from './helpers.mjs'

const random = () => randomBytes(16).toString('hex')
const account = (login, invite) => ({ login, name: login, password: random(), invite })
const assignment = groupName => ({
  courseId: 'demo', lessonId: 'throw', taskIds: ['tower'], groupName, title: 'Tower',
})
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')

async function database(t) {
  let server
  requireLocalTestDatabase()
  const url = new URL(process.env.TEST_DATABASE_URL)
  assert.equal(url.hostname, '127.0.0.1')
  assert.match(url.pathname, /^\/[a-zA-Z0-9_]+$/)
  const admin = createDb(url.href)
  const name = 'access_' + random()
  let created = false
  t.after(async () => {
    try {
      await server?.close()
    } finally {
      try {
        if (created) await admin.query('DROP DATABASE ' + name)
      } finally {
        await admin.end()
      }
    }
  })
  await admin.query('CREATE DATABASE ' + name + ' TEMPLATE template0')
  created = true
  const databaseUrl = new URL('/' + name, url).href
  return {
    databaseUrl,
    async start() {
      await server?.close()
      server = undefined
      server = await startClassroom({ databaseUrl, port: fixturePort() })
      return server
    },
  }
}

async function classroom(t) {
  return (await database(t)).start()
}

async function api(browser, method, path, data, status = 200) {
  const response = await browser[method]('api/' + path, data)
  assert.equal(response.status, status, method + ' ' + path)
  return response.body
}

async function photo(browser, path, status) {
  const response = await browser.fetch('api/' + path)
  assert.equal(response.status, status, path)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (status === 200) assert.deepEqual(bytes, png)
}

async function enroll(server, invite, login) {
  const browser = client(server)
  const { user } = await api(browser, 'post', 'register', account(login, invite.code))
  return { browser, user }
}

async function draft(student, assignmentId) {
  const query = new URLSearchParams({ course: 'demo', task: 'tower', assignmentId })
  const response = await student.fetch('api/attachments?' + query, {
    method: 'POST', headers: { 'content-type': 'image/png', 'x-edu': '1' }, body: png,
  })
  assert.equal(response.status, 200)
  const [item] = await response.json()
  return item.id
}

test('local classroom isolates teachers, groups and individual learners', async t => {
  const server = await classroom(t)
  const first = client(server)
  const setup = await api(first, 'post', 'classroom/setup', account('teacher_a'))
  assert.equal(setup.user.role, 'teacher')
  await api(first, 'post', 'teacher/invites', { role: 'teacher' }, 403)
  const seed = await createInvite(server.pool, { role: 'teacher' })
  const { browser: second, user } = await enroll(server, seed, 'teacher_b')
  assert.equal(user.role, 'teacher')

  const groups = [
    { teacher: first, group: '10A', input: ['3'] },
    { teacher: second, group: '10B', input: ['4'] },
  ]
  for (const g of groups) {
    g.invite = await api(g.teacher, 'post', 'teacher/invites', { group: g.group, uses: 3 })
    const learner = await enroll(server, g.invite, 'learner_' + g.group)
    assert.equal(learner.user.group, g.group)
    g.student = learner.browser
    g.studentId = learner.user.id
    g.assignmentId = (await api(g.teacher, 'post', 'teacher/assignments', assignment(g.group))).id
    const result = await api(g.student, 'post', 'task/submit', {
      assignmentId: g.assignmentId, course: 'demo', task: 'tower', input: g.input,
    })
    assert.equal(result.kind, 'wrong')
  }
  const [a, b] = groups
  const peer = await enroll(server, a.invite, 'peer_a')

  await t.test('roster, journal and aggregate wrong answers stay within owned groups', async () => {
    for (const g of groups) {
      const ids = g === a ? [a.studentId, peer.user.id] : [b.studentId]
      const roster = await api(g.teacher, 'get', 'teacher/students?guests=1')
      assert.deepEqual(roster.students.map(s => s.id).sort((x, y) => x - y), ids)
      const detail = await api(g.teacher, 'get', 'teacher/students/' + g.studentId)
      assert.deepEqual(detail.attempts.events.map(e => e.input), [g.input])
      const report = await api(g.teacher, 'get', 'teacher/problems?course=demo&guests=1')
      assert.deepEqual(report.problems.map(p => [p.task, p.students, p.wrong]), [['tower', 1, 1]])
      assert.deepEqual(report.problems[0].frequentWrong, [{ input: g.input, times: 1, students: 1 }])
    }
    await api(first, 'get', 'teacher/students/' + b.studentId, undefined, 404)
    await api(first, 'post', 'teacher/students/' + a.studentId + '/password', {}, 403)
    await api(first, 'delete', 'teacher/students/' + a.studentId, undefined, 403)
  })

  await t.test('only the issuer sees and revokes an invite with spare uses', async () => {
    for (const g of groups) {
      const { invites } = await api(g.teacher, 'get', 'teacher/invites')
      assert.deepEqual(invites.map(i => [i.id, i.disabled]), [[g.invite.id, false]])
    }
    const path = 'teacher/invites/' + a.invite.id
    await api(second, 'delete', path, undefined, 404)
    assert.equal((await api(first, 'get', 'teacher/invites')).invites[0].disabled, false)
    await api(first, 'delete', path)
    const { invites } = await api(first, 'get', 'teacher/invites')
    assert.deepEqual(invites.map(i => [i.id, i.disabled, i.uses, i.maxUses]), [[a.invite.id, true, 2, 3]])
    await api(client(server), 'post', 'register', account('late_student', a.invite.code), 400)
    await api(second, 'post', 'teacher/invites', { group: a.group }, 409)
  })

  await t.test('teachers publish only to their groups and students see only assigned lessons', async () => {
    for (const group of [b.group, 'Unclaimed']) {
      await api(first, 'post', 'teacher/assignments', assignment(group), 404)
    }
    for (const g of groups) {
      const other = g === a ? b : a
      for (const browser of [g.teacher, g.student]) {
        const { assignments } = await api(browser, 'get', 'assignments')
        assert.deepEqual(assignments.map(row => row.id), [g.assignmentId])
        await api(browser, 'get', 'assignments/' + g.assignmentId + '/lesson')
        await api(browser, 'get', 'assignments/' + other.assignmentId + '/lesson', undefined, 404)
      }
    }
    await api(first, 'put', 'teacher/assignments/' + b.assignmentId + '/materials', { notes: 'Edit', recording: '' }, 404)
  })

  await t.test('drafts are private and submission photos and reviews follow assignment ownership', async () => {
    for (const g of groups) {
      const attachmentId = await draft(g.student, g.assignmentId)
      const raw = 'attachments/' + attachmentId
      await photo(g.student, raw, 200)
      for (const browser of [first, second, peer.browser]) await photo(browser, raw, 404)
      const data = { assignmentId: g.assignmentId, attachmentId }
      await api(peer.browser, 'post', 'submissions', data, 404)
      g.submissionId = (await api(g.student, 'post', 'submissions', data)).id
      const other = g === a ? b : a
      await photo(other.teacher, raw, 404)
      await photo(peer.browser, raw, 404)
      const path = 'teacher/submissions/' + g.submissionId + '/photo'
      await photo(g.teacher, path, 200)
      await photo(other.teacher, path, 404)
      await photo(peer.browser, path, 403)
    }
    for (const g of groups) {
      for (const path of ['teacher/queue', 'teacher/submissions']) {
        const { submissions } = await api(g.teacher, 'get', path)
        assert.deepEqual(submissions.map(s => s.id), [g.submissionId])
      }
      const { submissions } = await api(g.student, 'get', 'submissions')
      assert.deepEqual(submissions.map(s => s.id), [g.submissionId])
    }
    const review = { submissionId: a.submissionId, score: 1, maxScore: 2, marks: [], comment: 'Check units.' }
    await api(second, 'post', 'teacher/reviews', review, 404)
    await api(first, 'post', 'teacher/reviews', review)
    assert.equal((await api(a.student, 'get', 'submissions')).submissions[0].review.comment, review.comment)
    assert.deepEqual((await api(peer.browser, 'get', 'submissions')).submissions, [])
  })

  await t.test('simultaneous claims yield one owner and one conflict', async () => {
    const group = 'Concurrent'
    const results = await Promise.all(groups.map(g => g.teacher.post('api/teacher/invites', { group })))
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
    const winner = results.findIndex(r => r.status === 200)
    for (const [index, g] of groups.entries()) {
      const { invites } = await api(g.teacher, 'get', 'teacher/invites')
      assert.deepEqual(invites.filter(i => i.group === group).map(i => i.id),
        index === winner ? [results[winner].body.id] : [])
      await api(g.teacher, 'post', 'teacher/assignments', assignment(group), index === winner ? 200 : 404)
    }
  })
})

async function legacyDatabase(t, teacherCount) {
  const fixture = await database(t)
  const pool = createDb(fixture.databaseUrl)
  try {
    await pool.query('CREATE TABLE ddphys_local_classroom (created_at timestamptz DEFAULT now())')
    await pool.query('CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
    for (const file of ['001_init.sql', '002_homework.sql', '003_assigned.sql', '004_materials.sql', '005_submission_requests.sql']) {
      await pool.query(await readFile(new URL('../migrations/' + file, import.meta.url), 'utf8'))
      await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
    }
    for (let i = 0; i < teacherCount; i++) {
      await pool.query("INSERT INTO users (role, login, password_hash) VALUES ('teacher', $1, 'unused')", ['legacy_' + i])
    }
    await pool.query("INSERT INTO users (login, password_hash, group_name) VALUES ('legacy_student', 'unused', 'Legacy')")
  } finally {
    await pool.end()
  }
  return fixture
}

test('upgrade assigns a legacy group once and preserves its owner on restart', async t => {
  const fixture = await legacyDatabase(t, 1)
  let server = await fixture.start()
  const ownership = `SELECT g.group_name, u.login FROM classroom_groups g JOIN users u ON u.id=g.teacher_id`
  const expected = [{ group_name: 'Legacy', login: 'legacy_0' }]
  assert.deepEqual((await server.pool.query(ownership)).rows, expected)
  const other = account('second_teacher', (await createInvite(server.pool, { role: 'teacher' })).code)
  await api(client(server), 'post', 'register', other)
  server = await fixture.start()
  assert.deepEqual((await server.pool.query(ownership)).rows, expected)
  const second = client(server)
  await api(second, 'post', 'login', { login: other.login, password: other.password })
  assert.deepEqual((await api(second, 'get', 'teacher/students')).students, [])
  await api(second, 'post', 'teacher/assignments', assignment('Legacy'), 404)
  await api(second, 'post', 'teacher/invites', { group: 'Legacy' }, 409)
})

test('upgrade refuses to assign orphaned groups when two teachers exist', async t => {
  const fixture = await legacyDatabase(t, 2)
  await assert.rejects(fixture.start(), /Unmapped classroom groups require exactly one teacher/)
  const pool = createDb(fixture.databaseUrl)
  try {
    assert.deepEqual((await pool.query('SELECT * FROM classroom_groups')).rows, [])
  } finally {
    await pool.end()
  }
})
