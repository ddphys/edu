function room_air(c) {
  const {tasks, index, mem, esc} = c
  const n = tasks.length, active = index >= 0
  const num = i => String(i + 1).padStart(2, '0')
  const signal = t => t.status === 'correct' ? 3 : t.status === 'skipped' || t.errors ? 0 : t.hints ? 1 : 2
  const state = t => t.status === 'skipped' ? 'Ответ открыт' : ['Есть ошибки','С подсказкой','Без ответа','Верно'][signal(t)]
  const weak = tasks.map((t,i) => i).filter(i => tasks[i].status === 'pending').sort((a,b) => signal(tasks[a])-signal(tasks[b]) || tasks[b].errors-tasks[a].errors)
  const i = active ? index : mem.channel ?? weak[0] ?? 0
  mem.channel = i
  const task = tasks[i]
  const events = mem.events ||= []
  const before = events.length
  tasks.forEach((t,k) => {
    const old = mem.previous?.[k]
    const record = (kind,label) => events.push({k,kind,label:old ? label : 'Сводка · ' + label})
    if (t.errors > (old?.errors || 0)) record('error','Ошибок: ' + t.errors)
    if (t.hints > (old?.hints || 0)) record('hint','Подсказок: ' + t.hints)
    if (old?.status !== t.status && t.status !== 'pending')
      record('end',state(t) + ' · ' + t.xp + ' XP')
  })
  mem.previous = tasks.map(({errors,hints,status}) => ({errors,hints,status}))
  if (active && index !== mem.last) events.push({k:i,kind:'read',label:'Условие открыто'})
  mem.last = index
  if (events.length !== before) mem.cursor = null
  const control = (action,label,attrs='') => `<button type="button" data-air="${action}" ${attrs}>${label}</button>`
  c.click = b => {
    const action = b.dataset.air
    if (!action) return false
    if (action === 'filter') {
      mem.onlyErrors = !mem.onlyErrors
      mem.cursor = null
    } else if (action === 'prev' || action === 'next') {
      mem.cursor = Number(b.dataset.position) + (action === 'prev' ? -1 : 1)
    } else {
      const k = action === 'dial' ? (i+1)%n : action === 'weak' ? weak[0] : Number(action)
      if (active) { c.open(k); return true }
      mem.channel = k
      mem.focus = action === 'weak' ? String(k) : action
      c.update()
      return true
    }
    const panel = b.closest('.air-log')
    panel.innerHTML = replay()
    const target = panel.querySelector('[data-air="' + action + '"]')
    const fallback = action === 'prev' ? 'next' : 'prev'
    const focus = target?.disabled ? panel.querySelector('[data-air="' + fallback + '"]') : target
    focus?.focus({preventScroll:true})
    return true
  }
  c.after = root => {
    const room = root.querySelector('.rm-air')
    if (!room || !mem.focus) return
    const btn = room.querySelector('[data-air="' + mem.focus + '"]')
    btn?.focus({preventScroll:true})
    mem.focus = null
  }
  const wave = t => {
    const h = [11,24,39,58][signal(t)]
    return `<svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 66 L8 65 14 66 18 63 20 66 28 66 33 62 36 65 41 ${66-h*.25} 45 ${66-h*.68} 48 ${66-h*.55} 50 ${66-h} 53 ${66-h*.74} 55 ${66-h*.78} 61 62 65 65 71 62 74 66 84 65 88 62 90 66 100 66 V70 H0Z"/></svg>`
  }
  const spectrum = tasks.map((t,k) => control(k,`${wave(t)}<b>${num(k)}</b>`,
    `aria-pressed="${i===k}" aria-label="Канал ${num(k)}. ${esc(t.title)}. ${state(t)}" data-level="${signal(t)}"`)).join('')
  const current = `<div class="air-current"><small>Канал</small><strong>${num(i)}</strong><span>${state(task)}</span></div>`
  const deck = `<div class="air-deck">${current}<div class="air-scale" role="group" aria-label="Каналы задач">${spectrum}</div>
    ${n>1 ? control('dial','<span></span>',`class="air-dial" style="--turn:${-135+i*270/(n-1)}deg" aria-label="Следующий канал" title="Следующий канал"`) : ''}</div>`
  const entry = `<div class="air-preview" aria-live="polite">
    <div class="air-line"><small>Приём / ${num(i)}</small><b>${esc(String(task.xp))} / ${esc(String(task.max))} XP</b></div>
    <h2>${esc(task.title)}</h2><div class="rich prompt">${task.text}</div>
    <button class="air-send" data-room-pick="${i}">${task.status==='pending'?'Ответить':'Открыть разбор'} <span aria-hidden="true">↗</span></button>
  </div>`
  const replay = () => {
    const log = mem.onlyErrors ? events.filter(e => e.kind === 'error') : events
    const cursor = Math.min(mem.cursor ?? log.length - 1, log.length - 1)
    const event = log[cursor]
    return `
    <div class="air-line"><h2>Журнал эфира</h2>${control('filter','Только ошибки',`aria-pressed="${!!mem.onlyErrors}"`)}</div>
    <div class="air-tape" aria-live="polite">${event ? `<small>Повтор · ${cursor+1} / ${log.length}</small>
      <button data-room-pick="${event.k}"><b>${num(event.k)} / ${esc(tasks[event.k].title)}</b><span>${esc(event.label)} ↗</span></button>` :
      `<p>${mem.onlyErrors?'Ошибок пока нет.':'Здесь появятся открытия задач, подсказки и результаты проверки.'}</p>`}</div>
    ${log.length>1 ? `<div class="air-shuttle">${control('prev','← Раньше',`data-position="${cursor}" ${cursor===0?'disabled':''}`)}${control('next','Позже →',`data-position="${cursor}" ${cursor===log.length-1?'disabled':''}`)}</div>` : ''}
    <div class="air-list">${log.slice(-5).reverse().map(e => `<button data-room-pick="${e.k}" data-kind="${e.kind}" aria-label="Канал ${num(e.k)}. ${esc(tasks[e.k].title)}. ${esc(e.label)}"><b>${num(e.k)}</b><span>${esc(e.label)}</span>↗</button>`).join('')}</div>
    <button class="air-result" data-room-result>Итоги работы <span>→</span></button>
    `
  }
  return `<section class="rm-air${active?' air-live':''}" lang="ru">
    <div class="air-top"><div><small>Радиорубка / ${esc(String(c.due))}</small><h1>${esc(c.title)}</h1></div>
    <b>${esc(String(c.xp))} / ${esc(String(c.max))} XP</b></div>
    ${deck}
    <div class="air-strip">
      ${active?'<button data-room-pick="-1">← К приёмнику</button>':'<span>Выбери канал. Низкий сигнал — ошибка или открытый ответ, высокий — верное решение.</span>'}
      ${weak.length && weak[0]!==i ? control('weak','К задаче '+num(weak[0])+' без решения →') : ''}
    </div>
    <div class="air-body"><div class="air-desk">${active?'<small>Приём / Условие</small>'+c.solve():entry}</div><aside class="air-log">${replay()}</aside></div>
  </section>`
}
export { room_air }
