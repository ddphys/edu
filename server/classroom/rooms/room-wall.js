function room_wall(c) {
  const {tasks:t, index:i, mem:m, esc:e} = c
  const ids = t.map((_, k) => k), n = ids.length, edit = i < 0
  const pending = k => t[k].status === 'pending'
  const remaining = ids.filter(pending)
  const presets = [
    ['На время', 'Сначала задачи без фото и с меньшим максимумом XP.'],
    ['На технику', 'Сначала задачи с большим максимумом XP.'],
    ['Восстановление', 'Сначала задачи с ошибками, затем с подсказками.']
  ]
  const compare = [
    (a,b) => Number(t[a].attach)-Number(t[b].attach) || t[a].max-t[b].max,
    (a,b) => t[b].max-t[a].max,
    (a,b) => t[b].errors-t[a].errors || t[b].hints-t[a].hints
  ]
  const route = m.route ?? ids
  const order = [...route, ...ids.filter(k => !route.includes(k))]
  const pos = order.indexOf(i)
  const next = [...order.slice(pos+1), ...order.slice(0,pos)].find(pending)
  const first = order.find(pending) ?? order[0]
  const state = k => t[k].status === 'correct' ? 'Верно' : pending(k) ?
    [t[k].attach?'Фото':'',t[k].errors?'Ошибок: '+t[k].errors:'',t[k].hints?'Подсказок: '+t[k].hints:''].filter(Boolean).join(' · ') : 'Ответ открыт'
  const label = k => e('№ '+(k+1)+' · '+t[k].title+' · '+state(k))
  c.click = b => {
    const {grip, climb} = b.dataset
    if (grip != null) {
      const k = Number(grip)
      const picked = m.mode === 'custom' ? route : []
      m.route = picked.includes(k) ? picked.filter(x=>x!==k) : [...picked,k]
      m.mode = 'custom'
    } else if (climb != null) {
      m.mode = climb
      m.route = climb === 'reset' ? undefined : [...ids].sort(compare[Number(climb)])
    } else return false
    m.focusWall = grip != null ? '[data-grip="'+Number(grip)+'"]' : '[data-climb="'+climb+'"]'
    c.update()
    return true
  }
  c.after = root => {
    const room = root.querySelector('.rm-wall') || root
    if (m.focusWall) {
      room.querySelector(m.focusWall)?.focus({preventScroll:true})
      delete m.focusWall
    }
    const forward = room.querySelector('.w-forward')
    const standard = room.querySelector('.verdict [data-h="next"]')
    if (standard && forward) standard.replaceWith(forward)
  }
  const layouts = [
    [],[[50,52]],[[32,72],[65,32]],[[29,78],[67,55],[40,27]],
    [[26,80],[61,65],[37,45],[72,25]],
    [[28,81],[60,70],[35,54],[70,40],[45,23]],
    [[25,82],[60,73],[37,59],[74,48],[32,35],[62,21]],
    [[23,82],[56,76],[78,61],[40,58],[22,39],[56,35],[78,19]],
    [[24,83],[57,77],[78,63],[40,59],[21,44],[57,41],[78,24],[39,22]]
  ]
  const xy = layouts[n]
  const shapes = [
    'M7 39 Q5 26 22 18 Q53 1 78 13 Q98 25 93 42 Q89 53 70 52 L25 60 Q9 59 7 39Z',
    'M12 32 Q18 10 37 9 L77 15 Q99 21 88 38 L70 57 Q60 65 41 57 L14 49 Q6 45 12 32Z',
    'M9 38 Q13 19 43 8 Q55 4 66 13 L91 37 Q99 52 80 56 L27 57 Q4 56 9 38Z'
  ]
  const hold = k => {
    const [x,y] = xy[k], rank = route.indexOf(k)
    const on = rank>=0 && (m.route != null || !edit || n===1)
    const mark = pending(k) ? '' : t[k].status==='correct' ? '✓' : '–'
    const path = shapes[k%3]
    return `<button type="button" class="w-hold ${on?'w-lit':''} ${i===k?'w-here':''} ${mark?'w-done':''}"
      style="left:${x}%;top:${y}%;--tilt:${[-11,9,-16,15,6,-8,14,-6][k]}deg"
      title="${label(k)}" aria-label="${label(k)}${on?' · Шаг '+(rank+1):''}"
      ${edit && n>1 ? 'data-grip="'+k+'" aria-pressed="'+on+'"' : 'data-room-pick="'+k+'"'} ${i===k?'aria-current="step"':''}>
      <svg aria-hidden="true" viewBox="0 0 100 70">
        <path d="${path}" transform="translate(0 7)" fill="var(--rim)"/>
        <path d="${path}" fill="var(--grip)"/>
        <path d="M16 34 Q30 10 66 16 Q37 17 16 34" fill="white" opacity=".68"/>
        <path d="M24 49 Q70 52 84 35 Q79 55 24 49" opacity=".13"/>
        <circle cx="74" cy="32" r="4.3" fill="#142035"/><circle cx="74" cy="33" r="2" fill="#91a1af"/>
      </svg><b>${k+1}</b>${on?'<small>'+ (rank+1) +'</small>':''}${mark?'<em>'+mark+'</em>':''}</button>`
  }
  const points = (m.route == null && edit ? [] : route).map(k=>xy[k].join(',')).join(' ')
  const wall = `<div class="w-rock" role="group" aria-label="Зацепы">
    <svg class="w-face" viewBox="0 0 600 760" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#2347a4" d="M0 0H600V760H0Z"/>
      <path fill="#3158c1" d="M0 0H470L220 387 0 515Z"/>
      <path fill="#172e73" d="M600 60L220 387 600 697Z"/>
      <path fill="#1c388c" d="M0 515L220 387 355 760H0Z"/>
      <path fill="#4367cf" d="M470 0H600V60L220 387Z"/>
      <path stroke="#081a4c" stroke-width="2" opacity=".5" fill="none" d="M470 0L220 387 0 515M600 60L220 387 355 760M220 387L600 697"/>
      <g fill="#0b1948" opacity=".6"><path d="M0 156L113 240 0 411ZM600 340L481 409 600 596ZM117 760L279 658 432 760Z"/></g>
      <path fill="#ff643e" d="M0 131L113 219 0 365ZM600 311L481 390 600 543ZM117 760L279 643 432 760Z"/>
      <path fill="#ff9771" d="M0 131L113 219 35 236ZM600 311L481 390 565 398ZM117 760L279 643 251 730Z"/>
      <path fill="#bc3827" d="M0 365L113 219 35 236ZM600 543L481 390 565 398ZM117 760L251 730 432 760Z"/>
    </svg>
    <div class="w-bolts"></div>
    <svg class="w-face" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" fill="none" stroke="#e1ff67" stroke-width="3" stroke-dasharray="6 6" vector-effect="non-scaling-stroke"/></svg>
    <div class="w-brand"><svg viewBox="0 0 48 30" width="42" aria-hidden="true"><path fill="currentColor" d="M0 29L19 1H29L10 29ZM16 29L35 1H45L26 29ZM32 29L42 14L48 29Z"/></svg> Скалодром</div>
    ${ids.map(hold).join('')}
    ${edit && n>1?'<div class="w-guide">Выбери зацепы по порядку</div>':''}<div class="w-count">Верно　${t.filter(a=>a.status==='correct').length} / ${n}</div>
  </div>`
  const planner = `<div class="w-planner">
    <div class="w-meta">${e(c.due)} · ${e(String(c.xp))} / ${e(String(c.max))} XP</div>
    <h1>${e(c.title)}</h1>
    ${n>1?`<div class="w-modes">${presets.map(([name],j)=>`<button data-climb="${j}" aria-pressed="${m.mode===String(j)}">${name}</button>`).join('')}</div>
    <p class="w-tip">${presets[m.mode]?.[1] || 'Нажимай на зацепы в нужном порядке. Повторное нажатие уберёт зацеп из маршрута.'}</p>`:''}
    <div class="w-line"><strong>Маршрут</strong>${n>1?'<button data-climb="reset">Сбросить</button>':''}</div>
    <div class="w-track" aria-live="polite">${order.map((k,j)=>`<span class="${j>=route.length?'w-later':''}">${k+1}</span>`).join('')}</div>
    ${route.length<n?'<p class="w-tip">Остальные задачи идут после выбранных.</p>':''}
    <button class="w-go" data-room-pick="${first}">${remaining.length?'Начать с № '+(first+1):'Посмотреть № '+(first+1)} <span>↗</span></button>
    <div class="w-list">${order.map(k=>`<button data-room-pick="${k}"><b>${k+1}</b><span>${e(t[k].title)}${state(k)?'<small>'+e(state(k))+'</small>':''}</span><small>${e(String(pending(k)?t[k].max:t[k].xp))} XP</small></button>`).join('')}</div>
  </div>`
  return `<section class="rm-wall ${edit?'w-plan':'w-active'}" lang="ru">${wall}<div class="w-side">
    ${edit?planner:`<div class="w-line"><button data-room-pick="-1">← Изменить маршрут</button><strong>Шаг ${pos+1} / ${n}</strong></div>
      ${c.solve()}
      ${!pending(i)?`<button class="w-go w-forward" ${next==null?'data-room-result':'data-room-pick="'+next+'"'}>${next==null?'Итоги':'Следующий зацеп · № '+(next+1)} <span>↗</span></button>`:''}`}
    ${edit || pending(i)?'<button class="w-results" data-room-result>Итоги работы →</button>':''}
  </div></section>`
}
export { room_wall }
