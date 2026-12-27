import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('tutor model and decisions',()=>{
  let s=m.step(m.start(),'pass')
  assert.equal(m.step(s,'stop').stage,'repair')
  assert.equal(m.step(m.step(s,'stop'),'replace',1).fixed,true)
  assert.equal(m.step(m.start(),'stop').early.length,1)
})
test('tutor new case and boundaries',()=>{
  assert.equal(m.checkTransfer('box',0,'1,25'),'')
  assert.ok(m.checkTransfer('box',0,''))
  let s=m.start(1)
  for(let l of m.scripts[1].lines)s=m.step(s,'pass')
  assert.equal(s.stage,'compare')
  assert.deepEqual(m.step(s,'reset'),m.start(1))
})
