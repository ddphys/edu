import test from 'node:test'
import assert from 'node:assert/strict'
import { mount } from './index.mjs'
import { localDay, shift, weekOf, validMinutes, limit, pendingTasks, fit, total, readPlan, nextGoalId,
  reconcile, queueView, weekView, repairs, toggleDone, scheduled } from './plan.mjs'
import { createWriter } from './writer.mjs'

const sunday = '2026-12-27'
const monday = '2026-12-28'
const week = weekOf(monday)
const [, tuesday, wednesday] = week
const task = (id, status = 'pending', studentId = 4) => ({
  id, studentId, taskId: 99, version: 1, state: { status }, task: { title: 'Motion', topic: 'Mechanics' }
})
const pending = (...items) => pendingTasks({ assignments: items }, 4)
const goals = (...items) => ({ ...readPlan({}), items })
const goal = (n, date, minutes = 15) => ({
  id: 'g' + n, title: 'Goal ' + n, tool: '', date, minutes, important: false
})
const ids = items => items.map(i => i.id)
const roundtrip = obj => JSON.parse(JSON.stringify(obj))

test('local Monday boundary, year change and leap day use calendar dates', () => {
  const zone = process.env.TZ
  try {
    process.env.TZ = 'Europe/Moscow'
    const a = new Date('2026-12-27T23:58:00+03:00')
    const b = new Date('2026-12-28T00:02:00+03:00')
    assert.equal(a.toISOString().slice(0, 10), b.toISOString().slice(0, 10))
    assert.equal(localDay(a), sunday)
    assert.equal(localDay(b), monday)
    assert.equal(weekOf(localDay(a))[6], sunday)
    assert.equal(weekOf(localDay(b))[0], monday)
    assert.equal(week[6], '2027-01-03')
    assert.equal(shift('2028-03-01', -1), '2028-02-29')
    process.env.TZ = 'America/New_York'
    assert.equal(shift(localDay(new Date('2026-03-08T00:30:00-05:00')), 1), '2026-03-09')
  } finally {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  }
})

test('only own pending IDs seed sessions, even when two assignments share a task', () => {
  const data = pending(task(3), task(4), task(3), task(7, 'skipped'), task(8, 'correct'), task(9, 'pending', 7))
  const plan = reconcile({}, data, monday)
  assert.deepEqual(ids(plan.items), ['a3', 'a4'])
  assert.deepEqual([...data.values()][0], { title: 'Motion', topic: 'Mechanics' })
  assert.doesNotMatch(JSON.stringify(plan), /Motion|Mechanics|studentId|version|status|taskId/)
  assert.deepEqual(reconcile(roundtrip(plan), data, monday), plan)
  assert.deepEqual(reconcile({}, pending(), monday).items, [])
  assert.throws(() => pendingTasks({}, 4))
  assert.throws(() => pending(task(1, 'unknown')))
})

test('Sunday check persists on reload and reopens once next Monday only for pending assignments', () => {
  const list = pending(task(1), task(2), task(3))
  const plan = reconcile(goals(goal(1, sunday), goal(2, sunday)), list, sunday)
  const assignment = plan.items.find(i => i.id === 'a1')
  assignment.important = true
  assignment.minutes = 22
  toggleDone(assignment, sunday)
  toggleDone(plan.items[0], sunday)
  assert.deepEqual(reconcile(roundtrip(plan), list, sunday), plan)
  const refreshed = pending(task(1), task(2, 'correct'), task(3, 'skipped'))
  const rolled = reconcile(roundtrip(plan), refreshed, monday)
  assert.deepEqual(ids(rolled.items), ['g2', 'a1'])
  assert.deepEqual(rolled.items[1], { id: 'a1', minutes: 22, date: monday, from: sunday, important: true })
  assert.equal(rolled.items[0].from, sunday)
  assert.deepEqual(reconcile(roundtrip(rolled), refreshed, monday), rolled)
  assert.equal(assignment.done, sunday)
})

test('new assignments fit remaining dates without changing existing choices or a rest day', () => {
  const plan = goals(goal(1, tuesday, 28), goal(2, shift(monday, 7)))
  plan.limits[monday] = 0
  plan.mode = 'time'
  const updated = reconcile(plan, pending(task(4)), monday)
  assert.equal(updated.items[2].date, wednesday)
  assert.equal(updated.items[0].date, tuesday)
  assert.equal(limit(updated, monday), 0)
  assert.equal(updated.mode, 'time')
  assert.deepEqual(queueView(updated, monday).inside, [])
  assert.deepEqual(ids(queueView(updated, monday).outside), ['g1', 'a4'])
  assert.equal(nextGoalId(updated), 'g3')
})

test('a starred session goes first, an oversized one stays visible, no partial work', () => {
  const a = goal(1, monday, 10), b = goal(2, tuesday, 5), c = goal(3, monday, 80)
  b.important = true
  const items = [a, b, c]
  const result = fit(items, 10)
  assert.deepEqual(ids(result.inside), ['g2'])
  assert.deepEqual(ids(result.outside), ['g1', 'g3'])
  assert.equal(result.left, 5)
  assert.equal(fit(items, 15).left, 0)
  assert.equal(fit(items, 0).outside.length, 3)
  assert.deepEqual(ids(items), ['g1', 'g2', 'g3'])
})

function shortWeek() {
  const plan = reconcile({}, pending(task(1), task(2)), monday)
  plan.limits = Object.fromEntries(week.map(day => [day, 0]))
  plan.limits[tuesday] = 15
  plan.limits[wednesday] = 5
  const [quick, long] = plan.items
  quick.minutes = 5
  quick.important = true
  quick.date = long.date = tuesday
  return plan
}

test('protect the only 15-minute window before the five-minute check in both views', () => {
  const plan = shortWeek()
  const day = weekView(plan, week)[1]
  assert.deepEqual(ids(day.inside), ['a2'])
  assert.deepEqual(ids(queueView(plan, tuesday).reserved), ['a2'])
  assert.deepEqual([...repairs(plan, tuesday, week)], [['a1', wednesday]])
  const carried = reconcile(shortWeek(), pending(task(1), task(2)), tuesday)
  assert.equal(carried.items[1].date, tuesday)
  assert.deepEqual(ids(queueView(carried, tuesday).outside), ['a1'])
})

test('missing Tuesday leaves five minutes on Wednesday, missing both flags 20 minutes', () => {
  const list = pending(task(1), task(2))
  const plan = reconcile(shortWeek(), list, wednesday)
  assert.equal(limit(plan, wednesday), 5)
  assert.deepEqual(ids(queueView(plan, wednesday).inside), ['a1'])
  assert.equal(total(queueView(plan, wednesday).outside), 15)
  assert.equal(weekView(plan, week)[2].excess, 15)
  const late = reconcile(plan, list, week[3])
  assert.equal(limit(late, week[3]), 0)
  assert.equal(total(queueView(late, week[3]).outside), 20)
  assert.equal(weekView(late, week)[3].excess, 20)
  assert.equal(late.items[1].from, tuesday)
})

test('two ten-minute windows cannot fit a 15-minute assignment', () => {
  const plan = shortWeek()
  plan.limits[tuesday] = plan.limits[wednesday] = 10
  assert.deepEqual(ids(queueView(plan, tuesday).outside), ['a2'])
  assert.deepEqual(ids(weekView(plan, week)[1].outside), ['a2'])
  assert.equal(repairs(plan, tuesday, week).get('a2'), shift(monday, 7))
})

test('repair previews respect reservations, skip impossible work and never mutate the original', () => {
  const next = shift(monday, 7)
  const plan = goals(goal(1, week[6]), goal(2, week[6]), goal(3, next, 20), goal(4, week[6], 100))
  plan.limits[week[6]] = 15
  const before = roundtrip(plan)
  assert.deepEqual([...repairs(plan, week[6], week)], [['g2', shift(next, 1)]])
  assert.deepEqual(plan, before)
  plan.items[1].date = shift(next, 1)
  assert.equal(queueView(plan, week[6]).outside.length, 1)
  assert.equal(weekView(plan, weekOf(next))[1].used, 15)
  assert.equal(repairs(plan, week[6], weekOf(next)).size, 0)
})

test('early completion spends today once, preserves the planned date on undo and handles cuts', () => {
  const early = goal(1, tuesday, 20)
  const plan = goals(early, goal(2, monday, 15))
  toggleDone(early, monday)
  assert.equal(scheduled(early), monday)
  assert.equal(queueView(plan, monday).left, 10)
  assert.equal(weekView(plan, week)[1].used, 0)
  plan.limits[monday] = 0
  assert.equal(queueView(plan, monday).spent, 20)
  assert.equal(queueView(plan, monday).left, 0)
  assert.equal(weekView(plan, week)[0].excess, 35)
  toggleDone(early, monday)
  assert.equal(scheduled(early), tuesday)
  toggleDone(early, monday)
  toggleDone(early, wednesday)
  assert.equal(scheduled(early), wednesday)
  assert.equal(early.from, tuesday)
})

test('validate calendar dates, whole minutes, personal tools and saved schema before writes', () => {
  for (const bad of [null, '5', NaN, -1, 0.1, 1441]) assert.equal(validMinutes(bad), false)
  assert.equal(validMinutes(0), true)
  assert.equal(validMinutes(0, 1), false)
  assert.equal(validMinutes(1440), true)
  assert.throws(() => readPlan({ v: 2 }))
  assert.throws(() => readPlan(goals(goal(1, '2026-02-30'))))
  assert.throws(() => readPlan(goals(goal(1, sunday, 0))))
  assert.throws(() => readPlan(goals(goal(1, sunday), goal(1, monday))))
  const model = readPlan(goals({ ...goal(1, monday), tool: 'teacher' }, { ...goal(2, tuesday), tool: 'atlas' }))
  assert.deepEqual(model.items.map(item => item.tool), ['', 'atlas'])
})

test('time budgets never double-book or drop work across a range of capacities', () => {
  for (let capacity = 0; capacity < 90; capacity++) {
    const source = Array.from({ length: 10 }, (_, n) => goal(n + 1, monday, (n * 7 + capacity) % 42 + 1))
    const result = fit(source, capacity)
    assert.equal(total(result.inside) + result.left, capacity)
    assert.ok(result.left >= 0)
    assert.ok(result.outside.every(item => item.minutes > result.left))
    assert.deepEqual([...ids(result.inside), ...ids(result.outside)].sort(), ids(source).sort())
  }
})

test('save snapshots are isolated and serialized, coalescing rapid edits', async () => {
  const writes = [], reports = []
  const first = Promise.withResolvers()
  const writer = createWriter(async value => {
    writes.push(value.n)
    if (value.n === 1) await first.promise
  }, state => reports.push(state))
  const source = { n: 1 }
  const done = writer.push(source)
  source.n = 2
  await Promise.resolve()
  writer.push(source)
  writer.push({ n: 3 })
  assert.deepEqual(writes, [1])
  first.resolve()
  assert.equal(await done, true)
  assert.deepEqual(writes, [1, 3])
  assert.deepEqual(reports, ['saving', 'saved'])
})

test('a connection failure keeps only the latest local copy for explicit retry', async () => {
  const writes = []
  const writer = createWriter(async value => {
    writes.push(value.n)
    if (writes.length === 1) throw new Error('offline')
  }, () => {})
  assert.equal(await writer.push({ n: 1 }), false)
  assert.equal(await writer.push({ n: 2 }), false)
  assert.deepEqual(writes, [1])
  assert.equal(await writer.retry(), true)
  assert.deepEqual(writes, [1, 2])
})

test('a 409 pauses later writes and a retry cannot overwrite a different version', async () => {
  let calls = 0, status
  const writer = createWriter(async () => {
    calls++
    throw Object.assign(new Error('conflict'), { status: 409 })
  }, (_, e) => { status = e?.status })
  await writer.push({ n: 1 })
  await writer.push({ n: 2 })
  assert.equal(await writer.retry(), false)
  assert.equal(calls, 1)
  assert.equal(status, 409)
})

test('128 KiB bound counts UTF-8 bytes and allows a smaller replacement', async () => {
  const writes = []
  let code
  const writer = createWriter(value => writes.push(value), (_, e) => { code = e?.status })
  assert.equal(await writer.push({ title: 'π'.repeat(65536) }), false)
  assert.equal(code, 413)
  assert.equal(writes.length, 0)
  await writer.push({ n: 1 })
  assert.equal(await writer.retry(), true)
  assert.deepEqual(writes, [{ n: 1 }])
})

test('an aborted mount and a teacher mount never load study data', async () => {
  const root = {}
  await mount(root, { signal: AbortSignal.abort() })
  await mount(root, { signal: new AbortController().signal, user: { role: 'teacher' } })
  assert.ok(root.textContent)
})
