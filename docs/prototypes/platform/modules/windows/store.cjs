'use strict'
// Standalone Windows recovery kit. Only Node built-ins are needed on the surviving drive.
const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto'),z=require('node:zlib')
const cap=120000000, pattern=/^modules-(\d{13})-[a-f0-9]{24}\.ddm$/
const ensure=(ok,reason='invalid')=>{if(!ok)throw Error(reason)}
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const titles=Object.freeze({
 sheets:'Листы класса',steps:'Решение по строкам',space:'Физика в 3D',study:'Материалы и повторение',
 exam:'Диагностика и пробник',skills:'Карта навыков',club:'Сезон и награды',family:'Кабинет семьи',
 ledger:'Учёт занятий',office:'Ученики и расписание',inbox:'Помощь и сообщения',desk:'Дела и помощники',
 lab:'Открытые тренажёры',work:'Задания и проверка'
})
const modules=new Set(Object.keys(titles))
function safe(path,dir=false){
 const stat=fs.lstatSync(path)
 ensure(!stat.isSymbolicLink()&&(dir?stat.isDirectory():stat.isFile()&&stat.nlink===1),'unsafe')
 ensure(fs.realpathSync.native(path).toLowerCase()===p.resolve(path).toLowerCase(),'unsafe')
 return stat
}
function read(path,max){
 ensure(safe(path).size<=max,'size')
 const b=fs.readFileSync(path)
 ensure(b.length<=max,'size')
 return b
}
function durable(path,data,replace=false){
 const temp=path+'.'+crypto.randomUUID()+'.partial'
 const fd=fs.openSync(temp,'wx',0o600)
 try{fs.writeFileSync(fd,data);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 ensure(read(temp,Buffer.byteLength(data)).equals(Buffer.from(data)),'readback')
 if(fs.existsSync(path)){ensure(replace,'exists');safe(path)}
 fs.renameSync(temp,path)
}
function decode(raw){
 ensure(raw.length<=cap,'size')
 const box=JSON.parse(raw)
 ensure(typeof box.data==='string'&&sha(box.data)===box.sha256,'checksum')
 const doc=JSON.parse(box.data)
 ensure(doc.format===1&&Number.isFinite(Date.parse(doc.date))&&Array.isArray(doc.rows)&&doc.rows.length,'format')
 const keys=new Set()
 const person=/^(?:[sp][1-4]|a1|t1)$/
 function validate(value,depth=0){
  ensure(depth<=50,'depth')
  // JSON.parse can turn a syntactically valid exponent into Infinity.
  // The app rejects it and JSON.stringify would silently turn it into null.
  if(typeof value==='number')ensure(Number.isFinite(value))
  if(value===null||typeof value!=='object')return
  for(const key of Object.keys(value)){
   ensure(!['__proto__','prototype','constructor'].includes(key),'property')
   validate(value[key],depth+1)
  }
 }
 for(const r of doc.rows){
  validate(r)
  ensure(r&&typeof r.id==='string'&&!keys.has(r.id)&&typeof r.actor==='string'&&person.test(r.actor)&&Number.isFinite(r.at)&&r.data&&typeof r.data==='object'&&JSON.stringify(r.data).length<=30000000)
  keys.add(r.id)
  const [m,k,s]=r.id.split('/'),v=r.data
  if(m==='_events'){
   ensure(modules.has(k)&&/^s[1-4]$/.test(s)&&s===v.studentId&&v.module===k&&typeof v.correct==='boolean'&&typeof v.id==='string'&&v.id&&r.id==='_events/'+k+'/'+s+'/'+encodeURIComponent(v.id)&&Number.isInteger(v.skill)&&v.skill>=1&&v.skill<=25&&Number.isFinite(v.at),'event')
  }else if(r.id==='_history')ensure(Array.isArray(v))
  else if(r.id==='_config/modules')ensure(!Array.isArray(v)&&Object.entries(v).every(([name,flag])=>modules.has(name)&&typeof flag==='boolean'))
  else ensure(modules.has(m)&&r.id.split('/').length===2&&(/^(?:public|staff|team|(?:(?:private|family|home):)?s[1-4])$/.test(k)||k.startsWith('self:')&&person.test(k.slice(5))),'scope')
  if(r.id.startsWith('family/family:')&&v.consent?.granted)ensure(v.consent.granted===true&&typeof v.consent.id==='string'&&v.consent.id.trim()&&v.consent.by==='p'+k.at(-1))
  if(r.id==='work/public')ensure(Array.isArray(v.tasks)&&v.tasks.every(t=>typeof t?.id==='string'&&t.id))
  if(r.id==='office/public')ensure(['lessons','slots'].every(f=>v[f]==null||Array.isArray(v[f])))
  if(/^work\/home:/.test(r.id)&&r.data.grades!==undefined)ensure(Array.isArray(r.data.grades))
  if(/^work\/s\d+$/.test(r.id)&&r.data.papers!==undefined){
   ensure(r.data.papers&&typeof r.data.papers==='object'&&!Array.isArray(r.data.papers))
   for(const list of Object.values(r.data.papers))ensure(Array.isArray(list)&&list.every(row=>typeof row?.id==='string'))
  }
 }
 ensure(keys.has('work/public')&&keys.has('office/public'),'incomplete')
 return {fingerprint:sha(JSON.stringify(doc.rows)),date:doc.date,rows:doc.rows.length}
}
// Keep a generation if the replacement no longer covers its protected records.
function evidence(raw){
 const values=new Set()
 const mark=(...parts)=>values.add(sha(JSON.stringify(parts)))
 for(const {id,data:v} of JSON.parse(JSON.parse(raw).data).rows){
  // A reinitialized profile can contain a valid but incomplete snapshot.
  // Never age out the last copy of a module record that disappeared entirely.
  if(!id.startsWith('_'))mark('record',id)
  if(/^work\/s[1-4]$/.test(id)){
   for(const [task,papers] of Object.entries(v.papers||{}))for(const paper of papers){
    mark(id,task,paper.id,paper.written,paper.photo)
    if(paper.review)mark(id,task,paper.id,paper.review)
   }
   for(const [task,r] of Object.entries(v.progress||{}))if(r?.xp>0)mark(id,task,'xp',r.xp)
  }
  if(id.startsWith('work/home:'))for(const grade of v.grades||[])mark(id,grade)
  if(id.startsWith('_events/'))mark(id,v)
 }
 return values
}
function initialize(dir,source){
 safe(dir,true);safe(source,true)
 ensure(fs.readdirSync(source).length===0&&fs.readdirSync(dir).length===0,'exists')
 const key=crypto.randomBytes(32),channel=crypto.randomUUID()
 fs.mkdirSync(p.join(dir,'archives'))
 durable(p.join(dir,'recovery.key'),key)
 durable(p.join(dir,'manifest.json'),JSON.stringify({version:1,id:sha(key),channel}))
 durable(p.join(source,'channel.json'),JSON.stringify({format:'DDPHYS-Windows-1',channel}))
}
function vault(dir){
 safe(dir,true)
 const archives=p.join(dir,'archives');safe(archives,true)
 const key=read(p.join(dir,'recovery.key'),32)
 const meta=JSON.parse(read(p.join(dir,'manifest.json'),1024))
 ensure(key.length===32&&meta.version===1&&meta.id===sha(key),'key')
 const names=()=>fs.readdirSync(archives).filter(n=>pattern.test(n)).sort().reverse()
 function restore(name){
  ensure(pattern.test(name),'name')
  const data=read(p.join(archives,name),cap+1000000)
  ensure(data.length>36&&data.subarray(0,8).toString()==='DDMODULE')
  const cipher=crypto.createDecipheriv('aes-256-gcm',key,data.subarray(8,20))
  cipher.setAAD(Buffer.from(name));cipher.setAuthTag(data.subarray(-16))
  const raw=z.gunzipSync(Buffer.concat([cipher.update(data.subarray(20,-16)),cipher.final()]),{maxOutputLength:cap})
  return {raw,...decode(raw)}
 }
 function inspect(){
  return names().map(name=>{try{
   const {fingerprint,date,rows}=restore(name)
   return {name,fingerprint,date,rows,ok:true}
  }catch{return {name,ok:false}}})
 }
 function countRows(raw){
  const counts=Object.fromEntries([...modules].map(k=>[k,0]))
  if(raw)for(const {id} of JSON.parse(JSON.parse(raw).data).rows){
   const [m,k]=id.split('/'),moduleId=m==='_events'?k:m
   if(modules.has(moduleId))counts[moduleId]++
  }
  return counts
 }
 function audit(){
  // Reopen each archive with the local key. Report only counts, never row content.
  const list=inspect(),latest=list.find(a=>a.ok),good=list.filter(a=>a.ok).length
  const bad=list.length-good,counts=countRows(latest&&restore(latest.name).raw)
  return {state:!list.length?'waiting':!good?'failed':bad?'degraded':'verified',
   good,bad,date:latest?.date,counts,covered:Object.values(counts).filter(Boolean).length}
 }
 function capture(source,{report=false}={}){
  safe(source,true)
  const channel=JSON.parse(read(p.join(source,'channel.json'),1024))
  ensure(channel.format==='DDPHYS-Windows-1'&&channel.channel===meta.channel,'channel')
  const pointer=p.join(source,'writer.txt')
  const getWriter=()=>fs.existsSync(pointer)?read(pointer,64).toString('utf8'):null
  const writer=getWriter()
  ensure(writer===null||/^[a-f0-9-]{36}$/.test(writer),'writer')
  if(!writer)ensure(!fs.readdirSync(source).some(n=>/^current-.+\.json$/.test(n)),'missing-writer')
  const path=p.join(source,writer?'current-'+writer+'.json':'current.json')
  if(!fs.existsSync(path)){ensure(!writer&&!names().length,'missing');return {status:'waiting'}}
  const raw=read(path,cap),info=decode(raw),list=inspect()
  ensure(getWriter()===writer,'changed-writer')
  const now=Date.now(),day=ms=>new Date(Number(ms)).toISOString().slice(0,10)
  const dateOf=n=>day(n.split('-')[1])
  const first=list[0],damaged=list.filter(v=>!v.ok).length,degraded=damaged>0
  const verifySource=()=>ensure(getWriter()===writer&&read(path,cap).equals(raw),'changed-writer')
  function result(status,name,archiveDate){
   const value={status:degraded?'degraded':status,name,source:info.date}
   if(report){
    // Reuse the authenticated capture. Never report another profile or a new
    // revision that arrived during compression or archive rotation as saved.
    verifySource()
    const total=names().length
    Object.assign(value,{counts:countRows(raw),good:total-damaged,bad:damaged,archiveDate})
   }
   return value
  }
  if(first?.ok&&first.fingerprint===info.fingerprint&&dateOf(first.name)===day(now))
    return result('verified',first.name,first.date)
  const free=fs.statfsSync(dir)
  ensure(free.bavail*free.bsize>3*1024**3+raw.length,'space')
  const name='modules-'+now+'-'+crypto.randomBytes(12).toString('hex')+'.ddm'
  const iv=crypto.randomBytes(12)
  const c=crypto.createCipheriv('aes-256-gcm',key,iv)
  c.setAAD(Buffer.from(name))
  const sealed=Buffer.concat([Buffer.from('DDMODULE'),iv,c.update(z.gzipSync(raw,{level:3})),c.final(),c.getAuthTag()])
  durable(p.join(archives,name),sealed)
  ensure(restore(name).raw.equals(raw),'verify')
  if(!degraded){
   // Never prune on corruption. Keep 12 recent generations plus one per day across seven days.
   const days=new Set(),protectedRows=evidence(raw),obsolete=[]
   for(const [i,n] of names().entries()){
    const d=dateOf(n),firstDay=!days.has(d);days.add(d)
    if(i<12||(firstDay&&days.size<=7)||n===name)continue
    const old=p.join(archives,n)
    if([...evidence(restore(n).raw)].some(k=>!protectedRows.has(k)))continue
    obsolete.push(old)
   }
   if(obsolete.length){
    // Evaluating protected records can take time. Do not discard any fallback
    // if the source or the verified replacement changed during this pass.
    verifySource()
    ensure(read(p.join(archives,name),cap+1000000).equals(sealed),'verify')
    for(const old of obsolete){safe(old);fs.unlinkSync(old)}
   }
  }
  return result('created',name,info.date)
 }
 return {restore,inspect,capture,audit}
}
function exportCopy(dir,name){
 const item=vault(dir).restore(name)
 const file=p.join(dir,'DDPHYS-'+Date.now()+'-'+crypto.randomUUID().slice(0,8)+'.json')
 durable(file,item.raw);ensure(read(file,cap).equals(item.raw))
 return file
}
async function menu(){
 const dir=__dirname
 if(process.argv[2]==='--audit'){
  const summary=vault(dir).audit()
  if(summary.state==='waiting'){console.log('Копий пока нет. Подключите папку на D и дождитесь первой проверки Windows.');process.exitCode=2;return}
  console.log('Проверено копий · '+summary.good+'   Повреждено · '+summary.bad)
  if(summary.bad){process.exitCode=1;console.log('Есть повреждённые копии. Сохраните предыдущие версии.')}
  if(!summary.good){console.log('Читаемых копий нет.');return}
  console.log('Данные последней читаемой копии на '+new Date(summary.date).toLocaleString('ru-RU'))
  console.log('Модулей с записями · '+summary.covered+' из '+modules.size)
  for(const [key,count] of Object.entries(summary.counts))console.log(titles[key]+' · '+count)
  console.log('Считаются записи и результаты опытов. Ноль возможен, если модулем ещё не пользовались.')
  console.log('Файл переноса не создавался. Проверьте дату и состав перед восстановлением.')
  return
 }
 const list=vault(dir).inspect()
 console.log('Копии модулей по убыванию времени создания')
 if(!list.length){console.log('Копий пока нет.');return}
 for(const [i,v] of list.entries())console.log(i+1,v.ok?new Date(v.date).toLocaleString('ru-RU')+' · записей '+v.rows:'Повреждена · выбор закрыт')
 const ui=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout})
 try{
  const answer=await ui.question('Введите номер проверенной копии или 0 для выхода. ')
  if(answer==='0')return
  ensure(/^[1-9]\d*$/.test(answer)&&list[Number(answer)-1]?.ok)
  const name=list[Number(answer)-1].name
  console.log('Создан незашифрованный файл для переноса. Храните его в закрытой папке.')
  console.log(exportCopy(dir,name))
  console.log('Откройте modules\\index.html, выберите «Преподаватель» → «Состав платформы» → «Проверить файл копии». Сравните данные перед заменой.')
 }finally{ui.close()}
}
if(require.main===module)menu().catch(()=>{console.error('Восстановление остановлено. Проверьте копию, ключ и права на папку.');process.exitCode=1})
module.exports={initialize,vault,exportCopy,durable,read,safe,decode}
