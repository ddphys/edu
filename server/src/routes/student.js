// What the student's page needs: the same actions as src/api/local.js, run on the server
// with the same grading code (src/api/engine.js).
import { addEvent } from '../../../src/api/attempts.js'
import { applyHint, applyQuizAnswer, applySkip, applySubmit, isDone, normalize, revealedFor } from '../../../src/api/engine.js'
import { LOGGED } from '../../../src/api/local.js'
import { normalizeSettings } from '../../../src/api/settings.js'
import { calcXp, fmtNumber } from '../../../src/lib.js'
import { typeOf } from '../../../src/types/index.js'
import { studentAssignment, queueSubmission } from '../assigned.js'
import { isStaff } from '../auth.js'
import { tx } from '../db.js'
import { fail, int, isObject, str } from '../http.js'

const MAX_ATTACHMENTS = 5
const MAX_PHOTO_BYTES = 3 * 1024 * 1024
const RULES = {
  hint: (course, task, state) => applyHint(task, state),
  submit: (course, task, state, input) => applySubmit(course, task, state, input, Date.now()),
  skip: (course, task, state) => applySkip(task, state),
}

// Short, printable values only: this goes into the journal and into grading
function cleanInput(input) {
  if (input === undefined || input === null) return undefined
  const ok = (v) => (typeof v === 'string' && v.length <= 200) || Number.isFinite(v)
  if (!Array.isArray(input) || input.length > 50 || !input.every(ok)) fail(400, 'Неверный формат ответа')
  return input
}

// The journal entry in the exact shape of the browser journal
const journalEntry = (event) => addEvent({ events: [] }, event).events[0]

async function addJournal(db, userId, event, { revision = null, source = 'server', clientId = null } = {}) {
  const e = journalEntry(event)
  await db.query(
    `INSERT INTO events (user_id, course_id, task_id, kind, input, ms, hints, errors, revision_id, source, client_id, at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) ON CONFLICT (user_id, client_id) DO NOTHING`,
    [userId, e.course, e.task ?? null, e.kind, e.input ? JSON.stringify(e.input) : null, e.ms ?? null,
      e.hints ?? null, e.errors ?? null, revision, source, clientId, new Date(e.at)],
  )
}

export async function readProgress(db, userId) {
  const courses = {}
  if (!userId) return { version: 2, courses }
  const course = (id) => (courses[id] ??= { tasks: {}, quiz: {} })
  const tasks = await db.query('SELECT course_id, task_id, state FROM task_state WHERE user_id = $1', [userId])
  for (const r of tasks.rows) course(r.course_id).tasks[r.task_id] = r.state
  const quiz = await db.query('SELECT course_id, lesson_id, question, saved FROM quiz_state WHERE user_id = $1', [userId])
  for (const r of quiz.rows) (course(r.course_id).quiz[r.lesson_id] ??= {})[r.question] = r.saved
  return { version: 2, courses }
}

export async function readJournal(db, userId) {
  const { rows } = userId
    ? await db.query('SELECT * FROM (SELECT * FROM events WHERE user_id = $1 ORDER BY id DESC LIMIT 5000) e ORDER BY id', [userId])
    : { rows: [] }
  return {
    version: 1,
    events: rows.map((r) => ({
      at: r.at.getTime(),
      course: r.course_id,
      ...(r.task_id === null ? {} : { task: r.task_id }),
      kind: r.kind,
      ...(r.input === null ? {} : { input: r.input }),
      ...(r.ms === null ? {} : { ms: r.ms }),
      ...(r.hints === null ? {} : { hints: r.hints }),
      ...(r.errors === null ? {} : { errors: r.errors }),
    })),
  }
}

// A saved state brought from the browser is not trusted. A problem counts as solved only if the
// brought answers pass the check; XP is recalculated by the course rules.
function importedState(course, task, raw) {
  const saved = normalize(isObject(raw) ? raw : {})
  const count = (v, max) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : 0)
  const base = normalize({ hintsUsed: count(saved.hintsUsed, task.hints?.length ?? 0), errors: count(saved.errors, 1000) })
  const type = typeOf(task)
  if (saved.status === 'skipped') return { ...base, ...type.onSkip(task, base), status: 'skipped', xp: 0 }
  if (saved.status === 'correct') {
    const input = Array.isArray(saved.answers) ? saved.answers.map((v) => (typeof v === 'number' ? v : String(v).slice(0, 200))) : []
    const result = type.check(task, type.id === 'number' ? input.map((v) => (typeof v === 'number' ? fmtNumber(v) : v)) : input, base)
    if (result.correct) return { ...base, ...result.patch, status: 'correct', xp: calcXp(task, course, base.hintsUsed, base.errors) }
  }
  return base.hintsUsed || base.errors ? base : null
}

export default async function studentRoutes(app) {
  const { pool, content, config } = app
  const userId = (req) => req.user?.id ?? null

  // A change runs in one transaction with the user's row locked: two tabs, two devices or a
  // repeated request cannot award XP twice.
  async function change(req, reply, fn, prepare) {
    const user = await app.ensureUser(req, reply)
    return tx(pool, async (db) => {
      const { rows: [account] } = await db.query('SELECT login, role, group_name FROM users WHERE id = $1 FOR NO KEY UPDATE', [user.id])
      // Recheck access before replay. A student may have moved to another group.
      const prepared = await prepare?.(db, account)
      const requestId = req.body?.requestId === undefined ? null : str(req.body.requestId, { max: 80, name: 'requestId' })
      if (requestId) {
        const { rows } = await db.query('SELECT response FROM requests WHERE user_id = $1 AND request_id = $2', [user.id, requestId])
        if (rows.length) {
          const { _assignment, ...response } = rows[0].response
          if (_assignment !== prepared?.key) fail(409, 'This request ID belongs to another action')
          return { ...response, now: Date.now() }
        }
      }
      const response = await fn(db, user, prepared)
      if (requestId) await db.query('INSERT INTO requests (user_id, request_id, response) VALUES ($1, $2, $3)',
        [user.id, requestId, JSON.stringify({ ...response, _assignment: prepared?.key })])
      return { ...response, now: Date.now() }
    })
  }

  async function findTask(db, courseId, taskId) {
    const course = await content.course(str(courseId, { name: 'course' }), db)
    const task = course?.tasks.get(str(taskId, { name: 'task' }))
    if (!task) fail(404, 'Задача не найдена. Обновите страницу.')
    return { course, task }
  }

  const stateOf = async (db, uid, courseId, taskId) =>
    normalize((await db.query('SELECT state FROM task_state WHERE user_id = $1 AND course_id = $2 AND task_id = $3', [uid, courseId, taskId])).rows[0]?.state)

  const saveState = (db, uid, courseId, taskId, state) =>
    db.query(
      `INSERT INTO task_state (user_id, course_id, task_id, state) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, course_id, task_id) DO UPDATE SET state = $4, updated_at = now()`,
      [uid, courseId, taskId, JSON.stringify(state)],
    )

  app.get('/progress', async (req) => ({ progress: await readProgress(pool, userId(req)), now: Date.now() }))

  app.get('/settings', async (req) => normalizeSettings(req.user?.settings))

  app.put('/settings', async (req, reply) => {
    const user = await app.ensureUser(req, reply)
    const next = normalizeSettings({ ...user.settings, ...(isObject(req.body) ? req.body : {}) })
    await pool.query('UPDATE users SET settings = $2 WHERE id = $1', [user.id, JSON.stringify(next)])
    return next
  })

  // Hints already taken; after completion also the solution and the answer
  app.post('/revealed', async (req) => {
    const { assignmentId, course: courseId, tasks } = req.body ?? {}
    const scoped = assignmentId !== undefined
    const course = scoped
      ? await studentAssignment(pool, req.user, assignmentId, courseId, true)
      : await content.course(str(courseId, { name: 'course' }))
    if (scoped && (!Array.isArray(tasks) || tasks.length > 500)) fail(400, 'Invalid task list')
    const ids = Array.isArray(tasks) ? tasks.slice(0, 500) : []
    if (scoped && !ids.every((id) => course.tasks.has(id))) fail(404, 'Assigned task not found')
    const out = {}
    if (!course) return out
    const { rows } = userId(req)
      ? await pool.query('SELECT task_id, state FROM task_state WHERE user_id = $1 AND course_id = $2', [userId(req), course.full.id])
      : { rows: [] }
    const saved = new Map(rows.map((r) => [r.task_id, r.state]))
    for (const id of ids) if (course.tasks.has(id)) out[id] = revealedFor(course.tasks.get(id), saved.get(id))
    return out
  })

  app.post('/task/:action', async (req, reply) => {
    const rule = Object.hasOwn(RULES, req.params.action) ? RULES[req.params.action] : fail(404, 'Не найдено')
    const input = cleanInput(req.body?.input)
    const { assignmentId, course: requestedCourse, task: taskId } = req.body ?? {}
    if (assignmentId !== undefined && !req.user?.login) fail(401, 'Sign in required')
    const prepareAssignment = async (db, account) => {
      const course = await studentAssignment(db, account, assignmentId, requestedCourse, true)
      const task = course.tasks.get(taskId)
      if (!task) fail(404, 'Assigned task not found')
      const key = [course.id, task.id, req.params.action, input]
      const expected = req.body.expected
      if (expected !== undefined) {
        if (!isObject(expected)) fail(400, 'Неверное состояние задачи')
        key.push(int(expected.hintsUsed, { name: 'подсказки' }), int(expected.errors, { name: 'ошибки' }))
      }
      return { course, task, expected, key: JSON.stringify(key) }
    }
    return change(req, reply, async (db, user, prepared) => {
      const { course, task } = prepared ?? await findTask(db, requestedCourse, taskId)
      const courseId = course.full.id
      const current = await stateOf(db, user.id, courseId, task.id)
      // Independent tabs and manual retries generate different request IDs.
      // Compare the displayed counters while holding the same lock as grading.
      const seen = prepared?.expected
      if (seen && (seen.hintsUsed !== current.hintsUsed || seen.errors !== current.errors)) {
        return { kind: 'noop', outdated: true, state: current, revealed: revealedFor(task, current),
          message: 'Задача уже изменилась. Показан сохранённый результат. Новое действие не применено.' }
      }
      const result = rule(course.full, task, current, input)
      if (!['noop', 'locked', 'invalid'].includes(result.kind)) await saveState(db, user.id, courseId, task.id, result.state)
      if (LOGGED[result.kind])
        await addJournal(db, user.id,
          { at: Date.now(), course: courseId, task: task.id, kind: LOGGED[result.kind], input, ms: req.body?.ms, hints: result.state.hintsUsed, errors: result.state.errors },
          { revision: course.revision })
      return { ...result, revealed: revealedFor(task, result.state), stored: true }
    }, assignmentId === undefined ? undefined : prepareAssignment)
  })

  async function findQuestion(db, body) {
    const course = await content.course(str(body?.course, { name: 'course' }), db)
    const lessonId = str(body?.lesson, { name: 'lesson' })
    const index = int(body?.index, { max: 1000, name: 'index' })
    const question = course?.full.lessons.find((l) => l.id === lessonId)?.quiz?.[index]
    if (!question) fail(404, 'Вопрос не найден. Обновите страницу.')
    return { courseId: course.full.id, lessonId, index, question }
  }

  const quizOf = async (db, key) =>
    (await db.query('SELECT saved FROM quiz_state WHERE user_id = $1 AND course_id = $2 AND lesson_id = $3 AND question = $4', key)).rows[0]?.saved
  const saveQuiz = (db, key, saved) =>
    db.query(
      `INSERT INTO quiz_state (user_id, course_id, lesson_id, question, saved) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, course_id, lesson_id, question) DO UPDATE SET saved = $5`,
      [...key, JSON.stringify(saved)],
    )

  app.post('/quiz', async (req, reply) =>
    change(req, reply, async (db, user) => {
      const q = await findQuestion(db, req.body)
      const choice = int(req.body.choice, { max: (q.question.options?.length ?? 1) - 1, name: 'choice' })
      const key = [user.id, q.courseId, q.lessonId, q.index]
      const before = await quizOf(db, key)
      // The correct option is returned below, so only one repeat is allowed after it
      const retry = Boolean(req.body.retry) && !before?.retried
      const saved = before?.choice !== undefined && !retry ? before : applyQuizAnswer(q.question, before, choice, { retry })
      await saveQuiz(db, key, saved)
      return { saved, correct: q.question.correct, explain: q.question.explain ?? null, stored: true }
    }),
  )

  app.post('/quiz/skip', async (req, reply) =>
    change(req, reply, async (db, user) => {
      const q = await findQuestion(db, req.body)
      const key = [user.id, q.courseId, q.lessonId, q.index]
      const saved = { ...(await quizOf(db, key)), retried: true }
      await saveQuiz(db, key, saved)
      return { saved, stored: true }
    }),
  )

  app.post('/reset', async (req, reply) =>
    change(req, reply, async (db, user) => {
      const only = req.body?.course === undefined || req.body.course === null ? null : str(req.body.course, { name: 'course' })
      const courses = only
        ? [only]
        : (await db.query('SELECT course_id FROM task_state WHERE user_id = $1 UNION SELECT course_id FROM quiz_state WHERE user_id = $1', [user.id])).rows.map((r) => r.course_id)
      for (const id of courses) {
        await db.query('DELETE FROM task_state WHERE user_id = $1 AND course_id = $2', [user.id, id])
        await db.query('DELETE FROM quiz_state WHERE user_id = $1 AND course_id = $2', [user.id, id])
        await addJournal(db, user.id, { at: Date.now(), course: id, kind: 'reset' })
      }
      return { progress: await readProgress(db, user.id) }
    }),
  )

  app.get('/attempts', async (req) => readJournal(pool, userId(req)))

  // Trainers check answers in the browser and only report them. Course events cannot be forged here.
  app.post('/log', async (req, reply) => {
    const events = Array.isArray(req.body?.events) ? req.body.events.slice(0, 200) : fail(400, 'Нет событий')
    const valid = events.filter((e) => isObject(e) && typeof e.course === 'string' && /^trainer-[a-z0-9-]{1,40}$/.test(e.course) && ['wrong', 'correct'].includes(e.kind))
    if (!valid.length) return { saved: 0 }
    const user = await app.ensureUser(req, reply)
    for (const e of valid) {
      await addJournal(pool, user.id,
        { at: Date.now(), course: e.course, task: String(e.task ?? '').slice(0, 80), kind: e.kind, input: cleanInput(e.input), ms: e.ms },
        { source: 'client', clientId: typeof e.id === 'string' ? e.id.slice(0, 80) : null })
    }
    return { saved: valid.length }
  })

  // Progress collected in the browser before the server: added only where the server has nothing.
  app.post('/import', { bodyLimit: 4 * 1024 * 1024 }, async (req, reply) =>
    change(req, reply, async (db, user) => {
      const body = isObject(req.body) ? req.body : {}
      let tasks = 0
      for (const [courseId, saved] of Object.entries(isObject(body.progress?.courses) ? body.progress.courses : {}).slice(0, 50)) {
        const course = await content.course(courseId, db)
        if (!course || !isObject(saved)) continue
        for (const [taskId, raw] of Object.entries(isObject(saved.tasks) ? saved.tasks : {})) {
          const task = course.tasks.get(taskId)
          const state = task && importedState(course.full, task, raw)
          if (!state) continue
          const added = await db.query(
            'INSERT INTO task_state (user_id, course_id, task_id, state) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
            [user.id, courseId, taskId, JSON.stringify(state)],
          )
          tasks += added.rowCount
        }
        for (const [lessonId, answers] of Object.entries(isObject(saved.quiz) ? saved.quiz : {})) {
          const quiz = course.full.lessons.find((l) => l.id === lessonId)?.quiz ?? []
          for (const [index, a] of Object.entries(isObject(answers) ? answers : {})) {
            const question = quiz[index]
            if (!question || !Number.isInteger(a?.choice)) continue
            const value = { choice: a.choice, ok: a.choice === question.correct, ...(a.retried ? { retried: true } : {}) }
            await db.query(
              'INSERT INTO quiz_state (user_id, course_id, lesson_id, question, saved) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING',
              [user.id, courseId, lessonId, Number(index), JSON.stringify(value)],
            )
          }
        }
      }
      const events = Array.isArray(body.attempts?.events) ? body.attempts.events.slice(-5000) : []
      for (const [i, e] of events.entries()) {
        if (!isObject(e) || !Object.values(LOGGED).concat('reset').includes(e.kind) || typeof e.course !== 'string' || !Number.isFinite(e.at)) continue
        const at = Math.min(Math.max(e.at, 0), Date.now())
        await addJournal(db, user.id,
          {
            at, course: e.course.slice(0, 80), kind: e.kind, ms: e.ms,
            task: typeof e.task === 'string' ? e.task.slice(0, 80) : undefined,
            input: Array.isArray(e.input) ? e.input : undefined,
            hints: Number.isInteger(e.hints) ? Math.min(e.hints, 1000) : undefined,
            errors: Number.isInteger(e.errors) ? Math.min(e.errors, 1000) : undefined,
          },
          { source: 'import', clientId: `import:${at}:${i}` })
      }
      if (isObject(body.settings) && !Object.keys(user.settings).length)
        await db.query('UPDATE users SET settings = $2 WHERE id = $1', [user.id, JSON.stringify(normalizeSettings(body.settings))])
      return { tasks }
    }),
  )

  app.get('/export', async (req) => ({
    app: 'edu',
    exportedAt: new Date().toISOString(),
    progress: await readProgress(pool, userId(req)),
    attempts: await readJournal(pool, userId(req)),
    settings: normalizeSettings(req.user?.settings),
  }))

  // ---------- photos of solutions ----------
  async function listPhotos(uid, courseId, taskId) {
    if (!uid) return []
    const { rows } = await pool.query(
      'SELECT id, name, octet_length(data) AS size FROM attachments WHERE user_id = $1 AND course_id = $2 AND task_id = $3 ORDER BY created_at, id',
      [uid, courseId, taskId],
    )
    return rows.map((r) => ({ id: r.id, name: r.name, size: r.size, url: `api/attachments/${r.id}` }))
  }
  const where = (req) => [str(req.query.course, { name: 'course' }), str(req.query.task, { name: 'task' })]

  app.get('/attachments', async (req) => listPhotos(userId(req), ...where(req)))

  app.addContentTypeParser(['image/jpeg', 'image/png', 'image/webp'], { parseAs: 'buffer', bodyLimit: MAX_PHOTO_BYTES }, (req, body, done) => done(null, body))

  // An assigned lesson can outlive its publication. Only its students may use the pinned revision.
  async function checkAssignedPhoto(db, account, assignmentId, courseId, taskId) {
    const { tasks } = await studentAssignment(db, account, assignmentId, courseId)
    const task = tasks.get(taskId)
    if (!task) fail(404, 'Assignment or task not found')
    if (task.attach !== true) fail(403, 'This task does not accept photos')
  }

  // Photos need an account: the teacher must know whose they are, and strangers must not fill the disk
  app.post('/attachments', { bodyLimit: MAX_PHOTO_BYTES }, async (req) => {
    const user = req.user?.login ? req.user : fail(401, 'Чтобы приложить фото, войдите по приглашению преподавателя')
    const [courseId, taskId] = where(req)
    const { assignmentId, submit, requestId } = req.query
    const sending = submit === '1'
    if ((submit !== undefined && !sending) || (!sending && requestId !== undefined)) fail(400, 'Invalid submission mode')
    if (sending && (!assignmentId || typeof requestId !== 'string' ||
        !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId))) fail(400, 'Provide an assignment and a request UUID')
    if (assignmentId === undefined) {
      const { task } = await findTask(pool, courseId, taskId)
      if (!task.attach) fail(403, 'К этой задаче фото не прикладываются')
    }
    const data = req.body
    const magic = Buffer.isBuffer(data) ? data.subarray(0, 12).toString('hex') : ''
    const mime = magic.startsWith('ffd8ff') ? 'image/jpeg' : magic.startsWith('89504e47') ? 'image/png' : magic.startsWith('52494646') && magic.slice(16) === '57454250' ? 'image/webp' : null
    if (!mime) fail(400, 'Приложить можно только фотографию или картинку.')
    const receipt = await tx(pool, async (db) => {
      const { rows: [account] } = await db.query('SELECT login, role, group_name FROM users WHERE id = $1 FOR NO KEY UPDATE', [user.id])
      if (!account?.login) fail(401, 'Sign in required')
      if (assignmentId !== undefined) await checkAssignedPhoto(db, account, assignmentId, courseId, taskId)
      if (sending) {
        // Check access first, even on replay. The lock serializes this student's uploads.
        const { rows: [prior] } = await db.query(
          `SELECT s.id, (s.assignment_id = $3 AND p.course_id = $4 AND p.task_id = $5 AND p.data = $6) AS same
           FROM homework_submissions s JOIN attachments p ON p.id = s.attachment_id
           WHERE s.student_id = $1 AND s.request_id = $2`,
          [user.id, requestId, assignmentId, courseId, taskId, data],
        )
        if (prior) {
          if (!prior.same) fail(409, 'Submission request changed')
          return { id: prior.id }
        }
      }
      // Count drafts and pending photos. Reviewed submissions stay in history and free a slot.
      const { rows } = await db.query(
        `SELECT count(*) AS n FROM attachments p
         LEFT JOIN homework_submissions s ON s.attachment_id = p.id
         LEFT JOIN homework_reviews r ON r.submission_id = s.id
         WHERE p.user_id = $1 AND p.course_id = $2 AND p.task_id = $3 AND r.submission_id IS NULL`,
        [user.id, courseId, taskId],
      )
      if (rows[0].n >= MAX_ATTACHMENTS) fail(409, `Each task allows up to ${MAX_ATTACHMENTS} photos awaiting review or submission.`)
      const { rows: [photo] } = await db.query(
        'INSERT INTO attachments (user_id, course_id, task_id, name, mime, data) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
        [user.id, courseId, taskId, String(req.query.name ?? 'фото').slice(0, 200), mime, data])
      if (sending) return queueSubmission(db, assignmentId, user.id, photo.id, requestId)
    })
    return sending ? receipt : listPhotos(user.id, courseId, taskId)
  })

  const photoId = (req) => (/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(req.params.id) ? req.params.id : fail(404, 'Не найдено'))

  app.get('/attachments/:id', async (req, reply) => {
    // The local classroom keeps unpublished drafts private even from staff.
    const { rows } = await pool.query(
      `SELECT p.mime, p.data FROM attachments p
       LEFT JOIN homework_submissions s ON s.attachment_id = p.id
       LEFT JOIN homework_assignments a ON a.id = s.assignment_id
       WHERE p.id = $1 AND (p.user_id = $2 OR ($3 AND ((s.id IS NULL AND $4) OR a.teacher_id = $2)))`,
      [photoId(req), userId(req), isStaff(req.user), !app.config.localClassroom],
    )
    const photo = rows[0]
    if (!photo) fail(404, 'Photo not found')
    reply.type(photo.mime)
    return photo.data
  })

  app.delete('/attachments/:id', async (req) => {
    // The submission foreign key also protects against a concurrent delete.
    try {
      const { rows } = await pool.query('DELETE FROM attachments WHERE id = $1 AND user_id = $2 RETURNING course_id, task_id', [photoId(req), userId(req)])
      if (!rows.length) fail(404, 'Photo not found')
      return listPhotos(userId(req), rows[0].course_id, rows[0].task_id)
    } catch (error) {
      if (error.code === '23503') fail(409, 'A submitted photo cannot be deleted')
      throw error
    }
  })
}
