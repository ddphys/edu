import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from '../../formuly/node_modules/playwright/index.mjs'
import {start} from '../server.mjs'
import {sections} from '../web/sections.mjs'

test('all sections open on a disposable host, across layouts and roles',async()=>{
  const app=await start({path:':memory:'})
  let browser
  try{
    browser=await chromium.launch({channel:'chrome',headless:true})
    const page=await browser.newPage({viewport:{width:1310,height:880},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))})
    page.on('response',r=>{if(r.status()>=400)errors.push(new URL(r.url()).pathname)})
    page.setDefaultTimeout(7500)
    await page.goto(app.url)
    await page.waitForSelector('#frame')
    const seen=new Set()
    for(const role of ['teacher','student']){
      if(role==='student')await page.locator('#switcher').click()
      const available=sections.filter(s=>[role,'owner','all'].includes(s.role))
      for(const {slug} of available){
        await page.locator('a[data-page="'+slug+'"]').click()
        const panel=page.locator('#content > .'+slug+':not([aria-busy])')
        await panel.waitFor()
        assert.ok((await panel.innerText()).trim().length>=24,slug)
        await page.evaluate(()=>document.fonts.ready)
        await page.waitForFunction(id=>document.getElementById('css-'+id)?.sheet!=null,slug)
        for(const width of [1310,320]){
          await page.setViewportSize({width,height:880})
          await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
          assert.ok(overflow<=1,slug+' at '+width+' overflows by '+overflow+' pixels')
        }
        await page.setViewportSize({width:1310,height:880})
        seen.add(slug)
      }
      await page.locator('#theme').click()
    }
    assert.equal(seen.size,sections.length)
    assert.deepEqual(errors,[])
  }finally{
    await browser?.close()
    await app.close()
  }
})