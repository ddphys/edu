// The server: API under /api, courses under /content, the built site everywhere else.
import cookie from '@fastify/cookie'
import Fastify from 'fastify'
import { COOKIE, createSession, rateLimit, sha256 } from './auth.js'
import { createContentStore } from './content.js'
import { fail } from './http.js'
import accountRoutes from './routes/account.js'
import homeworkRoutes from './routes/homework.js'
import studentRoutes from './routes/student.js'
import teacherRoutes from './routes/teacher.js'
import staticRoutes from './static.js'

export async function buildApp({ pool, config, logger = false }) {
  const app = Fastify({ logger, bodyLimit: 256 * 1024, trustProxy: config.trustProxy })
  app.decorate('pool', pool)
  app.decorate('config', config)
  app.decorate('content', createContentStore(pool))
  await app.register(cookie)

  // Who is asking
  app.decorateRequest('user', null)
  app.addHook('onRequest', async (req) => {
    const token = req.cookies[COOKIE]
    if (!token) return
    const { rows } = await pool.query(
      'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()',
      [sha256(token)],
    )
    const user = rows[0]
    if (!user) return
    req.user = user
    if (Date.now() - user.last_seen_at.getTime() > 10 * 60e3) await pool.query('UPDATE users SET last_seen_at = now() WHERE id = $1', [user.id])
  })

  // A guest account appears on the first action, not on a page view
  const newGuests = rateLimit(300, 60 * 60e3) // a whole class may share one address
  app.decorate('ensureUser', async (req, reply) => {
    if (req.user) return req.user
    if (!config.guests) fail(401, 'Чтобы отвечать, войдите по приглашению преподавателя')
    if (!newGuests(req.ip)) fail(429, 'Слишком много новых посетителей с вашего адреса. Подождите немного.')
    const user = (await pool.query('INSERT INTO users DEFAULT VALUES RETURNING *')).rows[0]
    await createSession(pool, reply, req, user.id, config.sessionDays)
    return (req.user = user)
  })

  // Changes are accepted only from the site's own pages: another site cannot set this header.
  // The limit is far above what a class does and stops a script from filling the database.
  const changes = rateLimit(1200, 60e3)
  app.addHook('preValidation', async (req) => {
    if (!req.url.startsWith('/api/') || ['GET', 'HEAD'].includes(req.method)) return
    if (req.headers['x-edu'] !== '1') fail(403, 'Запрос не со страницы сайта')
    if (!changes(req.ip)) fail(429, 'Слишком много запросов. Подождите минуту.')
  })

  app.addHook('onSend', async (req, reply) => {
    reply.header('x-content-type-options', 'nosniff').header('referrer-policy', 'strict-origin-when-cross-origin').header('x-frame-options', 'SAMEORIGIN')
    if (req.url.startsWith('/api/') && !reply.getHeader('cache-control')) reply.header('cache-control', 'no-store')
  })

  app.setErrorHandler((error, req, reply) => {
    // Two requests created the same unique thing at once
    if (error.code === '23505') return reply.code(409).send({ error: 'Уже занято. Попробуйте ещё раз.' })
    const code = error.statusCode >= 400 && error.statusCode < 600 ? error.statusCode : 500
    if (code >= 500) {
      req.log.error(error)
      console.error(error)
    }
    const message = code === 413 ? 'Слишком большой запрос' : code >= 500 ? 'Ошибка сервера' : error.message
    reply.code(code).header('cache-control', 'no-store').send({ error: message })
  })

  app.get('/api/health', async () => {
    await pool.query('SELECT 1')
    return { ok: true }
  })

  if(config.localClassroom && config.afterWrite) {
    app.addHook('onResponse', async (req,reply)=>{
      if(req.url.startsWith('/api/') && !['GET','HEAD','OPTIONS'].includes(req.method) && reply.statusCode<400)
        config.afterWrite()
    })
  }
  await app.register(accountRoutes, { prefix: '/api' })
  await app.register(studentRoutes, { prefix: '/api' })
  await app.register(teacherRoutes, { prefix: '/api' })
  await app.register(homeworkRoutes, { prefix: '/api' })
  app.all('/api/*', async () => fail(404, 'Не найдено'))
  await app.register(staticRoutes)
  return app
}

// Expired sessions, old repeat records and guests who left nothing behind
export async function cleanup(pool) {
  await pool.query('DELETE FROM sessions WHERE expires_at < now()')
  await pool.query(`DELETE FROM requests WHERE created_at < now() - interval '2 days'`)
  await pool.query(
    `DELETE FROM users u WHERE u.login IS NULL AND u.created_at < now() - interval '2 days'
       AND NOT EXISTS (SELECT 1 FROM events e WHERE e.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM task_state t WHERE t.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM quiz_state q WHERE q.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM attachments a WHERE a.user_id = u.id)`,
  )
}
