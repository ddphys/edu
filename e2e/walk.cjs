// Автопроход сайта: открывает собранный сайт в настоящем браузере и проверяет то, что видит человек.
// Запуск: npm run build && npm run e2e. В deploy.yml идёт после сборки — сайт с поломкой не публикуется.
//
// Что проверяется на каждой странице, на компьютере и телефоне, в светлой и тёмной теме:
//   страница открылась и показала своё содержимое; в консоли нет ошибок;
//   ничего не вылезает за экран по ширине; текст на главных кнопках читается (контраст).
// И сценарии: обложка ДЗ и оглавление задач, неверный и верный ответ на задачу, журнал попыток, переключатель темы,
// мобильная шапка при прокрутке, восстановление после сбоя связи, версия для печати, первый ученик и пробник в бланке ЕГЭ,
// серия заданий в тренажёре «Сила трения».
//
// Курсы и задачи берутся из public/content, поэтому правка контента проверки не ломает.
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium, devices } = require('playwright')

const ROOT = path.join(__dirname, '..')
const PORT = 4179
const BASE = `http://localhost:${PORT}/`

// ---------- что есть на сайте ----------
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content', file), 'utf8'))
const site = readJson('site.json')
const courses = site.courses.map((id) => ({ ...readJson(`courses/${id}/course.json`), answers: readJson(`courses/${id}/answers.json`).tasks }))
const flat = (lesson) => (lesson.tasks ?? []).flatMap((t) => (Array.isArray(t.tasks) ? t.tasks : [t]))

// Урок с задачами — для страниц урока и печати
const sample = courses.flatMap((course) => (course.lessons ?? []).map((lesson) => ({ course, lesson }))).find((x) => flat(x.lesson).length > 0)
// Задача «одно число», стоящая отдельно (не в группе): на ней проверяем ответы
const solvable = courses
  .flatMap((course) => (course.lessons ?? []).flatMap((lesson) => (lesson.tasks ?? []).map((task) => ({ course, lesson, task }))))
  .find((x) => !Array.isArray(x.task.tasks) && (x.task.type ?? 'number') === 'number' && !x.task.parts && typeof x.course.answers[x.task.id]?.answer === 'number')

// Урок с двумя такими задачами — для сценария с двумя вкладками
const single = (course) => (t) => !Array.isArray(t.tasks) && (t.type ?? 'number') === 'number' && !t.parts && typeof course.answers[t.id]?.answer === 'number'
const pair = courses
  .flatMap((course) => (course.lessons ?? []).map((lesson) => ({ course, lesson, tasks: (lesson.tasks ?? []).filter(single(course)) })))
  .find((x) => x.tasks.length >= 2)

const lessonHash = (x) => `#/course/${x.course.id}/lesson/${x.lesson.id}`

// ---------- учёт проверок ----------
const failures = []
let checks = 0
function check(ok, what) {
  checks += 1
  if (!ok) failures.push(what)
}

// ---------- помощники ----------
// Чужие адреса (видео, шрифты) подменяем пустым ответом: проверка не зависит от чужих сайтов
async function newPage(context, where) {
  const page = await context.newPage()
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }),
  )
  page.on('pageerror', (e) => failures.push(`${where}: ошибка на странице — ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && failures.push(`${where}: ошибка в консоли — ${m.text().slice(0, 200)}`))
  return page
}

async function open(page, hash) {
  await page.goto(BASE + hash)
  await page.waitForLoadState('networkidle')
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Контраст текста на главных (залитых) кнопках. Возвращает кнопки, где он ниже 4,5 : 1.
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

// ---------- обход страниц ----------
async function walkPages(browser, device, theme) {
  const where0 = `${device.name}, ${theme === 'dark' ? 'тёмная' : 'светлая'} тема`
  const context = await browser.newContext({ ...device.options, colorScheme: theme })
  let headerHeight
  const pages = [
    ['каталог', '#/', '.catalog .course-card'],
    ['страница курса', `#/course/${sample.course.id}`, '.lessons .lesson-row'],
    ['урок', lessonHash(sample), '#homework .hw-cover'],
    ['версия для печати', `${lessonHash(sample)}/print`, '.sheet-task'],
    ['старая ссылка на урок', `#/lesson/${sample.lesson.id}`, '.lesson__head h1'],
    ['несуществующий адрес', '#/course/net-takogo-kursa', '.notfound'],
    ['редактор', '#/admin', '.adm-lesson'],
    ['тренажёры', '#/trainers', '.tr-trainer'],
    ['тренажёр, уровни', '#/trainers/friction', '.tr-level'],
    ['тренажёр, задание', '#/trainers/friction/2', '.tr-task'],
    ['тренажёр, уровень «скоро»', '#/trainers/friction/5', '.tr--page'],
    ['бланк ЕГЭ', '#/ege', '.e-empty'],
    ['бланк ЕГЭ, история', '#/ege/history', '.e-nav'],
    ['бланк ЕГЭ, ученики', '#/ege/students', '.e-nav'],
  ]
  for (const [name, hash, marker] of pages) {
    const where = `${name} (${where0})`
    const page = await newPage(context, where)
    await open(page, hash)
    const shown = await page.locator(marker).first().waitFor({ timeout: 5000 }).then(() => true, () => false)
    check(shown, `${where}: страница не показала содержимое (${marker})`)
    check((await page.evaluate(() => document.documentElement.dataset.theme)) === theme, `${where}: тема не совпала с темой устройства`)
    const extra = await overflow(page)
    check(extra <= 1, `${where}: страница шире экрана на ${extra}px`)
    const low = await lowContrast(page)
    check(low.length === 0, `${where}: текст на кнопке плохо читается — ${low.join('; ')}`)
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
      check(controls.visible && !controls.overlap, `${where}: ссылки и управление в шапке не помещаются без наложения`)
      headerHeight ??= controls.height
      check(controls.height === headerHeight, `${where}: изменилась высота шапки (${headerHeight} → ${controls.height}px)`)
      check((await header.getByRole('link', { name: 'Формулы', exact: true }).getAttribute('href')) === './formuly/', `${where}: неверная ссылка на справочник`)
      if (device.options.isMobile) {
        check(await header.getByRole('link', { name: site.title, exact: true }).isVisible(), `${where}: нет ссылки на главную`)
        if (await header.locator('.topbar__title a').count() > 1)
          check(await header.locator('.topbar__title a').last().isHidden(), `${where}: название курса занимает место в шапке`)
      }
    }
    if (name === 'каталог') {
      check((await page.locator('.catalog a[href="#/course/demo"]').count()) === 0, `${where}: демо-курс остался в каталоге`)
    }
    if ((name === 'урок' || name === 'старая ссылка на урок') && !sample.lesson.videoUrl) {
      check((await page.locator('.video, iframe, video').count()) === 0, `${where}: у урока без видео показан плеер`)
    }
    if (name === 'страница курса' && !sample.course.teacher?.name?.trim()) {
      check((await page.locator('.teacher').count()) === 0, `${where}: без имени преподавателя показан пустой блок «Преподаватель»`)
    }
    if (name === 'страница курса' || name === 'урок') {
      check(await page.locator('.storage-note').isVisible(), `${where}: не видно предупреждения о хранении прогресса в браузере`)
    }
    if (device.options.isMobile && (name === 'каталог' || name === 'страница курса')) {
      check(await page.locator('.page--poster .poster').evaluate((el) => {
        const about = el.querySelector('.poster__about')
        return getComputedStyle(el).borderImageSource === 'none' &&
          (!about || el.querySelector('.poster__head').getBoundingClientRect().bottom <= about.getBoundingClientRect().top)
      }), `${where}: описание находится на цветной заливке плаката`)
    }
    await page.close()
  }
  await context.close()
}

// ---------- сценарии ----------
async function visitFormulas(browser, device, theme) {
  const where = `Формулы (${device.name}, ${theme})`
  const context = await browser.newContext({ ...device.options, colorScheme: theme })
  try {
    const page = await newPage(context, where)
    // Шрифты справочника подключены внешней таблицей стилей.
    await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ contentType: 'text/css', body: '' }))
    await open(page, `#/course/${sample.course.id}`)
    await page.getByRole('link', { name: 'Формулы', exact: true }).click()
    const sections = page.getByRole('button', { name: /Разделы/ })
    if (device.options.isMobile) {
      await sections.click()
      await page.getByRole('button', { name: /M01/ }).click()
      check((await sections.getAttribute('aria-expanded')) === 'false', `${where}: выбор открытой карточки не закрыл меню`)
      await sections.click()
    }
    await page.getByRole('button', { name: /M18/ }).click()
    await page.locator('#equation-container .term-accel').first().click()
    await page.locator('.hover-explanation.visible').waitFor()
    check(/ускорени/i.test(await page.locator('.hover-explanation').innerText()), `${where}: не показано определение ускорения`)
    await page.locator('details.example summary').click()
    check(await page.locator('.ex-work').isVisible(), `${where}: не открылось решение задачи`)
    const back = page.getByRole('link', { name: '← ddphys', exact: true })
    const bb = await back.boundingBox()
    check(bb && bb.x >= 0 && bb.y >= 0 && bb.x + bb.width <= page.viewportSize().width, `${where}: возврат на сайт не виден без открытия меню`)
    check((await overflow(page)) <= 1, `${where}: страница шире экрана`)
    await back.click()
    await page.locator('.catalog .course-card').first().waitFor()
  } finally {
    await context.close()
  }
}

async function solveTask(browser) {
  const where = 'решение задачи'
  if (!solvable) return console.log('  (нет отдельной задачи с одним числом — сценарий с ответами пропущен)')
  const context = await browser.newContext(devices['iPhone 13'])
  const page = await newPage(context, where)
  await open(page, lessonHash(solvable))
  await page.locator('.hw-cover__go').click()
  const answer = solvable.course.answers[solvable.task.id].answer
  const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })

  await card.locator('input').first().fill(String(answer + 1000))
  await card.locator('button[type=submit]').click()
  check(await card.locator('.msg').filter({ hasText: 'Неверно' }).isVisible(), `${where}: после неверного ответа нет сообщения «Неверно»`)
  check((await card.locator('.result').count()) === 0, `${where}: неверный ответ завершил задачу`)
  check((await card.locator('input').first().inputValue()) === String(answer + 1000), `${where}: после неверного ответа число стёрлось из поля`)
  const focused = await card.locator('input').first().evaluate((el) => document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length)
  check(focused, `${where}: после неверного ответа фокус не вернулся в поле с выделенным текстом`)

  await card.locator('input').first().fill(String(answer).replace('.', ','))
  await card.locator('button[type=submit]').click()
  check(await card.locator('.result--ok').isVisible(), `${where}: верный ответ не засчитан`)
  check(/^[1-9]\d* XP/.test((await page.locator('.xp').textContent()).trim()), `${where}: XP в шапке не выросли`)

  const events = await page.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events)
  check(events.length === 2 && events[0].kind === 'wrong' && events[0].input[0] === String(answer + 1000) && events[1].kind === 'correct', `${where}: в журнал попыток не попали неверный и верный ответ`)

  await page.reload()
  await page.waitForLoadState('networkidle')
  check(await page.locator('.hw-cover__item.is-correct').first().isVisible(), `${where}: после перезагрузки на обложке ДЗ решённая задача не отмечена`)
  check(/^Продолжить ДЗ/.test((await page.locator('.hw-cover__go').textContent()).trim()), `${where}: после перезагрузки на обложке нет кнопки «Продолжить ДЗ»`)
  await page.locator('.hw-cover__go').click()
  const marked = await page.locator('.task-row__mark.is-ok').first().waitFor({ timeout: 3000 }).then(() => true, () => false)
  check(marked, `${where}: после перезагрузки решённая задача не отмечена`)
  await context.close()
}

// Сбой записи (D01): браузер не даёт писать прогресс и данные бланка. Ответ засчитан в этой вкладке,
// но страница не делает вид, что всё сохранено: видно предупреждение с повтором и копией.
async function storageFailure(browser) {
  const where = 'сбой записи'
  if (!solvable) return console.log('  (нет отдельной задачи с одним числом — сценарий сбоя записи пропущен)')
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
  check((await page.locator('.save-alert').count()) === 0, `${where}: предупреждение видно до первой записи`)
  const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })
  await card.locator('input').first().fill(String(solvable.course.answers[solvable.task.id].answer).replace('.', ','))
  await card.locator('button[type=submit]').click()
  check(await card.locator('.result--ok').isVisible(), `${where}: верный ответ не засчитан в этой вкладке`)
  const alert = page.locator('.save-alert')
  check(await alert.waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: нет предупреждения, что прогресс не сохранился`)
  check(await alert.getByRole('button', { name: 'Скачать копию' }).isVisible(), `${where}: в предупреждении нет кнопки «Скачать копию»`)
  await alert.getByRole('button', { name: 'Повторить сохранение' }).click()
  check(await alert.filter({ hasText: 'Повторить не получилось' }).waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: повтор при сбое не сообщил о неудаче`)

  await open(page, '#/ege')
  await page.getByRole('button', { name: '+ Ученик' }).click()
  await page.getByPlaceholder('Например, Алина К.').fill('Проверка')
  await page.getByRole('button', { name: 'Сохранить' }).click()
  const state = (await page.locator('.e-savestate').textContent()).trim()
  check(state !== 'сохранено', `${where}: бланк пишет «сохранено», хотя браузер отказал в записи`)
  await context.close()
}

// Две вкладки (D02): в каждой решена своя задача. После перезагрузки решены обе,
// а вторая вкладка сразу видит задачу, решённую в первой.
async function twoTabs(browser) {
  const where = 'две вкладки'
  if (!pair) return console.log('  (нет двух отдельных задач с одним числом в уроке — сценарий двух вкладок пропущен)')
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
  // B не перезагружали: задача из A должна стать решённой и там
  const synced = await b
    .locator('.card', { has: b.locator(`#f-${first.id}`) })
    .locator('.result--ok')
    .waitFor({ timeout: 3000 })
    .then(() => true, () => false)
  check(synced, `${where}: вторая вкладка не увидела задачу, решённую в первой`)
  await solve(b, second)
  await a.reload()
  await a.waitForLoadState('networkidle')
  const tasks = await a.evaluate(() => JSON.parse(localStorage.getItem('edu-progress-v2') ?? '{}').courses)
  const saved = tasks?.[pair.course.id]?.tasks ?? {}
  check(saved[first.id]?.status === 'correct' && saved[second.id]?.status === 'correct', `${where}: после перезагрузки сохранена не каждая из двух задач`)
  const events = await a.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events)
  check(events.filter((e) => e.kind === 'correct').length === 2, `${where}: в журнале не по одному «верно» на задачу`)
  await context.close()
}

// Сбой связи (P01): запрос обрывается, ученик нажимает ещё раз — без перезагрузки страницы.
// Сообщения консоли об оборванных запросах здесь ожидаемы, поэтому ловим только ошибки страницы.
async function networkRecovery(browser) {
  const quietPage = async (context, where) => {
    const page = await context.newPage()
    await page.route((url) => url.hostname !== 'localhost', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }))
    page.on('pageerror', (e) => failures.push(`${where}: ошибка на странице — ${e.message}`))
    return page
  }

  // 1. Первый запрос ответов оборван: введённое число остаётся, вторая отправка проходит, зачёт один
  if (solvable) {
    const where = 'сбой связи при ответе'
    const context = await browser.newContext(devices['iPhone 13'])
    const page = await quietPage(context, where)
    // Связи нет и при открытии урока (предзагрузка подсказок), и при первой отправке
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
    check(failedMsg, `${where}: при обрыве нет сообщения о связи`)
    check((await card.locator('input').first().inputValue()) === answer, `${where}: после сбоя введённое число стёрлось`)
    const before = requests
    down = false
    await card.locator('button[type=submit]').click()
    check(requests > before, `${where}: повторная отправка не запросила ответы заново`)
    check(await card.locator('.result--ok').waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: повторная отправка без перезагрузки не засчитала ответ`)
    const events = await page.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events)
    check(events.filter((e) => e.kind === 'correct').length === 1, `${where}: зачёт записан не один раз`)
    await context.close()
  }

  // 2. Недоступен индекс сайта: тренажёр всё равно открывается, на главной есть «Повторить»
  {
    const where = 'недоступный индекс'
    const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
    const page = await quietPage(context, where)
    let down = true
    await page.route('**/content/site.json*', (route) => (down ? route.fulfill({ status: 503, body: '' }) : route.continue()))
    await open(page, '#/trainers/friction/1')
    check(await page.locator('.tr-task').waitFor({ timeout: 5000 }).then(() => true, () => false), `${where}: тренажёр не открылся`)
    await open(page, '#/')
    const retry = page.getByRole('button', { name: 'Повторить' })
    check(await retry.isVisible(), `${where}: нет кнопки «Повторить»`)
    down = false
    await retry.click()
    check(await page.locator('.catalog').waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: «Повторить» не загрузил каталог без перезагрузки`)
    await context.close()
  }

  // 3. Недоступен один курс: каталог открывается, о сбое сказано, тренажёр работает
  {
    const where = 'недоступный курс'
    const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
    const page = await quietPage(context, where)
    let down = true
    await page.route(`**/courses/${sample.course.id}/course.json*`, (route) => (down ? route.abort('internetdisconnected') : route.continue()))
    await open(page, '#/')
    check(await page.locator('.poster').first().isVisible(), `${where}: главная не открылась`)
    check(await page.locator('.msg').filter({ hasText: 'не загрузил' }).isVisible(), `${where}: нет сообщения о незагруженном курсе`)
    await open(page, `#/course/${sample.course.id}`)
    check(await page.getByRole('heading', { name: 'Курс не загрузился' }).isVisible(), `${where}: вместо сообщения о сбое — «не найден»`)
    down = false
    await page.getByRole('button', { name: 'Повторить' }).click()
    check(await page.locator('.notfound').waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false), `${where}: «Повторить» не открыл курс`)
    await context.close()
  }
}

// Домашнее задание: обложка с объёмом и кнопкой «Приступить», после неё — задачи со списком
// (колонка на компьютере, полоса сегментов и шторка на телефоне), зелёные полосы прогресса,
// кнопки возврата к списку уроков вверху и внизу.
async function homeworkStart(browser) {
  const tasks = flat(sample.lesson)
  const variants = [
    ['компьютер', { viewport: { width: 1366, height: 850 } }, 'light', '.hw-toc', '.hw-toc__item'],
    ['телефон', devices['iPhone 13'], 'dark', '.hw-bar', '.hw-bar__seg'],
  ]
  for (const [name, options, theme, navBox, navItem] of variants) {
    const where = `обложка ДЗ (${name}, ${theme === 'dark' ? 'тёмная' : 'светлая'} тема)`
    const context = await browser.newContext({ ...options, colorScheme: theme })
    const page = await newPage(context, where)
    await open(page, lessonHash(sample))
    const go = page.locator('.hw-cover__go')
    await go.waitFor()
    check((await page.locator('#homework .task').count()) === 0, `${where}: задачи видны до «Приступить к ДЗ»`)
    check((await page.locator('.hw-cover__item').count()) === tasks.length, `${where}: на обложке не все задачи урока (${tasks.length})`)
    check((await go.textContent()).includes('Приступить к ДЗ'), `${where}: на кнопке нет «Приступить к ДЗ»`)
    check((await page.locator('.hw-cover__sum').textContent()).includes(`${tasks.length} задач`), `${where}: в сводке не указано число задач`)
    const box = await go.boundingBox()
    if (name === 'телефон') check(box && box.width >= page.viewportSize().width - 80, `${where}: кнопка «Приступить» не во всю ширину`)

    // Наверху — заметная кнопка «Все уроки», в неё легко попасть пальцем
    const back = page.locator('.poster__back')
    const bb = await back.boundingBox()
    check(bb && bb.height >= 36 && bb.width >= 80, `${where}: кнопка «Все уроки» в шапке слишком мелкая`)

    // Группы задач — без вкладок-номеров внутри: все задачи группы видны подряд
    await go.scrollIntoViewIfNeeded()
    const y0 = await page.evaluate(() => scrollY)
    await go.click()
    await page.locator('#homework .task').first().waitFor()
    check((await page.locator('#homework .steps, #homework [role=tab]').count()) === 0, `${where}: внутри группы задач остались вкладки-номера`)
    check((await page.locator('.hw-cover').count()) === 0, `${where}: обложка не убралась после «Приступить»`)
    check(await page.locator(navBox).isVisible(), `${where}: не видно оглавления задач (${navBox})`)
    check(await page.locator(name === 'телефон' ? '.hw-toc' : '.hw-bar').isHidden(), `${where}: показаны и колонка, и полоса задач`)
    check((await page.locator(navItem).count()) === tasks.length, `${where}: в оглавлении не все задачи`)
    // Экран не прыгает: первая задача проявляется на месте обложки, на виду и не под шапкой
    await page.waitForTimeout(900)
    const first = await page.locator('.hw-anchor').first().boundingBox()
    const covered = await page.evaluate((sel) => Math.max(...[...document.querySelectorAll(`.topbar, ${sel}`)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'sticky').map((e) => e.getBoundingClientRect().bottom)), navBox === '.hw-bar' ? '.hw-bar' : '.topbar')
    const vh = page.viewportSize().height
    check(first && first.y >= covered - 2 && first.y < vh * 0.6, `${where}: после «Приступить» первая задача не на виду (y=${first?.y}, шапка до ${covered})`)
    const moved = Math.abs((await page.evaluate(() => scrollY)) - y0)
    // Допустим только маленький плавный сдвиг — чтобы задача не пряталась под полосой сегментов
    check(moved <= 60, `${where}: после «Приступить» экран прыгнул на ${moved}px`)
    // Полосы прогресса: в шапке урока и в списке задач
    check((await page.locator('.poster [role=progressbar]').count()) > 0, `${where}: в шапке урока нет полосы прогресса`)

    // Щелчок по последнему пункту — прокрутка к последней задаче, пункт становится текущим
    await page.locator(navItem).last().click()
    await page.waitForTimeout(1200)
    check((await page.locator(`${navItem}[aria-current]`).getAttribute('data-n')) === String(tasks.length), `${where}: последняя задача не стала текущей в списке`)
    if (name === 'телефон') {
      // Подпись над сегментами открывает шторку со списком; щелчок по задаче закрывает её и ведёт к задаче
      await page.locator('.hw-bar__head').click()
      const sheet = page.locator('.hw-sheet')
      await sheet.waitFor()
      check((await sheet.locator('.hw-toc__item').count()) === tasks.length, `${where}: в шторке не все задачи`)
      await sheet.locator('.hw-toc__item').nth(1).click()
      await sheet.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {})
      check((await sheet.count()) === 0, `${where}: шторка не закрылась после выбора задачи`)
      await page.waitForTimeout(1200)
      check((await page.locator(`${navItem}[aria-current]`).getAttribute('data-n')) === '2', `${where}: выбор в шторке не привёл к задаче 2`)
    }
    check((await overflow(page)) <= 1, `${where}: страница шире экрана`)

    // Внизу — «К списку уроков»
    const list = page.locator('.lesson-nav__list')
    check((await list.getAttribute('href')) === `#/course/${sample.course.id}`, `${where}: внизу нет кнопки «К списку уроков»`)

    // «Продолжить ДЗ» (ДЗ уже начато) — тоже без скачка: решённые задачи свёрнуты, нужная на виду
    await page.reload()
    await page.waitForLoadState('networkidle')
    const cont = page.locator('.hw-cover__go')
    check((await cont.textContent()).startsWith('Продолжить ДЗ'), `${where}: при повторном заходе нет «Продолжить ДЗ»`)
    await page.evaluate(() => { const b = document.querySelector('.hw-cover__go').getBoundingClientRect(); window.scrollBy(0, b.bottom - innerHeight + 40) })
    await page.waitForTimeout(200)
    const y1 = await page.evaluate(() => scrollY)
    await cont.click()
    await page.waitForTimeout(1500)
    const moved2 = Math.abs((await page.evaluate(() => scrollY)) - y1)
    check(moved2 <= 60, `${where}: после «Продолжить» экран прыгнул на ${moved2}px`)

    // Щелчок по задаче в списке на обложке сразу открывает именно её
    await page.reload()
    await page.waitForLoadState('networkidle')
    await page.locator('.hw-cover__pick').nth(1).click()
    await page.locator('#homework .task').first().waitFor()
    await page.waitForTimeout(1200)
    check((await page.locator(`${navItem}[aria-current]`).getAttribute('data-n')) === '2', `${where}: щелчок по задаче 2 на обложке не открыл её`)
    await context.close()
  }

  // Много задач (больше 10): сегменты на телефоне слишком узкие для пальца — вся полоса открывает список
  {
    const where = 'много задач (телефон)'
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
    check((await page.locator('.hw-bar__seg').count()) === 20, `${where}: в полосе не 20 сегментов`)
    check((await page.locator('button.hw-bar__seg').count()) === 0, `${where}: при 20 задачах сегменты остались отдельными кнопками`)
    await page.locator('.hw-bar__segs').click()
    check(await page.locator('.hw-sheet').waitFor({ timeout: 2000 }).then(() => true, () => false), `${where}: нажатие на полосу не открыло список задач`)
    check((await overflow(page)) <= 1, `${where}: страница шире экрана`)
    await context.close()
  }

  // Урок без задач — как раньше: ни обложки, ни оглавления
  const where = 'урок без задач'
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
  check((await page.locator('#homework, .hw-cover, .hw-toc, .hw-bar').count()) === 0, `${where}: появились обложка ДЗ или оглавление`)
  await context.close()
}

async function toggleTheme(browser) {
  const where = 'переключатель темы'
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  const page = await newPage(context, where)
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
  await open(page, '#/')
  check((await theme()) === 'light', `${where}: на светлом устройстве сайт не светлый`)
  await page.locator('.theme-btn').click()
  check((await theme()) === 'dark', `${where}: кнопка не включила тёмную тему`)
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  check(bg !== 'rgb(246, 247, 251)', `${where}: фон страницы не потемнел`)
  await page.reload()
  check((await theme()) === 'dark', `${where}: выбор темы не сохранился после перезагрузки`)
  await open(page, '#/admin')
  await page.locator('.adm-top .theme-btn').waitFor()
  check((await theme()) === 'dark', `${where}: редактор не подхватил выбранную тему`)
  await page.locator('.adm-top .theme-btn').click()
  check((await theme()) === 'light', `${where}: кнопка в редакторе не вернула светлую тему`)
  await context.close()
}

async function hideXp(browser) {
  if (!solvable) return console.log('  (нет отдельной задачи с одним числом — сценарий скрытия XP пропущен)')
  const variants = [
    ['компьютер', { viewport: { width: 1366, height: 850 } }, 'light'],
    ['компьютер', { viewport: { width: 1366, height: 850 } }, 'dark'],
    ['телефон', devices['iPhone 13'], 'light'],
    ['телефон', devices['iPhone 13'], 'dark'],
  ]
  for (const [name, options, theme] of variants) {
    const where = `скрытие XP (${name}, ${theme === 'dark' ? 'тёмная' : 'светлая'} тема)`
    const context = await browser.newContext({ ...options, colorScheme: theme })
    const page = await newPage(context, where)
    await open(page, lessonHash(solvable))
    await page.locator('.hw-cover__go').waitFor()
    check(await page.locator('.xp').isVisible(), `${where}: изначально кнопка XP не видна`)
    check(await page.locator('.settings-btn').isVisible(), `${where}: нет кнопки «Настройки» в шапке`)
    check((await overflow(page)) <= 1, `${where}: шапка с кнопкой «Настройки» шире экрана`)

    await page.locator('.settings-btn').click()
    await page.locator('.settings-pop').waitFor()
    check((await overflow(page)) <= 1, `${where}: окно настроек вылезает за экран`)
    await page.getByLabel('Скрывать XP').check()
    // Повторное нажатие на кнопку закрывает панель настроек
    await page.locator('.settings-btn').click()
    check((await page.locator('.settings-pop').count()) === 0, `${where}: повторное нажатие не закрыло настройки`)
    check((await page.locator('.xp').count()) === 0, `${where}: кнопка XP не исчезла`)
    check(!/\bXP\b/i.test(await page.locator('body').innerText()), `${where}: на странице урока остался текст XP`)

    await page.locator('.hw-cover__go').click()
    await page.locator('#homework .task').first().waitFor()
    check((await page.locator('.xp-pill').count()) === 0, `${where}: у задачи осталась плашка цены XP`)
    check(!/\bXP\b/i.test(await page.locator('body').innerText()), `${where}: среди задач остался текст XP`)

    const answer = solvable.course.answers[solvable.task.id].answer
    const card = page.locator('.card', { has: page.locator(`#f-${solvable.task.id}`) })
    await card.locator('input').first().fill(String(answer + 1000))
    await card.locator('button[type=submit]').click()
    const msg = card.locator('.msg').filter({ hasText: 'Неверно' })
    check(await msg.isVisible(), `${where}: после неверного ответа нет сообщения «Неверно»`)
    const msgText = (await msg.innerText()).trim()
    check(!/XP|−\d+/i.test(msgText), `${where}: после неверного ответа показан штраф XP («${msgText}»)`)
    check((await overflow(page)) <= 1, `${where}: страница шире экрана`)

    // Перезагрузка: настройка сохраняется
    await page.reload()
    await page.waitForLoadState('networkidle')
    await page.locator('.hw-cover__go').waitFor()
    check((await page.locator('.xp').count()) === 0, `${where}: после перезагрузки XP снова показались`)
    check(!/\bXP\b/i.test(await page.locator('body').innerText()), `${where}: после перезагрузки на уроке появился текст XP`)

    // Выключение: XP возвращаются, закрытие щелчком мимо
    await page.locator('.settings-btn').click()
    await page.locator('.settings-pop').waitFor()
    check(await page.getByLabel('Скрывать XP').isChecked(), `${where}: флажок не отмечен после перезагрузки`)
    await page.getByLabel('Скрывать XP').uncheck()
    await page.locator('.hw-cover__title').click()
    check((await page.locator('.settings-pop').count()) === 0, `${where}: щелчок мимо не закрыл настройки`)
    check(await page.locator('.xp').isVisible(), `${where}: после выключения «Скрывать XP» кнопка XP не вернулась`)
    await context.close()
  }
}

async function printSheet(browser) {
  const where = 'версия для печати'
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })
  const page = await newPage(context, where)
  await open(page, lessonHash(sample))
  await page.locator('.hw-cover__print').click()
  await page.locator('.sheet-task').first().waitFor()
  const tasks = flat(sample.lesson)
  check((await page.locator('.sheet-task').count()) === tasks.length, `${where}: на листе не все задачи урока (${tasks.length})`)
  check((await page.locator('.sheet input, .sheet .hint, .sheet .solution').count()) === 0, `${where}: на лист попали поля ответа, подсказки или разборы`)
  await page.emulateMedia({ media: 'print' })
  check(await page.locator('.topbar').isHidden(), `${where}: на бумагу попадает шапка сайта`)
  check(await page.locator('.sheet__bar').isHidden(), `${where}: на бумагу попадает кнопка «Напечатать»`)
  const paper = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.sheet__paper')).backgroundColor])
  check(paper.every((c) => c === 'rgb(255, 255, 255)'), `${where}: в тёмной теме лист печатается не на белом (${paper.join(', ')})`)
  await context.close()
}

async function egeBlank(browser) {
  const where = 'бланк ЕГЭ'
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
  check((await page.locator('.e-row').count()) === 26, `${where}: в пробнике не 26 заданий`)
  await page.locator('.e-row').first().locator('.e-pt').last().click()
  // Число в итоге меняется плавно — ждём, пока дойдёт
  const total = page.locator('.e-prim b').filter({ hasText: /^\s*1 из 45\s*$/ })
  check(await total.waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: балл за задание не попал в итог`)
  const low = await lowContrast(page)
  check(low.length === 0, `${where}: текст на кнопке плохо читается — ${low.join('; ')}`)
  await context.close()
}

// Тренажёр «Сила трения»: из шапки до карты уровней, серия из 10 заданий с ошибками и верными ответами.
// Верный ответ сценарий берёт из кода тренажёра (src/trainers/friction/instance.js) по номеру задания,
// который страница пишет в data-task: так он не зависит от случайного порядка заданий.
async function frictionTrainer(browser) {
  const mod = await import(pathToFileURL(path.join(ROOT, 'src/trainers/friction/instance.js')).href)
  const { TYPES, dirOptions, instanceOf, needsDirection } = mod
  const variants = [
    ['телефон', devices['iPhone 13'], 'light'],
    ['компьютер', { viewport: { width: 1366, height: 850 } }, 'dark'],
  ]
  for (const [name, options, theme] of variants) {
    const where = `тренажёр «Сила трения» (${name}, ${theme === 'dark' ? 'тёмная' : 'светлая'} тема)`
    const context = await browser.newContext({ ...options, colorScheme: theme })
    const page = await newPage(context, where)
    const hosts = new Set()
    page.on('request', (r) => hosts.add(new URL(r.url()).hostname))
    const noOverflow = async (when) => check((await overflow(page)) <= 1, `${where}: ${when} — страница шире экрана`)
    const text = (selector) => page.locator(selector).first().innerText()

    // Кнопка «Тренажёры» в шапке: видна и целиком помещается на экране
    await open(page, '#/')
    const nav = page.getByRole('link', { name: 'Тренажёры', exact: true })
    check(await nav.isVisible(), `${where}: в шапке нет кнопки «Тренажёры»`)
    const box = await nav.boundingBox()
    const width = page.viewportSize().width
    check(box && box.x >= 0 && box.x + box.width <= width, `${where}: кнопка «Тренажёры» не помещается в шапку`)
    await nav.click()
    await page.locator('.tr-trainer').waitFor()
    await noOverflow('список тренажёров')
    await page.locator('.tr-trainer').click()
    await page.locator('.tr-level').first().waitFor()
    check((await page.locator('.tr-level').count()) === 7, `${where}: на карте не 7 уровней`)
    check((await page.locator('a.tr-level').count()) === 2, `${where}: открыты не два уровня`)
    check((await page.locator('.tr-level.is-soon').filter({ hasText: 'скоро' }).count()) === 5, `${where}: уровни 3–7 без пометки «скоро»`)
    await page.locator('a.tr-level').first().click()
    await page.locator('.tr-task').waitFor()

    const slot = async () => {
      const el = page.locator('.tr-task')
      return instanceOf({ id: await el.getAttribute('data-task'), mirror: (await el.getAttribute('data-mirror')) === '1', variant: Number(await el.getAttribute('data-variant')) })
    }
    const opt = (i) => page.locator('.tr-opts .tr-opt').nth(i)
    check((await text('.tr-score')).replace(/\s+/g, ' ') === '✓ 0 из 0', `${where}: счётчик в начале серии не «✓ 0 из 0»`)

    const seen = []
    let wrongs = 0
    for (let n = 0; n < 12 && (await page.locator('.tr-sum').count()) === 0; n++) {
      const inst = await slot()
      seen.push(inst.id)
      const typeIndex = TYPES.findIndex((t) => t.code === inst.type)
      if (n === 0) {
        // Неверный тип: сразу карточка разбора, верный вариант подсвечен, на рисунке стрелка трения
        const wrong = TYPES.findIndex((t) => t.code !== inst.type)
        await opt(wrong).click()
        await page.locator('.tr-sheet--bad').waitFor()
        wrongs += 1
        check((await text('.tr-sheet h3')).startsWith('Не совсем'), `${where}: нет заголовка «Не совсем» после ошибки`)
        check((await page.locator('.tr-opt.is-ok').count()) === 1 && (await opt(typeIndex).getAttribute('class')).includes('is-ok'), `${where}: верный тип не подсвечен`)
        check((await page.locator('.tr-task .tr-fric').count()) === (needsDirection(inst.type) ? 1 : 0), `${where}: стрелка трения на рисунке после ошибки`)
        check((await page.locator('.tr-steps').count()) === 0, `${where}: шаги разбора раскрыты до «Не понял»`)
        await page.getByRole('button', { name: 'Не понял' }).click()
        check((await page.locator('.tr-steps li').count()) === 4, `${where}: «Не понял» не раскрыл разбор по шагам`)
        await noOverflow('разбор после ошибки')
        check((await lowContrast(page)).length === 0, `${where}: текст на кнопке плохо читается`)
        await page.locator('.tr-btn--pri').click()
      } else if (n === 2 && needsDirection(inst.type)) {
        // Тип верный, направление — нет
        await opt(typeIndex).click()
        await page.locator('.tr-q small', { hasText: 'Шаг 2 из 2' }).waitFor()
        const options = dirOptions(inst)
        const wrong = options.findIndex((o) => o.code !== inst.dir)
        await opt(wrong).click()
        await page.locator('.tr-sheet--bad').waitFor()
        wrongs += 1
        check((await page.locator('.tr-task .tr-fric').count()) === 1, `${where}: после неверного направления нет стрелки трения`)
        await page.locator('.tr-btn--pri').click()
      } else {
        await opt(typeIndex).click()
        if (needsDirection(inst.type)) {
          await page.locator('.tr-q small', { hasText: 'Шаг 2 из 2' }).waitFor()
          await opt(dirOptions(inst).findIndex((o) => o.code === inst.dir)).click()
        }
        await page.locator('.tr-sheet--ok').waitFor()
        check((await text('.tr-sheet h3')) === 'Верно', `${where}: после верного ответа нет «Верно»`)
        if (n === 1) {
          // Разбор после верного ответа — по желанию
          check((await page.locator('.tr-task .tr-fric').count()) === 0, `${where}: стрелка трения видна до разбора`)
          await page.getByRole('button', { name: 'Показать разбор' }).click()
          check((await page.locator('.tr-steps li').count()) === 4, `${where}: «Показать разбор» не раскрыл шаги`)
          await noOverflow('разбор после верного ответа')
        }
        await page.locator('.tr-btn--pri').click()
      }
      await page.waitForTimeout(30)
    }

    await page.locator('.tr-sum').waitFor({ timeout: 3000 })
    const total = 10 - wrongs
    check((await text('.tr-sum__score')).replace(/\s+/g, ' ') === `✓ ${total} из 10`, `${where}: итог серии не «✓ ${total} из 10» (ошибок было ${wrongs})`)
    check(seen.length === 10, `${where}: в серии ${seen.length} заданий, а не 10`)
    check(seen.slice(1).includes(seen[0]), `${where}: ситуация с ошибкой не повторилась в серии`)
    check((await page.getByRole('button', { name: 'Ещё серия' }).count()) === 1 && (await page.locator('.tr-btn--link').filter({ hasText: 'К уровням' }).count()) === 1, `${where}: в итоге нет кнопок «Ещё серия» и «К уровням»`)
    await noOverflow('итог серии')
    check((await lowContrast(page)).length === 0, `${where}: текст на кнопке итога плохо читается`)

    const events = await page.evaluate(() => JSON.parse(localStorage.getItem('edu-attempts-v1') ?? '{"events":[]}').events.filter((e) => e.course === 'trainer-friction'))
    check(events.length === 10 && events.filter((e) => e.kind === 'wrong').length === wrongs && events[0].kind === 'wrong' && events[0].task === seen[0], `${where}: в журнал попыток не попали ответы серии (${events.length})`)

    // Шрифты тренажёра — с самого сайта, без запросов к другим адресам
    const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))
    check(fonts.includes('Manrope'), `${where}: шрифт Manrope не загрузился`)
    check(fonts.some((f) => f.startsWith('STIX')), `${where}: шрифт STIX Two Text не загрузился`)
    const foreign = [...hosts].filter((h) => h && h !== 'localhost')
    check(foreign.length === 0, `${where}: тренажёр обращается к чужим адресам: ${foreign.join(', ')}`)

    await page.getByRole('button', { name: 'Ещё серия' }).click()
    await page.locator('.tr-task').waitFor()
    check((await text('.tr-score')).replace(/\s+/g, ' ') === '✓ 0 из 0', `${where}: «Ещё серия» не начала новую серию`)
    await page.locator('.tr-x').click()
    await page.locator('.tr-levels').waitFor()
    await context.close()
  }
}

// Мобильная шапка при прокрутке (U01, матрица в docs/review/BACKLOG.md): уходит после прокрутки вниз,
// возвращается от короткого движения вверх, не реагирует на дрожание, программные переходы и вложенную прокрутку.
// Прокрутка по шагам с ожиданием кадров — как палец, который ведёт страницу
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (k) => (k ? requestAnimationFrame(() => f(k - 1)) : r()); f(n) }), n)
async function scrollPath(page, points) {
  for (const y of points) {
    await page.evaluate((y) => window.scrollTo(0, y), y)
    await frames(page)
  }
  await page.waitForTimeout(260) // сдвиг шапки длится 0,2 с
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
      const where = `мобильная шапка ${w}×${h} (${theme === 'dark' ? 'тёмная' : 'светлая'} тема)`
      const context = await browser.newContext({ ...phone, viewport: { width: w, height: h }, colorScheme: theme })
      const page = await newPage(context, where)

      // Обычная страница — урок до начала ДЗ, затем тренажёр (карта уровней)
      for (const [label, hash] of [['урок', lessonHash(sample)], ['тренажёр', '#/trainers/friction']]) {
        await open(page, hash)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        const s0 = await barState(page)
        if (s0.max < 320) continue // страница короче проверки — на этом экране прокручивать нечего
        const anchor = () => page.evaluate(() => { const el = document.querySelector('h1, .tr-level'); return el.getBoundingClientRect().top + scrollY })
        const a0 = await anchor()
        check(!s0.hidden && s0.barBottom > 0, `${where}, ${label}: в начале страницы шапка не видна`)
        await scrollPath(page, range(0, 280))
        const s1 = await barState(page)
        check(s1.hidden && s1.barBottom <= 0.5, `${where}, ${label}: после 280 px вниз шапка не ушла (низ ${s1.barBottom})`)
        check(Math.abs((await anchor()) - a0) < 1, `${where}, ${label}: текст сдвинулся, когда шапка ушла`)
        await scrollPath(page, range(280, 0))
        check(!(await barState(page)).hidden, `${where}, ${label}: в начале страницы шапка не вернулась`)
      }

      // ДЗ: полоса задач занимает место шапки без просвета, дрожание не переключает, 12–18 px вверх — возвращают
      await open(page, lessonHash(sample))
      await page.locator('.hw-cover__go').click()
      await page.locator('#homework .task').first().waitFor()
      await page.waitForTimeout(1300)
      await scrollPath(page, [0])
      const { max } = await barState(page)
      const mid = Math.max(320, Math.round(max / 2))
      if (max < 340) {
        failures.push(`${where}: ДЗ короче ${340} px — проверить шапку в ДЗ не на чем`)
        await context.close()
        continue
      }
      await scrollPath(page, range(0, 280))
      let s = await barState(page)
      check(s.hidden && s.barBottom <= 0.5, `${where}, ДЗ: после 280 px вниз шапка не ушла`)
      await scrollPath(page, range(280, mid))
      s = await barState(page)
      check(s.hidden && s.stripTop !== null && Math.abs(s.stripTop) <= 0.5, `${where}, ДЗ: между краем экрана и полосой задач просвет ${s.stripTop}px`)
      await scrollPath(page, [mid + 2, mid, mid + 2, mid, mid - 2, mid, mid + 2])
      check((await barState(page)).hidden, `${where}, ДЗ: дрожание ±2 px вернуло шапку`)
      await scrollPath(page, range(mid + 2, mid - 12, 3))
      s = await barState(page)
      check(!s.hidden && s.barBottom >= s.barH - 0.5, `${where}, ДЗ: 14 px вверх не вернули шапку целиком`)
      check(s.stripTop !== null && Math.abs(s.stripTop - s.barBottom) <= 1, `${where}, ДЗ: полоса задач не встала под вернувшейся шапкой`)
      await scrollPath(page, [mid - 10, mid - 12, mid - 10, mid - 12])
      check(!(await barState(page)).hidden, `${where}, ДЗ: дрожание у видимой шапки спрятало её`)

      // Переход по номеру задачи — программная прокрутка: шапка не мигает, задача видна под полосой
      await scrollPath(page, range(mid - 12, mid + 60))
      check((await barState(page)).hidden, `${where}, ДЗ: шапка не ушла перед переходом по номеру`)
      await page.evaluate(() => {
        window.__flips = 0
        new MutationObserver(() => (window.__flips += 1)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-topbar'] })
      })
      const segs = page.locator('button.hw-bar__seg')
      if ((await segs.count()) > 0) {
        await segs.first().click()
        await page.waitForTimeout(1300)
        check((await page.evaluate(() => window.__flips)) === 0, `${where}, ДЗ: переход к задаче переключил шапку`)
        const target = await page.locator('.hw-anchor').first().boundingBox()
        const st = await barState(page)
        const cover = Math.max(st.barBottom, (st.stripTop ?? 0) + 50)
        check(target && target.y >= cover - 2, `${where}, ДЗ: задача после перехода под шапкой или полосой`)
      }

      // Tab на ссылку шапки возвращает её, пока фокус там; меню держит шапку открытой, Esc закрывает
      await scrollPath(page, range((await barState(page)).y, (await barState(page)).y + 60))
      if ((await barState(page)).hidden) {
        await page.locator('.topbar__nav').first().focus()
        await page.waitForTimeout(260)
        s = await barState(page)
        check(!s.hidden && s.barBottom > 0, `${where}: фокус в шапке не вернул её`)
        await page.locator('.settings-btn').click()
        await scrollPath(page, range(s.y, s.y + 80))
        check(!(await barState(page)).hidden, `${where}: шапка ушла при открытых настройках`)
        await page.keyboard.press('Escape')
        check((await page.locator('.settings-pop').count()) === 0, `${where}: Esc не закрыл настройки`)
      }

      // Поворот: после смены ориентации у шапки и полосы нет остаточного отступа
      await page.setViewportSize({ width: h, height: w })
      await page.waitForTimeout(500)
      s = await barState(page)
      if (s.stripTop !== null) {
        // Липкая полоса встаёт ровно под видимую шапку или к краю экрана, когда шапка ушла
        const expected = s.hidden ? 0 : s.barBottom
        check(Math.abs(s.stickTop - expected) <= 1, `${where}: после поворота полоса задач прилипает на ${s.stickTop}px при шапке до ${s.barBottom}`)
      }
      if (h > 700) {
        // На ширине компьютера шапка не прячется
        check(!s.hidden && s.barBottom > 0, `${where}: после поворота на широкий экран шапка спрятана`)
      }
      await page.setViewportSize({ width: w, height: h })
      await page.waitForTimeout(300)
      await scrollPath(page, [0])
      check(!(await barState(page)).hidden, `${where}: после поворота в начале страницы шапка не видна`)

      // Вложенная прокрутка: список задач в шторке не двигает шапку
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
      check((await barState(page)).hidden === before, `${where}: прокрутка в шторке переключила шапку`)
      await page.keyboard.press('Escape')
      await context.close()
    }

  // Запрет анимации: шапка уходит без анимированного сдвига
  {
    const where = 'мобильная шапка, prefers-reduced-motion'
    const context = await browser.newContext({ ...phone, reducedMotion: 'reduce' })
    const page = await newPage(context, where)
    await open(page, lessonHash(sample))
    const t = await page.evaluate(() => [getComputedStyle(document.querySelector('.topbar')).transitionDuration])
    check(t.every((d) => d.split(',').every((x) => parseFloat(x) === 0)), `${where}: у шапки осталась анимация (${t})`)
    await context.close()
  }

  // Компьютер: шапка на месте при любой прокрутке
  {
    const where = 'шапка на компьютере 1366×850'
    const context = await browser.newContext({ viewport: { width: 1366, height: 850 } })
    const page = await newPage(context, where)
    await open(page, lessonHash(sample))
    const { max } = await barState(page)
    await scrollPath(page, range(0, Math.min(600, max)))
    const s = await barState(page)
    check(!s.hidden && s.barBottom >= s.barH - 0.5, `${where}: шапка спряталась`)
    await context.close()
  }
}

// ---------- запуск ----------
async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      /* ещё не поднялся */
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('Сайт не запустился. Сначала соберите его: npm run build')
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) throw new Error('Нет папки dist. Сначала соберите сайт: npm run build')
  if (!sample) throw new Error('В public/content нет ни одного урока с задачами — проверять нечего')
  const vite = path.join(ROOT, 'node_modules/vite/bin/vite.js')
  const server = spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
  let browser
  try {
    await waitForServer()
    browser = await chromium.launch()
    const sizes = [
      { name: 'компьютер', options: { viewport: { width: 1366, height: 850 } } },
      { name: 'телефон', options: devices['iPhone 13'] },
    ]
    for (const device of sizes) for (const theme of ['light', 'dark']) await visitFormulas(browser, device, theme)
    for (const device of sizes) for (const theme of ['light', 'dark']) await walkPages(browser, device, theme)
    for (const scenario of [homeworkStart, mobileTopbar, solveTask, networkRecovery, storageFailure, twoTabs, toggleTheme, hideXp, printSheet, egeBlank, frictionTrainer]) {
      try {
        await scenario(browser)
      } catch (e) {
        failures.push(`${scenario.name}: сценарий оборвался — ${e.message.split('\n')[0]}`)
      }
    }
  } finally {
    await browser?.close()
    server.kill()
  }

  if (failures.length) {
    console.error(`\nАвтопроход сайта: найдено проблем — ${failures.length}\n`)
    for (const f of failures) console.error(`  ✗ ${f}`)
    process.exit(1)
  }
  console.log(`Автопроход сайта: всё в порядке (проверок: ${checks}).`)
}

main().catch((e) => {
  console.error(`Автопроход сайта не запустился: ${e.message}`)
  process.exit(1)
})
