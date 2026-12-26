import test from 'node:test'
import assert from 'node:assert/strict'
import {exercise, numberOf, groups} from './cases.mjs'
import {draw} from './diagrams.mjs'
import {restore, grade, advance, selectReport, writer} from './progress.mjs'
import {mount} from './index.mjs'

const decimal = s => Number(s.replace('−','-').replace(',','.'))
const shapes = p => {
  const result=[]
  draw(p,(tag,attrs,text)=>result.push({tag,...attrs,text}))
  return result
}

test('host imports without DOM, strict signed decimals compare without rounding',()=>{
  assert.equal(typeof mount,'function')
  for(const [s,value] of [[' +001,600 ','1.6'],['−.50','-0.5'],['-,250','-0.25'],['-000.00','0'],['+4','4'],['0'.repeat(48),'0']])
    assert.equal(numberOf(s),value)
  for(const bad of [null,1,'','+','1.','1,2.3','+-1','1 2','0x10','2e3','NaN','Infinity','1 N','0'.repeat(49)])
    assert.equal(numberOf(bad),null)
  assert.notEqual(numberOf('1.6000000000000000000000001'),numberOf('1.6'))
})

test('first pointer and spring example, separate numeric answer from reporting precision',()=>{
  const force=exercise('force',0)
  assert.equal(decimal(force.answer),1.6)
  const {choices,index}=force.extra
  assert.match(choices[index],/1,60 ± 0,05/)
  assert.equal(exercise('spring',0).answer,'0,040')
  for(const response of ['+1.6','1,60','1.6000']) {
    const t=restore({}).tracks.force
    assert.equal(grade(t,force,response),'correct')
    selectReport(t,(index+1)%3)
    assert.notEqual(t.choice,index)
    selectReport(t,index)
    selectReport(t,(index+1)%3)
    assert.equal(t.choice,index)
    assert.equal(t.solved,1)
  }
  for(const response of ['1.65','1,55','1.60000000000000001'])
    assert.equal(grade(restore({}).tracks.force,force,response),'wrong')
})

test('every force case has 30 equal gaps, aligned pointer and one correctly formatted report',()=>{
  for(let n=0;n<78;n++) {
    const {picture:p,answer,extra}=exercise('force',n)
    const s=shapes(p)
    const ticks=s.filter(a=>a.tag==='line' && a.y1===112 && a.x1===a.x2)
    assert.deepEqual(ticks.map(t=>t.x1),Array.from({length:31},(_,i)=>42+9*i))
    const x=Number(s.find(a=>a.tag==='path' && a.d.includes(' 112 l-10')).d.split(' ')[0].slice(1))
    const pos=ticks.findIndex(t=>t.x1===x)
    assert.equal(pos,p.pointer)
    const perTen=Number(p.labels[1])
    assert.deepEqual(p.labels.map(Number),[0,perTen,2*perTen,3*perTen])
    assert.equal(decimal(answer),pos*perTen/10)
    const uncertainty=perTen/(n%2?10:20)
    const precision=Number.isInteger(uncertainty*10)?1:2
    const expected='('+decimal(answer).toFixed(precision)+' ± '+uncertainty.toFixed(precision)+')'
    assert.equal(new Set(extra.choices).size,3)
    assert.equal(extra.choices[extra.index].replaceAll(',','.').split('\u00a0')[0],expected)
  }
})

test('ruler endpoints and thermometer levels correspond to the displayed scales, including zero and extremes',()=>{
  const levels=new Set()
  for(let n=0;n<51;n++) {
    const {picture:p,answer}=exercise('temp',n)
    const s=shapes(p)
    const ticks=s.filter(a=>a.tag==='line' && a.x1===150)
    assert.equal(ticks.length,17)
    const y=s.find(a=>a.tag==='rect' && a.width===14).y
    assert.equal(ticks[p.pointer].y1,y)
    const labels=p.labels.map(decimal)
    assert.equal(decimal(answer),labels[0]+(188-y)/160*(labels[4]-labels[0]))
    levels.add(p.pointer)
  }
  assert.equal(levels.size,17)
  for(let n=0;n<494;n++) {
    const {picture:p,answer}=exercise('ruler',n)
    const s=shapes(p)
    const ticks=s.filter(a=>a.tag==='line' && a.y1===110)
    assert.equal(ticks.length,51)
    const strip=s.find(a=>a.tag==='rect' && a.y===65)
    assert.equal(strip.x,ticks[p.left].x1)
    assert.equal(strip.x+strip.width,ticks[p.right].x1)
    assert.ok(strip.width>0)
    assert.equal(decimal(answer),strip.width/60)
  }
})

test('all SI variants use the stated units, prefix powers, and signed difference where appropriate',()=>{
  const factors={mass:1000,move:1000,area:10000,volume:1000000}
  assert.deepEqual(Object.keys(groups.si).sort(),['area','mass','move','spring','volume'])
  for(const [key,period] of Object.entries({spring:2397,move:9742,mass:4871,area:4871,volume:4871})) {
    for(let n=0;n<period;n++) {
      const {picture:p,answer}=exercise(key,n)
      if(key==='spring') {
        assert.ok(p.end>p.start)
        assert.equal(decimal(answer),(p.end-p.start)/1000)
        assert.equal(decimal(answer),((p.end+2)-(p.start+2))/1000)
      } else {
        assert.equal(decimal(p.given.split('\u00a0')[0]),p.value/10)
        assert.equal(decimal(answer),p.value/(10*factors[key]))
        assert.equal(p.value<0,key==='move' && n%2===0)
      }
    }
  }
})

test('each topic has a labelled drawing, alternative, explicit conditions, feedback and changing data',()=>{
  for(const key of Object.keys({...groups.scale,...groups.si})) {
    const e=exercise(key,0)
    assert.ok(e.condition && e.description && e.hint && e.steps.length>=2)
    assert.ok(e.steps.join(' ').includes(e.unit))
    assert.ok(e.steps.join(' ').includes(e.answer))
    assert.notDeepEqual(e.picture,exercise(key,1).picture)
    const s=shapes(e.picture)
    const labels=s.filter(a=>a.tag==='text').map(a=>a.text)
    assert.ok(labels.length>0 && s.some(a=>a.tag!=='text'))
    for(const value of e.picture.labels ?? [e.picture.given].filter(Boolean)) {
      assert.ok(labels.includes(value))
      assert.ok(e.description.includes(value))
    }
  }
})

test('invalid input is free, hints and misses exclude solo credit, restores never double-count',()=>{
  const state=restore({})
  const t=state.tracks.temp
  state.scale='temp'
  for(const reason of ['invalid','hint','wrong']) {
    const e=exercise('temp',t.turn)
    if(reason==='hint') t.hinted=true
    else assert.equal(grade(t,e,reason==='invalid'?'?':'999'),reason)
    assert.equal(grade(t,e,e.answer),'correct')
    assert.equal(grade(t,e,e.answer),'done')
    assert.equal(t.solo,1)
    assert.deepEqual(restore(JSON.parse(JSON.stringify(state))),state)
    advance(t)
    assert.equal(t.missed||t.done||t.hinted,false)
  }
  assert.equal(t.solved,3)
  assert.equal(state.tracks.force.solved,0)
  assert.ok(Buffer.byteLength(JSON.stringify(state))<131072)
})

test('reject malformed and unknown snapshots, keep last turn reloadable',()=>{
  const state=restore({})
  for(const invalid of [null,[],{version:2},{...state,mode:['scale']},{...state,scale:['force']},{...state,si:'constructor'},{...state,tracks:{}}])
    assert.throws(()=>restore(invalid))
  const t=state.tracks.force
  for(const bad of [{turn:-1},{turn:0.1},{turn:1e9+1},{solo:1},{solved:1},{choice:0},{hinted:'false'}]) {
    assert.throws(()=>restore({...state,tracks:{...state.tracks,force:{...t,...bad}}}))
  }
  t.turn=t.solved=1e9
  const e=exercise('force',t.turn)
  assert.equal(grade(t,e,e.answer),'correct')
  assert.equal(advance(t),false)
  assert.deepEqual(restore(state),state)
})

test('navigation drains only the latest queued snapshot after success, never overlaps or notifies after close',async()=>{
  const gate=Promise.withResolvers(), writes=[], messages=[]
  const w=writer({save:s=>{writes.push(s);return gate.promise}},s=>messages.push(s))
  const s={step:1}
  const first=w.push(s)
  s.step=2
  w.push(s)
  s.step=3
  w.push(s)
  w.close()
  w.push({step:4})
  assert.deepEqual(writes,[{step:1}])
  gate.resolve()
  await first
  assert.deepEqual(writes,[{step:1},{step:3}])
  assert.deepEqual(messages,['saving'])
})

test('retry newest snapshot on transient failure, require reload on conflict',async()=>{
  for(const status of [0,409]) {
    const messages=[], writes=[]
    const w=writer({async save(s){writes.push(s);if(writes.length===1)throw {status}}},code=>messages.push(code))
    await w.push({value:1})
    await w.push({value:2})
    assert.equal(messages.at(-1),status?'conflict':'error')
    assert.equal(writes.length,1)
    await w.retry()
    if(status) assert.equal(writes.length,1)
    else {
      assert.equal(messages.at(-1),'saved')
      assert.equal(writes[1].value,2)
    }
  }
})
