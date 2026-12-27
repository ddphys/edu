const plank = { length: 4, mass: 20, load: 60 }
const benches = [
  { length: 2, mass: 30, a: 0.4, b: 1.6, end: 2 },
  { length: 3, mass: 24, a: 0.5, b: 2.2, end: 0 },
  { length: 4, mass: 18, a: 0.6, b: 3.2, end: 4 }
]

const clean = n => Math.abs(n) < 1e-9 ? 0 : n
const fmt = n => String(Number(n.toFixed(3)))
const metres = n => fmt(n) + ' m'
const force = n => (n === 0 ? '0' : String(Number(n.toFixed(2)))) + ' N'
const between = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi

// Forces required for a horizontal equilibrium. A negative result is infeasible.
export function equilibrium({ length, mass, a, b }, load, x) {
  if (!Number.isFinite(length) || !Number.isFinite(mass) || length <= 0 || mass <= 0 ||
      !between(a, 0, length) || !between(b, 0, length) || a >= b ||
      !between(x, 0, length) || !Number.isFinite(load) || load < 0) {
    throw new RangeError('Check beam dimensions, masses and support order.')
  }
  const total = mass + load
  const cm = (mass * length / 2 + load * x) / total
  const A = clean(10 * total * (b - cm) / (b - a))
  const B = clean(10 * total * (cm - a) / (b - a))
  const min = Math.min(A, B)
  const status = min < 0 ? 'lost' : min === 0 ? 'limit' : 'held'
  return { cm, A, B, min, status, weak: A < B ? 'A' : 'B' }
}

export function challenge(a, b) {
  const beam = { ...plank, a, b }
  const left = equilibrium(beam, plank.load, 0)
  const right = equilibrium(beam, plank.load, plank.length)
  const difference = clean(left.min - right.min)
  const x = difference <= 0 ? 0 : plank.length
  const worst = x === 0 ? left : right
  return { x, worst, tie: difference === 0, left, right,
    optimal: left.B === 0 && right.A === 0 }
}

export function newRound() {
  return { a: 1, b: 3, verdict: null, x: null }
}

export function moveSupport(round, key, value) {
  if (round.verdict || !['a', 'b'].includes(key) || !Number.isFinite(value)) return round
  // Keep the unloaded centre strictly between the two supports.
  const [lo, hi] = key === 'a' ? [0, 1.9] : [2.1, 4]
  return { ...round, [key]: Math.max(lo, Math.min(hi, Math.round(value * 10) / 10)) }
}

export function commit(round) {
  if (round.verdict) return round
  const verdict = challenge(round.a, round.b)
  return { ...round, verdict, x: verdict.x }
}

export function inspect(round, x) {
  if (!round.verdict || !between(x, 0, 4)) return round
  return { ...round, x }
}

export function readMass(raw) {
  if (typeof raw !== 'string') return null
  const value = raw.trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return null
  const mass = Number(value)
  return Number.isFinite(mass) ? mass : null
}

export function inverseCase(index) {
  const beam = benches[index]
  if (!Number.isInteger(index) || !beam) throw new RangeError('Unknown bench.')
  const right = beam.end === beam.length
  const pivot = right ? beam.b : beam.a
  const arm = Math.abs(beam.end - pivot)
  const centreArm = Math.abs(beam.length / 2 - pivot)
  return { ...beam, arm, centreArm, pivot: right ? 'B' : 'A', free: right ? 'A' : 'B',
    threshold: Number((beam.mass * centreArm / arm).toFixed(8)) }
}

export function checkAnswer(index, raw, leg) {
  const c = inverseCase(index)
  const mass = readMass(raw)
  if (mass === null) return { ok: false, message: 'Enter a non-negative mass in kg. Use one decimal point or comma if needed.' }
  if (leg !== 'A' && leg !== 'B') return { ok: false, message: 'Choose the leg that just stops pushing up.' }
  const hints = []
  if (leg !== c.free) hints.push('The load turns the bench about the nearer leg. Which leg can lift?')
  if (mass !== c.threshold) {
    hints.push((mass < c.threshold ? 'Too light. Both legs still push up.' : 'Too heavy. The bench would already tip.') +
      ' Compare moments about ' + c.pivot + '. The bench acts ' + metres(c.centreArm) +
      ' from that leg and the load acts ' + metres(c.arm) + ' away on the other side.')
  }
  if (hints.length) return { ok: false, message: hints.join(' ') }
  return { ok: true, message: 'At ' + mass + ' kg, leg ' + leg + ' reaches 0 N. About ' + c.pivot +
    ', the opposing moments match. ' + (10 * c.mass) + ' N × ' + metres(c.centreArm) +
    ' = ' + (10 * mass) + ' N × ' + metres(c.arm) + ' = ' + fmt(10 * mass * c.arm) +
    ' N·m. Any heavier load tips the bench.' }
}

function supportShape(side) {
  return `<g data-k="foot${side}" class="sp-foot" aria-hidden="true">
    <g data-k="base${side}">
      <path class="sp-shoe" d="M0 114 L-20 162 H20 Z"/>
      <path class="sp-ground" d="M-25 164 H25 M-15 164 l-6 7 M-3 164 l-6 7 M9 164 l-6 7 M21 164 l-6 7"/>
    </g>
    <path data-k="arrow${side}" class="sp-vector"/>
    <text class="sp-letter" y="152" x="${side === 'A' ? -35 : 35}">${side}</text>
    <rect data-k="hit${side}" y="114" height="70" fill="transparent"/>
  </g>`
}

function template() {
  return `
    <div class="sp-toolbar">
      <div role="group" aria-label="Activity" class="sp-tabs">
        <button type="button" data-k="design">1 · Place supports</button>
        <button type="button" data-k="inverse">2 · Find the mass</button>
      </div>
      <button type="button" data-k="reset" class="sp-reset">Reset</button>
    </div>
    <h3 data-k="task"></h3>
    <p data-k="given"></p>
    <p class="sp-model"><strong>Ideal model only.</strong> Uniform rigid beam, gentle loading, upward pushes only. g = 10 N/kg. No real structural guidance.</p>
    <div class="sp-stage">
      <div class="sp-figure">
        <div class="sp-caption"><strong data-k="phase"></strong><span>From the left end · m</span></div>
        <svg data-k="svg" viewBox="0 0 560 240" role="img" aria-label="Beam">
          <g data-k="range">
            <path class="sp-rail" d="M48 62 V44 H512 V62"/>
            <text x="280" y="29">Rival’s load range</text>
          </g>
          <g data-k="load" class="sp-load">
            <text data-k="weight" y="29"></text>
            <path data-k="weightArrow" d="M0 42 V81 M-9 70 L0 82 L9 70"/>
          </g>
          <rect x="48" y="88" width="464" height="26" rx="4" class="sp-beam"/>
          <path d="M54 95 H506" class="sp-glint"/>
          <path data-k="zone" d="M0 101 H348" class="sp-zone"/>
          <path data-k="cm" class="sp-diamond" d="M0 87 L14 101 L0 115 L-14 101 Z"/>
          ${supportShape('A')}${supportShape('B')}
          <g class="sp-scale">
            <path d="M48 194 H512"/>
            ${Array.from({ length: 41 }, (_, i) =>
              `<path d="M${48 + i * 11.6} 194 v${i % 10 === 0 ? 11 : i % 5 === 0 ? 7 : 4}"/>`).join('')}
            ${[0,1,2,3,4].map(i => `<text x="${48 + i * 116}" y="231" data-k="tick${i}"></text>`).join('')}
          </g>
        </svg>
        <div class="sp-key">◆ Centre of mass (CM) · Arrows show direction only</div>
        <div class="sp-metrics">
          <div><span data-k="cmLabel"></span><strong data-k="cmValue"></strong></div>
          <div><span>Push A</span><strong data-k="pushA"></strong></div>
          <div><span>Push B</span><strong data-k="pushB"></strong></div>
        </div>
        <p data-k="contact" class="sp-contact" aria-live="polite"></p>
      </div>
      <div class="sp-controls">
        <div data-k="place">
          <div class="sp-row"><strong>Support gap</strong><strong data-k="gap"></strong></div>
          <label><span class="sp-row">Left support A <b data-k="aValue"></b></span>
            <input data-k="a" type="range" min="0" max="1.9" step="0.1">
          </label>
          <label><span class="sp-row">Right support B <b data-k="bValue"></b></span>
            <input data-k="b" type="range" min="2.1" max="4" step="0.1">
          </label>
          <p class="sp-note">Drag the triangles or use the sliders. Keep one support on each side of the midpoint.</p>
          <button type="button" class="primary sp-wide" data-k="commit">Lock supports &amp; test</button>
        </div>
        <div data-k="review" hidden>
          <div class="sp-row"><strong>Locked gap</strong><strong data-k="locked"></strong></div>
          <p data-k="positions"></p>
          <label><span class="sp-row">Inspect load at <b data-k="xValue"></b></span>
            <input type="range" min="0" max="4" step="0.1" data-k="x">
          </label>
          <div class="sp-options">
            <button type="button" data-k="left">Left end</button>
            <button type="button" data-k="right">Right end</button>
          </div>
          <button type="button" class="sp-wide" data-k="retry">Move supports</button>
          <button type="button" class="primary sp-wide" data-k="next">Try the bench →</button>
        </div>
        <div data-k="bench" hidden>
          <strong data-k="benchName"></strong>
          <p data-k="legs"></p>
          <form data-k="form">
            <label>Mass at the tipping limit (kg)
              <input data-k="mass" type="text" inputmode="decimal" autocomplete="off" maxlength="24" placeholder="Enter mass">
            </label>
            <label>Which leg reaches 0 N?
              <select data-k="leg">
                <option value="">Choose a leg</option>
                <option value="A">A · left</option>
                <option value="B">B · right</option>
              </select>
            </label>
            <button class="primary sp-wide" type="submit">Check prediction</button>
          </form>
          <div data-k="compare" hidden>
            <p>Compare the load with the limit.</p>
            <div class="sp-options" role="group" aria-label="Mass relative to limit">
              <button type="button" data-k="below">−1 kg</button>
              <button type="button" data-k="equal">Limit</button>
              <button type="button" data-k="above">+1 kg</button>
            </div>
            <button type="button" class="primary sp-wide" data-k="another">Next bench →</button>
          </div>
        </div>
      </div>
    </div>
    <div class="sp-feedback" data-k="feedback" role="status" tabindex="-1">
      <strong data-k="result"></strong>
      <p data-k="reason"></p>
    </div>
    <details data-k="math" hidden>
      <summary>Why do the ends decide?</summary>
      <p>At load position x in metres, the combined centre is c = (20 × 2 + 60 × x) / 80.
      It moves in a straight line from 0.5 to 3.5 m, shown by the dashed line on the beam.</p>
      <p>For level balance, the pushes must total 800 N. Taking moments about A gives
      B = 800 × (c − a) / (b − a) in newtons, where a and b are the support positions.
      A = 800 − B. Moving right increases B and decreases A, so each push is smallest at an end.</p>
      <p data-k="ends"></p>
    </details>`
}

function describeForces(r) {
  if (r.status === 'lost') {
    return r.weak + ' loses contact. Balance would require ' + force(r[r.weak]) +
      ' there. A support cannot pull down, so the beam tips about ' + (r.weak === 'A' ? 'B' : 'A') + '.'
  }
  if (r.status === 'limit') return r.weak + ' just unloads. Level balance is possible with zero tipping margin.'
  return 'Both supports push up.'
}

function draw(el, beam, load, x, unknown, range) {
  const pos = n => 48 + n * 464 / beam.length
  const translate = n => 'translate(' + pos(n) + ' 0)'
  const showLoad = x !== null
  const r = equilibrium(beam, load, x ?? 0)
  el.range.setAttribute('visibility', showLoad ? 'hidden' : 'visible')
  el.load.setAttribute('visibility', showLoad ? 'visible' : 'hidden')
  el.zone.setAttribute('visibility', range ? 'visible' : 'hidden')
  el.zone.setAttribute('transform', translate(0.5))
  if (showLoad) {
    el.weight.textContent = unknown ? '? kg' : fmt(load) + ' kg'
    el.weight.setAttribute('x', Math.max(62, Math.min(498, pos(x))))
    el.weightArrow.setAttribute('transform', translate(x))
  }
  el.cm.setAttribute('transform', translate(r.cm))
  el.cmLabel.textContent = showLoad && !unknown ? '◆ Combined CM' : '◆ Beam CM'
  el.cmValue.textContent = metres(r.cm)
  for (let i = 0; i <= 4; i++) el['tick' + i].textContent = fmt(i * beam.length / 4)

  const gap = pos(beam.b) - pos(beam.a)
  for (const side of ['A', 'B']) {
    const foot = el['foot' + side]
    foot.setAttribute('transform', translate(side === 'A' ? beam.a : beam.b))
    el['base' + side].setAttribute('transform', 'scale(' + Math.min(1, gap / 54) + ' 1)')
    const hit = el['hit' + side]
    const half = Math.min(28, gap / 2)
    hit.setAttribute('width', 48 + half)
    hit.setAttribute('x', side === 'A' ? -48 : -half)
    const value = r[side]
    // After lift-off there is no static solution for the other support either.
    const unavailable = unknown || (r.status === 'lost' && value > 0)
    const vector = el['arrow' + side]
    vector.setAttribute('d', unavailable ? '' : value < 0 ?
      'M-8 134 l16 16 M8 134 l-16 16' : value === 0 ?
      'M-8 142 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0' :
      'M0 174 V122 M-8 132 L0 121 L8 132')
    foot.dataset.state = unavailable ? 'unknown' : value < 0 ? 'lost' : value === 0 ? 'limit' : 'held'
    el['push' + side].textContent = unknown ? '?' : unavailable ? '—' : value < 0 ? '0 N · off' : force(value)
  }
  const status = unknown ? 'Predict the limit to reveal both pushes.' : describeForces(r)
  if (el.contact.textContent !== status) el.contact.textContent = status
  el.contact.dataset.state = unknown ? 'unknown' : r.status
  el.svg.setAttribute('aria-label', 'Beam length ' + metres(beam.length) + '. A at ' + metres(beam.a) +
    ', B at ' + metres(beam.b) + '. ' + (showLoad ? el.weight.textContent + ' at ' + metres(x) +
    '. ' : 'Unloaded. ') + el.cmLabel.textContent.slice(2) + ' at ' + metres(r.cm) +
    '. A ' + el.pushA.textContent + ', B ' + el.pushB.textContent + '. ' + status)
}

function explain(el, round) {
  const { x, worst, left, right, optimal, tie } = round.verdict
  const choice = 'Rival chose ' + metres(x) + '. ' + (tie ? 'Both ends are equally hard. ' : '')
  const result = worst.status === 'lost' ? 'The rival can tip it' : optimal ?
    'Closest possible · 3 m' : 'It balances. Can you close the gap?'
  const advice = worst.status === 'lost' ?
    describeForces(worst) + ' Move ' + (x === 0 ? 'A left' : 'B right') + ' to catch the combined centre of mass.' :
    optimal ? 'At each end the combined centre of mass sits over one support. The other push is zero. Moving either support inward would allow tipping.' :
    'The combined centre of mass stays between the supports or directly above one. Try moving ' +
      (left.B > 0 ? 'A right' : 'B left') + ' until the opposite leg just unloads at that end.'
  el.result.textContent = result
  el.reason.textContent = choice + advice
  el.feedback.dataset.state = worst.status === 'lost' ? 'lost' : optimal ? 'held' : 'limit'
  el.ends.textContent = 'Your required pushes at x = 0 m are A = ' + force(left.A) + ', B = ' + force(left.B) +
    '. At x = 4 m they are A = ' + force(right.A) + ', B = ' + force(right.B) +
    '. Any negative value rules out level balance.'
}

export async function mount(root, ctx) {
  root.innerHTML = template()
  const el = Object.fromEntries(Array.from(root.querySelectorAll('[data-k]'), node => [node.dataset.k, node]))
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ctx.signal })
  let round = newRound()
  let inverse = false
  let index = 0
  let answer = null
  let delta = 0
  let drag = null

  function paint() {
    const locked = Boolean(round.verdict)
    el.design.setAttribute('aria-pressed', String(!inverse))
    el.inverse.setAttribute('aria-pressed', String(inverse))
    el.place.hidden = inverse || locked
    el.review.hidden = inverse || !locked
    el.bench.hidden = !inverse
    el.math.hidden = inverse || !locked
    el.svg.classList.toggle('sp-movable', !inverse && !locked)
    el.feedback.hidden = inverse ? !answer : !locked
    if (inverse) {
      const c = inverseCase(index)
      const solved = Boolean(answer?.ok)
      el.task.textContent = 'What mass just brings the bench to tipping?'
      el.given.textContent = 'A ' + c.mass + ' kg bench is ' + metres(c.length) +
        ' long. A point load rests at the ' + (c.end === 0 ? 'left' : 'right') + ' end.'
      el.benchName.textContent = 'Bench ' + (index + 1) + ' of ' + benches.length
      el.legs.textContent = 'Fixed legs at A = ' + metres(c.a) + ' and B = ' + metres(c.b) + ' from the left.'
      el.phase.textContent = solved ? 'Load comparison' : 'Unknown end load'
      el.compare.hidden = !solved
      el.form.hidden = solved
      for (const [i, key] of ['below','equal','above'].entries()) {
        el[key].setAttribute('aria-pressed', String(delta === i - 1))
      }
      if (answer) {
        el.result.textContent = solved ? 'Limit found' : 'Try again'
        el.reason.textContent = answer.message
        el.feedback.dataset.state = solved ? 'held' : 'limit'
      }
      draw(el, c, solved ? c.threshold + delta : 0, c.end, !solved, false)
      return
    }

    el.task.textContent = 'How close can the supports go?'
    el.given.textContent = 'Keep a 4 m, 20 kg plank level wherever the rival puts a 60 kg point load. Once you lock the supports, the rival tries to lift one end by unloading a support as much as possible.'
    el.phase.textContent = !locked ? 'Unloaded plank' :
      round.x === round.verdict.x ? 'Rival’s choice' : 'Your load test'
    const gap = metres(round.b - round.a)
    if (locked) {
      el.locked.textContent = gap
      el.positions.textContent = 'A at ' + metres(round.a) + ' · B at ' + metres(round.b)
      el.x.value = String(round.x)
      el.x.setAttribute('aria-valuetext', metres(round.x))
      el.xValue.textContent = metres(round.x)
      el.next.hidden = !round.verdict.optimal
      explain(el, round)
    } else {
      el.gap.textContent = gap
      for (const key of ['a','b']) {
        el[key].value = String(round[key])
        el[key].setAttribute('aria-valuetext', metres(round[key]))
        el[key + 'Value'].textContent = metres(round[key])
      }
    }
    draw(el, { ...plank, a: round.a, b: round.b }, locked ? plank.load : 0, round.x, false, locked)
  }

  function switchMode(mode) {
    drag = null
    inverse = mode
    el.math.open = false
    paint()
  }
  function clearBench() {
    delta = 0
    answer = null
    el.mass.value = ''
    el.leg.value = ''
  }
  on(el.reset, 'click', () => {
    round = newRound()
    index = 0
    clearBench()
    switchMode(false)
  })
  on(el.design, 'click', () => switchMode(false))
  on(el.inverse, 'click', () => switchMode(true))
  on(el.next, 'click', () => { switchMode(true); (answer?.ok ? el.equal : el.mass).focus() })
  on(el.commit, 'click', () => {
    drag = null
    round = commit(round)
    paint()
    el.feedback.focus()
  })
  on(el.retry, 'click', () => {
    round = { ...newRound(), a: round.a, b: round.b }
    switchMode(false)
    el.a.focus()
  })
  for (const key of ['a', 'b']) {
    on(el[key], 'input', () => {
      round = moveSupport(round, key, Number(el[key].value))
      paint()
    })
    on(el['foot' + key.toUpperCase()], 'pointerdown', event => {
      if (inverse || round.verdict || drag || event.button !== 0) return
      const matrix = el.svg.getScreenCTM()
      if (!matrix || !matrix.a) return
      drag = { key, pointer: event.pointerId, start: event.clientX, initial: round[key], scale: matrix.a }
      el.svg.setPointerCapture(event.pointerId)
    })
  }
  on(el.svg, 'pointermove', event => {
    if (drag?.pointer !== event.pointerId) return
    const x = drag.initial + (event.clientX - drag.start) / (116 * drag.scale)
    round = moveSupport(round, drag.key, x)
    paint()
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    on(el.svg, type, event => {
      if (drag?.pointer === event.pointerId) drag = null
    })
  }
  function explore(x) {
    round = inspect(round, x)
    paint()
  }
  on(el.x, 'input', () => explore(Number(el.x.value)))
  on(el.left, 'click', () => explore(0))
  on(el.right, 'click', () => explore(4))
  on(el.form, 'submit', event => {
    event.preventDefault()
    answer = checkAnswer(index, el.mass.value, el.leg.value)
    paint()
    if (answer.ok) el.feedback.focus()
    else if (readMass(el.mass.value) !== null && !el.leg.value) el.leg.focus()
    else el.mass.focus()
  })
  on(el.another, 'click', () => {
    index = (index + 1) % benches.length
    clearBench()
    paint()
    el.mass.focus()
  })
  for (const [i, key] of ['below','equal','above'].entries()) {
    on(el[key], 'click', () => { delta = i - 1; paint() })
  }
  paint()
}
