import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, lessons, layouts, motions, summary, readState, createWriter } from './course.mjs'
import { mount, bindMotion } from './index.mjs'

test('all nine preferred combinations survive serialization with independent motion override', () => {
  assert.equal(typeof mount, 'function')
  assert.equal(Object.keys(layouts).length * Object.keys(motions).length, 9)
  for (const layout of Object.keys(layouts)) for (const motion of Object.keys(motions)) {
    const favorite = { layout, motion }
    const original = readState({ favorite, quiet: true })
    original.progress[1] = { done: true, x: 7, started: true }
    const data = JSON.stringify(original)
    assert.ok(data.length < 131072)
    const loaded = readState(JSON.parse(data))
    assert.deepEqual(loaded, original)
    assert.deepEqual(loaded.favorite, favorite)
    assert.equal(loaded.quiet, true)
  }
})

test('malformed preferences and off-step values fall back safely', () => {
  const clean = readState({ favorite: { layout: 'constructor', motion: 'lift' },
    quiet: 1, progress: [{ x: 3 }, { x: 50 }, { x: -1 }, { x: '2' }] })
  assert.deepEqual(clean, readState(null))
})

test('only one unfinished experiment permits a named shortcut', () => {
  const { progress } = readState({})
  assert.equal(summary(progress).resume, null)
  progress[5].started = true
  assert.equal(summary(progress).resume, 5)
  progress[1].started = true
  assert.equal(summary(progress).resume, null)
  progress[5].done = true
  assert.equal(summary(progress).resume, 1)
  for (const p of progress) p.started = p.done = true
  assert.equal(summary(progress).count, 6)
  assert.equal(summary(progress).resume, null)
  progress[3].done = false
  assert.equal(summary(progress).count, 5)
  assert.equal(summary(progress).resume, 3)
})

test('physics at default positions and both ends of all sliders', () => {
  const values = [[60,30,12],[3,9,24],[-4,2,4],[6,3,1.5],[0.5,2.5,5],[2,18,128]]
  for (const [i, l] of lessons.entries()) {
    assert.deepEqual([l.min,l.initial,l.max].map(l.value), values[i])
    for (let x = l.min; x <= l.max; x += l.step) assert.ok(Number.isFinite(l.value(x)))
  }
  assert.match(calculate(lessons[4], 5), /2,5/)
  assert.match(calculate(lessons[2], 1), /−3/)
})

test('queued saves use snapshots, never overlap and retain the latest change', async () => {
  const gate = Promise.withResolvers()
  const writes = [], reports = []
  const writer = createWriter(async v => { writes.push(v.n); await gate.promise }, status => reports.push(status))
  const state = { n: 1 }
  const done = writer.write(state)
  writer.write({ n: 2 })
  state.n = 3
  writer.write(state)
  state.n = 4
  assert.deepEqual(writes, [1])
  gate.resolve()
  await done
  assert.deepEqual(writes, [1,3])
  assert.deepEqual(reports, ['saving','saved'])
})

test('failed save preserves latest edit for explicit retry, conflict blocks retry', async () => {
  for (const status of [0,409]) {
    const writes = [], reports = []
    const writer = createWriter(async n => {
      writes.push(n)
      if (n === 1) throw { status }
    }, value => reports.push(value))
    await writer.write(1)
    await writer.write(2)
    assert.deepEqual(writes, [1])
    assert.equal(reports.at(-1), status === 409 ? 'conflict' : 'error')
    await writer.retry()
    assert.deepEqual(writes, status === 409 ? [1] : [1,2])
    writer.close()
    await writer.write(3)
    assert.ok(!writes.includes(3))
  }
})

test('retry inside an open lesson snapshots the current slider even before change', async () => {
  const state = readState({})
  state.progress[0].started = true
  const writes = [], reports = []
  const writer = createWriter(async value => {
    writes.push(value)
    if (writes.length === 1) throw new Error('offline')
  }, value => reports.push(value))
  await writer.write(state)
  state.progress[0].x = 8
  await writer.retry(state)
  state.progress[0].x = 10
  assert.deepEqual(writes.map(v => v.progress[0].x), [4, 8])
  assert.deepEqual(reports, ['saving', 'error', 'saving', 'saved'])
})

test('leaving drains requested writes without reporting to a detached module', async () => {
  const gate = Promise.withResolvers()
  const writes = [], reports = []
  const writer = createWriter(async value => {
    writes.push(value)
    await gate.promise
  }, value => reports.push(value))
  const done = writer.write(1)
  writer.write(2)
  writer.close()
  writer.write(3)
  gate.resolve()
  await done
  assert.deepEqual(writes, [1, 2])
  assert.deepEqual(reports, ['saving'])
})

test('preview is temporary, respects both overrides and stops on navigation', () => {
  const life = new AbortController()
  const media = Object.assign(new EventTarget(), { matches: true })
  const root = { dataset: {} }
  const classes = new Set()
  const tile = { classList: { add: c => classes.add(c), remove: c => classes.delete(c) } }
  const handlers = {}
  const dashboard = {
    addEventListener(type, handler) { handlers[type] = handler },
    querySelector(selector) {
      assert.ok(['.ds-tile', '.ds-preview'].includes(selector))
      return selector === '.ds-tile' || classes.has('ds-preview') ? tile : null
    }
  }
  const fx = bindMotion(root, dashboard, life.signal, media)
  for (const motion of Object.keys(motions)) {
    fx.set(motion)
    for (const type of ['animationend', 'animationcancel']) {
      fx.preview()
      assert.equal(classes.has('ds-preview'), true)
      handlers[type]({ animationName: 'design-' + motion, target: tile })
      assert.equal(classes.size, 0)
    }
  }
  fx.preview()
  media.matches = false
  media.dispatchEvent(new Event('change'))
  assert.equal(root.dataset.fx, 'off')
  fx.set('lift')
  fx.preview()
  assert.equal(classes.size, 0)
  media.matches = true
  media.dispatchEvent(new Event('change'))
  assert.equal(root.dataset.fx, 'lift')
  assert.equal(classes.size, 0)
  fx.set('off')
  fx.preview()
  assert.equal(classes.size, 0)
  fx.set('sweep')
  fx.preview()
  life.abort()
  media.dispatchEvent(new Event('change'))
  assert.equal(root.dataset.fx, 'off')
  assert.equal(classes.size, 0)
})
