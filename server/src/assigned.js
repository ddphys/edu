// Assignment access always uses the immutable revision, even after a course is unpublished.
import { mergeCourse } from '../../src/content/format.js'
import { allTasks } from '../../src/lib.js'
import { fail, int, str } from './http.js'

export function id(value, name) {
  if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) value = Number(value)
  return int(value, { min: 1, max: Number.MAX_SAFE_INTEGER, name })
}

export function assignedTasks(course, { lesson_id, task_ids }) {
  const lesson = course.lessons.find((l) => l.id === lesson_id)
  const selected = task_ids === null ? null : new Set(task_ids)
  return new Map(allTasks(lesson).filter((task) => !selected || selected.has(task.id)).map((task) => [task.id, task]))
}

export async function studentAssignment(db, user, assignmentId, courseId, grading = false) {
  if (!user?.login) fail(401, 'Sign in required')
  if (user.role !== 'student') fail(403, 'Students only')
  if (str(courseId, { name: 'course' }).includes('\0')) fail(400, 'Invalid course')
  const { rows: [row] } = await db.query(
    `SELECT a.id, a.lesson_id, a.task_ids, a.revision_id, c.course${grading ? ', c.answers' : ''}
     FROM homework_assignments a
     JOIN content_revisions c ON c.id = a.revision_id AND c.course_id = a.course_id
     WHERE a.id = $1 AND a.course_id = $2 AND a.group_name = $3`,
    [id(assignmentId, 'assignmentId'), courseId, user.group_name],
  )
  if (!row) fail(404, 'Assignment not found')
  const full = grading ? mergeCourse(row.course, row.answers) : row.course
  return { id: row.id, revision: row.revision_id, full, tasks: assignedTasks(full, row) }
}

// Both callers hold the student row lock and checked the assigned task and group.
export async function queueSubmission(db, assignmentId, studentId, attachmentId, requestId = null) {
  const pending = await db.query(
    `SELECT 1 FROM homework_submissions s LEFT JOIN homework_reviews r ON r.submission_id = s.id
     WHERE s.assignment_id = $1 AND s.student_id = $2 AND r.submission_id IS NULL LIMIT 1`,
    [assignmentId, studentId],
  )
  if (pending.rowCount) fail(409, 'Wait for the previous submission to be reviewed')
  const { rows } = await db.query(
    'INSERT INTO homework_submissions (assignment_id, student_id, attachment_id, request_id) VALUES ($1, $2, $3, $4) RETURNING id',
    [assignmentId, studentId, attachmentId, requestId],
  )
  return rows[0]
}
