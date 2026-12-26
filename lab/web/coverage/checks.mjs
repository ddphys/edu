import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { coverage, indexRoster, mount } from './index.mjs'

const students = [1, 2, 3].map(id => ({ id, name: 'Pupil ' + id }))
const task = (studentId, taskId, version, status) => ({
  studentId, taskId, version, status, title: '<b>Motion</b>', topic: 'Mechanics',
  get errors() { throw Error('private') }, get xp() { throw Error('private') }
})
const assignments = [
  task(1, 8, 2, 'pending'), task(1, 9, 1, 'skipped'), task(2, 8, 1, 'correct'), task(1, 8, 1, 'correct')
]
const roster = { students, assignments, get attempts() { throw Error('private') } }
const model = indexRoster(roster)

test('both axes reconcile, including zero-work pupils and same-title revisions', () => {
  for (const view of ['task', 'pupil']) {
    const report = coverage(model, { view })
    assert.deepEqual(report.totals, { all: 9, missing: 5, pending: 1, correct: 2, skipped: 1 })
    assert.equal(report.rows.length, 3)
    for (const key of Object.keys(report.totals)) {
      assert.equal(report.rows.reduce((n, r) => n + r.stats[key], 0), report.totals[key])
      const filtered = coverage(model, { view, filter: key })
      assert.deepEqual(filtered.totals, report.totals)
      const details = filtered.rows.flatMap(filtered.details)
      assert.equal(details.length, report.totals[key])
      assert.ok(details.every(d => key === 'all' || d.status === key))
    }
  }
  const last = coverage(model, { view: 'pupil' }).rows.at(-1)
  assert.equal(last.stats.missing, 3)
  assert.deepEqual(model.tasks.map(t => t.key), ['8:2', '8:1', '9:1'])
})

test('sparse counts agree with a full synthetic grid for both views and every status', () => {
  const people = Array.from({ length: 31 }, (_, i) => ({ id: i + 1, name: 'Group ' + i }))
  const work = []
  for (const { id } of people) {
    for (let j = 1; j <= 40; j++) {
      if (id === 1 || (id < 30 && (j + id) % 7 === 0)) {
        work.push(task(id, j, 1, ['pending', 'skipped', 'correct'][(j + id) % 3]))
      }
    }
  }
  const roster = indexRoster({ students: people, assignments: work })
  const members = new Set(people.filter(p => p.id % 2 === 0).map(p => p.id))
  const expected = new Map()
  for (const id of members) {
    for (let j = 1; j <= 40; j++) {
      const match = work.find(a => a.studentId === id && a.taskId === j)
      expected.set(id + '/' + j, match?.status ?? 'missing')
    }
  }
  for (const view of ['task', 'pupil']) {
    const report = coverage(roster, { view, members })
    const actual = new Map(report.rows.flatMap(report.details).map(d => [d.pupil.id + '/' + d.task.taskId, d.status]))
    assert.deepEqual(actual, expected)
    assert.equal(report.totals.all, expected.size)
    for (const status of new Set(expected.values())) {
      assert.equal(report.totals[status], [...expected.values()].filter(s => s === status).length)
    }
  }
})

test('different individual plans produce two unassigned pairs but no gaps within either intended scope', () => {
  const personal = indexRoster({
    students: students.slice(0, 2),
    assignments: [task(1, 7, 1, 'skipped'), task(2, 8, 1, 'pending')]
  })
  assert.equal(coverage(personal).totals.missing, 2)
  for (const id of [1, 2]) {
    const report = coverage(personal, { members: new Set([id]), revision: (id + 6) + ':1', filter: 'missing' })
    assert.equal(report.rows.length, 0)
    assert.equal(report.totals.all, 1)
    assert.equal(report.totals.missing, 0)
  }
})

test('temporary group counts unique members, retains other-version context and never widens empty scope', () => {
  const members = new Set([1, 2, 2])
  const report = coverage(model, { members, revision: '8:2', filter: 'missing' })
  assert.equal(report.totals.all, 2)
  assert.equal(report.totals.missing, 1)
  const [detail] = report.details(report.rows[0])
  assert.equal(detail.pupil.id, 2)
  assert.deepEqual(detail.otherVersions, [1])
  assert.equal(coverage(model, { members: new Set() }).totals.all, 0)
  assert.equal(coverage(model, { members: new Set([999]) }).totals.all, 0)
  assert.equal(coverage(model, { revision: '8:99' }).rows.length, 0)
  assert.equal(coverage(indexRoster({ students, assignments: [] })).totals.all, 0)
})

test('reject inconsistent data instead of reporting false coverage', () => {
  for (const bad of [assignments[0], task(99, 8, 2, 'correct'), task(2, 8, 2, 'unknown'),
    task(2, 8, 0, 'correct'), Object.assign(task(2, 8, 2, 'pending'), { title: 'Changed' })]) {
    assert.throws(() => indexRoster({ students, assignments: [...assignments, bad] }), /Invalid roster/)
  }
})

// Minimal DOM for the widget's controls. Layout and native focus need host checks.
class Element {
  constructor(tagName) {
    this.tagName = tagName
    this.children = []
    this.attrs = {}
    this.events = {}
  }
  set textContent(value) { this.children = []; this.text = String(value) }
  get textContent() { return (this.text ?? '') + this.children.map(n => n.textContent).join('') }
  setAttribute(attr, value) { this.attrs[attr] = value }
  addEventListener(type, cb) { this.events[type] = cb }
  emit(type = 'click') { return this.events[type]() }
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.text = ''; this.children = nodes }
  findAll(tag) { return this.children.flatMap(n => [...(n.tagName === tag ? [n] : []), ...n.findAll(tag)]) }
  cls(name) { return this.children.find(n => n.className === name) ?? this.children.map(n => n.cls(name)).find(Boolean) }
}

function harness(t, api = async () => roster, role = 'teacher') {
  const saved = globalThis.document
  globalThis.document = { createElement: tag => new Element(tag) }
  t.after(() => {
    if (saved === undefined) delete globalThis.document
    else globalThis.document = saved
  })
  const root = new Element('section')
  const controller = new AbortController()
  const visits = [], calls = []
  const ctx = {
    user: { id: 8, role }, signal: controller.signal, go: slug => visits.push(slug),
    api(...args) { calls.push(args); return api(...args) }
  }
  return { root, controller, visits, calls, ctx, start: () => mount(root, ctx) }
}

test('teachers can check individual and group gaps without exposing attempts or sending assignments', async t => {
  const { root, start, calls, visits } = harness(t)
  const cleanup = await start()
  assert.equal(root.cls('results').children.length, 3)
  assert.match(root.textContent, /<b>Motion<\/b>/)
  assert.equal(root.findAll('b').length, 0)
  const select = root.findAll('select')[0]
  select.value = '8:2'
  select.emit('change')
  root.cls('tools').children[1].emit()
  assert.equal(root.cls('results').children.length, 1)
  assert.ok(root.cls('empty'))
  const check = root.findAll('input')[1]
  check.checked = true
  check.emit('change')
  root.cls('filters').children[1].emit()
  root.cls('modes').children[1].emit()
  assert.equal(root.cls('filters').children[1].attrs['aria-pressed'], 'true')
  assert.equal(root.cls('results').children.length, 1)
  const row = root.cls('entry')
  row.open = true
  row.emit('toggle')
  assert.match(row.textContent, /Pupil 2/)
  assert.equal(row.cls('pairs').children.length, 2)
  row.cls('advice').findAll('button')[0].emit()
  assert.deepEqual(visits, ['teacher'])
  assert.deepEqual(calls, [['/roster']])
  row.open = false
  row.emit('toggle')
  assert.equal(row.cls('pairs').children.length, 0)
  root.cls('scope').findAll('button').at(-1).emit()
  assert.equal(root.cls('results').children.length, 3)
  cleanup()
  assert.equal(root.textContent, '')
})

test('student sees no roster and makes no request', async t => {
  const { start, calls, root } = harness(t, undefined, 'student')
  await start()
  assert.deepEqual(calls, [])
  assert.doesNotMatch(root.textContent, /Pupil/)
  assert.equal(root.findAll('button').length, 0)
})

test('reload clears stale names, hides errors, retries and preserves explicit selection', async t => {
  let n = 0
  const { start, root, controller } = harness(t, async () => {
    if (++n === 2) throw Error('private')
    return roster
  })
  await start()
  const box = root.findAll('input')[0]
  box.checked = false
  box.emit('change')
  await root.cls('top').findAll('button').at(-1).emit()
  assert.doesNotMatch(root.textContent, /private|Pupil/)
  await root.findAll('button')[0].emit()
  assert.equal(root.findAll('input')[0].checked, false)
  controller.abort()
  assert.equal(root.textContent, '')
})

test('role changes during fetch discard teacher data even if abort is delayed', async t => {
  const { root, ctx, start } = harness(t)
  const result = start()
  ctx.user.role = 'student'
  await result
  assert.doesNotMatch(root.textContent, /Pupil/)
  assert.equal(root.findAll('button').length, 0)
})

test('refresh cannot add a late joiner to an explicit subset', async t => {
  let initial = true
  const { root, start } = harness(t, () => {
    if (initial) return roster
    return { students: [...students, { id: 4, name: 'Late joiner' }], assignments }
  })
  await start()
  const box = root.findAll('input')[0]
  box.checked = false
  box.emit('change')
  initial = false
  await root.cls('top').findAll('button').at(-1).emit()
  assert.deepEqual(root.findAll('input').map(i => i.checked), [false, false, true, true])
})

test('abort during fetch prevents stale rendering', async t => {
  const { start, root, controller } = harness(t)
  const result = start()
  controller.abort()
  await result
  assert.equal(root.textContent, '')
})

test('no pupil and no assignment cases both lead to manual setup', async t => {
  let n = 0
  const { start, root, visits } = harness(t, async () => ({ students: n++ ? students : [], assignments: [] }))
  await start()
  const first = root.textContent
  root.findAll('button')[0].emit()
  await root.findAll('button')[1].emit()
  assert.notEqual(root.textContent, first)
  root.findAll('button')[0].emit()
  assert.deepEqual(visits, ['teacher', 'teacher'])
})

test('access denied provides no roster, error details or retry', async t => {
  const { start, root } = harness(t, () => { throw Object.assign(Error('private'), { status: 403 }) })
  await start()
  assert.doesNotMatch(root.textContent, /private|Pupil/)
  assert.equal(root.findAll('button').length, 0)
})

test('source uses the host API only and keeps styles under the module root', () => {
  const js = readFileSync(new URL('./index.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(js, /attempts|innerHTML|outerHTML|localStorage|sessionStorage|fetch\(|console\./)
  const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8')
  for (const line of css.split('\n').filter(s => s.includes('{'))) assert.match(line.trim(), /^(\.coverage\b|@container )/)
})
