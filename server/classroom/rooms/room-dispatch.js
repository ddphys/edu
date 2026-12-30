function room_dispatch(c) {
  const {mem:m, tasks, index, esc:e} = c
  const active = index >= 0
  const pad = n => String(n).padStart(2,'0')
  const stops = tasks.map((t,i) => ({i,t,min:t.attach ? 10 : 5}))
  const pending = stops.filter(s => s.t.status === 'pending')
  m.minutes ??= 20
  m.energy ??= 1
  m.elapsed ??= 0
  const plan = () => {
    let left = m.minutes
    m.route = []
    for (const s of pending) {
      if (m.route.length >= [1,3,8][m.energy] || left < s.min) continue
      m.route.push(s.i)
      left -= s.min
    }
  }
  if (!m.route) plan()
  const route = m.route.filter(i => tasks[i]?.status === 'pending')
  const sum = route.reduce((n,i) => n + stops[i].min,0)
  const next = route.find(i => i !== index)
  const elapsed = () => m.elapsed + (m.start == null ? 0 : Date.now() - m.start)
  const time = () => {
    const s = Math.floor(elapsed()/1000)
    return pad(Math.floor(s/60)) + ':' + pad(s%60)
  }
  const clockLabel = () => m.start != null ? 'Пауза' : m.elapsed ? 'Продолжить' : 'Запустить'
  const tick = b => {
    if (!b.isConnected || m.start == null) return
    b.textContent = time()
    setTimeout(() => tick(b),500)
  }
  c.after = root => {
    const b = root.querySelector('.rm-dispatch [data-rd-time]')
    if (b && m.start != null) tick(b)
    if (m.focus) {
      root.querySelector('.rm-dispatch [data-rd="'+m.focus+'"]')?.focus({preventScroll:true})
      m.focus = null
    }
  }
  c.click = button => {
    const key = button.dataset.rd
    if (!key) return
    const [op,val] = key.split('-')
    const n = Number(val)
    if (op === 'clock') {
      const b = button.parentElement.querySelector('[data-rd-time]')
      if (m.start == null) {
        m.start = Date.now()
        tick(b)
      } else {
        m.elapsed = elapsed()
        m.start = null
        b.textContent = time()
      }
      button.textContent = clockLabel()
      return true
    }
    if (op === 'stop') {
      m.route = route.includes(n) ? route.filter(i => i !== n) : [...route,n]
    } else {
      if (op === 'minutes') m.minutes = n
      if (op === 'energy') m.energy = n
      plan()
    }
    m.focus = key
    c.update()
    return true
  }
  const choices = (key,values) => values.map((v,i) => {
    const n = key === 'energy' ? i : v
    return `<button data-rd="${key}-${n}" aria-pressed="${m[key] === n}">${e(String(v))}</button>`
  }).join('')
  const flaps = (v,delay=0) => `<span class="rd-flaps" aria-hidden="true">${[...String(v)].map((a,i) =>
    `<i style="--rd-delay:${delay+i*35}ms">${e(a)}</i>`).join('')}</span>`
  const train = `<svg aria-hidden="true" width="34" height="34" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="6" y="3" width="20" height="21" rx="5"/><path d="M6 15h20M8 8h16M16 8v7M11 24l-6 6m16-6 6 6M8 28h16M10 19h3m6 0h3"/></svg>`
  const clock = `<div class="rd-clock"><span>Секундомер</span><b data-rd-time>${time()}</b><button data-rd="clock">${clockLabel()}</button></div>`
  const score = `<button class="rd-score" data-room-result>Итоги работы · ${e(String(c.xp))} из ${e(String(c.max))} XP ↗</button>`
  const go = next == null ? '' : `<button class="rd-go" data-room-pick="${next}">${active?'Далее №':'Начать с №'} ${next+1}<span>→</span></button>`
  const line = route.map(i => `<button data-room-pick="${i}" aria-label="Открыть задачу ${i+1}" ${i===index?'aria-current="step"':''}>${pad(i+1)}</button>`).join('')
  const shell = html => `<section class="rm-dispatch" lang="ru">${html}</section>`
  if (active) return shell(`<div class="rd-work"><aside>
    <button class="rd-back" data-room-pick="-1">← Изменить маршрут</button>
    <div class="rd-platform">${train} Остановка ${flaps(pad(index+1))}<span class="rd-sr">${index+1}</span></div>
    <p>${e(c.title)} · ${e(c.due)}</p>
    ${clock}
    ${line ? `<div class="rd-track">${line}</div>` : ''}
    ${go || (pending.some(s=>s.i!==index)?'<button class="rd-go" data-room-pick="-1">Выбрать ещё задачи →</button>':'')}
    ${score}</aside><div class="rd-solve">${c.solve()}</div></div>`)
  const rows = stops.map(({t,i,min}) => {
    const chosen = route.includes(i)
    const done = t.status !== 'pending'
    const state = t.status === 'correct' ? 'Решено' : 'Пропуск'
    return `<div class="rd-row ${chosen?'rd-on':''}">
      <button class="rd-open" data-room-pick="${i}">
        <span class="rd-sr">Задача ${i+1}. </span>${flaps(pad(i+1),i*42)}
        <strong>${e(t.title)}</strong>
        <span class="rd-est">≈ ${min} мин</span>
      </button>
      ${done ? `<span class="rd-state">${state}</span>` :
      `<button class="rd-switch" data-rd="stop-${i}" aria-label="Задача ${i+1} в маршруте" aria-pressed="${chosen}"><i></i>${chosen?'В плане':'Позже'}</button>`}
    </div>`
  }).join('')
  return shell(`<div class="rd-entry">
    <header><div class="rd-kicker">${train} Диспетчерская</div><h1>${e(c.title)}</h1><p>${e(c.due)}</p></header>
    <div class="rd-grid">
      <aside class="rd-ticket">
        <h2>Мой маршрут</h2>
        <fieldset><legend>Есть минут</legend>${choices('minutes',[5,10,20,30,60])}</fieldset>
        <fieldset><legend>Сколько сил?</legend>${choices('energy',['Мало','Средне','Много'])}</fieldset>
        <p>Автоподбор до ${[1,3,8][m.energy]} ${m.energy===0?'задачи':'задач'}. Изменишь время или силы — соберём маршрут заново.</p>
        <div class="rd-stub" aria-live="polite">
          <strong>≈ ${sum} из ${m.minutes} мин</strong>
          <p>${sum>m.minutes?'Сверх плана на '+(sum-m.minutes)+' мин':route.length?'В маршруте задач — '+route.length:pending.length?'Добавь задачу на табло':'Новых задач нет'}</p>
        </div>
        ${go || (!pending.length?'<button class="rd-go" data-room-result>Открыть итоги →</button>':'')}
      </aside>
      <div class="rd-board">
        <div class="rd-banner"><h2>Отправления</h2>${clock}</div>
        <div class="rd-track">${line || 'Маршрут пуст'}</div>
        <div class="rd-labels"><span>№</span><span>Задача</span><span>Примерно</span><span>Маршрут</span></div>
        ${rows}
        <p>Включай задачи в нужном порядке. Название открывает задачу сразу.</p>
      </div>
    </div>
    <footer><span>Время указано для планирования. Оно не влияет на баллы.</span>${score}</footer>
  </div>`)
}
export { room_dispatch }
