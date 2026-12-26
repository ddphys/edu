import test from 'node:test'
import assert from 'node:assert/strict'
import {cards,topics} from './catalog.mjs'
import {bookmarkStore,search} from './atlas.mjs'
import {mount} from './index.mjs'

// SI exponents in kg, m, s, A, K, mol order.
const dimensions = {
  '1':[0,0,0,0,0,0], 'кг':[1,0,0,0,0,0], 'м':[0,1,0,0,0,0], 'с':[0,0,1,0,0,0],
  'А':[0,0,0,1,0,0], 'К':[0,0,0,0,1,0], 'моль':[0,0,0,0,0,1],
  'м/с':[0,1,-1,0,0,0], 'м/с²':[0,1,-2,0,0,0], 'Н':[1,1,-2,0,0,0],
  'Н/м':[1,0,-2,0,0,0], 'кг·м/с':[1,1,-1,0,0,0], 'Дж':[1,2,-2,0,0,0],
  'кг/м³':[1,-3,0,0,0,0], 'м³':[0,3,0,0,0,0], 'кг/моль':[1,0,0,0,0,-1],
  'Па':[1,-1,-2,0,0,0], 'Дж/(моль·К)':[1,2,-2,0,-1,-1], 'Дж/(кг·К)':[0,2,-2,0,-1,0],
  'Дж/кг':[0,2,-2,0,0,0], 'В':[1,2,-3,-1,0,0], 'Ом':[1,2,-3,-2,0,0],
  'Кл':[0,0,1,1,0,0], 'Вт':[1,2,-3,0,0,0], 'Ом·м':[1,3,-3,-2,0,0],
  'м²':[0,2,0,0,0,0], 'Ф':[-1,-2,4,2,0,0], 'Н·м²/Кл²':[1,3,-4,-2,0,0],
  'Гц':[0,0,-1,0,0,0], 'Вт/м²':[1,0,-3,0,0,0], 'Дж·с':[1,2,-1,0,0,0], 'м⁻¹':[0,-1,0,0,0,0]
}

function evaluate(expr, inputs) {
  if (typeof expr === 'number') return [expr,dimensions['1']]
  if (typeof expr === 'string') {
    const [,,unit,value] = inputs.find(v => v[0] === expr)
    return [value,dimensions[unit]]
  }
  const [op,...args] = expr
  const values = args.map(arg => evaluate(arg,inputs))
  if (op === 'abs') return [Math.abs(values[0][0]),values[0][1]]
  return values.reduce(([a,ad],[b,bd]) => {
    if (op === '+' || op === '-') {
      assert.deepEqual(ad,bd)
      return [op === '+' ? a+b : a-b,ad]
    }
    if (op === '^') {
      assert.deepEqual(bd,dimensions['1'])
      return [a**b,ad.map(x => x*b || 0)]
    }
    assert.ok(op === '*' || op === '/')
    if (op === '/') assert.notEqual(b,0)
    return [op === '*' ? a*b : a/b,ad.map((x,i) => op === '*' ? x+bd[i] : x-bd[i])]
  })
}

test('Complete, distinct cards in all six topics', () => {
  assert.equal(typeof mount,'function')
  assert.equal(cards.length,40)
  assert.equal(new Set(cards.map(c => c.id)).size,cards.length)
  assert.equal(new Set(cards.map(c => c.title)).size,cards.length)
  assert.deepEqual(Object.keys(topics).map(t => search('',t).length),[11,8,7,4,5,5])
})

for (const c of cards) test(c.id+' · SI dimensions and worked example', () => {
  assert.ok(c.title && c.tip && c.example && c.condition && c.inputs.length)
  assert.match(c.id,/^[MTEROQ]\d{2}$/)
  const vars = [c.output,...c.inputs]
  assert.equal(new Set(vars.map(v => v[0])).size,vars.length)
  for (const [symbol,meaning,unit,value] of vars) {
    assert.ok(symbol && meaning && dimensions[unit] && Number.isFinite(value))
  }
  for (const [name] of c.inputs) assert.ok(c.rhs.flat(Infinity).includes(name))
  const [result,dim] = evaluate(c.rhs,c.inputs)
  assert.deepEqual(dim,dimensions[c.output[2]])
  const expected = c.output[3]
  assert.ok(Number.isFinite(result) && Math.abs(result-expected) <= Math.abs(expected)*1e-12)
})

const ids = (...args) => search(...args).map(c => c.id)
test('Case, subscripts, topic, code, equation and bookmark intersections', () => {
  assert.deepEqual(ids('R'),['M18','T02','T04','E01','E04','E05'])
  assert.deepEqual(ids('r'),['M04','E07'])
  assert.deepEqual(ids('R','E',true,new Set(['E04','M18'])),['E04'])
  assert.deepEqual(ids('R_x'),['M18'])
  for (const [code,id] of [['1.1.5','M01'],['1.2.3','M18'],['1.2.4','M18'],['2.1.10','T04']]) {
    assert.deepEqual(ids(code),[id])
  }
  assert.deepEqual(ids('2.1.1'),[])
  assert.deepEqual(ids(' I = U / R '),['E01'])
  assert.deepEqual(ids('E = mv² / 2'),['M08'])
  assert.deepEqual(ids('pV=nRT'),['T02'])
  assert.deepEqual(ids('I=U/r'),[])
  assert.deepEqual(ids('f=Fd/(d-F)'),['O03'])
  assert.deepEqual(ids('f=Fd/d-F'),[])
  assert.deepEqual(ids('m18'),['M18'])
  assert.deepEqual(ids('   '),ids())
  assert.deepEqual(ids('<img>'),[])
  for (const c of cards) assert.ok(ids(c.title).includes(c.id),c.id)
})

test('Signed force, lens and atomic energy boundaries', () => {
  const solve = (id,...values) => {
    const c = cards.find(c => c.id === id)
    return evaluate(c.rhs,c.inputs.map(([s,n,u],i) => [s,n,u,values[i]]))[0]
  }
  assert.equal(solve('M18',2,3),6)
  assert.equal(solve('M18',2,1),6-4)
  assert.equal(solve('M05',200,-0.03),6)
  assert.equal(solve('O03',0.125,0.0625),-0.125)
  assert.throws(() => solve('O03',1,1))
  assert.equal(solve('Q03',6.63e-34,5e14,6.63e-34*5e14),0)
  assert.equal(solve('Q05',8000,0,60),8000)
})

function harness(overrides = {}) {
  const controller = new AbortController()
  const history = [], writes = []
  const ctx = {signal:controller.signal,load:async () => ({}),save:async d => writes.push(d),...overrides}
  const store = bookmarkStore(ctx,(state,set) => history.push([state,[...set]]))
  return {...store,controller,history,writes}
}

test('No writes before load, no overlapping saves or reload, preserve other fields', async () => {
  const h = harness({load:async () => ({bookmarks:['M18','M18'],other:1})})
  await h.toggle('M01')
  const first = h.load()
  await h.toggle('M01')
  await first
  await h.toggle('unknown')
  const saving = h.toggle('T04')
  await Promise.all([h.toggle('M01'),h.load(),saving])
  await h.toggle('M18')
  assert.deepEqual(h.writes,[{bookmarks:['M18','T04'],other:1},{bookmarks:['T04'],other:1}])
  const restored = harness({load:async () => h.writes.at(-1)})
  await restored.load()
  assert.deepEqual(restored.history.at(-1),['ready',['T04']])
})

for (const [status,state] of [[409,'conflict'],[0,'unsaved']]) test('Failed save '+status+' requires reload',async () => {
  let attempts = 0, data = {bookmarks:['E04']}
  const h = harness({load:async () => data,save:async () => { attempts++; throw {status} }})
  await h.load()
  await h.toggle('R01')
  await h.toggle('T02')
  assert.equal(attempts,1)
  assert.deepEqual(h.history.at(-1),[state,['E04']])
  data = {bookmarks:['M18']}
  await h.load()
  assert.deepEqual(h.history.at(-1),['ready',['M18']])
})
test('Malformed or unavailable storage cannot overwrite saved data', async () => {
  for (const load of [async () => ({bookmarks:'E01'}),async () => {throw new Error()}]) {
    const h = harness({load})
    await h.load()
    await h.toggle('M01')
    assert.deepEqual(h.history.at(-1),['failed',[]])
    assert.equal(h.writes.length,0)
  }
})
test('Ignore late load or save on abort and cleanup',async () => {
  const h = harness()
  const load = h.load()
  h.controller.abort()
  await load
  assert.deepEqual(h.history,[['loading',[]]])
  const other = harness()
  await other.load()
  const saving = other.toggle('M18')
  other.close()
  await saving
  assert.deepEqual(other.history.at(-1),['saving',[]])
})
