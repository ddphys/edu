import { $, esc, dateLabel, toast, api, rich } from './utils.js'
import { ico, artFlight } from './art.js'
import { allTasks, calcXp, taskMaxXp, normalizeState, plural } from '../../src/lib.js'
import { artSelector, exhibition, trajectoryMap } from './creative.js'
import { labPage } from './lab.js'
import './lab.css'
import { atlasPage } from './atlas.js'
import { instrumentPage } from './instrument.js'
import { roomRegistry, roomHtml, roomShelf, editions } from './rooms/room-hub.js'

const n2 = n => String(n).padStart(2,'0')
const countLabel = n => n+' '+plural(n,'задача','задачи','задач')
const due = a => a.dueAt ? (Date.parse(a.dueAt)<Date.now()?'Срок прошёл · ':'До ')+dateLabel(a.dueAt) : 'Без срока'
const meter = (n,m) => `<div class="meter" role="progressbar" aria-label="Завершено" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${m}"><i style="width:${n*100/Math.max(m,1)}%"></i></div>`
const state = (ui,a,t) => normalizeState(ui.progress.courses[a.courseId]?.tasks?.[t.id])
const current = ui => ui.assignments.find(a=>a.id===ui.id)
const score = ui => Object.values(ui.progress.courses).flatMap(c=>Object.values(c.tasks)).reduce((n,s)=>n+(s.xp||0),0)
const rank = ui => ui.rank.place ? `Место в группе · ${ui.rank.place} из ${ui.rank.size}` : 'Вне рейтинга'
function stats(ui,a) {
  const rows = a.tasks.map(t=>state(ui,a,t))
  const count = rows.length
  const solved = rows.filter(s=>s.status==='correct').length
  const todo = rows.filter(s=>s.status==='pending').length
  return {count,solved,todo,xp:rows.reduce((n,s)=>n+s.xp,0),max:a.tasks.reduce((n,t)=>n+taskMaxXp(t,a.course),0)}
}

async function loadStudent(ui) {
  const [progress,history,rankData] = await Promise.all([api('progress'),api('submissions'),api('classroom/rank')])
  Object.assign(ui,{progress:progress.progress,history:history.submissions,rank:rankData,offset:progress.now-Date.now()})
  const revisions = new Map()
  await Promise.all(ui.assignments.map(async a=>{
    a.id=String(a.id)
    if(!revisions.has(a.revisionId)) revisions.set(a.revisionId,api(`assignments/${a.id}/lesson`))
    const {course} = await revisions.get(a.revisionId)
    a.course=course
    a.lesson=course.lessons.find(l=>l.id===a.lessonId)
    const tasks=allTasks(a.lesson)
    a.tasks=a.taskIds ? a.taskIds.map(id=>tasks.find(t=>t.id===id)) : tasks
    a.reveals = await api('revealed',{course:a.courseId,assignmentId:a.id,tasks:a.tasks.map(t=>t.id)})
  }))
  ui.assignments.sort((a,b)=>(Date.parse(a.dueAt)||Infinity)-(Date.parse(b.dueAt)||Infinity))
}
function listItems(ui) {
  return ui.assignments.map(a=>{
    const {count,solved,xp} = stats(ui,a)
    return {id:a.id,title:a.title,count,done:solved,due:a.dueAt?dateLabel(a.dueAt):'',xp}
  })
}
function assignmentRows(ui) {
  return ui.assignments.map((a,i)=>{
    const s=stats(ui,a),photo=ui.history.find(r=>String(r.assignmentId)===a.id)
    return `<button class="assignment" data-go="hw" data-id="${a.id}"><span class="homecount">${n2(i+1)}</span>
      <span><strong>${esc(a.title)}</strong><small>${s.todo?due(a):'Завершено'}${photo?photo.review?' · Проверено':' · На проверке':''}</small></span>
      <span class="homeprogress">${s.solved} / ${s.count}${meter(s.solved,s.count)}</span>${ico('next',17)}</button>`
  }).join('') || '<p class="empty-note">Когда учитель выдаст задание, оно появится здесь.</p>'
}
function latest(ui) {
  const data = ui.history.filter(r=>r.review && ui.assignments.some(a=>a.id===String(r.assignmentId)))
  return `<section class="updates"><h2>Проверенные работы</h2>${data.map(r=>`<button data-feedback="${r.id}" class="update"><span class="grade">${r.review.score} из ${r.review.maxScore}</span>
    <span><strong>${esc(r.title)}</strong><span>${esc(r.review.comment||'Без комментария')}</span></span><span>${r.xp} XP</span>${ico('next')}</button>`).join('')||
    '<p class="muted">Здесь появятся оценка, пометки и комментарий учителя.</p>'}</section>`
}
function home(ui) {
  const a=ui.assignments.find(a=>stats(ui,a).todo) || ui.assignments[0]
  const s=a && stats(ui,a)
  return `<div class="studenthome">${a?roomShelf():''}<div class="studio-strip">${artSelector()}<button class="xpbtn" data-go="progress">${score(ui)} XP ${ui.rank.place?`· № ${ui.rank.place}`:''}</button></div>
  <section class="posterhero"><div class="herotext"><div class="eyebrow"><span class="cut"></span>${!a?'Мой класс':s.todo?'Сейчас · Домашняя работа':'Работа завершена'}</div>
  <h1>${a?esc(a.title):'Физика'}</h1>
  ${a?`<div class="metarow">${countLabel(s.count)}<i></i>${s.max} XP<i></i>${due(a)}</div>
  <div class="heroactions"><button class="primary" data-start="${a.id}">${s.todo?s.todo===s.count?'Приступить':'Продолжить':'Мои решения'}${ico('next')}</button>
  <button class="link" data-go="hw" data-id="${a.id}">К уроку</button></div>`:
  '<p>Заданий пока нет. Можно исследовать, как угол броска влияет на дальность полёта.</p><div class="heroactions"><button class="primary" data-go="instrument">Начать опыт</button></div>'}</div>
  <div class="heroart">${artFlight()}</div></section>
  <div class="homecols"><section><div class="linehead"><h2>Задания</h2><button class="link" data-go="atlas">Атлас ${ico('next',16)}</button></div>${assignmentRows(ui)}</section>
  <aside><div class="linehead"><h2>Лаборатория</h2></div><button data-go="instrument" class="nextclass"><span class="calendar">α</span><span><strong>Баллистика</strong><small>Поменяй угол и скорость броска</small></span></button>
  ${a?`<button class="nextclass" data-go="map" data-id="${a.id}"><span class="calendar">L</span><span><strong>Траектория</strong><small>Перейти к задаче по рисунку</small></span></button>`:''}</aside></div>${latest(ui)}</div>`
}
function materials(a) {
  return `<section class="materials"><h3>${esc(a.lesson.title)}</h3>
  <p>${esc(a.notes || a.lesson.description?.join(' · ') || '')}</p>
  ${a.recording?.startsWith('https://')?`<a class="link" target="_blank" rel="noreferrer" href="${esc(a.recording)}">Открыть запись занятия ${ico('play',16)}</a>`:''}</section>`
}
function progress(ui) {
  const targets = new Map()
  for(const a of ui.assignments) for(const t of a.tasks){
    const s=state(ui,a,t)
    if(s.errors || s.status==='skipped')targets.set(t.id,{t,a})
  }
  return `<div class="progress-view"><div class="eyebrow">Мой результат</div><h1>${score(ui)} XP</h1><p>${rank(ui)}</p>
  <h2>Что повторить</h2>${[...targets.values()].map(({t,a})=>`<button class="pair link" data-pick="${esc(t.id)}" data-id="${a.id}">${esc(t.title)} ${ico('next')}</button>`).join('')||'<p>Задач с ошибками пока нет.</p>'}
  <h2>По заданиям</h2>${assignmentRows(ui)}<p class="muted">Каждая задача приносит опыт один раз. Фотографии и повторное решение баллы не меняют.</p>${latest(ui)}</div>`
}
const jump = (t, i, s, active, a) => `<button class="pick ${s.status} ${active?'current':''}" data-pick="${esc(t.id)}" data-id="${a.id}">
  <span class="pickno">${s.status==='correct'?ico('check',17):n2(i+1)}</span><span class="pickname">${esc(t.title)}</span>${t.attach?ico('photo',17):''}<small>${s.status==='pending'?calcXp(t,a.course,s.hintsUsed,s.errors):s.xp} XP</small></button>`
function taskRows(ui,a,style='side') {
  return `<div class="hwrows ${style}">${a.tasks.map((t,i)=>jump(t,i,state(ui,a,t),ui.task===t.id,a)).join('')}</div>`
}
function cover(ui,a) {
  const s=stats(ui,a)
  return `<div class="hwcover c3"><section class="blueprint"><div class="eyebrow">${due(a)}</div>
    <h1>${esc(a.title)}</h1>${artFlight()}<div class="startline"><button class="primary" data-start="${a.id}">${s.todo?'Приступить':'Мои решения'} ${ico('next')}</button>
    <button class="hwplain" data-go="map" data-id="${a.id}">Траектория</button></div></section>
    <section class="toc3"><h2>Домашняя работа</h2><div class="hwcount">Решено ${s.solved} из ${s.count} · ${s.xp} из ${s.max} XP</div>${meter(s.solved,s.count)}
    ${taskRows(ui,a,'coverrows')}</section></div>${materials(a)}`
}
function writtenRecords(ui,a,t) {
  return ui.history.filter(r=>String(r.assignmentId)===a.id && r.taskId===t.id)
}
function photoPanel(ui,a,t) {
  const records=writtenRecords(ui,a,t)
  const pending=records.some(r=>!r.review)
  const renderRecord=r=>`<article id="review-${r.id}" class="student-review">
    <div class="mark-photo"><img src="/api/attachments/${r.attachmentId}" alt="Письменное решение">${(r.review?.marks||[]).map((m,i)=>`<span class="student-pin" style="left:${100*m.x}%;top:${100*m.y}%">${i+1}</span>`).join('')}</div>
    <div><div class="eyebrow">${r.review?'Проверено':'На проверке'} · ${dateLabel(r.createdAt)}</div>
    ${r.review?`<h3>${r.review.score} из ${r.review.maxScore} · ${r.xp} XP за задачу</h3><p>${esc(r.review.comment||'Без комментария')}</p>`:'<p>Фотография отправлена учителю. Оценка появится здесь.</p>'}</div></article>`
  return `<section id="photo"><h3>Письменное решение</h3>${records.map(renderRecord).join('')}
    ${pending?'':`<div class="upload"><label class="secondary">${records.length?'Приложить исправление':'Прикрепить фото'}<input type="file" accept="image/png,image/jpeg,image/webp"></label>
    ${ui.draft?`<button class="primary" data-send-photo>Отправить на проверку</button><button class="link" data-remove-photo>Убрать</button>`:'<small>PNG, JPEG или WebP · до 3 МБ</small>'}</div>
    ${ui.draft?`<img class="draft-photo" src="${esc(ui.draft.url)}" alt="Фото перед отправкой">`:''}`}</section>`
}
function answerFields(ui,a,t,s,rev,done) {
  const picked = ui.draftInput || s.answers
  if(t.type==='choice')return `<div class="choicefields ${t.options.some(op=>op.includes('!['))?'graphs':''}">${t.options.map((op,i)=>{
    const good=done&&rev.answer?.correct?.includes(i),bad=s.tried?.includes(i)
    return `<label class="option ${good?'good':bad?'rejected':''}"><input name="pick" type="${t.multiple?'checkbox':'radio'}" value="${i}" ${done?good?'checked':'':picked.includes(i)?'checked':''} ${done||bad?'disabled':''}><span class="rich">${rich(op,a.course)}</span></label>`
  }).join('')}</div>`
  return `<div class="fields">${(t.parts||[{label:['throw-time','tower'].includes(t.id)?'Время, с':'Ответ'}]).map((p,i)=>{
    const fixed=done||s.okParts[i]
    const value=fixed?rev.answer?.parts?.[i]:picked[i]
    return `<label class="numfield"><span>${esc(p.label)}</span><input type="text" inputmode="decimal" name="number" maxlength="200" placeholder="Введите число" value="${esc(value)}" ${fixed?'readonly class="locked"':''}></label>`
  }).join('')}</div>`
}
function problem(ui,a,t) {
  const s=ui.practice?normalizeState():state(ui,a,t)
  const rev=ui.practice?{}:a.reveals[t.id]||{}
  const done=s.status!=='pending', ix=a.tasks.indexOf(t), q=stats(ui,a)
  const available=calcXp(t,a.course,s.hintsUsed,s.errors)
  const cost=available-calcXp(t,a.course,s.hintsUsed+1,s.errors)
  const deadline=s.lockUntil-ui.offset
  const hints=rev.hints||[]
  const help=ui.practice?'<button class="link" data-end-practice>Закончить тренировку</button>':ui.confirm?
    '<div class="ask"><p>За эту задачу будет 0 XP. Показать решение?</p><div class="controls"><button class="secondary" data-skip>Показать ответ</button><button class="link" data-cancel>Попробовать ещё</button></div></div>':
    `<div class="help">${s.hintsUsed<(t.hintCount||0)?`<button class="gethint" data-hint>${ico('hint',18)} Подсказка ${s.hintsUsed+1} из ${t.hintCount}<span>${cost?'−'+cost+' XP':'Бесплатно'}</span></button>`:
    `<span class="muted">${hints.length?'Все подсказки открыты':''}</span>`}<button class="giveup" data-ask>Не знаю</button></div>`
  return `<div class="stepbar"><button class="stepcap" data-go="hw" data-id="${a.id}">${ico('list',18)} Задача ${ix+1} из ${q.count}</button>
    <div class="steps">${a.tasks.map((v,k)=>`<button data-pick="${esc(v.id)}" class="${state(ui,a,v).status} ${v===t?'active':''}">${k+1}</button>`).join('')}</div><small>Осталось ${q.todo}</small></div>
    <div class="workspace"><aside class="hwside"><div class="eyebrow">Домашняя работа</div><div class="sidesum">Решено ${q.solved} из ${q.count}</div>${meter(q.solved,q.count)}${taskRows(ui,a)}<div class="sidefoot">${q.xp} из ${q.max} XP</div></aside>
    <div class="paper"><div class="workindex"><span>Задача ${n2(ix+1)}</span><span>Осталось ${q.todo}</span></div>
    <article class="problem"><div class="problemhead"><h2>${esc(t.title)}</h2><span>${ui.practice?'Тренировка':(done?s.xp:available)+' XP'}</span></div>
    <div class="rich prompt">${rich(t.text,a.course)}</div>
    <form class="response ${t.type==='choice'?'hasoptions':''}" id="answer">
      ${answerFields(ui,a,t,s,rev,done)}
      ${done?'':`<button type="submit" class="primary submit" data-unlock="${deadline}">${ui.practice?'Проверить ещё раз':'Проверить'} ${ico('next',17)}</button>`}
    </form>
    ${ui.feedback?`<div role="status" class="feedback ${ui.success?'good':''}">${esc(ui.feedback)}</div>`:''}
    ${done?`<div class="verdict ${s.status}"><div><b>${s.status==='correct'?'Верно · +'+s.xp+' XP':'Ответ открыт · 0 XP'}</b>
      <small>Ошибок · ${s.errors} &nbsp; Подсказок · ${s.hintsUsed}</small></div>
      <button class="primary" data-next>${q.todo?'Дальше':'Итоги'} ${ico('next')}</button></div>`:help}
    ${hints.map((text,i)=>`<div class="hintitem"><b>Подсказка ${i+1}</b><div class="rich">${rich(text,a.course)}</div></div>`).join('')}
    ${!ui.practice && t.attach ? photoPanel(ui,a,t):''}
    ${done?`<details class="worked" ${s.status==='skipped'?'open':''}><summary>Разбор решения</summary><div class="rich">${rich(rev.solution||'Смотри верный ответ выше.',a.course)}</div></details>
      <button class="link" data-practice>Решить ещё раз без изменения XP</button>`:''}
    </article>
    <div class="workfoot"><button class="hwplain" data-pick="${esc(a.tasks[ix-1]?.id)}" ${ix?'':'disabled'}>${ico('back',16)} Назад</button>
    <button class="hwplain" data-go="map" data-id="${a.id}">Траектория</button>
    ${ix+1<q.count?`<button class="hwplain" data-pick="${esc(a.tasks[ix+1].id)}">Дальше ${ico('next',16)}</button>`:`<button class="hwplain" data-go="hw" data-id="${a.id}">К списку</button>`}</div>
    </div></div>`
}

function enterRoom(ui,a,key) {
  if(!a?.tasks.length || !Object.hasOwn(roomRegistry,key))return
  if(!ui.mode)ui.roomOrigin=ui.view
  ui.mode=key
  showTask(ui,a,null)
}
function roomPage(ui,a,t,q) {
  const solved=()=>{
    const container=document.createElement('template')
    container.innerHTML=problem(ui,a,t)
    return container.content.querySelector('article.problem').outerHTML
  }
  return roomHtml(ui.mode,{
    assignment:a.id,owner:ui.user.id,esc,title:a.title,group:ui.user.group,
    sessions:ui.assignments.filter(v=>v.tasks.length).map(v=>({
      id:String(v.id),lessonId:v.lessonId,title:v.title,due:due(v),solved:stats(ui,v).solved,count:v.tasks.length,
      notes:v.notes || v.lesson?.description?.join(' · ') || '',recording:v.recording||''
    })),
    choose:id=>{
      const target=ui.assignments.find(v=>String(v.id)===id)
      if(target?.tasks.length)showTask(ui,target,null)
    },
    due:due(a),xp:q.xp,max:q.max,index:a.tasks.indexOf(t),
    tasks:a.tasks.map(task=>{
      const s=state(ui,a,task)
      const history=task.attach ? writtenRecords(ui,a,task) : []
      const review=history.find(r=>r.review)?.review
      const photo=task.attach ? {
        pending:history.some(r=>!r.review),score:review?.score,maxScore:review?.maxScore,
        draft:task.id===ui.task && !!ui.draft
      } : null
      return {photo,id:task.id,title:task.title,text:rich(task.text,a.course),status:s.status,xp:s.xp,
        max:taskMaxXp(task,a.course),hints:s.hintsUsed,errors:s.errors,attach:!!task.attach}
    }),
    solve:solved,open:i=>showTask(ui,a,a.tasks[i]?.id||null),
    update:()=>{
      if(t && $('#answer')){
        ui.draftInput=inputOf(t)
        if(!ui.practice && state(ui,a,t).status==='pending')
          (ui.answerDrafts??=new Map()).set(JSON.stringify([a.id,t.id]),ui.draftInput)
      }
      ui.render()
      tick()
    },
    theme:editions.includes(ui.mode)||ui.mode==='school'?ui.themeButton():'',
    back:ui.roomOrigin==='home'?'На главную':'К заданию',
    switch:key=>enterRoom(ui,a,key),
    close:()=>ui.go(ui.roomOrigin,ui.roomOrigin==='hw'?a.id:''),
    summary:()=>showTask(ui,a,'summary')
  })
}

function studentPage(ui) {
  const a=current(ui)
  const back=`<button class="link" data-go="${a?'hw':'home'}" data-id="${a?.id||''}">${ico('back',17)} ${a?esc(a.title):'На главную'}</button>`
  if(ui.view==='lab') return exhibition(listItems(ui)) + labPage()
  if(ui.view==='instrument')return '<button class="link" data-go="lab">← К опытам</button>'+instrumentPage()
  if(ui.view==='atlas') return back+atlasPage(listItems(ui))
  if(ui.view==='course')return `<div class="linehead"><h1>Мой курс</h1><button class="link" data-go="atlas">Атлас ${ico('next',17)}</button></div>${assignmentRows(ui)}`
  if(ui.view==='classes')return `<h1>Занятия</h1><p class="muted">Записи и конспекты из назначенных уроков</p>${ui.assignments.map(a=>`<section class="class-row">${materials(a)}<button class="link" data-go="hw" data-id="${a.id}">К заданию ${ico('next',16)}</button></section>`).join('')||'<p class="empty-note">Уроков пока нет.</p>'}`
  if(ui.view==='progress')return progress(ui)
  if(!a) return home(ui)
  if(ui.view==='map')return back+trajectoryMap(a.tasks.map(t=>({name:t.title,key:t.id,done:state(ui,a,t).status==='correct'})))
  const t=a.tasks.find(t=>t.id===ui.task)
  const q=stats(ui,a)
  if(ui.mode && ui.task!=='summary')return roomPage(ui,a,t,q)
  const body=ui.task==='summary'?`<div class="hwsummary"><section><div class="eyebrow">Итоги работы</div><h1>Решено ${q.solved} из ${q.count}</h1>${meter(q.solved,q.count)}
    <p>${q.xp} из ${q.max} XP · ${rank(ui)}</p><button class="primary" data-go="home">На главную</button></section>${taskRows(ui,a,'results')}</div>`:t?problem(ui,a,t):cover(ui,a)
  return `${!ui.task?roomShelf():''}<div class="hwpage"><div class="backrow">${t?back:'<button class="link" data-go="course">← К курсу</button>'}<span>${due(a)}</span></div>${body}</div>`
}
function showTask(ui,a,id) {
  const drafts=ui.answerDrafts??=new Map()
  const prior=current(ui)
  const previous=prior?.tasks.find(t=>t.id===ui.task)
  if(previous && !ui.practice && $('#answer') && state(ui,prior,previous).status==='pending'){
    drafts.set(JSON.stringify([prior.id,previous.id]),inputOf(previous))
  }
  if(id==='summary')ui.mode=null
  if(ui.draft?.url)URL.revokeObjectURL(ui.draft.url)
  Object.assign(ui,{view:'hw',id:a.id,task:id,draftInput:drafts.get(JSON.stringify([a.id,id]))||null,practice:false,success:false,confirm:false,draft:null,feedback:''})
  ui.render()
  window.scrollTo(0,0)
  tick()
}
function tick(){
  const submit=$('#answer [data-unlock]')
  if(!submit)return
  const left=Math.ceil((Number(submit.dataset.unlock)-Date.now())/1000)
  if(left>0){submit.disabled=true;submit.textContent='Через '+left+' с'}
  else if(submit.disabled && !submit.closest('form').dataset.active){submit.disabled=false;submit.textContent='Проверить'}
}
setInterval(tick,300)

function inputOf(t) {
  const data=new FormData($('#answer'))
  return t.type==='choice'?data.getAll('pick').map(Number):data.getAll('number')
}
async function mutate(ui,a,t,action) {
  if(ui.sending)return
  const input=inputOf(t)
  const body={assignmentId:a.id,course:a.courseId,task:t.id,requestId:crypto.randomUUID(),...(action==='submit'?{input}:{})}
  const practice=ui.practice
  if(!practice){
    const {hintsUsed,errors}=state(ui,a,t)
    body.expected={hintsUsed,errors}
  }
  ui.sending=true
  let response
  try {
    response=await api(practice?'classroom/practice':'task/'+action,body)
  }catch(error){
    if(error.status || !(error instanceof SyntaxError || error instanceof TypeError))throw error
    toast('Ответ сервера не получен. Повторите действие или обновите страницу для сверки.')
    return
  }finally{ui.sending=false}
  if(!practice){
    const c=ui.progress.courses[a.courseId]??={tasks:{}}
    c.tasks[t.id]=response.state
    for(const v of ui.assignments)if(v.courseId===a.courseId && v.revisionId===a.revisionId)v.reveals[t.id]=response.revealed
    ui.offset=response.now-Date.now()
    if(response.state.status==='correct'){
      try { ui.rank=await api('classroom/rank') }
      catch { toast('Ответ сохранён. Обновите страницу, чтобы увидеть место в группе.') }
    }
  }
  if (ui.task!==t.id || current(ui)!==a || ui.practice!==practice) return
  ui.confirm=false
  ui.success=ui.practice && response.kind==='correct'
  ui.feedback=ui.success?'Верно. Баллы за первую попытку сохранены.':response.message||response.note||''
  ui.draftInput=action==='skip'?null:input
  ui.render()
  tick()
  if (action==='hint')Array.from(document.querySelectorAll('.hintitem')).at(-1)?.scrollIntoView({block:'nearest'})
}

async function studentSubmit(ui,form) {
  if(form.id!=='answer')return
  const a=current(ui)
  await mutate(ui,a,a.tasks.find(t=>t.id===ui.task),'submit')
}
async function studentChange(ui,field) {
  if(!field.matches('#photo input[type=file]'))return
  const file=field.files?.[0]
  if(!file)return
  if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>3*1024*1024)return toast('Выберите PNG, JPEG или WebP до 3 МБ.')
  try {
    const bitmap=await createImageBitmap(file)
    bitmap.close()
  } catch { return toast('Не удалось прочитать изображение. Выберите другой файл.') }
  if(!field.isConnected || field.files[0]!==file) return
  if(ui.draft)URL.revokeObjectURL(ui.draft.url)
  ui.draft={file,url:URL.createObjectURL(file)}
  ui.draftInput=inputOf(current(ui).tasks.find(t=>t.id===ui.task))
  ui.render()
}
async function submitPhoto(ui,a,t) {
  const draft=ui.draft
  if(!draft||draft.busy)return
  draft.busy=true
  try{
    draft.requestId??=crypto.randomUUID()
    const query=new URLSearchParams({course:a.courseId,task:t.id,assignmentId:a.id,submit:'1',requestId:draft.requestId})
    await api('attachments?'+query,draft.file)
    URL.revokeObjectURL(draft.url)
    if(ui.draft===draft)ui.draft=null
    await ui.refresh()
    toast('Решение отправлено на проверку.')
  }finally{draft.busy=false}
}
async function studentClick(ui,b) {
  const d=b.dataset
  if(d.scenario)return enterRoom(ui,current(ui)||ui.assignments.find(v=>stats(ui,v).todo)||ui.assignments[0],d.scenario)
  if(d.atlasId)return ui.go('hw',d.atlasId)
  if(d.feedback){
    const photo=ui.history.find(r=>String(r.id)===d.feedback)
    const a=ui.assignments.find(x=>String(photo.assignmentId)===x.id)
    showTask(ui,a,photo.taskId)
    $('#review-'+photo.id)?.scrollIntoView({block:'center'})
    return
  }
  const a=ui.assignments.find(x=>x.id===(d.start||d.id||ui.id))
  if(!a)return
  if(d.pick || d.mapTask)return showTask(ui,a,d.pick||d.mapTask)
  if(d.start || 'next' in d)return showTask(ui,a,a.tasks.find(v=>state(ui,a,v).status==='pending')?.id||'summary')
  const t=a.tasks.find(v=>v.id===ui.task)
  if(!t)return
  if('hint' in d)return mutate(ui,a,t,'hint')
  if('skip' in d)return mutate(ui,a,t,'skip')
  if('sendPhoto' in d)return submitPhoto(ui,a,t)
  if('removePhoto' in d) {
    if(!ui.draft || ui.draft.busy)return
    URL.revokeObjectURL(ui.draft.url)
    ui.draft=null
  } else if('ask' in d || 'cancel' in d){
    ui.draftInput=inputOf(t)
    ui.confirm='ask' in d
  }else if('practice' in d || 'endPractice' in d){
    ui.practice='practice' in d
    ui.feedback=''
    ui.draftInput=null
  }else return
  ui.render()
  tick()
}
export { loadStudent, studentPage, studentClick, studentChange, studentSubmit }
