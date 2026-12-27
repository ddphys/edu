import test from 'node:test'
import assert from 'node:assert/strict'
import { start, predict, fits, remaining, measure, decide, parseVolts, chooseNode, mount } from './index.mjs'

function spans(state) {
  const pairs = []
  for (let b = 1; b <= state.labels.length; b++) {
    for (let a = 0; a < b; a++) pairs.push([a, b])
  }
  return pairs
}

function log(state, pair, guesses) {
  const result = measure(state, pair, guesses)
  assert.ok(result.state, result.error)
  assert.equal(remaining(result.state), remaining(state) - 1)
  return result.state
}

test('node selection can reverse, cancel and start a fresh measurement', () => {
  assert.deepEqual(chooseNode([], 2), [2])
  assert.deepEqual(chooseNode([2], 0), [0, 2])
  assert.deepEqual(chooseNode([0, 2], 3), [3])
  assert.deepEqual(chooseNode([2], 2), [])
})

test('incomplete, invalid and repeated spans never spend a reading', () => {
  const state = start()
  for (const pair of [null, [], [0], [1, 1], [1, 0], [0, 5], [-1, 2], [0, 1.5], [0, '1'], [0, 1, 2]]) {
    assert.ok(measure(state, pair).error)
    assert.throws(() => predict(state, 0, pair), RangeError)
  }
  assert.throws(() => predict(state, -1, [0, 1]), RangeError)
  assert.throws(() => start('missing'), RangeError)
  assert.ok(decide(state, '2', 'zero').error)
  const next = log(state, [0, 2])
  assert.ok(measure(next, [0, 2]).error)
  assert.equal(remaining(next), 1)
  assert.deepEqual(state, start())
})

test('every open gives the source voltage exactly when enclosed', () => {
  for (const extra of [false, true]) {
    const state = start('open', extra)
    assert.equal(state.supply, extra ? 18 : 12)
    for (const [a, b] of spans(state)) {
      state.models.forEach((_, i) => {
        assert.equal(predict(state, i, [a, b]), a <= i && i < b ? state.supply : 0)
      })
    }
  }
})

test('adaptive splits solve all four and all six locations within budget', () => {
  for (const extra of [false, true]) {
    const base = start('open', extra)
    assert.equal(base.budget, extra ? 3 : 2)
    assert.equal(base.models.length, extra ? 6 : 4)
    base.models.forEach((_, actual) => {
      let state = { ...base, actual }
      while (fits(state).length > 1) {
        const suspects = fits(state)
        state = log(state, [suspects[0], suspects[Math.floor(suspects.length / 2)]])
      }
      assert.deepEqual(fits(state), [actual])
      assert.ok(remaining(state) >= 0)
      const solved = decide(state, String(actual), 'zero')
      assert.equal(solved.state.done, true)
      assert.ok(measure(solved.state, [0, 1]).error)
      assert.ok(decide(solved.state, String(actual), 'zero').error)
    })
  }
})

test('ambiguous evidence blocks a lucky guess even at the reading limit', () => {
  const state = log(log(start(), [0, 4]), [0, 2])
  assert.deepEqual(fits(state), [2, 3])
  assert.equal(remaining(state), 0)
  assert.ok(measure(state, [2, 3]).error)
  assert.match(decide(state, '2', 'zero').error, /Подходят несколько/)
  assert.equal(start().records.length, 0)
})

test('a contradicted model gets a specific reading and wrong explanations can be retried', () => {
  const state = log(log(start(), [0, 2]), [2, 3])
  assert.deepEqual(state.records.map(r => r.reading), [0, 12])
  assert.match(decide(state, '3', 'zero').error, /даёт 0 В.*показал 12 В/)
  for (const [choice, reason] of [['', 'zero'], ['8', 'zero'], ['2', 'none'], ['2', 'equal'], ['2', ''], ['2', 'unknown']]) {
    assert.ok(decide(state, choice, reason).error)
  }
  assert.match(decide(state, '2', 'zero').message, /I = 0 А/)
})

test('decimal point and comma work, blank and malformed input differ from zero', () => {
  for (const input of ['', ' ', null, undefined, '0 В', '1e1', 'Infinity', '-1', '3,4.0', '2.', 'NaN']) {
    assert.equal(parseVolts(input), null)
  }
  assert.equal(parseVolts(' 0 '), 0)
  assert.equal(parseVolts('2,50'), 2.5)
  assert.equal(parseVolts('.75'), 0.75)
})

test('6 V models agree on B and on the source but separate across A', () => {
  const state = start('load')
  assert.deepEqual(state.records[0], { pair: [1, 2], reading: 2, expected: [2, 2] })
  assert.equal(remaining(state), 1)
  assert.deepEqual(fits(state), [0, 1])
  for (const guesses of [['4', ''], ['4', '0'], ['4', '7'], ['3', '2'], ['4', '3']]) {
    assert.ok(measure(state, [0, 1], guesses).error)
  }
  assert.equal(remaining(state), 1)
  const same = log(state, [0, 2], ['6', '6'])
  assert.deepEqual(fits(same), [0, 1])
  assert.ok(decide(same, '1', 'parallel').error)
  const distinct = log(state, [0, 1], ['4.0', '2,0'])
  assert.deepEqual(distinct.records[1].expected, [4, 2])
  assert.deepEqual(fits(distinct), [1])
  assert.ok(decide(distinct, '1', 'sum').error)
  assert.ok(decide(distinct, '1', 'series').error)
  assert.match(decide(distinct, '1', 'parallel').message, /на каждом резисторе падает 3 В/)
  assert.deepEqual(start('load'), state)
})

test('9 V transfer gives 3 V twice, with 6 V simultaneously on the other resistor', () => {
  const state = log(start('load', true), [0, 1], ['6', '3'])
  assert.deepEqual(state.records.map(row => row.reading), [3, 3])
  assert.deepEqual(state.records[1].expected, [6, 3])
  const result = decide(state, '1', 'parallel')
  assert.match(result.message, /4\.5 В/)
  assert.match(result.message, /другом резисторе падает 6 В/)
})

test('every unequal short span except the whole chain separates all three faults', () => {
  const base = start('short')
  for (const pair of spans(base)) {
    const values = base.models.map((_, i) => predict(base, i, pair))
    assert.equal(new Set(values.map(v => v.toFixed(5))).size, pair[1] - pair[0] === 3 ? 1 : 3)
    assert.ok(values.every(v => v >= 0 && v <= 12))
  }
  const state = log(base, [1, 2])
  assert.deepEqual(state.records[0].expected.map(v => +v.toFixed(4)), [4.8, 0, 8])
  assert.ok(decide(state, '2', 'stop').error)
  assert.equal(decide(state, '2', 'ratio').state.done, true)
  assert.ok(decide(log(base, [0, 3]), '2', 'ratio').error)
})

test('every equal-resistor span has a tie, even if a particular reading is unique', () => {
  const base = start('short', true)
  for (const pair of spans(base)) {
    const state = log(base, pair)
    assert.ok(new Set(state.records[0].expected).size <= 2)
    assert.ok(decide(state, 'yes', 'tie').error)
    assert.ok(decide(state, 'no', 'middle').error)
    assert.equal(decide(state, 'no', 'tie').state.done, true)
  }
  assert.deepEqual(fits(log(base, [1, 2])), [1])
})

// Minimal host double exercises delegated controls without a browser.
test('mount handles keyboard, reset, new case, mode change, submission and abort', async () => {
  const fields = new Map()
  function get(selector) {
    if (!fields.has(selector)) fields.set(selector, {
      dataset: {}, setAttribute(k, v) { this[k] = v }, getAttribute(k) { return this[k] }, focus() {}
    })
    return fields.get(selector)
  }
  const events = new Map()
  const root = {
    contains: () => true,
    querySelector: get,
    querySelectorAll: () => [],
    addEventListener(type, fn, { signal }) {
      events.set(type, fn)
      signal.addEventListener('abort', () => events.delete(type))
    }
  }
  const controller = new AbortController()
  await mount(root, { signal: controller.signal })
  const dispatch = (type, dataset = {}, key = '') => {
    const target = { dataset, matches: () => true, closest: () => target, getAttribute: () => null }
    events.get(type)({ key, target, preventDefault() {} })
  }
  assert.match(get('.pr-body').innerHTML, /data-node="4"/)
  dispatch('keydown', { node: '2' }, ' ')
  dispatch('keydown', { node: '0' }, 'Enter')
  dispatch('keydown', { action: 'measure' }, 'Enter')
  assert.equal(get('.pr-digits').textContent, '0 В')
  dispatch('click', { action: 'reset' })
  assert.equal(get('.pr-budget').textContent, '2 замера в запасе')
  dispatch('click', { action: 'new' })
  assert.match(get('.pr-body').innerHTML, /data-node="6"/)
  dispatch('click', { mode: '1' })
  assert.equal(get('.pr-digits').textContent, '2 В')
  dispatch('click', { node: '0' })
  dispatch('click', { node: '1' })
  assert.equal(get('.pr-forecast').hidden, false)
  get('.pr-ideal').value = '4'
  get('.pr-loaded').value = '2'
  dispatch('click', { action: 'measure' })
  assert.equal(get('.pr-answer').hidden, false)
  get('.pr-choice').value = '1'
  get('.pr-reason input:checked').value = 'parallel'
  dispatch('submit')
  assert.equal(get('.pr-budget').textContent, 'Решено')
  dispatch('click', { action: 'retry' })
  assert.equal(get('.pr-answer').hidden, true)
  assert.equal(get('.pr-budget').textContent, '1 замер в запасе')
  controller.abort()
  assert.equal(events.size, 0)
})
