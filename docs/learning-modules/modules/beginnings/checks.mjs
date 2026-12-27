import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('beginnings model and decisions',()=>{
  let s=m.start(0)
  assert.equal(m.checkGoal(s,'70').ok,false)
  m.cover(s,false)
  assert.equal(m.checkGoal(s,'70').ok,true)
})
test('beginnings new case and boundaries',()=>{
  let s=m.start(1)
  assert.equal(m.setDistance(s,'0').ok,false)
  assert.equal(m.setDistance(s,'54').ok,true)
  assert.equal(s.distance,54)
  assert.equal(m.start(1).distance,null)
})
