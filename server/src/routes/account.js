// Accounts: sign in, registration by invite, guest progress moving into an account.
import { createSession, COOKIE, hashPassword, rateLimit, sha256, verifyPassword } from '../auth.js'
import { tx } from '../db.js'
import { fail, str } from '../http.js'

const LOGIN = /^[a-zA-Z0-9а-яА-ЯёЁ._-]{3,32}$/

export function checkLogin(login) {
  if (!LOGIN.test(login)) fail(400, 'Логин: 3–32 знака, буквы, цифры, точка, дефис или подчёркивание')
  return login
}

export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) fail(400, 'Пароль — не короче 8 символов')
  return password
}

export const publicUser = (u) => (u ? { id: u.id, login: u.login, name: u.name, role: u.role, group: u.group_name, guest: !u.login } : null)

// Another tab may have claimed this guest since the session was read. Hold the
// row through registration or transfer, before touching any of its history.
async function claimGuest(db, req) {
  if (!req.user || req.user.login || req.body?.keep === false) return null
  const { rows: [guest] } = await db.query('SELECT id FROM users WHERE id = $1 AND login IS NULL FOR UPDATE', [req.user.id])
  if (!guest) fail(409, 'Гостевая сессия изменилась. Обновите страницу.')
  return guest.id
}

// Everything a guest solved goes to the account, where the account has nothing of its own
async function mergeGuest(db, guestId, userId) {
  const move = (table, columns) =>
    db.query(`INSERT INTO ${table} (user_id, ${columns}) SELECT $2, ${columns} FROM ${table} WHERE user_id = $1 ON CONFLICT DO NOTHING`, [guestId, userId])
  await move('task_state', 'course_id, task_id, state')
  await move('quiz_state', 'course_id, lesson_id, question, saved')
  await db.query('UPDATE events SET user_id = $2, client_id = NULL WHERE user_id = $1', [guestId, userId])
  await db.query('UPDATE attachments SET user_id = $2 WHERE user_id = $1', [guestId, userId])
  await db.query('DELETE FROM users WHERE id = $1 AND login IS NULL', [guestId])
}

export default async function accountRoutes(app) {
  const { pool, config } = app
  const byAddress = rateLimit(200, 15 * 60e3) // a whole class signs in from one address
  const byLogin = rateLimit(10, 15 * 60e3)
  const slowDown = () => fail(429, 'Слишком много попыток. Подождите 15 минут.')
  // Compared against when there is no such login, so the reply takes the same time
  const dummy = await hashPassword('no such user')

  app.get('/me', async (req) => ({ user: publicUser(req.user), guests: config.guests }))

  app.post('/login', async (req, reply) => {
    const login = str(req.body?.login, { max: 32, name: 'логин' }).trim()
    if (!byAddress(req.ip) || !byLogin(`${req.ip}|${login.toLowerCase()}`)) slowDown()
    const user = (await pool.query('SELECT * FROM users WHERE lower(login) = lower($1)', [login])).rows[0]
    const ok = await verifyPassword(String(req.body?.password ?? '').slice(0, 200), user?.password_hash ?? dummy)
    if (!user || !ok) fail(401, 'Неверный логин или пароль')
    await tx(pool, async (db) => {
      const guest = await claimGuest(db, req)
      if (guest) await mergeGuest(db, guest, user.id)
      if (req.cookies[COOKIE]) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(req.cookies[COOKIE])])
      await createSession(db, reply, req, user.id, config.sessionDays)
    })
    return { user: publicUser(user) }
  })

  app.post('/register', async (req, reply) => {
    if (!byAddress(req.ip)) slowDown()
    const code = str(req.body?.invite, { max: 100, name: 'приглашение' }).trim()
    const login = checkLogin(str(req.body?.login, { max: 32, name: 'логин' }).trim())
    const name = str(req.body?.name, { max: 80, name: 'имя' }).trim()
    const hash = await hashPassword(checkPassword(req.body?.password))

    const user = await tx(pool, async (db) => {
      // The update is the check: two people cannot take the last place of one invite
      const invite = (await db.query(
        `UPDATE invites SET uses = uses + 1 WHERE code_hash = $1 AND NOT disabled AND uses < max_uses AND expires_at > now() RETURNING role, group_name`,
        [sha256(code)],
      )).rows[0]
      if (!invite) fail(400, 'Приглашение недействительно или уже использовано')
      if ((await db.query('SELECT 1 FROM users WHERE lower(login) = lower($1)', [login])).rowCount) fail(409, 'Этот логин уже занят')
      // A guest becomes the account and keeps everything solved
      const guest = invite.role === 'student' ? await claimGuest(db, req) : null
      const values = [login, name, hash, invite.role, invite.group_name]
      const row = guest
        ? (await db.query('UPDATE users SET login = $1, name = $2, password_hash = $3, role = $4, group_name = $5 WHERE id = $6 RETURNING *', [...values, guest])).rows[0]
        : (await db.query('INSERT INTO users (login, name, password_hash, role, group_name) VALUES ($1, $2, $3, $4, $5) RETURNING *', values)).rows[0]
      if (req.cookies[COOKIE]) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(req.cookies[COOKIE])])
      await createSession(db, reply, req, row.id, config.sessionDays)
      return row
    })
    return { user: publicUser(user) }
  })

  app.post('/logout', async (req, reply) => {
    if (req.cookies[COOKIE]) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(req.cookies[COOKIE])])
    reply.clearCookie(COOKIE, { path: '/' })
    return { ok: true }
  })

  app.post('/password', async (req) => {
    const user = req.user?.login ? req.user : fail(401, 'Нужно войти')
    if (!byLogin(`${req.ip}|password|${user.id}`)) slowDown()
    if (!(await verifyPassword(String(req.body?.old ?? '').slice(0, 200), user.password_hash))) fail(400, 'Неверный текущий пароль')
    await pool.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, await hashPassword(checkPassword(req.body?.new))])
    // Sign out everywhere else
    await pool.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [user.id, sha256(req.cookies[COOKIE])])
    return { ok: true }
  })
}
