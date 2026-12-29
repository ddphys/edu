require('node:fs').mkdirSync('tmp',{recursive:true});
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const url=pathToFileURL(path.resolve('index.html')).href
async function check(){
const b=await chromium.launch({channel:'chrome',headless:true}),stats=[],err=[]
try{
for(let width of [1440,390])for(let mode of ['light','dark']){
const c=await b.newContext({viewport:{width,height:width===390?844:940}}),student=await c.newPage(),teacher=await c.newPage()
const open=async(p,role)=>{p.setDefaultTimeout(12000);p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error')err.push(m.text().slice(0,160))});await p.goto(url);await p.locator('#menu button').first().waitFor({state:'attached'});if(await p.locator('html').getAttribute('data-theme')!==mode)await p.click('#theme');await p.selectOption('#role',role);await nav(p,'work')}
const nav=(p,key)=>p.evaluate(k=>document.querySelector('#menu [data-open="'+k+'"]').click(),key)
const act=(p,a)=>p.locator('[data-do="'+a+'"]').first().click()
const field=(p,n)=>p.locator('[name="'+n+'"]').first()
const reload=async p=>{await p.reload();await p.waitForSelector('[name=task]')}
const refresh=async p=>{await p.waitForSelector('[data-do=refresh]');await act(p,'refresh')}
const snap=async(p,label)=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+label);if(width===390&&mode==='dark')await p.screenshot({path:'tmp/'+label+'.jpg',quality:75,fullPage:true})}
try{
 await open(student,'s1');await open(teacher,'t1')
 await field(teacher,'problem').evaluate(e=>e.closest('details').open=true)
 await field(teacher,'problem').selectOption('throw-time');await act(teacher,'assign')
 await refresh(student)
 const id=await student.locator('[name=task] option').first().getAttribute('value')
 assert(id&&id!=='work-tower','assigned id '+id)
 await field(student,'task').selectOption(id)
 await field(student,'value').fill('2');await act(student,'check')
 await student.getByText(/Верно.*10 XP/).first().waitFor()
 await snap(student,'correct')
 const png=await student.evaluate(()=>{let c=document.createElement('canvas');c.width=600;c.height=340;let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='#103982';g.font='28px serif';g.fillText('Решение • пример',40,70);g.fillText('t = 2 с',50,170);return c.toDataURL().split(',')[1]})
 const send=async()=>{await field(student,'photo').setInputFiles({name:'solution.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await student.waitForSelector('[data-preview] img');await act(student,'send');await student.getByText(/На проверке/).first().waitFor({state:'attached'})}
 await send()
 await reload(teacher);await field(teacher,'task').selectOption(id);await field(teacher,'student').selectOption('s1')
 await teacher.locator('[name=score][value="1"]').check({force:true});await field(teacher,'comment').fill('Покажи подстановку')
 const ink=teacher.locator('[data-draw]').first();await ink.scrollIntoViewIfNeeded()
 const box=await ink.boundingBox()
 await teacher.mouse.move(box.x+box.width*.2,box.y+box.height*.5);await teacher.mouse.down();await teacher.mouse.move(box.x+box.width*.6,box.y+box.height*.5,{steps:9});await teacher.mouse.up()
 await snap(teacher,'review')
 await act(teacher,'return')
 await refresh(student);await student.getByText(/Покажи подстановку/).first().waitFor()
 await field(student,'written').fill('Подставил начальную скорость и ускорение. Время полёта 2 с.')
 await send()
 await refresh(teacher);await teacher.locator('[name=score][value="3"]').check({force:true});await field(teacher,'comment').fill('Теперь всё верно')
 await act(teacher,'grade')
 await refresh(student);await reload(student);await field(student,'task').selectOption(id)
 await student.getByText(/Теперь всё верно/).first().waitFor()
 await student.getByText(/Верно.*10 XP/).first().waitFor()
 await snap(student,'returned')
 const rows=await student.evaluate(()=>new Promise(ok=>{const r=indexedDB.open('ddphys.studio.2026.v1');r.onsuccess=()=>{const q=r.result.transaction('records').objectStore('records').getAll();q.onsuccess=()=>ok(q.result.map(x=>[x.id,x.data.grades?.length]))}}))
 assert.equal(rows.find(x=>x[0]==='work/home:s1')[1],2)
 await nav(teacher,'config');await teacher.locator('[value=work]').uncheck();await student.waitForSelector('[data-module=home]');await teacher.locator('[value=work]').check()
 await reload(student);await field(student,'task').selectOption(id);await student.getByText(/Теперь всё верно/).first().waitFor()
 stats.push({width,mode,history:2,xp:10})
}catch(e){console.log('failed',e.message.slice(0,350),await student.locator('main').innerText().then(s=>s.slice(-390)),await teacher.locator('main').innerText().then(s=>s.slice(-270)));throw e}
finally{await c.close()}
}
}finally{await b.close();console.log(JSON.stringify({stats,err}).slice(0,520));fs.writeFileSync('tmp/journey.json',JSON.stringify({stats,err}))}
}
check().catch(e=>{console.log(e.message.slice(0,250));process.exitCode=1})
