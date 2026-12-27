// The local classroom has an isolated catalog and a first-run teacher setup.
// It does not modify the regular server or the repository's published course catalog.
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { ROOT, readConfig } from './config.js'
import { buildApp } from './app.js'
import { importContent } from './content.js'
import { createDb, migrate, tx } from './db.js'
import { createSession, hashPassword } from './auth.js'
import { checkLogin, checkPassword, publicUser } from './routes/account.js'
import { str, fail } from './http.js'
import { automaticBackup } from './classroom-backup.js'
import { bootstrapGroups } from './classroom-groups.js'
import { studentAssignment } from './assigned.js'
import { applySubmit, normalize } from '../../src/api/engine.js'

async function loadDemo(pool, source) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'ddphys-demo-'))
  try {
    await fs.cp(path.join(source, 'courses/demo'), path.join(folder, 'courses/demo'), { recursive: true })
    await fs.writeFile(path.join(folder, 'site.json'), JSON.stringify({ format: 1, title: 'ddphys', courses: ['demo'] }))
    await importContent(pool, folder)
  } finally {
    await fs.rm(folder, { recursive: true, force: true })
  }
}

async function classroomRoutes(app) {
  const { pool, config } = app
  const empty = async db => !(await db.query('SELECT 1 FROM users LIMIT 1')).rowCount
  app.get('/api/classroom/status', async req => ({
    setup: !req.user && await empty(pool), user: publicUser(req.user)
  }))

  app.post('/api/classroom/setup', async (req, reply) => {
    if (req.user || !(await empty(pool))) fail(409, 'Преподаватель уже зарегистрирован')
    const login = checkLogin(str(req.body?.login, { max: 32 }).trim())
    const name = str(req.body?.name, { max: 80 }).trim()
    const hash = await hashPassword(checkPassword(req.body?.password))
    return tx(pool, async db => {
      await db.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE')
      if (!(await empty(db))) fail(409, 'Преподаватель уже зарегистрирован')
      const { rows: [user] } = await db.query(
        "INSERT INTO users (role,login,name,password_hash) VALUES ('teacher',$1,$2,$3) RETURNING *",
        [login, name, hash])
      await createSession(db, reply, req, user.id, config.sessionDays)
      return { user: publicUser(user) }
    })
  })

  // An unscored retry uses the exact same answer rules and never writes task state.
  app.post('/api/classroom/practice', async req => {
    const { assignmentId, course, task, input } = req.body ?? {}
    const { full, tasks } = await studentAssignment(pool, req.user, assignmentId, course, true)
    if (!tasks.has(task)) fail(404, 'Задача не назначена')
    const { rows: [record] } = await pool.query(
      'SELECT status FROM task_state WHERE user_id=$1 AND course_id=$2 AND task_id=$3', [req.user.id, course, task])
    if (!['correct','skipped'].includes(record?.status)) fail(409, 'Сначала завершите задачу')
    if (!Array.isArray(input) || input.length > 50 || input.some(v => !(Number.isFinite(v) || (typeof v === 'string' && v.length <= 200))))
      fail(400, 'Проверьте формат ответа')
    const { kind, message, note } = applySubmit(full, tasks.get(task), normalize(), input, Date.now())
    return { kind, message, note }
  })

  app.get('/api/classroom/rank', async req => {
    if (req.user?.role !== 'student' || !req.user.login) fail(403, 'Войдите как ученик')
    const { rows: [row] } = await pool.query(`
      SELECT place, size FROM (
        SELECT u.id, rank() OVER (ORDER BY coalesce(sum(t.xp),0) DESC)::int AS place, count(*) OVER ()::int AS size
        FROM users u LEFT JOIN task_state t ON u.id=t.user_id
        WHERE u.role='student' AND u.login IS NOT NULL AND u.group_name=$1
          AND coalesce(u.settings->>'hideXp','false') <> 'true' GROUP BY u.id
      ) scores WHERE id=$2`, [req.user.group_name, req.user.id])
    return row ?? { place: null }
  })
}

export async function startClassroom({ databaseUrl, port = 4317, afterRestore = false, backup = null, rescue = false } = {}) {
  if (!databaseUrl) throw new Error('Use a dedicated local classroom database')
  const url = new URL(databaseUrl)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1' ||
      url.search || !/^\/[a-zA-Z0-9_]+$/.test(url.pathname) || ['/postgres','/template0','/template1'].includes(url.pathname))
    throw new Error('Only a dedicated PostgreSQL database on 127.0.0.1 is allowed')
  const config = readConfig({
    DATABASE_URL: databaseUrl, GUESTS: 'false', HOST: '127.0.0.1', PORT: String(port),
    DIST_DIR: 'server/classroom/dist', CONTENT_DIR: 'public/content'
  })
  config.trustProxy = false
  config.localClassroom = true
  await fs.access(path.join(ROOT, 'server/classroom/dist/index.html'))
  const pool = createDb(databaseUrl)
  let app
  try {
    // Refuse an existing non-classroom database before running migrations or importing the demo.
    await tx(pool, async db => {
      await db.query('SELECT pg_advisory_xact_lock(727281)')
      const { rows: [r] } = await db.query(`SELECT to_regclass('ddphys_local_classroom') IS NOT NULL AS known,
        EXISTS (SELECT FROM pg_tables WHERE schemaname = current_schema()) AS populated`)
      if (r.populated && !r.known) throw new Error('Use a new empty database for this classroom')
      if (afterRestore && !r.known) throw new Error('Recovery requires an existing classroom')
      if (!r.known) await db.query('CREATE TABLE ddphys_local_classroom (created_at timestamptz DEFAULT now())')
    })
    await migrate(pool, () => {})
    if (afterRestore) {
      // Restoring old session cookies or unused invitations would undo later revocations.
      await tx(pool, async db => {
        const owners = await db.query("SELECT 1 FROM users WHERE role IN ('teacher','admin') LIMIT 1")
        const anyone = await db.query('SELECT 1 FROM users LIMIT 1')
        if (anyone.rowCount && !owners.rowCount) throw new Error('No teacher in the restored class')
        await db.query('DELETE FROM sessions')
        await db.query('UPDATE invites SET disabled = true WHERE NOT disabled AND uses < max_uses')
      })
    }
    await bootstrapGroups(pool)
    await loadDemo(pool, config.contentDir)
    const keeper=backup ? automaticBackup(pool,backup) : null
    if(keeper)config.afterWrite=keeper.changed
    app = await buildApp({ config, pool })
    app.get('/api/classroom/backup', async req=>{
      if (!req.user || !['teacher','admin'].includes(req.user.role)) fail(403,'Только для преподавателя')
      return keeper?.data() ?? {state:rescue?'recovered':'off'}
    })
    await app.register(classroomRoutes)
    const address = await app.listen({ host: config.host, port: config.port })
    keeper?.start()
    return { app, pool, base: address + '/', async close() {
      try { await app.close(); await keeper?.stop() } finally { await pool.end() }
    } }
  } catch (err) {
    await app?.close()
    await pool.end()
    throw err
  }
}
