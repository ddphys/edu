import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mount} from './index.mjs'
import {keyLines, matches, question, settings, writer} from './model.mjs'

// A dependency-free DOM double. Include every child (even hidden), attribute,
// class and assigned property when comparing print snapshots.
class Element extends EventTarget {
  constructor(tag) {
    super()
    this.tag = tag
    if (tag === 'input') this.value = ''
    this.childNodes = []
    this.attrs = {}
  }
  append(...nodes) { this.childNodes.push(...nodes) }
  replaceChildren(...nodes) { this.childNodes = nodes }
  get textContent() { return this.childNodes.map(n => typeof n === 'string' ? n : n.textContent).join('') }
  set textContent(value) { this.replaceChildren(String(value)) }
  setAttribute(attr, val) { this.attrs[attr] = String(val) }
  focus() { document.activeElement = this }
  fire(name) { this.dispatchEvent(new Event(name)) }
  click() { if (!this.disabled) { this.focus(); this.fire('click') } }
  all(tag) {
    return [this, ...this.childNodes.filter(n => n instanceof Element).flatMap(n => n.all())]
      .filter(n => !tag || n.tag === tag)
  }
  byClass(name) { return this.all().find(n => n.className?.split(' ').includes(name)) }
}

function fixtures(secret = false) {
  const hidden = secret ? 'other-private' : 'private-marker'
  return [
    {type:'number', title:'Force', text:'<img onerror=boom>\nFind F.', answer:secret ? 35 : -7823.98765, tolerance:secret ? 3 : .00001},
    {type:'number', title:'Two parts', text:'Two fields', parts:[
      {label:'Length', answer:secret ? 3 : 9345.1, tolerance:secret ? 0 : .012345},
      {label:'Speed', answer:secret ? -1 : 0}
    ]},
    {type:'choice', title:'Pick many', text:'Mark', options:['First','Second','Third'], multiple:true, correct:secret ? [1] : [2,0]},
    {type:'choice', title:'Pick one', text:'Mark', options:['Left','Right'], correct:secret ? [0] : [1]}
  ].map((task,i) => ({
    id:i+1, version:2, published:i ? 2 : 1,
    task:{...task, level:2, topic:i%2 ? 'Light' : 'Motion', solution:hidden, hints:[hidden], extra:hidden}
  }))
}
const ref = id => ({id, version:2})
const full = {order:[3,1,2,4].map(ref), topics:[], layout:'A'}
const tick = () => new Promise(resolve => setImmediate(resolve))

async function open(data = {}, items = fixtures(), overrides = {}) {
  const root = new Element('root')
  const ctrl = new AbortController()
  const shots = [], writes = [], notices = [], routes = []
  globalThis.document = {createElement: tag => new Element(tag), readyState:'complete'}
  globalThis.window = {print: () => shots.push(JSON.stringify(root))}
  const ctx = {
    user:{role:'teacher'}, signal:ctrl.signal,
    api:async path => { assert.equal(path, '/bank'); return {items} },
    load:async () => data, save:async x => writes.push(x),
    toast:s => notices.push(s), go:s => routes.push(s), ...overrides
  }
  const clean = await mount(root, ctx)
  const student = root.byClass('primary')
  const teacher = root.byClass('ws-disclosure')?.all('button')[0]
  return {root, ctrl, shots, writes, notices, routes, clean, student, teacher}
}

test('no bank or settings requests for a student or an aborted mount', async () => {
  let calls = 0
  const touch = () => { calls++ }
  for (const extra of [{user:{role:'student'}}, {signal:AbortSignal.abort()}]) {
    const {root} = await open(full, fixtures(), {api:touch,load:touch,...extra})
    assert.equal(root.all('button').length, 0)
  }
  assert.equal(calls, 0)
})

for (const layout of ['A','B']) {
  test(layout + ' | complete student DOM invariant under all key changes, before and after key print', async () => {
    const snapshots = []
    for (const secret of [false, true]) {
      const {root, student, teacher, shots} = await open({...full,layout, showAnswers:true}, fixtures(secret))
      const initial = JSON.stringify(root)
      assert.doesNotMatch(initial, /private|7823|9345|012345|00001|ws-key/)
      assert.equal(root.all('img').length, 0)
      assert.equal(root.byClass('ws-paper').all('section').length, 4)
      assert.equal(root.byClass('ws-paper').all().filter(n => n.className === 'ws-lines').length, layout === 'B' ? 4 : 0)
      student.click()
      teacher.click()
      assert.equal(JSON.stringify(root), initial)
      student.click()
      assert.equal(shots[0], shots[2])
      assert.doesNotMatch(shots[0], /private|7823|9345|012345|00001|ws-key|ws-editor|"hidden"|correct|answer|tolerance/)
      const inspect = node => {
        if (typeof node === 'string') return
        if ('aria-hidden' in node.attrs) {
          assert.equal(node.className, 'ws-lines')
          assert.equal(node.childNodes.length, 4)
          for (const line of node.childNodes) assert.deepEqual(line.childNodes, [])
        }
        node.childNodes.forEach(inspect)
      }
      inspect(JSON.parse(shots[0]))
      assert.match(shots[0], /1\. Pick many.*First.*Second.*Third.*2\. Force.*3\. Two parts.*Length.*Speed.*4\. Pick one/)
      assert.match(shots[0], /<img onerror=boom>/)
      assert.match(shots[1], /ws-key/)
      assert.doesNotMatch(shots[1], /private|ws-editor|ws-question|ws-options/)
      if (!secret) assert.match(shots[1], /1, 3.*−7823,98765 ± 0,00001.*9345,1 ± 0,012345.*Speed: 0/)
      snapshots.push({initial, paper:shots[0], key:shots[1]})
    }
    assert.equal(snapshots[0].paper, snapshots[1].paper)
    assert.equal(snapshots[0].initial, snapshots[1].initial)
    assert.notEqual(snapshots[0].key, snapshots[1].key)
  })
}

test('failed, deferred and interrupted key prints cannot leave a key', async () => {
  const {root, teacher, ctrl, notices, shots} = await open(full)
  document.readyState = 'loading'
  teacher.click()
  assert.equal(shots.length, 0)
  document.readyState = 'complete'
  window.print = () => { throw Error('Print unavailable') }
  teacher.click()
  assert.equal(notices.length, 2)
  assert.equal(document.activeElement, teacher)
  assert.doesNotMatch(JSON.stringify(root), /ws-key|7823/)
  window.print = () => ctrl.abort()
  teacher.click()
  assert.equal(root.childNodes.length, 0)
})

test('filter, add, move, remove, choose B and restore ordered references only', async () => {
  const {root, student, teacher, writes} = await open()
  assert.ok(student.disabled && teacher.disabled)
  const search = root.all('input').find(n => n.type === 'search')
  const boxes = root.all('input').filter(n => n.type === 'checkbox')
  const rows = () => root.byClass('ws-results').all('button')
  boxes[1].checked = true
  boxes[1].fire('change')
  assert.equal(rows().length, 2)
  search.value = 'force find'
  search.fire('input')
  assert.equal(rows().length, 1)
  rows()[0].click()
  search.value = ''
  search.fire('input')
  rows()[1].click()
  const actions = () => root.byClass('ws-picked').all('button')
  actions()[3].click()
  assert.equal(document.activeElement, actions()[1])
  const b = root.all('input').find(n => n.value === 'B')
  b.checked = true
  b.fire('change')
  await tick()
  const restored = writes.at(-1)
  assert.deepEqual(restored, {layout:'B', topics:['Motion'], order:[ref(3),ref(1)]})
  assert.doesNotMatch(JSON.stringify(writes), /private|answer|teacher|solution|7823|force/i)
  actions()[2].click()
  assert.equal(document.activeElement, actions()[2])
  assert.equal(root.byClass('ws-paper').all('section').length,1)
  const again = await open(restored)
  assert.match(again.root.byClass('ws-paper').textContent, /1\. Pick many.*2\. Force/)
  assert.ok(again.root.byClass('ws-lines'))
  assert.equal(again.root.byClass('ws-results').all('button').length, 2)
})

test('stale or missing references block both prints until explicit review', async () => {
  const {root, student, teacher, shots} = await open({order:[{id:1,version:1},ref(55)]})
  assert.ok(student.disabled && teacher.disabled)
  assert.equal(root.byClass('ws-paper'), undefined)
  const buttons = () => root.byClass('ws-picked').all('button')
  buttons()[3].click()
  student.click()
  assert.equal(shots.length, 0)
  buttons().at(-1).click()
  assert.ok(!student.disabled && !teacher.disabled)
  student.click()
  assert.match(shots[0], /Force/)
})

test('search excludes private fields and settings discard unknown data', () => {
  const q = question(fixtures()[0])
  assert.equal(matches(q, [], 'private-marker'), false)
  assert.equal(matches(q, ['Light'], 'Force'), false)
  assert.equal(matches(q, ['Motion','Light'], 'find MOTION'), true)
  assert.deepEqual(settings({
    order:[{...ref(1), answer:1}, ref(1), null, ref(-1)], layout:'key', topics:['x','y'], mode:'key'
  }, ['x']), {order:[ref(1)],layout:'A',topics:['x']})
  assert.deepEqual(keyLines({type:'number', parts:[{label:'Field',answer:1e-8}]}), ['Field: 1e−8'])
})

test('save snapshots serialize and coalesce', async () => {
  let release
  const gate = new Promise(resolve => { release = resolve })
  const values = [], reports = []
  const write = writer(async x => { values.push(x.n); await gate }, phase => reports.push(phase))
  const job = write({n:1})
  const data = {n:2}
  write(data)
  data.n = 3
  write(data)
  data.n = 4
  assert.deepEqual(values, [1])
  release()
  await job
  assert.deepEqual(values, [1,3])
  assert.deepEqual(reports, ['saving','saved'])
})

test('save errors halt pending and future writes and expose reload', async () => {
  for (const status of [409, 0]) {
    let calls = 0
    const {root, routes} = await open({}, fixtures(), {save:async () => { calls++; throw {status} }})
    const add = root.byClass('ws-toggle')
    add.click()
    add.click()
    await tick()
    add.click()
    assert.equal(calls, 1)
    assert.ok(root.byClass('ws-warning'))
    const reset = root.all('button').find(n => n.hidden === false)
    reset.click()
    assert.deepEqual(routes, ['sheet'])
  }
})

test('load failure offers retry without writing or printing', async () => {
  const {root, routes, writes, student} = await open({}, fixtures(), {load: async () => { throw Error() }})
  assert.equal(student, undefined)
  root.all('button')[0].click()
  assert.deepEqual(routes, ['sheet'])
  assert.deepEqual(writes, [])
})
