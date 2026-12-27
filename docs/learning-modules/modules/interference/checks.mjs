import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('interference model and decisions',()=>{
  assert.equal(m.seat(25,340).wave.peak,0)
  assert.equal(m.seat(25,680).wave.peak,2)
  assert.equal(m.seat(12.5,680).wave.peak,0)
  assert.ok(m.seat(12.5,680,.6).wave.peak>.39)
})
test('interference new case and boundaries',()=>{
  assert.equal(m.tube('B',1).success,true)
  assert.equal(m.tube('A',1).success,false)
  assert.equal(m.delayValue('4.1',4),null)
  assert.equal(m.water('cancel','add','1.5/1'),'ok')
  assert.deepEqual(m.advance({},'reset'),m.start())
})
