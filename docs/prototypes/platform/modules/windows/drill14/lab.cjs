'use strict'

const experiments = [
  {id:32, title:'Две ветви', answer:'2'},
  {id:40, title:'Эхо в ущелье', answer:'170'}
]

async function open({page, role, go}) {
  await role('s1')
  await go('lab')
  const lab = page.locator('#workspace [data-module="lab"]')
  // The formula catalog exposes the same saved badges at every viewport width.
  await lab.locator('[data-act="ref"]').click()
  return lab
}

const row = (lab, id) => lab.locator(`.lb-ref:has([data-act="open"][data-id="${id}"])`)
const solved = async lab => Number(await lab.locator('.lb-summary progress').getAttribute('value'))

async function check(lab, assert, expected) {
  assert.equal(await solved(lab), expected)
  for (const {id, title} of experiments) {
    const item = row(lab, id)
    assert.ok((await item.innerText()).includes(title))
    assert.equal(await item.locator('.lb-pass').innerText(), '✓ Решено')
  }
}

async function seed(ctx) {
  const lab = await open(ctx)
  const expected = await solved(lab) + experiments.length
  for (const {id, title, answer} of experiments) {
    const item = row(lab, id)
    ctx.assert.equal(await item.locator('.lb-pass').count(), 0, title)
    await item.locator('[data-act="open"]').click()
    ctx.assert.equal(await lab.locator('.lb-station h2').innerText(), title)
    await lab.locator('[data-lb="answer"]').fill(answer)
    await lab.locator('.lb-guess button[type="submit"]').click()
    await lab.locator('.lb-feedback .lb-pass').waitFor()
    await lab.locator('[data-act="ref"]').click()
  }
  await check(lab, ctx.assert, expected)
  return {expected}
}

async function verify(ctx) {
  await check(await open(ctx), ctx.assert, ctx.saved.expected)
}

module.exports = {seed, verify}
