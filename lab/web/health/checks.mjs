import test from 'node:test'
import assert from 'node:assert/strict'
import { mount } from './index.mjs'

const checkedAt = 1800000000000
const result = {
  checkedAt, expiresAt: checkedAt + 1800000, dbOk: true,
  counts: { students: 2, tasks: 6, assignments: 7, attempts: 0 },
  recovery: null
}
const stamp = ms => new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit'
}).format(ms)

class Element extends EventTarget {
  children = []
  attributes = {}
  dataset = {}
  textContent = ''
  constructor(tag) { super(); this.tag = tag }
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  setAttribute(key, value) { this.attributes[key] = value }
  removeAttribute(key) { delete this.attributes[key] }
  all(tag) {
    return [...(this.tag === tag ? [this] : []), ...this.children.flatMap(n => n.all(tag))]
  }
  text() { return [this.textContent, ...this.children.map(n => n.text())].join(' ') }
}
const settle = () => new Promise(resolve => setImmediate(resolve))
async function setup(t, respond, options = {}) {
  const root = new Element('div')
  const view = Object.assign(new EventTarget(), {
    navigator: { onLine: true }, fetch() { assert.fail('Unexpected direct fetch') },
    structuredClone, crypto: { randomUUID() {} }
  }, options.view)
  root.ownerDocument = { defaultView: view, createElement: tag => new Element(tag) }
  const controller = new AbortController()
  const calls = []
  const ctx = {
    user: { role: options.role ?? 'teacher', canPreview: true, name: 'SENSITIVE' },
    signal: controller.signal,
    api(...args) { calls.push(args); return respond(calls.length) }
  }
  if (options.noApi) delete ctx.api
  if (options.aborted) controller.abort()
  const cleanup = await mount(root, ctx)
  if (cleanup) t.after(cleanup)
  await settle()
  const button = root.all('button')[0]
  return {
    root, view, calls, cleanup, controller, button,
    banner: root.children[0], panels: root.all('strong'),
    values: () => root.all('dd').map(el => el.textContent),
    async retry() { button.dispatchEvent(new Event('click')); await settle() }
  }
}

const blank = ['—', '—', '—', '—']
const expected = ['2', '6', '7', '0']
test('teacher sees zero, full activity counts, actual expiry and no unverified restore', async t => {
  const ui = await setup(t, n => ({
    ...result, counts: { ...result.counts, attempts: n === 1 ? 0 : 5001 },
    private: 'SENSITIVE', recovery: n === 1 ? null : { checkedAt: checkedAt - 5000, ok: n === 2 }
  }))
  assert.deepEqual(ui.calls, [['/health']])
  assert.deepEqual(ui.values(), expected)
  assert.equal(ui.banner.dataset.tone, 'good')
  assert.equal(ui.panels[1].dataset.tone, '')
  assert.ok(ui.panels[0].textContent.includes(stamp(result.expiresAt)))
  assert.ok(ui.banner.text().includes(stamp(checkedAt)))
  assert.equal(ui.root.text().includes('SENSITIVE'), false)
  await ui.retry()
  assert.equal(ui.values()[3].replace(/\s/g, ''), '5001')
  assert.equal(ui.panels[1].dataset.tone, 'good')
  assert.ok(ui.root.text().includes(stamp(checkedAt - 5000)))
  await ui.retry()
  assert.equal(ui.panels[1].dataset.tone, 'bad')
  assert.equal(ui.panels[2].dataset.tone, 'good')
})

test('student preview, unknown role and aborted navigation never request health', async t => {
  for (const options of [{ role: 'student' }, { role: 'other' }, { aborted: true }]) {
    const ui = await setup(t, () => result, options)
    assert.equal(ui.calls.length, 0)
    assert.equal(ui.button, undefined)
  }
})

test('failed database read still has a response and a session', async t => {
  const ui = await setup(t, () => ({ ...result, dbOk: false, counts: null }))
  assert.deepEqual(ui.values(), blank)
  assert.equal(ui.banner.dataset.tone, 'bad')
  assert.equal(ui.panels[2].dataset.tone, 'good')
  assert.ok(ui.panels[0].textContent.includes(stamp(result.expiresAt)))
})

test('invalid data cannot signal success or inject strings', async t => {
  const cases = [null, [], {}, { ...result, dbOk: 'true' }, { ...result, counts: null },
    { ...result, dbOk: false }, { ...result, expiresAt: checkedAt },
    { ...result, checkedAt: -1 }, { ...result, expiresAt: Number.MAX_SAFE_INTEGER },
    { ...result, recovery: { ok: 'SENSITIVE', checkedAt } },
    { ...result, recovery: { ok: true, checkedAt: checkedAt + 1 } },
    ...[undefined, -1, 0.1, 'SENSITIVE', Infinity, 2 ** 53].map(tasks =>
      ({ ...result, counts: { ...result.counts, tasks } }))]
  for (const data of cases) {
    const ui = await setup(t, () => data)
    assert.equal(ui.banner.dataset.tone, 'bad')
    assert.deepEqual(ui.values(), blank)
    assert.equal(ui.root.text().includes('SENSITIVE'), false)
  }
})

test('errors clear old diagnostics, omit raw messages and support retry', async t => {
  const labels = new Set()
  for (const status of [0, 401, 403, 404, 409, 503, 500, 'json']) {
    const ui = await setup(t, n => {
      if (n !== 2) return result
      if (status === 'json') throw new SyntaxError('SENSITIVE')
      throw Object.assign(new Error('SENSITIVE'), { status })
    })
    await ui.retry()
    labels.add(ui.panels[2].textContent)
    assert.equal(ui.banner.dataset.tone, 'bad')
    assert.deepEqual(ui.values(), blank)
    assert.equal(ui.root.text().includes('SENSITIVE'), false)
    assert.equal(ui.root.text().includes(stamp(result.expiresAt)), false)
    await ui.retry()
    assert.deepEqual(ui.values(), expected)
  }
  assert.equal(labels.size, 8)
})

test('offline hint does not veto loopback or prove API readiness', async t => {
  const ui = await setup(t, () => result, { view: { navigator: { onLine: false }, crypto: {} } })
  assert.equal(ui.banner.dataset.tone, 'good')
  assert.equal(ui.panels[3].dataset.tone, 'bad')
  assert.ok(ui.root.text().includes('crypto.randomUUID'))
  const offline = ui.root.text()
  ui.view.navigator.onLine = true
  ui.view.dispatchEvent(new Event('online'))
  assert.notEqual(ui.root.text(), offline)
  assert.equal(ui.calls.length, 1)
  for (const options of [{ noApi: true }, { view: { fetch: undefined } }]) {
    const missing = await setup(t, () => result, options)
    assert.equal(missing.calls.length, 0)
    assert.equal(missing.banner.dataset.tone, 'bad')
  }
})

test('single request, timeout, retry, late response and expiry', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const slow = Promise.withResolvers()
  const ui = await setup(t, n => n === 1 ? slow.promise : result)
  await ui.retry()
  assert.equal(ui.calls.length, 1)
  assert.equal(ui.button.attributes['aria-disabled'], 'true')
  t.mock.timers.tick(10000)
  assert.equal(ui.banner.dataset.tone, 'bad')
  assert.equal(ui.button.attributes['aria-disabled'], undefined)
  await ui.retry()
  slow.resolve({ ...result, counts: { ...result.counts, tasks: 10 } })
  await settle()
  assert.deepEqual(ui.values(), expected)
  t.mock.timers.tick(1800000)
  assert.deepEqual(ui.values(), blank)
  assert.equal(ui.panels[0].dataset.tone, 'bad')
})

test('abort and cleanup prevent late changes, retries and listeners', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const slow = Promise.withResolvers()
  const ui = await setup(t, () => slow.promise)
  const before = ui.root.text()
  ui.controller.abort()
  ui.cleanup()
  slow.resolve(result)
  ui.view.navigator.onLine = false
  ui.view.dispatchEvent(new Event('offline'))
  t.mock.timers.tick(10001)
  await ui.retry()
  assert.equal(ui.root.text(), before)
  assert.equal(ui.calls.length, 1)
})
