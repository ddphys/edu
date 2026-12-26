import test from 'node:test'
import assert from 'node:assert/strict'
import { solve, initial, allowed, decimal, grade, goals, within, restore, writer, questions } from './model.mjs'
import { mount } from './index.mjs'

const circuit = (scheme,u,r1,r2) => ({scheme,u,r1,r2})
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-10)
test('default circuit and the parallel alternative use identical inputs', () => {
  const c = initial().predict
  assert.deepEqual(solve(c),{r:60,i:0.1,i1:0.1,i2:0.1,u1:2,u2:4})
  const p = solve({...c,scheme:'parallel'})
  near(p.r,40/3)
  near(p.i,0.45)
  near(p.i1,0.3)
  near(p.i2,0.15)
  assert.equal(p.u1,p.u2)
})

test('current, voltage and power balance including extreme ratios', () => {
  for (const scheme of ['series','parallel']) for (const u of [1,1.1,6.7,12])
    for (const r1 of [1,3,200]) for (const r2 of [1,27,200]) {
      const {r,i,i1,i2,u1,u2} = solve(circuit(scheme,u,r1,r2))
      near(i*r,u)
      near(i1*r1,u1)
      near(i2*r2,u2)
      near(u*i,u1*i1+u2*i2)
      if (scheme === 'series') {
        near(i1,i2); near(i,i1); near(u1+u2,u)
        assert.ok(r>Math.max(r1,r2))
      } else {
        near(u1,u); near(u2,u); near(i1+i2,i)
        assert.ok(r<Math.min(r1,r2))
      }
    }
})

test('strict decimal grammar and physical domain', () => {
  for (const s of [' 0,1 ','.1',',10','0.1']) assert.equal(decimal(s),0.1)
  for (const s of ['',' ','1e2','1,1.1','-1','1 В','Infinity',null,'0x22','1.']) assert.equal(decimal(s),null)
  for (let n=10;n<=120;n++) assert.ok(allowed('u',n/10))
  for (const v of [0,-5,1.25,201,NaN,Infinity,'10',undefined]) {
    assert.throws(() => solve(circuit('series',6,v,3)),RangeError)
    assert.throws(() => solve(circuit('parallel',v,1,1)),RangeError)
  }
  assert.throws(() => solve(circuit('other',6,1,1)))
})

test('scoring uses unrounded SI values, selected units and inclusive 1% boundaries', () => {
  const p = initial().predict
  const mark = (answer,scale=1,meter='i') => grade({...p,answer,scale,meter})
  for (const value of ['99','101','100']) assert.equal(mark(value).ok,true)
  assert.equal(mark('101,0001').ok,false)
  assert.equal(mark('0.1').ok,false)
  assert.equal(mark('0,1',0).ok,true)
  assert.equal(mark('2000',1,'u1').ok,true)
  assert.equal(mark('4',0,'u2').ok,true)
  assert.equal(mark('0'),null)
  assert.equal(mark(''),null)
  assert.equal(mark('1',3),null)
  assert.equal(mark('1',1,'bogus'),null)
  for (const meter of ['i','i1','i2','u1','u2']) for (const scale of [0,1]) {
    const c = circuit('series',1,1,200)
    const answer = (solve(c)[meter]*(scale?1000:1)).toPrecision(5)
    assert.ok(grade({...c,meter,scale,answer}).ok)
  }
})

test('both design goals are reachable, total current alone cannot win', () => {
  const matches = (n,c) => Object.entries(goals[n].targets).every(([k,v])=>within(solve(c)[k],v))
  assert.ok(matches(0,circuit('series',6,20,40)))
  assert.ok(matches(1,circuit('parallel',6,60,30)))
  assert.ok(matches(1,circuit('parallel',3,30,15)))
  assert.ok(!matches(0,circuit('series',6,30,30)))
  assert.ok(!matches(1,circuit('series',6,10,10)))
})

test('independent counterexample and all three transfer explanations', () => {
  const one = solve(circuit('series',6,3,3))
  const two = solve(circuit('parallel',6,12,12))
  assert.equal(one.i,two.i)
  assert.equal(one.i1,1)
  assert.equal(two.i1,0.5)
  const changed = solve(circuit('parallel',6,12,24))
  assert.equal(changed.i1,two.i1)
  assert.equal(changed.i,0.75)
  const before = solve(circuit('series',6,12,12))
  const after = solve(circuit('series',6,12,24))
  assert.ok(after.i1<before.i1 && after.u1<before.u1)
  assert.deepEqual(questions.map(q => q.correct),[2,0,1])
})

test('restore only well-formed personal snapshots and preserve separate variants', () => {
  const s = initial()
  assert.deepEqual(restore({}),s)
  Object.assign(s.predict,{answer:'100',checked:true})
  s.mode='design'; s.goal=1; s.designs[1].u=8.5; s.choices[1]=0
  const copy = restore(s)
  assert.deepEqual(copy,s)
  copy.designs[0].r1=9
  assert.equal(s.designs[0].r1,30)
  for (const corrupt of [null,{version:2},{...s,choices:[2]},{...s,goal:3},
    {...s,predict:{...s.predict,answer:'<svg>'}},{...s,predict:{...s.predict,answer:''}},
    {...s,designs:[{...s.designs[0],u:3},s.designs[1]]}]) assert.throws(()=>restore(corrupt))
})

test('serialize saves, coalesce queued changes and copy state', async () => {
  const log=[], status=[]
  let resume
  const block = new Promise(resolve => { resume=resolve })
  const w = writer(async s => {log.push(s);await block},v=>status.push(v))
  const s={n:1}
  const first = w.push(s)
  s.n=2; await w.push(s)
  s.n=3; await w.push(s)
  s.n=4
  assert.deepEqual(log,[{n:1}])
  resume()
  await first
  assert.deepEqual(log,[{n:1},{n:3}])
  assert.deepEqual(status,['saving','saved'])
})

test('409, failed saves and disposal halt pending work', async () => {
  for (const code of [409,503]) {
    const log=[], status=[]
    const w=writer(async s=>{log.push(s);throw {status:code}},v=>status.push(v))
    await Promise.all([w.push(1),w.push(2)])
    await w.push(3)
    assert.deepEqual(log,[1])
    assert.deepEqual(status,['saving',code===409?'conflict':'error'])
  }
  const log=[]
  const w=writer(async s=>log.push(s),v=>log.push(v))
  const a=w.push(1)
  w.push(2)
  w.stop()
  await a
  assert.deepEqual(log,['saving',1])
  assert.equal(typeof mount,'function')
})
