'use strict'

const title = 'Поручение Д-14. Проверить оси графика скорости'
const due = '2098-04-14T16:14'
const report = 'Д-14. На обеих осях подписаны единицы измерения.'
const feedback = 'Д-14. Масштаб и подписи проверены, работа принята.'

async function open({page, role, go}, user, id) {
  await role(user)
  await go('desk')
  const desk = page.locator('[data-module="desk"]')
  if (user === 't1') await desk.locator('.dk-tools [data-act="tasks"]').click()
  if (!id) return desk
  await desk.locator(`.dk-choice[data-id="${id}"]`).click()
  const task = desk.locator(`article[data-task="${id}"]`)
  await task.getByText(title, {exact: true}).waitFor()
  return task
}

async function seed(ctx) {
  const {assert} = ctx
  const desk = await open(ctx, 't1')
  await desk.locator('[data-act="create"]').click()
  const form = desk.locator('form[data-form="new"]')
  await form.locator('[name="studentId"]').selectOption('s1')
  await form.locator('[name="title"]').fill(title)
  await form.locator('[name="due"]').fill(due)
  await form.locator('button.primary').click()
  const task = desk.locator('article[data-task]')
  await task.getByText(title, {exact: true}).waitFor()
  const id = await task.getAttribute('data-task')
  assert(id, 'desk: missing assignment ID')

  const assistant = await open(ctx, 'a1', id)
  await assistant.locator('[name="text"]').fill(report)
  await assistant.locator('button[value="review"]').click()
  await assistant.getByText(report, {exact: true}).waitFor()

  const teacher = await open(ctx, 't1', id)
  await teacher.getByText(report, {exact: true}).waitFor()
  await teacher.locator('[name="text"]').fill(feedback)
  await teacher.locator('button[value="done"]').click()
  await teacher.locator('p.dk-good').waitFor()
  const saved = {id}
  await verify({...ctx, saved})
  return saved
}

async function verify(ctx) {
  const {assert, saved} = ctx
  assert(saved?.id, 'desk: expected the seeded assignment ID')
  for (const user of ['t1', 'a1']) {
    const task = await open(ctx, user, saved.id)
    assert(await task.locator('time').getAttribute('datetime') === due, 'desk: deadline changed')
    assert(await task.getByText(report, {exact: true}).isVisible(), 'desk: report missing')
    assert(await task.getByText(feedback, {exact: true}).isVisible(), 'desk: feedback missing')
    assert((await task.locator('p.dk-good').innerText()).startsWith('Принято преподавателем'), 'desk: approval missing')
  }
}

module.exports = {seed, verify}
