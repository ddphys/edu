import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('paperpath model and decisions',()=>{
  assert.equal(m.lookup('f1 83'),'F1-83')
  assert.equal(m.lookup('F1-99'),null)
  assert.equal(m.newSheet().guide,'none')
  assert.equal(m.newSheet().codes.length,3)
})
test('paperpath new case and boundaries',()=>{
  assert.equal(m.checkAnswer('F1-83','transfer','').ok,false)
  assert.ok(m.checkAnswer('F1-83','transfer','0').ok)
  assert.ok(m.checkAnswer('F1-57','transfer','11,5').ok)
  assert.ok(!m.checkAnswer('F1-24','transfer','18N').ok)
})
