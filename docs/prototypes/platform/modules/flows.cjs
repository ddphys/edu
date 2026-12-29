require('node:fs').mkdirSync('tmp',{recursive:true});
const path=require('path'),fs=require('fs'),assert=require('assert/strict'),{pathToFileURL}=require('url')
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright'))
const url=pathToFileURL(path.resolve('index.html')).href
async function check(){
const b=await chromium.launch({channel:'chrome',headless:true}),report={checks:0,issues:[]}
try{
 for(const w of [1440,390]){
 const p=await b.newPage()
 const bad=err=>report.issues.push(String(err).slice(0,200))
 p.on('pageerror',bad);p.on('console',m=>{if(m.type()==='error')bad(m.text())})
 p.setDefaultTimeout(3200)
 const goto=async k=>p.evaluate(k=>document.querySelector('#menu [data-open="'+k+'"]').click(),k)
 await p.setViewportSize({width:w,height:w===390?844:960})
 await p.goto(url);await p.waitForSelector('#role:enabled')
 if(w===390)await p.click('#theme')
 for(const [who,key,names] of [
 ['s1','sheets',['№2','Ластик','Ручка','Нужна помощь']],
 ['s1','steps',['Тяга тележки','Ток в цепи']],
 ['s1','space',['Призма','Куб','Исходный вид']],
 ['s1','study',['Карточки','Ошибки','Конспект']],
 ['s1','lab',['Калькулятор','Формулы','Опыты','Проверка · 10']],
 ['s1','club',['Пять замков','Город','Награды','Босс недели']],
 ['s1','exam',['Диагностика']],
 ['s1','skills',['Ускорение']],
 ['s1','office',['Консультации','Пропуски']],
 ['t1','office',['Ученики и группы','Консультации','Пропуски']],
 ['t1','desk',['Семьи','Поручения','Журнал']],
 ['t1','ledger',['Начислить','Сверить за месяц']],
 ['p1','family',['Месяц','Неделя']],
 ['s1','inbox',['Объявления','Напоминания','Частые вопросы','Диалоги']]]){
 await p.selectOption('#role',who);await goto(key)
 for(const n of names){
  try{
  const locator=p.locator('#workspace button:visible').filter({hasText:n}).first()
  if(!await locator.count()){await goto(key);if(!await locator.count())throw Error('button unavailable')}
  await locator.click();await p.waitForTimeout(65)
  const state=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('main').innerText.length])
  if(state[0]>1||state[1]<6)bad([key,n,w,state])
  if(await p.locator('dialog[open]').count())await p.keyboard.press('Escape')
  report.checks++
  }catch(e){bad([who,key,n,w,e.message])}
 }
 }
 await p.goto(url.replace('index.html','guide.html'))
 await p.click('#core');assert.equal(await p.locator('input:checked').count(),5);await p.click('#all');assert.equal(await p.locator('input:checked').count(),14)
 await p.click('#switch');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 report.checks+=3
 await p.close()
 }
}finally{console.log(JSON.stringify(report).slice(0,1050));fs.writeFileSync('tmp/flows.json',JSON.stringify(report));await b.close()}
}
check().catch(e=>{console.log(e.message.slice(0,150));process.exitCode=1})
