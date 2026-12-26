import {overview, filterRows, started} from './model.mjs'
import {openPlayer} from './handoff.mjs'

const dateLabel = new Intl.DateTimeFormat('ru', {day:'numeric', month:'short'})
const clock = new Intl.DateTimeFormat('ru', {hour:'2-digit', minute:'2-digit',second:'2-digit'})
const weekdays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']

function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (cls) node.className = cls
  return node
}
function button(label, action, cls) {
  const node = el('button',label,cls)
  node.type = 'button'
  node.onclick = action
  return node
}
function status(a) {
  if (a.state.status === 'correct') return 'Решено'
  if (a.state.status === 'skipped') return 'Отложено'
  return started(a) ? 'В работе' : 'К решению'
}
function progress(a) {
  const {state:s,task:t} = a
  const info = []
  if (t.parts?.length > 1) info.push('Верных частей: '+s.okParts.filter(Boolean).length+' из '+t.parts.length)
  if (s.hintsUsed) info.push('Открыто подсказок: '+s.hintsUsed+' из '+t.hintCount)
  if (s.lockUntil > Date.now()) info.push('Проверка доступна с '+clock.format(s.lockUntil))
  return info.join(' · ')
}
function calendar(days) {
  const box = el('section',null,'fc-week')
  const count = days.reduce((sum,d) => sum+d.count,0)
  const period = dateLabel.format(days[0].date)+' — '+dateLabel.format(days[6].date)
  box.append(el('h2','Решено за неделю'),el('p',period+' · по местному времени','fc-note'))
  const strip = el('ol')
  days.forEach(({date,today,future,count},i) => {
    const day = el('li')
    if (today) day.setAttribute('aria-current','date')
    const value = el('strong',future ? '–' : count, count ? 'fc-hit' : '')
    day.append(el('span',weekdays[i]),value)
    const accessible = el('span',dateLabel.format(date)+(today?', сегодня':'')+
      (future?', день ещё не наступил':', решено: '+count),'fc-sr')
    value.setAttribute('aria-hidden','true')
    day.append(accessible)
    strip.append(day)
  })
  box.append(strip,el('b','Всего за неделю: '+count))
  return box
}

export async function mount(root, ctx) {
  if (ctx.user.role !== 'student') {
    root.replaceChildren(el('p','Откройте кабинет ученика.'))
    return
  }
  let disposed = false, busy = false, pin, warning = '', view, snapshot
  let topic = '', filter = '', selected, origin, dashboard, detail, alert, reload
  const inactive = () => disposed || ctx.signal.aborted

  function notice() {
    alert.textContent = warning
    alert.hidden = !warning
  }
  async function load(refresh) {
    if (busy || inactive()) return
    busy = true
    if (refresh) reload.setAttribute('aria-disabled','true')
    try {
      const [{assignments}, prefs] = await Promise.all([ctx.api('/study'),ctx.load()])
      if (inactive()) return
      snapshot = Date.now()
      pin = prefs?.pin
      view = overview(assignments,ctx.user.id,pin,snapshot)
      if (!view.rows.some(a => a.task.topic===topic)) topic = ''
      warning = ''
      selected = null
      draw()
      if (refresh) {
        reload.focus()
        ctx.toast('Задания обновлены.')
      }
    } catch (error) {
      if (inactive()) return
      if (!view) throw error // Host supplies a retry button for initial failures.
      warning = 'Не удалось обновить данные. Показана предыдущая сводка. Повторите обновление.'
      notice()
    } finally {
      busy = false
      if (!inactive()) reload?.removeAttribute('aria-disabled')
    }
  }

  async function togglePin(a, control) {
    if (busy || warning || inactive()) return
    busy = true
    const next = view.pinned === a ? null : a.id
    control.setAttribute('aria-disabled','true')
    control.textContent = 'Сохраняем…'
    try {
      await ctx.save({pin:next})
      if (inactive()) return
      pin = next
      view = overview(view.rows,ctx.user.id,pin,snapshot)
      ctx.toast(pin ? 'Задача закреплена.' : 'Задача откреплена.')
    } catch (error) {
      if (inactive()) return
      warning = error.status===409 ? 'Список изменился в другой вкладке. Закрепление не сохранено. Обновите данные.'
        : 'Не удалось подтвердить сохранение. Обновите данные перед повтором.'
    } finally {
      busy = false
      if (!inactive()) {
        draw()
        show(a,origin,false)
        ;(warning ? reload : detail.querySelector('.fc-pin')).focus()
      }
    }
  }

  function show(a, from, move=true) {
    if (busy || inactive()) return
    selected = a
    origin = from
    dashboard.hidden = true
    detail.hidden = false
    const back = button('← Ко всем заданиям',close,'fc-back')
    const title = el('h2',a.task.title)
    title.tabIndex = -1
    const meta = el('p',a.task.topic+' · Уровень '+a.task.level+' · '+status(a),'fc-note')
    detail.replaceChildren(back,title,meta,el('p',a.task.text,'fc-body'))
    const summary = progress(a)
    if (summary) detail.append(el('p',summary,'fc-note'))
    for (const [i,hint] of a.hints.slice(0,a.state.hintsUsed).entries()) {
      const item = el('details')
      item.append(el('summary','Подсказка '+(i+1)),el('p',hint,'fc-body'))
      detail.append(item)
    }
    const done = a.state.status==='correct'
    if (done && a.solution) {
      const item = el('details')
      item.append(el('summary','Разбор решения'),el('p',a.solution,'fc-body'))
      detail.append(item)
    }
    const actions = el('div',null,'fc-actions')
    actions.append(button('Перейти к заданиям',() => {
      if (!busy && !inactive()) openPlayer(ctx,a)
    },'primary'))
    if (!done) {
      const control = button(view.pinned===a ? 'Открепить' : 'Закрепить на главной',()=>togglePin(a,control),'fc-pin')
      control.disabled = !!warning
      actions.append(control)
    }
    detail.append(actions,el('p','Если откроется список, выберите «Все задачи» → «'+a.task.title+'».'+
      (a.state.status==='skipped'?' Затем нажмите «Продолжить решение».':''),'fc-note'))
    if (move) title.focus()
  }
  function close() {
    if (busy || !selected || inactive()) return
    selected = null
    detail.hidden = true
    detail.replaceChildren()
    dashboard.hidden = false
    ;(dashboard.querySelector('[data-origin="'+origin+'"]') ?? reload).focus()
  }

  function feature() {
    const a = view.next
    const box = el('section',null,'fc-next')
    if (!a) {
      const complete = view.rows.length>0
      box.append(el('h2',complete?'Все задачи решены':'Заданий пока нет'),
        el('p',complete?'Выберите задачу в списке, чтобы посмотреть разбор.':'Здесь появятся задания преподавателя.'))
      return box
    }
    const resume = started(a) || a.state.status==='skipped'
    const label = view.pinned ? 'Закреплено' : a.state.status==='skipped' ? 'Отложенная задача' :
      resume ? 'Продолжить работу' : 'Следующая задача'
    const open = button(resume?'Продолжить':'Открыть задачу',()=>show(a,'next'),'primary')
    open.dataset.origin = 'next'
    box.append(el('b',label,'fc-kicker'),el('h2',a.task.title),
      el('p',a.task.topic+' · Уровень '+a.task.level))
    if (progress(a)) box.append(el('p',progress(a),'fc-note'))
    box.append(open)
    return box
  }

  function list() {
    const {rows,pending,deferred,solved} = view
    const section = el('section',null,'fc-list')
    const head = el('div',null,'fc-head')
    head.append(el('h2','Все задания'),el('b','Решено '+solved.length+' из '+rows.length))
    const meter = el('progress')
    meter.max = rows.length
    meter.value = solved.length
    meter.setAttribute('aria-label','Решено из всех заданий')
    const tools = el('div',null,'fc-tools')
    const group = el('div',null,'fc-filters')
    group.setAttribute('role','group')
    group.setAttribute('aria-label','Статус задания')
    const select = el('select')
    select.setAttribute('aria-label','Тема')
    for (const name of ['',...new Set(rows.map(a => a.task.topic))]) {
      const option = el('option',name || 'Все темы')
      option.value = name
      select.append(option)
    }
    select.value = topic
    const results = el('div')
    const matches = el('p',null,'fc-note')
    matches.setAttribute('role','status')
    const choices = [['','Все',rows],['pending','К решению',pending],['skipped','Отложено',deferred],['correct','Решено',solved]]
    const buttons = choices.map(([key,label,items]) => {
      const b = button(label+' · '+items.length,()=>{filter=key;update()})
      group.append(b)
      return b
    })
    function update() {
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(choices[i][0]===filter)))
      const items = filterRows(rows,filter,topic)
      matches.textContent = items.length?'Показано: '+items.length+' из '+rows.length:'Нет задач с такими фильтрами.'
      results.replaceChildren()
      for (const a of items) {
        const key = 'row-'+a.id
        const row = button(null,()=>show(a,key),'fc-row')
        row.dataset.origin = key
        const text = el('span')
        text.append(el('strong',a.task.title),el('small',a.task.topic+' · Уровень '+a.task.level+
          (view.pinned===a?' · Закреплено':'')))
        const arrow = el('span','›')
        arrow.setAttribute('aria-hidden','true')
        row.append(text,el('span',status(a),'fc-state fc-'+a.state.status),arrow)
        results.append(row)
      }
    }
    select.onchange = () => { topic = select.value; update() }
    update()
    tools.append(group,select)
    section.append(head,meter,tools,matches,results)
    return section
  }

  function draw() {
    const head = el('div',null,'fc-head')
    reload = button('Обновить',()=>load(true),'fc-reload')
    head.append(el('span','Данные на '+dateLabel.format(snapshot)+', '+clock.format(snapshot),'fc-note'),reload)
    alert = el('p',null,'fc-warning')
    alert.setAttribute('role','alert')
    notice()
    const pair = el('div',null,'fc-pair')
    pair.append(feature(),calendar(view.days))
    dashboard = el('div')
    dashboard.append(pair)
    if (view.rows.length) dashboard.append(list())
    detail = el('section',null,'fc-detail')
    detail.hidden = true
    root.replaceChildren(head,alert,dashboard,detail)
  }
  function keydown(event) {
    if (event.key==='Escape' && selected && !event.defaultPrevented) close()
  }
  await load(false)
  if (inactive()) return
  root.addEventListener('keydown',keydown)
  return () => {
    disposed = true
    root.removeEventListener('keydown',keydown)
    root.replaceChildren()
  }
}
