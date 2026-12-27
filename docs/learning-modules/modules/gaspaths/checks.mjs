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
test('Russian pressure and energy labels, feedback and progression through all four stages', async () => {
  let fields = {}
  const status = {}
  const root = {
    querySelector: () => status,
    querySelectorAll: () => Object.entries(fields).map(([name,value]) => ({name,value}))
  }
  const dispose = await m.mount(root)
  const click = (key, answer) => root.onclick({target:{closest:() => ({dataset:{key, answer}})}})
  assert.match(root.innerHTML, /Давление в B \(кПа\)/)
  click(null, 'same')
  assert.match(status.textContent, /горизонтальных участков/)
  click(null, 'work')
  assert.match(root.innerHTML, /ΔU = 450 Дж/)
  click('next')
  click('clockwise')
  fields = {w:'-100',u:'0'}
  click('check')
  assert.match(root.innerHTML, /Работа за цикл -100 Дж/)
  click('next')
  click(null, 'pressure')
  assert.match(root.innerHTML, /100 кПа/)
  fields = {u:'0'}
  click('check')
  click('next')
  fields = {p:'180',w:'−180',u:'−45'}
  click('check')
  assert.match(root.innerHTML, /ΔU = −45 Дж/)
  click('next')
  assert.match(root.innerHTML, /Что зависит от пути/)
  dispose()
  assert.equal(root.onclick, null)
})
