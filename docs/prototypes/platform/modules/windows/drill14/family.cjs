'use strict'

const { randomUUID } = require('node:crypto')

async function openFamily({ page, role, go }, viewer) {
  await role(viewer)
  await go('family')
  const root = page.locator('[data-module="family"]')
  if (viewer === 't1') await root.locator('select[name="pupil"]').selectOption('s1')
  return root
}

async function checkAnswer(root, saved, assert) {
  const note = root.locator('.fm-note').filter({ hasText: saved.note })
  await note.waitFor({ state: 'attached' })
  const answer = note.locator('..')
  // A restore in a later month puts the same answer in the collapsed history.
  if (!(await note.isVisible())) {
    await root.getByText('Прошлые ответы', { exact: true }).click()
    const month = answer.locator(':scope > summary')
    assert.equal(await month.innerText(), saved.month)
    await month.click()
  } else {
    assert.equal(await answer.locator('.fm-survey + p').innerText(), 'Опрос за ' + saved.month)
  }
  await note.waitFor({ state: 'visible' })
  assert.deepEqual(await answer.locator(':scope > p:not(.muted)').allInnerTexts(), [
    'Готовность рекомендовать — 8 из 10.',
    'Прогресс в учёбе — Небольшой.',
    saved.note
  ])
}

async function seed(ctx) {
  const root = await openFamily(ctx, 'p1')
  const form = root.locator('form[data-month]')
  const saved = {
    month: (await root.locator('.fm-survey + p').innerText()).replace(/^Опрос за /, ''),
    note: 'Стало легче читать графики движения. Проверка ' + randomUUID().slice(0, 8)
  }
  await form.locator('select[name="rating"]').selectOption('8')
  await form.locator('select[name="trend"]').selectOption('1')
  await form.locator('textarea[name="note"]').fill(saved.note)
  await form.getByRole('button', { name: 'Сохранить ответ', exact: true }).click()
  await checkAnswer(root, saved, ctx.assert)
  await checkAnswer(await openFamily(ctx, 't1'), saved, ctx.assert)
  return saved
}

async function verify(ctx) {
  for (const viewer of ['p1', 't1']) {
    await checkAnswer(await openFamily(ctx, viewer), ctx.saved, ctx.assert)
  }
}

module.exports = { seed, verify }
