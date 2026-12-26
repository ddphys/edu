import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {openStore} from '../server/store.mjs'
import {withinTolerance} from '../server/exact.mjs'

const code=url=>new URLSearchParams(url.split('#')[1]).get('login')
const denied=(promise,n)=>assert.rejects(promise,e=>e.status===n)
const account=()=>({login:'demo.'+randomUUID(),password:randomUUID()})
function temporary(t){
  const dir=mkdtempSync(join(tmpdir(),'ddfizz-identity-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return join(dir,'store.sqlite')
}

test('published decimals, inclusive bounds and sign variants',()=>{
  assert.equal(withinTolerance('0',3.2e-10),false)
  assert.equal(withinTolerance('0.00000000032',3.2e-10),true)
  assert.equal(withinTolerance('0.0000000005',0),false)
  assert.equal(withinTolerance('25,21',25.2,0.01),true)
  assert.equal(withinTolerance('25.2100000001',25.2,0.01),false)
  assert.equal(withinTolerance('25,19',25.2,0.01),true)
  assert.equal(withinTolerance('−0,5',-0.5),true)
  assert.equal(withinTolerance('-.5',-0.5),true)
  assert.equal(withinTolerance('+0',0),true)
  assert.equal(withinTolerance('1e3',1000),false)
})
test('putting aside a task reveals nothing. Resuming preserves progress and hints',t=>{
  const db=openStore(':memory:')
  t.after(()=>db.close())
  const teacher=db.enter(db.start().code)
  const student=db.enter(code(db.handle(teacher,'POST','/invite',{studentId:2,_viewer:1}).url))
  const act=(kind,input)=>db.handle(student,'POST','/act',{kind,id:1,input,_viewer:2,requestId:randomUUID()})
  act('hint');act('submit',['4'])
  assert.equal(act('skip').assignment.solution,null)
  const resumed=act('resume').assignment
  assert.equal(resumed.state.hintsUsed,1)
  assert.equal(resumed.state.errors,1)
  assert.equal(resumed.state.status,'pending')
  assert.equal(act('submit',['2']).kind,'correct')
  assert.throws(()=>act('resume'),e=>e.status===409)
})
test('login normalizes, rejects bad credentials and survives restart. Backup invalidates sessions only',async t=>{
  const file=temporary(t),first=account(),next=account()
  const db=openStore(file)
  let original
  try{
    const teacher=db.enter(db.start().code)
    assert.equal(db.accounts.info(teacher,1).needsSetup,true)
    await denied(db.accounts.enroll(teacher,{_viewer:1,...first,password:'abc'}),400)
    const updated=await db.accounts.enroll(teacher,{_viewer:1,...first})
    assert.throws(()=>db.session(teacher),e=>e.status===401)
    assert.equal(db.accounts.info(updated,1).login,first.login)
    assert.equal(db.start(),null)
    await denied(db.accounts.login({...first,password:randomUUID()}),401)
    await denied(db.accounts.login(account()),401)
    const login=await db.accounts.login({...first,login:first.login.toUpperCase()})
    assert.equal(db.session(login).role,'teacher')
    await denied(db.accounts.enroll(login,{_viewer:1,...first,currentPassword:randomUUID()}),403)
    original=await db.accounts.enroll(login,{_viewer:1,login:first.login,currentPassword:first.password,password:next.password})
    assert.throws(()=>db.session(updated),e=>e.status===401)
    assert.throws(()=>db.session(login),e=>e.status===401)
    assert.equal(db.session(original).id,1)
    await denied(db.accounts.login(first),401)
    assert.ok(!readFileSync(file).includes(next.password))
  }finally{db.close()}
  const reopened=openStore(file)
  try{
    assert.equal(reopened.start(),null)
    assert.equal(reopened.session(await reopened.accounts.login({login:first.login,password:next.password})).id,1)
  }finally{reopened.close()}
  const recovery=fileURLToPath(new URL('../ops/recovery.mjs',import.meta.url))
  for(const [what,source,target] of [['backup',file,file+'.backup'],['restore',file+'.backup',file+'.restore']]){
    const result=spawnSync(process.execPath,[recovery,what,source,target],{windowsHide:true,encoding:'utf8'})
    assert.equal(result.status,0,result.stderr)
    assert.equal(JSON.parse(result.stdout).counts.credentials,1)
  }
  const recovered=openStore(file+'.restore')
  try{
    assert.equal(recovered.start(),null)
    assert.throws(()=>recovered.session(original),e=>e.status===401)
    const login=await recovered.accounts.login({login:first.login,password:next.password})
    assert.equal(recovered.session(login).role,'teacher')
  }finally{recovered.close()}
})
test('restore-reset keeps assignments but requires fresh enrollment for both roles',async t=>{
  const file=temporary(t),teacherKey=account(),studentKey=account()
  const db=openStore(file)
  let teacher,student,ticket
  try{
    teacher=await db.accounts.enroll(db.enter(db.start().code),{_viewer:1,...teacherKey})
    const invite=()=>code(db.handle(teacher,'POST','/invite',{_viewer:1,studentId:2}).url)
    student=await db.accounts.enroll(db.enter(invite()),{_viewer:2,...studentKey})
    db.handle(student,'POST','/act',{_viewer:2,id:1,kind:'hint',requestId:randomUUID()})
    ticket=invite()
  }finally{db.close()}
  const cli=fileURLToPath(new URL('../ops/recovery.mjs',import.meta.url))
  const backup=file+'.backup.sqlite',target=file+'.target.sqlite'
  for(const args of [['backup',file,backup],['restore-reset',backup,target]]){
    const run=spawnSync(process.execPath,[cli,...args],{encoding:'utf8'})
    assert.equal(run.status,0,run.stderr)
  }
  const fresh=openStore(target)
  try{
    for(const key of [teacherKey,studentKey])await denied(fresh.accounts.login(key),401)
    for(const session of [teacher,student])assert.throws(()=>fresh.session(session),e=>e.status===401)
    assert.throws(()=>fresh.enter(ticket),e=>e.status===401)
    const owner=fresh.enter(fresh.start().code)
    assert.equal(fresh.handle(owner,'GET','/roster').attempts.length,1)
  }finally{fresh.close()}
})
test('students can enroll only themselves. Teacher previews cannot change student credentials',async t=>{
  const db=openStore(':memory:')
  t.after(()=>db.close())
  const teacher=db.enter(db.start().code),first=account()
  const invite=id=>db.handle(teacher,'POST','/invite',{_viewer:1,studentId:id}).url
  const learner=db.enter(code(invite(2))),other=db.enter(code(invite(3)))
  await denied(db.accounts.enroll(learner,{...first,_viewer:1}),409)
  const pending=code(invite(2))
  const active=await db.accounts.enroll(learner,{...first,_viewer:2})
  assert.throws(()=>db.enter(pending),e=>e.status===401)
  await denied(db.accounts.enroll(other,{...first,_viewer:3}),409)
  const returned=await db.accounts.login(first)
  assert.equal(db.session(returned).role,'student')
  assert.throws(()=>db.handle(returned,'GET','/health'),e=>e.status===403)
  assert.throws(()=>db.handle(returned,'GET','/picks'),e=>e.status===403)
  assert.equal(db.handle(teacher,'GET','/health').counts.tasks,5)
  db.handle(teacher,'POST','/preview',{_viewer:1,id:2})
  await denied(db.accounts.enroll(teacher,{...first,_viewer:2}),403)
  db.handle(teacher,'POST','/preview',{_viewer:2,id:1})
  db.handle(teacher,'POST','/revoke',{_viewer:1,studentId:2})
  assert.throws(()=>db.session(active),e=>e.status===401)
  assert.throws(()=>db.session(returned),e=>e.status===401)
})
test('schema upgrade leaves assigned tasks intact',t=>{
  const file=temporary(t)
  const instance=new DatabaseSync(file)
  instance.exec(readFileSync(new URL('../server/001.sql',import.meta.url),'utf8'))
  instance.exec("INSERT INTO users(role,name) VALUES ('teacher','Tutor'),('student','Demo')")
  instance.exec("INSERT INTO notebooks VALUES(2,'/notes/cards',7,'{}')")
  instance.close()
  const db=openStore(file)
  try{
    const teacher=db.enter(db.start().code)
    const learner=db.enter(code(db.handle(teacher,'POST','/invite',{_viewer:1,studentId:2}).url))
    assert.equal(db.handle(learner,'GET','/notes/cards').version,7)
    assert.equal(db.handle(learner,'GET','/study').assignments.length,0)
    assert.equal(db.accounts.info(learner,2).login,null)
  }finally{db.close()}
})
