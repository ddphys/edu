'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
fs.mkdirSync('tmp',{recursive:true})
const url=pathToFileURL(path.resolve('index.html')).href
const issues=[]
async function run(){
 const b=await chromium.launch({channel:'chrome',headless:true})
 const open=async (ctx,id,w=1440)=>{
  const p=await ctx.newPage()
  p.setDefaultTimeout(9000);await p.setViewportSize({width:w,height:880})
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  p.on('pageerror',e=>issues.push(e.message))
  await p.goto(url);await p.waitForSelector('#role:enabled');await p.selectOption('#role',id)
  return p
 }
 const go=(p,id)=>p.evaluate(id=>document.querySelector('#menu [data-open="'+id+'"]').click(),id)
 const view=async(p,id)=>{await p.waitForSelector('[data-module="'+id+'"]',{state:'attached'})}
 const narrow=async p=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
 const wait=async(p,t)=>p.getByText(t).first().waitFor({state:'visible'})
 const rows=p=>p.evaluate(async()=>new Promise((yes,no)=>{
   const req=indexedDB.open('ddphys.studio.2026.v1')
   req.onsuccess=()=>{const db=req.result,q=db.transaction('records').objectStore('records').getAll()
    q.onsuccess=()=>{yes(q.result.filter(x=>x.id!=='_recovery'));db.close()};q.onerror=()=>no(q.error)}
 }))
 const file=raw=>({name:'snapshot.json',mimeType:'application/json',buffer:Buffer.from(raw)})
 const choose=async(p,raw)=>{await p.setInputFiles('#choose',file(raw))}
 const download=async(p,key)=>{
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click(key)])
  const result=fs.readFileSync(await dl.path(),'utf8')
  assert.equal(await dl.failure(),null)
  return result
 }
 try{
  const ctx=await b.newContext(),s=await open(ctx,'s1',390),t=await open(ctx,'t1')
  await go(t,'config')
  const initial=await download(t,'#backup')
  const start=JSON.parse(JSON.parse(initial).data).rows
  await choose(t,initial)
  await t.waitForSelector('#applyCopy')
  await s.click('.lead-go')
  await view(s,'work')
  const txt='Запись до сдачи. Ускорение направлено вниз.'
  await s.fill('[name=written]',txt)
  await s.click('[data-do=sample]')
  await s.waitForSelector('[data-preview] img')
  await wait(s,/Черновик сохранён/)
  await s.reload()
  await s.waitForSelector('[data-preview] img')
  assert.equal(await s.inputValue('[name=written]'),txt)
  await go(s,'home')
  await wait(s,/Продолжить решение/)
  await s.click('.lead-go');await s.waitForSelector('[data-preview] img')
  assert.equal(await s.inputValue('[name=written]'),txt)
  await t.click('#applyCopy')
  await wait(t,/База не заменена/)
  const draft=await rows(s)
  assert.ok(draft.find(x=>x.id==='work/self:s1')?.data.drafts['work-tower'].photo)
  await go(t,'work')
  assert(!(await t.locator('main').innerText()).includes(txt))
  await s.click('[data-do=send]')
  await s.waitForSelector('[name=photo]',{state:'detached'})
  await go(s,'home')
  await s.click('[data-filter=pending]')
  await s.click('.today-task')
  await s.goBack();await view(s,'home')
  assert.equal(await s.locator('[data-filter=pending]').getAttribute('aria-pressed'),'true')
  await go(t,'home')
  await wait(t,'Проверить решение')
  await t.click('.lead-go');await t.waitForSelector('[name=score]')
  await t.locator('[name=score][value="3"]').check({force:true})
  await t.fill('[name=comment]','Сохранено вместе с проверкой')
  await t.click('[data-do=grade]')
  await wait(s,/Сохранено вместе с проверкой/)
  await go(t,'config')
  const latest=await download(t,'#backup'),good=JSON.parse(JSON.parse(latest).data).rows
  assert.equal(good.find(x=>x.id==='work/home:s1').data.grades.length,1)
  assert(!good.find(x=>x.id==='work/self:s1').data.drafts['work-tower'])
  const broken=latest.replace('Сохранено вместе','Исправлено вместе')
  assert.notEqual(broken,latest)
  await choose(t,broken)
  await wait(t,/Копия повреждена/)
  assert.deepEqual(await rows(t),good)
  await choose(t,initial);await t.waitForSelector('.loss')
  await t.setViewportSize({width:390,height:844});await t.click('#theme');await narrow(t)
  await t.locator('#preview').screenshot({path:'tmp/preview.png'})
  const old=await download(t,'#applyCopy')
  assert.deepEqual(JSON.parse(JSON.parse(old).data).rows,good)
  await t.waitForSelector('#undoPreview')
  assert.deepEqual(await rows(t),start)
  await t.click('#undoPreview')
  await t.waitForSelector('#applyCopy')
  await download(t,'#applyCopy')
  await t.waitForSelector('#applyCopy',{state:'detached'})
  assert.deepEqual(await rows(t),good)
  const fresh=await b.newContext()
  const teacher=await open(fresh,'t1',390);await go(teacher,'config')
  await choose(teacher,latest);await teacher.waitForSelector('#applyCopy');await narrow(teacher)
  await download(teacher,'#applyCopy')
  await teacher.waitForSelector('#undoPreview')
  assert.deepEqual(await rows(teacher),good)
  await go(teacher,'work');await wait(teacher,'Сохранено вместе с проверкой')
  assert.equal(await teacher.locator('.wk-ink').count()>0,true)
  assert.deepEqual(issues,[])
  const result={draft:'photo + explanation',separate:true,back:'pending',staleRestore:'rejected',malformed:'rejected',undo:'all rows',newProfile:'all rows',rows:good.length}
  fs.writeFileSync('tmp/recovery-results.json',JSON.stringify(result));console.log(result)
 }catch(e){console.log(issues.slice(0,2));throw e}finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1})
