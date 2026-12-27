import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('archive model and decisions',()=>{
  assert.deepEqual(m.peaks(4,1),[3,3])
  assert.deepEqual(m.peaks(4,2),[2.25,2])
  assert.deepEqual(m.peaks(1,2),[.5625,0])
  assert.equal(m.decimal(''),null)
})
test('archive new case and boundaries',()=>{
  assert.deepEqual(m.times(20),[4,8])
  let s=m.step(m.start(1),{choice:'distance'}).state
  assert.equal(m.step(s,{n0:'4',n1:'8'}).state.stage,'verdict')
  assert.deepEqual(m.step(s,{action:'reset'}).state,m.start(1))
})
