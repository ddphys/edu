import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mount } from './index.mjs'
import { labels, resources, tasks } from './prompts.mjs'
import {
  balanced, byId, dimensions, findSets, findTasks, groups, library, limit, presets,
  readLibrary, sizes, titleLength
} from './practice.mjs'

const ids = rows => rows.map(row => row.id)
const sample = { name: 'Review', ids: ['h3', 'm1'] }
const payload = (...sets) => ({ version: 1, sets })

test('18 distinct prompts each have a worked self-check and valid group labels', () => {
  assert.equal(tasks.length, 18)
  for (const field of ['id', 'title', 'text', 'steps']) {
    assert.equal(new Set(tasks.map(t => t[field])).size, tasks.length)
  }
  for (const t of tasks) {
    assert.match(t.id, /^[a-z]\d+$/)
    assert.ok(t.steps.length > 50 && t.result.trim() && t.tags.trim())
    for (const d of dimensions) assert.ok(labels[d][t[d]])
  }
  for (const d of dimensions) {
    const rows = groups(tasks, d)
    assert.equal(rows.length, Object.keys(labels[d]).length)
    assert.deepEqual(rows.map(([, items]) => items.length), rows.map(() => tasks.length / rows.length))
    assert.deepEqual(ids(rows.flatMap(([, items]) => items)).sort(), ids(tasks).sort())
  }
})

test('numeric results agree with independent calculations in the displayed units', () => {
  const numbers = id => byId.get(id).result.replace(/(?<=\d) (?=\d{3})/g, '').replaceAll(',', '.')
    .match(/\d+(?:\.\d+)?/g).map(Number)
  const expected = {
    m1: -2 + .75 * 12, m2: (12 + 8) / 10, m3: 10 - 408 / 48,
    h1: 140 * (90 - 60), h2: (200 * 18 + 100 * 63) / 300,
    h3: (.22 * 4200 * 50 - .03 * 336000) / (.25 * 4200),
    e1: 9 / 30, e2: 18 ** 2 / 36 * 120, e3: 4.5 * 300 / (1.5 * 150),
    w1: 340 * .6 / 2, w2: .84 * 2 / (.52 - .12), w3: Math.sqrt(4),
    o3: 1.25 * 4 / 25
  }
  for (const [id, value] of Object.entries(expected)) {
    assert.ok(Math.abs(value - numbers(id)[0]) < 1e-10, id)
  }
  const photons = .33e-3 * .002 * 600e-9 / (6.6e-34 * 3e8)
  assert.ok(Math.abs(photons / 1e12 - numbers('q2')[0]) < 1e-10)
  assert.ok(byId.get('q2').result.includes('10¹²'))
  const work = [4, 4.8, 5.6].map((e, i) => e - 1.6 * (i + 1) / 2)
  assert.ok(work.every(a => Math.abs(a - numbers('q3')[0]) < 1e-10))
  assert.ok(Math.abs((3.52 - work[0]) / 1.6 - numbers('q3').at(-1)) < 1e-10)
})

test('search intersects words, metadata and filters and normalizes decimal punctuation', () => {
  assert.deepEqual(findTasks({}), tasks)
  assert.deepEqual(ids(findTasks({ query: ' 0.75  ' + labels.skill.calc.toUpperCase(), level: '1' })), ['m1'])
  assert.deepEqual(ids(findTasks({ topic: 'heat', level: 3, skill: 'calc' })), ['h3'])
  assert.deepEqual(findTasks({ topic: 'heat', level: 3, skill: 'data' }), [])
  assert.deepEqual(groups([], 'topic'), [])
  const rows = [sample, { name: 'Workshop', ids: ['o3'] }]
  assert.equal(findSets(rows, 'WORK ' + byId.get('o3').title)[0], rows[1])
  assert.deepEqual(findSets(rows, 'review ' + labels.topic.light), [])
  assert.deepEqual(findSets(rows, 'REVIEW 0.75'), [sample])
})

test('all preset sizes attain the even distribution bound and avoid the two-set cycle', () => {
  for (const size of sizes) {
    const stream = presets(tasks, size)
    const seen = new Set()
    const all = new Set()
    const n = Math.max(3, 18 / size)
    for (let i = 0; i < n; i++) {
      const current = i ? stream.advance() : stream.preview()
      assert.deepEqual(stream.preview(), current)
      assert.ok(current.hasNext)
      assert.equal(new Set(current.ids).size, size)
      seen.add(current.ids.toSorted().join())
      for (const id of current.ids) all.add(id)
      for (const dim of dimensions) {
        const counts = Object.keys(labels[dim]).map(key =>
          current.ids.filter(id => String(byId.get(id)[dim]) === key).length)
        assert.ok(Math.max(...counts) - Math.min(...counts) <= 1)
      }
    }
    assert.equal(seen.size, n)
    assert.equal(all.size, tasks.length)
  }
})

test('small pools stay filtered, including an exhausted pool and a single optimum', () => {
  const pool = findTasks({ topic: 'heat' })
  const before = structuredClone(pool)
  for (const subset of [[], pool.slice(1), pool]) {
    const stream = presets(subset, 6)
    assert.deepEqual(stream.advance(), { ids: ids(subset), hasNext: false })
  }
  assert.deepEqual(before, pool)
  assert.throws(() => balanced(tasks, 2), RangeError)
  assert.throws(() => balanced([...tasks, tasks[0]], 3), RangeError)
})

test('all 448 combinations of filters and sizes respect the available pool', () => {
  const choices = key => ['', ...Object.keys(labels[key])]
  for (const topic of choices('topic')) for (const level of choices('level')) {
    for (const skill of choices('skill')) for (const size of sizes) {
      const pool = findTasks({ topic, level, skill })
      const stream = presets(pool, size)
      const optimum = balanced(pool, size).score
      for (const { ids: selected } of [stream.preview(), stream.advance()]) {
        assert.equal(new Set(selected).size, Math.min(pool.length, size))
        assert.equal(selected.length, new Set(selected).size)
        assert.ok(selected.every(id => pool.includes(byId.get(id))))
        let pairs = 0
        selected.forEach((id, i) => {
          for (const other of selected.slice(i + 1)) {
            pairs += dimensions.filter(key => byId.get(id)[key] === byId.get(other)[key]).length
          }
        })
        assert.equal(pairs, optimum)
      }
    }
  }
})

test('cycling a small pool offers every equally balanced set before reusing one', () => {
  const pool = tasks.filter(t => ['m1', 'h2', 'e3', 'w1'].includes(t.id))
  const stream = presets(pool, 3)
  const first = stream.preview().ids
  const second = stream.advance().ids
  assert.notDeepEqual(first.toSorted(), second.toSorted())
  assert.deepEqual(stream.advance().ids.toSorted(), first.toSorted())
  for (const set of [first, second]) {
    for (const d of dimensions) assert.equal(new Set(set.map(id => byId.get(id)[d])).size, 3)
  }
})

test('saved format preserves order and stays within the host limit', () => {
  assert.deepEqual(readLibrary({}), [])
  const records = Array.from({ length: limit }, (_, i) => ({
    name: String(i).padStart(titleLength, 'x'), ids: ids(tasks).reverse()
  }))
  const data = payload(...records)
  assert.ok(Buffer.byteLength(JSON.stringify(data)) < 128 * 1024)
  assert.deepEqual(readLibrary(data), records)
  assert.notEqual(readLibrary(data)[0].ids, records[0].ids)
  for (const bad of [null, [], { version: 2, sets: [] }, payload(...records, sample),
    payload(sample, { ...sample, name: 'REVIEW' }), payload({ ...sample, name: ' ' }),
    payload({ ...sample, name: 'x'.repeat(titleLength + 1) }),
    ...[[], ['m1', 'm1'], ['missing']].map(ids => payload({ ...sample, ids }))]) {
    assert.throws(() => readLibrary(bad))
  }
})

test('writes are serialized and persisted IDs reopen in the saved order', async () => {
  let data = {}
  const gate = Promise.withResolvers()
  const ctx = {
    signal: new AbortController().signal, load: async () => data,
    save: async next => { await gate.promise; data = structuredClone(next) }
  }
  const store = library(ctx)
  assert.equal(await store.write([sample]), false)
  await store.load()
  const saving = store.write([sample])
  assert.equal(store.ready, false)
  assert.equal(await store.write([]), false)
  assert.equal(await store.load(), false)
  gate.resolve()
  assert.equal(await saving, true)
  assert.deepEqual(data, payload(sample))
  const reopened = library(ctx)
  await reopened.load()
  assert.deepEqual(reopened.named('review'), sample)
  assert.ok(await reopened.write([]))
  assert.deepEqual(data, payload())
})

test('conflicts and failures preserve the last good state and require reload', async () => {
  for (const status of [409, 500]) {
    let data = payload(sample), calls = 0
    const store = library({
      signal: new AbortController().signal, load: async () => data,
      save: async () => { calls++; throw Object.assign(Error(), { status }) }
    })
    await store.load()
    assert.equal(await store.write([]), false)
    assert.ok(store.warning)
    assert.equal(store.ready, false)
    assert.deepEqual(store.sets, [sample])
    data = payload({ ...sample, ids: ['unknown'] })
    assert.equal(await store.load(), false)
    assert.equal(await store.write([]), false)
    assert.equal(calls, 1)
    data = payload()
    assert.ok(await store.load())
    assert.equal(store.warning, '')
    assert.deepEqual(store.sets, [])
  }
})

test('aborted mounts and delayed loads cannot initiate a save', async () => {
  await mount(null, { signal: AbortSignal.abort() })
  const controller = new AbortController()
  const gate = Promise.withResolvers()
  const store = library({ signal: controller.signal, load: () => gate.promise, save: assert.fail })
  const loading = store.load()
  controller.abort()
  gate.resolve(payload(sample))
  assert.equal(await loading, false)
  assert.equal(await store.write([]), false)
  assert.deepEqual(store.sets, [])
})

test('annotated links are distinct, clean HTTPS publisher URLs', () => {
  assert.equal(new Set(resources.map(row => row[2])).size, 6)
  for (const [name, description, href] of resources) {
    const url = new URL(href)
    assert.equal(url.protocol, 'https:')
    assert.ok(['fipi.ru', 'www.thenational.academy', 'foxford.ru'].includes(url.host))
    assert.equal(url.username + url.password + url.hash + url.search, '')
    assert.ok(name && description.length > 30)
  }
})

test('print CSS suppresses controls, keeps tasks together and starts a new answer page', () => {
  const print = readFileSync(new URL('./style.css', import.meta.url), 'utf8').split('@media print')[1]
  assert.match(print, /\.collection \.cl-screen\s*\{\s*display: none/)
  assert.match(print, /\.collection \.cl-print\s*\{\s*display: block/)
  assert.match(print, /\.cl-paper article\s*\{[^}]*break-inside: avoid/)
  assert.match(print, /\.cl-answers\s*\{[^}]*break-before: page/)
})

// Minimal delegated-event fixture. It checks state and text order, not browser layout.
class Element extends EventTarget {
  dataset = {}
  children = []
  value = ''
  className = ''
  constructor(tag) { super(); this.tag = tag }
  append(...nodes) {
    this.children.push(...nodes)
    if (this.tag === 'select' && this.children.length === 1) this.value = nodes[0].value
  }
  prepend(...nodes) { this.children.unshift(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  set textContent(text) { this.replaceChildren(text) }
  get textContent() { return this.children.map(child => child.textContent ?? child).join('') }
  setAttribute(key, value) { this[key] = value }
  closest() { return this }
  focus() {}
  scrollIntoView() {}
  find(predicate) {
    if (predicate(this)) return this
    for (const child of this.children) {
      const found = child.find?.(predicate)
      if (found) return found
    }
  }
  querySelector(selector) {
    if (selector.startsWith('.')) return this.find(n => n.className.split(' ').includes(selector.slice(1)))
    return this.find(n => n.dataset.action === selector.split('"')[1])
  }
}

test('mounted builder handles filtered deletion, undo, ordering and independent print consent', async t => {
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  globalThis.document = { createElement: tag => new Element(tag) }
  const root = new Element('main')
  const other = { name: '<b>Workshop</b>', ids: ['o3'] }
  let data = payload(sample, other)
  const stop = await mount(root, {
    signal: new AbortController().signal, load: async () => data,
    save: async changed => { data = changed }, toast() {}
  })
  function dispatch(type, target) {
    assert.ok(target)
    root.dispatchEvent(Object.defineProperty(new Event(type), 'target', { value: target }))
  }
  function click(key) {
    const button = root.find(n => n.dataset.action === key)
    assert.ok(button && !button.disabled, key)
    dispatch('click', button)
  }
  const paper = root.querySelector('.cl-print')
  click('saved')
  const search = root.querySelector('.cl-panel').find(n => n.type === 'search')
  search.value = 'work'
  dispatch('input', search)
  assert.equal(root.find(n => n.dataset.action === 'open:0'), undefined)
  click('open:1')
  assert.ok(paper.textContent.includes(other.name))
  click('auto')
  click('another')
  click('use')
  assert.equal(paper.querySelector('.cl-paper').children.length, 8)
  click('undo')
  assert.ok(paper.textContent.includes(other.name))
  click('toggle:m1')
  click('up:m1')
  click('read')
  const reader = root.querySelector('.cl-reader')
  assert.equal(reader.querySelector('.cl-answers'), undefined)
  click('reveal')
  assert.ok(reader.textContent.includes(byId.get('o3').steps))
  assert.equal(paper.querySelector('.cl-answers'), undefined)
  const check = reader.find(n => n.dataset.key === 'answers')
  check.checked = true
  dispatch('change', check)
  const answers = paper.querySelector('.cl-answers')
  assert.ok(answers.textContent.indexOf(byId.get('m1').steps) >= 0)
  assert.ok(answers.textContent.indexOf(byId.get('o3').steps) > answers.textContent.indexOf(byId.get('m1').steps))
  click('back')
  assert.equal(paper.querySelector('.cl-answers'), undefined)
  click('saved')
  search.value = 'work'
  dispatch('input', search)
  click('ask:1')
  assert.equal(data.sets.length, 2)
  click('delete:1')
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(data, payload(sample))
  stop()
  const before = paper.textContent
  click('clear')
  assert.equal(paper.textContent, before)
})
