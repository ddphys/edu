import {takeFocusAssignment} from '../focus/handoff.mjs'
const labels={pending:'В работе',correct:'Решено',skipped:'Отложено'}
function node(tag,text,cls){
  const n=document.createElement(tag)
  if(text!=null)n.textContent=text
  if(cls)n.className=cls
  return n
}
function control(text,fn,cls){
  const b=node('button',text,cls)
  b.type='button'
  b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}finally{b.disabled=false}}
  return b
}
export async function mount(root,ctx){
  const [{assignments},prefs]=await Promise.all([ctx.api('/study'),ctx.load()])
  let current,bookmark=assignments.find(a=>a.id===prefs.current&&a.state.status==='pending')
  let mode=prefs.mode==='topics'?'topics':'focus',filter='',timer,active=false
  const drafts=new Map(),retry=new Map(),resumes=new Map()
  const persist=()=>ctx.save({mode,current:bookmark?.state.status==='pending'?bookmark.id:null})
    .catch(e=>{if(!ctx.signal.aborted)ctx.toast('Не удалось сохранить место. '+e.message)})
  function focusAnswer(){
    const field=root.querySelector('form input:not([readonly]):not(:disabled)')
    const target=field??root.querySelector('.question')
    target?.focus()
  }
  function open(a){
    const continuing=bookmark===a||a.state.okParts?.some(Boolean)
    current=a
    if(a.state.status==='pending')bookmark=a
    active=true
    render();persist()
    if(continuing)focusAnswer()
    else root.querySelector('.question')?.focus()
  }
  function render(){
    clearInterval(timer)
    const toolbar=node('div',null,'dash-actions')
    const tabs=node('div',null,'view-tabs')
    for(const [v,title] of [['focus','Дальше по плану'],['topics','Все задачи']]){
      const button=control(title,()=>{active=false;mode=v;render();persist();root.querySelector('.view-tabs [aria-pressed=true]')?.focus()})
      button.setAttribute('aria-pressed',String(v===mode&&!active));tabs.append(button)
    }
    const option=node('label'),hide=node('input');hide.type='checkbox';hide.checked=ctx.user.hideXp
    hide.onchange=async()=>{
      hide.disabled=true
      try{const u=await ctx.api('/settings',{hideXp:hide.checked});ctx.user.hideXp=u.hideXp;render();root.querySelector('.dash-actions input')?.focus()}
      catch(e){hide.checked=ctx.user.hideXp;ctx.toast(e.message)}
      finally{hide.disabled=false}
    }
    option.append(hide,' Скрывать XP');toolbar.append(tabs,option)
    root.replaceChildren(toolbar)
    if(!assignments.length){root.append(node('p','Заданий пока нет. Можно повторить формулы.'));links();return}
    if(active){play(current);return}
    const resume=bookmark?.state.status==='pending'?bookmark:null
    if(mode==='topics'){
      if(resume){
        const back=control('Продолжить задачу «'+resume.task.title+'»',()=>open(resume),'primary')
        back.style.maxWidth='100%'
        back.style.overflowWrap='anywhere'
        root.append(back)
      }
      list(true);return
    }
    const pending=assignments.filter(a=>a.state.status==='pending')
    const solved=assignments.filter(a=>a.state.status==='correct').length
    const skipped=assignments.filter(a=>a.state.status==='skipped').length
    const next=resume??pending[0]??assignments.find(a=>a.state.status==='skipped')
    const action=resume?'Продолжить задачу':next?.state.status==='skipped'?'К отложенной задаче':'Решить задачу'
    const panel=node('div',null,'focus-panel')
    const left=node('div')
    left.append(node('div',next?next.task.topic+'   /   Уровень '+next.task.level:'Задания выполнены','focus-tag'),
      node('h2',next?.task.title??'Пора повторить материал'),
      node('p',next?.task.text??'Разберите решения или выберите тренировку.'),
      control(next?action:'Посмотреть решения',()=>next?open(next):(mode='topics',render())))
    const meta=node('div',null,'focus-meter')
    const dial=node('div',null,'study-dial');dial.style.setProperty('--fraction',String(100*solved/assignments.length)+'%')
    dial.append(node('strong',solved+' / '+assignments.length))
    meta.append(dial,node('span','Выполнено'))
    panel.append(left,meta)
    const score=node('div',null,'dash-stats')
    const stats=[['Решено',solved],['Отложено',skipped],['В работе',pending.length]]
    if(!ctx.user.hideXp)stats.push(['XP',assignments.reduce((v,a)=>v+a.state.xp,0)])
    for(const [label,num] of stats){const box=node('div');box.append(node('strong',num),node('span',label));score.append(box)}
    root.append(panel,score)
    links();list(false)
  }
  function links(){
    const links=node('div',null,'quick-links')
    for(const s of ctx.sections.filter(s=>['cards','atlas','planner','exam'].includes(s.slug))){
      links.append(control(s.name+'  ↗',()=>ctx.go(s.slug)))
    }
    root.append(links)
  }
  function list(all){
    const heading=node('div',null,'dash-actions')
    heading.append(node('h2',all?'По темам':'Задания преподавателя'))
    if(all){
      const select=node('select');select.setAttribute('aria-label','Тема')
      select.append(new Option('Все темы',''))
      for(const topic of new Set(assignments.map(a=>a.task.topic)))select.append(new Option(topic,topic))
      select.value=filter
      select.onchange=()=>{filter=select.value;render();root.querySelector('select')?.focus()}
      heading.append(select)
    }
    root.append(heading)
    const rows=all?[...assignments].sort((a,b)=>a.task.topic.localeCompare(b.task.topic,'ru')):assignments
    for(const a of rows.filter(a=>!all||!filter||a.task.topic===filter)){
      const row=control(null,()=>open(a),'dash-row')
      const name=node('span');name.append(node('strong',a.task.title),node('small',a.task.topic+'  /  '+(a.task.type==='number'?'Числовой ответ':'Выбор ответа')))
      const status=node('span',labels[a.state.status],a.state.status)
      row.append(name,status,node('span','›'));root.append(row)
    }
  }
  function play(a){
    const {task,state}=a
    const question=node('section',null,'question');question.tabIndex=-1
    question.append(node('small',task.topic+'  /  Уровень '+task.level),node('h2',task.title),node('p',task.text))
    root.append(question)
    for(const [i,h] of a.hints.entries())question.append(node('p','Подсказка '+(i+1)+'. '+h,'hint-box'))
    if(state.status==='skipped'){
      question.append(node('p','Задача отложена. Черновик исчезнет при выходе из раздела или обновлении страницы. Решение откроется после верного ответа.'),control('Продолжить решение',async()=>{
        const prior=resumes.get(a.id)
        const req=prior??{id:a.id,kind:'resume',requestId:crypto.randomUUID()}
        resumes.set(a.id,req)
        try{
          let result
          try{result=await ctx.api('/act',req)}
          catch(e){if(e.status!==409)throw e}
          // A receipt can predate a later skip or completion in another tab.
          const fresh=(await ctx.api('/study')).assignments.find(x=>x.id===a.id)
          if(ctx.signal.aborted)return
          resumes.delete(a.id)
          if(!fresh){ctx.toast('Задача недоступна. Обновите страницу.');return}
          Object.assign(a,fresh)
          if(!active){render();return}
          if(current!==a)return
          open(a)
        }catch(e){if(!ctx.signal.aborted)ctx.toast(e.message+' Повторите действие для проверки.')}
      },'primary'))
      return
    }
    if(state.status!=='pending'&&state.status!=='correct'){
      question.append(node('p','Обновите страницу, чтобы проверить состояние задачи.'))
      return
    }
    if(state.status==='correct'){
      question.append(node('strong',labels[state.status]+(ctx.user.hideXp?'':'   +'+state.xp+' XP'),'grade-label'),node('p',a.solution,'solution-box'))
      const next=assignments.find(x=>x.state.status==='pending')
      question.append(control(next?'Следующая задача':'К списку задач',()=>next?open(next):(mode='topics',active=false,render()),'primary'))
      return
    }
    const form=node('form'),inputs=[],draft=drafts.get(a.id)??[]
    function field(label,type,value,i){
      const box=node('label',null,'answer-'+type),input=node('input')
      input.type=type;input.name=type==='text'?'part'+i:'choice'
      if(type==='text'){
        if(state.okParts[i]){
          // Another tab may have earned this part. Never label our draft as verified.
          inputs.push({value:''})
          form.append(node('p',label+' — зачтено ✓','grade-label'))
          return
        }
        input.value=draft[i]??'';input.maxLength=128;input.autocomplete='off'
        box.append(node('span',label),input)
      }else{
        input.value=String(value);input.disabled=!!state.tried?.includes(value)
        input.checked=!input.disabled&&draft.includes(value)
        box.append(input,node('span',label))
      }
      inputs.push(input);form.append(box)
    }
    if(task.type==='number'){
      for(const [i,p] of (task.parts??[{label:'Числовой ответ без единиц'}]).entries())field(p.label,'text',null,i)
    }else{
      form.append(node('small',task.multiple?'Выберите все верные варианты':'Выберите один вариант'))
      task.options.forEach((value,i)=>field(value,task.multiple?'checkbox':'radio',i,i))
    }
    const collect=()=>task.type==='number'?inputs.map(x=>x.value):inputs.filter(x=>x.checked).map(x=>Number(x.value))
    const noDraft=!drafts.has(a.id)&&(state.okParts?.some(Boolean)||state.hintsUsed>0||state.errors>0)
    form.append(node('small',noDraft?'Черновик не восстановлен. Заполните оставшуюся часть задания.':
      'После выхода из раздела или обновления страницы черновик исчезнет.'))
    form.oninput=()=>drafts.set(a.id,collect())
    const actions=node('div',null,'player-actions'),result=node('p',null,'feedback')
    result.setAttribute('role','status')
    const submit=node('button','Проверить','primary');submit.type='submit'
    const skip=control('Отложить',()=>act('skip'))
    actions.append(submit)
    if(state.hintsUsed<task.hintCount)actions.append(control('Подсказка '+(state.hintsUsed+1)+' из '+task.hintCount,()=>act('hint')))
    actions.append(skip)
    form.append(actions,result);question.append(form)
    form.onsubmit=e=>{e.preventDefault();act('submit')}
    let busy=false
    function tick(){
      const sec=Math.ceil((state.lockUntil-Date.now())/1000)
      submit.disabled=busy||sec>0
      submit.textContent=sec>0?'Повтор через '+sec+' с':'Проверить'
      if(sec<=0)clearInterval(timer)
    }
    timer=setInterval(tick,300);tick()
    async function act(kind){
      if(busy)return
      busy=true
      const payload={id:a.id,kind,...(kind==='submit'?{input:collect()}:{})}
      const previous=retry.get(a.id),signature=JSON.stringify(payload)
      const req=previous&&previous.signature===signature?previous.req:{...payload,requestId:crypto.randomUUID()}
      retry.set(a.id,{signature,req})
      drafts.set(a.id,collect())
      form.inert=true
      try{
        const r=await ctx.api('/act',req)
        const latest=(await ctx.api('/study')).assignments.find(x=>x.id===a.id)
        const changed=latest&&JSON.stringify(latest.state)!==JSON.stringify(r.assignment.state)
        retry.delete(a.id)
        Object.assign(a,latest??r.assignment)
        if(ctx.signal.aborted||!question.isConnected)return
        render()
        const target=root.querySelector('.feedback')
        if(target)target.textContent=changed?'Состояние обновлено.':r.message||r.note||({locked:'Дождитесь конца паузы.',wrong:'Проверьте ответ ещё раз.'}[r.kind]??'')
        focusAnswer()
      }catch(e){
        result.textContent=e.message+' Повторите то же действие, чтобы проверить сохранение.'
      }finally{busy=false;form.inert=false}
    }
  }
  const target=takeFocusAssignment(ctx.user.id,assignments)
  if(target)open(target)
  else render()
  return ()=>clearInterval(timer)
}
