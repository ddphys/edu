import test from 'node:test'
import assert from 'node:assert/strict'
import { assess, cart, check, decimal, initial, mount, ride } from './index.mjs'

test('cart crosses v = 0 with constant acceleration, then returns', () => {
  assert.deepEqual(cart(0), { t: 0, x: 0, v: 3, a: -1, turn: 3 })
  assert.deepEqual(cart(30), { t: 3, x: 4.5, v: 0, a: -1, turn: 3 })
  assert.deepEqual(cart(40), { t: 4, x: 4, v: -1, a: -1, turn: 3 })
  assert.equal(cart(40, 1).x, 8)
  assert.equal(cart(40, 3).x, 0)
  for (const force of [1, 2, 3]) for (let tick = 0; tick <= 40; tick++) {
    const { x, v, a } = cart(tick, force)
    assert.ok(x >= 0 && x <= 8 && Math.abs(v) <= 3)
    assert.ok(Math.abs(v * v - (9 + 2 * a * x)) < 1e-12)
  }
})

test('moving and reversing the ruler preserve every physical position and speed', () => {
  assert.equal(ride(0).x, 6)
  assert.equal(ride(30).east, 0)
  assert.equal(ride(20, 6).x, -4)
  assert.equal(ride(50, 6, -1).x, 10)
  for (let tick = 0; tick <= 50; tick++) for (let origin = 0; origin <= 6; origin++) {
    for (const sign of [-1, 1]) {
      const r = ride(tick, origin, sign)
      assert.equal(r.east, ride(tick).east)
      assert.ok(Math.abs(r.x - (r.x0 + r.v * r.t)) < 1e-12)
      assert.ok(Math.abs(r.x * sign + origin - r.east) < 1e-12)
      assert.equal(r.v * sign, -2)
    }
  }
})

test('reject off-scale, fractional or invalid controls', () => {
  for (const t of [-1, 41, 5.2, Infinity, NaN, '0']) assert.throws(() => cart(t), RangeError)
  for (const fn of [() => cart(0, 0), () => ride(51), () => ride(0, -1),
    () => ride(0, 7), () => ride(0, 0, 0), () => initial(3)]) assert.throws(fn, RangeError)
})

test('decimal point, comma and signed numbers work without treating blanks as zero', () => {
  for (const input of ['', ' ', null, undefined, '5m', '1e1', '1,2.0', '1,2,3', '4.', '--2', 'Infinity', '0x00', '<b>0</b>'])
    assert.equal(decimal(input), null)
  assert.equal(decimal('−4,00'), -4)
  assert.equal(decimal(' +.5 '), 0.5)
  assert.equal(decimal('0'), 0)
})

test('require both a diagnosis and a prediction before replay or repair', () => {
  let s = initial(0)
  s.answer.panel = 'caption'
  s = check(s, 'cart')
  assert.equal(s.open, false)
  for (const panel of ['diagram', 'graph', 'caption']) for (const direction of ['right', 'still', 'left']) {
    const next = check({ ...s, answer: { panel, direction } }, 'cart')
    assert.ok(next.open && next.message)
    assert.equal(next.solved, panel === 'caption' && direction === 'left')
  }
  assert.equal(initial(0).answer.panel, undefined)
})

test('ruler retry requires correct graph and signed position, restores the requested frame', () => {
  const s = initial(1)
  s.answer = { change: 'both', atTwo: '-4' }
  const miss = check(s, 'ride')
  assert.ok(miss.open && !miss.solved)
  miss.answer = { change: 'position', atTwo: '4' }
  assert.equal(check(miss, 'ride').solved, false)
  miss.answer.atTwo = '−4,0'
  const hit = check({ ...miss, tick: 20, sign: -1, plot: 'velocity' }, 'ride')
  assert.deepEqual([hit.solved, hit.tick, hit.origin, hit.sign, hit.plot], [true, 20, 6, 1, 'position'])
  assert.throws(() => check(hit, 'cart'))
})

test('transfer requires both quantities in each new setting', () => {
  for (const speed of ['', '20', '10']) assert.equal(assess('ball', { speed, acceleration: '-10' }).ok, false)
  for (const acceleration of ['0', '10']) assert.equal(assess('ball', { speed: '0', acceleration }).ok, false)
  assert.equal(assess('train', { start: '-40', slope: '-5' }).ok, false)
  assert.equal(assess('train', { start: '40', slope: '5' }).ok, false)
  const s = initial(2)
  s.answer = { speed: '0', acceleration: '-10.0', start: '+40', slope: '-5,0' }
  const ball = check(s, 'ball')
  assert.ok(ball.ball && !ball.solved)
  assert.equal(check(ball, 'train').solved, true)
})

// Minimal control doubles exercise the mounted handlers without a browser or layout engine.
class Element {
  dataset = {}
  attrs = {}
  set innerHTML(html) {
    this.html = html
    this.nodes = {}
    for (const [, key] of html.matchAll(/data-ui="(\w+)"/g)) {
      assert.ok(!this.nodes[key])
      const child = new Element()
      child.dataset.ui = key
      this.nodes[key] = child
    }
  }
  querySelectorAll(selector) {
    assert.equal(selector, '[data-ui]')
    return Object.values(this.nodes)
  }
  replaceChildren(shell) { this.shell = shell }
  setAttribute(name, value) { this.attrs[name] = value }
  getBoundingClientRect() { return { left: 10, width: 360 } }
  focus() { this.focused = true }
  remove() { this.removed = true }
  input(value) { this.value = value; this.oninput() }
  submit() { this.onsubmit({ preventDefault() {} }) }
}

async function setup(reduced = false) {
  const root = new Element()
  const abort = new AbortController()
  const frames = new Map()
  let id = 0
  root.ownerDocument = {
    createElement: () => new Element(),
    defaultView: {
      matchMedia: () => ({ matches: reduced }),
      requestAnimationFrame(fn) { frames.set(++id, fn); return id },
      cancelAnimationFrame(key) { frames.delete(key) }
    }
  }
  const dispose = await mount(root, { signal: abort.signal })
  const nav = root.shell.nodes
  function step(now) {
    assert.equal(frames.size, 1)
    const [key, fn] = frames.entries().next().value
    frames.delete(key)
    fn(now)
  }
  return { root, abort, nav, frames, step, dispose, ui: () => nav.work.nodes }
}

test('mount, inspect a miss, repair, replay, vary force, reset, abort and reopen', async () => {
  const { root, abort, nav, frames, step, dispose, ui } = await setup()
  const u = ui()
  assert.match(u.caption.textContent, /остаётся на месте/)
  assert.equal(u.timeline.hidden, true)
  u.panel.input('graph')
  u.direction.input('left')
  u.question.submit()
  assert.equal(u.timeline.hidden, false)
  assert.equal(u.tools.hidden, true)
  u.three.onclick()
  assert.match(u.detail.textContent, /неподвижна/)
  u.panel.input('caption')
  u.question.submit()
  assert.ok(u.question.hidden && !u.tools.hidden)
  assert.match(u.caption.textContent, /затем движется влево/)
  u.play.onclick()
  step(0)
  step(3000)
  assert.equal(u.pos.textContent, 'x = 4,5 м')
  step(4000)
  assert.match(u.detail.textContent, /1 м\/с влево/)
  assert.equal(frames.size, 0)
  const graph = u.chart.html
  u.force.input('1')
  assert.notEqual(u.chart.html, graph)
  assert.match(u.caption.textContent, /движется вправо/)
  assert.equal(u.pos.textContent, 'x = 8 м')
  assert.match(u.scene.attrs['aria-label'], /1 Н влево/)
  u.play.onclick()
  nav.reset.onclick()
  assert.equal(frames.size, 0)
  assert.equal(ui().panel.value, '')
  assert.ok(ui().timeline.hidden)
  assert.match(ui().caption.textContent, /остаётся на месте/)
  ui().panel.input('caption')
  ui().direction.input('left')
  ui().question.submit()
  ui().play.onclick()
  abort.abort()
  assert.ok(root.shell.removed)
  assert.equal(frames.size, 0)
  dispose()
  const close = await mount(root, { signal: new AbortController().signal })
  assert.equal(root.shell.nodes.work.nodes.panel.value, '')
  close()
})

test('graph seek, ruler and axis update linked panels without moving the bike', async () => {
  const { nav, ui, dispose, frames } = await setup(true)
  nav.mode1.onclick()
  const u = ui()
  u.change.input('position')
  u.atTwo.input('-4')
  u.question.submit()
  u.chart.onclick({ clientX: 56 + 288 * 2 / 5 })
  assert.equal(u.time.textContent, '2,0 с')
  assert.match(u.caption.textContent, /x = −2t/)
  const bike = () => u.scene.html.match(/translate\([^)]+\)/)[0]
  const before = bike()
  u.sign.input('-1')
  assert.equal(bike(), before)
  assert.match(u.caption.textContent, /x = 2t/)
  assert.match(u.chart.attrs['aria-label'], /4 м\.$/)
  u.origin.input('3')
  assert.equal(bike(), before)
  assert.match(u.caption.textContent, /x = −3 \+ 2t/)
  u.plot.input('velocity')
  assert.match(u.chart.attrs['aria-label'], /постоянна и равна 2 м\/с/)
  u.gate.onclick()
  assert.equal(bike(), before)
  assert.match(u.chart.attrs['aria-label'], /постоянна и равна −2 м\/с/)
  u.play.onclick()
  assert.equal(frames.size, 0)
  assert.equal(u.time.textContent, '5,0 с')
  assert.equal(u.play.textContent, 'В начало')
  u.play.onclick()
  assert.equal(u.time.textContent, '0,0 с')
  u.play.onclick()
  u.next.onclick()
  assert.ok(ui().train)
  nav.mode1.onclick()
  assert.equal(ui().time.textContent, '5,0 с')
  nav.reset.onclick()
  assert.equal(ui().time.textContent, '0,0 с')
  assert.ok(ui().tools.hidden)
  dispose()
})

test('changing a checked transfer answer clears its success and preserves the other check', async () => {
  const { nav, ui, dispose } = await setup()
  nav.mode2.onclick()
  const u = ui()
  u.speed.input('0')
  u.acceleration.input('-10')
  u.ball.submit()
  u.start.input('40')
  u.slope.input('-5')
  u.train.submit()
  assert.ok(u.complete.textContent)
  u.start.input('')
  assert.equal(u.complete.textContent, '')
  assert.equal(u.trainNote.textContent, '')
  assert.ok(u.ballNote.textContent)
  nav.reset.onclick()
  assert.equal(ui().speed.value, '')
  assert.equal(ui().ballNote.textContent, '')
  dispose()
})
