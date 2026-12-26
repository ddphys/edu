import { groups, exercise } from './cases.mjs'
import { diagram } from './diagrams.mjs'
import { restore, grade, advance, selectReport, writer } from './progress.mjs'

let serial=0
function el(tag,cls='',text) {
  const node=document.createElement(tag)
  if(cls) node.className=cls
  if(text!==undefined) node.textContent=text
  return node
}
function button(action,title,cls='',value) {
  const b=el('button',cls,title)
  b.type='button'
  b.dataset.action=action
  if(value!==undefined) b.dataset.value=value
  return b
}
function picker(action,title,key,active) {
  const b=button(action,title,'u-'+action,key)
  b.setAttribute('aria-pressed',String(active))
  return b
}
const modeNames={scale:'Шкалы приборов',si:'Перевод в СИ'}
const notices={
  loading:'Загружаем прогресс…', saving:'Сохраняем…', saved:'Прогресс сохранён',
  failed:'Не удалось загрузить прогресс. Повторите загрузку.',
  conflict:'Изменения не сохранены. В другом окне уже есть новая версия. Загрузите её, чтобы продолжить.',
  error:'Не удалось сохранить прогресс. Повторите сохранение или загрузите последнюю версию.'
}

export async function mount(root,ctx) {
  const id='units-'+(++serial)+'-'
  const note=el('div','u-notice')
  const panel=el('div','u-panel')
  const status=el('span','u-status')
  status.setAttribute('role','status')
  note.setAttribute('role','alert')
  root.replaceChildren(note,panel)
  let state,store,item,track,key,input,closed=false,loading=false
  const drafts=new Map()
  const listeners=new AbortController()
  function cleanup() {
    closed=true
    store?.close()
    listeners.abort()
  }
  if(ctx.signal.aborted) { cleanup(); return cleanup }
  ctx.signal.addEventListener('abort',cleanup,{once:true,signal:listeners.signal})

  function notify(code) {
    if(closed) return
    const warn=['error','conflict','failed'].includes(code)
    status.textContent=warn?'Не сохранено':notices[code]
    note.replaceChildren()
    note.hidden=!warn
    if(!warn) return
    note.append(el('strong','',notices[code]))
    if(code==='error') note.append(button('retry','Сохранить ещё раз'))
    note.append(button('reload',state?'Загрузить без местных изменений':'Загрузить снова'))
  }
  async function load() {
    if(closed||loading) return
    loading=true
    if(!state) panel.replaceChildren(el('p','',notices.loading))
    panel.inert=true
    note.replaceChildren()
    try {
      const data=await ctx.load()
      if(closed) return
      const next=restore(data)
      store?.close()
      store=writer(ctx,notify)
      state=next
      input=null
      drafts.clear()
      notify('saved')
      render()
    } catch {
      if(!closed) {
        if(!state) panel.replaceChildren()
        notify('failed')
      }
    } finally {
      loading=false
      if(!closed) panel.inert=false
    }
  }

  function toolbar() {
    const modes=el('div','u-modes')
    modes.setAttribute('role','group')
    modes.setAttribute('aria-label','Тренажёр')
    for(const [mode,topics] of Object.entries(groups)) {
      const b=picker('mode','',mode,state.mode===mode)
      const tracks=Object.keys(topics).map(k=>state.tracks[k])
      const total=field=>tracks.reduce((sum,t)=>sum+t[field],0)
      b.append(el('strong','',modeNames[mode]),el('span','','Решено '+total('solved')+' · самостоятельно '+total('solo')))
      modes.append(b)
    }
    const row=el('div','u-row')
    const topics=el('div','u-topics')
    topics.setAttribute('role','group')
    topics.setAttribute('aria-label','Вид задания')
    for(const [k,name] of Object.entries(groups[state.mode])) topics.append(picker('topic',name,k,key===k))
    row.append(topics,status)
    return [modes,row]
  }

  function figure() {
    const fig=el('figure','u-figure')
    const surface=el('div','u-surface')
    surface.append(diagram(item,id+'description'))
    const caption=el('figcaption')
    const details=el('details')
    const desc=el('p','',item.description)
    desc.id=id+'description'
    details.append(el('summary','','Описание рисунка'),desc)
    caption.append(details)
    fig.append(surface,caption)
    return fig
  }

  function form() {
    const f=el('form','u-form')
    const label=el('label','','Ответ в '+item.unit)
    label.htmlFor=id+'number'
    const line=el('div','u-line')
    input=el('input')
    input.id=label.htmlFor
    input.type='text'
    input.inputMode='decimal'
    input.autocomplete='off'
    input.spellcheck=false
    input.value=drafts.get(key) || ''
    input.setAttribute('aria-describedby',id+'format '+id+'error')
    const sign=button('sign','±','u-sign')
    sign.setAttribute('aria-label','Изменить знак числа')
    const field=el('div','u-field')
    field.append(input,el('span','',item.unit))
    line.append(field)
    if(key==='temp'||key==='move') line.append(sign)
    const format=el('small','u-format','Подойдут запятая и точка. Введите число без единиц.')
    format.id=id+'format'
    const error=el('div','u-error')
    error.id=id+'error'
    error.setAttribute('role','alert')
    const actions=el('div','u-actions')
    const submit=el('button','primary','Проверить')
    submit.type='submit'
    actions.append(submit)
    if(!track.hinted && !track.missed) actions.append(button('hint','Подсказка'))
    f.append(label,line,format,error,actions)
    if(track.hinted && !track.missed) {
      const hint=el('p','u-hint',item.hint)
      hint.tabIndex=-1
      f.append(hint)
    }
    return f
  }

  function feedback() {
    const box=el('section','u-feedback')
    const title=el('h3',track.done?'u-ok':'u-wrong',track.done?'Верно · '+item.answer+' '+item.unit:'Пока неверно. Проверьте расчёт')
    title.tabIndex=-1
    const steps=el('ol')
    for(const step of item.steps) steps.append(el('li','',step))
    box.append(title,steps)
    if(track.done && item.extra) {
      const q=item.extra
      const part=el('div','u-extra')
      part.append(el('h4','','Запись с погрешностью'),el('p','',q.question))
      const answers=el('div','u-actions')
      q.choices.forEach((text,i)=>{
        const b=picker('choice',text,i,i===track.choice)
        b.disabled=track.choice===q.index
        answers.append(b)
      })
      part.append(answers)
      if(track.choice>=0) {
        const ok=track.choice===q.index
        const msg=el('p',ok?'u-ok':'u-wrong',(ok?'Верно. ':'Проверьте запись. ')+q.explain)
        msg.tabIndex=-1
        part.append(msg)
      }
      box.append(part)
    }
    return box
  }

  function render(focus) {
    key=state[state.mode]
    track=state.tracks[key]
    item=exercise(key,track.turn)
    input=null
    const card=el('div','u-card')
    const task=el('div','u-task')
    const title=el('h2','',item.question)
    title.tabIndex=-1
    task.append(el('div','u-caption','Опыт '+String(track.turn+1).padStart(2,'0')),title,el('p','u-condition',item.condition))
    if(!track.done) task.append(form())
    if(track.done||track.missed) task.append(feedback())
    const actions=el('div','u-actions u-next')
    if(key==='force' && track.done) {
      actions.append(button('link','К удлинению пружины →','u-link'))
    }
    actions.append(button('next',track.done?'Следующий пример':'Другой пример',track.done?'primary':'u-link'))
    task.append(actions)
    card.append(figure(),task)
    const foot=el('p','u-foot','Самостоятельно — верный ответ с первой попытки без подсказки. В зачёт идёт числовой ответ.')
    panel.replaceChildren(...toolbar(),card,foot)
    if(focus) panel.querySelector(focus)?.focus()
  }

  function commit(focus) {
    render(focus)
    store.push(state)
  }
  function clearError() {
    input.removeAttribute('aria-invalid')
    panel.querySelector('.u-error').textContent=''
  }
  root.addEventListener('input',event=>{
    if(event.target===input) clearError()
  },{signal:listeners.signal})
  root.addEventListener('submit',event=>{
    event.preventDefault()
    if(!input || loading || track.done) return
    const result=grade(track,item,input.value)
    if(result==='invalid') {
      input.setAttribute('aria-invalid','true')
      panel.querySelector('.u-error').textContent='Введите одно число, например 0,25 или −1.5. До 48 знаков.'
      input.focus()
      return
    }
    if(track.done) drafts.delete(key)
    else drafts.set(key,input.value)
    commit('.u-feedback h3')
  },{signal:listeners.signal})

  root.addEventListener('click',event=>{
    const b=event.target.closest('button[data-action]')
    if(!b || loading || b.disabled) return
    const {action,value}=b.dataset
    if(action==='retry') return void store.retry()
    if(action==='reload') return void load()
    if(action==='sign') {
      const v=input.value.trim()
      input.value=/^[−-]/.test(v)?v.slice(1):'-'+v.replace(/^\+/,'')
      clearError()
      input.focus()
      return
    }
    if(input && input.value) drafts.set(key,input.value)
    else drafts.delete(key)
    let focus='h2'
    if(action==='mode') {
      state.mode=value
      focus='.u-mode[aria-pressed=true]'
    } else if(action==='topic') {
      state[state.mode]=value
      focus='.u-topic[aria-pressed=true]'
    } else if(action==='next') {
      if(!advance(track)) return ctx.toast('Все примеры по этой теме пройдены. Выберите другую тему.')
      drafts.delete(key)
    } else if(action==='hint') {
      track.hinted=true
      focus='.u-hint'
    } else if(action==='choice') {
      selectReport(track,Number(value))
      focus='.u-extra p[tabindex]'
    } else if(action==='link') {
      state.mode='si'
      state.si='spring'
    } else return
    commit(focus)
  },{signal:listeners.signal})
  await load()
  return cleanup
}
