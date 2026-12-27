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
test('Russian seat, tube and water controls keep answer values independent of labels', async () => {
  const handlers = {}, feedback = {}
  const root = {
    addEventListener: (event, action) => { handlers[event] = action },
    querySelector: key => key === 'input' ? {value:'1,0'} : feedback,
    querySelectorAll: () => ['cancel','add','1.5/1'].map(value => ({value}))
  }
  await m.mount(root, {signal:new AbortController().signal})
  const click = (action, value) => handlers.click({
    target: {closest: () => ({dataset:{do:action}, value})}
  })
  assert.match(root.innerHTML, /По центру/)
  click('nudge', '0.5')
  assert.match(root.innerHTML, /0[.,]5 см вправо/)
  click('page', 'tube')
  click('run', 'B')
  assert.match(root.innerHTML, /value="right">Справа/)
  click('observeTube', 'right')
  assert.match(root.innerHTML, /Верно\./)
  click('page', 'water')
  assert.match(root.innerHTML, /value="add">Усиление/)
  assert.match(root.innerHTML, /value="cancel">Гашение/)
  click('water')
  assert.match(feedback.textContent, /Верно\./)
})
