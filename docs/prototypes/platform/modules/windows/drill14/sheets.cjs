'use strict'

// Keep the exact decimal spelling. Drafts do not post results to other modules.
const drafts = [
  {index: 1, answer: '1,500000'},
  {index: 2, answer: '25,0000'}
]

async function seed({page, role, go, assert}) {
  await role('s1')
  await go('sheets')
  const sheets = page.locator('[data-module="sheets"]')
  const saved = sheets.locator('[data-note]').filter({hasText: /^Сохранено$/})
  const field = sheets.locator('#sh-value')
  for (const {index, answer} of drafts) {
    await saved.waitFor()
    await sheets.locator(`.sh-tabs [data-i="${index}"]`).click()
    await sheets.locator(`[data-i="${index}"][aria-pressed="true"]`).waitFor()
    await saved.waitFor()
    assert.equal(await field.inputValue(), '', 'Expected an unused sheet')
    await field.fill(answer)
    await saved.waitFor()
    assert.equal(await field.inputValue(), answer)
  }
  await verify({page, role, go, assert})
}

async function verify({page, role, go, assert}) {
  // Teacher review reads the stored pages without updating the student's visit time.
  await role('t1')
  await go('sheets')
  const sheets = page.locator('[data-module="sheets"]')
  for (const {index, answer} of drafts) {
    await sheets.locator(`.sh-tabs [data-open="s1"][data-i="${index}"]`).click()
    await sheets.locator(`[data-i="${index}"][aria-pressed="true"]`).waitFor()
    assert.equal(await sheets.locator('[data-review] p').textContent(), answer)
    await sheets.locator('[data-act="grid"]').click()
  }
}

module.exports = {seed, verify}
