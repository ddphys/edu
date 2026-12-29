'use strict'

const amount = '14723'

async function openLedger({ page, role, go }, viewer) {
  await role(viewer)
  await go('ledger')
  const root = page.locator('[data-module="ledger"]')
  if (viewer === 't1') {
    await root.locator('[data-action="select"][data-id="s1"]').click()
    // Include earlier months if the restore crosses a month boundary.
    await root.locator('[data-action="period"]').click()
  }
  return root
}

function payment(root) {
  return root.locator('.lg-history .lg-line').filter({ hasText: /Оплата\s*14\s?723\s*₽/ })
}

async function checkPayment(root, saved, assert, viewer) {
  const row = payment(root)
  await row.waitFor({ state: 'visible' })
  assert.equal(await row.locator('time').innerText(), saved.date)
  assert.equal(await row.locator('span').innerText(), 'Оплата')
  assert.equal((await row.locator('strong').innerText()).replace(/\s/g, ''), amount + '₽')
  assert.equal(await root.locator('[data-account]').innerText(), saved.balance)
  const edit = row.locator('[data-action="correct"]')
  if (viewer === 't1') assert.equal(await edit.getAttribute('data-id'), saved.id)
  else assert.equal(await edit.count(), 0)
}

async function seed(ctx) {
  const root = await openLedger(ctx, 't1')
  ctx.assert.equal(await payment(root).count(), 0)
  await root.locator('[data-action="payment"]').click()
  const form = root.locator('[data-form] form')
  const date = await form.locator('input[name="date"]').inputValue()
  await form.locator('input[name="amount"]').fill(amount)
  await form.locator('button[type="submit"]').click()
  await form.waitFor({ state: 'detached' })
  const saved = {
    date: date.split('-').reverse().join('.'),
    id: await payment(root).locator('[data-action="correct"]').getAttribute('data-id'),
    balance: await root.locator('[data-account]').innerText()
  }
  ctx.assert(saved.id)
  await checkPayment(root, saved, ctx.assert, 't1')
  await checkPayment(await openLedger(ctx, 'p1'), saved, ctx.assert, 'p1')
  return saved
}

async function verify(ctx) {
  for (const viewer of ['t1', 'p1']) {
    await checkPayment(await openLedger(ctx, viewer), ctx.saved, ctx.assert, viewer)
  }
}

module.exports = { seed, verify }
