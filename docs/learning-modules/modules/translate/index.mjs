// All motion is measured in SI units. Time is stored in tenths of a second.
const modes = ['Fix one panel', 'Move the zero', 'Transfer']
const choices = ['diagram', 'graph', 'caption']
const outcomes = ['left', 'still', 'right']
const changes = ['position', 'velocity', 'both', 'neither']

export function initial(mode) {
  if (![0, 1, 2].includes(mode)) throw new RangeError('Unknown exercise')
  return {
    mode, tick: 0, force: 2, origin: 0, sign: 1, plot: 'position',
    open: false, solved: false, answer: {}, status: '', message: '',
    ball: false, train: false, ballNote: '', trainNote: ''
  }
}

function bounded(value, max) {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError('Outside the scale')
  return value
}

export function cart(tick, force = 2) {
  const t = bounded(tick, 40) / 10
  if (![1, 2, 3].includes(force)) throw new RangeError('Unknown force')
  const a = -force / 2
  return { t, x: 3 * t + a * t * t / 2, v: 3 + a * t, a, turn: 6 / force }
}

export function ride(tick, origin = 0, sign = 1) {
  const t = bounded(tick, 50) / 10
  bounded(origin, 6)
  if (![1, -1].includes(sign)) throw new RangeError('Unknown direction')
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
      return result(false, 'Choose a panel and predict the motion at 4 s.', false)
    if (panel === 'diagram') return result(false, 'The force arrow matches the measured pull. Divide the signed force by 2 kg and compare it with the graph’s slope.')
    if (panel === 'graph') return result(false, 'The graph starts at +3 m/s and loses 1 m/s each second. Does the leftward force vanish at the zero crossing?')
    if (direction === 'still') return result(false, 'Read the graph one second past zero velocity. A continuing force changes the velocity even at rest.')
    if (direction === 'right') return result(false, 'At 4 s the graph is below zero. Which way is negative on this track?')
    return result(true, 'Caption repaired. The acceleration stays at −1 m/s². At 3 s only the velocity is zero. At 4 s the cart moves left at 1 m/s.')
  }
  if (task === 'ride') {
    if (!changes.includes(change) || decimal(atTwo) === null)
      return result(false, 'Choose which graph changes and enter a signed position in metres.', false)
    if (change === 'neither') return result(false, 'The rider starts at the new zero. Compare that first point with the original intercept of +6 m.')
    if (change !== 'position') return result(false, 'Moving zero subtracts the same offset at every time. Does that change the distance travelled west each second?')
    if (decimal(atTwo) !== -4) return result(false, 'Measure from the rider’s start. In 2 s the rider travels 4 m west. East is still positive.')
    return result(true, 'With zero at the start and east positive, the position graph drops by 6 m. Its slope stays −2 m/s, so the velocity graph is unchanged. Compare both graphs with west positive.')
  }
  if (task === 'ball') {
    if (decimal(speed) === null || decimal(acceleration) === null)
      return result(false, 'Enter both signed values. Type 0 for zero.', false)
    if (decimal(speed) !== 0) return result(false, 'Start with +20 m/s. Subtract 10 m/s for each second of flight.')
    if (decimal(acceleration) !== -10) return result(false, 'Gravity still acts at the top. With up positive, what sign does downward acceleration have?')
    return result(true, 'At 2 s, v = 0 m/s while a = −10 m/s². Gravity turns the ball downward.')
  }
  if (task === 'train') {
    if (decimal(start) === null || decimal(slope) === null)
      return result(false, 'Enter the starting coordinate and the signed velocity.', false)
    if (decimal(start) !== 40) return result(false, 'The train starts on the positive side of the station. Measure the initial position westward.')
    if (decimal(slope) !== -5) return result(false, 'The train moves east. Does its westward coordinate grow or shrink each second?')
    return result(true, 'x = 40 − 5t in SI units. At 8 s the train reaches the station, where x = 0 m.')
  }
  throw new RangeError('Unknown check')
}

export function check(state, task) {
  const r = assess(task, state.answer)
  if (state.mode === 2 && ['ball', 'train'].includes(task)) {
    const next = { ...state, [task]: r.ok, [task + 'Note']: r.message }
    next.solved = next.ball && next.train
    return next
  }
  if (task !== ['cart', 'ride'][state.mode]) throw new RangeError('Check belongs to another exercise')
  if (state.solved) return state
  const next = { ...state, status: r.ok ? 'ok' : 'hint', message: r.message,
    open: state.open || r.ready, solved: r.ok }
  if (r.ok && task === 'ride') Object.assign(next, { origin: 6, sign: 1, plot: 'position' })
  return next
}

const n = value => String(+value.toFixed(4)).replace('-', '−')
const time = tick => (tick / 10).toFixed(1) + ' s'
const signText = sign => sign === 1 ? 'east' : 'west'
const equation = (x0, v) => 'x = ' + (x0 ? n(x0) + (v > 0 ? ' + ' : ' − ') : v < 0 ? '−' : '') + Math.abs(v) + 't'
const velocity = a => 'v = 3 − ' + (a === -1 ? '' : Math.abs(a)) + 't'
const motion = v => v === 0 ? 'at rest' : n(Math.abs(v)) + ' m/s ' + (v < 0 ? 'left' : 'right')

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
  return label(16, 23, 'RIGHT IS POSITIVE', 'small', 'start') + arrow(278, 18, 60, 'ink') +
    line(16, 130, 344, 130) +
    scale(0, max, 1, i => line(X(i), 130, X(i), 137) + label(X(i), 154, i)) +
    label(349, 154, 'm', '', 'end') +
    `<g transform="translate(${x} 0)">
      <rect x="-24" y="91" width="48" height="28" rx="5" class="paint"/>
      <circle cx="-15" cy="123" r="6" class="tyre"/><circle cx="15" cy="123" r="6" class="tyre"/>
      <text x="0" y="110" text-anchor="middle" class="mass">2 kg</text>
      ${line(0, 70, 0, 91, 'guide')}
      ${arrow(0, 70, -f, 'warm')}
    </g>` +
    label(Math.max(54, x - f / 2), 54, force + ' N left', 'force') +
    arrow(x, 179, c.v * 12, 'blue') +
    label(Math.max(70, Math.min(290, x + c.v * 6)), 201, 'v = ' + n(c.v) + ' m/s', 'value')
}

function rideScene(r, origin, sign) {
  const X = p => 144 + 28 * p
  const x = X(r.east), zero = X(origin)
  return label(16, 22, 'WEST', 'small', 'start') + label(344, 22, 'EAST', 'small', 'end') +
    label(180, 22, 'Positive ' + signText(sign), 'value') + arrow(180 - sign * 24, 34, sign * 48, 'blue') +
    `<path class="guide" d="M144 125V64H168V91H144M312 125V64"/>` +
    label(144, 56, 'Gate') + label(312, 56, 'Start') +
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
    }) + label(349, 156, 'm', '', 'end') +
    label(zero, 185, 'Zero', 'force') + label(16, 206, 'x = ' + n(r.x) + ' m', 'value', 'start') +
    label(344, 206, 'v = ' + n(r.v) + ' m/s', 'value', 'end')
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
  const unit = pos ? 'x (m)' : 'v (m/s)'
  const x = X(point.t), y = Y(val(point.t))
  return label(12, 17, unit, 'small', 'start') +
    label(344, 17, (pos ? n(point.x) + ' m' : n(point.v) + ' m/s') + ' at ' + time(state.tick), 'value', 'end') +
    scale(-limit, limit, pos ? 5 : 1, v =>
      line(46, Y(v), 334, Y(v), v ? 'grid' : 'ink') + label(36, Y(v) + 5, n(v), '', 'end')) +
    scale(0, end, 1, t =>
      line(X(t), 33, X(t), 181, t ? 'grid' : 'ink') + label(X(t), 201, t)) +
    label(190, 218, 't (s)') +
    (!isCart && (old(0) !== val(0) || old(end) !== val(end)) ?
      line(46, Y(old(0)), 334, Y(old(end)), 'reference') : '') +
    line(46, Y(val(0)), 334, Y(val(end)), 'blue') +
    line(x, 33, x, 181, 'guide') +
    `<circle class="marker" cx="${x}" cy="${y}" r="6"/>`
}

function select(key, title, values, names) {
  return `<label>${title}<select data-ui="${key}">
    <option value="">Choose…</option>${values.map((v, i) => `<option value="${v}">${names[i]}</option>`).join('')}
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
  return `<h3 data-ui="title" tabindex="-1">${isCart ? 'One panel tells the wrong story. Which one?' : 'What changes if zero moves to the start?'}</h3>
    <p class="tr-given" data-ui="given">${isCart ?
      'A 2 kg cart starts at 3 m/s to the right. The net force is 2 N left for all 4 s. Right is positive.' :
      'A cyclist starts 6 m east of a gate and rides west at 2 m/s. The gate is zero. Keep east positive for your prediction.'}</p>
    <div class="tr-board">
      <div class="tr-pair">
        <section>
          <div class="tr-head"><b><span>A</span> ${isCart ? 'Force diagram' : 'Road'}</b>
            ${isCart ? '<span data-ui="pos"></span>' : '<span>2 m/s west</span>'}
          </div>
          <svg viewBox="0 0 360 224" role="img" data-ui="scene"></svg>
        </section>
        <section>
          <div class="tr-head"><b><span>B</span> ${isCart ? 'Velocity' : 'Graph'}</b>
            ${isCart ? '<span data-ui="formula"></span>' :
              '<select data-ui="plot" aria-label="Graph quantity"><option value="position">Position</option><option value="velocity">Velocity</option></select>'}
          </div>
          <svg viewBox="0 0 360 224" role="img" data-ui="chart"></svg>
        </section>
      </div>
      <div class="tr-caption">
        <b><span>C</span> ${isCart ? 'Caption' : 'Ride log'}</b>
        <div><strong data-ui="caption"></strong><small data-ui="detail"></small></div>
      </div>
      <div class="tr-time" data-ui="timeline" hidden>
        <button type="button" data-ui="play">Play</button>
        <input type="range" min="0" max="${isCart ? 40 : 50}" step="1" value="0" aria-label="Time in seconds" data-ui="tick">
        <strong data-ui="time"></strong>
        <button type="button" data-ui="three">${isCart ? 'At 3 s' : 'At gate'}</button>
        <button type="button" data-ui="end">${isCart ? 'At 4 s' : 'At 5 s'}</button>
      </div>
    </div>
    ${isCart ?
      `<div class="tr-tools" data-ui="tools" hidden>
        <label>A · Net force
          <select data-ui="force"><option value="1">1 N left</option><option value="2" selected>2 N left</option><option value="3">3 N left</option></select>
        </label>
        <p>Try a different force. Does the cart turn within 4 s?</p>
      </div>` :
      `<div class="tr-tools" data-ui="tools" hidden>
        <label><span data-ui="zero"></span><input type="range" min="0" max="6" step="1" value="0" data-ui="origin" aria-label="Zero, metres east of gate"></label>
        <label>Positive direction<select data-ui="sign"><option value="1">East</option><option value="-1">West</option></select></label>
        <button type="button" data-ui="gate">Original ruler</button>
      </div>`}
    <form data-ui="question" autocomplete="off">
      <p>${isCart ? 'Choose the panel to repair and predict the motion. Then check the replay.' :
        'Predict for zero at the start, with east positive. Compare with the original gate ruler.'}</p>
      <div class="tr-fields">
        ${isCart ? select('panel', 'Panel to repair', choices, ['A · Force diagram', 'B · Velocity graph', 'C · Caption']) +
          select('direction', 'Motion at 4 s', outcomes, ['Moving left', 'At rest', 'Moving right']) :
          select('change', 'Which graph changes?', changes, ['Position only', 'Velocity only', 'Both', 'Neither']) +
          field('atTwo', 'New x at 2 s (m)')}
        <button type="submit" class="primary">${isCart ? 'Check repair' : 'Check prediction'}</button>
      </div>
    </form>
    ${feedback('note')}
    <div class="tr-next" data-ui="advance" hidden>
      <button type="button" class="primary" data-ui="next">${isCart ? 'Move the zero' : 'Try the transfer'} →</button>
    </div>`
}

function transfer() {
  return `<h3 data-ui="title" tabindex="-1">Can you predict both without a graph?</h3>
    <p class="tr-given">Include the sign for negative values. Use a decimal point or comma.</p>
    <div class="tr-tests">
      <form data-ui="ball" autocomplete="off">
        <h4>01 &nbsp; Ball in flight</h4>
        <p>A ball leaves a hand at 20 m/s straight up. Take up as positive. Gravity acts downward at 10 m/s². Ignore air resistance.</p>
        <strong>What are the two readings at 2 s?</strong>
        <div class="tr-fields">${field('speed', 'Velocity (m/s)')}${field('acceleration', 'Acceleration (m/s²)')}</div>
        <button type="submit" class="primary">Check ball</button>
        ${feedback('ballNote')}
      </form>
      <form data-ui="train" autocomplete="off">
        <h4>02 &nbsp; Train approaching</h4>
        <p>A train starts 40 m west of a station and travels east at a steady 5 m/s. The station is zero. West is positive.</p>
        <strong>Complete x = x₀ + vt for t in seconds.</strong>
        <div class="tr-fields">${field('start', 'Initial x₀ (m)')}${field('slope', 'Velocity v (m/s)')}</div>
        <button type="submit" class="primary">Check train</button>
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
    ui.pos.textContent = 'x = ' + n(p.x) + ' m'
    ui.formula.textContent = velocity(p.a) + ' (SI)'
    sceneText = `At ${time(s.tick)}, 2 kg cart at ${n(p.x)} m, ${motion(p.v)}. Net force ${s.force} N left.`
    graphText = `Velocity falls linearly from 3 m/s at 0 s to ${n(cart(40, s.force).v)} m/s at 4 s.`
    ui.caption.textContent = !s.solved ? '“The cart slows to a stop at 3 s and stays there.”' :
      p.turn > 4 ? 'The cart slows but keeps moving right for all 4 s.' :
      `The cart stops for an instant at ${p.turn} s, then moves left.`
    ui.detail.textContent = s.open ? `At ${time(s.tick)} the cart is ${motion(p.v)}. Acceleration is ${n(p.a)} m/s².` : ''
    if (s.solved) ui.given.textContent = `The 2 kg cart starts at 3 m/s to the right. Net force is now ${s.force} N left. Right is positive. Tap the graph or scrub time.`
  } else {
    ui.scene.innerHTML = rideScene(p, s.origin, s.sign)
    const zero = s.origin ? s.origin + ' m east of gate' : 'at gate'
    const ruler = `Zero ${zero}, positive ${signText(s.sign)}.`
    const same = s.sign === 1 && (!s.origin || s.plot === 'velocity')
    const physical = !p.east ? 'at the gate' : n(Math.abs(p.east)) + ' m ' + (p.east > 0 ? 'east' : 'west') + ' of the gate'
    sceneText = `At ${time(s.tick)}, rider ${physical}, moving west at 2 m/s. ${ruler} x = ${n(p.x)} m.`
    graphText = s.plot === 'position' ?
      `Position changes linearly from ${n(p.x0)} m at 0 s to ${n(p.x0 + 5*p.v)} m at 5 s.` :
      `Velocity is constant at ${n(p.v)} m/s from 0 to 5 s.`
    ui.caption.textContent = `${equation(p.x0, p.v)} (SI) · At ${time(s.tick)} the cyclist is ${physical}.`
    ui.detail.textContent = ruler + (same ? ' This graph matches the original.' : ' Dashed line shows the original gate ruler, east positive.')
    ui.zero.textContent = 'Zero ' + zero
    if (s.open) ui.given.textContent = 'The cyclist rides west at 2 m/s from 6 m east of a gate. Tap the graph or scrub time. Compare rulers at the same instant.'
  }
  ui.chart.innerHTML = chart(s, p)
  ui.scene.setAttribute('aria-label', sceneText)
  ui.chart.setAttribute('aria-label', graphText + ' At ' + time(s.tick) + ', ' +
    (isCart || s.plot === 'velocity' ? n(p.v) + ' m/s.' : n(p.x) + ' m.'))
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
  shell.innerHTML = `<div class="tr-nav" role="group" aria-label="Exercises">
    ${modes.map((name, i) => `<button type="button" data-ui="mode${i}">${i+1} · ${name}</button>`).join('')}
    <button type="button" data-ui="reset">Reset exercise</button></div><div data-ui="work"></div>`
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
    if (reduced()) return finished ? 'To start' : 'To end'
    return finished ? 'Replay' : 'Play'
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
    ui.play.textContent = 'Pause'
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
      note(ui.complete, s.solved ? 'Both predictions checked. You found the turning point and chose the signs for a reversed axis.' : '', s.solved)
      return
    }
    ui.timeline.hidden = !s.open
    ui.chart.dataset.seek = String(s.open)
    if (s.solved) ui.title.textContent = mode === 0 ? 'Caption repaired. Try a different force.' : 'Same ride, different coordinates'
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
          state.message = 'Original repair · With 2 N left, the cart reversed at 3 s. Compare the new run at the same time.'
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
