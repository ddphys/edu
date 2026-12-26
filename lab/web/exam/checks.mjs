import test from 'node:test'
import assert from 'node:assert/strict'
import {sets, initial, start, pause, resume, expire, restore, outcome, report, writer} from './model.mjs'
import {mount} from './index.mjs'

test('All 30 independent keys, including choice text and required units', () => {
  const keys = [
    [(1-7)/4,'м/с²'], [150*4200*8/1e6,'кДж'], 'Уменьшилась в 2 раза', [24*15/120,'м/с'],
    'Излучён фотон с энергией 2,8 эВ', '+1 м/с', '160 кПа', [9000/12,'мА'], '400 нм',
    [18/Math.log2(320/40),'ч'], [320*25/20000,'Дж'], [500-350,'Дж'], [12/60,'В'],
    [20*60/(60-20),'см'], [66*5/100,'10⁻¹⁹ Дж'],
    [1500/120,'м/с'], '24 Н', [250*10000/1e6,'Н'],
    [80*330/1000,'кДж'], '37,5 %', [120*(3.5-2),'Дж'],
    [6*25/2,'мкДж'], '2 Ом', [18/(12*0.5),'А'],
    [1500*36/200,'м'], 'Уменьшился в 2 раза', [180-2*35,'°'],
    [(35-21)/10,'эВ'], '14 и 7', [924/120,'МэВ/нуклон']
  ]
  assert.deepEqual(sets.map(s => s.length),[15,3,3,3,3,3])
  const all = sets.flat()
  assert.equal(new Set(all.map(q => q.prompt)).size,30)
  assert.equal(new Set(all.map(q => q.solution)).size,30)
  all.forEach((q,i) => {
    assert.ok(q.solution.length > 50)
    if (q.options) assert.equal(new Set(q.options).size,4)
    assert.deepEqual(q.options ? q.options[q.key] : [q.key,q.unit],keys[i])
  })
  for (let t=0;t<5;t++) {
    assert.equal(sets[0].filter(q => q.topic === t).length,3)
    assert.ok(sets[t+1].every(q => q.topic === t))
  }
})

test('Signed decimals and zero-index choice are distinct from invalid and empty drafts', () => {
  const q = sets[0][0]
  for (const raw of ['−1,5',' -001.500 ','-1.5']) assert.equal(outcome(q,raw),'correct')
  for (const raw of ['-1.','−','-1,5 м/с²','6/4','1e3','Infinity','--1','1,2.3']) assert.equal(outcome(q,raw),'invalid')
  for (const raw of ['1.5','-1.50000000000000001','0']) assert.equal(outcome(q,raw),'wrong')
  assert.equal(outcome(q,'  '),'blank')
  assert.equal(outcome(sets[0][4],'0'),'correct')
  assert.equal(outcome(sets[0][10],'+,400'),'correct')
  const r = start(0,false,0)
  r.answers.splice(0,5,'-1,5','1.','0','','0')
  r.flags[1] = true
  assert.deepEqual(report(r).counts,{correct:2,wrong:1,blank:11,invalid:1,flagged:1})
  assert.equal(expire(r,Number.MAX_SAFE_INTEGER),false)
})

test('Closed mock restores the same flag, draft and position with seven minutes left and locks at zero', () => {
  const state = initial(), minute = 60000
  state.current = 0
  const mock = state.runs[0] = start(0,true,0)
  mock.position = 14
  mock.answers[14] = '3,'
  mock.flags[14] = true
  assert.equal(pause(mock,20*minute),false)
  const copy = () => restore(JSON.parse(JSON.stringify(state))).runs[0]
  const r = copy()
  assert.deepEqual(r,mock)
  assert.equal(r.deadline - 23*minute,7*minute)
  assert.equal(expire(r,r.deadline-1),false)
  assert.equal(expire(r,r.deadline),true)
  assert.equal(expire(r,r.deadline+1),false)
  const late = copy()
  assert.equal(expire(late,31*minute),true)
  assert.equal(late.answers[14],'3,')
  assert.equal(late.status,'expired')
})

test('Sprint pause survives reload without consuming time or changing the mixed mock', () => {
  const state = initial()
  state.runs[0] = start(0,true,0)
  for (const timed of [true,false]) {
    const s = state.runs[2] = start(2,timed,0)
    assert.equal(pause(s,1e5),true)
    const restored = restore(structuredClone(state))
    const r = restored.runs[2]
    assert.equal(expire(r,1e7),false)
    resume(r,1e7)
    assert.equal(r.deadline,timed ? 10260000 : null)
    assert.deepEqual(restored.runs[0],state.runs[0])
  }
  assert.equal(pause(start(1,true,0),360000),false)
})

test('Reject unsafe or unknown saved data instead of starting over', () => {
  assert.deepEqual(restore({}),initial())
  for (const bad of [null, [], {schema:2}, {...initial(),current:0}]) assert.throws(() => restore(bad))
  const state = initial()
  state.runs = sets.map((_,i) => start(i,true,0))
  assert.ok(Buffer.byteLength(JSON.stringify(restore(state))) < 128*1024)
  state.runs[1].answers[1] = '4'
  assert.throws(() => restore(state))
})

test('Only one write in flight, pending edits coalesce, conflict stops the queue', async () => {
  const seen = [], statuses = []
  let release
  const save = writer(async x => {
    seen.push(x.n)
    if (x.n === 1) await new Promise(resolve => { release = resolve })
    else throw Object.assign(new Error(),{status:409})
  },s => statuses.push(s))
  const first = save({n:1})
  const obj = {n:2}
  save(obj)
  obj.n = 3
  save(obj)
  obj.n = 4
  assert.deepEqual(seen,[1])
  release()
  await first
  await save({n:5})
  assert.deepEqual(seen,[1,3])
  assert.deepEqual(statuses,['saving','conflict'])
})

test('Retry explicitly saves the latest state after an ordinary failure', async () => {
  const seen = [], statuses = []
  const save = writer(async n => {seen.push(n); if (n === 1) throw new Error()},s => statuses.push(s))
  await save(1)
  await save(2)
  await save(3,true)
  assert.deepEqual(seen,[1,3])
  assert.deepEqual(statuses,['saving','failed','saving','saved'])
})

// Minimal DOM for exercising real mount handlers without a service or browser dependency.
class Element {
  classList = {toggle() {}}
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.className = '' }
  setAttribute(name,value) { this[name] = value }
  append(...nodes) {
    for (const node of nodes) {
      if (typeof node === 'object') node.parent = this
      this.children.push(node)
    }
  }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes) }
  replaceWith(node) {
    this.parent.children[this.parent.children.indexOf(this)] = node
    node.parent = this.parent
  }
  focus() {}
  get nodes() { return [this,...this.children.flatMap(n => n.nodes || [])] }
  get text() { return this.textContent ?? this.children.map(n => n.text ?? n).join(' ') }
  querySelector(selector) {
    if (selector === '.formats input:checked') return this.nodes.find(n => n.name === 'exam-mode' && n.checked)
    return this.nodes.find(n => selector === '.flag' ? n.className === 'flag' : selector.split(', ').includes(n.tag))
  }
  click(text) {
    const b = this.nodes.find(n => n.tag === 'button' && n.text === text)
    assert.ok(b && !b.disabled,text)
    b.onclick()
  }
}

test('Launch, edit, flag, refresh, submit and reopen results with no key before finish', async t => {
  globalThis.document = {createElement:tag => new Element(tag)}
  const root = new Element('root')
  const abort = new AbortController()
  t.after(() => { abort.abort(); delete globalThis.document })
  let saved = {}
  const ctx = {signal:abort.signal,load:async () => structuredClone(saved),save:async data => { saved = data }}
  const cleanup = await mount(root,ctx)
  root.click('Начать тренировку')
  const input = root.querySelector('input')
  input.value = '−1,5'
  input.oninput()
  root.click('⚑ Отметить')
  root.click('Далее →')
  await new Promise(resolve => setImmediate(resolve))
  cleanup()
  await mount(root,ctx)
  assert.match(root.text,/Задание 2 из 15/)
  root.click('К отметке · 1')
  assert.equal(root.querySelector('input').value,'−1,5')
  root.click('Завершить')
  assert.ok(!root.text.includes(sets[0][0].solution))
  root.click('Завершить и проверить')
  assert.match(root.text,/Верно 1 из 15/)
  assert.ok(root.text.includes(sets[0][0].solution))
  assert.ok(!root.text.includes(sets[0][1].solution))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(saved.runs[0].status,'finished')
  root.click('К форматам')
  root.click('Открыть разбор')
  assert.match(root.text,/Верно 1 из 15/)
  abort.abort()
  assert.equal(root.children.length,0)
})

const settle = () => new Promise(resolve => setImmediate(resolve))

test('Timed sprint pauses, resumes, accepts a choice, and preserves a separate unfinished mock', async t => {
  globalThis.document = {createElement:tag => new Element(tag)}
  const root = new Element('root')
  const abort = new AbortController()
  t.after(() => { abort.abort(); delete globalThis.document })
  let saved = initial()
  saved.runs[0] = start(0,false,0)
  saved.runs[0].answers[2] = '0'
  const original = structuredClone(saved.runs[0])
  await mount(root,{signal:abort.signal,load:async () => structuredClone(saved),save:async data => { saved = data }})
  const choose = (name,i) => root.nodes.filter(n => n.name === 'exam-' + name)[i].onchange()
  choose('mode',1)
  choose('time',1)
  root.click('Начать тренировку')
  root.click('Далее →')
  choose('answer',1)
  root.click('Пауза')
  await settle()
  assert.equal(saved.runs[1].status,'paused')
  assert.ok(saved.runs[1].paused > 0)
  assert.deepEqual(saved.runs[0],original)
  root.click('Продолжить')
  root.click('Завершить')
  root.click('Завершить и проверить')
  assert.match(root.text,/Верно 1 из 3/)
  assert.ok(root.text.includes(sets[1][1].solution))
  await settle()
  assert.deepEqual(saved.runs[0],original)
})

test('Conflict notice blocks overwrites and reload allows a new save', async t => {
  globalThis.document = {createElement:tag => new Element(tag)}
  globalThis.window = {confirm:() => true}
  const root = new Element('root')
  const abort = new AbortController()
  t.after(() => { abort.abort(); delete globalThis.document; delete globalThis.window })
  let attempts = 0
  const loaded = initial()
  loaded.runs[0] = start(0,false,0)
  loaded.current = 0
  await mount(root,{
    signal:abort.signal,load:async () => structuredClone(loaded),
    save:async () => { if (++attempts === 1) throw Object.assign(new Error(),{status:409}) }
  })
  root.click('Далее →')
  await settle()
  assert.match(root.text,/не сохранена/)
  root.click('Далее →')
  assert.equal(attempts,1)
  root.click('Загрузить сохранённую версию')
  await settle()
  assert.match(root.text,/Задание 1 из 15/)
  root.click('Далее →')
  await settle()
  assert.equal(attempts,2)
  assert.match(root.text,/Сохранено/)
})
