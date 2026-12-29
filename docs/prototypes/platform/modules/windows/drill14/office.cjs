'use strict'
const { randomUUID } = require('node:crypto')

async function roster({ page, role, go }) {
  await role('t1')
  await go('office')
  const root = page.locator('#workspace [data-module="office"]')
  await root.locator('button[data-do="section"][data-key="roster"]').click()
  return root
}

async function checkCard(root, { pupil, group }, assert) {
  const card = root.locator('article.of-entry').filter({ hasText: pupil })
  await card.waitFor({ state: 'visible' })
  assert(await card.locator('b').innerText() === pupil, 'office: wrong pupil')
  assert(await card.locator('small').innerText() === group, 'office: wrong group or archived pupil')
}

async function seed(ctx) {
  const tag = randomUUID().slice(0, 12)
  const saved = { group: 'Группа проверки ' + tag, pupil: 'Тестовый ученик ' + tag }
  const root = await roster(ctx)
  await root.locator('details[data-panel="groups"] > summary').click()
  const group = root.locator('form[data-kind="group"]')
  await group.locator('input[name="name"]').fill(saved.group)
  await group.locator('button[type="submit"]').click()
  const pupil = root.locator('form[data-kind="pupil"]')
  await pupil.locator('select[name="group"]').selectOption({ label: saved.group })
  await pupil.locator('input[name="name"]').fill(saved.pupil)
  await pupil.locator('button[type="submit"]').click()
  await checkCard(root, saved, ctx.assert)
  return saved
}

async function verify(ctx) {
  const root = await roster(ctx)
  await root.locator('select[name="rosterGroup"]').selectOption({ label: ctx.saved.group })
  await checkCard(root, ctx.saved, ctx.assert)
}

module.exports = { seed, verify }
