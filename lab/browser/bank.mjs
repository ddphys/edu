import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from '../../formuly/node_modules/playwright/index.mjs'
import { start } from '../server.mjs'

const title = 'Скорость тележки'
const topic = 'Кинематика'
const hint = 'Разделите путь на время движения.'
const original = 'Тележка равномерно прошла 18 м за 3 с. Найдите скорость в м/с.'
const solution = 'v = s / t = 18 / 3 = 6 м/с.'
const revised = 'Тележка равномерно прошла 27 м за 3 с. Найдите скорость в м/с.'

const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const field = (page, name) => page.locator('.ed-form').getByLabel(name, { exact: true })
async function open(page, slug) {
  await page.locator('a[data-page="' + slug + '"]').click()
  await page.locator('#content > .' + slug + ':not([aria-busy])').waitFor()
}

// Observe real responses. All actions, including invitations, go through the UI.
async function observe(page, path, act) {
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/' + path),
    act()
  ])
  assert.equal(response.status(), 200, path)
  return response.json()
}

test('published work stays pinned across edits and reload, teacher sees attempts and retains a variant', async () => {
  const app = await start({path: ':memory:'})
  const errors = []
  let browser
  try {
    browser = await chromium.launch({channel:'chrome', headless:true})
    async function profile() {
      const page = await browser.newPage({serviceWorkers:'block', viewport:{width:1440,height:940}})
      page.setDefaultTimeout(7500)
      page.on('pageerror', error => errors.push(error.message))
      page.on('response', r => {
        if (r.status() >= 400) errors.push([r.status(),new URL(r.url()).pathname])
      })
      await page.route('**/*', route => new URL(route.request().url()).origin === app.origin
        ? route.continue() : route.abort())
      return page
    }
    const teacher = await profile()
    await teacher.goto(app.url)
    await open(teacher, 'editor')
    await click(teacher, 'С предпросмотром')
    await field(teacher,'Название').fill(title)
    await field(teacher,'Тема').fill(topic)
    await field(teacher,'Условие').fill(original)
    await field(teacher,'Ответ').fill('6')
    await click(teacher,'Добавить подсказку')
    await field(teacher,'Подсказка 1').fill(hint)
    await field(teacher,'Решение').fill(solution)
    const preview = await teacher.locator('.ed-preview').innerText()
    assert.ok(preview.includes(original) && !preview.includes(solution) && !preview.includes(hint))
    const save = () => click(teacher,'Сохранить черновик')
    const first = await observe(teacher,'draft',save)
    assert.equal(first.version,1)
    assert.equal(first.published,null)
    assert.equal(first.task.answer,6)
    async function publish(version) {
      await click(teacher,'Опубликовать')
      const updated = await observe(teacher,'publish',() => click(teacher,'Подтвердить публикацию'))
      assert.deepEqual([updated.id,updated.version,updated.published],[first.id,version,version])
      await teacher.locator('.ed-edit > .ed-note').filter({hasText:'Опубликована версия ' + version}).waitFor()
    }
    await publish(1)
    await open(teacher,'teacher')
    await teacher.locator('.t-item').filter({hasText:'Ученик 01'}).click()
    const options = teacher.locator('select[name=secondary]')
    const option = options.locator('option').filter({hasText:title})
    await options.selectOption(await option.getAttribute('value'))
    const issued = await observe(teacher,'assign',() => click(teacher,'Выдать задачу'))
    const record = teacher.locator('.t-record').filter({hasText:title})
    await record.waitFor()
    assert.match(await record.innerText(), /версия 1/)
    await click(teacher,'Пригласить')
    await click(teacher,'Создать ссылку')
    const invite = await teacher.locator('input[name=url]').inputValue()

    // A different correct value makes a silent regrade against the latest key observable.
    await open(teacher,'editor')
    await teacher.locator('.ed-item').filter({hasText:title}).click()
    await field(teacher,'Условие').fill(revised)
    await field(teacher,'Ответ').fill('9')
    await field(teacher,'Решение').fill('v = s / t = 27 / 3 = 9 м/с.')
    await save()
    const next = await observe(teacher,'draft',() => click(teacher,'Ответ верный, сохранить'))
    assert.deepEqual([next.id,next.version,next.published,next.task.answer],[first.id,2,1,9])
    await publish(2)

    const learner = await profile()
    const study = await observe(learner,'study',() => learner.goto(invite))
    const task = study.assignments.find(a => a.id === issued.id)
    assert.deepEqual([task.version,task.task.text,task.hints,task.solution],[1,original,[],null])
    assert.ok(!('answer' in task.task) && !('solution' in task.task))
    assert.equal(await learner.locator('a[data-page=ideas],a[data-page=editor]').count(),0)
    const row = learner.locator('.dash-row').filter({hasText:title})
    await row.click()
    const reveal = await observe(learner,'act',() => click(learner,'Подсказка 1 из 1'))
    assert.deepEqual(reveal.assignment.hints,[hint])
    assert.equal(reveal.assignment.solution,null)
    await learner.locator('.hint-box').waitFor()
    await learner.reload()
    await row.click()
    assert.ok((await learner.locator('.hint-box').innerText()).includes(hint))
    await learner.locator('.question input[name=part0]').fill('6')
    const result = await observe(learner,'act',() => click(learner,'Проверить'))
    assert.deepEqual([result.kind,result.assignment.version,result.assignment.state.hintsUsed],['correct',1,1])
    assert.equal(await learner.locator('.solution-box').innerText(),solution)
    await learner.reload()
    assert.match(await row.innerText(),/Решено/)
    await row.click()
    assert.equal(await learner.locator('.solution-box').innerText(),solution)

    await open(teacher,'teacher')
    await teacher.locator('.t-item').filter({hasText:'Ученик 01'}).click()
    assert.equal(await record.count(),1)
    assert.match(await record.innerText(),/версия 1/)
    assert.equal(await record.locator('.t-badge').innerText(),'Решено')
    await record.locator('summary').click()
    const attempts = record.locator('.t-events li')
    assert.deepEqual((await attempts.locator('strong').allInnerTexts()).sort(),['Верно','Подсказка'])
    assert.equal(await attempts.filter({hasText:'Верно'}).locator('span').last().innerText(),'6')

    await open(teacher,'ideas')
    const choice = teacher.locator('.idea-index button').filter({hasText:'Банк задач'})
    await choice.click()
    const variants = teacher.locator('.ideas-controls button[aria-pressed]')
    assert.ok(await variants.count() >= 3, 'Offer the whole editor and two distinct variants')
    const variant = variants.last()
    const label = await variant.innerText()
    const saved = await observe(teacher,'picks',() => variant.press('Enter'))
    assert.equal(saved.version,1)
    const fresh = await observe(teacher,'picks',() => teacher.reload())
    assert.equal(fresh.data.editor,label)
    await choice.click()
    assert.equal(await variant.getAttribute('aria-pressed'),'true')
    assert.deepEqual(errors,[])
  } finally {
    await browser?.close()
    await app.close()
  }
})
