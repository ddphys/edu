function workRows(api){
 const student=api.user.role==='student'
 const tasks=api.read('work','public',{}).tasks||[]
 const drafts=student?api.read('work','self',{}).drafts||{}:{}
 const rows=[]
 for(const person of api.students){
  const data=api.read('work',person.id,{})
  for(const task of tasks){
   if(!task.id||task.group!==person.group)continue
   const paper=data.papers?.[task.id]?.at(-1),review=paper?.review
   const done=data.progress?.[task.problemId]?.status==='correct'
   const handwritten=task.problemId==='tower'||task.attach
   const draft=drafts[task.id],started=draft?.target===(paper?.id??null)&&draft?.updatedAt
   const state=paper?(review?review.redo?'revise':'graded':'sent'):done&&!handwritten?'solved':done?'photo':started?'draft':'new'
   const group=['revise','photo','new','draft'].includes(state)?'todo':state==='sent'?'pending':'done'
   const at=Date.parse(task.due),late=group==='todo'&&at<Date.now()
   const name=String(task.title||'Задание')
   const label={revise:'Исправить',sent:'На проверке',photo:'Нужно фото',draft:'Черновик',new:'К решению',solved:'Решено',graded:'Проверено'}[state]
   const priority=student?{revise:0,photo:1,draft:2,new:3,graded:5,sent:6,solved:7}[state]:{sent:0,revise:1,draft:2,photo:2,new:2,graded:3,solved:4}[state]
   rows.push({task,person,paper,review,state,group,at,late,name,label,priority,started,options:{studentId:person.id,taskId:task.id}})
  }
 }
 return rows.sort((a,b)=>a.priority-b.priority||(a.state==='sent'?a.paper.at-b.paper.at:a.group==='done'?(b.review?.at||0)-(a.review?.at||0):a.at-b.at))
}

function physicsPlate(problem){
 const tower=problem==='tower',slope=String(problem).startsWith('incline-')
 const h=tower?87:217
 const slope0=Math.tan(Math.PI/6)
 const end=tower?73+(217-h)/15*10*Math.cos(Math.PI/6)*(5+Math.sqrt(325))/10:347
 const rise=(end-73)*slope0
 // Vertical displacement in screen coordinates increases downward. The tower arc
 // starts at 15 m; all markers use equal intervals in time.
 const pts=Array.from({length:10},(_,i)=>{
  const t=i/9
  return [73+(end-73)*t,h-rise*t+(217-h+rise)*t*t]
 })
 const trajectory=pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i===4?6:3.7)+'" fill="'+(i===4?'#ffad78':'#e4f5ff')+'"/>').join('')
 const base='<path d="M15 217H390" class="axis"/><path d="M15 223H390" stroke="#a0bcee" opacity=".4"/>'
 const body=slope?
 '<path d="M35 217L329 48V217Z" fill="#2c558a" stroke="#b2d7ff" stroke-width="1.5"/><g transform="translate(220,110) rotate(-30)"><rect x="-30" y="-39" width="60" height="39" stroke="#ffdbc0" fill="#f7a165"/><path d="M-46 -19H-110" marker-end="url(#point)" class="vector"/></g><path d="M211 92V176" marker-end="url(#point)" class="vector"/><text x="219" y="161">mg</text><path d="M86 217Q86 202 79 192" class="axis"/><text x="96" y="205">α</text>':
 (tower?'<g><path d="M32 217V87H73V217" fill="#4977b2" stroke="#bcdaff"/><path d="M32 87L73 120M73 87L32 120M32 120L73 152M73 120L32 152M32 152L73 184M73 152L32 184M32 184L73 217M73 184L32 217" stroke="#b8d6ff"/><path d="M28 87H77" stroke="#d2e6ff" stroke-width="5"/><path d="M83 87H115M96 87V217" stroke="#b8d6ff" stroke-dasharray="3 3"/><text x="105" y="159">15 м</text></g>':'')+
 '<g fill="none"><path d="M73 '+h+' Q'+((end+73)/2)+' '+(h-rise/2)+' '+end+' 217" stroke="#b7deff" stroke-width="2" stroke-dasharray="4 5"/><path d="M73 '+h+'l93 -53.694" class="vector" marker-end="url(#point)"/></g>'+trajectory+
 '<text x="166" y="'+(h-58)+'">v₀</text><path d="M332 54v53" class="vector" marker-end="url(#point)"/><text x="343" y="84">g</text>'
 return '<svg viewBox="0 0 400 250" class="plate" aria-label="'+(slope?'Брусок на наклонной плоскости':tower?'Траектория камня, брошенного с башни':'Траектория тела, брошенного под углом')+'" role="img"><defs><pattern id="plateGrid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 0H24V24" fill="none" stroke="#aacbff" opacity=".28"/></pattern><marker id="point" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path fill="#ffd6b4" d="M0 0L6 3 0 6Z"/></marker></defs><rect width="400" height="250" fill="url(#plateGrid)"/>'+base+body+'</svg>'
}

function todayScreen(root,api){
 const u=api.user,student=u.role==='student',teacher=u.role==='teacher',helper=u.role==='assistant',parent=u.role==='parent',staff=teacher||helper
 const now=Date.now(),people=api.students
 const pretty=(at,withTime=true)=>Number.isFinite(+at)?new Date(at).toLocaleString('ru-RU',{day:'numeric',month:'short',...(withTime?{hour:'2-digit',minute:'2-digit'}:{})}):'Срок не указан'
 const rows=allowed('work')?workRows(api):[]
 const need=rows.filter(r=>r.group==='todo'),papers=rows.filter(r=>r.state==='sent')
 const grades=rows.filter(r=>r.review).sort((a,b)=>b.review.at-a.review.at)
 const progress=student&&allowed('work')?api.read('work',u.id,{}).progress||{}:{}
 const xp=Object.values(progress).reduce((total,x)=>total+(Number(x.xp)||0),0)
 const consent=parent&&api.read('family','family:'+u.child,{})?.consent
 const approved=!parent||consent?.granted===true&&consent.by===u.id&&!!consent.id
 const lessons=allowed('office')?(api.read('office','public',{}).lessons||[]).filter(x=>!x.cancelled&&(!u.group||x.group===u.group)).sort((a,b)=>a.start.localeCompare(b.start)):[]
 const upcoming=lessons.filter(x=>Date.parse(x.start)>now).slice(0,3)
 const attendance=student&&allowed('office')?api.read('office','private:'+u.id,{}).attendance:{}
 const missed=lessons.filter(l=>attendance?.[l.id]==='absent').at(-1)
 const run=student&&allowed('exam')?api.read('exam',u.id,{}).runs?.find(r=>!r.done):null
 const help=[]
 if(staff&&allowed('sheets'))for(const person of people){
  const pages=api.read('sheets',person.id,{}).pages||{}
  for(const [page,p] of Object.entries(pages))if(p?.help)help.push({person,page:+page,at:p.help})
 }
 help.sort((a,b)=>a.at-b.at)
 const ask=help[0],paper=papers[0],next=need[0]
 const actions=[]
 const link=(id,opts,label,css,key)=>{
  if(!allowed(id))return ''
  actions.push({id,opts})
  return '<button class="'+css+'" data-today="'+(actions.length-1)+'" data-focus-key="'+esc(key||id)+'">'+label+'</button>'
 }
 const arrow='<span aria-hidden="true" class="route-arrow">→</span>'
 const initial=({teacher:['Сегодня в классе','Посмотреть занятость группы и ответы учеников.'],assistant:['Работа группы','Проверьте новые поручения и вопросы учеников.'],student:['Продолжить практику','Новых заданий пока нет. Можно вернуться к темам предыдущих занятий.'],parent:['Учёба ребёнка','Откройте отчёт за неделю, чтобы увидеть занятия и результаты.']})[u.role]
 const fallback=({teacher:['sheets','office','config'],student:['study','lab','exam','office','sheets','work'],assistant:['desk','inbox','sheets','work'],parent:['family','inbox','ledger']})[u.role].find(allowed)
 let focus={title:initial[0],desc:initial[1],to:fallback,text:fallback?titleOf(fallback):'',tag:student?'Самостоятельная работа':u.name}
 if(student&&run)focus={title:run.kind==='exam'?'Пробный экзамен':'Продолжить тренировку',tag:'Незавершённая попытка',desc:run.kind==='exam'&&run.end?'Срок сдачи · '+pretty(run.end):'Вернитесь к текущему заданию. Ответы сохранены в браузере.',to:'exam',text:'Открыть попытку'}
 else if(student&&next){
  const revision=next.state==='revise',photo=next.state==='photo'
  focus={title:next.name,tag:(revision?'Доработка':photo?'Письменное решение':next.started?'Черновик':'Домашнее задание')+'   /   '+(next.late?'Срок прошёл · ':'До ')+pretty(next.at),desc:revision?next.review.comment||'Исправьте отмеченные места и пришлите работу ещё раз.':photo?'Ответ уже верный. Осталось отправить фотографию решения.':next.started?'Сохранённый черновик откроется вместе с заданием.':next.task.problemId==='tower'?'Рассчитайте время падения камня. Введите ответ и приложите фото решения.':'Запишите решение и проверьте ответ. Если понадобится, откройте подсказку.',to:'work',params:next.options,problem:next.task.problemId,text:revision?'Исправить работу':photo?'Приложить фото':next.started?'Продолжить решение':'Решить задачу'}
 }else if(staff&&ask)focus={title:ask.person.name+' просит помощи',tag:'Лист класса   /   '+pretty(ask.at),desc:'Задание № '+(ask.page+1)+'. Откройте запись ученика, чтобы указать следующий шаг.',to:'sheets',params:{studentId:ask.person.id,page:ask.page},text:'Открыть лист'}
 else if(staff&&paper)focus={title:paper.name,tag:'На проверке   /   '+paper.person.name,desc:'Получено '+pretty(paper.paper.at)+'. '+(teacher?'Оставьте пометки и выставьте балл.':'Подготовьте комментарий для преподавателя.'),to:'work',params:paper.options,problem:paper.task.problemId,text:teacher?'Проверить решение':'Посмотреть работу'}
 else if(student&&missed)focus={title:missed.title,tag:'Пропущенное занятие',desc:'Посмотрите, что было на уроке, и откройте задание по теме.',to:'office',params:{lessonId:missed.id},text:'Догнать занятие'}
 else if(student&&grades[0]){
  const g=grades[0]
  focus={title:g.name,tag:'Проверено   /   '+g.review.score+' из '+g.review.max,desc:g.review.comment||'Откройте работу и посмотрите оценку.',to:'work',params:g.options,problem:g.task.problemId,text:'Посмотреть проверку'}
 }else if(student&&papers.length)focus={title:'Работа у преподавателя',tag:'Ожидает проверки',desc:'Оценка и комментарий появятся здесь после проверки.',to:allowed('study')?'study':'work',text:allowed('study')?'Повторить материал':'Посмотреть работу',params:allowed('study')?{}:papers[0].options}
 else if(parent&&!approved&&allowed('family'))focus={title:'Доступ к занятиям',tag:'Кабинет семьи',desc:'Проверьте условия хранения учебных данных. Пока нет согласия, кабинет ребёнка закрыт.',to:'family',text:'Посмотреть условия'}
 else if(teacher&&upcoming.length)focus={title:upcoming[0].title,tag:'Следующий урок   /   '+pretty(Date.parse(upcoming[0].start)),desc:'Откройте занятие, чтобы проверить состав группы, материалы и домашнюю работу.',to:'office',params:{lessonId:upcoming[0].id},text:'Открыть занятие'}
 if(!focus.to)focus={title:'Разделы отключены',tag:'Кабинет',desc:'Преподаватель может вернуть их в настройках платформы.'}
 const listRow=(r,i)=>{
  const status=r.late?'Срок прошёл':r.label
  const caption=(staff?r.person.name+' · ':'')+(r.review?r.review.score+' из '+r.review.max+' · '+pretty(r.review.at):r.paper?'Сдано '+pretty(r.paper.at):'До '+pretty(r.at))
  return link('work',r.options,'<span class="task-index">'+String(i+1).padStart(2,'0')+'</span><span class="task-copy"><b>'+esc(r.name)+'</b><small>'+esc(caption)+'</small>'+(r.review?.comment?'<span class="excerpt">'+esc(r.review.comment)+'</span>':'')+'</span><span class="tag '+(r.late||r.state==='revise'?'warn':r.group==='done'?'ok':'')+'">'+status+'</span>'+arrow,'today-task','work-'+r.person.id+'-'+r.task.id)
 }
 const filters=[['all','Все'],['pending','На проверке'],['todo',staff?'Не сдано':'К решению'],['done','Готово']]
 const initialFilter=staff&&papers.length?'pending':'all'
 const tab=params.tab||initialFilter
 const feed=allowed('work')?'<section class="assignments"><h2>'+(staff?'Работы учеников':'Мои задания')+'</h2><div class="filterset" role="group" aria-label="Состояние работы">'+filters.map(([key,text])=>'<button data-filter="'+key+'" data-focus-key="tab-'+key+'" aria-pressed="'+(tab===key)+'">'+text+' <span>'+(key==='all'?rows:rows.filter(r=>r.group===key)).length+'</span></button>').join('')+'</div><div id="todayTasks"></div>'+(teacher?link('work',{},'Выдать задание группе '+arrow,'text-link'):'')+'</section>':''
 const schedule=allowed('office')?'<section class="day-list"><h2>Ближайшие занятия</h2>'+(upcoming.map(l=>{
  const d=new Date(l.start)
  return link('office',{lessonId:l.id},'<span class="cal"><b>'+d.getDate()+'</b>'+esc(d.toLocaleString('ru-RU',{month:'short'}))+'</span><span class="task-copy"><b>'+esc(l.title)+'</b><small>'+esc(l.start.slice(11,16))+' · '+esc(api.groups.find(g=>g.id===l.group)?.name||'Группа')+'</small></span>'+arrow,'today-lesson',l.id)
 }).join('')||'<p class="muted">Занятия пока не назначены.</p>')+link('office',{},'Открыть расписание '+arrow,'text-link')+'</section>':''
 let extra=''
 if(staff&&help.length)extra='<section><h2>Нужна помощь · '+help.length+'</h2>'+help.map(x=>link('sheets',{studentId:x.person.id,page:x.page},esc(x.person.name)+' · № '+(x.page+1)+arrow,'today-line',x.person.id+'-'+x.page)).join('')+'</section>'
 if(student&&missed)extra=link('office',{lessonId:missed.id},'Пропущено · '+esc(missed.title)+arrow,'today-line','missing')
 const shortcuts=({student:['study','skills','lab','exam','space'],teacher:['skills','desk','sheets','config'],assistant:['desk','inbox','sheets'],parent:['family','ledger','inbox']})[u.role].map(id=>link(id,{},esc(titleOf(id))+arrow,'today-line')).join('')
 const roleName={teacher:'Мой класс',student:'Сегодня',parent:'Кабинет семьи',assistant:'Моя группа'}[u.role]
 const stat=student&&allowed('work')?'<span class="xp">'+xp+' XP</span><span>'+rows.filter(r=>r.group==='done').length+' из '+rows.length+' готово</span>':staff?'<span>Проверить · '+papers.length+'</span><span>Просьб о помощи · '+help.length+'</span>':''
 root.innerHTML='<div class="day-head"><div><div class="eyebrow">'+esc(new Date().toLocaleString('ru-RU',{weekday:'long',day:'numeric',month:'long'}))+'</div><h1>'+roleName+'</h1></div><div class="day-count">'+stat+'</div></div>'+
  '<section class="lead"><div class="lead-copy"><div class="lead-tag">'+esc(focus.tag)+'</div><h2>'+esc(focus.title)+'</h2><p>'+esc(focus.desc)+'</p>'+link(focus.to,focus.params||{},esc(focus.text)+arrow,'lead-go','lead')+'</div>'+physicsPlate(focus.problem)+'</section>'+
  '<div class="daily-grid"><div>'+extra+feed+(!feed&&shortcuts?'<h2>Разделы</h2>'+shortcuts:'')+'</div><div>'+schedule+(feed&&shortcuts?'<section><h2>'+(staff?'Управление':'Для практики')+'</h2>'+shortcuts+'</section>':'')+(parent&&approved?'<section><h2>Отчёт за неделю</h2>'+link('family',{period:'week'},'Открыть отчёт '+arrow,'today-line','weekly')+link('family',{period:'month'},'Открыть месяц '+arrow,'today-line','monthly')+'</section>':'')+'</div></div>'
 const n=actions.length
 const filterBy=key=>{
  const node=root.querySelector('#todayTasks')
  if(!node)return
  actions.length=n
  const shown=rows.filter(r=>key==='all'||key===r.group)
  node.innerHTML=shown.length?shown.map(listRow).join(''):'<p class="emptyDay muted">'+(rows.length?'В этом разделе нет работ.':'Пока нет назначенных заданий.')+'</p>'
  root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===key)))
 }
 filterBy(tab)
 root.onclick=e=>{
  const b=e.target.closest('button')
  if(!b||!root.contains(b))return
  if(b.dataset.filter){
   params={...params,tab:b.dataset.filter}
   history.replaceState(historyPoint('home',params),'','#home');filterBy(params.tab)
  }else if(b.dataset.today){
   const action=actions[+b.dataset.today]
   if(action)api.go(action.id,action.opts)
  }
 }
}
