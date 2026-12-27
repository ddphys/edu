import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('spectra model and decisions',()=>{
  assert.deepEqual(m.lines(40,10),m.lines(40,30))
  assert.deepEqual(m.lines(40,20),[20,40])
  assert.throws(()=>m.lines(40,40))
})
test('spectra new case and boundaries',()=>{
  assert.equal(m.parseEnergy('1,5'),15)
  assert.equal(m.parseEnergy('-1'),null)
  assert.equal(m.moveLevel(m.startCase(),30).middle,30)
  assert.equal(m.startCase(1).middle,30)
})
