'use strict'

async function openTopic({page, role, go}) {
  await role('t1')
  await go('study')
  const study = page.locator('#workspace .st-shell')
  await study.locator('select[data-field="topic"]').selectOption('2')
  return study
}

async function checkCard(study, saved, assert) {
  const card = study.locator('.st-card')
  assert(await card.locator('h2').innerText() === saved.question, 'study: wrong question')
  await card.locator('[data-act="show"]').click()
  assert(await card.locator('.st-answer').innerText() === saved.answer, 'study: wrong answer')
}

async function seed(ctx) {
  const study = await openTopic(ctx)
  const saved = {
    question: `Опыт №${Date.now()}. За 7 с проекция скорости изменилась с 3 до 38 м/с. Чему равна проекция среднего ускорения?`,
    answer: 'Изменение проекции скорости равно 35 м/с. Делим на 7 с и получаем 5 м/с².'
  }
  await study.locator('[data-act="add"]').click()
  const form = study.locator('form[data-form="add"]')
  await form.locator('textarea[name="question"]').fill(saved.question)
  await form.locator('textarea[name="answer"]').fill(saved.answer)
  await form.locator('button[type="submit"]').click()
  await study.locator('.st-message').filter({hasText: 'Карточка добавлена'}).waitFor()
  await checkCard(study, saved, ctx.assert)
  return saved
}

async function verify(ctx) {
  const study = await openTopic(ctx)
  await study.locator('[data-act="cards"][data-val="one"]').click()
  // Each topic starts with one built-in card, followed by the newest teacher card.
  await study.locator('[data-act="show"]').click()
  await study.locator('[data-act="nextCard"]').click()
  await checkCard(study, ctx.saved, ctx.assert)
}

module.exports = {seed, verify}
