const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const url=pathToFileURL(path.resolve(__dirname,'index.html')).href
const out={runs:[],errors:[]}
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  for(const width of [1440,390])for(const theme of ['light','dark']){
   const ctx=await browser.newContext({viewport:{width,height:width===390?844:950}})
   const open=async role=>{
    const p=await ctx.newPage()
    p.setDefaultTimeout(4800)
    p.on('pageerror',e=>out.errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')out.errors.push(m.text())})
    await p.goto(url)
    await p.waitForSelector('#role:enabled')
    await p.selectOption('#role',role)
    if(await p.locator('html').getAttribute('data-theme')!==theme)await p.click('#theme')
    return p
   }
   const t=await open('t1'),s=await open('s2')
   const go=async(p,id)=>{
    if(!await p.locator('#menu').isVisible())await p.click('#expand')
    await p.click('#menu [data-open="'+id+'"]')
   }
   const check=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await go(s,'sheets')
   await s.click('#workspace [data-i="1"]')
   await s.click('#workspace [data-act="help"]')
   await t.locator('.lead h2').filter({hasText:'Ученик 02 просит помощи'}).waitFor()
   await check(t)
   await t.click('.lead button')
   await t.waitForSelector('#workspace [data-i="1"][aria-pressed=true]')
   await t.click('#workspace [data-act="help"]')
   await s.waitForSelector('#workspace [data-act="help"][aria-pressed=false]')
   await t.goBack()
   await t.waitForSelector('.lead')
   assert(!await t.getByText('Ученик 02 просит помощи').count())
   const edit=async()=>{
    await go(t,'desk')
    await t.locator('#workspace button').filter({hasText:'Семьи'}).first().click()
    return t.locator('[data-form=contact] textarea[name=note]')
   }
   const note=await edit(), secret='Пробное занятие · '+width+' · '+theme
   await note.fill(secret)
   await t.locator('[data-draft]').filter({hasText:'Личный черновик сохранён'}).waitFor()
   await check(t)
   await t.reload()
   await t.waitForSelector('#role:enabled')
   assert.equal(await (await edit()).inputValue(),secret)
   let warning=''
   t.once('dialog',async d=>{warning=d.message();await d.dismiss()})
   await t.evaluate(()=>{
    const box=document.querySelector('[data-form=contact] textarea[name=note]')
    box.value+='.'
    box.dispatchEvent(new Event('input',{bubbles:true}))
    const picker=document.querySelector('#role')
    picker.value='a1';picker.dispatchEvent(new Event('change',{bubbles:true}))
   })
   assert.match(warning,/Всё равно выйти/)
   assert.equal(await t.inputValue('#role'),'t1')
   await t.locator('[data-draft]').filter({hasText:'Личный черновик сохранён'}).waitFor()
   await t.selectOption('#role','a1')
   await go(t,'desk')
   assert(await t.evaluate(text=>![document.body.innerText,...Array.from(document.querySelectorAll('textarea,input'),n=>n.value)].some(x=>x.includes(text)),secret))
   await t.selectOption('#role','t1')
   assert.equal(await (await edit()).inputValue(),secret+'.')
   await check(t)
   out.runs.push({width,theme,liveHelp:true,privateDraft:true,cancelRoleSwitch:true})
   await ctx.close()
  }
  assert.deepEqual(out.errors,[])
 }finally{
  await browser.close()
  fs.mkdirSync(path.join(__dirname,'tmp'),{recursive:true})
  fs.writeFileSync(path.join(__dirname,'tmp/classroom-results.json'),JSON.stringify(out,null,2))
  console.log(out.runs.length,'classroom flows',out.errors)
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
