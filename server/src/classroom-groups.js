import { tx } from './db.js'
import { fail } from './http.js'

// Even an unused student invite can later enroll a student in this group.
const legacyGroups = `
  SELECT group_name FROM users WHERE role = 'student'
  UNION ALL SELECT group_name FROM invites WHERE role = 'student'
  UNION ALL SELECT group_name FROM homework_assignments`

export async function bootstrapGroups(pool) {
  await tx(pool, async (db) => {
    await db.query('LOCK TABLE classroom_groups IN SHARE ROW EXCLUSIVE MODE')
    const { rows } = await db.query(
      `SELECT DISTINCT l.group_name FROM (${legacyGroups}) l
       LEFT JOIN classroom_groups g USING (group_name)
       WHERE g.group_name IS NULL AND l.group_name ~ '[^[:space:]]'`,
    )
    const groups = rows.map(r => r.group_name).filter(name => name.trim())
    if (!groups.length) return
    const teachers = await db.query("SELECT id FROM users WHERE role = 'teacher' LIMIT 2 FOR SHARE")
    if (teachers.rows.length !== 1) throw new Error('Unmapped classroom groups require exactly one teacher')
    await db.query(
      'INSERT INTO classroom_groups (group_name, teacher_id) SELECT unnest($1::text[]), $2',
      [groups, teachers.rows[0].id],
    )
  })
}

export async function requireGroup(db, user, group) {
  const { rows } = await db.query('SELECT teacher_id FROM classroom_groups WHERE group_name = $1', [group])
  if (!rows.length || (user.role !== 'admin' && (user.role !== 'teacher' || rows[0].teacher_id !== user.id))) {
    fail(404, 'Не найдено')
  }
}

// The caller inserts the invite in this same transaction. A concurrent first
// claim waits on the primary key, then reads the winner in a fresh statement.
export async function claimGroup(db, user, group) {
  await db.query(
    `INSERT INTO classroom_groups (group_name, teacher_id)
     SELECT $1, $2 WHERE NOT EXISTS (SELECT 1 FROM (${legacyGroups}) l WHERE l.group_name = $1)
     ON CONFLICT (group_name) DO NOTHING`,
    [group, user.id],
  )
  const { rows } = await db.query('SELECT teacher_id FROM classroom_groups WHERE group_name = $1', [group])
  if (!rows.length || (user.role !== 'admin' && rows[0].teacher_id !== user.id)) fail(409, 'Группа уже занята')
}
