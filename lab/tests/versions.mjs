import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { openStore } from '../server/store.mjs'

function task(n) {
  return {
    type: 'number', topic: 'Arithmetic', level: 1, title: `Double ${n}`,
    text: `What is twice ${n}?`, answer: 2 * n, tolerance: 0,
    hints: [`Add ${n} to itself.`], solution: `${n} + ${n} = ${2 * n}`
  }
}

function setup(t) {
  let time = 1_800_000_000_000
  const db = openStore(':memory:', { now: () => ++time })
  t.after(() => db.close())
  function client(code) {
    const sid = db.enter(code)
    const viewer = db.session(sid).id
    return (path, body) => body
      ? db.handle(sid, 'POST', path, { ...body, _viewer: viewer })
      : db.handle(sid, 'GET', path)
  }
  const teacher = client(db.start().code)
  const { id: studentId } = teacher('/student', { name: 'Synthetic A' })
  const learner = client(teacher('/invite', { studentId }).url.split('#login=')[1])
  const first = teacher('/draft', { task: task(3) })
  assert.equal(first.version, 1)
  assert.equal(first.published, null)
  const { id } = first
  return {
    id, teacher, learner,
    save: (version, n) => teacher('/draft', { id, version, task: task(n) }),
    publish: version => teacher('/publish', { id, version }),
    assign: (version, to = studentId) => teacher('/assign', { taskId: id, version, studentId: to }).id,
    study: () => learner('/study').assignments,
    snapshot: () => [teacher('/bank'), teacher('/roster'), learner('/study')],
    act: (id, value) => learner('/act', {
      id, requestId: randomUUID(),
      ...(value === undefined ? { kind: 'hint' } : { kind: 'submit', input: [String(value)] })
    })
  }
}

const conflict = fn => assert.throws(fn, { status: 409 })

test('stale saves and delayed publishes cannot overwrite or release the winning draft', t => {
  const { id, teacher, save, publish, snapshot } = setup(t)
  publish(1)
  const second = save(1, 5)
  assert.deepEqual(second, { id, version: 2, published: 1, task: task(5) })
  const before = snapshot()
  conflict(() => save(1, 7))
  conflict(() => publish(1))
  assert.deepEqual(snapshot(), before)
  assert.deepEqual(teacher('/bank').items.find(item => item.id === id), second)
  assert.equal(publish(2).published, 2)
  conflict(() => publish(1))
  assert.equal(save(2, 9).version, 3)
})

test('unpublished work cannot be assigned or appear in an unopened copy', t => {
  const { assign, publish, save, study, snapshot } = setup(t)
  conflict(() => assign(1))
  assert.deepEqual(study(), [])
  publish(1)
  const old = assign(1)
  const original = study()
  assert.equal(original[0].id, old)
  save(1, 5)
  const before = snapshot()
  conflict(() => assign(2))
  assert.deepEqual(snapshot(), before)
  assert.deepEqual(study(), original)
  publish(2)
  assert.deepEqual(study(), original)
})

test('current policy blocks even the prior release and its retries during editing', t => {
  const { teacher, assign, publish, save, snapshot } = setup(t)
  const other = teacher('/student', { name: 'Synthetic B' }).id
  publish(1)
  assign(1)
  save(1, 5)
  const before = snapshot()
  conflict(() => assign(1, other))
  conflict(() => assign(1))
  assert.deepEqual(snapshot(), before)
  publish(2)
  conflict(() => assign(1, other))
  assert.ok(assign(2, other))
})

test('old and new copies keep separate prompts, keys, hints, solutions and attempts', t => {
  const { id, assign, publish, save, act, study, teacher } = setup(t)
  publish(1)
  const old = assign(1)
  assert.equal(act(old, 0).kind, 'wrong')
  const original = study()[0]
  assert.equal(original.state.errors, 1)
  save(1, 5)
  publish(2)
  const fresh = assign(2)
  assert.notEqual(fresh, old)
  const copies = study()
  assert.deepEqual(copies.find(a => a.id === old), original)
  assert.equal(copies.length, 2)
  for (const [copy, version, n, otherKey] of [[old, 1, 3, 10], [fresh, 2, 5, 6]]) {
    const row = copies.find(a => a.id === copy)
    assert.equal(row.taskId, id)
    assert.equal(row.version, version)
    const { hints, solution, answer, tolerance, ...prompt } = task(n)
    assert.deepEqual(row.task, { ...prompt, hintCount: 1 })
    assert.deepEqual(row.hints, [])
    assert.equal(row.solution, null)
    assert.equal(row.state.errors, version === 1 ? 1 : 0)
    assert.deepEqual(act(copy).assignment.hints, hints)
    const wrong = act(copy, otherKey)
    assert.equal(wrong.kind, 'wrong')
    assert.equal(wrong.assignment.solution, null)
    const solved = act(copy, answer)
    assert.equal(solved.kind, 'correct')
    assert.equal(solved.assignment.solution, solution)
    assert.deepEqual(study().find(a => a.id === copy), solved.assignment)
  }
  const { attempts } = teacher('/roster')
  const history = key => attempts.filter(a => a.assignmentId === key).reverse().map(a => a.kind)
  assert.deepEqual(history(old), ['wrong', 'hint', 'wrong', 'correct'])
  assert.deepEqual(history(fresh), ['hint', 'wrong', 'correct'])
})

test('duplicate publish and assign preserve the assignment ID and completed progress', t => {
  const { publish, assign, save, act, study, snapshot } = setup(t)
  publish(1)
  save(1, 5)
  const released = publish(2)
  assert.deepEqual(publish(2), released)
  assert.deepEqual(study(), [])
  const copy = assign(2)
  assert.equal(act(copy, 10).kind, 'correct')
  const before = snapshot()
  assert.deepEqual(publish(2), released)
  assert.equal(assign(2), copy)
  assert.deepEqual(snapshot(), before)
  assert.equal(study().length, 1)
})
