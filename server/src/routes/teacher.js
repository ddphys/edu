// Teacher and administrator only. Screens come with the new design; the data is here.
import { blank, merge, norm, serialize } from '../../../src/ege/data.js'
import { isStaff } from '../auth.js'
import { claimGroup, requireGroup } from '../classroom-groups.js'
import { tx } from '../db.js'
import { fail, int, isObject, str } from '../http.js'
import { createInvite, listStudents, problemReport, resetPassword } from '../teacher.js'
import { readJournal, readProgress } from './student.js'

export default async function teacherRoutes(app) {
  const { pool } = app
  const local = app.config.localClassroom === true
  const scoped = (req) => local && req.user.role !== 'admin'
  const filters = (req) => ({ guests: req.query.guests === '1', teacherId: scoped(req) ? req.user.id : undefined })
  const inviteScope = "role = 'student' AND group_name IN (SELECT group_name FROM classroom_groups WHERE teacher_id = $1)"

  app.addHook('preHandler', async (req) => {
    if (!req.user?.login) fail(401, 'Нужно войти')
    if (!isStaff(req.user)) fail(403, 'Только для преподавателя')
  })

  const id = (req) => int(Number(req.params.id), { min: 1, max: Number.MAX_SAFE_INTEGER, name: 'id' })
  // A teacher manages students; only the administrator manages teachers
  async function manageable(req) {
    const user = (await pool.query('SELECT id, role, group_name FROM users WHERE id = $1', [id(req)])).rows[0]
    if (!user) fail(404, 'Не найдено')
    if (scoped(req)) {
      if (user.role !== 'student') fail(404, 'Не найдено')
      await requireGroup(pool, req.user, user.group_name)
    }
    if (user.role !== 'student' && req.user.role !== 'admin') fail(403, 'Только для администратора')
    return user
  }

  app.get('/teacher/students', async (req) => ({ students: await listStudents(pool, filters(req)) }))

  app.get('/teacher/students/:id', async (req) => {
    const user = await manageable(req)
    return { progress: await readProgress(pool, user.id), attempts: await readJournal(pool, user.id) }
  })

  app.delete('/teacher/students/:id', async (req) => {
    if (scoped(req)) fail(403, 'Только для администратора')
    const user = await manageable(req)
    if (user.id === req.user.id) fail(400, 'Нельзя удалить себя')
    try {
      await pool.query('DELETE FROM users WHERE id = $1', [user.id])
    } catch (error) {
      if (error.code === '23503' && isStaff(user)) {
        if (local) fail(409, 'За этим пользователем закреплены группы, задания или проверки')
        fail(409, 'This account still owns homework assignments or reviews')
      }
      throw error
    }
    return { ok: true }
  })

  app.post('/teacher/students/:id/password', async (req) => {
    if (scoped(req)) fail(403, 'Только для администратора')
    const user = await manageable(req)
    return (await resetPassword(pool, user.id)) ?? fail(400, 'У гостя нет пароля')
  })

  app.get('/teacher/problems', async (req) => ({
    problems: await problemReport(pool, str(req.query.course, { name: 'course' }), filters(req)),
  }))

  app.post('/teacher/invites', async (req) => {
    const body = isObject(req.body) ? req.body : {}
    const role = body.role === 'teacher' ? 'teacher' : 'student'
    if (role === 'teacher' && req.user.role !== 'admin') fail(403, 'Преподавателей приглашает администратор')
    const claim = local && role === 'student'
    const group = claim && typeof body.group === 'string' ? body.group.trim() : body.group
    const invite = {
      role,
      group: str(group === undefined ? '' : group, { max: 80, required: claim, name: 'группа' }),
      uses: body.uses === undefined ? 1 : int(body.uses, { min: 1, max: role === 'teacher' ? 1 : 200, name: 'uses' }),
      days: body.days === undefined ? 14 : int(body.days, { min: 1, max: 365, name: 'days' }),
    }
    if (!claim) return createInvite(pool, invite)
    return tx(pool, async (db) => {
      await claimGroup(db, req.user, invite.group)
      return createInvite(db, invite)
    })
  })

  app.get('/teacher/invites', async (req) => ({
    invites: (await pool.query(
      `SELECT id, role, group_name AS "group", uses, max_uses AS "maxUses", expires_at AS "expiresAt", disabled
       FROM invites ${scoped(req) ? 'WHERE ' + inviteScope : ''} ORDER BY id DESC`,
      scoped(req) ? [req.user.id] : [],
    )).rows,
  }))

  app.delete('/teacher/invites/:id', async (req) => {
    if (scoped(req)) {
      const result = await pool.query(`UPDATE invites SET disabled = true WHERE id = $2 AND ${inviteScope}`, [req.user.id, id(req)])
      if (!result.rowCount) fail(404, 'Не найдено')
    } else {
      await pool.query('UPDATE invites SET disabled = true WHERE id = $1', [id(req)])
    }
    return { ok: true }
  })

  // ---------- EGE scoring form ----------
  const asText = (data) => JSON.parse(serialize(data))

  app.get('/ege', async (req) => {
    const { rows } = await pool.query('SELECT data FROM ege_documents WHERE owner_id = $1', [req.user.id])
    return asText(rows[0] ? norm(rows[0].data) : blank())
  })

  // The browser sends its whole copy; the server merges it by the form's own rules and returns the result
  app.put('/ege', { bodyLimit: 8 * 1024 * 1024 }, async (req) => {
    if (!isObject(req.body) || req.body.app !== 'ege-blank') fail(400, 'Это не данные бланка')
    return tx(pool, async (db) => {
      await db.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [req.user.id])
      const { rows } = await db.query('SELECT data FROM ege_documents WHERE owner_id = $1', [req.user.id])
      const merged = asText(merge(rows[0] ? norm(rows[0].data) : blank(), norm(req.body)))
      await db.query(
        'INSERT INTO ege_documents (owner_id, data) VALUES ($1, $2) ON CONFLICT (owner_id) DO UPDATE SET data = $2, updated_at = now()',
        [req.user.id, JSON.stringify(merged)],
      )
      return merged
    })
  })
}
