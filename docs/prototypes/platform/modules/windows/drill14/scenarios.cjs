'use strict'
const assert=require('node:assert/strict')
const ids=require('../../departments.json').map(item=>item[0])
async function batch(page,phase,saved={},options={}) {
 const role=async id=>{
  await page.selectOption('#role',id)
  assert.equal(await page.inputValue('#role'),id)
  if(!await page.locator('[data-module=home]').count())await page.click('#brand')
 }
 const go=async id=>{
  await page.evaluate(id=>document.querySelector('#menu [data-open="'+id+'"]').click(),id)
  await page.locator('[data-module="'+id+'"]').first().waitFor({state:'attached'})
 }
 for(const id of ids){
  const suite=require('./'+id+'.cjs')
  try{
   const data=await suite[phase]({page,role,go,assert,saved:saved[id]})
   if(phase==='seed')saved[id]=data
   console.log(phase+' '+id+' PASS')
  }catch(e){
   console.error(phase,id,e.stack.slice(0,530))
   if(!options.preflight)throw e
   process.exitCode=1
   await page.reload();await page.waitForSelector('#role:enabled')
  }
 }
 return saved
}
module.exports={batch}
if(require.main===module){
 const path=require('node:path'),{chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
 ;(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true})
  try{
   const p=await b.newPage({offline:true,viewport:{width:1440,height:960}})
   p.setDefaultTimeout(5500);p.on('pageerror',e=>{console.error(e.message);process.exitCode=1})
   await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../../index.html')).href)
   await p.waitForSelector('#role:enabled')
   const s=await batch(p,'seed',{},{preflight:true})
   await p.reload();await batch(p,'verify',s,{preflight:true})
  }finally{await b.close()}
 })().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
}
