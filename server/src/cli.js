// Server administration from the command line.
import { parseArgs } from 'node:util'
import { hashPassword, randomToken } from './auth.js'
import { readConfig } from './config.js'
import { importContent } from './content.js'
import { createDb, migrate } from './db.js'
import { checkLogin, checkPassword } from './routes/account.js'
import { createInvite, listStudents, problemReport, resetPassword } from './teacher.js'

const HELP = `Commands (npm run cli -- <command>):
  user:create --login NAME [--role admin|teacher|student] [--name "Имя"]
                              password from EDU_PASSWORD, otherwise generated and printed
  user:password --login NAME  set a new generated password
  user:delete --login NAME    delete the account with all its data
  invite [--group "10А"] [--uses 25] [--days 14] [--role teacher]
  students [--guests]         list students with solved problems and XP
  problems --course ID        wrong answers per problem
  content:import [--dir PATH] load courses into the database
  migrate                     create or update tables`

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(['login', 'role', 'name', 'group', 'uses', 'days', 'course', 'dir'].map((n) => [n, { type: 'string' }]).concat([['guests', { type: 'boolean' }]])),
})
const command = positionals[0]
const config = readConfig()
const pool = createDb(config.databaseUrl)

const need = (name) => {
  if (!values[name]) throw new Error(`--${name} is required`)
  return values[name]
}
const userId = async (login) => {
  const user = (await pool.query('SELECT id FROM users WHERE lower(login) = lower($1)', [login])).rows[0]
  if (!user) throw new Error(`no user "${login}"`)
  return user.id
}

const commands = {
  async migrate() {
    await migrate(pool)
  },
  async 'user:create'() {
    const login = checkLogin(need('login'))
    const role = values.role ?? 'admin'
    const password = process.env.EDU_PASSWORD ? checkPassword(process.env.EDU_PASSWORD) : randomToken(12)
    await pool.query('INSERT INTO users (login, name, password_hash, role) VALUES ($1, $2, $3, $4)', [login, values.name ?? login, await hashPassword(password), role])
    console.log(`created ${role} "${login}"`)
    if (!process.env.EDU_PASSWORD) console.log(`password (shown once): ${password}`)
  },
  async 'user:password'() {
    const { password } = await resetPassword(pool, await userId(need('login')))
    console.log(`new password (shown once): ${password}`)
  },
  async 'user:delete'() {
    await pool.query('DELETE FROM users WHERE id = $1', [await userId(need('login'))])
    console.log('deleted')
  },
  async invite() {
    const invite = await createInvite(pool, { role: values.role ?? 'student', group: values.group ?? '', uses: Number(values.uses ?? 1), days: Number(values.days ?? 14) })
    console.log(`send this link: <site address>/${invite.path}\nvalid until ${invite.expiresAt.toISOString().slice(0, 10)}`)
  },
  async students() {
    console.table(await listStudents(pool, { guests: values.guests }), ['id', 'login', 'name', 'group', 'solved', 'skipped', 'xp', 'hideXp'])
  },
  async problems() {
    const rows = await problemReport(pool, need('course'), { guests: values.guests })
    console.table(rows.map((r) => ({ ...r, frequentWrong: r.frequentWrong.map((w) => `${(w.input ?? []).join('; ')} ×${w.times}`).join(', ') })))
  },
  async 'content:import'() {
    const { courses, changed } = await importContent(pool, values.dir ?? config.contentDir)
    console.log(`courses: ${courses.join(', ')}; updated: ${changed.join(', ') || 'none'}`)
  },
}

try {
  if (!Object.hasOwn(commands, command ?? '')) console.log(HELP)
  else await commands[command]()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
