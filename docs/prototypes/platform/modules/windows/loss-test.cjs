// Disposable fixtures only. Exercise an actual Chromium IDB + OPFS directory handle
// and bridge the staged bytes into an isolated drive fixture without desktop input.
const {chromium}=require(require('node:path').join(require('node:path').dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process')
const store=require('./store.cjs'),{pathToFileURL}=require('node:url')
const base=path.resolve(__dirname,'..'),parent=path.join(base,'tmp')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const id=crypto.randomUUID(),d=path.join(parent,'drive-'+id),c='C:\\ProgramData\\DDPHYS-Modules-Drill-'+id
const profile=path.join(d,'old'),out=path.join(d,'channel'),app=path.join(base,'index.html')
const states=[],problems=[]
const all=process.argv.includes('--all')
const {batch}=require('./drill14/scenarios.cjs')
const {assertCoverage}=require('./drill14/coverage.cjs')
function setup(){
 assert.match(d,/^D:\\Codex-work\\DDPHYS-Platform\\docs\\prototypes\\platform\\modules\\tmp\\drive-[a-f0-9-]+$/i)
 assert.match(c,/^C:\\ProgramData\\DDPHYS-Modules-Drill-[a-f0-9-]+$/)
 fs.mkdirSync(parent,{recursive:true});store.safe(parent,true);store.safe('C:\\ProgramData',true)
 assert(fs.statfsSync('C:\\').bavail*fs.statfsSync('C:\\').bsize>3.5*1024**3)
 fs.mkdirSync(d);fs.mkdirSync(out);fs.mkdirSync(c)
 store.initialize(c,out)
 for(const dir of [c,d])fs.writeFileSync(path.join(dir,'.temporary'),id,{flag:'wx'})
 fs.mkdirSync(path.join(c,'modules'))
 fs.copyFileSync(app,path.join(c,'modules/index.html'))
 fs.copyFileSync(path.join(__dirname,'store.cjs'),path.join(c,'store.cjs'))
 fs.copyFileSync('D:\\Codex-work\\DDPHYS-Backend-Runtime\\node_modules\\node-win-x64\\bin\\node.exe',path.join(c,'node.exe'))
}
function removeOnlyFixture(dir){
 assert(dir===d||dir===c);store.safe(dir,true)
 assert.equal(fs.readFileSync(path.join(dir,'.temporary'),'utf8'),id)
 for(const file of fs.readdirSync(dir,{withFileTypes:true,recursive:true}))assert(!file.isSymbolicLink())
 fs.rmSync(dir,{recursive:true,maxRetries:5,retryDelay:300})
 assert(!fs.existsSync(dir))
}
const open=async(_profile,file,role,width)=>{
 const ctx=await chromium.launchPersistentContext(_profile,{channel:'chrome',headless:true,offline:true,viewport:{width,height:900}})
 const p=ctx.pages()[0]
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>problems.push(e.message))
 p.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,130))})
 await p.goto(file.startsWith('http:')?file:pathToFileURL(file).href);await p.waitForSelector('#role:enabled')
 await p.selectOption('#role',role)
 return p
}
async function records(p){
 return p.evaluate(()=>new Promise((ok,fail)=>{
  const r=indexedDB.open('ddphys.studio.2026.v1')
  r.onsuccess=()=>{const db=r.result,q=db.transaction('records').objectStore('records').getAll()
   q.onsuccess=()=>{ok(q.result.filter(x=>x.id!=='_recovery'));db.close()};q.onerror=()=>fail(q.error)}
 }))
}
async function staged(p){
 let raw
 for(let i=0;i<80;i++){
  raw=await p.evaluate(async()=>{
   if(!document.querySelector('#desktopBadge')?.textContent.includes('Записано на D'))return null
   try{
    const h=await navigator.storage.getDirectory(),id=await (await (await h.getFileHandle('writer.txt')).getFile()).text()
    const file=await (await h.getFileHandle('current-'+id+'.json')).getFile()
    return await file.text()
   }catch{return null}
  })
  if(raw&&JSON.stringify(JSON.parse(JSON.parse(raw).data).rows)===JSON.stringify(await records(p)))break
  raw=null;await p.waitForTimeout(130)
 }
 assert(raw,'no consistent staged file')
 const owner=await p.evaluate(async()=>await (await (await (await navigator.storage.getDirectory()).getFileHandle('writer.txt')).getFile()).text())
 assert.match(owner,/^[a-f0-9-]{36}$/)
 store.durable(path.join(out,'current-'+owner+'.json'),raw,true)
 store.durable(path.join(out,'writer.txt'),owner,true)
 return raw
}
const go=(p,id)=>p.evaluate(id=>document.querySelector('#menu [data-open="'+id+'"]').click(),id)
const role=(p,id)=>p.selectOption('#role',id)
const act=(p,n)=>p.locator('[data-do="'+n+'"]').first().click()
const option=(p,n,v)=>p.locator('[name="'+n+'"]').first().selectOption(v)
const attach=async(p,txt)=>{
 const png=await p.evaluate(txt=>{const c=document.createElement('canvas');c.width=320;c.height=120;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,320,120);g.fillStyle='#102040';g.font='24px serif';g.fillText(txt,32,40);return c.toDataURL().split(',')[1]},txt)
 await p.setInputFiles('[name=photo]',{name:'solution.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 await p.waitForSelector('[data-preview] img');await p.fill('[name=written]',txt)
 await act(p,'send')
 await p.waitForSelector('[name=photo]',{state:'detached'})
 await staged(p)
}
async function run(){
 setup()
 const channel=fs.readFileSync(path.join(out,'channel.json'),'utf8')
 // Chrome blocks OPFS on file://. Route one test-only origin in the isolated
 // offline context. No HTTP listener or connection to a real local service.
 const p=await open(profile,app,'t1',390)
 await p.route('http://localhost:47011/**',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',path:app}))
 await p.goto('http://localhost:47011/modules/index.html')
 await p.waitForSelector('#role:enabled');await p.selectOption('#role','t1')
 let wanted,task,original,totals,saved,full
 try{
  await go(p,'config')
  await p.evaluate(async channel=>{
   const dir=await navigator.storage.getDirectory()
   const f=await dir.getFileHandle('channel.json',{create:true}),w=await f.createWritable()
   await w.write(channel);await w.close()
   window.showDirectoryPicker=async()=>dir
  },channel)
  await p.click('#desktopConnect')
  await p.waitForFunction(()=>document.querySelector('#desktopState').textContent.includes('переданы')||document.querySelector('#desktopState').classList.contains('copy-alert'))
  const status=await p.innerText('#desktopState')
  assert.match(status,/переданы/)
  assert((await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))<=1)
  await staged(p)
  await p.reload();await p.waitForSelector('#role:enabled')
  await staged(p)
  states.push('IDB handle persisted across reload')
  await go(p,'work')
  await p.locator('[name=problem]').evaluate(n=>n.closest('details').open=true)
  await option(p,'problem','throw-time');await act(p,'assign')
  await p.waitForFunction(()=>document.querySelector('[name=task] option').value!=='work-tower')
  task=await p.locator('[name=task] option').first().getAttribute('value')
  await staged(p)
  for(const student of ['s1','s2']){
   await role(p,student);await go(p,'work');await option(p,'task',task)
   await p.fill('[name=value]','2');await act(p,'check')
   await p.getByText(/Верно.*10 XP/).first().waitFor()
   await attach(p,'Решение '+student)
  }
  for(const pass of [1,2]){
   await role(p,'t1');await go(p,'work');await option(p,'task',task);await option(p,'student','s1')
   await p.locator('[name=score][value="'+(pass===1?1:3)+'"]').check({force:true})
   await p.fill('[name=comment]',pass===1?'Укажи единицы':'Подтверждено')
   await act(p,pass===1?'return':'grade')
   await p.waitForFunction(()=>!document.querySelector('main [inert]'))
   for(let i=0;i<50;i++){
    if((await records(p)).find(r=>r.id==='work/home:s1')?.data.grades?.length===pass)break
    await p.waitForTimeout(100)
   }
   await staged(p)
   if(pass===1){
    await role(p,'s1');await go(p,'work');await option(p,'task',task);await attach(p,'Исправлено · 2 с')
   }
  }
  original=await staged(p)
  const rows=await records(p),record=k=>rows.find(x=>x.id===k).data
  const work=['s1','s2'].map(n=>record('work/'+n))
  const papers=work.flatMap(x=>x.papers[task])
  totals={versions:papers.length,photos:papers.filter(x=>x.photo).length,pending:papers.filter(x=>!x.review).length,grades:record('work/home:s1').grades.length,xp:work.map(s=>s.progress['throw-time'].xp)}
  assert.deepEqual(totals,{versions:3,photos:3,pending:1,grades:2,xp:[10,10]})
  wanted=hash(JSON.stringify(rows))
  states.push('photos, queue, correction, XP staged')
  if(all){
   await p.setViewportSize({width:1440,height:960})
   saved=await batch(p,'seed')
   original=await staged(p)
   const changed=await records(p)
   wanted=hash(JSON.stringify(changed))
   full=assertCoverage(changed)
   for(const key of Object.keys(full.modules)){
    const data=arr=>arr.filter(r=>r.id.startsWith(key==='lab'?'_events/lab/':key+'/')).map(r=>[r.id,r.data])
    assert.notDeepEqual(data(changed),data(rows),'No change in '+key)
   }
   assert.deepEqual(full.work,{xp:20,photos:4,grades:3,reviews:3})
   for(const key of Object.keys(full.modules)){
    const partial=changed.filter(r=>!r.id.startsWith(key==='lab'?'_events/lab/':key+'/'))
    assert.throws(()=>assertCoverage(partial),/Missing modules/)
   }
   states.push('14 simulated single-module omissions detected')
   states.push('14 distinct sets of changes saved by the UI')
  }
  // The real profile is never involved. Remove ONLY the disposable main
  // IndexedDB, leaving its separate directory permission DB alive.
  await p.route('http://localhost:47011/empty',r=>r.fulfill({contentType:'text/html',body:'<html lang="ru"></html>'}))
  await p.goto('http://localhost:47011/empty')
  await p.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.deleteDatabase('ddphys.studio.2026.v1')
   req.onsuccess=()=>resolve();req.onerror=()=>reject(req.error)
  }))
  await p.goto('http://localhost:47011/modules/index.html')
  await p.waitForSelector('#role:enabled');await role(p,'t1');await go(p,'config')
  assert.equal(await p.evaluate(()=>localStorage.getItem('ddphys.windows.link.1')),null)
  await p.evaluate(()=>window.showDirectoryPicker=()=>navigator.storage.getDirectory())
  const untouched=async()=>await p.evaluate(async()=>{
   const dir=await navigator.storage.getDirectory()
   const n=(await Array.fromAsync(dir.keys())).find(name=>name.startsWith('current-'))
   return (await (await dir.getFileHandle(n)).getFile()).text()
  })
  await p.click('#desktopConnect')
  await p.locator('#desktopState').filter({hasText:/другой базой/}).waitFor()
  assert.equal(await untouched(),original)
  await p.evaluate(async()=>(await navigator.storage.getDirectory()).removeEntry('writer.txt'))
  await p.click('#desktopConnect')
  await p.locator('#desktopState').filter({hasText:/другой базой/}).waitFor()
  assert.equal(await untouched(),original)
  states.push('empty re-created DB and missing writer cannot overwrite staged copy')
 }catch(e){console.log('Context',p.url(),await p.textContent('#desktopBadge').catch(()=>''),await p.evaluate(async()=>Array.fromAsync((await navigator.storage.getDirectory()).keys())).catch(()=>''));throw e}
 finally{await p.context().close()}
 const v=store.vault(c)
 assert.equal(v.inspect().length,0)
 const copy=v.capture(out)
 assert.equal(copy.status,'created')
 assert.equal(v.capture(out).status,'verified')
 assert.equal(hash(v.restore(copy.name).raw),hash(original))
 states.push('copy created after Chrome exit')
 removeOnlyFixture(d)
 assert(!fs.existsSync(profile)&&!fs.existsSync(out))
 const corrupt='modules-'+(Date.now()+9999)+'-'+crypto.randomBytes(12).toString('hex')+'.ddm'
 fs.writeFileSync(path.join(c,'archives',corrupt),Buffer.from('DDMODULE'),{flag:'wx'})
 fs.mkdirSync(path.join(c,'clean'))
 const script="const v=require('./store.cjs').vault(process.cwd()),a=v.inspect();if(a.length!==2||a[0].ok||!a[1].ok||process.permission.has('fs.read','D:/'))throw Error('isolation');console.log(v.restore(a[1].name).fingerprint)"
 const r=spawnSync(path.join(c,'node.exe'),['--permission','--allow-fs-read='+c,'--allow-fs-write='+c,'-e',script],{
   cwd:c,encoding:'utf8',windowsHide:true,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:path.join(c,'clean'),TEMP:c,TMP:c,PATH:path.join(process.env.SystemRoot,'System32')}
 })
 assert.equal(r.status,0,r.stderr?.slice(0,300))
 assert.equal(r.stdout.trim(),wanted)
 // Node's permission mode disables fsync. The read-only recovery proof above
 // is restricted to C. Exercise the normal durable export separately.
 const e=spawnSync(path.join(c,'node.exe'),['-e',"const v=require('./store.cjs');console.log(v.exportCopy(process.cwd(),v.vault(process.cwd()).inspect().find(a=>a.ok).name))"],{
  cwd:c,encoding:'utf8',windowsHide:true,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:path.join(c,'clean'),TEMP:c,TMP:c,PATH:path.join(process.env.SystemRoot,'System32')}
 })
 assert.equal(e.status,0,e.stderr?.slice(0,200))
 const exported=e.stdout.trim()
 assert.equal(path.dirname(exported),c)
 const offline=JSON.parse(JSON.parse(fs.readFileSync(exported,'utf8')).data).rows
 assert.equal(hash(JSON.stringify(offline)),wanted)
 if(all){
  assert.deepEqual(assertCoverage(offline),full)
  const checked=v.audit()
  assert.deepEqual([checked.good,checked.bad,checked.state,checked.covered],[1,1,'degraded',14])
  assert.deepEqual(checked.counts,Object.fromEntries(Object.entries(full.modules).map(([key,m])=>[key,m.count])))
  const cli=spawnSync(path.join(c,'node.exe'),['--permission','--allow-fs-read='+c,'store.cjs','--audit'],{
    cwd:c,encoding:'utf8',windowsHide:true,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:path.join(c,'clean'),TEMP:c,TMP:c,PATH:path.join(process.env.SystemRoot,'System32')}
  })
  assert.equal(cli.status,1)
  assert.match(cli.stdout,/Модулей с записями · 14 из 14/)
  assert.match(cli.stdout,/Повреждено · 1/)
  assert.doesNotMatch(cli.stdout,/\.ddm|\.json|data:image|Р-14|home:s1/)
  states.push('offline audit reports one damaged copy and one verified fallback with 14 modules')
  states.push('all module digests and work counters verified before launching a new browser')
 }
 states.push('D fixture and old profile removed, C-only recovery passed with corrupt newer generation')
 const q=await open(path.join(c,'newBrowser'),path.join(c,'modules/index.html'),'t1',1440)
 try{
  await go(q,'config');await q.setInputFiles('#choose',exported)
  const offer=q.waitForEvent('download')
  await q.click('#applyCopy');await offer
  await q.waitForSelector('#undoPreview')
  assert.equal(hash(JSON.stringify(await records(q))),wanted)
  await role(q,'s1');await go(q,'work');await option(q,'task',task)
  await q.getByText(/Подтверждено/).first().waitFor()
  await q.getByText(/Верно.*10 XP/).first().waitFor()
  await role(q,'t1')
  if(all){await go(q,'work');await option(q,'task',task);await option(q,'student','s2')}
  else await q.locator('.lead-go').click()
  assert.equal(await q.inputValue('[name=student]'),'s2')
  await q.waitForSelector('[name=score]')
  if(all){
   await batch(q,'verify',saved)
   states.push('14 module scenarios verified on a new profile')
  }
  assert.deepEqual(problems,[])
  states.push('new browser restored identical rows and resumed queue')
 }finally{await q.context().close()}
 removeOnlyFixture(c)
 const result={states,totals,problems,full,app:hash(fs.readFileSync(app)),completed:new Date().toISOString()}
 fs.writeFileSync(path.join(parent,all?'drive-loss14.json':'drive-loss.json'),JSON.stringify(result,null,2))
 console.log(states,totals,full?.work,problems)
}
run().catch(e=>{
 console.error(states,problems,e.stack.slice(0,740),id);process.exitCode=1
 for(const dir of [d,c]){
  if(fs.existsSync(dir)&&fs.existsSync(path.join(dir,'.temporary')))removeOnlyFixture(dir)
 }
})
