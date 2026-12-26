import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openStore} from './store.mjs'
import {samples} from './seed.mjs'
import {start} from '../server.mjs'

function setup(t,path=':memory:'){
  let clock=1800000000000
  const s=openStore(path,{now:()=>clock})
  t.after(()=>s.close())
  const host=s.enter(s.start().code)
  const client=(sid,uid)=>(key,b)=>s.handle(sid,b?'POST':'GET',key,b?{...b,_viewer:uid}:{})
  const teacher=client(host,1)
  const invite=(studentId=2)=>teacher('/invite',{studentId}).url.split('=')[1]
  const sid=s.enter(invite())
  const student=client(sid,2)
  const act=(id,input,kind='submit',requestId=randomUUID())=>student('/act',{id,input,kind,requestId})
  return {s,host,teacher,invite,sid,client,student,act,advance:ms=>clock+=ms}
}
const fails=(fn,status)=>assert.throws(fn,e=>e.status===status)

test('tickets expire, rotate and are consumed once. student cannot impersonate a teacher',t=>{
  const {s,invite,teacher,student,advance}=setup(t)
  const old=invite(),code=invite()
  fails(()=>s.enter(old),401)
  s.enter(code)
  fails(()=>s.enter(code),401)
  fails(()=>student('/roster'),403)
  fails(()=>student('/bank'),403)
  fails(()=>student('/preview',{id:1}),403)
  const stale=invite()
  advance(600001)
  fails(()=>s.enter(stale),401)
  teacher('/revoke',{studentId:2})
  fails(()=>student('/study'),401)
  advance(28800001)
  fails(()=>teacher('/roster'),401)
})

test('no keys or hidden hints, no cross-student access. private replies remain in teacher roster',t=>{
  const {student,teacher,act}=setup(t)
  const initial=student('/study').assignments
  assert.equal(initial.length,5)
  for(const row of initial){
    for(const key of ['answer','correct','hints','solution','tolerance','rubric'])assert.ok(!(key in row.task))
    assert.equal(row.solution,null)
    assert.deepEqual(row.hints,[])
  }
  assert.deepEqual(initial[2].task.parts.map(Object.keys),[['label'],['label']])
  fails(()=>act(2+initial.length,['2']),404)
  const other=teacher('/roster').assignments.find(a=>a.studentId===3)
  fails(()=>act(other.id,['2']),404)
  const first=act(1,undefined,'hint')
  assert.equal(first.assignment.hints.length,1)
  const wrong=act(1,['0'])
  assert.equal(wrong.kind,'wrong')
  assert.equal(wrong.assignment.solution,null)
  const correct=act(1,['2,0'])
  assert.equal(correct.kind,'correct')
  assert.ok(correct.assignment.solution)
  assert.ok(!('answers' in correct.assignment.state))
  assert.deepEqual(teacher('/roster').attempts[0].input,['2,0'])
  assert.equal(act(1,['9']).kind,'noop')
})

test('an assignment keeps its old key while teacher publishes a revision',t=>{
  const {teacher,student,act}=setup(t)
  const item=teacher('/draft',{id:1,version:1,task:{...samples[0],answer:8}})
  assert.equal(item.version,2)
  assert.equal(item.published,1)
  fails(()=>teacher('/draft',{id:1,version:1,task:samples[0]}),409)
  const post={studentId:2,taskId:1,version:2}
  fails(()=>teacher('/assign',post),409)
  teacher('/publish',{id:1,version:2})
  const {id}=teacher('/assign',post)
  assert.equal(teacher('/assign',post).id,id)
  assert.equal(act(1,['2']).kind,'correct')
  assert.equal(act(id,['2']).kind,'wrong')
  assert.equal(act(id,['8']).kind,'correct')
  assert.equal(student('/study').assignments.length,6)
})

test('atomic import and retry without duplicates',t=>{
  const {teacher}=setup(t)
  const requestId=randomUUID()
  fails(()=>teacher('/import',{tasks:[samples[0],{...samples[1],correct:[6]}],requestId}),400)
  assert.equal(teacher('/bank').items.length,5)
  fails(()=>teacher('/import',{tasks:[samples[0],samples[0]],requestId}),409)
  const batch={tasks:samples,requestId}
  const result=teacher('/import',batch)
  assert.deepEqual(teacher('/import',batch),result)
  assert.equal(teacher('/bank').items.length,10)
  assert.ok(result.items.every(i=>i.published===null))
  fails(()=>teacher('/import',{tasks:[samples[0]],requestId}),409)
})

test('decimal comma, tolerance, partial fields, choices, cooldown, skip',t=>{
  const {act,advance,student}=setup(t)
  const [,single,heat,multiple,quantum]=student('/study').assignments.map(a=>a.id)
  assert.equal(act(1,['3 m']).kind,'invalid')
  for(let i=0;i<3;i++)assert.equal(act(1,['3']).kind,'wrong')
  assert.equal(act(1,['2']).kind,'locked')
  advance(20000)
  assert.equal(act(1,['2']).kind,'correct')
  assert.equal(act(heat,['25,21','1']).assignment.state.okParts[0],true)
  assert.equal(act(heat,['','420']).kind,'correct')
  assert.equal(act(single,[0]).kind,'wrong')
  assert.equal(act(single,[0]).kind,'invalid')
  assert.equal(act(single,[2]).kind,'correct')
  assert.equal(act(multiple,[2,0]).kind,'correct')
  assert.equal(act(quantum,undefined,'skip').assignment.state.xp,0)
})

test('private module state uses optimistic versions and detects a switched account',t=>{
  const {teacher,student,client,host}=setup(t)
  const key='/notes/cards'
  assert.equal(student(key).version,0)
  student(key,{data:{count:1},version:0})
  fails(()=>student(key,{data:{count:2},version:0}),409)
  assert.deepEqual(student(key),{data:{count:1},version:1})
  student('/settings',{hideXp:true})
  assert.equal(teacher('/roster').students[0].hideXp,true)
  teacher('/preview',{id:2})
  fails(()=>teacher('/settings',{hideXp:false}),409)
  assert.equal(client(host,2)('/preview',{id:1}).role,'teacher')
})

test('lost response replay and progress survive a process restart',t=>{
  const dir=mkdtempSync(join(tmpdir(),'ddfizz-test-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'test.sqlite')
  const req={id:1,kind:'submit',input:['4'],requestId:randomUUID(),_viewer:2}
  const first=openStore(path)
  const teacher=first.enter(first.start().code)
  const sid=first.enter(first.handle(teacher,'POST','/invite',{studentId:2,_viewer:1}).url.split('=')[1])
  const prior=first.handle(sid,'POST','/act',req)
  first.close()
  const db=openStore(path)
  try{
    const replay=db.handle(sid,'POST','/act',req)
    assert.equal(JSON.stringify(prior),JSON.stringify(replay))
    fails(()=>db.handle(sid,'POST','/act',{...req,input:['2']}),409)
    assert.equal(db.handle(teacher,'GET','/roster').attempts.length,1)
    assert.equal(db.handle(sid,'GET','/study').assignments[0].state.errors,1)
  }finally{db.close()}
})

test('HTTP requests require a same-origin session. Database and server files stay private',async t=>{
  const app=await start({path:':memory:'})
  t.after(()=>app.close())
  const get=(p,headers={})=>fetch(app.origin+p,{headers})
  const headers={'Content-Type':'application/json','X-DDFizz':'1',Origin:app.origin}
  const enter=h=>fetch(app.origin+'/api/enter',{headers:h,method:'POST',body:JSON.stringify({code:app.url.split('=')[1]})})
  assert.equal((await get('/api/me',headers)).status,401)
  assert.equal((await enter({...headers,Origin:'http://example.com'})).status,403)
  const login=await enter(headers)
  assert.equal(login.status,200)
  const cookie=login.headers.get('set-cookie')
  assert.match(cookie,/HttpOnly; SameSite=Strict/)
  assert.equal((await get('/api/bank',{...headers,cookie:cookie.split(';')[0]})).status,200)
  assert.equal((await enter(headers)).status,401)
  for(const path of ['/server.mjs','/server/seed.mjs','/data/pilot.sqlite','/public/content/answers.json'])
    assert.equal((await get(path)).status,404)
})
