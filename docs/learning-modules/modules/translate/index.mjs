// All motion is measured in SI units. Time is stored in tenths of a second.
const modes = ['Найди ошибку', 'Перенеси ноль', 'Новые задачи']
const choices = ['diagram', 'graph', 'caption']
const outcomes = ['left', 'still', 'right']
const changes = ['position', 'velocity', 'both', 'neither']

export function initial(mode) {
  if (![0, 1, 2].includes(mode)) throw new RangeError('Неизвестное задание')
  return {
    mode, tick: 0, force: 2, origin: 0, sign: 1, plot: 'position',
    open: false, solved: false, answer: {}, status: '', message: '',
    ball: false, train: false, ballNote: '', trainNote: ''
  }
}

function bounded(value, max) {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError('За пределами шкалы')
  return value
}

export function cart(tick, force = 2) {
  const t = bounded(tick, 40) / 10
  if (![1, 2, 3].includes(force)) throw new RangeError('Неизвестная сила')
  const a = -force / 2
  return { t, x: 3 * t + a * t * t / 2, v: 3 + a * t, a, turn: 6 / force }
}

export function ride(tick, origin = 0, sign = 1) {
  const t = bounded(tick, 50) / 10
  bounded(origin, 6)
  if (![1, -1].includes(sign)) throw new RangeError('Неизвестное направление')
  const east = 6 - 2 * t
  return { t, east, x: sign * (east - origin) || 0, x0: sign * (6 - origin) || 0, v: -2 * sign }
}

export function decimal(raw) {
  const s = typeof raw === 'string' ? raw.trim() : ''
  if (s.length > 16 || !/^[+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)) return null
  return Number(s.replace('−', '-').replace(',', '.'))
}

function result(ok, message, ready = true) {
  return { ok, message, ready }
}

export function assess(task, answer = {}) {
  const { panel, direction, change, atTwo, speed, acceleration, start, slope } = answer
  if (task === 'cart') {
    if (!choices.includes(panel) || !outcomes.includes(direction))
      return result(false, 'Выбери панель и предскажи, как будет двигаться тележка в момент 4 с.', false)
    if (panel === 'diagram') return result(false, 'Стрелка верно показывает измеренную силу. Раздели проекцию силы с учётом знака на 2 кг и сравни результат с наклоном графика.')
    if (panel === 'graph') return result(false, 'Начальная скорость равна +3 м/с. Каждую секунду её проекция уменьшается на 1 м/с. Исчезает ли направленная влево сила, когда скорость равна нулю?')
    if (direction === 'still') return result(false, 'Посмотри на график через секунду после остановки. Сила продолжает изменять скорость, даже когда она на мгновение равна нулю.')
    if (direction === 'right') return result(false, 'В момент 4 с график ниже нуля. В какую сторону направлена отрицательная полуось?')
    return result(true, 'Подпись исправлена. Ускорение постоянно и равно −1 м/с². В момент 3 с равна нулю только скорость. В момент 4 с тележка движется влево со скоростью 1 м/с.')
  }
  if (task === 'ride') {
    if (!changes.includes(change) || decimal(atTwo) === null)
      return result(false, 'Выбери, какой график изменится, и введи координату в метрах с учётом знака.', false)
    if (change === 'neither') return result(false, 'Велосипедист стартует в новом начале координат. Сравни первую точку графика с прежней начальной координатой +6 м.')
    if (change !== 'position') return result(false, 'При переносе нуля из всех координат вычитают одно и то же число. Изменит ли это путь, который велосипедист проезжает на запад за секунду?')
    if (decimal(atTwo) !== -4) return result(false, 'Отсчитывай от старта. За 2 с велосипедист проехал 4 м на запад. Положительное направление по-прежнему на восток.')
    return result(true, 'Если перенести ноль на старт и оставить восток положительным направлением, график координаты опустится на 6 м. Наклон останется равным −2 м/с, поэтому график скорости не изменится. Сравни графики, выбрав положительное направление на запад.')
  }
  if (task === 'ball') {
    if (decimal(speed) === null || decimal(acceleration) === null)
      return result(false, 'Введи оба значения с учётом знака. Если величина равна нулю, введи 0.', false)
    if (decimal(speed) !== 0) return result(false, 'Начни с +20 м/с. За каждую секунду полёта вычитай 10 м/с.')
    if (decimal(acceleration) !== -10) return result(false, 'В верхней точке сила тяжести продолжает действовать. Какой знак у ускорения вниз, если положительное направление — вверх?')
    return result(true, 'В момент 2 с скорость v = 0 м/с, а ускорение a = −10 м/с². Под действием силы тяжести мяч начинает падать.')
  }
  if (task === 'train') {
    if (decimal(start) === null || decimal(slope) === null)
      return result(false, 'Введи начальную координату и скорость с учётом знаков.', false)
    if (decimal(start) !== 40) return result(false, 'Поезд начинает движение с положительной стороны от станции. Отсчитывай начальную координату на запад.')
    if (decimal(slope) !== -5) return result(false, 'Поезд едет на восток. Если ось направлена на запад, координата с каждой секундой растёт или уменьшается?')
    return result(true, 'В единицах СИ x = 40 − 5t. Через 8 с поезд достигает станции, где x = 0 м.')
  }
  throw new RangeError('Неизвестная проверка')
}

export function check(state, task) {
  const r = assess(task, state.answer)
  if (state.mode === 2 && ['ball', 'train'].includes(task)) {
    const next = { ...state, [task]: r.ok, [task + 'Note']: r.message }
    next.solved = next.ball && next.train
    return next
  }
  if (task !== ['cart', 'ride'][state.mode]) throw new RangeError('Проверка относится к другому заданию')
  if (state.solved) return state
  const next = { ...state, status: r.ok ? 'ok' : 'hint', message: r.message,
    open: state.open || r.ready, solved: r.ok }
  if (r.ok && task === 'ride') Object.assign(next, { origin: 6, sign: 1, plot: 'position' })
  return next
}

const n = value => String(+value.toFixed(4)).replace('-', '−').replace('.', ',')
const time = tick => (tick / 10).toFixed(1).replace('.', ',') + ' с'
const signText = sign => sign === 1 ? 'на восток' : 'на запад'
const equation = (x0, v) => 'x = ' + (x0 ? n(x0) + (v > 0 ? ' + ' : ' − ') : v < 0 ? '−' : '') + Math.abs(v) + 't'
const velocity = a => 'v = 3 − ' + (a === -1 ? '' : n(Math.abs(a))) + 't'
const motion = v => v === 0 ? 'неподвижна' : 'движется со скоростью ' + n(Math.abs(v)) + ' м/с ' + (v < 0 ? 'влево' : 'вправо')

function line(x, y, X, Y, cls = 'ink') {
  return `<path class="${cls}" d="M${x} ${y}L${X} ${Y}"/>`
}
function label(x, y, value, cls = '', anchor = 'middle') {
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`
}
function arrow(x, y, length, cls) {
  if (!length) return ''
  const end = x + length
  const inset = end - Math.sign(length) * Math.min(7, Math.abs(length) / 2)
  return `<path class="${cls}" d="M${x} ${y}H${end}M${inset} ${y-4}L${end} ${y}L${inset} ${y+4}"/>`
}
function scale(from, to, step, draw) {
  let out = ''
  for (let i = from; i <= to; i += step) out += draw(i)
  return out
}

function cartScene(c, force) {
  const max = 8
  const X = p => 40 + p * 276 / max
  const x = X(c.x)
  const f = 11 * force
  // Force and velocity have separate scales.
  return label(16, 23, '+ ВПРАВО', 'small', 'start') + arrow(278, 18, 60, 'ink') +
    line(16, 130, 344, 130) +
    scale(0, max, 1, i => line(X(i), 130, X(i), 137) + label(X(i), 154, i)) +
    label(349, 154, 'м', '', 'end') +
    `<g transform="translate(${x} 0)">
      <rect x="-24" y="91" width="48" height="28" rx="5" class="paint"/>
      <circle cx="-15" cy="123" r="6" class="tyre"/><circle cx="15" cy="123" r="6" class="tyre"/>
      <text x="0" y="110" text-anchor="middle" class="mass">2 кг</text>
      ${line(0, 70, 0, 91, 'guide')}
      ${arrow(0, 70, -f, 'warm')}
    </g>` +
    label(Math.max(54, x - f / 2), 54, force + ' Н влево', 'force') +
    arrow(x, 179, c.v * 12, 'blue') +
    label(Math.max(70, Math.min(290, x + c.v * 6)), 201, 'v = ' + n(c.v) + ' м/с', 'value')
}

function rideScene(r, origin, sign) {
  const X = p => 144 + 28 * p
  const x = X(r.east), zero = X(origin)
  return label(16, 22, 'ЗАПАД', 'small', 'start') + label(344, 22, 'ВОСТОК', 'small', 'end') +
    label(180, 22, 'Плюс ' + signText(sign), 'value') + arrow(180 - sign * 24, 34, sign * 48, 'blue') +
    `<path class="guide" d="M144 125V64H168V91H144M312 125V64"/>` +
    label(144, 56, 'Ворота') + label(312, 56, 'Старт') +
    line(7, 126, 353, 126) +
    `<g transform="translate(${x} 0)">
      <circle cx="-17" cy="114" r="11" class="tyre"/><circle cx="17" cy="114" r="11" class="tyre"/>
      <path d="M-17 114L-10 95L9 96L0 114H17L9 96M-10 95L0 114M-10 95L-12 89H-6" class="blue"/>
      <path d="M0 113L6 97L-2 82L-9 91" class="rider"/>
      <circle cx="-5" cy="74" r="6" class="paint"/>
    </g>` +
    line(zero, 126, zero, 138, 'warm') +
    scale(-4, 6, 1, i => {
      const d = sign * (i - origin)
      return (d ? line(X(i), 130, X(i), 137) : '') + (d % 2 === 0 ? label(X(i), 156, n(d), d ? '' : 'force') : '')
    }) + label(349, 156, 'м', '', 'end') +
    label(zero, 185, 'Ноль', 'force') + label(16, 206, 'x = ' + n(r.x) + ' м', 'value', 'start') +
    label(344, 206, 'v = ' + n(r.v) + ' м/с', 'value', 'end')
}

function chart(state, point) {
  const isCart = state.mode === 0
  const pos = !isCart && state.plot === 'position'
  const end = isCart ? 4 : 5
  const limit = pos ? 10 : 3
  const X = t => 46 + 288 * t / end
  const Y = v => 107 - 74 * v / limit
  const val = t => isCart ? 3 + point.a * t : pos ? point.x0 + point.v * t : point.v
  const old = t => pos ? 6 - 2 * t : -2
  const unit = pos ? 'x (м)' : 'v (м/с)'
  const x = X(point.t), y = Y(val(point.t))
  return label(12, 17, unit, 'small', 'start') +
    label(344, 17, (pos ? n(point.x) + ' м' : n(point.v) + ' м/с') + ' при ' + time(state.tick), 'value', 'end') +
    scale(-limit, limit, pos ? 5 : 1, v =>
      line(46, Y(v), 334, Y(v), v ? 'grid' : 'ink') + label(36, Y(v) + 5, n(v), '', 'end')) +
    scale(0, end, 1, t =>
      line(X(t), 33, X(t), 181, t ? 'grid' : 'ink') + label(X(t), 201, t)) +
    label(190, 218, 't (с)') +
    (!isCart && (old(0) !== val(0) || old(end) !== val(end)) ?
      line(46, Y(old(0)), 334, Y(old(end)), 'reference') : '') +
    line(46, Y(val(0)), 334, Y(val(end)), 'blue') +
    line(x, 33, x, 181, 'guide') +
    `<circle class="marker" cx="${x}" cy="${y}" r="6"/>`
}

function select(key, title, values, names) {
  return `<label>${title}<select data-ui="${key}">
    <option value="">Выбери…</option>${values.map((v, i) => `<option value="${v}">${names[i]}</option>`).join('')}
  </select></label>`
}

function field(key, title) {
  return `<label>${title}<input type="text" inputmode="text" maxlength="16" spellcheck="false"
    autocomplete="off" data-ui="${key}"></label>`
}

function feedback(key) {
  return `<p class="tr-note" role="status" aria-atomic="true" data-ui="${key}"></p>`
}

function studio(isCart) {
  return `<h3 data-ui="title" tabindex="-1">${isCart ? 'На одной из панелей ошибка. На какой?' : 'Что изменится, если перенести ноль на старт?'}</h3>
    <p class="tr-given" data-ui="given">${isCart ?
      'Тележка массой 2 кг начинает движение вправо со скоростью 3 м/с. Все 4 с равнодействующая равна 2 Н и направлена влево. Положительное направление — вправо.' :
      'Велосипедист стартует в 6 м к востоку от ворот и едет на запад со скоростью 2 м/с. Начало координат у ворот. Для прогноза считай восток положительным направлением.'}</p>
    <div class="tr-board">
      <div class="tr-pair">
        <section>
          <div class="tr-head"><b><span>A</span> ${isCart ? 'Схема сил' : 'Дорога'}</b>
            ${isCart ? '<span data-ui="pos"></span>' : '<span>2 м/с на запад</span>'}
          </div>
          <svg viewBox="0 0 360 224" role="img" data-ui="scene"></svg>
        </section>
        <section>
          <div class="tr-head"><b><span>B</span> ${isCart ? 'Скорость' : 'График'}</b>
            ${isCart ? '<span data-ui="formula"></span>' :
              '<select data-ui="plot" aria-label="Величина на графике"><option value="position">Координата</option><option value="velocity">Скорость</option></select>'}
          </div>
          <svg viewBox="0 0 360 224" role="img" data-ui="chart"></svg>
        </section>
      </div>
      <div class="tr-caption">
        <b><span>C</span> ${isCart ? 'Подпись' : 'Ход поездки'}</b>
        <div><strong data-ui="caption"></strong><small data-ui="detail"></small></div>
      </div>
      <div class="tr-time" data-ui="timeline" hidden>
        <button type="button" data-ui="play">Пуск</button>
        <input type="range" min="0" max="${isCart ? 40 : 50}" step="1" value="0" aria-label="Время в секундах" data-ui="tick">
        <strong data-ui="time"></strong>
        <button type="button" data-ui="three">${isCart ? '3 с' : 'У ворот'}</button>
        <button type="button" data-ui="end">${isCart ? '4 с' : '5 с'}</button>
      </div>
    </div>
    ${isCart ?
      `<div class="tr-tools" data-ui="tools" hidden>
        <label>A · Равнодействующая
          <select data-ui="force"><option value="1">1 Н влево</option><option value="2" selected>2 Н влево</option><option value="3">3 Н влево</option></select>
        </label>
        <p>Измени силу. Успеет ли тележка сменить направление за 4 с?</p>
      </div>` :
      `<div class="tr-tools" data-ui="tools" hidden>
        <label><span data-ui="zero"></span><input type="range" min="0" max="6" step="1" value="0" data-ui="origin" aria-label="Положение нуля в метрах к востоку от ворот"></label>
        <label>Положительное направление<select data-ui="sign"><option value="1">Восток</option><option value="-1">Запад</option></select></label>
        <button type="button" data-ui="gate">Исходная шкала</button>
      </div>`}
    <form data-ui="question" autocomplete="off">
      <p>${isCart ? 'Выбери панель с ошибкой и предскажи движение. Затем проверь себя при просмотре.' :
        'Сделай прогноз для начала координат на старте и оси, направленной на восток. Сравни с исходной шкалой, где ноль у ворот.'}</p>
      <div class="tr-fields">
        ${isCart ? select('panel', 'Где ошибка?', choices, ['A · Схема сил', 'B · График скорости', 'C · Подпись']) +
          select('direction', 'Движение в момент 4 с', outcomes, ['Влево', 'Покой', 'Вправо']) :
          select('change', 'Какой график изменится?', changes, ['Только координаты', 'Только скорости', 'Оба', 'Ни один']) +
          field('atTwo', 'Новая координата x при 2 с (м)')}
        <button type="submit" class="primary">${isCart ? 'Проверить исправление' : 'Проверить прогноз'}</button>
      </div>
    </form>
    ${feedback('note')}
    <div class="tr-next" data-ui="advance" hidden>
      <button type="button" class="primary" data-ui="next">${isCart ? 'Перенести ноль' : 'К новым задачам'} →</button>
    </div>`
}

function transfer() {
  return `<h3 data-ui="title" tabindex="-1">Сможешь решить обе задачи без графика?</h3>
    <p class="tr-given">Перед отрицательным числом ставь минус. Дробную часть отделяй запятой или точкой.</p>
    <div class="tr-tests">
      <form data-ui="ball" autocomplete="off">
        <h4>01 &nbsp; Полёт мяча</h4>
        <p>Мяч бросили вертикально вверх со скоростью 20 м/с. Положительное направление — вверх. Ускорение свободного падения равно 10 м/с² и направлено вниз. Сопротивлением воздуха пренебреги.</p>
        <strong>Чему равны скорость и ускорение в момент 2 с?</strong>
        <div class="tr-fields">${field('speed', 'Скорость (м/с)')}${field('acceleration', 'Ускорение (м/с²)')}</div>
        <button type="submit" class="primary">Проверить ответ</button>
        ${feedback('ballNote')}
      </form>
      <form data-ui="train" autocomplete="off">
        <h4>02 &nbsp; Приближение поезда</h4>
        <p>Поезд начинает движение в 40 м к западу от станции и едет на восток с постоянной скоростью 5 м/с. Начало координат на станции. Положительное направление — на запад.</p>
        <strong>Подставь значения в x = x₀ + vt, где t — время в секундах.</strong>
        <div class="tr-fields">${field('start', 'Начальная координата x₀ (м)')}${field('slope', 'Скорость v (м/с)')}</div>
        <button type="submit" class="primary">Проверить ответ</button>
        ${feedback('trainNote')}
      </form>
    </div>
    ${feedback('complete')}`
}

function describe(s, ui) {
  const isCart = s.mode === 0
  const p = isCart ? cart(s.tick, s.force) : ride(s.tick, s.origin, s.sign)
  let sceneText, graphText
  if (isCart) {
    ui.scene.innerHTML = cartScene(p, s.force)
    ui.pos.textContent = 'x = ' + n(p.x) + ' м'
    ui.formula.textContent = velocity(p.a) + ' (СИ)'
    sceneText = `В момент ${time(s.tick)} координата тележки массой 2 кг равна ${n(p.x)} м. Тележка ${motion(p.v)}. Равнодействующая — ${s.force} Н влево.`
    graphText = `Проекция скорости линейно уменьшается с 3 м/с при 0 с до ${n(cart(40, s.force).v)} м/с при 4 с.`
    ui.caption.textContent = !s.solved ? '«Тележка замедляется, останавливается в момент 3 с и остаётся на месте».' :
      p.turn > 4 ? 'Тележка замедляется, но все 4 с движется вправо.' :
      `Тележка на миг останавливается в момент ${n(p.turn)} с, затем движется влево.`
    ui.detail.textContent = s.open ? `В момент ${time(s.tick)} тележка ${motion(p.v)}. Ускорение равно ${n(p.a)} м/с².` : ''
    if (s.solved) ui.given.textContent = `Тележка массой 2 кг начинает движение вправо со скоростью 3 м/с. Теперь равнодействующая равна ${s.force} Н и направлена влево. Положительное направление — вправо. Нажми на график или передвигай ползунок времени.`
  } else {
    ui.scene.innerHTML = rideScene(p, s.origin, s.sign)
    const zero = s.origin ? 'в ' + s.origin + ' м к востоку от ворот' : 'у ворот'
    const ruler = `Ноль ${zero}, положительное направление — ${signText(s.sign)}.`
    const same = s.sign === 1 && (!s.origin || s.plot === 'velocity')
    const physical = !p.east ? 'у ворот' : 'в ' + n(Math.abs(p.east)) + ' м ' + (p.east > 0 ? 'к востоку' : 'к западу') + ' от ворот'
    sceneText = `В момент ${time(s.tick)} велосипедист ${physical} и едет на запад со скоростью 2 м/с. ${ruler} x = ${n(p.x)} м.`
    graphText = s.plot === 'position' ?
      `Координата линейно меняется с ${n(p.x0)} м при 0 с до ${n(p.x0 + 5*p.v)} м при 5 с.` :
      `Скорость постоянна и равна ${n(p.v)} м/с от 0 до 5 с.`
    ui.caption.textContent = `${equation(p.x0, p.v)} (СИ) · В момент ${time(s.tick)} велосипедист ${physical}.`
    ui.detail.textContent = ruler + (same ? ' Этот график совпадает с исходным.' : ' Пунктиром показан исходный график с нулём у ворот и осью на восток.')
    ui.zero.textContent = 'Ноль ' + zero
    if (s.open) ui.given.textContent = 'Велосипедист стартовал в 6 м к востоку от ворот и едет на запад со скоростью 2 м/с. Нажми на график или передвигай ползунок времени. Сравни шкалы в один и тот же момент.'
  }
  ui.chart.innerHTML = chart(s, p)
  ui.scene.setAttribute('aria-label', sceneText)
  ui.chart.setAttribute('aria-label', graphText + ' В момент ' + time(s.tick) + ', ' +
    (isCart || s.plot === 'velocity' ? n(p.v) + ' м/с.' : n(p.x) + ' м.'))
  ui.tick.value = String(s.tick)
  ui.tick.setAttribute('aria-valuetext', time(s.tick))
  ui.time.textContent = time(s.tick)
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  const doc = root.ownerDocument
  const view = doc.defaultView
  const shell = doc.createElement('div')
  shell.className = 'tr-shell'
  shell.innerHTML = `<div class="tr-nav" role="group" aria-label="Задания">
    ${modes.map((name, i) => `<button type="button" data-ui="mode${i}">${i+1} · ${name}</button>`).join('')}
    <button type="button" data-ui="reset">Начать задание заново</button></div><div data-ui="work"></div>`
  root.replaceChildren(shell)
  const controls = parent => Object.fromEntries(Array.from(parent.querySelectorAll('[data-ui]'), el => [el.dataset.ui, el]))
  const nav = controls(shell)
  const states = modes.map((_, i) => initial(i))
  let mode = 0, ui, frame = null, disposed = false
  const current = () => states[mode]
  const end = () => mode === 0 ? 40 : 50
  const reduced = () => !view?.requestAnimationFrame || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  function playLabel() {
    const finished = current().tick === end()
    if (reduced()) return finished ? 'В начало' : 'В конец'
    return finished ? 'Повторить' : 'Пуск'
  }

  function stop() {
    if (frame !== null) view.cancelAnimationFrame(frame)
    frame = null
    if (ui?.play) ui.play.textContent = playLabel()
  }
  function seek(tick) {
    stop()
    current().tick = bounded(tick, end())
    describe(current(), ui)
    ui.play.textContent = playLabel()
  }
  function play() {
    if (frame !== null) return stop()
    const s = current()
    if (reduced()) return seek(s.tick === end() ? 0 : end())
    if (s.tick === end()) seek(0)
    const from = s.tick
    let start
    function step(now) {
      if (disposed || s !== current() || frame === null) return
      start ??= now
      const tick = Math.min(end(), from + Math.floor((now - start) / 100))
      if (tick !== s.tick) {
        s.tick = tick
        describe(s, ui)
      }
      if (tick === end()) stop()
      else frame = view.requestAnimationFrame(step)
    }
    ui.play.textContent = 'Пауза'
    frame = view.requestAnimationFrame(step)
  }

  function note(el, message, ok) {
    el.dataset.result = ok ? 'ok' : 'hint'
    el.textContent = message
  }
  function update() {
    const s = current()
    states.forEach((state, i) => {
      nav['mode' + i].setAttribute('aria-pressed', String(mode === i))
      nav['mode' + i].textContent = (state.solved ? '✓ ' : (i+1) + ' · ') + modes[i]
    })
    if (mode === 2) {
      for (const key of ['ball', 'train']) note(ui[key + 'Note'], s[key + 'Note'], s[key])
      note(ui.complete, s.solved ? 'Оба прогноза верны. Ты нашёл момент смены направления движения и верно определил знаки при развороте оси.' : '', s.solved)
      return
    }
    ui.timeline.hidden = !s.open
    ui.chart.dataset.seek = String(s.open)
    if (s.solved) ui.title.textContent = mode === 0 ? 'Подпись исправлена. Попробуй другую силу.' : 'Та же поездка, другие координаты'
    ui.tools.hidden = !(mode === 0 ? s.solved : s.open)
    ui.question.hidden = s.solved
    ui.advance.hidden = !s.solved
    note(ui.note, s.message, s.status === 'ok')
    ui.play.textContent = playLabel()
    for (const key of mode === 0 ? ['force'] : ['origin', 'sign', 'plot']) ui[key].value = String(s[key])
    describe(s, ui)
  }

  function bindQuestion(form, task, keys) {
    for (const key of keys) {
      const field = ui[key]
      field.value = current().answer[key] ?? ''
      field.oninput = () => {
        const s = current()
        s.answer[key] = field.value
        if (mode === 2) {
          s[task] = s.solved = false
          s[task + 'Note'] = ''
        } else {
          stop()
          s.message = ''
        }
        update()
      }
    }
    form.onsubmit = event => {
      event.preventDefault()
      stop()
      const s = states[mode] = check(current(), task)
      update()
      if (mode !== 2 && s.solved) {
        if (mode === 0) seek(0)
        ui.play.focus()
      }
    }
  }

  function show(i, focus = true) {
    stop()
    mode = i
    nav.work.innerHTML = mode === 2 ? transfer() : studio(mode === 0)
    ui = controls(nav.work)
    if (mode === 2) {
      bindQuestion(ui.ball, 'ball', ['speed', 'acceleration'])
      bindQuestion(ui.train, 'train', ['start', 'slope'])
    } else {
      ui.next.onclick = () => show(mode + 1)
      ui.play.onclick = play
      ui.tick.oninput = () => seek(Number(ui.tick.value))
      ui.chart.onclick = event => {
        if (!current().open) return
        const bounds = ui.chart.getBoundingClientRect()
        if (!bounds.width) return
        const x = (event.clientX - bounds.left) * 360 / bounds.width
        seek(Math.round(end() * Math.min(1, Math.max(0, (x - 46) / 288))))
      }
      ui.three.onclick = () => seek(30)
      ui.end.onclick = () => seek(end())
      if (mode === 0) {
        bindQuestion(ui.question, 'cart', ['panel', 'direction'])
        ui.force.oninput = () => {
          stop()
          const state = current()
          state.force = Number(ui.force.value)
          state.message = 'В первом опыте при силе 2 Н влево тележка сменила направление в момент 3 с. Сравни с новым опытом в тот же момент.'
          update()
        }
      } else {
        bindQuestion(ui.question, 'ride', ['change', 'atTwo'])
        for (const key of ['origin', 'sign', 'plot']) {
          ui[key].oninput = () => {
            stop()
            current()[key] = key === 'plot' ? ui.plot.value : Number(ui[key].value)
            update()
          }
        }
        ui.gate.onclick = () => {
          stop()
          Object.assign(current(), { origin: 0, sign: 1 })
          update()
        }
      }
    }
    update()
    if (focus) ui.title.focus()
  }
  modes.forEach((_, i) => { nav['mode' + i].onclick = () => show(i) })
  nav.reset.onclick = () => {
    stop()
    states[mode] = initial(mode)
    show(mode)
  }
  show(0, false)
  function dispose() {
    if (disposed) return
    disposed = true
    stop()
    ctx.signal.removeEventListener('abort', dispose)
    shell.remove()
  }
  ctx.signal.addEventListener('abort', dispose, { once: true })
  return dispose
}
