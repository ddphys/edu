require('node:fs').mkdirSync('tmp',{recursive:true});
const path=require('path'),fs=require('fs'),assert=require('assert/strict'),{pathToFileURL}=require('url')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const url=pathToFileURL(path.resolve('index.html')).href
async function run(){
 const b=await chromium.launch({channel:'chrome',headless:true}),issues=[]
 try{
 const ctx=await b.newContext(),p=await ctx.newPage(),child=await ctx.newPage()
 for(const t of [p,child]){t.on('pageerror',e=>issues.push(e.message));t.setDefaultTimeout(14000);await t.goto(url);await t.waitForSelector('#role:enabled')}
 const go=(t,key)=>t.evaluate(k=>document.querySelector('#menu [data-open="'+k+'"]').click(),key)
 await child.selectOption('#role','s4');await child.goto(url+'#study');await child.reload()
 await child.getByText('Кабинет пока закрыт').waitFor()
 assert.equal(await child.locator('#menu [data-open=study]').count(),0)
 await p.selectOption('#role','p4');await go(p,'family')
 await p.click('[data-family=grant]')
 await child.waitForSelector('#menu [data-open=study]',{state:'attached'})
 await go(child,'sheets')
 const svg=child.locator('svg[data-draw]').first();await svg.waitFor()
 await svg.scrollIntoViewIfNeeded();const rect=await svg.boundingBox();await child.mouse.move(rect.x+48,rect.y+130);await child.mouse.down();await child.mouse.move(rect.x+165,rect.y+154,{steps:6});await child.mouse.up()
 const read=()=>new Promise(ok=>{const r=indexedDB.open('ddphys.studio.2026.v1');r.onsuccess=()=>{const db=r.result,q=db.transaction('records').objectStore('records').get('sheets/s4');q.onsuccess=()=>{ok(q.result?.data);db.close()}}})
 await child.waitForFunction(read)
 const before=await child.evaluate(read)
 await p.click('[data-family=confirm]');await p.click('[data-family=withdraw]')
 await child.getByText('Кабинет пока закрыт').waitFor()
 await child.reload()
 await child.getByText('Кабинет пока закрыт').waitFor()
 assert.equal(await child.locator('svg[data-draw]').count(),0)
 await p.click('[data-family=grant]')
 await child.waitForSelector('#menu [data-open=study]',{state:'attached'})
 assert.deepEqual(await child.evaluate(read),before)
 await go(child,'sheets');await svg.waitFor()
 const report={beforeConsent:'closed',grant:'open',ink:'stored',withdrawal:'closed on active page and reload',regrant:'identical work',issues}
 console.log(report);fs.writeFileSync('tmp/consent.json',JSON.stringify(report))
 }finally{await b.close()}
}
run().catch(e=>{console.log(e.message.slice(0,390));process.exitCode=1})
