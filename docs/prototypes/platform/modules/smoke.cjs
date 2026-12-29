require('node:fs').mkdirSync('tmp',{recursive:true});
const path=require('path'),fs=require('fs'),{pathToFileURL}=require('url')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const url=pathToFileURL(path.join(__dirname,'index.html')).href
async function smoke(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage()
 const errs=[],results=[]
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>errs.push(e.stack?.slice(0,360)||e.message))
 page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,250))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errs.push(r.url().slice(0,142))})
 await page.goto(url)
 await page.locator('#menu button').first().waitFor()
 for(const width of [1440,390,390,1440]){
   await page.setViewportSize({width,height:width===1440?930:844})
   for (const role of ['s1','t1','a1','p1']){
    await page.selectOption('#role',role)
    const keys=await page.locator('#menu [data-open]').evaluateAll(a=>a.map(x=>x.dataset.open))
    for(const key of keys){
      await page.evaluate(k=>document.querySelector('#menu [data-open="'+k+'"]').click(),key)
      await page.waitForTimeout(60)
      const r=await page.evaluate(()=>{
       const root=document.querySelector('#workspace [data-module]'),text=root.innerText
       const clipping=[...root.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>innerWidth+3&&x.offsetWidth).slice(0,4).map(el=>[el.tagName,el.className?.baseVal||el.className,Math.round(el.getBoundingClientRect().right)])
       return {k:root.dataset.module,wide:document.documentElement.scrollWidth-innerWidth,text:text.length,buttons:[...root.querySelectorAll('button')].slice(0,13).map(el=>el.innerText.slice(0,30)),clipping}
      })
      if(r.k!==key||r.wide>1||r.text<8)errs.push([width,role,key,r.wide,r.text,r.clipping])
      results.push({width,role,...r})
      if((role==='s1'&&['home','sheets','steps','work','space'].includes(key))||(role==='t1'&&['config','work'].includes(key)))await page.screenshot({path:'tmp/'+role+'-'+key+'-'+width+'.jpg',quality:78})
    }
   }
   await page.click('#theme')
 }
 await browser.close()
 fs.writeFileSync('tmp/smoke.json',JSON.stringify({results,errs},null,1))
 console.log('screens',results.length,'errors',errs.length,JSON.stringify(errs.slice(0,10)).slice(0,1500))
}
smoke().catch(e=>{console.error(e);process.exit(1)})
