import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore } from '../server/store.mjs'

function setup(t) {
  const store = openStore(':memory:')
  t.after(() => store.close())
  const sid = store.enter(store.start().code)
  const client = (session, id) => (path, body) => body === undefined
    ? store.handle(session, 'GET', path)
    : store.handle(session, 'POST', path, { ...body, _viewer: id })
  const teacher = client(sid, 1)
  const student = id => client(store.enter(teacher('/invite', { studentId: id }).url.split('#login=')[1]), id)
  return { teacher, student, store, sid }
}
const denied = status => error => error.status === status
const pair = {
  course: JSON.stringify({ format: 1, lessons: [{ title: 'Heat', tasks: [
    { id: 'warm', text: 'Find "x": 5/2. {or [y]}', title: 'Target' },
  ] }] }),
  answers: '{"format":1,"tasks":{"warm":{"answer":2.5,"solution":"PRIVATE"}}}',
}

test('course preview requires an active teacher and does not save', t => {
  const { teacher, student, store, sid } = setup(t)
  for (const path of ['/bank-export', '/progress-export', '/course-preview']) {
    assert.throws(() => store.handle('', path === '/course-preview' ? 'POST' : 'GET', path, pair), denied(401))
  }
  const learner = student(2)
  assert.throws(() => learner('/course-preview', pair), denied(403))
  assert.throws(() => learner('/bank-export'), denied(403))
  assert.throws(() => teacher('/progress-export'), denied(403))
  assert.throws(() => learner('/import', { tasks: [], requestId: 'sample-import' }), denied(403))
  const initial = teacher('/bank-export')
  const result = teacher('/course-preview', pair)
  assert.deepEqual(result.issues, [])
  assert.equal(result.tasks[0].solution, 'PRIVATE')
  assert.equal(result.tasks[0].text, 'Find "x": 5/2. {or [y]}')
  assert.equal(teacher('/course-preview', { example: true }).tasks.length, 2)
  assert.deepEqual(teacher('/bank-export'), initial)
  teacher('/preview', { id: 2 })
  assert.throws(() => teacher('/bank-export'), denied(403))
  assert.throws(() => teacher('/course-preview', pair), denied(409))
  assert.throws(() => store.handle(sid, 'POST', '/course-preview', { _viewer: 2, ...pair }), denied(403))
})

test('bad files fail as a pair, without disclosing names or file contents', t => {
  const { teacher } = setup(t)
  const initial = teacher('/bank-export')
  for (const [bad, code] of [
    [{ course: '{PRIVATE' }, 'invalid_json'],
    [{ answers: { tasks: {} } }, 'invalid_json'],
    [{ answers: pair.answers.replace('"answer"', '"answer":4,"an\\u0073wer"') }, 'duplicate_field'],
    [{ course: pair.course.replace('"text"', '"text":"PRIVATE","text"') }, 'duplicate_field'],
    [{ answers: pair.answers.replace('2.5', '1e-800') }, 'number_precision'],
    [{ answers: pair.answers.replace('2.5', '2.5000000000000001') }, 'number_precision'],
    [{ answers: pair.answers.replace('2.5', '1e800') }, 'number_precision'],
    [{ answers: pair.answers.replace('"warm"', '"PRIVATE"') }, 'missing_key'],
    [{ course: '['.repeat(33) + ']'.repeat(33) }, 'too_deep'],
  ]) {
    const preview = teacher('/course-preview', { ...pair, ...bad })
    assert.deepEqual(preview.tasks, [])
    assert.equal(preview.issues[0].code, code)
    assert.equal(preview.requestId, undefined)
    assert.doesNotMatch(JSON.stringify(preview), /PRIVATE/)
  }
  assert.deepEqual(teacher('/bank-export'), initial)
})

test('confirm creates only drafts, retry after file reselection returns the original receipt', t => {
  const { teacher } = setup(t)
  const initial = teacher('/bank-export')
  const { tasks, requestId } = teacher('/course-preview', pair)
  const first = teacher('/import', { tasks, requestId })
  assert.equal(first.items[0].published, null)
  const again = teacher('/course-preview', { ...pair, answers: pair.answers.replace('2.5', '2500.0e-3') })
  assert.equal(again.requestId, requestId)
  assert.deepEqual(teacher('/import', { tasks: again.tasks, requestId: again.requestId }), first)
  assert.throws(() => teacher('/import', { tasks: [{ ...tasks[0], answer: 0 }], requestId }), denied(409))
  const revised = teacher('/course-preview', { ...pair, answers: pair.answers.replace('2.5', '0') })
  assert.notEqual(revised.requestId, requestId)
  const bank = teacher('/bank-export')
  assert.deepEqual(bank.issues, [])
  assert.equal(bank.items.length, initial.items.length + 1)
  assert.deepEqual(bank.items.slice(0, -1), initial.items)
  assert.equal(bank.items.at(-1).revisions[0].task.answer, 2.5)
  const sample = teacher('/course-preview', { example: true })
  sample.tasks[1].correct = [10]
  assert.throws(() => teacher('/import', { requestId: sample.requestId, tasks: sample.tasks }), denied(400))
  assert.deepEqual(teacher('/bank-export'), bank)
})

test('only assigned student sees pinned labels and progress, never keys or teacher records', t => {
  const { teacher, student, store } = setup(t)
  const a = student(2), b = student(3)
  const before = b('/progress-export')
  const { tasks, requestId } = teacher('/course-preview', pair)
  const { id, version } = teacher('/import', { tasks, requestId }).items[0]
  teacher('/publish', { id, version })
  const { id: work } = teacher('/assign', { taskId: id, version, studentId: 2 })
  teacher('/draft', { task: { ...tasks[0], title: 'DRAFT' }, id, version })
  a('/act', { id: work, kind: 'submit', input: ['2.5'], requestId: 'solved-example' })
  const progress = a('/progress-export')
  assert.deepEqual(progress.items.at(-1), { title: 'Target', topic: 'Heat', status: 'correct' })
  assert.doesNotMatch(JSON.stringify(progress), /PRIVATE|DRAFT|2\.5|solved-example|solution|attempt|answer/)
  assert.deepEqual(b('/progress-export'), before)
  const other = store.enter(teacher('/invite', { studentId: 3 }).url.split('#login=')[1])
  assert.deepEqual(store.handle(other, 'GET', '/progress-export', { studentId: 2 }), before)
  const bank = teacher('/bank-export')
  assert.deepEqual(bank.issues, [])
  assert.deepEqual(bank.items.at(-1).revisions.map(r => r.task.title), ['Target', 'DRAFT'])
  assert.doesNotMatch(JSON.stringify(bank), /solved-example|studentId|credentials|attempts/)
})
