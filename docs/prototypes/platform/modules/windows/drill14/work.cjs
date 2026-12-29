'use strict'

const {createHash} = require('node:crypto')
const written = 'Работа Р-14. Ось высоты направлена вверх, начало отсчёта на земле.'
const label = 'Р-14 · высота'
const comment = 'Р-14. Направление оси согласовано со знаком ускорения.'

async function open({page, role, go}, user, taskId) {
  await role(user)
  await go('work')
  const work = page.locator('[data-module="work"]')
  if (taskId) {
    await work.locator('select[name="task"]').selectOption(taskId)
    if (user === 't1') await work.locator('select[name="student"]').selectOption('s1')
  }
  return work
}

async function photoHash(image) {
  await image.waitFor()
  await image.evaluate(img => img.decode())
  const src = await image.getAttribute('src')
  if (!src?.startsWith('data:image/jpeg;base64,')) throw Error('work: missing JPEG')
  return createHash('sha256').update(Buffer.from(src.split(',')[1], 'base64')).digest('hex')
}

async function seed(ctx) {
  const {assert} = ctx
  const teacher = await open(ctx, 't1')
  const form = teacher.locator('details.wk-assign')
  if (await form.getAttribute('open') === null) await form.locator('summary').click()
  await form.locator('[name="group"]').selectOption('g1')
  await form.locator('[name="problem"]').selectOption('tower')
  await form.locator('[data-do="assign"]').click()
  await teacher.locator('[data-live]').filter({hasText: 'Задание выдано группе'}).waitFor()
  const taskId = await teacher.locator('select[name="task"]').inputValue()
  assert(taskId, 'work: missing new assignment ID')

  const student = await open(ctx, 's1', taskId)
  await student.locator('[name="written"]').fill(written)
  await student.locator('[data-do="sample"]').click()
  const photo = await photoHash(student.locator('[data-preview] img'))
  await student.locator('[data-do="send"]').click()
  const submission = student.locator('section[data-submission]')
  await submission.getByText(written, {exact: true}).waitFor()
  const paperId = await submission.getAttribute('data-submission')
  assert(paperId, 'work: missing submission ID')

  const review = await open(ctx, 't1', taskId)
  const paper = review.locator(`section[data-submission="${paperId}"]`)
  await paper.locator('[data-tool="text"]').click()
  await paper.locator('[name="label"]').fill(label)
  await paper.locator('[data-draw]').press('Enter')
  await paper.locator('[name="score"][value="3"]').check()
  await paper.locator('[name="comment"]').fill(comment)
  await paper.locator('[data-do="grade"]').click()
  await paper.getByText(comment, {exact: true}).waitFor()
  const saved = {taskId, paperId, photo}
  await verify({...ctx, saved})
  return saved
}

async function verify(ctx) {
  const {assert, saved} = ctx
  assert(saved?.taskId && saved.paperId && saved.photo, 'work: missing seed evidence')
  const work = await open(ctx, 's1', saved.taskId)
  const paper = work.locator(`section[data-submission="${saved.paperId}"]`)
  await paper.waitFor()
  assert(await paper.locator('.wk-written').innerText() === written, 'work: written solution changed')
  assert(await photoHash(paper.locator('.wk-image img')) === saved.photo, 'work: photo changed')
  assert(await paper.locator('.wk-ink text').textContent() === label, 'work: annotation changed')
  assert(await paper.locator('.wk-result b').innerText() === 'Проверено · 3 из 3', 'work: grade changed')
  assert(await paper.locator('.wk-result p').innerText() === comment, 'work: review changed')
}

module.exports = {seed, verify}
