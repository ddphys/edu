import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {boundariesTask as task, boundariesCheck as check, boundariesSession, mount} from './index.mjs'

const examples = [
  ['carts','both','A',12,3], ['carts','front','B',8,2], ['carts','rear','AC',4,1],
  ['lift','both','ABC',10,5], ['lift','box','CD',2,1], ['lift','platform','ABE',8,4]
]
const book = {claim:'same', normal:'bookFloor', weight:'bookEarth', number:'26,00'}

for (const [scene,system,expected,number,mass] of examples) {
  test(scene + ' / ' + system + ' checks every subset of forces', () => {
    const t = task(scene,system)
    assert.equal(t.mass,mass)
    assert.equal(t.answer,number)
    assert.equal(number / mass,scene === 'carts' ? 4 : 2)
    assert.equal(t.forces.filter(f => f.role === 'internal').length,system === 'both' ? 2 : 0)
    assert.equal(t.forces.filter(f => t.pair.includes(f.id)).reduce((n,f) => n + f.value,0),0)
    for (let mask=0; mask < 2 ** t.forces.length; mask++) {
      const ids = t.forces.filter((_,i) => mask & (1 << i)).map(f => f.id)
      assert.equal(check(t,{ids,number}).status, !mask ? 'incomplete' : ids.join('') === expected ? 'correct' : 'retry')
    }
    assert.equal(check(t,{ids:[...expected], number:-number}).status,'retry')
  })
}

test('Contact and gravitational forces stay distinct', () => {
  const box = task('lift','box')
  assert.equal(box.equation,'D − C = 12 Н − 10 Н = 2 Н вверх')
  assert.equal(box.forces.find(f => f.kind === 'Реакция опоры').value,12)
  assert.match(check(box,{ids:['D'],number:2}).hint,/C/)
  assert.match(check(box,{ids:['D','E'],number:2}).hint,/за границей системы/)
  assert.match(check(task('carts','both'), {ids:['A','B'],number:12}).hint,/между двумя телами/)
  assert.throws(() => task('lift','rear'),RangeError)
  assert.throws(() => task('constructor','both'),RangeError)
})

test('No accidental zero, rounding, coercion or ambiguous separators', () => {
  const t = task('carts','both')
  const result = (number,ids=['A']) => check(t,{number,ids}).status
  for (const n of ['',' ',undefined,null,'1e1','12 N','1,2.0','12.','12.0000001','Infinity','1000000','<svg>']) {
    assert.equal(result(n),'incomplete')
  }
  for (const n of ['0','-.5','+,5','-999999.999999','12.000001']) assert.equal(result(n),'retry')
  for (const n of ['+12,0','12.000000',' 12 ']) assert.equal(result(n),'correct')
  for (const ids of [[],['A','A'],['Z']]) assert.equal(result('12',ids),'incomplete')
})

test('Transfer requires the claim, both reciprocal interactions and accelerated support', () => {
  const t = task('book')
  assert.equal(check(t,book).status,'correct')
  assert.equal(check(t,{...book,weight:''}).status,'incomplete')
  for (const [key,,options,answer] of t.questions) {
    for (const [value] of options) if (value !== answer) {
      assert.equal(check(t,{...book,[key]:value}).status,'retry')
    }
  }
  for (const number of [6,14,20,-26]) assert.match(check(t,{...book,number}).hint,/разности реакции опоры и силы тяжести/)
})

test('Commit before reveal, distinguish examples from correct solutions, isolate retries and reset', () => {
  const s = boundariesSession()
  assert.equal(s.reveal(),false)
  s.check({ids:[],number:''})
  assert.equal(s.reveal(),false)
  s.check({ids:['B'],number:12})
  assert.equal(s.reveal(),true)
  s.choose('lift','box')
  s.check({ids:['C','D'],number:2})
  assert.deepEqual(s.finished,[{key:'carts/both',correct:false},{key:'lift/box',correct:true}])
  assert.equal(s.choose('carts').solved,true)
  assert.equal(s.retry().draft.number,'')
  assert.equal(s.finished.length,1)
  s.choose('book')
  assert.equal(s.check(book).status,'correct')
  s.reset()
  assert.equal(s.task.scene,'carts')
  assert.equal(s.finished.length,0)
  assert.equal(s.choose('lift','box').solved,undefined)
})

// A minimal host exercises mount and its event handlers without a browser or DOM package.
async function fixture() {
  const root = new EventTarget()
  const controller = new AbortController()
  let draft = {}
  const nodes = new Map()
  const form = {
    elements:{namedItem:() => ({value:draft.number})},
    querySelectorAll: selector => selector === 'select'
      ? ['claim','normal','weight'].filter(name => draft[name]).map(name => ({name,value:draft[name]}))
      : (draft.ids ?? []).map(value => ({value}))
  }
  root.querySelector = key => {
    if (key === 'form') return form
    if (!nodes.has(key)) nodes.set(key,{focus(){}})
    return nodes.get(key)
  }
  const dispatch = type => root.dispatchEvent(new Event(type,{cancelable:true}))
  const click = dataset => {
    root.closest = () => ({type:'button',dataset,setAttribute(){}})
    dispatch('click')
  }
  const submit = value => {
    draft = value
    dispatch('input')
    dispatch('submit')
  }
  await mount(root,{signal:controller.signal})
  return {root,click,submit,node:root.querySelector,controller}
}

test('Mount, retry, trace, switch, restore, complete seven tasks, reset and abort', async () => {
  const {root,click,submit,node,controller} = await fixture()
  assert.match(node('.bd-art').innerHTML,/svg/)
  assert.doesNotMatch(root.innerHTML,/4 m\/s²/)
  submit({ids:['A'],number:'<script>'})
  assert.match(node('.bd-status').textContent,/Введи/)
  click({system:'rear'})
  click({system:'both'})
  assert.doesNotMatch(root.innerHTML,/<script>/)
  assert.equal(node('[name="number"]').value,'<script>')
  submit({ids:['A','C'],number:12})
  assert.equal(node('.bd-actions').hidden,false)
  click({do:'show'})
  assert.match(root.innerHTML,/Разбор решения/)
  click({do:'retry'})
  for (const [scene,system,ids,number] of examples) {
    assert.match(root.innerHTML,/Проверить прогноз/)
    submit({ids:[...ids],number})
    assert.match(root.innerHTML,/Стрелки и равнодействующая определены верно/)
    const explanation = root.innerHTML
    click({do:'trace'})
    assert.equal(node('.bd-pair').hidden,false)
    assert.match(node('.bd-art').innerHTML,/#ffadca/)
    assert.equal(root.innerHTML,explanation)
    click({do:'trace'})
    assert.equal(node('.bd-pair').hidden,true)
    const next = root.innerHTML.match(/data-next="([^"]+)"/)[1]
    click({next})
    if (system === 'both') assert.match(root.innerHTML,/Предыдущие расчёты/)
    assert.doesNotMatch(node('.bd-art').innerHTML,/undefined|NaN/)
  }
  submit(book)
  assert.match(root.innerHTML,/7 из 7 задач решено верно/)
  click({do:'reset'})
  assert.match(root.innerHTML,/Проверить прогноз/)
  const fresh = root.innerHTML
  controller.abort()
  click({scene:'lift'})
  assert.equal(root.innerHTML,fresh)
})

test('Offline files, scoped CSS and unchanged source brief', () => {
  const read = name => readFileSync(new URL(name,import.meta.url),'utf8')
  assert.match(read('NOTES.md'),/06\.3/)
  assert.equal(createHash('sha256').update(read('brief.json')).digest('hex'),
    'f6a71ea898445923d4be1322185ef88c92f015a1f2c5151a20c991469481ea83')
  assert.doesNotMatch(read('index.mjs'),/<\/script|\bimport\b|\bfetch\(|\bwindow\.|\bdocument\.|\blocalStorage\b|<style/i)
  const css = read('style.css')
  assert.doesNotMatch(css,/url\(|@import/)
  for (const [,group] of css.matchAll(/([^{}]+)\{/g)) {
    if (group.trim().startsWith('@container')) continue
    for (const selector of group.split(',')) assert.match(selector.trim(),/^\.boundaries /)
  }
})
