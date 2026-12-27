import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './index.mjs'
test('gaspaths model and decisions',()=>{
  let s=m.initialState()
  assert.equal(m.rectangle(s).du,450)
  assert.equal(m.rectangle(s).difference,100)
  assert.equal(m.rectangle({...s,clockwise:false}).net,-100)
  assert.equal(m.rectangle({...s,back:true}).du,-450)
})
test('gaspaths new case and boundaries',()=>{
  assert.equal(m.evaluate({page:3,p:200,v:2},{p:'180',w:'-180',u:'-45'}).ok,true)
  assert.equal(m.readNumber(''),null)
  assert.equal(m.evaluate({...m.initialState(),page:1},{w:'100',u:''}).ok,false)
})
