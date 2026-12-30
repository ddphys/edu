// Run against the packaged classroom with local PostgreSQL and Playwright.
// TEST_DATABASE_URL configures the admin connection; CHROME_BIN overrides Chromium.
import { fixturePort } from './helpers.mjs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import pg from 'pg'
import { checkPayment } from './rooms.check.mjs'
import { checkActivities } from './classroom-extra.mjs'
import { startClassroom } from '../src/classroom.js'

const { chromium, firefox } = createRequire(import.meta.url)('playwright')
const adminUrl = new URL(process.env.TEST_DATABASE_URL || 'postgres://edu:edu@127.0.0.1:5432/edu')
assert.ok(['postgres:', 'postgresql:'].includes(adminUrl.protocol) &&
  adminUrl.hostname === '127.0.0.1' && !adminUrl.search, 'Use a PostgreSQL URL on 127.0.0.1 with no query parameters')
const evidence = process.env.CLASSROOM_EVIDENCE
if (evidence) await mkdir(evidence, { recursive: true })

const group = '10А'
const title = 'Бросок с башни: домашняя работа'
const notes = 'Запишите ход решения и проверьте единицы измерения.'
const feedback = ['Поясните переход к следующей строке.', 'Исправление принято.']
const xp = 11

async function admin(sql) {
  const client = new pg.Client({ connectionString: adminUrl.href })
  try {
    await client.connect()
    await client.query(sql)
  } finally {
    await client.end()
  }
}

async function monitoredPage(context, origin, errors, role) {
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === origin() || ['data:', 'blob:'].includes(url.protocol)) return route.continue()
    errors.push(role + ' unexpected request: ' + url.origin + url.pathname)
    await route.abort()
  })
  page.on('pageerror', error => errors.push(role + ' page error: ' + error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(role + ' console error: ' + message.text())
  })
  page.on('response', response => {
    if (response.status() >= 400) errors.push(role + ' HTTP ' + response.status() + ' ' + new URL(response.url()).pathname)
  })
  page.on('requestfailed', request => {
    const error = request.failure()?.errorText
    if (error !== 'net::ERR_ABORTED') errors.push(role + ' request failed: ' + new URL(request.url()).pathname + ' ' + error)
  })
  return page
}

async function visibleText(locator, value) {
  await locator.filter({ hasText: value }).first().waitFor()
}

async function enter(page, account, ready, register = false) {
  const form = page.locator('#access')
  await form.locator('[name=login]').fill(account.login)
  if (register) await form.locator('[name=name]').fill(account.name)
  await form.locator('[name=password]').fill(account.password)
  await form.locator('button[type=submit]').click()
  await page.locator(ready).first().waitFor()
}

async function layout(page, width, theme, stage) {
  const view = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    theme: document.documentElement.dataset.theme,
    language: document.documentElement.lang,
  }))
  assert.equal(view.language, 'ru', stage)
  assert.equal(view.theme, theme, stage)
  assert.equal(view.width, width, stage + ' viewport')
  assert.ok(view.scrollWidth <= width + 1, stage + ' horizontal overflow: ' + view.scrollWidth)
}

async function postResult(page, endpoint, action) {
  const [response] = await Promise.all([
    page.waitForResponse(res => new URL(res.url()).pathname === endpoint && res.request().method() === 'POST'),
    action(),
  ])
  assert.ok(response.ok(), endpoint + ' returned HTTP ' + response.status())
  // Sign-out navigates to a fresh sign-in page before Chrome exposes the response body.
  if (endpoint !== '/api/logout') return response.json()
}

async function upload(student, attempt) {
  const png = await student.evaluate(attempt => {
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 320
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = attempt === 1 ? '#fffce8' : '#edf6ff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#1a2640'
    ctx.font = '28px sans-serif'
    ctx.fillText('t = 2,3 с', 30, 65)
    return canvas.toDataURL('image/png').split(',')[1]
  }, attempt)
  await student.locator('#photo input[type=file]').setInputFiles({
    name: 'solution-' + attempt + '.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  })
  const sent = await postResult(student, '/api/attachments', () => student.locator('[data-send-photo]').click())
  assert.ok(sent.id, 'Submission ID is missing')
  return sent.id
}

async function review(teacher, submissionId, attempt, inspect) {
  await teacher.reload()
  await teacher.locator('[data-go=queue]:not([data-id])').first().click()
  const work = teacher.locator('.review-work[data-review-id="' + submissionId + '"]')
  await work.waitFor()
  await teacher.waitForFunction(() => document.querySelector('[data-review-place] img')?.naturalWidth > 0)
  await work.locator('[data-review-place]').click()
  await work.locator('.review-pin').waitFor()
  await work.locator('.review-scores label:has([value="2"])').click()
  assert.ok(await work.locator('input[value="2"]').isChecked(), 'Review score was not selected')
  const quick = work.locator('[data-review-quick]').first()
  const preset = (await quick.innerText()).trim()
  await quick.click()
  const comment = work.locator('#review-comment')
  assert.equal(await comment.inputValue(), preset, 'Quick comment was not applied')
  const fullComment = preset + ' ' + feedback[attempt - 1]
  await comment.fill(fullComment)
  await inspect(teacher, 'teacher-review-' + attempt)
  await postResult(teacher, '/api/teacher/reviews', () => work.locator('[data-review-save]').click())
  await visibleText(work.locator('.review-result'), '2 из 3')
  await visibleText(work.locator('.review-comment'), fullComment)
  return fullComment
}

async function openFeedback(student, comment) {
  await student.reload()
  await student.locator('[data-feedback]').first().click()
  await visibleText(student.locator('.student-review'), comment)
  await student.locator('.student-pin').first().waitFor()
}

async function persisted(pool, comments) {
  const { rows: progress } = await pool.query(
    "SELECT t.status, t.xp FROM task_state t JOIN users u ON u.id=t.user_id WHERE u.login='classroom_student' AND t.course_id='demo' AND t.task_id='tower'",
  )
  assert.deepEqual(progress, [{ status: 'correct', xp }], 'Tower XP must survive both photo reviews')
  const { rows: reviews } = await pool.query(
    'SELECT score, max_score, comment, jsonb_array_length(marks) AS pins FROM homework_reviews ORDER BY submission_id',
  )
  assert.deepEqual(reviews, comments.map(comment => ({ score: 2, max_score: 3, comment, pins: 1 })))
}

async function runMode(browser, viewport, theme) {
  const mode = viewport.width + 'x' + viewport.height + '-' + theme
  const database = 'classroom_check_' + process.pid + '_' + randomBytes(8).toString('hex')
  const databaseUrl = new URL(adminUrl)
  databaseUrl.pathname = '/' + database
  const teacherAccount = { login: 'classroom_teacher', name: 'Учитель физики', password: randomBytes(24).toString('base64url') }
  const studentAccount = { login: 'classroom_student', name: 'Ученик', password: randomBytes(24).toString('base64url') }
  const errors = []
  const contexts = []
  let server
  let stage = 'startup'

  const inspect = async (page, name) => {
    await layout(page, viewport.width, theme, name)
    if (evidence) await page.screenshot({ path: path.join(evidence, mode + '-' + name + '.png'), fullPage: true })
  }

  const open = async (page, url) => {
    await page.goto(url)
    // A hash invite reloads the sign-in page. Wait for the registration form
    // before reading theme or geometry from the replacement document.
    const gate = new URL(url).hash.startsWith('#invite/') ? '#access [name=name]' : '#access'
    await page.locator(gate).waitFor()
    if (theme === 'dark' && await page.locator('html').getAttribute('data-theme') !== 'dark')
      await page.locator('[data-theme-toggle]').first().click()
    await layout(page, viewport.width, theme, 'access')
  }

  await admin('CREATE DATABASE ' + database)
  try {
    server = await startClassroom({ databaseUrl: databaseUrl.href, port: fixturePort() })
    const options = { viewport, locale: 'ru-RU', timezoneId: 'UTC', colorScheme: 'light',
      isMobile: process.env.CLASSROOM_BROWSER !== 'firefox' && viewport.width === 390, hasTouch: viewport.width === 390, serviceWorkers: 'block' }
    const desk = await browser.newContext(options)
    contexts.push(desk)
    const learner = await browser.newContext(options)
    contexts.push(learner)
    const origin = () => new URL(server.base).origin
    const teacher = await monitoredPage(desk, origin, errors, 'teacher')
    const student = await monitoredPage(learner, origin, errors, 'student')

    stage = 'teacher setup and invitation'
    await open(teacher, server.base)
    await enter(teacher, teacherAccount, '#teacher-invite', true)
    stage = 'payment example without a billing API'
    const family = await monitoredPage(learner, origin, errors, 'family')
    await open(student, server.base)
    await checkPayment(teacher, family, inspect)
    stage = 'invitation'
    const invite = teacher.locator('#teacher-invite')
    await invite.locator('[name=group]').fill(group)
    await invite.locator('[name=uses]').fill('1')
    await invite.locator('button[type=submit]').click()
    const inviteUrl = await teacher.locator('#groups-url').inputValue()
    assert.equal(new URL(inviteUrl).origin, origin(), 'Invitation must target this classroom')

    stage = 'student registration and assignment publication'
    await open(student, inviteUrl)
    await enter(student, studentAccount, '[data-logout]', true)
    await teacher.locator('[data-go=editor]').first().click()
    const editor = teacher.locator('#editor-create')
    await editor.locator('[name=group]').selectOption(group)
    await editor.locator('[name=title]').fill(title)
    await editor.locator('[name=notes]').fill(notes)
    const due = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
    await editor.locator('[name=due]').fill(due)
    await editor.locator('[data-editor-preset=tower]').click()
    assert.deepEqual(await editor.locator('[name=problem]:checked').evaluateAll(inputs => inputs.map(input => input.value)), ['tower'])
    await inspect(teacher, 'teacher-editor')
    const assignment = await postResult(teacher, '/api/teacher/assignments',
      () => editor.locator('button[type=submit]').click())
    await teacher.locator('#groups-assignment option:checked').filter({ hasText: title }).waitFor({ state: 'attached' })
    assert.equal(await teacher.locator('#groups-assignment').inputValue(), String(assignment.id))
    await inspect(teacher, 'teacher-groups')

    stage = 'post-class recording and notes'
    const laterNotes = 'Уточнение к уроку. Сравните два корня.'
    const recording = 'https://youtu.be/qa_12345678'
    await teacher.locator('[data-materials-toggle]').click()
    const patch = teacher.locator('#teacher-materials')
    await patch.locator('[name=recording]').fill(recording)
    await patch.locator('[name=notes]').fill(laterNotes)
    const [saved] = await Promise.all([
      teacher.waitForResponse(res => res.url().endsWith('/materials') && res.request().method() === 'PUT'),
      patch.locator('button[type=submit]').click(),
    ])
    assert.equal(saved.status(), 200)
    await student.reload()
    await student.locator('[data-go=classes]').first().click()
    await visibleText(student.locator('.materials'), laterNotes)
    assert.equal(await student.locator('.materials a').getAttribute('href'), recording)
    await inspect(student, 'student-recording')
    stage = 'student answer, hint, and XP'
    await student.reload()
    await visibleText(student.locator('h1, strong'), title)
    await inspect(student, 'student-home')
    await student.locator('[data-start]').first().click()
    const answer = student.locator('#answer')
    const number = answer.locator('[name=number]')
    const submit = () => postResult(student, '/api/task/submit', () => answer.locator('button[type=submit]').click())
    await number.fill('3')
    assert.equal((await submit()).kind, 'wrong')
    await visibleText(student.locator('main'), /неверно|неправильно/i)
    await student.locator('.globalnav [data-go=home]').click()
    await student.locator('[data-scenario=air]').click()
    await student.locator('.air-send').click()
    // A response can be lost after the transaction is committed. Simulate an
    // incomplete JSON body, then repeat the same click with a fresh UUID.
    const dropped = viewport.width === 1440 && theme === 'light'
    const openHint = () => student.locator('[data-hint]').first().click()
    if (dropped) {
      let saved
      await student.route('**/api/task/hint', async route => {
        const original = await route.fetch()
        saved = await original.json()
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{' })
      }, { times: 1 })
      await openHint()
      await visibleText(student.locator('#toast'), 'Ответ сервера не получен')
      assert.equal(saved.kind, 'hint')
      assert.equal(saved.state.hintsUsed, 1)
    }
    const hint = await postResult(student, '/api/task/hint', openHint)
    assert.equal(hint.kind, dropped ? 'noop' : 'hint')
    assert.equal(Boolean(hint.outdated), dropped)
    assert.equal(hint.state.hintsUsed, 1)
    assert.equal(hint.revealed.hints.length, 1)
    await student.locator('.hintitem').waitFor()
    await number.fill('2.3')
    await student.locator('[data-room-switch]').selectOption('case')
    await student.locator('.cs-open').click()
    assert.equal(await number.inputValue(), '2.3')
    assert.equal(await student.locator('.hintitem').count(), 1)
    const solved = await submit()
    assert.equal(solved.kind, 'correct')
    assert.equal(solved.state.xp, xp)
    await visibleText(student.locator('main'), /11\s*XP/i)
    await inspect(student, 'student-solved')

    stage = 'two marked reviews'
    const firstId = await upload(student, 1)
    const firstComment = await review(teacher, firstId, 1, inspect)
    await openFeedback(student, firstComment)
    await inspect(student, 'student-feedback-1')
    await persisted(server.pool, [firstComment])

    const correctionId = await upload(student, 2)
    assert.notEqual(correctionId, firstId, 'Correction must have its own submission')
    const correctionComment = await review(teacher, correctionId, 2, inspect)
    await openFeedback(student, correctionComment)
    await inspect(student, 'student-feedback-2')
    await persisted(server.pool, [firstComment, correctionComment])

    stage = 'sign out, restart, and sign back in'
    for (const page of [teacher, student]) {
      await postResult(page, '/api/logout', () => page.locator('[data-logout]').first().click())
      await page.locator('#access [name=password]').waitFor()
      await page.waitForLoadState('networkidle')
      await page.goto('about:blank')
    }
    await server.close()
    server = await startClassroom({ databaseUrl: databaseUrl.href, port: fixturePort() })
    await open(teacher, server.base)
    await enter(teacher, teacherAccount, '#groups-assignment')
    assert.equal(await teacher.locator('#groups-assignment').inputValue(), String(assignment.id))
    await open(student, server.base)
    await enter(student, studentAccount, '[data-feedback]')
    await student.locator('[data-feedback]').first().click()
    await visibleText(student.locator('.student-review'), correctionComment)
    await student.locator('.student-pin').first().waitFor()
    await inspect(student, 'student-after-restart')
    await persisted(server.pool, [firstComment, correctionComment])
    stage = 'full lesson and independent practice'
    await checkActivities({student, teacher, inspect, server, group})
    await Promise.all([teacher,student].map(page => page.waitForLoadState('networkidle')))
    assert.deepEqual(errors, [], 'Unexpected browser or network errors')
  } catch (error) {
    if (evidence) for(const [i,c] of contexts.entries()) await c.pages()[0]?.screenshot({path:path.join(evidence,mode+'-fail-'+i+'.png'), fullPage:true}).catch(()=>{})
    console.error(mode, stage, error.message.slice(0,430))
    throw new Error(mode + ' failed during ' + stage + ': ' + error.message +
      (errors.length ? '\n' + errors.join('\n') : ''), { cause: error })
  } finally {
    try {
      await Promise.all(contexts.flatMap(context => context.pages().map(page => page.waitForLoadState('networkidle',{timeout:3000}).catch(()=>{}))))
      await Promise.all(contexts.map(context => context.close()))
    } finally {
      try {
        await server?.close()
      } finally {
        await admin('DROP DATABASE ' + database)
      }
    }
  }
  console.log('Passed classroom flow: ' + mode)
}

const browser = process.env.CLASSROOM_BROWSER === 'firefox' ? await firefox.launch() :
  await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {})
const failures = []
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const theme of ['light', 'dark']) {
      try {
        await runMode(browser, viewport, theme)
      } catch (error) {
        failures.push(error)
      }
    }
  }
} finally {
  await browser.close()
}
if (failures.length) throw new AggregateError(failures, 'Classroom browser checks failed')
