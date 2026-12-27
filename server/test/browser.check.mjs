// The site built for a server, in a real browser against a real database:
//   VITE_BACKEND=server npm run build && node server/test/browser.check.mjs
// Needs Playwright with Chromium (as in CI) and PostgreSQL (see helpers.mjs).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { hashPassword } from '../src/auth.js'
import { ROOT } from '../src/config.js'
import { createInvite } from '../src/teacher.js'
import { startServer } from './helpers.mjs'

const { chromium, devices } = createRequire(import.meta.url)('playwright')

const read = (dir, file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
const content = path.join(ROOT, 'public/content')
const courseId = read(content, 'site.json').courses[0]
const course = read(content, `courses/${courseId}/course.json`)
const answers = read(content, `courses/${courseId}/answers.json`).tasks
const found = course.lessons
  .flatMap((lesson) => (lesson.tasks ?? []).map((task) => ({ lesson, task })))
  .find(({ task }) => !task.tasks && (task.type ?? 'number') === 'number' && !task.parts)
const { lesson, task } = found
const answer = String(answers[task.id].answer).replace('.', ',')

// A copy of the courses where this problem accepts a photo, so the upload is exercised too
const contentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-content-'))
fs.cpSync(content, contentDir, { recursive: true })
const copy = read(contentDir, `courses/${courseId}/course.json`)
for (const l of copy.lessons) for (const t of (l.tasks ?? []).flatMap((x) => x.tasks ?? [x])) if (t.id === task.id) t.attach = true
fs.writeFileSync(path.join(contentDir, `courses/${courseId}/course.json`), JSON.stringify(copy))

const distDir = path.join(ROOT, 'dist')
if (!fs.existsSync(path.join(distDir, 'index.html'))) throw new Error('No build: VITE_BACKEND=server npm run build')

const server = await startServer({ distDir, env: { CONTENT_DIR: contentDir } })
const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {})
let current = ''
const failures = []
let checks = 0
const check = (ok, what) => {
  checks += 1
  if (!ok) failures.push(what)
}
const db = async (sql, values) => (await server.pool.query(sql, values)).rows
const eventually = async (test, ms = 5000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) if (await test()) return true
  return false
}

async function open(context, where, hash, { quiet = false } = {}) {
  const page = await context.newPage()
  await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  page.on('pageerror', (e) => failures.push(`${where}: page error — ${e.message}`))
  if (!quiet) page.on('console', (m) => m.type() === 'error' && failures.push(`${where}: console error — ${m.text().slice(0, 200)}`))
  current = where
  await page.goto(server.base + hash)
  // A refused request whose body the page never reads keeps the network from counting as idle
  if (!quiet) await page.waitForLoadState('networkidle')
  return page
}
const lessonHash = `#/course/${courseId}/lesson/${lesson.id}`
const card = (page) => page.locator('.card', { has: page.locator(`#f-${task.id}`) })
const startHomework = async (page) => {
  await page.locator('.hw-cover__go').click()
  await card(page).waitFor()
}
const solvedOnCover = (page) => page.locator('.hw-cover__item.is-correct').first().waitFor({ timeout: 5000 }).then(() => true, () => false)

try {
  // 1. A visitor without an account, on a phone
  const phone = await browser.newContext(devices['iPhone 13'])
  const page = await open(phone, 'guest', lessonHash)
  check((await db('SELECT 1 FROM users')).length === 0, 'opening a page created an account')
  await startHomework(page)
  await card(page).locator('input').first().fill('123456')
  await card(page).locator('button[type=submit]').click()
  check(await card(page).locator('.msg').filter({ hasText: 'Неверно' }).waitFor().then(() => true, () => false), 'no feedback for a wrong answer')
  await card(page).locator('input').first().fill(answer)
  await card(page).locator('button[type=submit]').click()
  check(await card(page).locator('.result--ok').waitFor().then(() => true, () => false), 'correct answer not credited')
  check((await db(`SELECT 1 FROM task_state WHERE status = 'correct' AND xp > 0`)).length === 1, 'solution not in the database')
  const stored = await page.evaluate(() => [localStorage.getItem('edu-progress-v2'), localStorage.getItem('edu-attempts-v1'), document.cookie])
  check(stored[0] === null && stored[1] === null, 'progress was also kept in the browser')
  check(!stored[2].includes('edu_sid'), 'the session cookie is readable by scripts')

  await page.reload()
  await page.waitForLoadState('networkidle')
  check(await solvedOnCover(page), 'solved problem lost after reload')

  // 2. A trainer report reaches the database
  const trainer = await open(phone, 'trainer', '#/trainers/friction/2')
  await trainer.locator('.tr-opt').first().click()
  if (await trainer.locator('.tr-opt:not([disabled])').count() > 0) await trainer.locator('.tr-opt:not([disabled])').first().click()
  check(await eventually(async () => (await db(`SELECT 1 FROM events WHERE course_id = 'trainer-friction'`)).length > 0), 'trainer answer not saved')

  // 3. Registration by an invite keeps what the guest solved
  const { code } = await createInvite(server.pool, { group: '10A' })
  const account = await open(phone, 'registration', `account#invite=${code}`)
  await account.locator('#register [name=name]').fill('Проверка Браузера')
  await account.locator('#register [name=login]').fill('browser_student')
  await account.locator('#register [name=password]').fill('password-123')
  await account.locator('#register button').click()
  await account.waitForURL(server.base)
  check((await db('SELECT login FROM users')).map((u) => u.login).join() === 'browser_student', 'guest did not become the account')

  // a photo of the solution, once there is an account
  await page.goto(server.base + lessonHash)
  await page.reload()
  await page.waitForLoadState('networkidle')
  await page.locator('.hw-cover__go').click()
  await page.locator('.task-row').filter({ has: page.locator('.task-row__mark.is-ok') }).first().click()
  const photo = await page.screenshot({ type: 'jpeg', scale: 'css' })
  await card(page).locator('input[type=file]').setInputFiles({ name: 'solution.jpg', mimeType: 'image/jpeg', buffer: photo })
  check(await eventually(async () => (await db('SELECT 1 FROM attachments')).length === 1), 'photo not saved')
  check(await eventually(() => card(page).locator('img').evaluateAll((imgs) => imgs.some((i) => i.src.includes('api/attachments/') && i.naturalWidth > 0))), 'photo not shown')

  // 4. Another device
  const laptop = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const signIn = await open(laptop, 'sign in', 'account')
  await signIn.locator('#login [name=login]').fill('browser_student')
  await signIn.locator('#login [name=password]').fill('password-123')
  await signIn.locator('#login button').click()
  await signIn.waitForURL(server.base)
  const second = await open(laptop, 'second device', lessonHash)
  check(await solvedOnCover(second), 'progress did not follow the student to another device')

  // a reset in one tab reaches the other
  const tabA = await open(laptop, 'tab A', `#/course/${courseId}`)
  tabA.on('dialog', (d) => d.accept())
  const reset = tabA.getByRole('button', { name: /Сбросить/ })
  check((await reset.count()) > 0, 'no reset button on the course page')
  await reset.first().click()
  check(await eventually(async () => (await db('SELECT 1 FROM task_state')).length === 0), 'reset did not reach the database')
  check(await eventually(async () => (await second.locator('.hw-cover__item.is-correct').count()) === 0), 'the other tab kept showing the reset problem')

  // 5. The student cannot open the editor's answer keys
  const nosy = await open(laptop, 'student in the editor', '#/admin', { quiet: true })
  check(await nosy.getByText('ошибка 403').first().waitFor().then(() => true, () => false), 'a student was not refused the answer keys')
  check((await nosy.locator('.adm-lesson').count()) === 0, 'a student got into the editor with answers')

  // 6. The teacher: editor and EGE form
  await db('INSERT INTO users (login, name, password_hash, role) VALUES ($1, $1, $2, $3)', ['browser_teacher', await hashPassword('password-456'), 'teacher'])
  const desk = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const login = await open(desk, 'teacher sign in', 'account')
  await login.locator('#login [name=login]').fill('browser_teacher')
  await login.locator('#login [name=password]').fill('password-456')
  await login.locator('#login button').click()
  await login.waitForURL(server.base)
  const editor = await open(desk, 'editor', '#/admin')
  check(await editor.locator('.adm-lesson').first().waitFor().then(() => true, () => false), 'the editor did not load for the teacher')
  const ege = await open(desk, 'EGE form', '#/ege/students')
  await ege.getByRole('button', { name: '+ Ученик' }).click()
  await ege.getByPlaceholder('Например, Алина К.').fill('Ученик Проверки')
  await ege.getByRole('button', { name: 'Сохранить' }).click()
  check(await eventually(async () => JSON.stringify(await db('SELECT data FROM ege_documents')).includes('Ученик Проверки')), 'EGE student not saved on the server')
  const desk2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, storageState: { cookies: await desk.cookies(), origins: [] } })
  const ege2 = await open(desk2, 'EGE on a second computer', '#/ege/students')
  const received = async () => (await ege2.evaluate(() => localStorage.getItem('ege-blank-data-v1') ?? '')).includes('Ученик Проверки')
  check(await eventually(received), 'EGE data did not reach a second computer')
  check(await eventually(async () => (await ege2.locator('body').innerText()).includes('Ученик Проверки') || (await ege2.locator('input').evaluateAll((els) => els.some((e) => e.value === 'Ученик Проверки')))), 'the second computer does not show the EGE student')

  // 7. Static pages
  const visitor = await browser.newContext(devices['iPhone 13'])
  for (const hash of ['#/', `#/course/${courseId}`, `${lessonHash}/print`, '#/trainers', 'formuly/']) await open(visitor, `page ${hash}`, hash)
} catch (e) {
  failures.push(`crashed after opening "${current}": ${e.message}`)
} finally {
  await browser.close()
  await server.destroy()
  fs.rmSync(contentDir, { recursive: true, force: true })
}

console.log(`${checks} checks, ${failures.length} failures`)
for (const f of failures) console.log('  ✗ ' + f)
process.exit(failures.length ? 1 : 0)
