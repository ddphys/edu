// The teacher's questions to the database. Used by the API and by the command line.
import { hashPassword, randomToken, sha256 } from './auth.js'

export async function listStudents(db, { guests = false, teacherId } = {}) {
  const { rows } = await db.query(
    `SELECT u.id, u.login, u.name, u.group_name AS "group", u.created_at AS "createdAt", u.last_seen_at AS "lastSeenAt",
       coalesce((u.settings->>'hideXp')::boolean, false) AS "hideXp",
       coalesce(t.solved, 0) AS solved, coalesce(t.skipped, 0) AS skipped, coalesce(t.xp, 0) AS xp
     FROM users u
     LEFT JOIN (SELECT user_id, count(*) FILTER (WHERE status = 'correct') AS solved,
                  count(*) FILTER (WHERE status = 'skipped') AS skipped, sum(xp) AS xp
                FROM task_state GROUP BY user_id) t ON t.user_id = u.id
     WHERE u.role = 'student' AND ($1 OR u.login IS NOT NULL)
       ${teacherId === undefined ? '' : 'AND u.group_name IN (SELECT group_name FROM classroom_groups WHERE teacher_id = $2)'}
     ORDER BY u.group_name, u.name, u.id`,
    teacherId === undefined ? [guests] : [guests, teacherId],
  )
  return rows.map((r) => ({ ...r, xp: Number(r.xp) }))
}

// Per problem: how many tried, solved, gave up, and the most frequent wrong answers
export async function problemReport(db, courseId, { guests = false, teacherId } = {}) {
  const params = teacherId === undefined ? [courseId, guests] : [courseId, guests, teacherId]
  const from = `FROM events e JOIN users u ON u.id = e.user_id
    WHERE e.course_id = $1 AND e.task_id IS NOT NULL AND u.role = 'student' AND ($2 OR u.login IS NOT NULL)
      ${teacherId === undefined ? '' : 'AND u.group_name IN (SELECT group_name FROM classroom_groups WHERE teacher_id = $3)'}`
  const totals = await db.query(
    `SELECT e.task_id AS task, count(DISTINCT e.user_id) AS students,
       count(DISTINCT e.user_id) FILTER (WHERE e.kind = 'correct') AS solved,
       count(DISTINCT e.user_id) FILTER (WHERE e.kind = 'skip') AS skipped,
       count(*) FILTER (WHERE e.kind = 'wrong') AS wrong,
       count(*) FILTER (WHERE e.kind = 'invalid') AS invalid,
       count(*) FILTER (WHERE e.kind = 'hint') AS hints
     ${from} GROUP BY e.task_id ORDER BY wrong DESC, task`,
    params,
  )
  const wrong = await db.query(
    `SELECT task, input, times, students FROM (
       SELECT e.task_id AS task, e.input, count(*) AS times, count(DISTINCT e.user_id) AS students,
         row_number() OVER (PARTITION BY e.task_id ORDER BY count(*) DESC) AS place
       ${from} AND e.kind = 'wrong' GROUP BY e.task_id, e.input) w
     WHERE place <= 3 ORDER BY task, times DESC`,
    params,
  )
  return totals.rows.map((t) => ({ ...t, frequentWrong: wrong.rows.filter((w) => w.task === t.task).map(({ task, ...w }) => w) }))
}

export async function createInvite(db, { role = 'student', group = '', uses = 1, days = 14 } = {}) {
  const code = randomToken(12)
  const { rows } = await db.query(
    `INSERT INTO invites (code_hash, role, group_name, max_uses, expires_at) VALUES ($1, $2, $3, $4, now() + make_interval(days => $5)) RETURNING id, expires_at AS "expiresAt"`,
    [sha256(code), role, group, uses, days],
  )
  // A link to send to the student: <site address>/account#invite=<code>
  return { ...rows[0], code, path: `account#invite=${code}` }
}

// No email, so a forgotten password is reset by the teacher
export async function resetPassword(db, userId) {
  const password = randomToken(9)
  const { rowCount } = await db.query('UPDATE users SET password_hash = $2 WHERE id = $1 AND login IS NOT NULL', [userId, await hashPassword(password)])
  if (!rowCount) return null
  await db.query('DELETE FROM sessions WHERE user_id = $1', [userId])
  return { password }
}
