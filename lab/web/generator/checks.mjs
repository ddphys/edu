import test from 'node:test'
import assert from 'node:assert/strict'
import { templates, makePool, batch, signature } from './catalog.mjs'
import { mount } from './index.mjs'

// Read the given numbers from each student prompt, independent of generator ticks.
function solve(id, convert, text) {
  const values = text.match(/\d+(?:,\d+)?/g).map(s => Number(s.replace(',', '.')))
  const [a, b, c, constant] = values
  switch (id) {
    case 'motion': return (convert ? a / 3.6 : a) * b
    case 'force': return b / (convert ? a / 1000 : a)
    case 'spring': return 0.5 * a * (convert ? b / 100 : b) ** 2
    case 'lift':
      assert.equal(constant, 10)
      return a * constant * (convert ? b / 100 : b) / c
    case 'current': return (a / b) * (convert ? 1000 : 1)
    case 'heat':
      assert.equal(constant, 4200)
      assert.ok(c > b)
      return (convert ? a / 1000 : a) * (c - b) * constant
    default: assert.fail(id)
  }
}

test('every displayed problem gives the saved number and worked final result', () => {
  const all = new Set()
  assert.equal(templates.length, 6)
  for (const { id } of templates) for (const convert of [false, true]) {
    const pool = makePool(id, convert)
    assert.equal(pool.items.length, pool.axes.reduce((p, a) => p * a.ticks.length, 1))
    assert.ok(pool.items.length >= 100)
    for (const { task, result, key, givens } of pool.items) {
      assert.equal(task.type, 'number')
      assert.ok(Number.isInteger(task.level) && task.level >= 1 && task.level <= 5)
      assert.equal(task.tolerance, 0)
      assert.equal(task.hints.length, 2)
      for (const [s, max] of [[task.title, 120], [task.topic, 80], [task.solution, 4000],
        [task.text, 4000], ...task.hints.map(h => [h, 500])]) {
        assert.ok(s.trim() && s.length <= max)
        assert.doesNotMatch(s, /undefined|NaN|Infinity|\d\.\d/)
      }
      for (const given of givens) assert.ok(task.text.includes(given))
      const [display, unit] = result.split('\u00a0')
      assert.ok(unit && task.solution.endsWith(' = ' + result + '.'))
      assert.equal(Number(display.replace(',', '.')), task.answer)
      assert.ok(task.answer > 0 && task.answer <= 1e12)
      const solved = solve(id, convert, task.text)
      assert.ok(Math.abs(solved - task.answer) < 1e-8, task.text)
      assert.equal(signature(task.text), key)
      assert.ok(!all.has(key))
      all.add(key)
    }
  }
  assert.equal(all.size, 1742)
})

test('fixed seed, stable prefix, no replacement, finite bounds', () => {
  const pool = makePool('motion', false)
  const rows = batch(pool, 2026, 6)
  assert.deepEqual(rows.map(row => row.task.answer), [198, 128, 72, 70, 153, 147])
  assert.deepEqual(batch(makePool('motion', false), 2026, 100).slice(0, 6), rows)
  assert.notDeepEqual(batch(pool, 2027, 6), rows)
  for (const seed of [0, 1, 2026, 999999]) {
    assert.equal(new Set(batch(pool, seed, 100).map(row => row.key)).size, 100)
  }
  for (const seed of [-1, 1000000, NaN, 0.1, '1']) assert.throws(() => batch(pool, seed, 1), RangeError)
  for (const count of [0, 101, Infinity, 2.5]) assert.throws(() => batch(pool, 0, count), RangeError)
  assert.throws(() => makePool('unknown', true), RangeError)
  assert.throws(() => makePool('motion', 'false'), RangeError)
})

test('deduplication respects visible text, units and equivalent decimal separators', () => {
  assert.equal(signature(' 2.3\u00a0m/s\n'), signature('2,3 m/s'))
  assert.notEqual(signature('4 m/s 3 s'), signature('6 m/s 2 s'))
  assert.notEqual(signature('1 mW'), signature('1 MW'))
  assert.notEqual(signature('2 m'), signature('2 m²'))
  assert.equal((2.31).toFixed(1), (2.34).toFixed(1))
  assert.ok(Math.abs(2.31 * 50 - 115) > 0.1)
  assert.ok(Math.abs(2.34 * 50 - 115) > 0.1)
})

// Only the DOM operations used by mount. Keep tests offline and dependency-free.
class Element {
  constructor(tag) {
    this.tag = tag
    this.children = []
    this.dataset = {}
    this.events = {}
    this.attr = {}
    this.classList = { toggle: () => {} }
  }
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  set textContent(s) { this.children = [s] }
  get textContent() { return this.children.map(n => n.textContent ?? n).join('') }
  setAttribute(name, value) { this.attr[name] = value }
  addEventListener(name, fn, options) { this.events[name] = { fn, ...options } }
  remove() { this.removed = true }
  closest(tag) { return this.tag === tag ? this : null }
  find(cls) {
    if (this.className === cls) return this
    for (const node of this.children) {
      const match = node.find?.(cls)
      if (match) return match
    }
  }
  fire(name, target = this) {
    const event = this.events[name]
    if (event && !event.signal.aborted) return event.fn({ target })
  }
}

async function setup(t, api, role = 'teacher') {
  const previous = globalThis.document
  globalThis.document = { createElement: tag => new Element(tag) }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const root = new Element('section')
  const ctrl = new AbortController()
  t.after(() => ctrl.abort())
  const cleanup = await mount(root, { user: { id: 1, role }, api, signal: ctrl.signal })
  const find = cls => root.find('g-' + cls)
  return { root, find, ctrl, cleanup, save: root.find('primary'), list: find('list'),
    all: find('head')?.children[0].children[0] }
}

const items = tasks => ({ items: tasks.map((task, i) => ({ id: i + 1, task, version: 1, published: null })) })
const first = batch(makePool('motion', false), 2026, 6).map(row => row.task)
const box = (list, i) => list.children[i].children[0].children[0]
function pick(list, i) {
  const input = box(list, i)
  input.checked = true
  list.fire('change', input)
}

test('student has no workshop, preview or API access', async t => {
  let calls = 0
  const { root, save } = await setup(t, () => { calls++ }, 'student')
  assert.equal(calls, 0)
  assert.equal(save, undefined)
  assert.equal(root.children.length, 1)
  assert.equal(typeof root.children[0], 'string')
})

test('preview is separate from selecting, preflight excludes changed bank and saves only marked tasks', async t => {
  const calls = []
  const ui = await setup(t, async (path, body) => {
    calls.push({ path, body })
    if (path === '/bank') return items(calls.length === 1 ? [first[0]] : [first[0], first[1]])
    return items(body.tasks)
  })
  assert.ok(box(ui.list, 0).disabled && ui.save.disabled)
  ui.list.fire('click', ui.list.children[4].children[1])
  assert.equal(ui.find('question').textContent, first[4].text)
  assert.equal(ui.find('solution').textContent, first[4].solution)
  assert.ok(ui.save.disabled)
  pick(ui.list, 1)
  pick(ui.list, 3)
  await ui.save.fire('click')
  assert.deepEqual(calls.map(c => c.path), ['/bank', '/bank', '/import'])
  assert.deepEqual(calls[2].body.tasks, [first[3]])
  assert.match(calls[2].body.requestId, /^[0-9a-f-]{36}$/)
  assert.ok(ui.save.disabled && box(ui.list, 1).disabled && box(ui.list, 3).disabled)
  await ui.save.fire('click')
  assert.equal(calls.length, 3)
})

test('all duplicates skip POST, batch control changes cannot save stale keys', async t => {
  const calls = []
  const ui = await setup(t, async path => {
    calls.push(path)
    return items(calls.length === 1 ? [] : first)
  })
  ui.all.checked = true
  ui.all.fire('change')
  await ui.save.fire('click')
  assert.deepEqual(calls, ['/bank', '/bank'])
  assert.ok(ui.all.disabled && ui.save.disabled)
  ui.find('modes').children[1].fire('click')
  assert.equal(ui.find('question').textContent, batch(makePool('motion', true), 2026, 6)[0].task.text)
  pick(ui.list, 2)
  ui.find('next').fire('click')
  assert.ok(ui.save.disabled)
  const size = ui.find('fields').children[2].children[1]
  size.value = '101'
  size.fire('input')
  assert.ok(ui.find('workspace').hidden && ui.save.disabled)
  assert.equal(ui.list.children.length, 0)
})

test('lost response freezes edits and retries the same payload and UUID', async t => {
  const posts = []
  const ui = await setup(t, async (path, body) => {
    if (path === '/bank') return items([])
    posts.push(structuredClone(body))
    if (posts.length === 1) throw new Error('lost')
    return items(body.tasks)
  })
  pick(ui.list, 2)
  const attempt = ui.save.fire('click')
  await ui.save.fire('click')
  await attempt
  assert.ok(ui.find('next').disabled && !ui.save.disabled)
  assert.equal(posts.length, 1)
  await ui.save.fire('click')
  assert.deepEqual(posts[0], posts[1])
  assert.equal(posts.length, 2)
  assert.ok(!ui.find('next').disabled && ui.save.disabled)
})

test('bank failure and 409 block further writes until reload', async t => {
  let reads = 0
  const ui = await setup(t, async path => {
    if (path === '/bank' && ++reads > 1) return items([])
    throw Object.assign(new Error('conflict'), { status: 409 })
  })
  pick(ui.list, 0)
  assert.ok(ui.save.disabled)
  const reload = ui.find('notice').children[1]
  assert.equal(reload.hidden, false)
  await reload.fire('click')
  assert.ok(!ui.save.disabled)
  await ui.save.fire('click')
  assert.ok(ui.save.disabled && !reload.hidden && box(ui.list, 0).checked)
  await reload.fire('click')
  assert.ok(!ui.save.disabled)
})

test('navigation while checking the bank prevents import and detaches events', async t => {
  const wait = Promise.withResolvers()
  let calls = 0
  const ui = await setup(t, () => ++calls === 1 ? items([]) : wait.promise)
  pick(ui.list, 0)
  const attempt = ui.save.fire('click')
  ui.ctrl.abort()
  wait.resolve(items([]))
  await attempt
  ui.cleanup()
  await ui.save.fire('click')
  assert.equal(calls, 2)
  assert.ok(ui.find('workshop').removed)
})
