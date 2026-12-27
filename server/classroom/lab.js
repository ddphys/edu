// Both examples are independent of course grades, submissions and XP.
const labState = { experiment: 'landing', elevation: 0, trials: { 0: {}, 10: {} }, tower: 10, time: 1 }
const labDecimal = (value, places) => value.toFixed(places).replace('.', ',')

function labFlight(speed, angle, h) {
  const radians = angle * Math.PI / 180
  const vx = speed * Math.cos(radians), vy = speed * Math.sin(radians)
  const end = (vy + Math.sqrt(vy * vy + 20 * h)) / 10
  return { vx, vy, end, range: vx * end, y: t => Math.max(0, h + vy * t - 5 * t * t) }
}

// Exact quadratic arc, with the control point on the launch tangent.
function labArc(f, h, x, y, width) {
  return `M${x(0)} ${y(h)} Q${x(width / 2)} ${y(h + f.vy * f.end / 2)} ${x(width)} ${y(0)}`
}

function labAxes(time) {
  const x = v => 39 + v * (time ? 200 : 8), y = v => 268 - v * (time ? 16 : 8)
  const cols = time ? [0, 0.5, 1, 1.5, 2] : [0, 10, 20, 30, 40, 50]
  const rows = time ? [0, 2.5, 5, 7.5, 10, 12.5, 15] : [0, 5, 10, 15, 20, 25, 30]
  const lines = `<g class="lab-axes">
    ${cols.map(v => `<path d="M${x(v)} 28V273"/><text x="${x(v)}" y="291" text-anchor="middle">${String(v).replace('.', ',')}</text>`).join('')}
    ${rows.map(v => `<path d="M34 ${y(v)}H439"/><text x="29" y="${y(v) + 5}" text-anchor="end">${String(v).replace('.', ',')}</text>`).join('')}
    <path d="M39 27V268H442" class="lab-axis"/>
    <text x="39" y="15">Высота, м</text>
    <text x="439" y="316" text-anchor="end">${time ? 'Время, с' : 'Расстояние, м'}</text>
  </g>`
  return { x, y, lines }
}

function labLandingPlot(h, locked) {
  const { x, y, lines } = labAxes(false)
  const strokes = [30, 60].map((angle,i) => {
    const f = labFlight(20,angle,h)
    const colour = i ? 'lab-orange' : 'lab-blue'
    const guide = `<g class="${colour}" transform="translate(${x(0)} ${y(h)}) rotate(${-angle})">
      <path class="lab-curve ${i?'lab-dash':''}" d="M0 0H110"/>
      <path d="M110 0L99 -5V5Z" fill="currentColor"/></g>
      <text class="${colour}" x="${x(0) + 119 * f.vx / 20}" y="${y(h) - 119 * f.vy / 20 + 4}">${angle}°</text>`
    if (!locked) return guide
    const top = f.vy / 10, peak = f.y(top)
    return `<g class="${colour}">
      <path class="lab-curve ${i?'lab-dash':''}" d="${labArc(f,h,x,y,f.range)}"/>
      <circle cx="${x(f.range)}" cy="${y(0)}" r="${i ? 4 : 7}" fill="${i ? 'currentColor' : 'var(--paper)'}" stroke="currentColor" stroke-width="2.5"/>
      <text x="${x(top*f.vx)}" y="${y(peak)-12}" text-anchor="middle">${angle}°</text></g>`
  }).join('')
  const alt = locked ? (h ? 'При броске под углом 30° мяч пролетает 47,3 м, а под углом 60° — 39,7 м.' : 'Дальность обоих бросков — 34,6 м.') : `Направления бросков с высоты ${h} м. Обе стрелки одинаковой длины.`
  return `<svg class="lab-plot" viewBox="-10 -3 468 328" role="img" aria-label="${alt}">${lines}
    ${h ? '<path d="M39 188H51V268H39Z" fill="var(--muted)" opacity=".35"/>' : ''}
    ${strokes}<circle cx="39" cy="${y(h)}" r="5" fill="var(--ink)"/></svg>`
}

function labTimePlot() {
  const { tower:h, time:t } = labState
  const { x, y, lines } = labAxes(true)
  const f = labFlight(10,30,h)
  return `<svg class="lab-plot" viewBox="-10 -3 468 328" role="img" aria-label="График зависимости высоты от времени. Оранжевая линия отмечает предполагаемый момент падения на землю — через 1 с после броска.">
    ${lines}
    <path class="lab-curve lab-orange lab-dash" d="M${x(1)} 28V268"/>
    <path class="lab-curve lab-blue" d="${labArc(f,h,x,y,f.end)}"/>
    <circle cx="${x(f.end)}" cy="268" r="5" stroke="var(--blue)" stroke-width="2.5" fill="var(--paper)"/>
    <g id="lab-marker">${labMarker(t,f.y(t))}</g>
  </svg>`
}

function labMarker(t,height) {
  const x = 39 + 200*t, y = 268 - 16*height
  return `<path d="M39 ${y}H${x}V268" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="2 4" fill="none"/>
    <circle cx="${x}" cy="${y}" r="13" fill="var(--blue)" opacity=".14"/>
    <circle cx="${x}" cy="${y}" r="6" fill="var(--blue)" stroke="var(--paper)" stroke-width="2"/>`
}

function labHeightToggle(h) {
  return `<div class="lab-toggle" role="group" aria-label="Высота броска">
    ${[0,10].map(v=>`<button type="button" data-lab="height" data-value="${v}" aria-pressed="${v===h}">${v?'Башня, 10 м':'С земли'}</button>`).join('')}
  </div>`
}

function labLegend(first, second) {
  return `<div class="lab-legend"><span><i class="lab-blue"></i>${first}</span><span><i class="lab-orange"></i>${second}</span></div>`
}

function labLanding() {
  const h = labState.elevation, { pick, locked } = labState.trials[h]
  const answers = { low:'30°', high:'60°', tie:'Одинаково' }
  const correct = h ? 'low' : 'tie'
  const first = labFlight(20,30,h), second = labFlight(20,60,h)
  const row = (angle,f) => `<div><b>${angle}°</b><span>${labDecimal(f.end,2)} с</span><strong>${labDecimal(f.range,1)} м</strong></div>`
  return `<section class="lab-stage" aria-labelledby="lab-question">
    <div class="lab-question"><p class="eyebrow">01 / Предскажите дальность</p>
      <h2 id="lab-question">Какой мяч улетит дальше?</h2>
      <p>Оба мяча бросают ${h ? 'с одной и той же башни высотой 10&nbsp;м' : 'с уровня земли'} со скоростью <b>20 м/с</b>. Сравните дальность полёта по горизонтали.</p>
      ${labHeightToggle(h)}
    </div>
    <figure class="lab-chart">${labLegend('Бросок под 30°','Бросок под 60°')}${labLandingPlot(h,locked)}
      <figcaption>${locked ? 'Кружки отмечают места падения мячей.' : 'Стрелки показывают начальные скорости. Подтвердите прогноз, чтобы увидеть обе траектории.'}</figcaption>
    </figure>
    <div class="lab-actions">
      ${locked ? `<div class="lab-verdict" role="status" tabindex="-1">
        <h3>${pick===correct ? 'Прогноз подтвердился.' : 'Результат оказался другим.'} ${h ? 'Дальше летит мяч, брошенный под углом 30°.' : 'Дальность одинакова.'}</h3>
        <p class="muted">Ваш ответ — «${answers[pick]}». Оба мяча падают на землю.</p>
        <div class="lab-table"><div><span>Угол</span><span>Время полёта</span><span>Дальность</span></div>${row(30,first)}${row(60,second)}</div>
        <p>${h ? 'При броске с башни полёт под углом 30° длится на 0,73 с дольше, чем при броске с земли, а под углом 60° — на 0,50 с дольше. При меньшем угле горизонтальная скорость больше, поэтому мяч улетает дальше.' : 'При большем угле мяч дольше остаётся в воздухе, но медленнее движется по горизонтали. Когда высота броска совпадает с высотой приземления, эти два эффекта в точности уравновешивают друг друга.'}</p>
      </div>
      <div class="lab-row"><button type="button" class="primary" data-lab="swap">${h ? 'Сравнить с броском с земли' : 'Попробовать бросок с башни'}</button><button type="button" class="link" data-lab="again">Повторить опыт</button></div>`
      : `<h3>Выберите ответ</h3>
        <div class="lab-choices" role="group" aria-label="Какой мяч улетит дальше?">
        ${Object.entries(answers).map(([key,label])=>`<button type="button" data-lab="pick" data-value="${key}" aria-pressed="${pick===key}">${label}</button>`).join('')}</div>
        <button type="button" class="primary" data-lab="lock" ${pick?'':'disabled'}>Подтвердить прогноз</button>`}
    </div>
  </section>`
}

function labReadout(t,h) {
  const f = labFlight(10,30,h)
  const height = f.y(t), vy = 5 - 10*t
  const state = t===0 ? 'Бросок' : t===0.5 ? 'Верхняя точка' : t>=f.end-1e-6 ? 'Падение на землю' : t===1 ? 'Мяч снова на высоте броска' : t<0.5 ? 'Мяч поднимается' : 'Мяч опускается'
  return `<div class="lab-values"><span><small>Время</small>${labDecimal(t,2)} с</span><span><small>Высота</small>${labDecimal(height,2)} м</span><span><small>Модуль вертикальной скорости</small>${labDecimal(Math.abs(vy),1)} м/с</span></div>
    <p class="lab-status"><b>${state}.</b> ${h ? (t===1 ? 'Мяч всё ещё на высоте 10 м над землёй.' : t===2 ? 'Полёт длился 2 с, вдвое дольше прогноза.' : 'Сравните отметку 1 с с моментом падения на землю.') : (t===1 ? 'Мяч падает на землю ровно через 1 с после броска.' : 'И бросок, и приземление происходят на уровне земли.')}</p>`
}

function labBreak() {
  const { tower:h, time:t } = labState
  return `<section class="lab-stage" aria-labelledby="lab-question">
    <div class="lab-question"><p class="eyebrow">02 / Проверьте решение</p>
      <h2 id="lab-question">Когда можно удвоить время подъёма?</h2>
      <p>Мяч бросают ${h ? 'с башни высотой 10 м' : 'с земли'} под углом <b>30°</b> к горизонту со скоростью <b>10 м/с</b>.</p>
      <blockquote>«Подъём занимает 0,5 с, значит, мяч упадёт на землю через 1 с».<cite>Пример ответа ученика</cite></blockquote>
      ${labHeightToggle(h)}
    </div>
    <figure class="lab-chart">${labLegend('Высота мяча','Предполагаемое приземление')}${labTimePlot()}
      <figcaption class="lab-formula">y(t) = ${h ? '10 + ' : ''}5t − 5t²</figcaption>
    </figure>
    <div class="lab-actions">
      <label class="lab-scrub" for="lab-time">Выберите момент полёта</label>
      <input type="range" id="lab-time" aria-label="Время с начала полёта в секундах" min="0" max="${h?2:1}" step=".01" value="${t}" aria-valuetext="${labDecimal(t,2)} с">
      <div class="lab-marks">
        <button class="link" type="button" data-lab="seek" data-value="0">Бросок</button>
        <button class="link" type="button" data-lab="seek" data-value="0.5">Верхняя точка</button>
        ${h?'<button class="link" type="button" data-lab="seek" data-value="1">Прогноз</button>':''}
        <button class="link" type="button" data-lab="seek" data-value="${h?2:1}">На земле</button>
      </div>
      <div id="lab-values" aria-live="polite" aria-atomic="true">${labReadout(t,h)}</div>
      <p class="lab-insight">Если удвоить время подъёма, получится время возвращения мяча на <b>высоту броска</b>. ${h ? 'Попробуйте бросить мяч с уровня земли и сравните результаты.' : 'Здесь это и есть время полёта, потому что высоты броска и приземления совпадают.'}</p>
    </div>
  </section>`
}

function labPage() {
  const landing = labState.experiment==='landing'
  return `<div class="lab-page">
    <header class="lab-heading"><h1>Эксперименты</h1><p class="muted">Модели полёта · Без сопротивления воздуха · g = 10 м/с² · Без очков опыта</p></header>
    <div class="lab-nav" role="group" aria-label="Выберите эксперимент">
      <button type="button" data-lab="experiment" data-value="landing" aria-pressed="${landing}">Предскажите дальность</button>
      <button type="button" data-lab="experiment" data-value="break" aria-pressed="${!landing}">Проверьте решение</button>
    </div>
    ${landing?labLanding():labBreak()}
  </div>`
}

function labSeek(t) {
  labState.time = t
  const slider = document.getElementById('lab-time')
  slider.value = t
  slider.setAttribute('aria-valuetext', labDecimal(t,2)+' с')
  document.getElementById('lab-values').innerHTML = labReadout(t,labState.tower)
  document.getElementById('lab-marker').innerHTML = labMarker(t,labFlight(10,30,labState.tower).y(t))
}

document.addEventListener('input',event=>{
  if(event.target.id==='lab-time') labSeek(event.target.valueAsNumber)
})
document.addEventListener('click',event=>{
  const button = event.target.closest('button[data-lab]')
  if(!button) return
  const {lab, value} = button.dataset
  const page = button.closest('.lab-page')
  const trial = labState.trials[labState.elevation]
  let focus = `[data-lab="${lab}"][data-value="${value}"]`
  switch(lab) {
    case 'experiment': labState.experiment=value; break
    case 'height':
      if(labState.experiment==='landing') labState.elevation=Number(value)
      else { labState.tower=Number(value); labState.time=1 }
      break
    case 'pick':
      if(trial.locked) return
      trial.pick=value
      page.querySelectorAll('[data-lab="pick"]').forEach(b=>b.setAttribute('aria-pressed', String(b===button)))
      page.querySelector('[data-lab="lock"]').disabled=false
      return
    case 'lock':
      if(!trial.pick || trial.locked) return
      trial.locked=true
      focus='.lab-verdict'
      break
    case 'swap':
      labState.elevation=10-labState.elevation
      focus=`[data-lab="height"][data-value="${labState.elevation}"]`
      break
    case 'again':
      labState.trials[labState.elevation]={}
      focus='[data-lab="pick"]'
      break
    case 'seek': labSeek(Number(value)); return
    default: return
  }
  page.outerHTML=labPage()
  const target = document.querySelector('.lab-page '+focus)
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'nearest'})
})

export { labPage }
