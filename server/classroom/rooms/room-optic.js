function room_optic(c) {
  const {tasks, index, mem:m, esc:e} = c
  const n = tasks.length, working = index >= 0, step = 360 / n
  const wrap = i => (i % n + n) % n
  const num = i => String(i + 1).padStart(2, '0')
  const state = t => t.status === 'correct' ? 'Решено' : t.status === 'skipped' ? 'Ответ открыт' : 'Без ответа'
  if (working) m.optic = index
  if (!tasks[m.optic]) m.optic = Math.max(0, tasks.findIndex(t => t.status === 'pending'))
  const i = m.optic
  const keys = tasks.map((t,j) => {
    const a = j * step * Math.PI / 180
    return `<button type="button" class="ot-key" data-ot="${j}" ${working ? 'data-room-pick="'+j+'"' : ''}
      style="--x:${50+44*Math.sin(a)}%;--y:${50-44*Math.cos(a)}%"
      aria-label="${num(j)}. ${e(t.title)}. ${state(t)}" aria-current="${j === i}"
      title="${e(t.title)}">${num(j)}${t.status === 'pending' ? '' : '<sup>'+(t.status === 'correct'?'✓':'–')+'</sup>'}</button>`
  }).join('')
  const result = '<button type="button" class="ot-link" data-room-result>Итоги ↗</button>'
  if (working) {
    const guide = m.guide ?? 0
    c.input = input => {
      if (!input.matches('[data-ot-guide]')) return
      m.guide = Number(input.value)
      const box = input.closest('.rm-optic')
      box.style.setProperty('--line',m.guide+'%')
      box.querySelector('.ot-line').hidden = !m.guide
      input.setAttribute('aria-valuetext',m.guide ? m.guide+'%' : 'Выключена')
    }
    return `<section class="rm-optic ot-work" style="--line:${guide}%">
      <div class="ot-tools"><button type="button" class="ot-link" data-room-pick="-1">← Шкала</button>
      <nav aria-label="Задачи">${keys}</nav>${result}</div>
      <div class="ot-sheet"><label class="ot-guide">Линейка
      <input data-ot-guide type="range" min="0" max="100" value="${guide}" aria-valuetext="${guide ? guide+'%' : 'Выключена'}">
      <span>0 — выкл.</span></label>
      <div class="ot-page"><div class="ot-line" aria-hidden="true" ${guide?'':'hidden'}></div>${c.solve()}</div></div></section>`
  }
  const rings = Array.from({length:94},(_,k)=>`<circle r="${3+k*2.76}"/>`).join('')
  const scale = Array.from({length:180},(_,k)=>`<path transform="rotate(${2*k})" d="M0 -242v${k%5?5:13}"/>`).join('')
  c.after = root => {
    const box = root.querySelector('.rm-optic'), dial = box.querySelector('.ot-dial')
    const aperture = box.querySelector('.ot-go'), buttons = box.querySelectorAll('.ot-key')
    let angle = i*step, drag
    function turn(deg, snap) {
      angle = snap ? Math.round(deg/step)*step : deg
      dial.style.setProperty('--angle',angle+'deg')
      const j = wrap(Math.round(angle/step))
      if (m.optic === j) return
      m.optic = j
      buttons.forEach((b,k)=>b.setAttribute('aria-current',String(k===j)))
      aperture.dataset.roomPick = j
      aperture.querySelector('b').textContent = num(j)
      box.querySelector('.ot-name').textContent = tasks[j].title
      box.querySelector('.ot-state').textContent = state(tasks[j])
    }
    function move(delta) { turn(angle + delta*step,true) }
    box.addEventListener('keydown', ev => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || n===1) return
      const d = {ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[ev.key]
      if (!d) return
      ev.preventDefault()
      move(d)
      aperture.focus({preventScroll:true})
    })
    function bearing(ev) {
      const r = dial.getBoundingClientRect()
      return Math.atan2(ev.clientY-r.top-r.height/2,ev.clientX-r.left-r.width/2)*180/Math.PI
    }
    dial.onpointerdown = ev => {
      if (n===1 || !ev.isPrimary || ev.button!==0 || ev.target.closest('button')) return
      drag = {id:ev.pointerId,last:bearing(ev)}
      dial.setPointerCapture(ev.pointerId)
      dial.classList.add('ot-moving')
    }
    dial.onpointermove = ev => {
      if (drag?.id !== ev.pointerId) return
      const now = bearing(ev)
      turn(angle+(now-drag.last+540)%360-180,false)
      drag.last = now
    }
    dial.onlostpointercapture = ev => {
      if (drag?.id !== ev.pointerId) return
      drag = null
      dial.classList.remove('ot-moving')
      turn(angle,true)
    }
    box.onclick = ev => {
      const b = ev.target.closest('[data-ot],[data-turn]')
      if (!b) return
      if (b.dataset.turn) move(Number(b.dataset.turn))
      else {
        const delta = wrap(Number(b.dataset.ot)-m.optic)
        move(delta>n/2 ? delta-n : delta)
      }
    }
  }
  const arrow = (dir,label) => n===1 ? '' : `<button type="button" class="ot-arrow" data-turn="${dir}" aria-label="${label}"><svg viewBox="0 0 72 40" aria-hidden="true" style="transform:scaleX(${dir})"><path d="M2 20H68L50 2M68 20L50 38"/></svg></button>`
  return `<section class="rm-optic ot-field">
    <div class="ot-meta"><div><strong>${e(c.title)}</strong><span>${e(c.due)}</span></div>${result}</div>
    <div class="ot-axis">${arrow(-1,'Предыдущая задача')}
    <div class="ot-dial" style="--angle:${i*step}deg">
    <svg class="ot-scale" viewBox="-300 -300 600 600" aria-hidden="true"><circle r="242"/>${scale}</svg>
    <div class="ot-lens"><svg viewBox="-215 -215 430 430" aria-hidden="true">
      <g transform="translate(-17 0)">${rings}</g><g class="ot-float">${rings}</g>
    </svg></div>
    <div class="ot-index" aria-hidden="true"></div>${keys}
    <button type="button" class="ot-go" data-room-pick="${i}"><b>${num(i)}</b>Решать</button>
    </div>${arrow(1,'Следующая задача')}</div>
    <div class="ot-caption" aria-live="polite" aria-atomic="true"><span class="ot-state">${state(tasks[i])}</span>
    <h2 class="ot-name">${e(tasks[i].title)}</h2></div>
    <div class="ot-foot"><span>Решено ${tasks.filter(t=>t.status==='correct').length} из ${n}</span>
    <span>${n===1?'Нажмите на центр':'Вращайте диск или выберите номер'}</span></div>
  </section>`
}
export { room_optic }
