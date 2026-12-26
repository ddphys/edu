import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as flush } from 'node:timers/promises'
import { sample, restore, assess, writer, mount } from './index.mjs'

test('ideal swing conserves energy and follows the circular arc', () => {
  let last = -Infinity
  for (let i = 0; i <= 2000; i++) {
    const x = i / 1000
    const { potential, kinetic, height, speed, angle } = sample(x)
    assert.ok(angle > last)
    last = angle
    assert.ok(Math.abs(1.6 * (1 - Math.cos(angle)) - height) < 1e-12)
    assert.ok(Math.abs(10 * height + speed ** 2 / 2 - 8) < 1e-12)
    assert.equal(potential + kinetic, 8)
    assert.ok(Math.abs(height - sample(2 - x).height) < 1e-12)
  }
  for (const end of [0, 2]) {
    assert.equal(sample(end).height, 0.8)
    assert.equal(sample(end).speed, 0)
  }
  assert.equal(sample(1).speed, 4)
  assert.equal(sample(1).height, 0)
})

test('independent transfers accept decimal comma or point and reject malformed or wrong answers', () => {
  const skier = Math.sqrt(3 ** 2 + 2 * 10 * 0.8)
  const heating = 4 * 5 ** 2 / 2 - 4 * 10 * 0.8
  for (const [i, answer] of [skier, heating].entries()) {
    for (const suffix of ['', ',00', '.0']) assert.equal(assess(i, ' ' + answer + suffix), 'correct')
    for (const input of ['', '-1', '1e1', '0x5', '5,', '5 m/s', '5.0000001', 'Infinity']) {
      assert.equal(assess(i, input), 'invalid')
    }
    assert.equal(assess(i, '4'), 'wrong')
  }
})

test('restore limits unlocked steps and keeps replay independent of completion', () => {
  const paths = [{ page: 3, done: 4, mark: 2 }, { page: 1, done: 2, mark: 0 }]
  const bad = restore({ paths, route: 11, prediction: false, point: 2, cursor: 2, still: 'yes' })
  assert.deepEqual(bad.paths[0], { done: 0, page: 0, mark: null })
  assert.deepEqual(bad.paths[1], paths[1])
  assert.equal(bad.cursor, 0)
  assert.equal(bad.still, false)
  assert.equal(restore({ paths, prediction: 0, point: 1 }).paths[0].done, 1)
  const resumed = restore({ paths, prediction: 0, point: 2, cursor: 1 })
  assert.deepEqual(resumed.paths, paths)
  assert.equal(resumed.cursor, 1)
  assert.deepEqual(restore(resumed), resumed)
})

test('writer serializes snapshots and coalesces queued changes', async () => {
  const gate = Promise.withResolvers()
  const calls = [], messages = []
  const send = writer(async s => { calls.push(s); await gate.promise }, s => messages.push(s))
  const state = { page: 0 }
  const first = send(state)
  state.page = 1
  await send(state)
  state.page = 2
  await send(state)
  state.page = 3
  assert.deepEqual(calls, [{ page: 0 }])
  gate.resolve()
  await first
  assert.deepEqual(calls, [{ page: 0 }, { page: 2 }])
  assert.deepEqual(messages, ['saving', 'saved'])
})

test('conflict and failed save both block queued and future writes', async () => {
  for (const status of [409, 500]) {
    const messages = [], calls = []
    const send = writer(async s => { calls.push(s); throw { status } }, s => messages.push(s))
    await Promise.all([send(1), send(2)])
    await send(3)
    assert.deepEqual(calls, [1])
    assert.deepEqual(messages, ['saving', status === 409 ? 'conflict' : 'error'])
  }
})

// Narrow DOM double. Exercise actual handlers without a browser, services or test packages.
class Element extends EventTarget {
  constructor(tag) {
    super()
    this.tag = tag
    this.children = []
    this.style = {}
    this.attrs = {}
    this.className = ''
    this.classList = { add: name => { this.className += ' ' + name } }
  }
  setAttribute(key, value) { this.attrs[key] = String(value) }
  append(...items) { this.children.push(...items) }
  prepend(...items) { this.children.unshift(...items) }
  replaceChildren(...items) { this.children = items }
  focus() { document.activeElement = this }
  select() {}
  all() { return [this, ...this.children.flatMap(x => x.all())] }
  querySelector(sel) {
    return this.all().find(x => sel.startsWith('.') ? x.className.split(' ').includes(sel.slice(1)) : x.tag === sel)
  }
  click(index = 0) {
    const target = this.all().filter(x => x.tag === 'button')[index]
    assert.ok(target && !target.disabled)
    target.dispatchEvent(new Event('click'))
  }
}

async function setup(t, initial = {}, reduced = true, overrides = {}) {
  const root = new Element('div')
  const abort = new AbortController()
  const motion = Object.assign(new EventTarget(), { matches: reduced })
  const frames = new Map()
  let data = initial, id = 0
  const globals = {
    document: { createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag) },
    matchMedia: () => motion,
    requestAnimationFrame: callback => { frames.set(++id, callback); return id },
    cancelAnimationFrame: key => frames.delete(key)
  }
  const previous = Object.getOwnPropertyDescriptors(globalThis)
  Object.assign(globalThis, globals)
  t.after(() => {
    abort.abort()
    for (const name of Object.keys(globals)) {
      if (previous[name]) Object.defineProperty(globalThis, name, previous[name])
      else delete globalThis[name]
    }
  })
  const ctx = { signal: abort.signal, load: async () => data, save: async s => { data = s }, ...overrides }
  const cleanup = await mount(root, ctx)
  const find = sel => root.querySelector(sel)
  const submit = value => {
    find('input').value = value
    find('form').dispatchEvent(new Event('submit', { cancelable: true }))
  }
  return { find, frames, root, abort, cleanup, submit, motion, data: () => data }
}

test('prediction gates observation, then explanation, transfer and replay', async t => {
  const { find, frames, submit, data } = await setup(t)
  const copy = () => find('.ls-copy')
  const steps = () => find('.ls-steps')
  const controls = () => copy().querySelector('.ls-row')
  assert.equal(find('svg').attrs.role, 'img')
  assert.ok(steps().children[1].disabled)
  assert.equal(find('.ls-formula'), undefined)
  copy().click(0)
  assert.ok(find('input').checked && find('input').disabled)
  assert.ok(controls().children[2].disabled)
  assert.equal(find('.ls-response'), undefined)
  controls().click(1)
  assert.equal(document.activeElement, find('.ls-stop'))
  assert.ok(steps().children[2].disabled)
  assert.equal(find('.ls-response'), undefined)
  controls().click(2)
  assert.equal(frames.size, 0)
  find('.ls-response').click(0)
  assert.ok(find('.ls-feedback').textContent)
  assert.ok(steps().children[2].disabled)
  find('.ls-response').click(1)
  assert.equal(document.activeElement, find('.ls-result'))
  assert.ok(find('.ls-result').children.length >= 3)
  find('.ls-response').click()
  assert.ok(find('.ls-formula'))
  find('.ls-response').click(1)
  find('.ls-response').click()
  submit('4')
  assert.ok(!find('.ls-result'))
  submit('5,0')
  steps().click(1)
  controls().click(1)
  await flush()
  assert.equal(restore(data()).paths[0].done, 4)
  assert.equal(data().cursor, 1)
  assert.equal(data().point, 2)
})

test('worked examples remain static, pause at each question and retain a separate bookmark', async t => {
  const { find, frames, submit, data } = await setup(t, {}, false)
  find('.ls-tabs').click(1)
  find('.ls-link').click()
  for (const answer of [1, 2, 0]) {
    assert.equal(find('svg'), undefined)
    assert.ok(find('details'))
    find('.ls-response').click(answer)
    assert.ok(find('.ls-result'))
    find('.ls-response').click()
  }
  submit('18')
  await flush()
  assert.deepEqual(data().paths[1], { done: 4, page: 3, mark: 0 })
  assert.equal(data().paths[0].done, 0)
  assert.equal(frames.size, 0)
  find('.ls-tabs').click(0)
  find('.ls-tabs').click(1)
  assert.ok(find('.ls-result'))
  assert.ok(find('.ls-equation'))
})

test('animation commits only at arrival and abort cancels the next trip', async t => {
  const { find, frames, abort, cleanup, root, data } = await setup(t, {}, false)
  function tick(time) {
    const [key, callback] = frames.entries().next().value
    frames.delete(key)
    callback(time)
  }
  find('.ls-copy').click(1)
  find('.ls-copy').click(1)
  tick(0)
  tick(300)
  assert.equal(data().point, 0)
  tick(1000)
  await flush()
  assert.equal(data().point, 1)
  find('.ls-copy').click(2)
  assert.equal(frames.size, 1)
  abort.abort()
  cleanup()
  assert.equal(frames.size, 0)
  assert.equal(root.children.length, 0)
})

test('load retry and conflict reload recover the saved route and a working writer', async t => {
  let loads = 0, saves = 0
  const { find } = await setup(t, {}, true, {
    async load() {
      if (++loads === 1) throw new Error()
      return { route: loads === 2 ? 0 : 1 }
    },
    async save() { if (++saves === 1) throw { status: 409 } }
  })
  assert.equal(find('.ls-tabs'), undefined)
  find('.ls-warning').click()
  await flush()
  find('.ls-copy').click(2)
  await flush()
  find('.ls-link').click()
  assert.equal(saves, 1)
  find('.ls-warning').click()
  await flush()
  assert.equal(find('.ls-tabs').children[1].attrs['aria-pressed'], 'true')
  find('.ls-link').click()
  await flush()
  assert.equal(saves, 2)
  assert.equal(find('.ls-warning').children.length, 0)
})


test('switching to reduced motion mid-swing keeps the last observed stop and restores manual preference', async t => {
  const { find, frames, motion, data } = await setup(t, { prediction: 2, paths: [{ done: 1, page: 1 }] }, false)
  find('.ls-copy').click(1)
  assert.equal(frames.size, 1)
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  assert.equal(frames.size, 0)
  assert.ok(find('input').disabled)
  assert.equal(find('.ls-response'), undefined)
  find('.ls-copy').click(1)
  await flush()
  assert.equal(data().point, 1)
  motion.matches = false
  motion.dispatchEvent(new Event('change'))
  const box = find('input')
  assert.equal(box.checked, false)
  box.checked = true
  box.dispatchEvent(new Event('change'))
  find('.ls-copy').click(2)
  await flush()
  assert.equal(frames.size, 0)
  assert.equal(restore(data()).still, true)
  assert.equal(restore(data()).point, 2)
})
