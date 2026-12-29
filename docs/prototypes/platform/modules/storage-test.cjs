require('node:fs').mkdirSync('tmp',{recursive:true});
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const file=path.join(__dirname,'tmp','db-test.html')
const src=fs.readFileSync('index.html','utf8')
fs.writeFileSync(file,src.replace('db.start().catch','window.testDB=db;window.as=(name,mod)=>db.api(accounts.find(a=>a.id===name),mod);db.start().catch'))
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const c=await browser.newContext()
 const init=async ctx=>{const p=await ctx.newPage();await p.goto(pathToFileURL(file).href);await p.waitForSelector('#menu button');return p}
 const p=await init(c),q=await init(c)
 const flags=await p.evaluate(async()=>{
  const student=as('s1','work'),teacher=as('t1','work'),parent=as('p1','work'),assistant=as('a1','work'),other=as('s2','work')
  const reject=async fn=>{try{await fn();return false}catch{return true}}
  const photo=document.createElement('canvas').toDataURL()
  await teacher.batch([['public',()=>({tasks:[{id:'k1',title:'Контрольная'}]})],['home:s1',()=>({grades:[{taskId:'k1',score:3,max:4,comment:'Проверь размерность',at:45}]})]])
  await student.set('s1',{photo,xp:11,attempts:[{id:'one',answer:'8'}]})
  await teacher.set('s4',{photo,xp:15})
  await teacher.set('staff',{secret:1})
  const f={other:other.get('s1',null)===null,assistant:assistant.get('s4',null)===null&&assistant.get('s1').xp===11,parent:parent.get('home:s1').grades[0].score===3&&parent.get('s4',null)===null,staff:student.get('staff',null)===null,grade:await reject(()=>student.set('home:s1',{score:9})),parentEdit:await reject(()=>parent.set('s1',{})),studentTeacher:await reject(()=>student.set('public',{})),assistantHome:await reject(()=>assistant.set('home:s1',{})),fakeRole:await reject(()=>student.set('s2',{})),unsafe:await reject(()=>student.set('s1',JSON.parse('{"__proto__":{"evil":1}}')))}
  f.rollback=await reject(()=>teacher.batch([['s1',()=>({xp:99})],['s4',()=>{throw Error('fault')}]]))&&student.get('s1').xp===11&&teacher.get('s4').xp===15
  return f
 })
 for(const [k,b] of Object.entries(flags))assert(b,k)
 const updates=t=>t.evaluate(async()=>{
  const a=as('s1','work')
  let event={id:'once',correct:true,points:2,skill:1,studentId:'s1',label:'Проверка'}
  await Promise.all([...Array.from({length:35},()=>a.update('s1',s=>({...s,n:(s.n||0)+1}))),...Array.from({length:8},()=>a.result(event))])
 })
 await Promise.all([updates(p),updates(q)])
 await q.reload();await q.waitForSelector('#menu button')
 const check=async t=>t.evaluate(()=>{const a=as('t1','work');return [a.get('s1').n,a.results().length,a.get('s1').xp,a.get('s1').photo.startsWith('data:image/png'),a.get('home:s1').grades[0].comment,a.get('s4').xp,a.get('s1').attempts[0].answer]})
 const expected=[70,1,11,true,'Проверь размерность',15,'8']
 assert.deepEqual(await check(q),expected)
 const raw=await q.evaluate(()=>testDB.dump())
 assert(await q.evaluate(async raw=>{try{await testDB.restore(raw.replace('Контрольная','Изменено'));return false}catch{return true}},raw))
 assert.deepEqual(await check(q),expected)
 const c2=await browser.newContext(),r=await init(c2)
 assert.equal(await r.evaluate(()=>as('s1','work').get('s1',null)),null)
 await r.evaluate(raw=>testDB.restore(raw),raw)
 await r.reload();await r.waitForSelector('#menu button')
 assert.deepEqual(await check(r),expected)
 const newRaw=await r.evaluate(()=>testDB.dump())
 assert.deepEqual(JSON.parse(JSON.parse(raw).data).rows,JSON.parse(JSON.parse(newRaw).data).rows)
 // Keep real handles alive in an older tab. Even before delivery of a change
 // notification, a stale writer must fail inside its own IDB transaction.
 await p.evaluate(()=>{window.older=as('s1','work')})
 await q.evaluate(raw=>testDB.restore(raw),raw)
 const protection=await p.evaluate(async()=>{
  const denied=async fn=>{try{await fn();return false}catch(e){return /База заменена/.test(e.message)}}
  return {
   staleDraft:await denied(()=>older.set('self',{draft:'old'})),
   staleEdit:await denied(()=>older.set('s1',{xp:900})),
   staleEvent:await denied(()=>older.result({id:'stale',studentId:'s1',skill:1,correct:true,points:1}))
  }
 })
 Object.assign(protection,await r.evaluate(async()=>{
  const a=as('s1','inbox'),t=as('t1','office'),old=t.get('public').lessons[0]
  const gate=[['office','public',value=>value.lessons.some(l=>l.id===old.id&&l.start===old.start&&!l.cancelled)]]
  await a.batch([['s1',()=>({state:'saved'})]],gate)
  await t.update('public',d=>({...d,lessons:d.lessons.map(l=>l.id===old.id?{...l,cancelled:true}:l)}))
  let rejected=false
  try{await a.batch([['s1',()=>({state:'stale'})],['self',()=>({state:'leaked'})]],gate)}catch(e){rejected=/Данные изменились/.test(e.message)}
  return {scheduleGate:rejected&&a.get('s1').state==='saved'&&a.get('self',null)===null}
 }))
 for(const [k,b] of Object.entries(protection))assert(b,k)
 await q.reload();await q.waitForSelector('#menu button')
 assert.deepEqual(await check(q),expected)
 assert.deepEqual(JSON.parse(JSON.parse(raw).data).rows,JSON.parse(JSON.parse(await q.evaluate(()=>testDB.dump())).data).rows)
 const report={flags,protection,updates:70,submissions:16,unique:1,corruptBackupRejected:true,newBrowserContextRestore:'exact records',fields:expected}
 fs.writeFileSync('tmp/storage-results.json',JSON.stringify(report,null,2));console.log(report)
 await browser.close()
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{fs.rmSync(file,{force:true});process.exit(process.exitCode||0)})
