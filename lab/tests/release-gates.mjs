// Regression gates for cooldown and decimal input boundaries.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup, scalar, start} from './fixture.mjs'

test('skip and resume must not shorten a live cooldown', t => {
  const f = setup(t), id = f.issue(scalar)
  const submit = value => f.act(id, 'submit', [value]).kind
  for (let i = 0; i < 3; i++) assert.equal(submit('0'), 'wrong')
  assert.equal(f.read(id).state.lockUntil, start + 20000)
  const {kind} = f.act(id, 'skip')
  if (kind === 'skipped') assert.equal(f.act(id, 'resume').kind, 'resumed')
  else assert.equal(kind, 'locked')
  f.advance(19999)
  assert.equal(submit('17'), 'locked', 'Still one millisecond before the original deadline')
  assert.equal(f.log(id).filter(e => e.kind === 'correct').length, 0)
  f.advance(1)
  assert.equal(submit('17'), 'correct')
  assert.equal(f.read(id).state.xp, 8)
})

test('an exact key requiring 129 characters must be rejected before assignment or be answerable', t => {
  const f = setup(t)
  const decimal = places => '.' + '0'.repeat(places - 1) + '1'
  const control = f.issue({...scalar, answer: 1e-127})
  assert.equal(f.act(control, 'submit', [decimal(127)]).kind, 'correct')
  let draft
  try {
    draft = f.teacher('/draft', {task: {...scalar, answer: 1e-128, tolerance: 0}})
    f.teacher('/publish', {id: draft.id, version: draft.version})
  } catch (e) {
    if (e.status === 400 || e.status === 422) return
    throw e
  }
  const id = f.assign(draft.id, draft.version)
  for (const raw of [decimal(128), '1e-128']) {
    try {
      if (f.act(id, 'submit', [raw]).kind === 'correct') return
    } catch (e) {
      if (e.status !== 400) throw e
    }
  }
  assert.fail('Published 1e-128 with zero tolerance, rejected both decimal and exponent forms')
})
