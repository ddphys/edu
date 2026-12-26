import test from 'node:test'
import assert from 'node:assert/strict'
import { areas, deck, kinds } from './deck.mjs'
import { addPersonal, dateLabel, dayAt, interval, limit, queue, rate, readState } from './review.mjs'
import { mount } from './index.mjs'

const start = Date.UTC(2026, 4, 3, 12)
const day = 86400000
const today = dayAt('UTC', start)
const empty = () => ({ ...readState({}), zone: 'UTC' })
const prompt = { area: 'motion', kind: 'fact', question: '  <b>2</b>  ', answer: '  2  ' }
const roundTrip = state => readState(JSON.parse(JSON.stringify(state)))

test('30 distinct prompts, two of each type per area', () => {
  assert.equal(Object.keys(areas).length, 5)
  assert.equal(Object.keys(kinds).length, 3)
  for (const key of ['id','question','answer']) assert.equal(new Set(deck.map(c => c[key])).size, 30)
  for (const area in areas) for (const kind in kinds)
    assert.equal(deck.filter(c => c.area === area && c.kind === kind && c.answer.trim()).length, 2)
})

test('fixed reviews advance at 1, 4, 11 and 25 days and stop growing', () => {
  let state = empty(), offset = 0
  for (const expected of [1, 4, 11, 25, 39]) {
    state = roundTrip(rate(state, 'm1', false, start + offset * day))
    const r = state.reviews.m1
    assert.equal(r.due, today + expected)
    assert.throws(() => rate(state, 'm1', true, start + offset * day))
    offset = expected
  }
})

test('overdue first, once per card, May 4 miss on May 9 comes back May 10', () => {
  let state = rate(empty(), 'h1', false, start)
  state = rate(state, 'm1', false, start + day)
  assert.deepEqual(queue(state, today + 6).due.map(c => c.id), ['h1', 'm1'])
  state = roundTrip(rate(state, 'h1', true, start + 6 * day))
  const r = state.reviews.h1
  assert.equal(r.due, today + 7)
  assert.deepEqual([r.misses, r.box, r.again], [1, 0, true])
  assert.equal(queue(state, today + 6).due.length, 1)
  assert.equal(queue(state, today + 7).due.length, 2)
})

test('adaptive rule responds to elapsed days and misses, retains existing dates on switch', () => {
  let state = rate(empty(), 'm1', false, start)
  const before = structuredClone(state.reviews)
  state = roundTrip({ ...state, schedule: 'adaptive' })
  assert.deepEqual(state.reviews, before)
  state = rate(state, 'm1', false, start + day)
  assert.equal(state.reviews.m1.gap, 2)
  state = rate(state, 'm1', false, start + 3 * day)
  const r = state.reviews.m1
  assert.equal(interval(r, 'adaptive', false, r.due), 8)
  assert.equal(interval({ ...r, misses: 1 }, 'adaptive', false, r.due), 7)
  assert.equal(interval(r, 'adaptive', false, r.due + 30), 10)
  assert.equal(interval({ ...r, gap: 12 }, 'adaptive', false, r.due), 14)
  assert.equal(interval(r, 'fixed', false, r.due), 14)
  const reset = rate(state, 'm1', true, start + 9 * day).reviews.m1
  assert.deepEqual([reset.gap, reset.box, reset.misses], [1, 0, 1])
})

test('calendar dates survive DST, travel and year rollover', () => {
  const zone = 'America/New_York'
  for (const [a,b] of [['2026-03-08T05:00Z','2026-03-09T04:00Z'], ['2026-11-01T04:00Z','2026-11-02T05:00Z']]) {
    const state = roundTrip(rate({ ...empty(), zone }, 'w1', true, Date.parse(a)))
    assert.equal(state.zone, zone)
    assert.equal(queue(state, dayAt(state.zone, Date.parse(b) - 1)).due.length, 0)
    assert.equal(queue(state, dayAt(state.zone, Date.parse(b))).current.id, 'w1')
  }
  const midnight = Date.parse('2026-12-31T15:00Z')
  assert.equal(dayAt('Asia/Tokyo', midnight), dayAt('UTC', midnight) + 1)
  assert.match(dateLabel(dayAt('Asia/Tokyo', midnight)), /2027/)
})

test('no padding or early reviews when empty, personal cards persist and yield to due reviews', () => {
  let state = empty()
  for (const card of deck) state = rate(state, card.id, false, start)
  assert.equal(queue(state, today).current, undefined)
  assert.equal(queue(state, today).next, today + 1)
  state = roundTrip(addPersonal(addPersonal(state, prompt), prompt))
  assert.equal(queue(state, today).current.id, 'p2')
  assert.equal(state.personal[0].question, '<b>2</b>')
  assert.equal(queue(state, today + 1).current.id, 'm1')
  assert.equal(roundTrip(rate(state, 'p2', true, start)).reviews.p2.misses, 1)
})

test('blank, malformed, duplicate IDs and unknown schemas fail closed', () => {
  for (const data of [null, [], { schema: 2 }, { ...empty(), zone: 'invalid' },
    { ...empty(), reviews: { m1: { due: 1 } } }, { ...empty(), personal: [{ ...prompt, id: 'm1' }] }])
    assert.throws(() => readState(data))
  for (const patch of [{ question: '   ' }, { answer: '' }, { area: 'constructor' }, { kind: 'bad' },
    { question: '1'.repeat(301) }, { answer: '1'.repeat(601) }])
    assert.throws(() => addPersonal(empty(), { ...prompt, ...patch }))
  assert.throws(() => rate(empty(), '__proto__', true))
})

test('byte budget leaves review space even with large UTF-8 cards', () => {
  let state = empty()
  const large = { ...prompt, question: '界'.repeat(300), answer: '界'.repeat(600) }
  assert.throws(() => {
    for (let i = 0; i < limit; i++) state = addPersonal(state, large)
  }, /large/)
  for (const c of [...state.personal, ...deck]) state = rate(state, c.id, true, start)
  assert.ok(Buffer.byteLength(JSON.stringify(state)) <= 131072)
  roundTrip(state)
})

// Minimal event surface for offline module tests. No browser or service required.
class NodeStub extends EventTarget {
  constructor(tag) {
    super()
    this.tag = tag
    this.tagName = tag.toUpperCase()
    this.children = []
    this.attrs = {}
    this.textContent = ''
  }
  setAttribute(key, value) { this.attrs[key] = value }
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  focus() { document.activeElement = this }
  setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end }
  querySelectorAll(tags) { return this.all().filter(n => tags.split(', ').includes(n.tag)) }
  all() { return [this, ...this.children.flatMap(child => child.all())] }
  contains(node) { return this.all().includes(node) }
  querySelector(tag) { return this.all().find(n => n.tag === tag) }
  fire(type, value) {
    if (value !== undefined) this.value = value
    this.dispatchEvent(new Event(type))
  }
}
const settle = () => new Promise(resolve => setImmediate(resolve))

async function fixture(t, data = {}, overrides = {}, now = start) {
  t.mock.timers.enable({ apis: ['Date','setInterval','setTimeout'], now })
  const root = new NodeStub('div'), writes = [], controller = new AbortController()
  const old = globalThis.document
  globalThis.document = { createElement: tag => new NodeStub(tag) }
  t.after(() => {
    controller.abort()
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  })
  const stop = await mount(root, { signal: controller.signal, load: async () => data,
    save: async next => writes.push(structuredClone(next)), ...overrides })
  const find = (tag, index = 0) => root.all().filter(n => n.tag === tag)[index]
  const has = text => root.all().some(n => n.textContent === text)
  return { root, stop, find, has, writes, tick: ms => t.mock.timers.tick(ms) }
}

test('typed answer and delay gate both interactions, save once, no typed text stored', async t => {
  const { root, find, has, tick, writes, stop } = await fixture(t)
  assert.equal(has(deck[0].answer), false)
  assert.equal(find('h3'), undefined)
  const show = find('button')
  find('textarea').fire('input', '  ')
  tick(2000)
  show.fire('click')
  assert.equal(find('h3'), undefined)
  find('textarea').fire('input', 'private attempt')
  assert.equal(show.disabled, false)
  assert.equal(has(deck[0].answer), false)
  show.fire('click')
  assert.ok(has(deck[0].answer) && has('private attempt'))
  assert.equal(writes.length, 0)
  const good = find('button', 1)
  good.fire('click')
  good.fire('click')
  await settle()
  assert.equal(writes.length, 1)
  assert.equal(JSON.stringify(writes).includes('private attempt'), false)
  assert.equal(writes[0].reviews.m1.again, false)
  assert.ok(has(deck[1].question))
  assert.equal(has(deck[1].answer), false)
  stop()
  tick(day)
  assert.equal(root.children.length, 0)
})

test('switches persist, quick recall waits, explicit skip permits only a lapse', async t => {
  const { find, tick, writes, has } = await fixture(t)
  find('select', 0).fire('change', 'quick')
  await settle()
  find('select', 1).fire('change', 'adaptive')
  await settle()
  tick(1999)
  find('button', 1).fire('click')
  assert.equal(has(deck[0].answer), false)
  tick(1)
  find('button', 1).fire('click')
  assert.equal(has(deck[0].answer), true)
  assert.equal(find('button', 2), undefined)
  find('button').fire('click')
  await settle()
  assert.equal(writes.length, 3)
  const state = roundTrip(writes.at(-1))
  assert.equal(state.mode, 'quick')
  assert.equal(state.schedule, 'adaptive')
  assert.equal(state.reviews.m1.again, true)
})

test('personal creation uses literal text and keeps the answer hidden', async t => {
  const { find, has, writes } = await fixture(t)
  find('button', 2).fire('click')
  assert.equal(writes.length, 0)
  find('textarea', 1).fire('input', prompt.question)
  find('textarea', 2).fire('input', prompt.answer)
  find('button', 2).fire('click')
  await settle()
  assert.ok(has('<b>2</b>'))
  assert.equal(find('b'), undefined)
  assert.equal(find('h3'), undefined)
  assert.equal(roundTrip(writes[0]).personal.length, 1)
})

test('lost reply retries the same payload, 409 blocks writes until reload', async t => {
  const payloads = []
  let saved = empty()
  const { find, tick, has } = await fixture(t, {}, {
    load: async () => saved,
    save: async next => {
      payloads.push(next)
      if (payloads.length === 1) { saved = structuredClone(next); throw new Error('Lost reply') }
      throw Object.assign(new Error('Conflict'), { status: 409 })
    }
  })
  tick(2000)
  find('button', 1).fire('click')
  find('button').fire('click')
  await settle()
  assert.equal(find('fieldset').disabled, true)
  assert.ok(has(deck[0].question))
  find('button').fire('click')
  await settle()
  assert.deepEqual(payloads, [saved, saved])
  assert.equal(find('fieldset').disabled, true)
  find('button').fire('click')
  await settle()
  assert.ok(has(deck[1].question))
  assert.equal(payloads.length, 2)
  assert.equal(find('fieldset').disabled, false)
})

test('invalid state never triggers an automatic overwrite, reload can recover', async t => {
  let loads = 0
  const { find, writes } = await fixture(t, {}, { load: async () => ++loads === 1 ? { schema: 8 } : {} })
  assert.equal(find('fieldset').disabled, true)
  find('button').fire('click')
  await settle()
  assert.equal(find('fieldset').disabled, false)
  assert.equal(writes.length, 0)
})

test('midnight moves overdue work ahead of idle new cards, preserving active typing', async t => {
  const data = rate(empty(), 'm1', false, start)
  const { tick, find, has, writes } = await fixture(t, data, {}, start + day / 2 - 5000)
  const input = find('textarea')
  input.fire('input', 'unfinished')
  input.focus()
  input.setSelectionRange(2, 4)
  tick(15000)
  assert.equal(find('textarea').value, 'unfinished')
  assert.equal(document.activeElement, find('textarea'))
  assert.equal(find('textarea').selectionStart, 2)
  assert.ok(has(deck[1].question))
  find('button').fire('click')
  find('button', 1).fire('click')
  await settle()
  assert.equal(writes[0].reviews.h1.due, today + 2)
  assert.ok(has(deck[0].question))
})

test('last lapse shows a future date, then wakes at midnight without a reload', async t => {
  let state = empty()
  for (const c of deck.slice(1)) state = rate(state, c.id, false, start)
  const { find, tick, has } = await fixture(t, state, {}, start + day / 2 - 5000)
  tick(2000)
  find('button', 1).fire('click')
  find('button').fire('click')
  await settle()
  assert.ok(!has(deck[0].question))
  assert.ok(find('p', 1).textContent.includes(dateLabel(today + 1)))
  tick(15000)
  assert.ok(has(deck[0].question))
  assert.equal(has(deck[0].answer), false)
})

test('abort during an in-flight save prevents a late render and duplicate writes', async t => {
  const pending = Promise.withResolvers()
  let calls = 0
  const { root, find, tick, stop } = await fixture(t, empty(), {
    save: () => { calls++; return pending.promise }
  })
  tick(2000)
  find('button', 1).fire('click')
  const rating = find('button')
  rating.fire('click')
  rating.fire('click')
  stop()
  pending.resolve()
  await settle()
  tick(15000)
  assert.equal(calls, 1)
  assert.equal(root.children.length, 0)
})
