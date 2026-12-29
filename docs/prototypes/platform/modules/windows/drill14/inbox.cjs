'use strict'
const { randomUUID } = require('node:crypto')

async function board({ page, role, go }, user) {
  await role(user)
  await go('inbox')
  const root = page.locator('#workspace [data-module="inbox"]')
  await root.locator('button[data-do="board"]').click()
  return root
}

async function checkPost(root, { title, body }, assert) {
  const post = root.locator('article.ib-post').filter({ hasText: title })
  await post.waitFor({ state: 'visible' })
  assert(await post.locator('h4').innerText() === title, 'inbox: wrong announcement title')
  assert(await post.locator('p').innerText() === body, 'inbox: wrong announcement body')
  return post
}

async function checkRead(post, assert) {
  await post.getByText('Прочитано', { exact: true }).waitFor({ state: 'visible' })
  assert(await post.locator('button[data-do="seen"]').count() === 0, 'inbox: read receipt missing')
}

async function seed(ctx) {
  const tag = randomUUID().slice(0, 12)
  const saved = { title: 'Проверка связи ' + tag, body: 'Код занятия по оптике — ' + tag }
  const root = await board(ctx, 't1')
  const form = root.locator('form[data-form="publish"]')
  await form.locator('select[name="group"]').selectOption('g1')
  await form.locator('input[name="title"]').fill(saved.title)
  await form.locator('textarea[name="body"]').fill(saved.body)
  await form.locator('button[type="submit"]').click()
  await checkPost(root, saved, ctx.assert)
  const post = await checkPost(await board(ctx, 's1'), saved, ctx.assert)
  await post.locator('button[data-do="seen"]').click()
  await checkRead(post, ctx.assert)
  return saved
}

async function verify(ctx) {
  const post = await checkPost(await board(ctx, 's1'), ctx.saved, ctx.assert)
  await checkRead(post, ctx.assert)
}

module.exports = { seed, verify }
