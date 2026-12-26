// Check the production build in a real browser.
// Run npm run build && npm run e2e. CI checks branches before merge. Vercel publishes independently.
//
// On every page, check desktop and phone in both themes. Require visible content,
// no console errors, no horizontal overflow and readable primary button text.
//
// Cover homework and problem navigation, incorrect and correct answers, the attempt log,
// theme switching, mobile header scrolling, network recovery, printing,
// the first student and mock exam in the EGE form, and a friction trainer series.
//
// Read courses and problems from public/content so tests adapt to content changes.
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium, devices } = require('playwright')

const ROOT = path.join(__dirname, '..')
const PORT = 4179
const BASE = `http://localhost:${PORT}/`

// ---------- site content ----------
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content', file), 'utf8'))
const site = readJson('site.json')
const courses = site.courses.map((id) => ({ ...readJson(`courses/${id}/course.json`), answers: readJson(`courses/${id}/answers.json`).tasks }))
const flat = (lesson) => (lesson.tasks ?? []).flatMap((t) => (Array.isArray(t.tasks) ? t.tasks : [t]))

// Use a lesson with problems for lesson and print views.
const sample = courses.flatMap((course) => (course.lessons ?? []).map((lesson) => ({ course, lesson }))).find((x) => flat(x.lesson).length > 0)
// Check answers on a standalone single-number problem.
const solvable = courses
  .flatMap((course) => (course.lessons ?? []).flatMap((lesson) => (lesson.tasks ?? []).map((task) => ({ course, lesson, task }))))
  .find((x) => !Array.isArray(x.task.tasks) && (x.task.type ?? 'number') === 'number' && !x.task.parts && typeof x.course.answers[x.task.id]?.answer === 'number')

// For the two-tab scenario, find a lesson with two such problems.
const single = (course) => (t) => !Array.isArray(t.tasks) && (t.type ?? 'number') === 'number' && !t.parts && typeof course.answers[t.id]?.answer === 'number'
const pair = courses
  .flatMap((course) => (course.lessons ?? []).map((lesson) => ({ course, lesson, tasks: (lesson.tasks ?? []).filter(single(course)) })))
  .find((x) => x.tasks.length >= 2)

const lessonHash = (x) => `#/course/${x.course.id}/lesson/${x.lesson.id}`

// ---------- check results ----------
const failures = []
let checks = 0
function check(ok, what) {
  checks += 1
  if (!ok) failures.push(what)
}

// ---------- helpers ----------
// Stub external requests for videos and fonts so tests run independently of third-party sites.
async function newPage(context, where) {
  const page = await context.newPage()
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }),
  )
  page.on('pageerror', (e) => failures.push(`${where}: page error — ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && failures.push(`${where}: console error — ${m.text().slice(0, 200)}`))
  return page
}

async function open(page, hash) {
  await page.goto(BASE + hash)
  await page.waitForLoadState('networkidle')
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Return primary buttons with text contrast below 4.5:1.
const lowContrast = (page) =>
  page.evaluate(() => {
    const rgb = (s) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    const lum = (c) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return [...document.querySelectorAll('.btn--primary, .e-btn--pri, .tr-btn--pri')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const cs = getComputedStyle(el)
        const [a, b] = [lum(rgb(cs.color)), lum(rgb(cs.backgroundColor))]
        return { text: el.textContent.trim().slice(0, 30), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }
      })
      .filter((x) => x.ratio < 4.5)
      .map((x) => `«${x.text}» ${x.ratio.toFixed(1)} : 1`)
  })

// ---------- page checks ----------
async function walkPages(browser, device, theme) {
  const where0 = `${device.name}, ${theme === 'dark' ? 'dark' : 'light'} theme`
  const context = await browser.newContext({ ...device.options, colorScheme: theme })
  let headerHeight
  const pages = [
    ['catalog', '#/', '.catalog .course-card'],
    ['course page', `#/course/${sample.course.id}`, '.lessons .lesson-row'],
    ['lesson', lessonHash(sample), '#homework .hw-cover'],
    ['print view', `${lessonHash(sample)}/print`, '.sheet-task'],
    ['legacy lesson link', `#/lesson/${sample.lesson.id}`, '.lesson__head h1'],
    ['invalid URL', '#/course/net-takogo-kursa', '.notfound'],
    ['editor', '#/admin', '.adm-lesson'],
    ['trainers', '#/trainers', '.tr-trainer'],
    ['trainer levels', '#/trainers/friction', '.tr-level'],
    ['trainer problem', '#/trainers/friction/2', '.tr-task'],
    ['upcoming trainer level', '#/trainers/friction/5', '.tr--page'],
    ['EGE form', '#/ege', '.e-empty'],
    ['EGE history', '#/ege/history', '.e-nav'],
    ['EGE students', '#/ege/students', '.e-nav'],
  ]
  for (const [name, hash, marker] of pages) {
    const where = `${name} (${where0})`
    const page = await newPage(context, where)
    await open(page, hash)
    const shown = await page.locator(marker).first().waitFor({ timeout: 5000 }).then(() => true, () => false)
    check(shown, `${where}: missing page content (${marker})`)
    check((await page.evaluate(() => document.documentElement.dataset.theme)) === theme, `${where}: theme differs from device setting`)
    const extra = await overflow(page)
    check(extra <= 1, `${where}: page exceeds viewport width by ${extra}px`)
    const low = await lowContrast(page)
    check(low.length === 0, `${where}: low button text contrast — ${low.join('; ')}`)
    const header = page.locator('.topbar')
    if (await header.count()) {
      const controls = await header.evaluate((el) => {
        const boxes = [...el.querySelectorAll('.topbar__title a:first-child, .topbar__nav, .theme-btn, .xp')].map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return { x, y, width, height }
        })
        return {
          height: el.getBoundingClientRect().height,
          visible: boxes.length === 6 && boxes.every((b) => b.width > 0 && b.height > 0 && b.x >= 0 && b.x + b.width <= innerWidth + 1),
          overlap: boxes.some((a, i) => boxes.slice(i + 1).some((b) =>
            a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y)),
        }
      })
      check(controls.visible && !controls.overlap, `${where}: header links or controls overlap or do not fit`)
      headerHeight ??= controls.height
      check(controls.height === headerHeight, `${where}: header height changed (${headerHeight} → ${controls.height}px)`)
      check((await header.getByRole('link', { name: 'Формулы', exact: true }).getAttribute('href')) === './formuly/', `${where}: incorrect formula reference link`)
      if (device.options.isMobile) {
        check(await header.getByRole('link', { name: site.title, exact: true }).isVisible(), `${where}: missing home link`)
        if (await header.locator('.topbar__title a').count() > 1)
          check(await header.locator('.topbar__title a').last().isHidden(), `${where}: course title takes up header space`)
      }
    }
    if (name === 'catalog') {
      check((await page.locator('.catalog a[href="#/course/demo"]').count()) === 0, `${where}: demo course still listed`)
    }
    if ((name === 'lesson' || name === 'legacy lesson link') && !sample.lesson.videoUrl) {
      check((await page.locator('.video, iframe, video').count()) === 0, `${where}: player visible for a lesson without video`)
    }
    if (name === 'course page' && !sample.course.teacher?.name?.trim()) {
      check((await page.locator('.teacher').count()) === 0, `${where}: empty teacher block visible without a name`)
    }
    if (name === 'course page' || name === 'lesson') {
      check(await page.locator('.storage-note').isVisible(), `${where}: browser storage notice missing`)
    }
    if (device.options.isMobile && (name === 'catalog' || name === 'course page')) {
      check(await page.locator('.page--poster .poster').evaluate((el) => {
        const about = el.querySelector('.poster__about')
        return getComputedStyle(el).borderImageSource === 'none' &&
          (!about || el.querySelector('.poster__head').getBoundingClientRect().bottom <= about.getBoundingClientRect().top)
      }), `${where}: description overlaps colored poster background`)
    }
    await page.close()
  }
  await context.close()
}

// ---------- scenarios ----------
async function visitFormulas(browser, device, theme) {
  const where = `formula reference (${device.name}, ${theme})`
  const context = await browser.newContext({ ...device.options, colorScheme: theme })
  try {
    const page = await newPage(context, where)
    // The formula reference loads fonts via an external stylesheet.
    await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ contentType: 'text/css', body: '' }))
    await open(page, `#/course/${sample.course.id}`)
    await page.getByRole('link', { name: 'Формулы', exact: true }).click()
    const sections = page.getByRole('button', { name: /Разделы/ })
    if (device.options.isMobile) {
      await sections.click()
      await page.getByRole('button', { name: /M01/ }).click()
      check((await sections.getAttribute('aria-expanded')) === 'false', `${where}: selecting the current card left the menu open`)
      await sections.click()
    }
    await page.getByRole('button', { name: /M18/ }).click()
    await page.locator('#equation-container .term-accel').first().click()
    await page.locator('.hover-explanation.visible').waitFor()
    check(/ускорени/i.test(await page.locator('.hover-explanation').innerText()), `${where}: acceleration definition missing`)
    await page.locator('details.example summary').click()
    check(await page.locator('.ex-work').isVisible(), `${where}: solution did not open`)
    const back = page.getByRole('link', { name: '← ddphys', exact: true })
    const bb = await back.boundingBox()
    check(bb && bb.x >= 0 && bb.y >= 0 && bb.x + bb.width <= page.viewportSize().width, `${where}: return link hidden until the menu opens`)
    check((await overflow(page)) <= 1, `${where}: page exceeds viewport width`)
    await back.click()
    await page.locator('.catalog .course-card').first().waitFor()
  } finally {
    await context.close()
  }
}

async function solveTask(browser) {
  const where = 'solve a problem'
  if (!solvable) return console.log('  (skipping answers — no standalone single-number problem)')
  const context = await browser.newContext(devices['iPhone 13'])
  const page = await newPage(context, where)
  await open(page, lessonHash(solvable))
  await page.locator('.hw-cover__go').click()
  const answer = solvable.course.answers[solvable.task.id].answer
  const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })

  await card.locator('input').first().fill(String(answer + 1000))
  await card.locator('button[type=submit]').click()
  check(await card.locator('.msg').filter({ hasText: 'Неверно' }).isVisible(), `${where}: missing feedback for an incorrect answer`)
  check((await card.locator('.result').count()) === 0, `${where}: incorrect answer completed the problem`)
  check((await card.locator('input').first().inputValue()) === String(answer + 1000), `${where}: incorrect submission cleared the number`)
  const focused = await card.locator('input').first().evaluate((el) => document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length)
  check(focused, `${where}: incorrect submission did not refocus the input and select its text`)

  await card.locator('input').first().fill(String(answer).replace('.', ','))
  await card.locator('button[type=submit]').click()
  check(await card.locator('.result--ok').isVisible(), `${where}: correct answer received no credit`)
  check(/^[1-9]\d* XP/.test((await page.locator('.xp').textContent()).trim()), `${where}: header XP did not increase`)

  const events = await page.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events)
  check(events.length === 2 && events[0].kind === 'wrong' && events[0].input[0] === String(answer + 1000) && events[1].kind === 'correct', `${where}: expected an incorrect answer followed by a correct one in the attempt log`)

  await page.reload()
  await page.waitForLoadState('networkidle')
  check(await page.locator('.hw-cover__item.is-correct').first().isVisible(), `${where}: solved problem unmarked on the homework cover after reload`)
  check(/^Продолжить ДЗ/.test((await page.locator('.hw-cover__go').textContent()).trim()), `${where}: missing resume button on the homework cover after reload`)
  await page.locator('.hw-cover__go').click()
  const marked = await page.locator('.task-row__mark.is-ok').first().waitFor({ timeout: 3000 }).then(() => true, () => false)
  check(marked, `${where}: solved problem unmarked after reload`)
  await context.close()
}

// D01: block writes to progress and EGE storage. Credit answers in the current tab,
// warn that saving failed and offer retry and backup download.
async function storageFailure(browser) {
  const where = 'storage failure'
  if (!solvable) return console.log('  (skipping storage failure — no standalone single-number problem)')
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  await context.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (/^(edu-progress|edu-attempt|ege-blank-data)/.test(key)) throw new DOMException('Квота исчерпана', 'QuotaExceededError')
      return set.call(this, key, value)
    }
  })
  const page = await newPage(context, where)
  await open(page, lessonHash(solvable))
  await page.locator('.hw-cover__go').click()
  check((await page.locator('.save-alert').count()) === 0, `${where}: warning visible before first write`)
  const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })
  await card.locator('input').first().fill(String(solvable.course.answers[solvable.task.id].answer).replace('.', ','))
  await card.locator('button[type=submit]').click()
  check(await card.locator('.result--ok').isVisible(), `${where}: correct answer received no credit in the current tab`)
  const alert = page.locator('.save-alert')
  check(await alert.waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: missing warning about unsaved progress`)
  check(await alert.getByRole('button', { name: 'Скачать копию' }).isVisible(), `${where}: warning lacks a backup download button`)
  await alert.getByRole('button', { name: 'Повторить сохранение' }).click()
  check(await alert.filter({ hasText: 'Повторить не получилось' }).waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: failed retry did not report an error`)

  await open(page, '#/ege')
  await page.getByRole('button', { name: '+ Ученик' }).click()
  await page.getByPlaceholder('Например, Алина К.').fill('Проверка')
  await page.getByRole('button', { name: 'Сохранить' }).click()
  const state = (await page.locator('.e-savestate').textContent()).trim()
  check(state !== 'сохранено', `${where}: form reports a successful save after the browser rejected the write`)
  await context.close()
}

// D02: solve a different problem in each tab. Both must survive reload.
// The second tab should immediately reflect the first tab's solution.
async function twoTabs(browser) {
  const where = 'two tabs'
  if (!pair) return console.log('  (skipping two tabs — no lesson with two standalone single-number problems)')
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const a = await newPage(context, `${where}, A`)
  const b = await newPage(context, `${where}, B`)
  for (const page of [a, b]) {
    await open(page, lessonHash(pair))
    await page.locator('.hw-cover__go').click()
  }
  const [first, second] = pair.tasks
  const solve = async (page, task) => {
    const card = page.locator('.card', { has: page.locator(`#f-${task.id}`) })
    await card.locator('input').first().fill(String(pair.course.answers[task.id].answer).replace('.', ','))
    await card.locator('button[type=submit]').click()
    return card
  }
  await solve(a, first)
  // Tab B must show the problem solved in A without reloading.
  const synced = await b
    .locator('.card', { has: b.locator(`#f-${first.id}`) })
    .locator('.result--ok')
    .waitFor({ timeout: 3000 })
    .then(() => true, () => false)
  check(synced, `${where}: second tab missed the problem solved in the first`)
  await solve(b, second)
  await a.reload()
  await a.waitForLoadState('networkidle')
  const tasks = await a.evaluate(() => JSON.parse(localStorage.getItem('edu-progress-v2') ?? '{}').courses)
  const saved = tasks?.[pair.course.id]?.tasks ?? {}
  check(saved[first.id]?.status === 'correct' && saved[second.id]?.status === 'correct', `${where}: expected both solutions to survive reload`)
  const events = await a.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events)
  check(events.filter((e) => e.kind === 'correct').length === 2, `${where}: expected one correct log entry per problem`)
  await context.close()
}

// P01: interrupt a request and retry without reloading.
// Aborted requests produce expected console errors. Catch only page errors here.
async function networkRecovery(browser) {
  const quietPage = async (context, where) => {
    const page = await context.newPage()
    await page.route((url) => url.hostname !== 'localhost', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }))
    page.on('pageerror', (e) => failures.push(`${where}: page error — ${e.message}`))
    return page
  }

  // 1. Abort the first answer request. Keep the number and credit the retry exactly once.
  if (solvable) {
    const where = 'connection lost during submission'
    const context = await browser.newContext(devices['iPhone 13'])
    const page = await quietPage(context, where)
    // Block both hint preloading on lesson entry and the first submission.
    let down = true
    let requests = 0
    await page.route(`**/courses/${solvable.course.id}/answers.json*`, (route) => {
      requests++
      return down ? route.abort('internetdisconnected') : route.continue()
    })
    await open(page, lessonHash(solvable))
    await page.locator('.hw-cover__go').click()
    const answer = String(solvable.course.answers[solvable.task.id].answer).replace('.', ',')
    const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })
    await card.locator('input').first().fill(answer)
    await card.locator('button[type=submit]').click()
    const failedMsg = await card.locator('.msg').filter({ hasText: 'Проверьте связь' }).waitFor({ timeout: 3000 }).then(() => true, () => false)
    check(failedMsg, `${where}: missing connection warning`)
    check((await card.locator('input').first().inputValue()) === answer, `${where}: connection failure cleared the number`)
    const before = requests
    down = false
    await card.locator('button[type=submit]').click()
    check(requests > before, `${where}: retry did not request answers again`)
    check(await card.locator('.result--ok').waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: retry without reload received no credit`)
    const events = await page.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events)
    check(events.filter((e) => e.kind === 'correct').length === 1, `${where}: expected exactly one record of a correct answer`)
    await context.close()
  }

  // 2. With the site index unavailable, the trainer still opens and home offers a retry.
  {
    const where = 'unavailable site index'
    const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
    const page = await quietPage(context, where)
    let down = true
    await page.route('**/content/site.json*', (route) => (down ? route.fulfill({ status: 503, body: '' }) : route.continue()))
    await open(page, '#/trainers/friction/1')
    check(await page.locator('.tr-task').waitFor({ timeout: 5000 }).then(() => true, () => false), `${where}: trainer did not open`)
    await open(page, '#/')
    const retry = page.getByRole('button', { name: 'Повторить' })
    check(await retry.isVisible(), `${where}: retry button missing`)
    down = false
    await retry.click()
    check(await page.locator('.catalog').waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: retry failed to load the catalog without a page reload`)
    await context.close()
  }

  // 3. If one course fails, show the catalog and an error and keep the trainer available.
  {
    const where = 'unavailable course'
    const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
    const page = await quietPage(context, where)
    let down = true
    await page.route(`**/courses/${sample.course.id}/course.json*`, (route) => (down ? route.abort('internetdisconnected') : route.continue()))
    await open(page, '#/')
    check(await page.locator('.poster').first().isVisible(), `${where}: home page did not open`)
    check(await page.locator('.msg').filter({ hasText: 'не загрузил' }).isVisible(), `${where}: missing course load warning`)
    await open(page, `#/course/${sample.course.id}`)
    check(await page.getByRole('heading', { name: 'Курс не загрузился' }).isVisible(), `${where}: expected a load failure message instead of a missing course`)
    down = false
    await page.getByRole('button', { name: 'Повторить' }).click()
    check(await page.locator('.notfound').waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false), `${where}: retry failed to open the course`)
    await context.close()
  }
}

// Check the homework summary and start button, then problems with a desktop column
// or a mobile strip and bottom sheet. Check green progress bars
// and links back to lessons at both ends.
async function homeworkStart(browser) {
  const tasks = flat(sample.lesson)
  const variants = [
    ['desktop', { viewport: { width: 1366, height: 850 } }, 'light', '.hw-toc', '.hw-toc__item'],
    ['phone', devices['iPhone 13'], 'dark', '.hw-bar', '.hw-bar__seg'],
  ]
  for (const [name, options, theme, navBox, navItem] of variants) {
    const where = `homework cover (${name}, ${theme === 'dark' ? 'dark' : 'light'} theme)`
    const context = await browser.newContext({ ...options, colorScheme: theme })
    const page = await newPage(context, where)
    await open(page, lessonHash(sample))
    const go = page.locator('.hw-cover__go')
    await go.waitFor()
    check((await page.locator('#homework .task').count()) === 0, `${where}: problems visible before starting homework`)
    check((await page.locator('.hw-cover__item').count()) === tasks.length, `${where}: expected all ${tasks.length} lesson problems on the cover`)
    check((await go.textContent()).includes('Приступить к ДЗ'), `${where}: start button lacks the expected label`)
    check((await page.locator('.hw-cover__sum').textContent()).includes(`${tasks.length} задач`), `${where}: summary lacks the problem count`)
    const box = await go.boundingBox()
    if (name === 'phone') check(box && box.width >= page.viewportSize().width - 80, `${where}: start button does not span the available width`)

    // The top link to all lessons must be easy to tap.
    const back = page.locator('.poster__back')
    const bb = await back.boundingBox()
    check(bb && bb.height >= 36 && bb.width >= 80, `${where}: lesson list button in the header is too small`)

    // Show grouped problems in sequence without numbered tabs.
    await go.scrollIntoViewIfNeeded()
    const y0 = await page.evaluate(() => scrollY)
    await go.click()
    await page.locator('#homework .task').first().waitFor()
    check((await page.locator('#homework .steps, #homework [role=tab]').count()) === 0, `${where}: grouped problems still have numbered tabs`)
    check((await page.locator('.hw-cover').count()) === 0, `${where}: cover remained after starting`)
    check(await page.locator(navBox).isVisible(), `${where}: problem navigation missing (${navBox})`)
    check(await page.locator(name === 'phone' ? '.hw-toc' : '.hw-bar').isHidden(), `${where}: both the problem column and strip are visible`)
    check((await page.locator(navItem).count()) === tasks.length, `${where}: problem list is incomplete`)
    // The first problem should replace the cover without jumping or hiding under the header.
    await page.waitForTimeout(900)
    const first = await page.locator('.hw-anchor').first().boundingBox()
    const covered = await page.evaluate((sel) => Math.max(...[...document.querySelectorAll(`.topbar, ${sel}`)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'sticky').map((e) => e.getBoundingClientRect().bottom)), navBox === '.hw-bar' ? '.hw-bar' : '.topbar')
    const vh = page.viewportSize().height
    check(first && first.y >= covered - 2 && first.y < vh * 0.6, `${where}: first problem out of view after starting (y=${first?.y}, header ends at ${covered})`)
    const moved = Math.abs((await page.evaluate(() => scrollY)) - y0)
    // Allow only a small smooth adjustment to clear the segmented strip.
    check(moved <= 60, `${where}: page jumped ${moved}px on start`)
    // Progress bars appear in the lesson header and problem list.
    check((await page.locator('.poster [role=progressbar]').count()) > 0, `${where}: lesson header lacks a progress bar`)

    // Selecting the last item scrolls to the last problem and marks it current.
    await page.locator(navItem).last().click()
    await page.waitForTimeout(1200)
    check((await page.locator(`${navItem}[aria-current]`).getAttribute('data-n')) === String(tasks.length), `${where}: last problem did not become current in the list`)
    if (name === 'phone') {
      // Tap the caption to open the sheet. Choose a problem to close it and navigate there.
      await page.locator('.hw-bar__head').click()
      const sheet = page.locator('.hw-sheet')
      await sheet.waitFor()
      check((await sheet.locator('.hw-toc__item').count()) === tasks.length, `${where}: problem sheet is incomplete`)
      await sheet.locator('.hw-toc__item').nth(1).click()
      await sheet.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {})
      check((await sheet.count()) === 0, `${where}: sheet stayed open after selecting a problem`)
      await page.waitForTimeout(1200)
      check((await page.locator(`${navItem}[aria-current]`).getAttribute('data-n')) === '2', `${where}: sheet selection did not navigate to problem 2`)
    }
    check((await overflow(page)) <= 1, `${where}: page exceeds viewport width`)

    // The bottom button returns to the lesson list.
    const list = page.locator('.lesson-nav__list')
    check((await list.getAttribute('href')) === `#/course/${sample.course.id}`, `${where}: missing lesson list button at the bottom`)

    // Resume without jumping. Collapse solved problems and keep the target visible.
    await page.reload()
    await page.waitForLoadState('networkidle')
    const cont = page.locator('.hw-cover__go')
    check((await cont.textContent()).startsWith('Продолжить ДЗ'), `${where}: missing resume button on return`)
    await page.evaluate(() => { const b = document.querySelector('.hw-cover__go').getBoundingClientRect(); window.scrollBy(0, b.bottom - innerHeight + 40) })
    await page.waitForTimeout(200)
    const y1 = await page.evaluate(() => scrollY)
    await cont.click()
    await page.waitForTimeout(1500)
    const moved2 = Math.abs((await page.evaluate(() => scrollY)) - y1)
    check(moved2 <= 60, `${where}: page jumped ${moved2}px on resume`)

    // Selecting a problem on the cover opens it directly.
    await page.reload()
    await page.waitForLoadState('networkidle')
    await page.locator('.hw-cover__pick').nth(1).click()
    await page.locator('#homework .task').first().waitFor()
    await page.waitForTimeout(1200)
    check((await page.locator(`${navItem}[aria-current]`).getAttribute('data-n')) === '2', `${where}: selecting problem 2 on the cover failed to open it`)
    await context.close()
  }

  // Above 10 problems, phone segments are too narrow to tap. The whole strip opens the list.
  {
    const where = 'many problems on phone'
    const context = await browser.newContext(devices['iPhone 13'])
    const page = await newPage(context, where)
    await page.route(`**/courses/${sample.course.id}/course.json*`, async (route) => {
      const body = await (await route.fetch()).json()
      body.lessons = body.lessons.map((l) => {
        if (l.id !== sample.lesson.id) return l
        const one = flat(l).find((t) => !t.tasks)
        return { ...l, tasks: Array.from({ length: 20 }, (_, i) => ({ ...one, id: `${one.id}-copy${i}`, title: `Задача-копия ${i + 1}` })) }
      })
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    })
    await open(page, lessonHash(sample))
    await page.locator('.hw-cover__go').click()
    await page.locator('.hw-bar').waitFor()
    check((await page.locator('.hw-bar__seg').count()) === 20, `${where}: expected 20 segments`)
    check((await page.locator('button.hw-bar__seg').count()) === 0, `${where}: segments still act as individual buttons with 20 problems`)
    await page.locator('.hw-bar__segs').click()
    check(await page.locator('.hw-sheet').waitFor({ timeout: 2000 }).then(() => true, () => false), `${where}: tapping the strip did not open the problem list`)
    check((await overflow(page)) <= 1, `${where}: page exceeds viewport width`)
    await context.close()
  }

  // Lessons without problems should have neither a cover nor a problem list.
  const where = 'lesson without problems'
  const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
  const page = await newPage(context, where)
  await page.route(`**/courses/${sample.course.id}/course.json*`, async (route) => {
    const body = await (await route.fetch()).json()
    body.lessons = body.lessons.map((l) => (l.id === sample.lesson.id ? { ...l, tasks: [] } : l))
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await open(page, lessonHash(sample))
  await page.locator('.lesson__head h1').waitFor()
  await page.waitForTimeout(300)
  check((await page.locator('#homework, .hw-cover, .hw-toc, .hw-bar').count()) === 0, `${where}: unexpected homework cover or navigation`)
  await context.close()
}

async function toggleTheme(browser) {
  const where = 'theme switch'
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  const page = await newPage(context, where)
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
  await open(page, '#/')
  check((await theme()) === 'light', `${where}: site did not start in light mode on a light device`)
  await page.locator('.theme-btn').click()
  check((await theme()) === 'dark', `${where}: toggle failed to enable dark mode`)
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  check(bg !== 'rgb(246, 247, 251)', `${where}: page background did not darken`)
  await page.reload()
  check((await theme()) === 'dark', `${where}: theme selection lost on reload`)
  await open(page, '#/admin')
  await page.locator('.adm-top .theme-btn').waitFor()
  check((await theme()) === 'dark', `${where}: editor did not adopt the selected theme`)
  await page.locator('.adm-top .theme-btn').click()
  check((await theme()) === 'light', `${where}: editor toggle failed to restore light mode`)
  await context.close()
}

async function hideXp(browser) {
  if (!solvable) return console.log('  (skipping hidden XP — no standalone single-number problem)')
  const variants = [
    ['desktop', { viewport: { width: 1366, height: 850 } }, 'light'],
    ['desktop', { viewport: { width: 1366, height: 850 } }, 'dark'],
    ['phone', devices['iPhone 13'], 'light'],
    ['phone', devices['iPhone 13'], 'dark'],
  ]
  for (const [name, options, theme] of variants) {
    const where = `hide XP (${name}, ${theme === 'dark' ? 'dark' : 'light'} theme)`
    const context = await browser.newContext({ ...options, colorScheme: theme })
    const page = await newPage(context, where)
    await open(page, lessonHash(solvable))
    await page.locator('.hw-cover__go').waitFor()
    check(await page.locator('.xp').isVisible(), `${where}: XP button initially hidden`)
    check(await page.locator('.settings-btn').isVisible(), `${where}: settings button missing from header`)
    check((await overflow(page)) <= 1, `${where}: header with settings button exceeds viewport width`)

    await page.locator('.settings-btn').click()
    await page.locator('.settings-pop').waitFor()
    check((await overflow(page)) <= 1, `${where}: settings panel extends beyond viewport`)
    await page.getByLabel('Скрывать XP').check()
    // Press the same button again to close settings.
    await page.locator('.settings-btn').click()
    check((await page.locator('.settings-pop').count()) === 0, `${where}: second press left settings open`)
    check((await page.locator('.xp').count()) === 0, `${where}: XP button remained visible`)
    check(!/\bXP\b/i.test(await page.locator('body').innerText()), `${where}: XP text still visible on the lesson page`)

    await page.locator('.hw-cover__go').click()
    await page.locator('#homework .task').first().waitFor()
    check((await page.locator('.xp-pill').count()) === 0, `${where}: problem still shows an XP value badge`)
    check(!/\bXP\b/i.test(await page.locator('body').innerText()), `${where}: XP text still visible among problems`)

    const answer = solvable.course.answers[solvable.task.id].answer
    const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })
    await card.locator('input').first().fill(String(answer + 1000))
    await card.locator('button[type=submit]').click()
    const msg = card.locator('.msg').filter({ hasText: 'Неверно' })
    check(await msg.isVisible(), `${where}: missing feedback for an incorrect answer`)
    const msgText = (await msg.innerText()).trim()
    check(!/XP|−\d+/i.test(msgText), `${where}: incorrect answer revealed an XP penalty (“${msgText}”)`)
    check((await overflow(page)) <= 1, `${where}: page exceeds viewport width`)

    // Confirm the setting survives reload.
    await page.reload()
    await page.waitForLoadState('networkidle')
    await page.locator('.hw-cover__go').waitFor()
    check((await page.locator('.xp').count()) === 0, `${where}: XP reappeared after reload`)
    check(!/\bXP\b/i.test(await page.locator('body').innerText()), `${where}: XP text reappeared in the lesson after reload`)

    // Restore XP and dismiss settings by clicking outside.
    await page.locator('.settings-btn').click()
    await page.locator('.settings-pop').waitFor()
    check(await page.getByLabel('Скрывать XP').isChecked(), `${where}: checkbox cleared on reload`)
    await page.getByLabel('Скрывать XP').uncheck()
    await page.locator('.hw-cover__title').click()
    check((await page.locator('.settings-pop').count()) === 0, `${where}: outside click left settings open`)
    check(await page.locator('.xp').isVisible(), `${where}: XP button did not return after disabling hidden XP`)
    await context.close()
  }
}

async function printSheet(browser) {
  const where = 'print view'
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })
  const page = await newPage(context, where)
  await open(page, lessonHash(sample))
  await page.locator('.hw-cover__print').click()
  await page.locator('.sheet-task').first().waitFor()
  const tasks = flat(sample.lesson)
  check((await page.locator('.sheet-task').count()) === tasks.length, `${where}: expected all ${tasks.length} lesson problems on the print sheet`)
  check((await page.locator('.sheet input, .sheet .hint, .sheet .solution').count()) === 0, `${where}: unexpected answer inputs, hints or solutions on the print sheet`)
  await page.emulateMedia({ media: 'print' })
  check(await page.locator('.topbar').isHidden(), `${where}: site header visible in print`)
  check(await page.locator('.sheet__bar').isHidden(), `${where}: print button visible in print`)
  const paper = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.sheet__paper')).backgroundColor])
  check(paper.every((c) => c === 'rgb(255, 255, 255)'), `${where}: expected a white print background in dark mode (${paper.join(', ')})`)
  await context.close()
}

async function egeBlank(browser) {
  const where = 'EGE form'
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await newPage(context, where)
  await open(page, '#/')
  await page.getByRole('link', { name: 'Подсчёт баллов ЕГЭ', exact: true }).click()
  await page.waitForURL('**/#/ege')
  await page.getByRole('button', { name: '+ Ученик' }).click()
  await page.getByPlaceholder('Например, Алина К.').fill('Проверка')
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await open(page, '#/ege')
  await page.getByRole('button', { name: '+ Новый пробник' }).click()
  await page.locator('.e-row').first().waitFor()
  check((await page.locator('.e-row').count()) === 26, `${where}: expected 26 problems in the mock exam`)
  await page.locator('.e-row').first().locator('.e-pt').last().click()
  // Wait for the animated total to reach the target.
  const total = page.locator('.e-prim b').filter({ hasText: /^\s*1 из 45\s*$/ })
  check(await total.waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: score missing from total`)
  const low = await lowContrast(page)
  check(low.length === 0, `${where}: low button text contrast — ${low.join('; ')}`)
  await context.close()
}

// Friction trainer — open the level map from the header and try right and wrong answers in a 10-problem series.
// Read the correct answer from src/trainers/friction/instance.js using the problem number
// in data-task so randomized order cannot affect this check.
async function frictionTrainer(browser) {
  const mod = await import(pathToFileURL(path.join(ROOT, 'src/trainers/friction/instance.js')).href)
  const { TYPES, dirOptions, instanceOf, needsDirection } = mod
  const variants = [
    ['phone', devices['iPhone 13'], 'light'],
    ['desktop', { viewport: { width: 1366, height: 850 } }, 'dark'],
  ]
  for (const [name, options, theme] of variants) {
    const where = `friction trainer (${name}, ${theme === 'dark' ? 'dark' : 'light'} theme)`
    const context = await browser.newContext({ ...options, colorScheme: theme })
    const page = await newPage(context, where)
    const hosts = new Set()
    page.on('request', (r) => hosts.add(new URL(r.url()).hostname))
    const noOverflow = async (when) => check((await overflow(page)) <= 1, `${where}: ${when} — page exceeds viewport width`)
    const text = (selector) => page.locator(selector).first().innerText()

    // Check that the trainers button is visible in the header and fits on screen.
    await open(page, '#/')
    const nav = page.getByRole('link', { name: 'Тренажёры', exact: true })
    check(await nav.isVisible(), `${where}: missing trainers button in the header`)
    const box = await nav.boundingBox()
    const width = page.viewportSize().width
    check(box && box.x >= 0 && box.x + box.width <= width, `${where}: trainers button extends beyond the header`)
    await nav.click()
    await page.locator('.tr-trainer').waitFor()
    await noOverflow('trainer list')
    await page.locator('.tr-trainer').click()
    await page.locator('.tr-level').first().waitFor()
    check((await page.locator('.tr-level').count()) === 7, `${where}: expected seven levels on the map`)
    check((await page.locator('a.tr-level').count()) === 2, `${where}: expected two available levels`)
    check((await page.locator('.tr-level.is-soon').filter({ hasText: 'скоро' }).count()) === 5, `${where}: expected levels 3–7 to be marked as coming soon`)
    await page.locator('a.tr-level').first().click()
    await page.locator('.tr-task').waitFor()

    const slot = async () => {
      const el = page.locator('.tr-task')
      return instanceOf({ id: await el.getAttribute('data-task'), mirror: (await el.getAttribute('data-mirror')) === '1', variant: Number(await el.getAttribute('data-variant')) })
    }
    const opt = (i) => page.locator('.tr-opts .tr-opt').nth(i)
    check((await text('.tr-score')).replace(/\s+/g, ' ') === '✓ 0 из 0', `${where}: expected the series counter to start at ✓ 0 of 0`)

    const seen = []
    let wrongs = 0
    for (let n = 0; n < 12 && (await page.locator('.tr-sum').count()) === 0; n++) {
      const inst = await slot()
      seen.push(inst.id)
      const typeIndex = TYPES.findIndex((t) => t.code === inst.type)
      if (n === 0) {
        // Wrong type immediately opens feedback, highlights the right option and shows friction where applicable.
        const wrong = TYPES.findIndex((t) => t.code !== inst.type)
        await opt(wrong).click()
        await page.locator('.tr-sheet--bad').waitFor()
        wrongs += 1
        check((await text('.tr-sheet h3')).startsWith('Не совсем'), `${where}: incorrect answer lacks the expected feedback heading`)
        check((await page.locator('.tr-opt.is-ok').count()) === 1 && (await opt(typeIndex).getAttribute('class')).includes('is-ok'), `${where}: correct friction type was not highlighted`)
        check((await page.locator('.tr-task .tr-fric').count()) === (needsDirection(inst.type) ? 1 : 0), `${where}: unexpected friction arrow count after a wrong answer`)
        check((await page.locator('.tr-steps').count()) === 0, `${where}: explanation steps visible before requesting help`)
        await page.getByRole('button', { name: 'Не понял' }).click()
        check((await page.locator('.tr-steps li').count()) === 4, `${where}: help did not show all four steps`)
        await noOverflow('feedback after a wrong answer')
        check((await lowContrast(page)).length === 0, `${where}: low button text contrast`)
        await page.locator('.tr-btn--pri').click()
      } else if (n === 2 && needsDirection(inst.type)) {
        // Correct type, wrong direction.
        await opt(typeIndex).click()
        await page.locator('.tr-q small', { hasText: 'Шаг 2 из 2' }).waitFor()
        const options = dirOptions(inst)
        const wrong = options.findIndex((o) => o.code !== inst.dir)
        await opt(wrong).click()
        await page.locator('.tr-sheet--bad').waitFor()
        wrongs += 1
        check((await page.locator('.tr-task .tr-fric').count()) === 1, `${where}: missing friction arrow after a wrong direction`)
        await page.locator('.tr-btn--pri').click()
      } else {
        await opt(typeIndex).click()
        if (needsDirection(inst.type)) {
          await page.locator('.tr-q small', { hasText: 'Шаг 2 из 2' }).waitFor()
          await opt(dirOptions(inst).findIndex((o) => o.code === inst.dir)).click()
        }
        await page.locator('.tr-sheet--ok').waitFor()
        check((await text('.tr-sheet h3')) === 'Верно', `${where}: missing confirmation after a correct answer`)
        if (n === 1) {
          // Explanations are optional after a correct answer.
          check((await page.locator('.tr-task .tr-fric').count()) === 0, `${where}: friction arrow visible before requesting an explanation`)
          await page.getByRole('button', { name: 'Показать разбор' }).click()
          check((await page.locator('.tr-steps li').count()) === 4, `${where}: explanation button did not show all four steps`)
          await noOverflow('feedback after a correct answer')
        }
        await page.locator('.tr-btn--pri').click()
      }
      await page.waitForTimeout(30)
    }

    await page.locator('.tr-sum').waitFor({ timeout: 3000 })
    const total = 10 - wrongs
    check((await text('.tr-sum__score')).replace(/\s+/g, ' ') === `✓ ${total} из 10`, `${where}: expected ✓ ${total} of 10 in the series results (${wrongs} errors)`)
    check(seen.length === 10, `${where}: expected 10 problems in the series, got ${seen.length}`)
    check(seen.slice(1).includes(seen[0]), `${where}: missed situation did not recur in the series`)
    check((await page.getByRole('button', { name: 'Ещё серия' }).count()) === 1 && (await page.locator('.tr-btn--link').filter({ hasText: 'К уровням' }).count()) === 1, `${where}: expected buttons to start another series and return to levels`)
    await noOverflow('series results')
    check((await lowContrast(page)).length === 0, `${where}: low contrast on a results button`)

    const events = await page.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events.filter((e) => e.course === 'trainer-friction'))
    check(events.length === 10 && events.filter((e) => e.kind === 'wrong').length === wrongs && events[0].kind === 'wrong' && events[0].task === seen[0], `${where}: attempt log does not match the series (${events.length} events)`)

    // Load trainer fonts from the site without external requests.
    const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))
    check(fonts.includes('Manrope'), `${where}: Manrope did not load`)
    check(fonts.some((f) => f.startsWith('STIX')), `${where}: STIX Two Text did not load`)
    const foreign = [...hosts].filter((h) => h && h !== 'localhost')
    check(foreign.length === 0, `${where}: trainer requested external resources — ${foreign.join(', ')}`)

    await page.getByRole('button', { name: 'Ещё серия' }).click()
    await page.locator('.tr-task').waitFor()
    check((await text('.tr-score')).replace(/\s+/g, ' ') === '✓ 0 из 0', `${where}: another series did not reset the counter`)
    await page.locator('.tr-x').click()
    await page.locator('.tr-levels').waitFor()
    await context.close()
  }
}

// Mobile header scrolling (U01 matrix in docs/review/BACKLOG.md). Hide on downward scroll,
// return on a short upward motion and ignore jitter, programmatic jumps and nested scrolling.
// Wait for frames between scroll steps to mimic a finger dragging the page.
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (k) => (k ? requestAnimationFrame(() => f(k - 1)) : r()); f(n) }), n)
async function scrollPath(page, points) {
  for (const y of points) {
    await page.evaluate((y) => window.scrollTo(0, y), y)
    await frames(page)
  }
  await page.waitForTimeout(260) // Header transitions take 0.2 seconds.
}
const range = (from, to, step = 20) => {
  const out = []
  const s = Math.sign(to - from) * step
  for (let y = from; s > 0 ? y < to : y > to; y += s) out.push(y)
  return [...out, to]
}
const barState = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector('.topbar').getBoundingClientRect()
    const strip = document.querySelector('.lesson .hw-bar')
    const visible = strip && strip.offsetParent !== null
    return {
      hidden: document.documentElement.dataset.topbar === 'hidden',
      barBottom: bar.bottom,
      barH: bar.height,
      stripTop: visible ? strip.getBoundingClientRect().top : null,
      stickTop: visible ? parseFloat(getComputedStyle(strip).top) : null,
      y: scrollY,
      max: document.documentElement.scrollHeight - innerHeight,
    }
  })

async function mobileTopbar(browser) {
  const phone = devices['iPhone 13']
  const sizes = [
    [320, 568],
    [390, 844],
    [412, 915],
  ]
  for (const [w, h] of sizes)
    for (const theme of ['light', 'dark']) {
      const where = `mobile header ${w}×${h} (${theme === 'dark' ? 'dark' : 'light'} theme)`
      const context = await browser.newContext({ ...phone, viewport: { width: w, height: h }, colorScheme: theme })
      const page = await newPage(context, where)

      // Test the lesson before starting homework, then the trainer level map.
      for (const [label, hash] of [['lesson', lessonHash(sample)], ['trainer', '#/trainers/friction']]) {
        await open(page, hash)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        const s0 = await barState(page)
        if (s0.max < 320) continue // This viewport has too little scrollable content for the check.
        const anchor = () => page.evaluate(() => { const el = document.querySelector('h1, .tr-level'); return el.getBoundingClientRect().top + scrollY })
        const a0 = await anchor()
        check(!s0.hidden && s0.barBottom > 0, `${where}, ${label}: header hidden at the top of the page`)
        await scrollPath(page, range(0, 280))
        const s1 = await barState(page)
        check(s1.hidden && s1.barBottom <= 0.5, `${where}, ${label}: header still visible after scrolling down 280px (bottom ${s1.barBottom})`)
        check(Math.abs((await anchor()) - a0) < 1, `${where}, ${label}: text shifted when the header disappeared`)
        await scrollPath(page, range(280, 0))
        check(!(await barState(page)).hidden, `${where}, ${label}: header did not return at the top of the page`)
      }

      // Homework strip fills the header gap. Ignore jitter and restore the header after scrolling up 12–18px.
      await open(page, lessonHash(sample))
      await page.locator('.hw-cover__go').click()
      await page.locator('#homework .task').first().waitFor()
      await page.waitForTimeout(1300)
      await scrollPath(page, [0])
      const { max } = await barState(page)
      const mid = Math.max(320, Math.round(max / 2))
      if (max < 340) {
        failures.push(`${where}: homework shorter than ${340}px, cannot test its header`)
        await context.close()
        continue
      }
      await scrollPath(page, range(0, 280))
      let s = await barState(page)
      check(s.hidden && s.barBottom <= 0.5, `${where}, homework: header still visible after scrolling down 280px`)
      await scrollPath(page, range(280, mid))
      s = await barState(page)
      check(s.hidden && s.stripTop !== null && Math.abs(s.stripTop) <= 0.5, `${where}, homework: gap of ${s.stripTop}px above the problem strip`)
      await scrollPath(page, [mid + 2, mid, mid + 2, mid, mid - 2, mid, mid + 2])
      check((await barState(page)).hidden, `${where}, homework: ±2px jitter restored the header`)
      await scrollPath(page, range(mid + 2, mid - 12, 3))
      s = await barState(page)
      check(!s.hidden && s.barBottom >= s.barH - 0.5, `${where}, homework: scrolling up 14px did not fully restore the header`)
      check(s.stripTop !== null && Math.abs(s.stripTop - s.barBottom) <= 1, `${where}, homework: problem strip did not settle below the restored header`)
      await scrollPath(page, [mid - 10, mid - 12, mid - 10, mid - 12])
      check(!(await barState(page)).hidden, `${where}, homework: jitter hid the visible header`)

      // Programmatic jumps by problem number must keep the header stable and the problem visible below the strip.
      await scrollPath(page, range(mid - 12, mid + 60))
      check((await barState(page)).hidden, `${where}, homework: header still visible before jumping to a problem`)
      await page.evaluate(() => {
        window.__flips = 0
        new MutationObserver(() => (window.__flips += 1)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-topbar'] })
      })
      const segs = page.locator('button.hw-bar__seg')
      if ((await segs.count()) > 0) {
        await segs.first().click()
        await page.waitForTimeout(1300)
        check((await page.evaluate(() => window.__flips)) === 0, `${where}, homework: jumping to a problem toggled the header`)
        const target = await page.locator('.hw-anchor').first().boundingBox()
        const st = await barState(page)
        const cover = Math.max(st.barBottom, (st.stripTop ?? 0) + 50)
        check(target && target.y >= cover - 2, `${where}, homework: jump left the problem behind the header or strip`)
      }

      // Tabbing to a header link restores the header while focused. An open menu keeps it visible. Esc closes the menu.
      await scrollPath(page, range((await barState(page)).y, (await barState(page)).y + 60))
      if ((await barState(page)).hidden) {
        await page.locator('.topbar__nav').first().focus()
        await page.waitForTimeout(260)
        s = await barState(page)
        check(!s.hidden && s.barBottom > 0, `${where}: focus in the header did not restore it`)
        await page.locator('.settings-btn').click()
        await scrollPath(page, range(s.y, s.y + 80))
        check(!(await barState(page)).hidden, `${where}: header disappeared with settings open`)
        await page.keyboard.press('Escape')
        check((await page.locator('.settings-pop').count()) === 0, `${where}: Esc did not close settings`)
      }

      // Rotation must leave no residual gap around the header or strip.
      await page.setViewportSize({ width: h, height: w })
      await page.waitForTimeout(500)
      s = await barState(page)
      if (s.stripTop !== null) {
        // The strip should stick just below the visible header or at the screen edge when the header is hidden.
        const expected = s.hidden ? 0 : s.barBottom
        check(Math.abs(s.stickTop - expected) <= 1, `${where}: after rotation the strip sticks at ${s.stickTop}px with the header ending at ${s.barBottom}`)
      }
      if (h > 700) {
        // The header stays visible at desktop widths.
        check(!s.hidden && s.barBottom > 0, `${where}: header hidden after rotating to a wide viewport`)
      }
      await page.setViewportSize({ width: w, height: h })
      await page.waitForTimeout(300)
      await scrollPath(page, [0])
      check(!(await barState(page)).hidden, `${where}: header hidden at the top of the page after rotation`)

      // Nested scrolling in the problem sheet must leave the header unchanged.
      await scrollPath(page, range(0, mid))
      await page.locator('.hw-bar__head').click()
      const sheet = page.locator('.hw-sheet__panel')
      await sheet.waitFor()
      await page.waitForTimeout(500)
      const before = (await barState(page)).hidden
      await sheet.evaluate((el) => el.scrollBy(0, 200))
      await sheet.hover()
      await page.mouse.wheel(0, -200)
      await page.waitForTimeout(300)
      check((await barState(page)).hidden === before, `${where}: scrolling inside the sheet toggled the header`)
      await page.keyboard.press('Escape')
      await context.close()
    }

  // Reduced motion hides the header without a slide transition.
  {
    const where = 'mobile header, prefers-reduced-motion'
    const context = await browser.newContext({ ...phone, reducedMotion: 'reduce' })
    const page = await newPage(context, where)
    await open(page, lessonHash(sample))
    const t = await page.evaluate(() => [getComputedStyle(document.querySelector('.topbar')).transitionDuration])
    check(t.every((d) => d.split(',').every((x) => parseFloat(x) === 0)), `${where}: header still animated (${t})`)
    await context.close()
  }

  // Desktop scrolling must leave the header visible.
  {
    const where = 'desktop header 1366×850'
    const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
    const page = await newPage(context, where)
    await open(page, lessonHash(sample))
    const { max } = await barState(page)
    await scrollPath(page, range(0, Math.min(600, max)))
    const s = await barState(page)
    check(!s.hidden && s.barBottom >= s.barH - 0.5, `${where}: header hidden`)
    await context.close()
  }
}

// ---------- run ----------
async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      /* Server still starting. */
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('Site did not start. Run npm run build first.')
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) throw new Error('Missing dist/index.html. Run npm run build first.')
  if (!sample) throw new Error('No lesson with problems in public/content to check')
  const vite = path.join(ROOT, 'node_modules/vite/bin/vite.js')
  const server = spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
  let browser
  try {
    await waitForServer()
    browser = await chromium.launch()
    const sizes = [
      { name: 'desktop', options: { viewport: { width: 1366, height: 850 } } },
      { name: 'phone', options: devices['iPhone 13'] },
    ]
    for (const device of sizes) for (const theme of ['light', 'dark']) await visitFormulas(browser, device, theme)
    for (const device of sizes) for (const theme of ['light', 'dark']) await walkPages(browser, device, theme)
    for (const scenario of [homeworkStart, mobileTopbar, solveTask, networkRecovery, storageFailure, twoTabs, toggleTheme, hideXp, printSheet, egeBlank, frictionTrainer]) {
      try {
        await scenario(browser)
      } catch (e) {
        failures.push(`${scenario.name} stopped — ${e.message.split('\n')[0]}`)
      }
    }
  } finally {
    await browser?.close()
    server.kill()
  }

  if (failures.length) {
    console.error(`\nBrowser walkthrough found ${failures.length} problems\n`)
    for (const f of failures) console.error(`  ✗ ${f}`)
    process.exit(1)
  }
  console.log(`Browser walkthrough passed (${checks} checks).`)
}

main().catch((e) => {
  console.error(`Browser walkthrough failed to start — ${e.message}`)
  process.exit(1)
})
