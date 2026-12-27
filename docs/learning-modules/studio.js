const icon=k=>`<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${({sun:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',info:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 11v5m0-9v.3',right:'M4 12h16m-6-6 6 6-6 6',left:'M20 12H4m6-6-6 6 6 6',close:'M6 6l12 12M6 18 18 6',note:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3'})[k]}"/></svg>`;

const $=s=>document.querySelector(s)
const h=x=>String(x??'').replace(/[<>"'&]/g,z=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]))
const items=JSON.parse($('#bundle').textContent), bySlug=id=>items.find(x=>x.slug===id)
const main=$('#content'),modal=$('#dialog'),key='DDFizz.learning.review.v1'
const names={keep:'В составе',later:'На потом',drop:'Мимо'}, labels={drop:'Мимо',later:'На потом',keep:'В состав'}
const marks={drop:'×',later:'◷',keep:'✓'},palette=['#e0e9ff','#ddf3ec','#ffebd4','#ede6ff','#deefff','#fce4e8']
const route=[2,3,1,5,4,6,9,7,11,8,10,12,17,13,15,14,16,18].map(i=>items[i-1])
const chapters=['Разминка','Лаборатория','Экспедиция']
let theme='light',saved=true,decisions={},view='game',current=null,from='game',cursor=0,filter='all',group='Все',query='',tour=null,revision=0,controller,cleanup,timer,importData
let historyStack=[],fromScroll=0
const vote=id=>decisions[id]?.vote||''
const tally=v=>items.filter(x=>v?vote(x.slug)===v:vote(x.slug)).length
const kept=()=>route.filter(x=>vote(x.slug)==='keep')
const done=i=>route.slice(i*6,i*6+6).every(x=>vote(x.slug))
const firstOpen=()=>route.findIndex(x=>!vote(x.slug))
const winner=()=>tour?.queue?.length===1?bySlug(tour.queue[0]):null
function clean(data,allowExtra=false){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error()
 let safe={}
 for(const [id,v] of Object.entries(data)){
  if(!bySlug(id)){if(allowExtra)continue;throw Error()}
  if(!v||typeof v.note!=='string'||v.note.length>2000||!(v.vote===''||Object.hasOwn(names,v.vote)))throw Error()
  safe[id]={note:v.note,vote:v.vote}
 }
 return safe
}
function validTour(value,d){
 if(!value)return null
 const ids=route.filter(x=>d[x.slug]?.vote==='keep').map(x=>x.slug)
 const q=value.queue
 if(!Array.isArray(q)||ids.length<2||q.length<1||q.length>ids.length||new Set(q).size!==q.length||q.some(id=>!ids.includes(id)))throw Error()
 return {queue:q}
}
function readLocal(){
 try{
 const s=JSON.parse(localStorage.getItem(key)||'{}')
 theme=s.theme==='dark'?'dark':'light'
 decisions=clean(s.decisions||{},true)
 tour=validTour(s.tour,decisions)
 cursor=Number.isInteger(s.cursor)&&s.cursor>=0&&s.cursor<=18?s.cursor:firstOpen()
 }catch{saved=false}
 if(cursor<0)cursor=18
 if(cursor===18&&tally()<18)cursor=firstOpen()
}
function write(){
 try{localStorage.setItem(key,JSON.stringify({decisions,tour,theme,cursor}));saved=true}
 catch{saved=false}
}
function toast(msg){
 $('#snack').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#snack').textContent='',2400)
}
function remember(){
 historyStack.push(JSON.stringify({decisions,tour,cursor,view:view==='exercise'?from:view}))
 if(historyStack.length>100)historyStack.shift()
}
function undo(){
 if(!historyStack.length)return
 const prev=JSON.parse(historyStack.pop())
 decisions=prev.decisions;tour=prev.tour;cursor=prev.cursor
 write();change(prev.view);toast('Последнее действие отменено')
}
function popup(title,body){
 modal.className='ui-dialog'
 modal.innerHTML=`<div class="ui-row"><h2 id="modal-heading">${h(title)}</h2><button class="iconbtn" data-ui="close" aria-label="Закрыть">${icon('close')}</button></div>${body}`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function download(name,content,type='application/json'){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a')
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)
}
function header(){
 document.documentElement.dataset.theme=theme
 document.body.dataset.screen=view==='duel'?'game':view
 $('[data-ui=help]').innerHTML=icon('info');$('[data-ui=theme]').innerHTML=icon(theme==='dark'?'sun':'moon')
 $('#review-count').textContent=tally('keep')
 const active=view==='exercise'?from:view
 document.querySelectorAll('.top-inner nav button').forEach(b=>b.setAttribute('aria-current',(active==='duel'?'game':active)===b.dataset.ui?'page':'false'))
}
function noteButton(x){return `<button class="ui-bare note-btn" data-ui="note" data-slug="${x.slug}" aria-label="Заметка к модулю «${h(x.title)}»">${icon('note')}${decisions[x.slug]?.note?'Есть заметка':'Заметка'}</button>`}
function undoButton(){return `<button class="ui-bare back-btn" data-ui="undo" ${historyStack.length?'':'disabled'}>↶ Отменить</button>`}
function votes(x,mode){
 return `<div class="ui-votes ${mode?'play-votes':''}">${Object.entries(labels).map(([v,label])=>`<button data-ui="vote" data-value="${v}" data-slug="${x.slug}" class="ui-vote" aria-pressed="${vote(x.slug)===v}"><b aria-hidden="true">${marks[v]}</b>${label}</button>`).join('')}</div>`
}
function summary(){
 return `<div class="stats-line">${Object.keys(names).map(v=>`<button data-ui="bucket" data-value="${v}" class="stat-${v}"><span>${names[v]}</span> <b>${tally(v)}</b></button>`).join('')}</div>`
}
function warning(){return saved?'':'<p class="warning">Браузер не сохраняет решения. Скачай прогресс перед выходом.</p>'}
function paint(){
 header()
 if(view==='game')game()
 else if(view==='duel')duel()
 else library()
}
function release(){
 revision++;controller?.abort();controller=null
 if(typeof cleanup==='function'){try{cleanup()}catch(e){console.warn(e)}}cleanup=null
 $('#component').textContent=''
}
function change(to,top=0){
 release();view=to;current=null;$('#snack').textContent='';paint()
 scrollTo(0,top)
}
function advance(){
 const next=route.findIndex((x,i)=>i>cursor&&!vote(x.slug))
 cursor=next>=0?next:firstOpen()
 if(cursor===-1)cursor=18
}
function decide(x,v){
 const inGame=view==='game'||view==='exercise'&&from==='game'
 const old=vote(x.slug),newVote=!inGame&&v===old?'':v
 const c=Math.floor(route.indexOf(x)/6),complete=done(c)
 remember()
 decisions[x.slug]={note:decisions[x.slug]?.note||'',vote:newVote}
 if(old!==newVote&&[old,newVote].includes('keep'))tour=null

 if(inGame){
  cursor=route.indexOf(x);advance();write();change('game')
  if(!complete&&done(c)&&cursor!==18)award(c)
  else if(!complete&&tally()===18)burst()
 }else{
  write();header()
  if(current)$('#vote-row').innerHTML=votes(x,false)
  else paint()
  toast(`${names[newVote]||'Решение снято'} · ${x.title}`)
 }
}
function burst(){
 const el=document.createElement('div');el.className='prize';el.setAttribute('aria-hidden','true')
 el.innerHTML=Array.from({length:36},(_,i)=>`<i style="--i:${i};left:${i*43%100}%;background:${['#ffb968','#86efd6','#b59eff','#ff82ba'][i%4]};animation-delay:${i%7*.09}s"></i>`).join('')
 document.body.appendChild(el);setTimeout(()=>el.remove(),2300)
}
function award(i){
 popup(`Раунд ${i+1} пройден!`,`<div class="medal">${planet(i,102)}</div><p>Все шесть решений приняты. Твой трофей — «${['Спутник','Реактор','Комета'][i]}». ${cursor<18?'Дальше — «'+route[cursor].title+'».':''}</p><button data-ui="close" class="primary">Продолжить →</button>`)
 burst()
}

function planet(i,size=52){
 const [p,l,d]=[['#b297ff','#e8d9ff','#6f4cd6'],['#74e7d9','#c6fff3','#1498a2'],['#ffb17f','#ffe3ad','#ec627b']][i]
 return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(${[-26,20,-35][i]} 50 50)">
 ${i===2?`<path d="M46 20L98 28L62 35L99 47L58 66L90 75L42 80Z" fill="#ffc879"/>`:''}
 <circle cx="49" cy="50" r="32" fill="${d}"/><circle cx="45" cy="44" r="28" fill="${p}"/>
 <path d="M26 37Q32 23 48 24" fill="none" stroke="${l}" stroke-width="6" stroke-linecap="round"/>
 ${i===0?`<path d="M17 42C-15 52 10 61 49 61S115 52 81 42" fill="none" stroke="${l}" stroke-width="5"/>`:i===1?`<path d="M18 44Q50 57 80 44M19 58Q51 72 77 58" fill="none" stroke="${d}" stroke-width="6"/>`:`<circle cx="35" cy="54" r="9" fill="${d}"/><circle cx="54" cy="35" r="4" fill="${d}"/>`}
 <circle cx="79" cy="18" r="5" fill="${l}"/></g></svg>`
}
function buddy(){
 return `<svg class="buddy" aria-hidden="true" viewBox="0 0 148 112">
 <g stroke="#151a44" stroke-width="3" stroke-linejoin="round">
 <path d="M66 24L61 9" stroke="#93fff2"/><circle cx="61" cy="8" r="6" fill="#ffbd5d"/>
 <path d="M34 59Q8 42 14 27Q22 20 26 35L36 22Q45 24 38 43L48 52Z" fill="#9ef8e8"/>
 <rect x="41" y="64" width="68" height="41" rx="19" fill="#68b5cf"/>
 <rect x="51" y="64" width="49" height="34" rx="14" fill="#ebfaff"/>
 <path d="M57 102L52 110M92 102L96 110" stroke="#8cfcf6" stroke-width="7" stroke-linecap="round"/>
 <g transform="rotate(6 73 48)"><rect x="28" y="37" width="95" height="24" rx="10" fill="#ffbe68"/>
 <rect x="35" y="18" width="81" height="60" rx="25" fill="#fbfbff"/>
 <rect x="42" y="29" width="67" height="40" rx="18" fill="#192956"/>
 <path d="M54 46q6-10 11 0M85 46q6-10 11 0M70 54q5 6 11 0" fill="none" stroke-linecap="round" stroke="#6dfdd5" stroke-width="4"/></g>
 <circle cx="76" cy="87" r="5" fill="#ffbd5d"/><path d="M107 78Q124 75 121 91Q117 98 107 94Z" fill="#9ef8e8"/></g>
 <path d="M132 9l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z" fill="#ffcf72"/></svg>`
}
function car(){
 return `<svg viewBox="0 0 440 230" aria-hidden="true"><g fill="none" stroke="#c8bdf7" stroke-width="1.3"><path d="M35 38H407M35 70H407M35 102H407M35 134H407M35 166H407M35 198H407M77 19V210M132 19V210M187 19V210M242 19V210M297 19V210M352 19V210"/></g>
 <path d="M35 167V25M35 167H411" stroke="#4d418f" fill="none" stroke-width="3"/>
 <path d="M35 78H405" stroke="#ec617b" stroke-width="2" stroke-dasharray="7 7"/>
 <path d="M36 140L400 30V167H36" fill="#8a6cdc" opacity=".19"/>
 <path d="M36 140L400 30" stroke="#7651df" stroke-width="5" stroke-linecap="round"/>
 <circle cx="400" cy="30" r="7" fill="#ffba60" stroke="#452b9b" stroke-width="3"/>
 <path d="M57 192H379" stroke="#322a68" stroke-width="5" stroke-linecap="round"/>
 <g class="car-unit" stroke="#282354" stroke-linejoin="round" stroke-width="4">
 <path d="M123 173L128 137L164 129L183 101Q188 94 198 94H245Q258 94 268 104L291 130L327 141Q338 145 338 160V173Z" fill="#ffd76b"/>
 <path d="M180 128L197 104H218V128ZM230 104H245Q251 104 258 112L273 128H230Z" fill="#84deda"/>
 <path d="M128 158H337V172H128Z" fill="#f28855" stroke="none"/>
 <path d="M122 173H339M103 141H69M107 155H48M98 169H75M238 141H248" stroke-linecap="round"/>
 <path d="M319 148H335M127 146H139" stroke="white" stroke-width="7"/>
 ${[169,291].map(x=>`<circle cx="${x}" cy="172" r="20" fill="#514682"/><circle cx="${x}" cy="172" r="9" fill="#dde5fd"/>`).join('')}</g></svg>`
}
function illustration(x){
 return `<div class="gal-art gal-${x.seq}">${x.slug==='alibi'?car():art(x.slug)}<span class="catalog-no">Модуль ${x.seq}</span></div>`
}
function map(){
 const m=cursor<18?Math.floor(cursor/6):-1
 return `<aside class="chart"><div class="chart-head"><h2>Карта отбора</h2><span>${tally()} / 18</span></div>
 ${chapters.map((name,i)=>`<section class="gal-sector ${m===i?'active':''} ${done(i)?'cleared':''}">
 <div class="sector-head">${planet(i,48)}<div><small>${done(i)?'✓ Пройдено':`Раунд 0${i+1}`}</small><b>${name}</b></div></div>
 <div class="trail">${route.slice(i*6,i*6+6).map((x,j)=>{
 const v=vote(x.slug),k=i*6+j
 return `<button class="${v||'empty'}" data-ui="goto" data-value="${k}" aria-label="${h(x.title)} · ${names[v]||'Ещё нет решения'}" title="${h(x.title)}" aria-current="${cursor===k?'step':'false'}">${marks[v]||k+1}</button>`
 }).join('')}</div></section>`).join('')}
 ${summary()}<button data-ui="duel" class="duel-link" ${kept().length<2?'disabled':''}>${winner()?'★ Мой фаворит':tour?'Продолжить финал →':'Финал · дуэли'}</button>
 <small class="duel-tip">${kept().length<2?'Возьми в состав два модуля, чтобы открыть дуэли.':'Выбери фаворита. Все участники останутся в составе.'}</small></aside>`
}
function game(){
 const x=route[cursor],i=Math.floor(cursor/6)
 main.innerHTML=`<div class="space">
 <div class="space-title"><div><div class="orbit-tag"><i></i> DD Fiz &nbsp; / &nbsp; Студия модулей</div>
 <h1>Космический отбор</h1><p>Собери свой курс физики. За каждое решение — шаг по карте.</p></div>${buddy()}</div>
 ${warning()}<div class="board"><div class="play-area">${x?`
 <div class="player-meta"><span>Раунд ${i+1} из 3 &nbsp; · &nbsp; ${x.group}</span><span>${cursor%6+1} / 6</span></div>
 <div class="card-stack">
 <article class="play-card" id="deal">
 <div class="deal-top"><span class="cat-dot">${x.topic}</span>${vote(x.slug)?`<span class="ui-tag ${vote(x.slug)}">${names[vote(x.slug)]}</span>`:`<span class="card-number">Шаг ${cursor+1} из 18</span>`}</div>
 <div class="card-body">${illustration(x)}<div class="pitch"><h2>${x.title}</h2><p>${x.hook}</p><button data-ui="open" data-slug="${x.slug}" class="try-it"><span aria-hidden="true">▶</span> Испытать модуль</button></div></div>
 <div class="deal-foot"><button class="ui-bare" data-ui="why" data-slug="${x.slug}">Что проверить?</button>${noteButton(x)}</div>
 </article></div>
 ${votes(x,true)}
 <div class="under-vote">${undoButton()}<small class="hint-keys">← мимо &nbsp; · &nbsp; ↓ потом &nbsp; · &nbsp; → в состав</small><button data-ui="skip" class="ui-bare">Пропустить ↷</button></div>
 <p class="touch-tip">Смахни влево — мимо, вправо — в состав. Решение можно изменить.</p>`:finish()}</div>${map()}</div></div>`
 if(x){
 const card=$('#deal')
 let start
 card.addEventListener('pointerdown',e=>{
 if(e.target.closest('button')||e.button!==0||!e.isPrimary)return
 start={x:e.clientX,y:e.clientY,id:e.pointerId}
 card.setPointerCapture(e.pointerId)
 })
 card.onpointermove=e=>{
 if(start?.id!==e.pointerId)return
 let d=Math.max(-140,Math.min(140,e.clientX-start.x))
 if(Math.abs(d)>10){card.style.transform=`translateX(${d*.56}px) rotate(${d*.035}deg)`;card.dataset.drag=d>65?'keep':d< -65?'drop':''}
 }
 card.onpointercancel=()=>{start=null;card.style.transform='';card.dataset.drag=''}
 card.onpointerup=e=>{
 if(start?.id!==e.pointerId)return
 const dx=e.clientX-start.x,dy=e.clientY-start.y
 card.onpointercancel()
 if(Math.abs(dx)>Math.max(72,Math.abs(dy)*1.4))decide(x,dx>0?'keep':'drop')
 }
 }
}
function finish(){
 const win=winner()
 return `<article class="finish"><div class="trophies">${[0,1,2].map(i=>planet(i,90)).join('')}</div><div class="orbit-tag">18 из 18 · Отбор пройден</div><h2>${win?'Фаворит — «'+win.title+'»':'Все решения приняты!'}</h2>
 <p>${kept().length?'В составе '+tally('keep')+' из 18. '+(kept().length>1?'Сравни модули попарно и выбери, какой делать первым.':'Теперь можно скачать подборку.'):'Ты пока ничего не выбрал. Можно вернуться к любой карточке.'}</p>
 ${kept().length>1?`<button class="try-it" data-ui="duel">${win?'Итог дуэлей':tour?'Продолжить финал':'Начать дуэли'} →</button>`:''}
 <div class="win-actions"><button data-ui="review">Мой состав</button>${tally('later')?'<button data-ui="revisit">Второй шанс · '+tally('later')+'</button>':''}${undoButton()}</div></article>`
}
function duel(){
 const a=kept()
 if(a.length<2){change('review');return}
 if(!tour){tour={queue:a.map(x=>x.slug)};write()}
 const q=tour.queue,win=winner()
 main.innerHTML=`<div class="space duel"><div class="orbit-tag">Финал &nbsp; / &nbsp; ${win?'Итог':'Дуэль '+(a.length-q.length+1)+' из '+(a.length-1)}</div>
 <h1>${win?'Фаворит выбран!':'Что запустить первым?'}</h1><p>Состав не изменится. Победитель пройдёт дальше, остальные останутся в подборке.</p>
 <div class="pair ${win?'solo':''}">${q.slice(0,2).map((slug,i)=>{
 let x=bySlug(slug)
 return `<article class="play-card">${illustration(x)}<h2>${x.title}</h2><p>${x.hook}</p><button class="ui-bare" data-ui="open" data-slug="${slug}">Испытать модуль ↗</button><button data-ui="${win?'export':'pick'}" data-slug="${slug}" class="try-it">${win?'Скачать подборку':`Выбрать этот модуль`}</button></article>`
 }).join(win?'':'<span class="versus">или</span>')}</div>
 <div class="ui-actions">${undoButton()}<button data-ui="review">Весь состав</button><button data-ui="rematch">Переиграть финал</button></div></div>`
}

function library(){
 const review=view==='review',win=winner()
 main.innerHTML=`<div class="ui-row"><div><div class="ui-label">DD Fiz · 18 модулей</div><h1 class="ui-title">${review?'Мой состав':'Все модули'}</h1></div>
 <div class="ui-actions">${undoButton()}<button data-ui="game">К отбору</button>${review&&kept().length>=2?'<button data-ui="duel" class="primary">Дуэли →</button>':''}</div></div>
 ${review?`<div class="review-summary">${summary()}<span>Без решения · ${items.length-tally()}</span></div>
 ${win?`<button class="champ" data-ui="open" data-slug="${win.slug}">★ Фаворит · ${win.title} ↗</button>`:''}
 <p class="ui-quiet">Нажми на выбранное решение ещё раз, чтобы снять его. При изменении состава финал начнётся заново. ${saved?'Решения хранятся в этом браузере.':''}</p>`:''}
 ${warning()}
 <div class="ui-toolbar"><h2 id="result-count"></h2><div class="ui-actions"><input id="find" type="search" aria-label="Поиск по модулям" placeholder="Название или тема" value="${h(query)}"><select id="decision-filter" aria-label="Фильтр решений">${[['all','Все решения'],['open','Без решения'],...Object.entries(names)].map(([v,n])=>`<option value="${v}" ${v===filter?'selected':''}>${n}</option>`).join('')}</select><button data-ui="clear">Сбросить</button></div></div>
 <div class="ui-tabs">${['Все',...chapters].map(n=>`<button data-ui="group" data-value="${n}" aria-pressed="${group===n}">${n}</button>`).join('')}</div>
 <section id="results" class="${review?'ui-list':'ui-grid'}"></section>`
 $('#find').oninput=e=>{query=e.target.value;list()}
 $('#decision-filter').onchange=e=>{filter=e.target.value;list()};list()
}
function list(){
 const normalize=s=>s.toLowerCase().replace(/ё/g,'е')
 const arr=items.filter(x=>(group==='Все'||group===x.group)&&(filter==='all'||filter===(vote(x.slug)||'open'))&&normalize([x.title,x.topic,x.group,x.hook,'М'+x.seq,'M'+x.seq,...x.ideas].join(' ')).includes(normalize(query.trim())))
 $('#result-count').textContent='Показано '+arr.length+' из 18'
 if(view==='review')arr.sort((a,b)=>['keep','later','','drop'].indexOf(vote(a.slug))-['keep','later','','drop'].indexOf(vote(b.slug)))
 $('#results').innerHTML=arr.map(x=>{
 const id=x.slug,v=vote(id),note=decisions[id]?.note
 return view==='library'?`<article class="ui-tile"><button class="ui-entry" data-ui="open" data-slug="${id}"><span class="ui-cover" style="background:${palette[items.indexOf(x)%6]}">${art(id)}<span class="ui-id">М${x.seq}</span></span><span class="ui-textblock"><span class="ui-label">${x.topic}</span><strong>${x.title}</strong><span>${x.hook}</span></span></button><div class="ui-row"><span class="ui-tag ${v}">${names[v]||'Без решения'}</span><button class="ui-bare ui-open" data-ui="goto" data-value="${route.indexOf(x)}">К карточке ${icon('right')}</button></div></article>`:
 `<article class="ui-reviewline ui-row"><div><button class="ui-bare" data-ui="open" data-slug="${id}"><span class="ui-id">М${x.seq}</span>${x.title} ↗</button><p class="ui-info">${x.hook}</p>${note?`<p class="ui-info"><b>Заметка</b> · ${h(note)}</p>`:''}</div><div class="ui-actions">${votes(x,false)}${noteButton(x)}</div></article>`
 }).join('')||'<div class="ui-empty">Ничего не найдено. <button data-ui="clear">Сбросить фильтры</button></div>'
}
async function launch(slug){
 const x=bySlug(slug);if(!x)return
 if(view!=='exercise'){from=view;fromScroll=scrollY}
 if(from==='game'){cursor=route.indexOf(x);write()}
 release();const turn=revision;current=x;view='exercise';header()
 const i=items.indexOf(x),next=items[(i+1)%18],prev=items[(i+17)%18]
 main.innerHTML=`<div class="ui-container">
 <div class="ui-jump"><button class="ui-bare" data-ui="back">← ${{game:'К карточке',library:'Все модули',review:'Мой состав',duel:'К дуэли'}[from]}</button>
 <div class="ui-actions"><button class="iconbtn" data-ui="open" data-slug="${prev.slug}" aria-label="Предыдущий модуль">${icon('left')}</button><select aria-label="Сменить модуль" id="chooser">${items.map(y=>`<option value="${y.slug}" ${y===x?'selected':''}>М${y.seq} · ${y.title}</option>`).join('')}</select><button class="iconbtn" data-ui="open" data-slug="${next.slug}" aria-label="Следующий модуль">${icon('right')}</button></div></div>
 <section class="ui-heading"><div class="ui-label">${x.group} &nbsp; / &nbsp; ${x.topic}</div><div class="ui-row"><h1>${x.title}</h1><div class="ui-actions"><button data-ui="why" data-slug="${slug}" class="ui-bare">Что проверить?</button><button data-ui="reset" class="ui-bare">↻ Сначала</button></div></div><p>${x.tryIt}</p></section>
 <div class="ui-mount ${slug}" id="activity"></div>
 <footer class="ui-row ui-pager">${from==='duel'?'<button data-ui="back" class="primary">← Вернуться к дуэли</button>':`<button data-ui="back" class="ui-bare">← Назад</button><div id="vote-row">${votes(x,false)}</div>`}${noteButton(x)}</footer></div>`
 $('#chooser').onchange=e=>launch(e.target.value);$('#component').textContent=x.css
 const root=$('#activity');controller=new AbortController();const signal=controller.signal
 scrollTo(0,0)
 try{
  const fn=await REGISTRY[slug](root,{user:{id:1,name:'Демо',role:x.role,hideXp:true},signal,toast:s=>{if(!signal.aborted)toast(s)}})
  if(turn!==revision){if(typeof fn==='function')fn();return}
  cleanup=fn
 }catch(e){if(signal.aborted)return;root.textContent='Не удалось открыть модуль. Попробуй запустить его заново.';root.classList.add('ui-error');console.error(e)}
}
function decisionList(){
 return ['# DD Fiz · Моя подборка','',`В составе ${tally('keep')} из 18.`,winner()?'Фаворит — '+winner().title:'',...Object.entries({...names,open:'Без решения'}).flatMap(([v,title])=>['','## '+title,'',...items.filter(x=>(vote(x.slug)||'open')===v).map(x=>`- М${x.seq} · ${x.title}${decisions[x.slug]?.note?' — '+decisions[x.slug].note.replace(/[\n\r]+/g,' '):''}`)]),'','Отбор не публикует материалы на сайте.'].join('\n')
}
function backup(){return JSON.stringify({format:'ddfizz-review-1',decisions,tour,cursor},null,2)}
function go(k){cursor=k;write();change('game')}
function resetFilters(){group='Все';query='';filter='all'}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-ui]')
 if(!b||b.disabled||b.closest('#activity'))return
 const {ui,slug,value:v}=b.dataset,x=bySlug(slug)
 switch(ui){
 case 'game':if(firstOpen()===-1)cursor=18;else if(cursor===18||vote(route[cursor].slug))cursor=firstOpen();change('game');break
 case 'goto':go(Number(v));break
 case 'skip':{
  const prev=cursor;advance()
  if(cursor===prev){toast('Осталась одна карточка. Можно отложить её на потом.');return}
  go(cursor);break
 }
 case 'library':case 'review':resetFilters();change(ui);break
 case 'bucket':resetFilters();filter=v;change('review');break
 case 'group':group=v;library();break
 case 'clear':resetFilters();library();break
 case 'theme':theme=theme==='dark'?'light':'dark';write();header();break
 case 'open':launch(slug);break
 case 'back':change(from,fromScroll);break
 case 'reset':launch(current.slug);break
 case 'vote':decide(x,v);break
 case 'note':
  popup(`М${x.seq} · ${x.title}`,`<p>Что стоит изменить? Не указывай данные учеников.</p><textarea maxlength="2000" aria-label="Заметка" id="design-note">${h(decisions[slug]?.note||'')}</textarea><button class="primary" data-ui="save-note" data-slug="${slug}">Сохранить заметку</button>`)
  $('#design-note').focus();break
 case 'save-note':
  remember();decisions[slug]={note:$('#design-note').value.trim(),vote:vote(slug)};write();modal.close()
  if(current)main.querySelector('.note-btn').outerHTML=noteButton(current)
  else paint()
  toast(saved?'Заметка сохранена':'Скачай прогресс, чтобы сохранить заметку');break
 case 'undo':undo();break
 case 'close':modal.close();break
 case 'help':popup('Как играть',`<p>Тебе предстоит выбрать модули для своего курса. В каждом из трёх раундов по шесть карточек. Решение зависит только от тебя.</p><p><b>Испытать модуль</b> открывает упражнение. При выходе ответы сбрасываются. Решения и заметки остаются в этом браузере, если доступно хранилище.</p><p>На карточке нажми ← или смахни влево, чтобы выбрать «Мимо», → или вправо — «В состав». Стрелка ↓ откладывает, ↑ открывает упражнение. Пропуск оставляет карточку без решения.</p><p>С двух выбранных модулей доступны дуэли. В каждой паре выбери один. Победитель вернётся в очередь, второй останется в составе. Изменишь состав — начнётся новый финал.</p><p>На карте можно вернуться к любой карточке. Перед переносом файла скачай прогресс. Ничего не отправляется на сайт.</p>`);break
 case 'why':popup(x.title,`<p><strong>Попробуй</strong><br>${x.tryIt}</p><p><strong>Чему учит</strong><br>${x.focus}</p><p><strong>Новая задача</strong><br>${x.test}</p><p><strong>Где можно запутаться</strong><br>${x.risk}</p><p class="ui-tiny">Идеи · ${x.ideas.join(' / ')}</p><p class="ui-tiny">Материалы по теме · ${x.refs.map(z=>`<a href="${h(z.url)}" target="_blank" rel="noopener noreferrer">${h(z.name)}</a>`).join(', ')}</p>`);break
 case 'duel':change('duel');break
 case 'pick':{
  if(view!=='duel'||tour.queue.length<2||!tour.queue.slice(0,2).includes(slug))return
  remember();tour.queue.splice(0,2);tour.queue.push(slug);write();change('duel');if(winner())burst();break
 }
 case 'rematch':remember();tour=null;change('duel');break
 case 'revisit':
  remember();for(const d of Object.values(decisions))if(d.vote==='later')d.vote=''
  go(firstOpen());break
 case 'export':popup('Моя подборка',`<p>В составе ${tally('keep')} из 18. ${winner()?'Фаворит — «'+winner().title+'».':''} Все файлы скачиваются на это устройство.</p>
 <div class="ui-stack"><button class="primary" data-ui="playable" ${tally('keep')?'':'disabled'}>Играть только в выбранные · HTML</button><button data-ui="report">Список решений с заметками</button>
 <button data-ui="backup">Сохранить прогресс игры · JSON</button><button data-ui="restore">Загрузить прогресс из файла</button>
 <button data-ui="package" ${tally('keep')?'':'disabled'}>Код выбранных модулей · ZIP</button></div><p class="ui-tiny">HTML открывается без интернета. В HTML и ZIP попадают только модули из состава, без твоих заметок. Для продолжения на другом устройстве возьми файл студии и прогресс игры.</p><button data-ui="restart-game" class="ui-bare">Начать новый отбор…</button>`);break
 case 'report':download('DD Fiz — Мои решения.md',decisionList(),'text/markdown;charset=utf-8');break
 case 'backup':download('DD Fiz — Прогресс.json',backup());break
 case 'restore':$('#backup-file').value='';$('#backup-file').click();break
 case 'confirm':
  if(importData){remember();decisions=importData.decisions;tour=importData.tour;cursor=importData.cursor;importData=null;modal.close();go(cursor);toast('Прогресс загружен')}
  break
 case 'restart-game':popup('Начать заново?',`<p>Все решения, заметки и результаты дуэлей будут сброшены. Если хочешь вернуться к ним потом, сохрани прогресс.</p><button data-ui="backup">Сохранить прогресс</button> <button class="primary" data-ui="clear-game">Начать заново</button>`);break
 case 'clear-game':remember();decisions={};tour=null;modal.close();go(0);break
 case 'playable':playable();break
 case 'package':packageKept();break
 }
})
$('#backup-file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;importData=null
 try{
  if(file.size>1000000)throw Error()
  const s=JSON.parse(await file.text());if(s.format!=='ddfizz-review-1')throw Error()
  const d=clean(s.decisions),open=route.findIndex(x=>!d[x.slug]?.vote)
  importData={decisions:d,tour:validTour(s.tour,d),cursor:Number.isInteger(s.cursor)&&s.cursor>=0&&s.cursor<18?s.cursor:open<0?18:open}
  popup('Загрузить прогресс?',`<p>Текущие решения будут заменены. Это действие можно отменить.</p><button data-ui="confirm" class="primary">Загрузить</button> <button data-ui="close">Отмена</button>`)
 }catch{popup('Не удалось прочитать файл','<p>Выбери файл JSON с прогрессом игры. Текущие решения не изменились.</p>')}
}
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||modal.open||view!=='game'||cursor===18||e.target.closest('textarea,input,select,[contenteditable]'))return
 const x=route[cursor],v={ArrowRight:'keep',ArrowLeft:'drop',ArrowDown:'later'}[e.key]
 if(v){e.preventDefault();decide(x,v)}
 if(e.key==='ArrowUp'){e.preventDefault();launch(x.slug)}
})
readLocal()
const deepLink=bySlug(location.hash.slice(1))
if(deepLink)launch(deepLink.slug)
else paint()

function playable(){
 const keptList=kept()
 if(!keptList.length)return
 const selected=keptList.map(({seq,slug,title,topic,css,hook,files})=>({seq,slug,title,topic,css,hook,source:files['index.mjs']}))
 const factories=selected.map(x=>{
 const src=x.source.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|class|var)\b)/gm,'')
 delete x.source
 return `REGISTRY["${x.slug}"]=(()=>{\n${src}\nreturn mount;})();\n`
 }).join('')
 const json=JSON.stringify(selected).replace(/</g,'\\u003c')
 const body=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>DD Fiz · Мой состав</title><style>${$('#skin').textContent}</style><style id="component"></style></head><body><header class="topbar"><div class="top-inner"><b>DD Fiz · Мой состав</b><button id="home">Все модули</button><button id="theme">Сменить тему</button></div></header><main class="frame" id="content"></main><div class="snack" role="status" id="snack"></div><script type="module">const items=${json};const REGISTRY=Object.create(null);\n${factories}\n${art.toString()}\n(${collectionApp.toString()})();<\/script></body></html>`
 download('DD Fiz — Мой состав.html',body,'text/html;charset=utf-8')
}
function collectionApp(){
 const $=s=>document.querySelector(s),main=$('#content')
 let controller,cleanup,timer
 function toast(message){$('#snack').textContent=message;clearTimeout(timer);timer=setTimeout(()=>$('#snack').textContent='',2800)}
 function clear(){
 controller?.abort()
 if(typeof cleanup==='function')cleanup()
 cleanup=null;$('#component').textContent='';scrollTo(0,0)
 }
 function home(){
 clear()
 main.innerHTML=`<h1 class="ui-title">Мой состав</h1><div class="ui-grid">${items.map(x=>`<article class="ui-tile"><button class="ui-entry" data-id="${x.slug}"><span class="ui-cover" style="background:#e3edff">${art(x.slug)}<span class="ui-id">М${x.seq}</span></span><span class="ui-textblock"><span class="ui-label">${x.topic}</span><strong>${x.title}</strong><span>${x.hook}</span></span></button></article>`).join('')}</div>`
 main.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>show(items.find(x=>x.slug===b.dataset.id)))
 }
 async function show(x){
 clear();controller=new AbortController()
 const {signal}=controller
 main.innerHTML=`<div class="ui-container"><div class="ui-heading"><h1>${x.title}</h1><button id="again">Начать заново</button></div><div class="ui-mount ${x.slug}" id="activity"></div></div>`
 $('#again').onclick=()=>show(x)
 $('#component').textContent=x.css
 const end=await REGISTRY[x.slug]($('#activity'),{user:{id:1,name:'Демо',role:'student',hideXp:true},toast,signal})
 if(!signal.aborted)cleanup=end
 else if(typeof end==='function')end()
 }
 $('#home').onclick=home
 $('#theme').onclick=()=>document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark'
 home()
}
