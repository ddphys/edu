'use strict'

const answer = '15,600'
const route = 'L → K → M → C₁A₁ → L'

async function open({page, role, go}) {
  await role('s1')
  await go('space')
  const space = page.locator('#workspace [data-module="space"]')
  await space.locator('.sp-route').waitFor()
  return space
}

async function check(space, assert) {
  assert.equal(await space.locator('[data-act="prism"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await space.locator('.sp-route').innerText(), route)
  assert.equal(await space.locator('.sp-diagnosis .sp-good').innerText(), 'Прямоугольник · S = 50 см²')
  assert.ok(await space.getByText(`Ответ ученика · ${answer} кПа`, {exact:true}).isVisible())
  assert.match(await space.locator('.sp-feedback .sp-good').innerText(), /^Верно\./)
  // The module also flags a restored answer with a missing result event here.
  assert.equal(await space.locator('.sp-notice').isVisible(), false)
}

async function seed(ctx) {
  const space = await open(ctx)
  const act = name => space.locator(`button[data-act="${name}"]`).click()
  await act('prism')
  ctx.assert.equal(await space.locator('.sp-route').innerText(), 'Начните с K, L или M.')
  for (const edge of [2, 0, 3, 5]) await act('edge-' + edge)
  await act('check')
  await space.locator('.sp-form input').fill(answer)
  await space.locator('.sp-form button[type="submit"]').click()
  await space.locator('.sp-status').filter({hasText:/^Сохранено$/}).waitFor()
  await check(space, ctx.assert)
}

async function verify(ctx) {
  // Do not select the prism again. The last active shape must survive too.
  await check(await open(ctx), ctx.assert)
}

module.exports = {seed, verify}
