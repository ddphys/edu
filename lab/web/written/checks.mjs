import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as settle } from 'node:timers/promises'
import { cases } from './cases.mjs'
import { figure } from './figures.mjs'
import { mount } from './index.mjs'
import { canCompare, createSaver, currentEntry, limits, maxBytes, modes, openBook, prompts } from './notebook.mjs'

test('six case results agree with independent SI calculations', () => {
  const speed = 0.2 * 6 / 0.6
  const heat = 1.5 * 0.002 * 1e5 + 2.5 * 2e5 * 0.003
  const voltage = 12 / (1 + 1 / 6 + 1 / 3)
  const a = 0.8 / (1 + 6 / 2)
  const b = 0.8 - a
  const current = 0.5 * 0.2 * 3 / 2
  const expected = {
    impact: [speed ** 2 / 20], gas: [heat], circuit: [voltage ** 2 / 6 * 120],
    lens: [a, 1 / (1 / a + 1 / b)], light: [6.6e-34 * 8e14 / 1.6e-19 - 2],
    loop: [current, 0, current]
  }
  assert.deepEqual(cases.map(c => c.id), Object.keys(expected))
  assert.deepEqual(cases.map(c => c.flaw.first), [2, 3, 4, 2, 3, 2])
  for (const c of cases) {
    const values = c.answer.match(/\d+(?:,\d+)?/g).map(v => Number(v.replace(',', '.')))
    assert.equal(values.length, expected[c.id].length)
    values.forEach((v, i) => assert.ok(Math.abs(v - expected[c.id][i]) < 1e-9, c.id))
    assert.ok(c.steps.length >= 2 && c.steps.every(s => s.length === 3))
    assert.ok(c.flaw.lines[c.flaw.first - 1])
    assert.ok([c.condition, c.ask, c.diagram, c.si, c.check, c.prompt, c.flaw.why, c.flaw.fix,
      ...c.flaw.lines, ...c.steps.flat(), ...c.change, ...c.review].every(v => v.trim().length))
    assert.notDeepEqual(prompts(c, 'guide'), prompts(c, 'flaw'))
  }
})

test('reveal needs visible text and a valid line in flaw mode', () => {
  for (const c of cases) {
    for (const draft of ['', ' \t\n', '\u200b\ufeff', '\u0001']) {
      for (const mode of modes) assert.equal(canCompare(mode, { draft, pick: 1 }, c), false)
    }
    assert.equal(canCompare('guide', { draft: 'Δp = 0' }, c), true)
    for (const pick of [null, undefined, 0, -1, 1.5, '1', c.flaw.lines.length + 1]) {
      assert.equal(canCompare('flaw', { draft: 'x', pick }, c), false)
    }
    for (let pick = 1; pick <= c.flaw.lines.length; pick++) {
      assert.equal(canCompare('flaw', { draft: 'x', pick }, c), true)
    }
  }
})

test('malformed, oversized and inconsistent entries cannot replace valid drafts', () => {
  const book = openBook({})
  const entry = currentEntry(book)
  for (const edit of [{ pick: 1 }, { checks: [true] }, { revealed: true }, { revision: 'x' },
    { draft: 'x'.repeat(limits.guide.draft + 1) }, { checks: entry.checks.map(() => 'fake') }]) {
    assert.throws(() => openBook({ ...book, entries: { 'guide/impact': { ...entry, ...edit } } }))
  }
  for (const invalid of [null, [], { ...book, schema: 2 }, { ...book, mode: 'unknown' },
    { ...book, entries: { 'guide/impact/extra': entry } }]) assert.throws(() => openBook(invalid))
})

test('all twelve full math drafts and revisions fit the host budget', () => {
  const book = openBook({})
  for (const mode of modes) for (const c of cases) {
    book.mode = mode
    book.id = c.id
    const entry = currentEntry(book)
    entry.draft = '∫'.repeat(limits[mode].draft)
    entry.revision = '∑'.repeat(limits[mode].revision)
    entry.revealed = true
    entry.pick = mode === 'flaw' ? c.flaw.first : null
    entry.checks.fill('unsure')
  }
  const json = JSON.stringify(book)
  assert.ok(Buffer.byteLength(json) <= maxBytes)
  const restored = openBook(JSON.parse(json))
  assert.deepEqual(restored, book)
  assert.equal(Object.keys(restored.entries).length, 12)
})

test('one save at a time, coalesced latest edit survives close', async () => {
  const pending = Promise.withResolvers()
  const writes = [], states = []
  const saver = createSaver(async data => {
    writes.push(data)
    if (writes.length === 1) await pending.promise
  }, state => states.push(state))
  const data = { value: 1 }
  saver.update(data, true)
  data.value = 2
  saver.update(data, true)
  data.value = 3
  saver.update(data)
  saver.close()
  assert.deepEqual(writes, [{ value: 1 }])
  assert.equal(saver.dirty(), true)
  pending.resolve()
  await settle()
  assert.deepEqual(writes, [{ value: 1 }, { value: 3 }])
  assert.equal(saver.dirty(), false)
  assert.equal(states.includes('saved'), false)
})

test('retry latest edit on failure, never force a stale version over a conflict', async () => {
  for (const status of [500, 409]) {
    const states = [], writes = []
    const saver = createSaver(async data => {
      writes.push(data)
      if (writes.length === 1) throw Object.assign(new Error(), { status })
    }, state => states.push(state))
    saver.update(1, true)
    await settle()
    assert.equal(states.at(-1), status === 409 ? 'conflict' : 'failed')
    saver.update(2, true)
    saver.retry()
    await settle()
    assert.deepEqual(writes, status === 409 ? [1] : [1, 2])
    assert.equal(saver.dirty(), status === 409)
    saver.close()
  }
})

test('byte guard counts JSON escaping and recovers after shortening', async () => {
  const states = [], writes = []
  const saver = createSaver(async data => writes.push(data), state => states.push(state))
  saver.update('\u0001'.repeat(22000), true)
  assert.equal(states.at(-1), 'large')
  assert.equal(writes.length, 0)
  saver.update('ok', true)
  await settle()
  assert.deepEqual(writes, ['ok'])
  assert.equal(states.at(-1), 'saved')
  saver.close()
})

// Exercise mount and event handlers offline. This fixture does not simulate layout.
class Element extends EventTarget {
  constructor(tag) {
    super()
    this.tag = tag
    this.children = []
    this.attributes = {}
    this.className = ''
  }
  append(...children) { this.children.push(...children) }
  replaceChildren(...children) { this.children = children }
  setAttribute(key, value) { this.attributes[key] = String(value) }
  set textContent(value) { this.replaceChildren(value) }
  get textContent() { return this.children.map(c => typeof c === 'string' ? c : c.textContent).join('') }
  all(selector) {
    return this.children.filter(c => c instanceof Element).flatMap(c =>
      [c, ...c.all(selector)].filter(n => n.tag === selector || n.className.split(' ').includes(selector)))
  }
  querySelector(selector) {
    const group = selector.split(' ')[0].slice(1)
    return this.all(group)[0].all('button').find(n => n.attributes['aria-pressed'] === 'true')
  }
  focus() {}
  scrollIntoView() {}
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')) }
  edit(value, event = 'input') { this.value = value; this.dispatchEvent(new Event(event)) }
}

function fixture(t) {
  globalThis.document = { createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag) }
  globalThis.window = new EventTarget()
  const controller = new AbortController()
  t.after(() => {
    controller.abort()
    delete globalThis.window
    delete globalThis.document
  })
  return { root: new Element('div'), controller, signal: controller.signal }
}

test('lens tips align through the center and gas x coordinates match the volumes', t => {
  fixture(t)
  const drawing = id => figure(cases.find(c => c.id === id))
  const paths = drawing('lens').all('path').map(p => p.attributes.d)
  for (const line of ['M50 88 L50 67', 'M112 150 L112 24', 'M298 88 L298 151']) assert.ok(paths.includes(line))
  assert.equal((298 - 112) / (112 - 50), (151 - 88) / (88 - 67))
  const points = drawing('gas').all('circle').map(p => Number(p.attributes.cx))
  assert.equal((points[0] - 60) / (points[2] - 60), 2 / 5)
  assert.equal(points[0], points[1])
})

test('all tasks in both modes gate, compare, revise, save, restore and reset independently', async t => {
  const { root, signal } = fixture(t)
  let saved = {}
  const ctx = { signal, load: async () => saved, save: async data => { saved = openBook(data) } }
  const one = selector => root.all(selector)[0]
  const buttons = selector => one(selector).all('button')
  const cleanup = await mount(root, ctx)
  for (const [index, mode] of modes.entries()) {
    buttons('wr-modes')[index].click()
    for (const [i, c] of cases.entries()) {
      buttons('wr-tasks')[i].click()
      assert.equal(one('svg').attributes['aria-label'], c.diagram)
      assert.equal(one('wr-solution'), undefined)
      assert.equal(one('primary').disabled, true)
      const text = '<b>draft</b> ' + mode + i
      one('textarea').edit(text)
      if (mode === 'flaw') {
        assert.equal(one('primary').disabled, true)
        root.all('input')[i === 0 ? 0 : c.flaw.first - 1].edit('on', 'change')
      }
      assert.equal(one('primary').disabled, false)
      one('primary').click()
      assert.equal(one('wr-raw').textContent, text)
      assert.equal(one('wr-answer').textContent, c.answer)
      if (mode === 'flaw') assert.ok(one('wr-correction').textContent.includes(c.flaw.fix))
      one('select').edit('other', 'change')
      one('textarea').edit('revised ' + i)
      one('textarea').dispatchEvent(new Event('blur'))
      await settle()
      const entry = currentEntry(saved)
      assert.equal(entry.draft, text)
      assert.equal(entry.revision, 'revised ' + i)
      assert.equal(entry.checks[0], 'other')
    }
  }
  cleanup()
  assert.equal(root.children.length, 0)
  await mount(root, ctx)
  assert.equal(one('textarea').value, 'revised 5')
  assert.equal(one('select').value, 'other')
  buttons('wr-row')[0].click()
  buttons('wr-row')[1].click()
  assert.equal(one('textarea').value, 'revised 5')
  buttons('wr-row')[0].click()
  buttons('wr-row')[0].click()
  await settle()
  assert.equal(one('wr-solution'), undefined)
  assert.equal(saved.entries['flaw/loop'], undefined)
  assert.equal(saved.entries['guide/loop'].revision, 'revised 5')
})

test('load failure blocks editing, conflict offers confirmed reload and preserves draft on cancel', async t => {
  const { root, signal } = fixture(t)
  let loads = 0, writes = 0
  const actions = () => root.all('wr-alert')[0].all('button')
  await mount(root, {
    signal, load: async () => ++loads === 1 ? { schema: 999 } : {},
    save: async () => { writes++; throw Object.assign(new Error(), { status: 409 }) }
  })
  assert.equal(root.all('textarea').length, 0)
  actions()[0].click()
  await settle()
  root.all('textarea')[0].edit('draft')
  root.all('textarea')[0].dispatchEvent(new Event('blur'))
  await settle()
  assert.equal(actions().length, 1)
  actions()[0].click()
  actions()[1].click()
  assert.equal(root.all('textarea')[0].value, 'draft')
  assert.equal(loads, 2)
  actions()[0].click()
  actions()[0].click()
  await settle()
  assert.equal(root.all('textarea')[0].value, '')
  assert.equal(loads, 3)
  assert.equal(writes, 1)
})

test('aborting an unfinished load cannot redraw or save', async t => {
  const { root, signal, controller } = fixture(t)
  const pending = Promise.withResolvers()
  const mounting = mount(root, { signal, load: () => pending.promise, save: assert.fail })
  controller.abort()
  pending.resolve({})
  const cleanup = await mounting
  cleanup()
  assert.deepEqual(root.children, [])
})

test('pending edit warns before leaving and abort flushes the last draft once', async t => {
  const { root, signal, controller } = fixture(t)
  const writes = []
  const cleanup = await mount(root, { signal, load: async () => ({}), save: async data => writes.push(data) })
  root.all('textarea')[0].edit('latest')
  const leave = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  assert.equal(leave(), false)
  controller.abort()
  cleanup()
  await settle()
  assert.equal(leave(), true)
  assert.equal(writes.length, 1)
  assert.equal(currentEntry(writes[0]).draft, 'latest')
})
