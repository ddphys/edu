import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('challenge model and decisions',()=>{
  let s=m.start()
  assert.equal(m.move(s,'advance').rounds[0].step,0)
  assert.equal(m.move(s,'bogus'),s)
})
test('challenge new case and boundaries',()=>{
  let s=m.move(m.move(m.start(),'test-0'),'test-0')
  assert.deepEqual(s.rounds[0].tested,[0])
  assert.deepEqual(m.move(s,'restart'),m.start())
  assert.equal(m.move(s,'topic-1').topic,1)
})
