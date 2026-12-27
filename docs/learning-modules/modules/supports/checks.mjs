import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  equilibrium, challenge, moveSupport, newRound, commit, inspect,
  readMass, inverseCase, checkAnswer, mount
} from './index.mjs'

const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' differs from ' + y)
const beam = { length: 4, mass: 20, a: 0.5, b: 3.5 }

test('centre, forces, exact marginal contact and either sign of tipping', () => {
  const unloaded = equilibrium(beam, 0, 0)
  assert.deepEqual([unloaded.cm, unloaded.A, unloaded.B], [2, 100, 100])
  const c = challenge(0.5, 3.5)
  assert.ok(c.tie && c.optimal)
  assert.equal(c.x, 0)
  assert.deepEqual([c.left.cm, c.left.A, c.left.B, c.left.status], [0.5, 800, 0, 'limit'])
  assert.deepEqual([c.right.cm, c.right.A, c.right.B, c.right.status], [3.5, 0, 800, 'limit'])
  assert.equal(challenge(0.4, 3.6).worst.status, 'held')
  assert.equal(challenge(0.5, 3.6).optimal, false)
  assert.equal(challenge(0.5, 3.6).worst.status, 'limit')
  const loseLeft = challenge(0.2, 3.2)
  assert.equal(loseLeft.x, 4)
  assert.equal(loseLeft.worst.status, 'lost')
  close(loseLeft.worst.A, -80)
  const loseRight = challenge(0.8, 3.8)
  assert.equal(loseRight.x, 0)
  close(loseRight.worst.B, -80)
})

test('all 400 slider pairs, all 41 inspection points, force and moment sums', () => {
  let wins = 0
  for (let i = 0; i <= 19; i++) {
    for (let j = 21; j <= 40; j++) {
      const a = i / 10, b = j / 10
      const c = challenge(a, b)
      assert.equal(c.worst.status !== 'lost', i <= 5 && j >= 35)
      if (c.optimal) wins++
      for (let k = 0; k <= 40; k++) {
        const x = k / 10
        const r = equilibrium({ ...beam, a, b }, 60, x)
        close(r.A + r.B, 800)
        close(r.A * a + r.B * b, 400 + 600 * x)
        assert.ok(r.min >= c.worst.min - 1e-8)
      }
    }
  }
  assert.equal(wins, 1)
})

test('reject impossible geometry, invalid inputs and edits while locked', () => {
  for (const b of [0.1, 0.5, NaN, 5]) assert.throws(() => equilibrium({ ...beam, b }, 60, 2), RangeError)
  for (const x of [-1, 4.1, Infinity]) assert.throws(() => equilibrium(beam, 60, x), RangeError)
  assert.throws(() => equilibrium(beam, -1, 0), RangeError)
  const start = newRound()
  assert.equal(inspect(start, 2), start)
  assert.equal(moveSupport(start, 'a', NaN), start)
  assert.equal(moveSupport(start, 'b', -1).b, 2.1)
  assert.equal(moveSupport(start, 'a', 2).a, 1.9)
  const placed = moveSupport(start, 'a', 0.48)
  assert.equal(placed.a, 0.5)
  const locked = commit(placed)
  assert.equal(locked.x, 4)
  assert.equal(moveSupport(locked, 'b', 4), locked)
  assert.equal(inspect(locked, 4.1), locked)
  const explored = inspect(locked, 0)
  assert.equal(explored.x, 0)
  assert.equal(explored.verdict.x, 4)
  assert.equal(commit(explored), explored)
  assert.deepEqual(newRound(), start)
})

test('mass input distinguishes missing, ambiguous, wrong and zero', () => {
  for (const raw of ['', ' ', null, '1.2.3', '4,5.0', '45 kg', '045e0', 'Infinity', '-1', '45,']) {
    assert.equal(readMass(raw), null)
    assert.equal(checkAnswer(0, raw, 'A').ok, false)
  }
  assert.equal(readMass('0'), 0)
  assert.equal(readMass(',5'), 0.5)
  assert.match(checkAnswer(0, '0', 'A').message, /Слишком лёгкий груз/)
  assert.match(checkAnswer(0, '46', 'A').message, /Слишком тяжёлый груз/)
  assert.equal(checkAnswer(0, '45', '').ok, false)
  assert.equal(checkAnswer(0, '45', 'B').ok, false)
  assert.ok(checkAnswer(0, ' 45,0 ', 'A').ok)
  assert.throws(() => inverseCase(-1), RangeError)
})

test('new givens change the threshold and lifting leg, with contact on either side of the limit', () => {
  for (const [i, threshold, free] of [[0, 45, 'A'], [1, 48, 'B'], [2, 27, 'A']]) {
    const c = inverseCase(i)
    assert.equal(c.threshold, threshold)
    assert.equal(c.free, free)
    assert.ok(checkAnswer(i, threshold + '.00', free).ok)
    assert.equal(equilibrium(c, threshold - 1, c.end).status, 'held')
    assert.equal(equilibrium(c, threshold, c.end)[free], 0)
    assert.equal(equilibrium(c, threshold + 1, c.end).status, 'lost')
  }
  assert.equal(checkAnswer(1, '45', 'A').ok, false)
  assert.equal(equilibrium(inverseCase(0), 45, 0).B, 0)
})

// Minimal event harness. No layout or browser engine.
async function harness() {
  const controller = new AbortController()
  const nodes = {}
  class Control extends EventTarget {
    constructor(key) {
      super()
      this.dataset = { k: key }
      this.classList = { toggle() {} }
      this.attrs = {}
    }
    focus() {}
    setAttribute(k, v) { this.attrs[k] = v }
    emit(type = 'click', fields = {}) {
      this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields))
    }
  }
  const root = {
    querySelectorAll(selector) {
      assert.equal(selector, '[data-k]')
      for (const [, k] of this.innerHTML.matchAll(/data-k="(\w+)"/g)) {
        assert.ok(!nodes[k], 'duplicate ' + k)
        nodes[k] = new Control(k)
      }
      return Object.values(nodes)
    }
  }
  await mount(root, { signal: controller.signal })
  return { nodes, controller }
}

test('mount, drag, lock, inspect, retry, win, solve, compare, switch, reset and abort', async () => {
  const { nodes: n, controller } = await harness()
  assert.equal(n.place.hidden, false)
  assert.equal(n.math.hidden, true)
  assert.equal(n.load.attrs.visibility, 'hidden')
  n.svg.getScreenCTM = () => ({ a: 0.5 })
  n.svg.setPointerCapture = () => {}
  n.footA.emit('pointerdown', { pointerId: 7, button: 0, clientX: 75 })
  n.svg.emit('pointermove', { pointerId: 7, clientX: 46 })
  n.svg.emit('pointerup', { pointerId: 7 })
  assert.equal(n.a.value, '0.5')
  n.commit.emit()
  assert.equal(n.review.hidden, false)
  assert.equal(n.x.value, '4')
  assert.match(n.contact.textContent, /A теряет контакт/)
  assert.equal(n.pushB.textContent, '—')
  n.left.emit()
  assert.match(n.contact.textContent, /запаса устойчивости нет/)
  assert.match(n.reason.textContent, /Соперник выбрал отметку 4 м/)
  n.retry.emit()
  assert.equal(n.feedback.hidden, true)
  n.b.value = '3.5'
  n.b.emit('input')
  n.commit.emit()
  assert.equal(n.next.hidden, false)
  assert.match(n.result.textContent, /Минимум достигнут/)
  n.next.emit()
  assert.equal(n.pushA.textContent, '?')
  assert.equal(n.math.hidden, true)
  n.leg.value = 'A'
  n.mass.value = '0'
  n.form.emit('submit')
  assert.match(n.reason.textContent, /Слишком лёгкий груз/)
  n.mass.value = '45,0'
  n.form.emit('submit')
  assert.equal(n.compare.hidden, false)
  assert.equal(n.pushA.textContent, '0 Н')
  n.above.emit()
  assert.equal(n.pushA.textContent, '0 Н · отрыв')
  n.below.emit()
  assert.equal(n.contact.dataset.state, 'held')
  n.another.emit()
  assert.equal(n.mass.value, '')
  assert.match(n.given.textContent, /24 кг/)
  n.design.emit()
  assert.equal(n.next.hidden, false)
  n.reset.emit()
  assert.equal(n.place.hidden, false)
  assert.equal(n.a.value, '1')
  assert.equal(n.b.value, '3')
  n.inverse.emit()
  assert.match(n.given.textContent, /30 кг/)
  controller.abort()
  n.design.emit()
  assert.equal(n.bench.hidden, false)
})

test('style rules stay inside the module', () => {
  const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8')
  for (const match of css.matchAll(/([^{}]+)\{/g)) {
    const block = match[1].trim()
    if (block.startsWith('@container supports ')) continue
    for (const selector of block.split(',')) assert.match(selector.trim(), /^\.supports(?:\s|$)/)
  }
  assert.doesNotMatch(css, /url\s*\(|@import/i)
})
