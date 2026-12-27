// Teacher and administrator only. Screens come with the new design; the data is here.
import { blank, merge, norm, serialize } from '../../../src/ege/data.js'
import { isStaff } from '../auth.js'
import { tx } from '../db.js'
import { fail, int, isObject, str } from '../http.js'
import { createInvite, listStudents, problemReport, resetPassword } from '../teacher.js'
import { readJournal, readProgress } from './student.js'

export default async function teacherRoutes(app) {
  const { pool } = app

  app.addHook('preHandler', async (req) => {
    if (!req.user?.login) fail(401, 'Нужно войти')
    if (!isStaff(req.user)) fail(403, 'Только для преподавателя')
  })

  const id = (req) => int(Number(req.params.id), { min: 1, max: Number.MAX_SAFE_INTEGER, name: 'id' })
  // A teacher manages students; only the administrator manages teachers
  async function manageable(req) {
    const user = (await pool.query('SELECT id, role FROM users WHERE id = $1', [id(req)])).rows[0]
    if (!user) fail(404, 'Не найдено')
    if (user.role !== 'student' && req.user.role !== 'admin') fail(403, 'Только для администратора')
    return user
  }

  app.get('/teacher/students', async (req) => ({ students: await listStudents(pool, { guests: req.query.guests === '1' }) }))

  app.get('/teacher/students/:id', async (req) => {
    const user = await manageable(req)
    return { progress: await readProgress(pool, user.id), attempts: await readJournal(pool, user.id) }
  })

  app.delete('/teacher/students/:id', async (req) => {
    const user = await manageable(req)
    if (user.id === req.user.id) fail(400, 'Нельзя удалить себя')
    try {
      await pool.query('DELETE FROM users WHERE id = $1', [user.id])
    } catch (error) {
      if (error.code === '23503' && isStaff(user)) fail(409, 'This account still owns homework assignments or reviews')
      throw error
    }
    return { ok: true }
  })

  app.post('/teacher/students/:id/password', async (req) => {
    const user = await manageable(req)
    return (await resetPassword(pool, user.id)) ?? fail(400, 'У гостя нет пароля')
  })

  app.get('/teacher/problems', async (req) => ({
    problems: await problemReport(pool, str(req.query.course, { name: 'course' }), { guests: req.query.guests === '1' }),
  }))

  app.post('/teacher/invites', async (req) => {
    const body = isObject(req.body) ? req.body : {}
    const role = body.role === 'teacher' ? 'teacher' : 'student'
    if (role === 'teacher' && req.user.role !== 'admin') fail(403, 'Преподавателей приглашает администратор')
    return createInvite(pool, {
      role,
      group: body.group === undefined ? '' : str(body.group, { max: 80, required: false, name: 'группа' }),
      uses: body.uses === undefined ? 1 : int(body.uses, { min: 1, max: role === 'teacher' ? 1 : 200, name: 'uses' }),
      days: body.days === undefined ? 14 : int(body.days, { min: 1, max: 365, name: 'days' }),
    })
  })

  app.get('/teacher/invites', async () => ({
    invites: (await pool.query('SELECT id, role, group_name AS "group", uses, max_uses AS "maxUses", expires_at AS "expiresAt", disabled FROM invites ORDER BY id DESC')).rows,
  }))

  app.delete('/teacher/invites/:id', async (req) => {
    await pool.query('UPDATE invites SET disabled = true WHERE id = $1', [id(req)])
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
