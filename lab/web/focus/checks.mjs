import test from 'node:test'
import assert from 'node:assert/strict'
import {mount} from './index.mjs'
import {filterRows,overview,started} from './model.mjs'
import {openPlayer,takeFocusAssignment} from './handoff.mjs'

const date = (d,h=0) => new Date(2026,11,d,h).getTime()
const now = date(30,12)
const row = (id,status='pending',updatedAt=now,patch={}) => ({
  id,studentId:2,version:1,updatedAt,task:{topic:id%2?'A':'B'},
  state:{status,okParts:[],hintsUsed:0,errors:0,lockUntil:0,...patch}
})
const dashboard = (items,pin) => overview(items,2,pin,now)

test('Empty and completed views have no next task',()=>{
  assert.equal(dashboard([]).next,undefined)
  const v=dashboard([row(1,'correct')],1)
  assert.equal(v.next,undefined)
  assert.equal(v.pinned,undefined)
  assert.equal(v.solved.length,1)
})

test('Recent actual work beats a new issue, then a later pin overrides it',()=>{
  const issued=row(1)
  const hinted=row(2,'pending',date(29),{hintsUsed:1})
  const partial=row(3,'pending',date(28),{okParts:[true,false]})
  const data=[issued,partial,hinted]
  assert.equal(started(issued),false)
  assert.ok(started(partial))
  assert.equal(dashboard(data).next,hinted)
  assert.equal(dashboard(data,3).next,partial)
  assert.equal(dashboard(data,900).next,hinted)
  assert.deepEqual(data,[issued,partial,hinted])
})

test('Prefer unlocked work. A deferred assignment is still unsolved.',()=>{
  const locked=row(1,'pending',now,{errors:3,lockUntil:now+1})
  const other=row(2)
  const skipped=row(3,'skipped')
  assert.equal(dashboard([locked,other]).next,other)
  assert.equal(dashboard([locked,skipped]).next,skipped)
  assert.equal(dashboard([locked]).next,locked)
  assert.equal(dashboard([skipped]).solved.length,0)
  assert.equal(overview([locked,other],2,null,now+1).next,locked)
})

test('Monday through Sunday in local time, including year boundary, exclude future and previous week',()=>{
  const data=[date(27,23),date(28),date(29,23),now,now,now+1,date(32)].map((t,i)=>row(i+1,'correct',t))
  const v=dashboard([...data,row(8,'skipped'),row(9),{...row(10,'correct'),studentId:3}])
  assert.equal(v.rows.length,9)
  assert.equal(v.solved.length,7)
  assert.deepEqual(v.days.map(d=>d.count),[1,1,2,0,0,0,0])
  assert.equal(v.days[6].date.getFullYear(),2027)
  assert.ok(v.days[2].today && v.days[3].future)
  const sunday=overview([row(1,'correct',date(27))],2,null,date(27,23))
  assert.equal(sunday.days[6].count,1)
  assert.equal(sunday.days[0].date.getDate(),21)
})

test('Topic and status filters intersect without changing the total',()=>{
  const v=dashboard([row(1),row(2),row(3,'correct'),row(4,'skipped')])
  assert.deepEqual(filterRows(v.rows,'pending','A').map(a=>a.id),[1])
  assert.equal(filterRows(v.rows,'correct','B').length,0)
  assert.equal(filterRows(v.rows,'','B').length,2)
  assert.equal(v.rows.length,v.pending.length+v.deferred.length+v.solved.length)
})

test('One-shot handoff uses only the fresh player row for that student and version',()=>{
  const calls=[]
  const ctx={go:slug=>calls.push(slug),signal:{aborted:false},user:{role:'student',id:2}}
  const a=row(3)
  const latest=row(3,'correct')
  openPlayer(ctx,a)
  assert.deepEqual(calls,['student'])
  assert.equal(takeFocusAssignment(2,[row(1),latest]),latest)
  assert.equal(takeFocusAssignment(2,[latest]),undefined)
  for(const candidate of [{...a,version:2},{...a,studentId:4},row(1)]){
    openPlayer(ctx,a)
    assert.equal(takeFocusAssignment(2,[candidate]),undefined)
  }
  openPlayer(ctx,a)
  assert.equal(takeFocusAssignment(3,[a]),undefined)
  openPlayer(ctx,{...a,studentId:5})
  ctx.signal.aborted=true
  openPlayer(ctx,a)
  assert.equal(calls.length,5)
})

test('Late navigation drops the handoff',t=>{
  t.mock.timers.enable({apis:['Date'],now})
  const a=row(1)
  openPlayer({go(){},user:{role:'student',id:2},signal:{aborted:false}},a)
  t.mock.timers.tick(15001)
  assert.equal(takeFocusAssignment(2,[a]),undefined)
})

test('Aborted load never renders or writes',async()=>{
  const controller=new AbortController()
  let calls=0
  const p=mount({},{
    api:async path=>{assert.equal(path,'/study');calls++;return {assignments:[row(1)]}},
    load:async()=>({}),user:{role:'student',id:2},signal:controller.signal
  })
  controller.abort()
  assert.equal(await p,undefined)
  assert.equal(calls,1)
})
