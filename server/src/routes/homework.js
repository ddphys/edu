// Invited students submit existing photos. Reviews never change task progress or XP.
import { allTasks } from '../../../src/lib.js'
import { validRecording } from '../../shared/recording.js'
import { assignedTasks, id, queueSubmission } from '../assigned.js'
import { requireGroup } from '../classroom-groups.js'
import { isStaff } from '../auth.js'
import { tx } from '../db.js'
import { fail, int, isObject, str } from '../http.js'

function text(value, name, max = 200, required = true) {
  const s = str(value, { name, max, required })
  if (s.includes('\0') || !s.isWellFormed()) fail(400, 'Invalid text in ' + name)
  return s
}

// Course and lesson IDs are stored as text, including numeric IDs.
const contentId = (value, name) => Number.isSafeInteger(value) && value >= 0 ? String(value) : text(value, name)

function selection(value) {
  if (value == null) return null
  if (!Array.isArray(value) || !value.length) fail(400, 'Select at least one task')
  const ids = value.map((v) => contentId(v, 'taskId'))
  if (new Set(ids).size !== ids.length) fail(400, 'Duplicate task ID')
  return ids
}

function materials(notes, recording) {
  notes = text(notes, 'notes', 20000, false)
  recording = text(recording, 'recording', 2048, false).trim()
  if (!validRecording(recording)) fail(400, 'Use an HTTPS recording link from YouTube, VK or Rutube')
  return { notes, recording }
}

function deadline(value) {
  if (value == null) return null
  const date = text(value, 'dueAt', 40)
  const iso = /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:[0-5]\d))?$/
  const day = new Date(date.slice(0, 10))
  const due = new Date(date)
  if (!iso.test(date) || !Number.isFinite(due.getTime()) || day.toISOString().slice(0, 10) !== date.slice(0, 10))
    fail(400, 'Invalid dueAt')
  return due
}

function checkMarks(marks) {
  const unit = (v) => Number.isFinite(v) && v >= 0 && v <= 1
  const point = (m) => isObject(m) && Object.keys(m).length === 2 && unit(m.x) && unit(m.y)
  if (!Array.isArray(marks) || marks.length > 100 || !marks.every(point)) fail(400, 'Invalid marks')
  return JSON.stringify(marks)
}

const assignmentFields = `a.title, a.course_id AS "courseId", a.lesson_id AS "lessonId",
                          a.group_name AS "groupName", a.due_at AS "dueAt", a.revision_id AS "revisionId"`

export default async function homeworkRoutes(app) {
  const { pool, content } = app

  app.addHook('preHandler', async (req) => {
    if (!req.user?.login) fail(401, 'Sign in required')
  })
  const teacher = {
    preHandler: async (req) => {
      if (!isStaff(req.user)) fail(403, 'Teachers only')
    },
  }
  const student = {
    preHandler: async (req) => {
      if (req.user.role !== 'student') fail(403, 'Students only')
    },
  }

  app.post('/teacher/assignments', teacher, async (req) => {
    const body = req.body ?? {}
    const courseId = contentId(body.courseId, 'courseId')
    const lessonId = contentId(body.lessonId, 'lessonId')
    const group = text(body.groupName, 'groupName', 80)
    if (app.config.localClassroom) await requireGroup(pool, req.user, group)
    const title = text(body.title, 'title').trim()
    const dueAt = deadline(body.dueAt)
    const taskIds = selection(body.taskIds)
    const { notes, recording } = materials(body.notes ?? '', body.recording ?? '')
    const requestId = body.requestId === undefined ? null : text(body.requestId, 'requestId', 80)
    const replay = async () => {
      if (requestId === null) return null
      const { rows: [saved] } = await pool.query(
        `SELECT id, course_id, lesson_id, group_name, title, due_at, task_ids,
                coalesce(published_notes, notes) AS notes, coalesce(published_recording, recording) AS recording
         FROM homework_assignments
         WHERE teacher_id = $1 AND request_id = $2`,
        [req.user.id, requestId],
      )
      if (!saved) return null
      if (saved.course_id !== courseId || saved.lesson_id !== lessonId || saved.group_name !== group ||
          saved.title !== title || saved.due_at?.getTime() !== dueAt?.getTime() ||
          JSON.stringify(saved.task_ids) !== JSON.stringify(taskIds) || saved.notes !== notes || saved.recording !== recording)
        fail(409, 'This request ID belongs to another assignment')
      return { id: saved.id }
    }
    // A retry may arrive after a new revision was published.
    const previous = await replay()
    if (previous) return previous
    const course = await content.course(courseId)
    const lesson = course?.pub.lessons?.find((l) => l.id === lessonId)
    if (!lesson) fail(404, 'Published lesson not found')
    if (taskIds) {
      const allowed = new Set(allTasks(lesson).map((t) => t.id))
      if (!taskIds.every((task) => allowed.has(task))) fail(400, 'Select only tasks in this lesson')
    }
    const { rows } = await pool.query(
      `INSERT INTO homework_assignments (teacher_id, group_name, revision_id, course_id, lesson_id, title, due_at, request_id, task_ids, notes, recording)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (teacher_id, request_id) DO NOTHING RETURNING id`,
      [req.user.id, group, course.revision, courseId, lessonId, title, dueAt, requestId, taskIds, notes, recording],
    )
    return rows[0] ?? await replay()
  })

  app.put('/teacher/assignments/:id/materials', teacher, async (req) => {
    const assignmentId = id(req.params.id, 'assignmentId')
    const { notes, recording } = materials(req.body?.notes, req.body?.recording)
    // Keep the first publication for replay, even when multiple edits arrive together.
    const { rowCount } = await pool.query(
      `UPDATE homework_assignments SET
         published_notes = CASE WHEN request_id IS NOT NULL THEN coalesce(published_notes, notes) END,
         published_recording = CASE WHEN request_id IS NOT NULL THEN coalesce(published_recording, recording) END,
         notes = $3, recording = $4
       WHERE id = $1 AND teacher_id = $2`,
      [assignmentId, req.user.id, notes, recording],
    )
    if (!rowCount) fail(404, 'Assignment not found')
    return { ok: true }
  })

  app.get('/assignments', async ({ user }) => {
    const staff = isStaff(user)
    const { rows } = await pool.query(
      `SELECT a.id, ${assignmentFields}, a.task_ids AS "taskIds", a.notes, a.recording, a.created_at AS "createdAt"
       FROM homework_assignments a
       WHERE ${staff ? 'a.teacher_id' : 'a.group_name'} = $1 ORDER BY a.id DESC`,
      [staff ? user.id : user.group_name],
    )
    return { assignments: rows }
  })

  app.get('/assignments/:id/lesson', async ({ user, params }) => {
    const staff = isStaff(user)
    const { rows } = await pool.query(
      `SELECT c.course FROM homework_assignments a
       JOIN content_revisions c ON c.id = a.revision_id AND c.course_id = a.course_id
       WHERE a.id = $1 AND ${staff ? 'a.teacher_id' : 'a.group_name'} = $2`,
      [id(params.id, 'assignmentId'), staff ? user.id : user.group_name],
    )
    return rows[0] ?? fail(404, 'Assignment not found')
  })

  app.post('/submissions', student, async (req) => {
    const assignmentId = id(req.body?.assignmentId, 'assignmentId')
    const attachmentId = req.body?.attachmentId
    if (typeof attachmentId !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(attachmentId))
      fail(400, 'Invalid attachmentId')

    return tx(pool, async (db) => {
      // Check pending work after taking the lock so a second tab sees the first submission.
      const { rows: [user] } = await db.query('SELECT group_name FROM users WHERE id = $1 FOR NO KEY UPDATE', [req.user.id])
      if (!user) fail(401, 'Sign in required')
      const { rows: [photo] } = await db.query(
        `SELECT a.lesson_id, a.task_ids, c.course, p.task_id
         FROM homework_assignments a
         JOIN content_revisions c ON c.id = a.revision_id AND c.course_id = a.course_id
         JOIN attachments p ON p.course_id = a.course_id AND p.user_id = $2 AND p.id = $3
         WHERE a.id = $1 AND a.group_name = $4 FOR KEY SHARE OF p`,
        [assignmentId, req.user.id, attachmentId, user.group_name],
      )
      if (!photo) fail(404, 'Assignment or photo not found')
      if (assignedTasks(photo.course, photo).get(photo.task_id)?.attach !== true)
        fail(400, 'Photo does not match this assignment')

      return queueSubmission(db, assignmentId, req.user.id, attachmentId)
    })
  })

  async function listSubmissions({ user }, pendingOnly = false) {
    const { rows } = await pool.query(
      `SELECT s.id, s.assignment_id AS "assignmentId", s.attachment_id AS "attachmentId", s.created_at AS "createdAt",
              s.student_id AS "studentId", u.name AS "studentName", ${assignmentFields}, p.task_id AS "taskId", coalesce(t.xp, 0) AS xp,
              CASE WHEN r.submission_id IS NOT NULL THEN jsonb_build_object(
                'score', r.score, 'maxScore', r.max_score, 'comment', r.comment, 'marks', r.marks) END AS review
       FROM homework_submissions s JOIN homework_assignments a ON a.id = s.assignment_id
       JOIN users u ON u.id = s.student_id
       JOIN attachments p ON p.id = s.attachment_id
       LEFT JOIN task_state t ON t.user_id = s.student_id AND t.course_id = a.course_id AND t.task_id = p.task_id
       LEFT JOIN homework_reviews r ON r.submission_id = s.id
       WHERE ${isStaff(user) ? 'a.teacher_id' : 's.student_id'} = $1 ${pendingOnly ? 'AND r.submission_id IS NULL' : ''}
       ORDER BY s.id ${pendingOnly ? 'ASC' : 'DESC'}`,
      [user.id],
    )
    return { submissions: rows }
  }
  app.get('/submissions', student, (req) => listSubmissions(req))
  app.get('/teacher/submissions', teacher, (req) => listSubmissions(req))
  app.get('/teacher/queue', teacher, (req) => listSubmissions(req, true))

  app.get('/teacher/submissions/:id/photo', teacher, async (req, reply) => {
    const { rows } = await pool.query(
      `SELECT p.mime, p.data FROM homework_submissions s
       JOIN homework_assignments a ON a.id = s.assignment_id
       JOIN attachments p ON p.id = s.attachment_id
       WHERE s.id = $1 AND a.teacher_id = $2`,
      [id(req.params.id, 'submissionId'), req.user.id],
    )
    if (!rows.length) fail(404, 'Photo not found')
    reply.type(rows[0].mime)
    return rows[0].data
  })

  app.post('/teacher/reviews', teacher, async (req) => {
    const body = req.body ?? {}
    const submissionId = id(body.submissionId, 'submissionId')
    const maxScore = int(body.maxScore, { min: 1, max: 2147483647, name: 'maxScore' })
    const score = int(body.score, { max: maxScore, name: 'score' })
    const comment = text(body.comment, 'comment', 2000, false)
    const marks = checkMarks(body.marks)
    const { rowCount } = await pool.query(
      `INSERT INTO homework_reviews (submission_id, teacher_id, score, max_score, comment, marks)
       SELECT s.id, a.teacher_id, $3, $4, $5, $6 FROM homework_submissions s
       JOIN homework_assignments a ON a.id = s.assignment_id
       WHERE s.id = $1 AND a.teacher_id = $2`,
      [submissionId, req.user.id, score, maxScore, comment, marks],
    )
    if (!rowCount) fail(404, 'Submission not found')
    return { ok: true }
  })
}
