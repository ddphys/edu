import test from 'node:test'
import assert from 'node:assert/strict'
import { count, taskFor, velocityAreas, valueAt, slope, grade, fmt, parseNumber, units } from './motion.mjs'
import { credit, createWriter, nextId, restore } from './progress.mjs'
import { mount } from './index.mjs'

test('position can stay positive with constant negative velocity', () => {
  const [, a, b] = taskFor(4).points
  assert.deepEqual([a,b], [[2,11],[6,3]])
  assert.equal(slope(a,b), -2)
  assert.equal(b[1] - a[1], -8)
  assert.equal(valueAt([a,b], 4), 7)
  assert.throws(() => valueAt([a,b], 0), RangeError)
  assert.equal(taskFor(6).quantity.value, 2)
  assert.equal(taskFor(1).quantity.value, -1.5)
})

test('split signed areas at interior reversals, including fractional and offset times', () => {
  const points = taskFor(2).points
  assert.deepEqual(points, [[0,2],[3,-4]])
  assert.equal(slope(...points), -2)
  assert.equal(valueAt(points, 1), 0)
  const parts = velocityAreas(points)
  assert.deepEqual(parts.map(p => p.area), [1,-4])
  assert.equal(parts[0].b[0], 1)
  assert.equal(parts.reduce((v,p) => v + Math.abs(p.area), 0), 5)
  assert.equal(taskFor(2).quantity.value, -3)
  assert.equal(taskFor(16).quantity.value, 0)
  assert.deepEqual(velocityAreas([[4,-3],[7,3]]).map(p => p.area), [-2.25,2.25])
  assert.deepEqual(velocityAreas([[0,0],[1,0],[3,4],[4,2],[6,0],[8,-1]]).map(p => p.area), [4,3,2,-1])
  assert.deepEqual(taskFor(3).quantity.parts.map(p => p.area), [-1,4,4])
})

test('21 paired tasks have unique choices, deterministic variants and independently calculated SI answers', () => {
  const keys = [-1,-1.5,-3,9,-8,2,2, -2,-2.5,3,18,-8,4,1, -3,-0.5,0,27,-8,6,3]
  const dimensions = ['м/с','м/с²','м','м','м','м/с','м/с']
  assert.equal(keys.length, count)
  const plots = new Set()
  for (const [id, expected] of keys.entries()) {
    const task = taskFor(id)
    assert.deepEqual(task, taskFor(id))
    plots.add(JSON.stringify(task.points))
    const unit = dimensions[id % 7]
    assert.equal(task.quantity.value, expected)
    assert.equal(task.quantity.unit, unit)
    assert.ok(task.quantity.steps.length >= 3)
    for (const candidate of units) {
      const result = grade(task, 'quantity', { number: fmt(expected), unit: candidate })
      assert.equal(result.correct, candidate === unit)
    }
    assert.equal(grade(task, 'quantity', { number:'', unit }), null)
    assert.equal(grade(task, 'quantity', { number:String(expected + 1), unit }).correct, false)
    if (task.build) {
      const vertices = task.points.slice(1).map(p => p[1])
      assert.equal(grade(task,'story',{vertices}).correct, true)
      vertices[1]++
      assert.equal(grade(task,'story',{vertices}).first, 2)
      assert.equal(grade(task,'story',{vertices:[]}), null)
    } else {
      assert.equal(new Set(task.options.map(o => JSON.stringify(o.points))).size, 3)
      assert.deepEqual(task.options[task.correct].points, task.points)
      task.options.forEach((o,choice) => {
        assert.equal(grade(task,'story',{choice}).correct, choice === task.correct)
        assert.equal(Boolean(o.error), choice !== task.correct)
        assert.ok(o.points.every((p,i) => !i || p[0] > o.points[i-1][0]))
      })
      assert.equal(grade(task,'story',{choice:-1}), null)
    }
  }
  assert.equal(plots.size, count)
  assert.throws(() => taskFor(count), RangeError)
})

test('decimal comma, minus sign and invalid input', () => {
  for (const v of [' −1,5 ', '-1.5', '-1,500']) assert.equal(parseNumber(v), -1.5)
  assert.equal(parseNumber('+,5'), 0.5)
  for (const v of ['', ' ', '1,', '1e2', '−', '2 м', '2,0.0', 'NaN', 'Infinity', null]) {
    assert.equal(parseNumber(v), null)
  }
})

test('progress is independent by mode, idempotent and safe to restore', () => {
  const start = restore({})
  const saved = credit(start)
  assert.equal(credit(saved), saved)
  const both = credit({...saved, mode:'quantity'})
  assert.deepEqual(both.solved, { story:[0], quantity:[0] })
  assert.deepEqual(restore(JSON.parse(JSON.stringify(both))), both)
  assert.equal(nextId({...saved, id:count-1}), 1)
  assert.deepEqual(start.solved.story, [])
  for (const data of [null, [], {version:2}, {...saved,id:count}, {...saved,solved:{story:[1,1],quantity:[]}}]) {
    assert.throws(() => restore(data))
  }
})

test('in-flight writes coalesce and conflicts block later saves until reload', async () => {
  const calls = [], events = []
  const hold = Promise.withResolvers()
  const writer = createWriter(async data => {
    calls.push(data)
    if (data === 1) return hold.promise
    throw Object.assign(new Error(), { status:409 })
  }, event => events.push(event))
  const first = writer.write(1)
  writer.write(2)
  writer.write(3)
  assert.deepEqual(calls, [1])
  hold.resolve()
  await first
  assert.deepEqual(calls, [1,3])
  assert.equal(events.at(-1), 'conflict')
  await writer.write(4)
  await writer.retry()
  assert.deepEqual(calls, [1,3])
})

test('explicit retry sends the latest snapshot after connection loss', async () => {
  const calls = [], events = []
  const writer = createWriter(async state => {
    calls.push(state)
    if (calls.length === 1) throw new Error()
  }, event => events.push(event))
  await writer.write(1)
  await writer.write(2)
  assert.equal(events.at(-1), 'unsaved')
  await writer.retry()
  assert.deepEqual(calls, [1,2])
  assert.equal(events.at(-1), 'saved')
})

// Minimal DOM surface for exercising event handlers without a service or browser.
class Element extends EventTarget {
  constructor(tag) {
    super()
    this.tag = tag
    this.children = []
    this.attrs = {}
    this.classList = { add: name => { this.className += ' ' + name } }
  }
  setAttribute(name, value) { this.attrs[name] = String(value) }
  set textContent(value) { this.children = [String(value)] }
  get textContent() { return this.children.map(c => c.textContent ?? c).join('') }
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  focus() {}
  fire(event) { this.dispatchEvent(new Event(event, { cancelable:true })) }
  all(tag) {
    return [...(this.tag === tag ? [this] : []),
      ...this.children.flatMap(n => n instanceof Element ? n.all(tag) : [])]
  }
}

test('play both modes, retry, build, resume and leave using an in-memory DOM', async t => {
  const original = globalThis.document
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })
  globalThis.document = {
    createElement: tag => new Element(tag),
    createElementNS: (_, tag) => new Element(tag)
  }
  const root = new Element('div')
  const controller = new AbortController()
  let saved = {}
  const ctx = {
    signal: controller.signal, load: async () => structuredClone(saved),
    save: async state => { saved = structuredClone(state) }
  }
  const cleanup = await mount(root, ctx)
  const all = tag => root.all(tag)
  const submit = () => all('form')[0].fire('submit')
  const scene = id => {
    const menu = all('select')[0]
    menu.value = String(id)
    menu.fire('change')
  }
  assert.equal(all('svg').length, 3)
  assert.equal(all('table').length, 3)
  assert.ok(all('svg').every(s => s.attrs['aria-label'].length > 40))
  submit()
  assert.equal(all('section').length, 0)
  all('input')[0].checked = true
  submit()
  assert.match(all('section')[0].className, /g-wrong/)
  all('button')[2].fire('click')
  all('input')[1].checked = true
  submit()
  assert.match(all('section')[0].className, /g-right/)
  assert.deepEqual(saved.solved.story, [0])
  all('button')[1].fire('click')
  scene(1)
  const [slider, number] = all('input')
  slider.value = '1'
  slider.fire('input')
  assert.match(slider.attrs['aria-valuetext'], /−1,5/)
  number.value = '−1,5'
  all('select')[2].value = units[2]
  submit()
  assert.match(all('section')[0].className, /g-right/)
  assert.equal(all('polygon').length, 1)
  scene(2)
  all('input')[1].value = '-3'
  all('select')[2].value = units[0]
  submit()
  assert.equal(all('polygon').length, 2)
  all('button')[0].fire('click')
  scene(6)
  all('select').slice(2).forEach((field, i) => {
    field.value = ['-9','-5','-5'][i]
    field.fire('change')
  })
  submit()
  assert.match(all('section')[0].className, /g-right/)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(saved.solved, {story:[0,6], quantity:[1,2]})
  cleanup()
  await mount(root, ctx)
  assert.equal(all('select')[0].value, '6')
  assert.equal(all('progress')[0].value, 2)
  controller.abort()
  all('button')[1].fire('click')
  assert.equal(all('select').length, 5)
})
