'use strict'

const {randomInt} = require('node:crypto')

async function openExam({page, role, go}) {
  await role('s1')
  await go('exam')
  return page.locator('#workspace .ex-shell')
}

async function checkDraft(exam, saved, assert) {
  const attempt = exam.locator('.ex-attempt')
  await attempt.locator('[data-status]').filter({hasText: /^Сохранено$/}).waitFor()
  assert(await attempt.locator('.ex-rail strong').innerText() === 'Диагностика', 'exam: wrong attempt')
  const current = attempt.locator('[data-index][aria-current="step"]')
  assert(await current.getAttribute('data-index') === '3', 'exam: wrong saved position')
  assert(await attempt.locator('input[data-answer="3"]').inputValue() === saved.answer, 'exam: wrong fraction')
}

async function seed(ctx) {
  const exam = await openExam(ctx)
  await exam.locator('[data-ex="test"]').click()
  await exam.locator('[data-ex="jump"][data-index="3"]').click()
  // Preserve a run-specific spelling of 1.5 A without submitting results to other modules.
  const n = randomInt(100000, 1000000)
  const saved = {answer: `${3 * n}/${2 * n}`}
  await exam.locator('input[data-answer="3"]').fill(saved.answer)
  await checkDraft(exam, saved, ctx.assert)
  return saved
}

async function verify(ctx) {
  const exam = await openExam(ctx)
  await checkDraft(exam, ctx.saved, ctx.assert)
}

module.exports = {seed, verify}
