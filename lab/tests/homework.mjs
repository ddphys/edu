import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setup, engine, rules, start, scalar, parts, choice, multiple, fails, checkView, source} from './fixture.mjs'

// Independent expected outcomes catch shared regressions. Compare the full public
// state with the browser engine for inputs on which both policies agree.
function trace(t, task, steps, xp) {
  const f = setup(t)
  const id = f.issue(task)
  let state = engine.normalize({}), at = start
  const logged = []
  checkView(f.read(id), task, state)
  for (const [action, expected, delay = 0] of steps) {
    f.advance(delay)
    at += delay
    const submit = Array.isArray(action)
    const result = submit ? engine.applySubmit(rules, task, state, action, at)
      : action === 'hint' ? engine.applyHint(task, state) : engine.applySkip(task, state)
    const reply = f.act(id, submit ? 'submit' : action, submit ? action : undefined)
    for (const key of Object.keys(reply)) {
      assert.ok(['kind','message','note','assignment','xpLost'].includes(key), 'Unexpected reply field ' + key)
    }
    const feedback = JSON.stringify([reply.note, reply.message])
    for (const hidden of [...task.hints, task.solution]) assert.ok(!feedback.includes(hidden))
    assert.equal(result.kind, expected)
    assert.equal(reply.kind, expected)
    state = result.state
    checkView(reply.assignment, task, state)
    assert.deepEqual(f.read(id), reply.assignment)
    if (!['noop','locked'].includes(expected)) logged.push(expected)
  }
  assert.equal(f.read(id).state.xp, xp)
  assert.deepEqual(f.log(id).map(a => a.kind), logged)
}

test('invalid input costs nothing, one error and one hint cost 4 + 5 XP, solved is final', t =>
  trace(t, scalar, [
    [[''],'invalid'], [['17 m'],'invalid'], [['16'],'wrong'], ['hint','hint'],
    [['+17,0'],'correct'], [['17'],'noop'], ['skip','noop'], ['hint','noop'],
  ], 11))

test('hints reveal one at a time, stop at two, cooldown starts on error three and repeats, XP floor is 5', t =>
  trace(t, scalar, [
    ['hint','hint'], ['hint','hint'], ['hint','noop'],
    [['0'],'wrong'], [['0'],'wrong'], [['0'],'wrong'],
    [['17'],'locked',19999], [['0'],'wrong',1], [['17'],'locked',19999], [['17'],'correct',1],
  ], 5))

test('one error per multipart submission, invalid input cannot bank a part, accepted parts stay fixed', t =>
  trace(t, parts, [
    [['21.3',''],'invalid'], [['0','0'],'wrong'], [['21,4','0'],'wrong'], [['','37'],'correct'],
  ], 12))

test('single choice rejects repeated misses without another penalty, multiple choice hides partial matches', t => {
  trace(t, choice, [[[],'invalid'], [[0,2],'invalid'], [[0],'wrong'], [[0],'invalid'], [[2],'correct']], 16)
  trace(t, multiple, [[[0],'wrong'], [[2,0],'correct']], 16)
})

test('XP visibility leaves scoring intact, including rounding at level 2', t => {
  const f = setup(t)
  const id = f.issue({...scalar, level: 2})
  assert.equal(f.student('/settings', {hideXp: true}).hideXp, true)
  f.act(id, 'hint')
  f.act(id, 'submit', ['0'])
  assert.equal(f.act(id, 'submit', ['17']).assignment.state.xp, 5)
  const roster = f.teacher('/roster')
  assert.equal(roster.students.find(s => s.id === f.studentId).hideXp, true)
  assert.equal(roster.assignments.find(a => a.id === id).xp, 5)
})

test('exact decimal endpoints, tiny keys, normalized signs and commas, and values lost by floating point', t => {
  const f = setup(t)
  for (const [answer, tolerance, raw, expected] of [
    [0.3, 0.1, '0.2', 'correct'], [0.3, 0.1, '0,4', 'correct'],
    [0.3, 0.1, '.19999999999999999999', 'wrong'],
    [0.3, 0.1, '0.40000000000000001', 'wrong'],
    [-0.3, 0.1, '\u2212 0\uff0c4', 'correct'], [-0.3, 0.1, '-.4000000001', 'wrong'],
    [1e-10, 0, '0', 'wrong'], [1e-10, 0, '.0000000001', 'correct'],
    [2e-7, 1e-8, '0.00000021', 'correct'], [2e-7, 1e-8, '.00000021000000001', 'wrong'],
    [1e12, 0, '1000000000000.000001', 'wrong'],
    [0, 0, '-0.', 'correct'], [0, 0, '0.' + '0'.repeat(125) + '1', 'wrong'],
    [1, 0, '1e0', 'invalid'], [1, 0, '1.0,0', 'invalid'],
  ]) {
    const id = f.issue({...scalar, answer, tolerance})
    const {kind, assignment: a} = f.act(id, 'submit', [raw])
    assert.equal(kind, expected, raw)
    assert.equal(a.state.errors, Number(expected === 'wrong'))
    assert.equal(a.state.xp, expected === 'correct' ? 20 : 0)
    assert.equal(a.solution, expected === 'correct' ? scalar.solution : null)
  }
  const id = f.issue(parts)
  assert.deepEqual(f.act(id, 'submit', ['21.40000000001','37']).assignment.state.okParts, [false,true])
  assert.equal(f.act(id, 'submit', ['21.2','']).kind, 'correct')
})

test('malformed submissions never change progress, log an attempt or consume the request ID', t => {
  const f = setup(t)
  for (const [task, bad, valid] of [
    [scalar, [null, 17, [17], [], ['1','2'], ['1'.repeat(129)]], ['17']],
    [choice, [[-1],[3],[0,0],['2'],[1.5]], [2]],
  ]) {
    const id = f.issue(task), initial = f.read(id), key = randomUUID()
    for (const input of bad) fails(() => f.act(id, 'submit', input, key), 400)
    assert.deepEqual(f.read(id), initial)
    assert.deepEqual(f.log(id), [])
    assert.equal(f.act(id, 'submit', valid, key).kind, 'correct')
  }
})

test('skip with partial progress withholds keys and solution on action, reload and replay, resume preserves costs', t => {
  const f = setup(t)
  for (const [task, wrong, valid] of [[parts, ['21.3','0'], ['','37']], [choice, [0], [2]]]) {
    const id = f.issue(task), key = randomUUID()
    fails(() => f.act(id, 'resume'), 409)
    const hinted = engine.applyHint(task, {}).state
    const partial = engine.applySubmit(rules, task, hinted, wrong, start).state
    const skipped = engine.applySkip(task, partial).state
    assert.equal(skipped.xp, 0)
    f.act(id, 'hint')
    f.act(id, 'submit', wrong)
    const skip = () => f.act(id, 'skip', undefined, key)
    const snapshot = skip()
    assert.equal(snapshot.kind, 'skipped')
    checkView(snapshot.assignment, task, skipped)
    assert.ok(!JSON.stringify(snapshot).includes(task.solution))
    f.reopen()
    assert.deepEqual(f.read(id), snapshot.assignment)
    for (const [kind, input] of [['submit',valid], ['hint'], ['skip']]) {
      const r = f.act(id, kind, input)
      assert.equal(r.kind, 'noop')
      assert.deepEqual(r.assignment, snapshot.assignment)
    }
    const resume = f.act(id, 'resume')
    assert.equal(resume.kind, 'resumed')
    checkView(resume.assignment, task, partial)
    const solved = f.act(id, 'submit', valid)
    assert.equal(solved.kind, 'correct')
    assert.equal(solved.assignment.solution, task.solution)
    assert.equal(solved.assignment.state.xp, 11)
    assert.deepEqual(skip(), snapshot)
    fails(() => f.act(id, 'resume'), 409)
    assert.deepEqual(f.read(id), solved.assignment)
    assert.deepEqual(f.log(id).map(a => a.kind), ['hint','wrong','skipped','resumed','correct'])
  }
})

test('hint retry replays only the purchased hint and never charges twice', t => {
  const f = setup(t), id = f.issue(scalar), key = randomUUID()
  const hint = () => f.act(id, 'hint', undefined, key)
  const first = hint()
  assert.deepEqual(first.assignment.hints, scalar.hints.slice(0, 1))
  f.reopen()
  assert.deepEqual(hint(), first)
  assert.equal(f.read(id).state.hintsUsed, 1)
  assert.deepEqual(f.act(id, 'hint').assignment.hints, scalar.hints)
  assert.deepEqual(hint(), first)
  assert.equal(f.act(id, 'submit', ['17']).assignment.state.xp, 10)
  assert.deepEqual(f.log(id).map(a => a.kind), ['hint','hint','correct'])
})

test('historical skip receipts cannot restore a teacher solution', t => {
  const f = setup(t)
  const id = f.issue(scalar), key = randomUUID()
  const skip = () => f.act(id, 'skip', undefined, key)
  const safe = skip()
  assert.equal(safe.assignment.solution, null)
  f.sql(db => {
    const change = db.prepare("UPDATE receipts SET result=json_set(result,'$.assignment.solution',?) WHERE request_id=?")
    assert.equal(change.run(scalar.solution, key).changes, 1)
  })
  f.reopen()
  assert.deepEqual(skip(), safe)
})

test('only teacher sees raw attempts, student scope also applies to replay IDs', t => {
  const f = setup(t)
  const id = f.issue(scalar), key = randomUUID(), other = f.enroll('QA-two')
  const input = ['private-attempt']
  const result = f.act(id, 'submit', input, key)
  assert.equal(result.kind, 'invalid')
  assert.deepEqual(f.log(id)[0].input, input)
  assert.ok(!JSON.stringify([result, f.student('/study')]).includes(input[0]))
  for (const path of ['/roster','/bank']) fails(() => f.student(path), 403)
  assert.deepEqual(other.api('/study').assignments, [])
  const payload = {kind: 'submit', id, input, requestId: key}
  fails(() => other.api('/act', payload), 404)
  const second = f.assign(f.read(id).taskId, 1, other.id)
  assert.equal(other.api('/act', {...payload, id: second, input: ['17']}).kind, 'correct')
  assert.equal(f.read(id).solution, null)
})

test('retries after reopen return the original receipt without undoing later work or adding XP', t => {
  const f = setup(t)
  const id = f.issue(scalar), key = randomUUID(), solutionKey = randomUUID()
  const wrong = f.act(id, 'submit', ['0'], key)
  f.advance(1000)
  const correct = () => f.act(id, 'submit', ['17'], solutionKey)
  const done = correct()
  f.reopen()
  assert.deepEqual(f.student('/act', {requestId: key, input: ['0'], kind: 'submit', id}), wrong)
  fails(() => f.act(id, 'submit', ['17'], key), 409)
  fails(() => f.act(id, 'hint', undefined, key), 409)
  assert.deepEqual(correct(), done)
  assert.equal(f.act(id, 'submit', ['17']).kind, 'noop')
  assert.equal(done.assignment.state.xp, 16)
  assert.deepEqual(f.read(id), done.assignment)
  assert.deepEqual(f.log(id).map(a => a.kind), ['wrong','correct'])
})

for (const table of ['attempts','receipts']) {
  test('SQLite abort at ' + table + ' rolls back progress and log, same ID retries exactly once', t => {
    const f = setup(t)
    const id = f.issue(scalar), key = randomUUID()
    const before = f.read(id)
    f.advance(500)
    f.sql(db => db.exec("CREATE TRIGGER qa_abort BEFORE INSERT ON " + table +
      " BEGIN SELECT RAISE(ABORT,'QA write failure'); END"))
    const send = () => f.act(id, 'submit', ['17'], key)
    assert.throws(send, /QA write failure/)
    f.reopen()
    assert.deepEqual(f.read(id), before)
    assert.deepEqual(f.log(id), [])
    f.sql(db => {
      assert.equal(db.prepare('SELECT count(*) AS n FROM receipts WHERE request_id=?').get(key).n, 0)
      db.exec('DROP TRIGGER qa_abort')
    })
    const saved = send()
    assert.equal(saved.kind, 'correct')
    assert.equal(saved.assignment.state.xp, 20)
    assert.deepEqual(send(), saved)
    assert.equal(f.log(id).length, 1)
  })
}

test('browser write failure keeps unsaved work in the tab and retries progress and journal once', async () => {
  const {createLocalApi} = await source('api/local.js')
  const {memoryKv, totalXp} = await source('api/progress.js')
  const {readJournal} = await source('api/attempts.js')
  const {splitCourse} = await source('content/format.js')
  const {course, answers} = splitCourse({...rules, id: 'qa', lessons: [{id: 'l', tasks: [{...scalar,id:'a'}]}]})
  const src = {loadPublic: async () => ({site: {}, courses: [course]}), loadPrivate: async () => answers}
  const kv = memoryKv()
  let broken = true
  const tab = () => createLocalApi({source: src, kv: {get: kv.get, set: (k,v) => !broken && kv.set(k,v)}})
  const api = tab()
  const reply = await api.submitAnswer('qa','a',['17'])
  assert.equal(reply.kind, 'correct')
  assert.equal(reply.stored, false)
  assert.deepEqual(api.getStorage().failing.sort(), ['journal','progress'])
  assert.equal(totalXp(await api.getProgress()), 20)
  assert.equal(totalXp(await tab().getProgress()), 0)
  assert.equal((await api.retrySave()).ok, false)
  broken = false
  assert.equal((await api.retrySave()).ok, true)
  assert.equal((await api.retrySave()).ok, true)
  assert.equal(totalXp(await tab().getProgress()), 20)
  assert.deepEqual(readJournal(kv).events.map(e => e.kind), ['correct'])
})

test('published revisions pin prompt, hints, grading key, XP and solution across reopen', t => {
  const f = setup(t)
  const old = f.issue(scalar), {taskId: id} = f.read(old)
  f.act(old, 'hint')
  const task = {...scalar, title: 'Revision 2', level: 5, answer: 51, hints: ['private-v2'], solution: 'solution-v2'}
  const rev = f.teacher('/draft', {id, version: 1, task})
  assert.equal(rev.version, 2)
  assert.equal(rev.published, 1)
  fails(() => f.teacher('/draft', {id, version: 1, task}), 409)
  fails(() => f.assign(id, 2), 409)
  f.teacher('/publish', {id, version: 2})
  const fresh = f.assign(id, 2)
  assert.notEqual(fresh, old)
  f.reopen()
  assert.equal(f.read(old).version, 1)
  assert.equal(f.read(fresh).version, 2)
  checkView(f.read(old), scalar, engine.applyHint(scalar, {}).state)
  checkView(f.read(fresh), task, engine.normalize({}))
  assert.equal(f.act(fresh, 'submit', ['17']).kind, 'wrong')
  assert.equal(f.assign(id, 2), fresh)
  assert.equal(f.act(old, 'submit', ['51']).kind, 'wrong')
  for (const [assignment, spec, xp] of [[old, scalar, 11], [fresh, task, 40]]) {
    const result = f.act(assignment, 'submit', [String(spec.answer)])
    assert.equal(result.kind, 'correct')
    assert.equal(result.assignment.state.xp, xp)
    assert.equal(result.assignment.solution, spec.solution)
  }
  assert.equal(f.student('/study').assignments.length, 2)
})
