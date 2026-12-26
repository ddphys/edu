import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { randomBytes,createHash } from 'node:crypto'
import { DEFAULT_XP_RULES, normalizeState } from '../../src/lib.js'
import { applyHint,applySkip,applySubmit } from '../../src/api/engine.js'
import { ensure,Problem,obj,id,line,cleanTask,checkInput,split,full,canonical } from './check.mjs'
import { samples } from './seed.mjs'
import { gradeNumber } from './exact.mjs'
import { identity } from './identity.mjs'
import { previewCourse } from './import-course.mjs'
import { exportBank, exportProgress } from './export.mjs'

const json=JSON.stringify
const digest=value=>createHash('sha256').update(value).digest('hex')
const token=()=>randomBytes(32).toString('hex')
const asUser=u=>({id:u.id,role:u.role,name:u.name,hideXp:Boolean(u.hide_xp)})
const missing='Запись не найдена.'
const stale='Данные изменились в другом окне. Обновите страницу и проверьте изменения.'
const bankSelect='SELECT t.id,t.head AS version,t.published,r.public,r.private FROM tasks t JOIN revisions r ON r.task_id=t.id AND r.version=t.head'
const studySelect='SELECT a.*,r.public,r.private FROM assignments a JOIN revisions r ON r.task_id=a.task_id AND r.version=a.version'
const item=r=>({id:r.id,version:r.version,published:r.published,task:full(r)})
function view(row){
  const {status,errors,hintsUsed,okParts,tried,xp,lockUntil}=normalizeState(JSON.parse(row.state))
  const hidden=JSON.parse(row.private)
  return {id:row.id,studentId:row.student_id,taskId:row.task_id,version:row.version,task:JSON.parse(row.public),
    updatedAt:row.updated,state:{status,errors,hintsUsed,okParts,tried,xp,lockUntil},
    hints:hidden.hints.slice(0,hintsUsed),solution:status==='correct'?hidden.solution:null}
}
export function openStore(path,{now=Date.now}={}){
  const db=new DatabaseSync(path,{enableForeignKeyConstraints:true})
  const all=(sql,...args)=>db.prepare(sql).all(...args)
  const one=(sql,...args)=>db.prepare(sql).get(...args)
  const run=(sql,...args)=>db.prepare(sql).run(...args)
  function tx(fn){
    db.exec('BEGIN IMMEDIATE')
    try { const result=fn(); db.exec('COMMIT'); return result }
    catch(e){if(db.isTransaction) db.exec('ROLLBACK');throw e}
  }
  function draft({task,id:taskId,version}){
    const [pub,priv]=split(cleanTask(task))
    if(taskId===undefined){
      ensure(version===undefined)
      taskId=run('INSERT INTO tasks(head) VALUES(1)').lastInsertRowid
      version=1
    }else{
      ensure(run('UPDATE tasks SET head=head+1 WHERE id=? AND head=?',id(taskId),id(version)).changes,409,stale)
      version++
    }
    run('INSERT INTO revisions VALUES(?,?,?,?,?)',taskId,version,json(pub),json(priv),now())
    return item(one(bankSelect+' WHERE t.id=?',taskId))
  }
  function publish({id:taskId,version}){
    ensure(run('UPDATE tasks SET published=head WHERE id=? AND head=?',id(taskId),id(version)).changes,409,stale)
    return item(one(bankSelect+' WHERE t.id=?',taskId))
  }
  function pupil(studentId){
    ensure(one("SELECT 1 FROM users WHERE id=? AND role='student'",id(studentId)),404,missing)
  }
  function assign({studentId,taskId,version}){
    pupil(studentId)
    ensure(one('SELECT 1 FROM tasks WHERE id=? AND head=? AND published=head',id(taskId),id(version)),409,stale)
    run('INSERT INTO assignments(student_id,task_id,version,state,updated) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING',
      studentId,taskId,version,'{}',now())
    return {id:one('SELECT id FROM assignments WHERE student_id=? AND task_id=? AND version=?',studentId,taskId,version).id}
  }
  try {
    db.exec('PRAGMA busy_timeout=2500; PRAGMA journal_mode=DELETE; PRAGMA synchronous=EXTRA; PRAGMA foreign_keys=ON;')
    tx(()=>{
      const version=one('PRAGMA user_version').user_version
      if(version===0) {
        db.exec(readFileSync(new URL('001.sql',import.meta.url),'utf8'))
        run("INSERT INTO users(role,name) VALUES('teacher','Преподаватель'),('student','Ученик 01'),('student','Ученик 02')")
        for(const task of samples){
          const {id:taskId,version}=publish(draft({task}))
          assign({studentId:2,taskId,version})
          if(taskId===1)assign({studentId:3,taskId,version})
        }
      }else if(![1,2].includes(version))throw new Error('Unsupported DDFizz database version')
      if(version<2)db.exec(readFileSync(new URL('002.sql',import.meta.url),'utf8'))
      run('DELETE FROM tickets WHERE expires<=?',now())
      run('DELETE FROM sessions WHERE expires<=?',now())
    })
  }catch(e){db.close();throw e}
  function issue(userId){
    const code=token(),expiresAt=now()+10*60_000
    run('DELETE FROM tickets WHERE user_id=? OR expires<=?',userId,now())
    run('INSERT INTO tickets VALUES(?,?,?)',digest(code),userId,expiresAt)
    return {code,expiresAt}
  }
  function rotate(actor,prior=''){
    run('DELETE FROM sessions WHERE digest=? OR expires<=?',digest(prior),now())
    const sid=token()
    run('INSERT INTO sessions VALUES(?,?,?,?)',digest(sid),actor,actor,now()+8*3600_000)
    return sid
  }
  function enter(code,prior=''){
    ensure(typeof code==='string'&&code.length===64,401,'Ссылка недействительна.')
    return tx(()=>{
      const row=one('DELETE FROM tickets WHERE digest=? AND expires>? RETURNING user_id',digest(code),now())
      ensure(row,401,'Ссылка устарела или уже использована.')
      return rotate(row.user_id,prior)
    })
  }
  function session(sid){
    const row=one('SELECT u.*,s.actor FROM sessions s JOIN users u ON u.id=s.active WHERE s.digest=? AND s.expires>?',digest(sid),now())
    ensure(row,401,'Войдите по новой ссылке.')
    return {...asUser(row),canPreview:row.actor===1}
  }
  function once(user,path,body,fn){
    const {requestId}=body
    ensure(typeof requestId==='string'&&/^[a-zA-Z0-9_-]{12,96}$/.test(requestId))
    const payload=digest(path+canonical(body))
    const old=one('SELECT payload,result FROM receipts WHERE user_id=? AND request_id=?',user.id,requestId)
    if(old){
      ensure(old.payload===payload,409,'Этот запрос уже использован.')
      const prior=JSON.parse(old.result)
      if(prior.assignment&&prior.assignment.state.status!=='correct')prior.assignment.solution=null
      return prior
    }
    const result=fn()
    run('INSERT INTO receipts VALUES(?,?,?,?)',user.id,requestId,payload,json(result))
    return result
  }
  function act(user,body){
    const row=one(studySelect+' WHERE a.student_id=? AND a.id=?',user.id,id(body.id))
    ensure(row,404,missing)
    const task=full(row),state=JSON.parse(row.state),at=now()
    let answer
    if(body.kind==='submit'){
      checkInput(task,body.input)
      answer=(task.type==='number'?gradeNumber:applySubmit)(DEFAULT_XP_RULES,task,state,body.input,at)
    }else if(body.kind==='hint')answer=applyHint(task,state)
    else if(body.kind==='skip'){
      answer=applySkip(task,state)
      if(answer.kind==='skipped')answer.state.lockUntil=state.lockUntil??0
    }
    else if(body.kind==='resume'){
      ensure(state.status==='skipped',409,'Задача уже открыта или решена.')
      answer={kind:'resumed',state:{...state,status:'pending',answers:[]}}
    }
    else throw new Problem(400,'Неизвестное действие.')
    const {kind,message,note}=answer
    if(!['locked','noop'].includes(kind)){
      row.state=json(answer.state)
      row.updated=at
      run('UPDATE assignments SET state=?,updated=? WHERE id=?',row.state,at,row.id)
      run('INSERT INTO attempts(assignment_id,kind,input,created) VALUES(?,?,?,?)',row.id,kind,json(body.kind==='submit'?body.input:null),at)
    }
    return {kind,message,note,assignment:view(row)}
  }
  function roster(){
    const students=all("SELECT * FROM users WHERE role='student' ORDER BY id").map(asUser)
    const assignments=all(studySelect+' ORDER BY a.updated DESC,a.id DESC').map(row=>{
      const {id,studentId,taskId,version,updatedAt,task:{title,topic},state:{status,errors,hintsUsed,xp}}=view(row)
      return {id,studentId,taskId,version,updatedAt,title,topic,status,errors,hintsUsed,xp}
    })
    const attempts=all('SELECT e.id,a.student_id AS studentId,e.assignment_id AS assignmentId,e.kind,e.input,e.created AS createdAt FROM attempts e JOIN assignments a ON a.id=e.assignment_id ORDER BY e.id DESC LIMIT 200')
      .map(r=>({...r,input:JSON.parse(r.input)}))
    return {students,assignments,attempts}
  }
  function route(sid,method,path,b,origin){
    const u=session(sid)
    ensure(obj(b))
    if(method==='POST')ensure(b._viewer===u.id,409,'Сменился профиль. Обновите страницу.')
    const key=method+' '+path
    if(key==='GET /me')return u
    if(key==='POST /exit'){ run('DELETE FROM sessions WHERE digest=?',digest(sid));return {ok:true} }
    if(key==='POST /preview'){
      ensure(u.canPreview,403,'Нет доступа.')
      ensure([1,2].includes(b.id))
      run('UPDATE sessions SET active=? WHERE digest=?',b.id,digest(sid))
      return session(sid)
    }
    if(key==='POST /settings'){
      ensure(typeof b.hideXp==='boolean')
      run('UPDATE users SET hide_xp=? WHERE id=?',+b.hideXp,u.id)
      return session(sid)
    }
    if(/^\/notes\/[a-z]{2,16}$/.test(path)||path==='/picks'){
      if(path==='/picks')ensure(u.canPreview,403)
      const owner=path==='/picks'?1:u.id
      const previous=one('SELECT contents,version FROM notebooks WHERE user_id=? AND section=?',owner,path)
      const version=previous?.version??0
      if(method==='GET')return {data:previous?JSON.parse(previous.contents):{},version}
      ensure(obj(b.data)&&Buffer.byteLength(json(b.data))<=131072,413,'Слишком большой объём данных.')
      ensure(b.version===version,409,stale)
      run('INSERT INTO notebooks VALUES(?,?,?,?) ON CONFLICT(user_id,section) DO UPDATE SET version=excluded.version,contents=excluded.contents',owner,path,version+1,json(b.data))
      return {version:version+1}
    }
    if(key==='GET /study'||key==='POST /act'||key==='GET /progress-export'){
      ensure(u.role==='student',403,'Откройте кабинет ученика.')
      if(key==='GET /progress-export')return exportProgress(db,u.id)
      if(key==='GET /study')return {assignments:all(studySelect+' WHERE a.student_id=? ORDER BY a.id',u.id).map(view)}
      return once(u,path,b,()=>act(u,b))
    }
    ensure(u.role==='teacher',403,'Доступно только преподавателю.')
    switch(key){
      case 'POST /course-preview':return previewCourse(b)
      case 'GET /bank-export':return exportBank(db)
      case 'GET /health':{
        const {expires}=one('SELECT expires FROM sessions WHERE digest=?',digest(sid))
        const counts=one("SELECT (SELECT count(*) FROM users WHERE role='student') students, (SELECT count(*) FROM tasks) tasks, (SELECT count(*) FROM assignments) assignments, (SELECT count(*) FROM attempts) attempts")
        return {checkedAt:now(),expiresAt:expires,dbOk:true,counts,recovery:null}
      }
      case 'GET /roster':return roster()
      case 'GET /bank':return {items:all(bankSelect+' ORDER BY t.id DESC').map(item)}
      case 'POST /draft':return draft(b)
      case 'POST /publish':return publish(b)
      case 'POST /assign':return assign(b)
      case 'POST /student':{
        const name=line(b.name,60,'Псевдоним')
        ensure(!one('SELECT id FROM users WHERE name=?',name),409,'Такой псевдоним уже занят.')
        const result=run("INSERT INTO users(role,name) VALUES('student',?)",name)
        return {id:result.lastInsertRowid,name,hideXp:false}
      }
      case 'POST /invite':{
        pupil(b.studentId)
        const {code,expiresAt}=issue(b.studentId)
        return {url:origin+'/#login='+code,expiresAt}
      }
      case 'POST /revoke':
        pupil(b.studentId)
        run('DELETE FROM sessions WHERE actor=?',b.studentId)
        run('DELETE FROM tickets WHERE user_id=?',b.studentId)
        return {ok:true}
      case 'POST /import':return once(u,path,b,()=>{
        ensure(Array.isArray(b.tasks)&&b.tasks.length>=1&&b.tasks.length<=100,400,'Выберите от 1 до 100 задач.')
        const seen=new Set()
        return {items:b.tasks.map((task,i)=>{
          try{
            const value=cleanTask(task)
            const signature=canonical(value)
            ensure(!seen.has(signature),409,'Повтор задачи в списке.')
            seen.add(signature)
            return draft({task:value})
          }catch(e){
            if(e instanceof Problem)e.message='Задача '+(i+1)+'. '+e.message
            throw e
          }
        })}
      })
      default:throw new Problem(404,missing)
    }
  }
  const accounts=identity({tx,one,run,now,session,rotate})
  return {
    start:()=>tx(()=>one('SELECT 1 FROM credentials WHERE user_id=1')?null:issue(1)),enter,session,accounts,
    handle(sid,method,path,body={},origin=''){
      ensure(method==='GET'||method==='POST',405)
      const invoke=()=>route(sid,method,path,body,origin)
      return method==='POST'?tx(invoke):invoke()
    },
    close:()=>db.close()
  }
}
