'use strict'
// Local report. Only allowlisted numbers, states and formatted dates reach
// the HTML. No pupil, filename, archive key, raw error or URL is embedded.
const fs=require('node:fs'),path=require('node:path')
const GiB=2**30,minute=60000
const titles={
 sheets:'Листы класса',steps:'Решение по строкам',space:'Физика в 3D',study:'Материалы и повторение',
 exam:'Диагностика и пробник',skills:'Карта навыков',club:'Сезон и награды',family:'Кабинет семьи',
 ledger:'Учёт занятий',office:'Ученики и расписание',inbox:'Помощь и сообщения',desk:'Дела и помощники',
 lab:'Открытые тренажёры',work:'Задания и проверка'
}
function stamp(value){
 if(typeof value!=='string')return NaN
 const iso=/^(\d{4}-\d\d-\d\d)T\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|[+-]\d\d:\d\d)$/.exec(value)
 if(!iso||!Number.isFinite(Date.parse(iso[1]))||new Date(iso[1]).toISOString().slice(0,10)!==iso[1])return NaN
 return Date.parse(value)
}
const count=value=>Number.isSafeInteger(value)&&value>=0
function summarize(report,now=Date.now()){
 const db=report?.postgres,mod=report?.modules
 const start=stamp(report?.checked),end=stamp(report?.finished)
 const check=mod?.checked===undefined?end:stamp(mod.checked)
 const badClock=!Number.isFinite(now)||!(start<=end&&end<=now+5*minute)
 const stale=badClock||now-end>25*minute
 // The module pass can have finished well before the database pass.
 const modStale=stale||!(check>=start&&check<=end)||now-check>25*minute
 const validDate=(date,checked)=>Number.isFinite(date)&&date<=checked+5*minute
 const pgDate=stamp(db?.created),sourceDate=stamp(mod?.date)
 const archiveDate=stamp(mod?.archiveDate)
 const pgOk=['verified','checkpoint'].includes(db?.state)&&validDate(pgDate,end)
 const counts=mod?.counts
 const hasCounts=!!counts&&typeof counts==='object'&&!Array.isArray(counts)&&Object.keys(counts).length===Object.keys(titles).length&&
  Object.entries(counts).every(([k,n])=>Object.hasOwn(titles,k)&&count(n))&&counts.work>0&&counts.office>0
 const validArchives=count(mod?.good)&&mod.good>0&&mod.bad===0&&mod.checked!==undefined
 const modOk=['created','verified'].includes(mod?.state)&&validDate(sourceDate,check)&&validDate(archiveDate,check)&&hasCounts&&validArchives
 const waiting=mod?.state==='waiting'
 const free=report?.freeBytes
 const space=!count(free)?'unknown':free<=3*GiB?'blocked':free<=5*GiB?'low':'ok'
 const level=stale||modStale||!pgOk||(!modOk&&!waiting)||space==='blocked'?'error':
  waiting||space!=='ok'?'warn':'ok'
 return {level,stale,modStale,badClock,waiting,pgOk,modOk,hasCounts,space,free,end,check,pgDate,sourceDate,archiveDate}
}
function date(ms){
 return Number.isFinite(ms)?new Date(ms).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Нет данных'
}
const gib=n=>(n/GiB).toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:2})+' ГиБ'
function render(report,now=Date.now()){
 const s=summarize(report,now),mod=report?.modules
 const css=fs.readFileSync(path.join(__dirname,'health.css'),'utf8')
 const pgLevel=!s.pgOk||s.stale?'error':'ok'
 const mLevel=s.modStale?'error':s.waiting?'warn':s.modOk?'ok':'error'
 const damaged=mod?.state==='degraded'||count(mod?.bad)&&mod.bad>0
 const [heading,description]=s.badClock?
  ['Не удалось сверить время','Проверьте часы Windows и запустите проверку копий ещё раз.']:
  s.stale||s.modStale?['Нужна свежая проверка','Откройте «Проверить состояние.cmd». Проверьте, работает ли задание Windows.']:
  !s.pgOk||(!s.modOk&&!s.waiting)?['Проверьте копии','Не удаляйте предыдущие версии. Сначала проверьте разделы с ошибками ниже.']:
  s.space==='blocked'?['Место для новых копий закончилось','Освободите место на диске C. Уже сохранённые копии останутся на месте.']:
  s.waiting?['Подключите папку в Chrome','Класс проверен. Для модулей нужна первая передача из профиля, где хранятся работы.']:
  s.space==='low'?['Копии проверены. Места мало','Обе проверки прошли. Освободите место на диске C до следующего большого сохранения.']:
  s.space==='unknown'?['Размер свободного места неизвестен','Обе проверки прошли. Проверьте свободное место на диске C.']:
  ['Обе копии проверены','Проверены база класса и данные, которые браузер успел передать на диск D.']
 const stats=rows=>'<dl>'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
 const covered=s.hasCounts?Object.keys(titles).filter(id=>mod.counts[id]>0).length:0
 const freeKnown=s.space!=='unknown'
 const meter=freeKnown?'<meter min="0" max="5" low="3" high="4.99" optimum="5" value="'+Math.min(5,s.free/GiB)+'" aria-label="Свободное место до порога предупреждения"></meter>':''
 const pgMessage=s.stale?'Сведения требуют обновления.':s.pgOk?'Архив PostgreSQL прочитан. Дата копии может быть старше проверки, если данные не менялись.':'Проверка не подтверждена. Запустите «Проверить копию.cmd» в папке восстановления класса.'
 const modMessage=s.modStale?'Сведения требуют обновления.':s.waiting?'Откройте «Состав платформы», нажмите «Подключить папку на D» и выберите D:\\DDPHYS-Modules.':
  damaged?'Одна или несколько версий повреждены. Сохраните все архивы и проверьте предыдущие версии.':
  s.modOk?'Проверена последняя передача из браузера. Вкладку можно закрывать после сообщения «Записано на D».':
  mod?.reason==='space'?'Для записи не хватает места на C. Сохраните файл с D на отдельном носителе.':
  mod?.reason==='source'?'Не удалось подтвердить источник на D. Не заменяйте его пустой базой.':'Не удалось подтвердить передачу. Скачайте копию из браузера и проверьте папку на D.'
 const expiry=ms=>Number.isFinite(ms)?ms+25*minute:0
 return `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Состояние копий · DDPHYS</title><style>${css}</style></head>
<body><main>
<header class="top"><b class="brand">DDPHYS</b><time>Проверка · ${date(s.end)}</time></header>
<section class="hero" data-level="${s.level}" aria-live="polite">
<span class="eyebrow">Состояние копий</span>
<h1>${heading}</h1><p>${description}</p>
<div class="actions"><button type="button" id="refresh">Обновить отчёт</button><a href="#help" id="about">Как восстановить данные</a></div>
</section>
<section class="storage">
<h2>Диск C</h2>
<div class="capacity"><strong>${freeKnown?gib(s.free):'Нет данных'}</strong><span>свободно</span></div>
${meter}
<p>${freeKnown?(s.free>3*GiB?'До резерва остаётся '+gib(s.free-3*GiB)+'. ':'Новые архивы модулей временно не записываются. '):''}Для модулей нужен запас 3 ГиБ плюс размер файла, для класса — более 2,5 ГиБ. Предупреждаем при 5 ГиБ.</p>
</section>
<section class="pair" aria-label="Две базы">
<article data-level="${pgLevel}"><span class="eyebrow">База класса</span>
<h2>${s.stale?'Проверка устарела':s.pgOk?'Копия проверена':'Нужна проверка'}</h2><p>${pgMessage}</p>
${stats([['Дата копии',date(s.pgDate)],['Проверка',date(s.end)]])}</article>
<article data-level="${mLevel}"><span class="eyebrow">Учебные модули</span>
<h2>${s.modStale?'Нужна новая проверка':s.waiting?'Ждём передачу':damaged?'Есть повреждения':s.modOk?'Копия проверена':'Ошибка проверки'}</h2><p>${modMessage}</p>
${stats([['Данные с D',date(s.sourceDate)],['Версия на C',date(s.archiveDate)],['Проверка',date(s.check)],['Читаемых копий',count(mod?.good)?mod.good:'Нет данных']])}
</article></section>
<details class="modules"><summary>Состав копии · ${s.hasCounts?covered+' из 14 модулей с записями':'нет подтверждения'}</summary>
<ol>${Object.entries(titles).map(([id,title])=>'<li><span>'+title+'</span><strong>'+(s.hasCounts?mod.counts[id]??0:'—')+'</strong></li>').join('')}</ol>
<p>Считаются записи и события. В новом разделе может быть ноль записей. Прочерк означает, что число неизвестно.</p></details>
<details class="guide" id="help"><summary>Как проверить и восстановить данные</summary>
<ol><li>Перед закрытием вкладки дождитесь «Записано на D». Windows проверяет копии раз в 10 минут, пока вы в системе. «Обновить отчёт» открывает последний результат.</li>
<li>Если время устарело, запустите <code>Проверить состояние.cmd</code> рядом с этим файлом. Проверьте задание «DDPHYS - резервные копии» и свободное место на C.</li>
<li>Для модулей сохраните всю папку <code>C:\\ProgramData\\DDPHYS-Modules-Recovery</code>. Запустите «Проверить модули.cmd», затем «Восстановить модули.cmd». Сверьте данные в чистом профиле перед заменой.</li>
<li>Для класса сохраните <code>C:\\ProgramData\\DDPHYS-Recovery</code> целиком. Проверьте архив через «Проверить копию.cmd». Для восстановления откройте «Восстановить класс.cmd».</li>
<li>При повреждении сохраните все версии вместе с ключом. Выберите последнюю исправную копию. Храните дополнительную копию вне этого компьютера.</li></ol></details>
<footer><p>Время местное. Проверка подтверждает чтение архивов. Изменения после последней передачи могут в них отсутствовать.</p></footer>
</main>
<script>
const help=document.getElementById('help'),hero=document.querySelector('.hero')
document.getElementById('about').addEventListener('click',()=>{help.open=true})
document.getElementById('refresh').onclick=()=>location.reload()
const deadlines=[${expiry(s.end)},${expiry(s.check)}]
function checkAge(){
 const now=Date.now()
 const expired=time=>time>0&&(now>time||now<time-30*60000)
 if(deadlines.some(expired)&&hero.dataset.level!=='error'){
  hero.dataset.level='error'
  hero.querySelector('h1').textContent='Нужна свежая проверка'
  hero.querySelector('p').textContent='Проверьте время последнего запуска и обновите отчёт.'
 }
 document.querySelectorAll('.pair > article').forEach((card,i)=>{
  if(!expired(deadlines[i])||card.dataset.level==='error')return
  card.dataset.level='error'
  card.querySelector('h2').textContent='Проверка устарела'
  card.querySelector('p').textContent='Обновите отчёт перед восстановлением.'
 })
}
checkAge()
setInterval(checkAge,30000)
addEventListener('pageshow',checkAge)
document.addEventListener('visibilitychange',checkAge)
</script></body></html>`
}

module.exports={summarize,render}
if(require.main===module){
 try{
  const {safe,read,durable}=require('./store.cjs')
  safe(__dirname,true)
  const report=JSON.parse(read(path.join(__dirname,'status.json'),4096))
  const page=render(report)
  durable(path.join(__dirname,'Состояние копий.html'),page,true)
 }catch{
  console.error('Не удалось обновить страницу состояния копий.')
  process.exitCode=1
 }
}
