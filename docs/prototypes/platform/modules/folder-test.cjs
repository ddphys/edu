'use strict'
const path=require('path'),fs=require('fs'),crypto=require('crypto'),{pathToFileURL}=require('url'),assert=require('node:assert/strict')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const url=pathToFileURL(path.resolve('index.html')).href
const dir=fs.mkdtempSync(path.resolve('tmp','folder-tests-'))
const files=()=>fs.readdirSync(dir).filter(n=>n.endsWith('.json'))
const safe=name=>{
 assert.match(name,/^ddphys-[0-9TZ.:-]+-[a-f0-9-]+\.json$/)
 return path.join(dir,name)
}
const verify=name=>{
 const file=JSON.parse(fs.readFileSync(safe(name),'utf8'))
 assert.equal(crypto.createHash('sha256').update(file.data).digest('hex'),file.sha256)
 return JSON.parse(file.data).rows
}
async function run(){
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(12000)
 try{
  await p.exposeFunction('testWrite',(name,raw)=>fs.writeFileSync(safe(name),raw,{flag:'wx'}))
  await p.exposeFunction('testRead',name=>fs.existsSync(safe(name))?fs.readFileSync(safe(name),'utf8'):'')
  await p.addInitScript(()=>{
   // The file picker and permission responses are simulated. All test bytes go to a fresh folder on D:.
   window.nativeAvailable=typeof window.showDirectoryPicker==='function'
   const set=window.setInterval.bind(window)
   window.setInterval=(fn,delay,...a)=>delay===600000?(window.tick=fn,0):set(fn,delay,...a)
   window.showDirectoryPicker=async()=>{
    if(window.cancelTest)throw new DOMException('','AbortError')
    return {name:'Тестовая папка',queryPermission:async()=>window.denyTest?'denied':'granted',getFileHandle:async name=>({
     getFile:async()=>{let raw=await window.testRead(name);return new Blob([window.breakTest&&raw?'broken':raw])},
     createWritable:async()=>{let value;return {write:async raw=>{value=raw},abort:async()=>{},close:async()=>window.testWrite(name,value)}}
    })}
   }
  })
  await p.goto(url);await p.waitForSelector('#role:enabled');await p.selectOption('#role','t1')
  const go=async key=>p.evaluate(k=>document.querySelector('#menu [data-open="'+k+'"]').click(),key)
  await go('config')
  const nativeAvailable=await p.evaluate(()=>nativeAvailable)
  await p.evaluate(()=>window.cancelTest=true);await p.click('#folderStart')
  await p.getByText('Выбор папки отменён.',{exact:true}).first().waitFor()
  assert.equal(files().length,0)
  await p.evaluate(()=>window.cancelTest=false);await p.click('#folderStart')
  await p.waitForSelector('#folderSave:enabled')
  assert.equal(files().length,1)
  const a=verify(files()[0])
  assert(a.some(x=>x.id==='work/public'))
  await p.evaluate(()=>window.tick())
  assert.equal(files().length,1)
  await p.locator('input[value=club]').uncheck()
  await p.waitForSelector('#folderSave:enabled')
  await p.evaluate(()=>window.tick())
  assert.equal(files().length,2)
  const r2=verify(files().sort().at(-1))
  assert.equal(r2.find(x=>x.id==='_config/modules').data.club,false)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
  await p.evaluate(()=>window.denyTest=true);await p.evaluate(()=>window.tick())
  await p.waitForSelector('#folderStart')
  assert.equal(files().length,2)
  await p.evaluate(()=>{window.denyTest=false;window.breakTest=true});await p.click('#folderStart')
  await p.locator('.folderStatus .loss').getByText(/не совпало/).waitFor()
  assert.equal(files().length,3)
  await p.evaluate(()=>window.breakTest=false);await p.click('#folderStart');await p.waitForSelector('#folderSave:enabled')
  await p.selectOption('#role','s1');await p.evaluate(()=>window.tick());assert.equal(files().length,4)
  await p.selectOption('#role','t1');await go('config');await p.waitForSelector('#folderStart')
  await p.click('#folderStart');await p.waitForSelector('#folderSave:enabled')
  await p.click('#folderStop');await p.evaluate(()=>window.tick());assert.equal(files().length,5)
  for(const name of files())verify(name)
  assert.deepEqual(errors,[])
  const result={nativeAvailable,usedPicker:'simulated',actualFiles:files().length,unchangedSkipped:true,permissionDenied:true,readbackMismatch:true,roleSwitchStops:true,stopButton:true}
  console.log(result);fs.writeFileSync('tmp/folder-results.json',JSON.stringify(result))
 }finally{
  await b.close()
  for(const name of files())fs.unlinkSync(safe(name))
  fs.rmdirSync(dir)
 }
}
run().catch(e=>{console.error(e.stack.slice(0,620));process.exitCode=1})
