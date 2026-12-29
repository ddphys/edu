'use strict'

// A valid intermediate solution records a check without posting a score.
const lines = ['F − 5 = 3 · 4', 'F − 5 = 12']

async function open({page, role, go}) {
  await role('s1')
  await go('steps')
  const book = page.locator('[data-module="steps"]')
  await book.locator('[data-task="force"]').click()
  await book.locator('[data-task="force"][aria-pressed="true"]').waitFor()
  return book
}

async function checkBook(book, assert) {
  await book.locator('.st-shell:not([inert]) [data-status]').filter({hasText: /^Сохранено$/}).waitFor()
  assert.equal(await book.locator('[data-mode]').inputValue(), 'solo')
  assert.equal(await book.locator('[data-line]').count(), lines.length)
  for (const [i, line] of lines.entries()) {
    assert.equal(await book.locator(`[data-line="${i}"]`).inputValue(), line)
  }
  assert.equal(await book.locator('[data-count]').textContent(), 'Проверок · 1')
  assert.equal(await book.locator('[data-feedback] strong').textContent(), 'Все переходы верны')
}

async function seed(ctx) {
  const book = await open(ctx)
  ctx.assert.equal(await book.locator('[data-line]').count(), 0, 'Expected an unused notebook')
  await book.locator('[data-mode]').selectOption('solo')
  for (const [i, line] of lines.entries()) {
    await book.locator('[data-action="empty"]').click()
    await book.locator(`[data-line="${i}"]`).fill(line)
  }
  await book.locator('[data-action="check"]').click()
  await checkBook(book, ctx.assert)
}

async function verify(ctx) {
  await checkBook(await open(ctx), ctx.assert)
}

module.exports = {seed, verify}
