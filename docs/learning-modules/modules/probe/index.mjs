// Resistances are in kΩ, voltages in V. Spans use ordered node indices.
function letter(i) {
  return 'ABCDEF'[i]
}

function number(value) {
  return String(Number(value.toFixed(3)))
}

function volts(value) {
  return number(value) + ' V'
}

function spanName([a, b]) {
  return letter(a) + (b > a + 1 ? '–' + letter(b - 1) : '')
}

function model(r, meter, name, detail = '') {
  return { r, meter, name, detail }
}

export function start(mode = 'open', extra = false) {
  const state = { mode, extra, records: [], done: false, proof: false }
  if (mode === 'load') {
    const a = extra ? 2 : 1
    const models = [
      model([a, a / 2], Infinity, 'I · Ideal meter', 'B = ' + a / 2 + ' kΩ'),
      model([a, a], a, 'II · ' + a + ' kΩ meter', 'B = ' + a + ' kΩ')
    ]
    Object.assign(state, {
      supply: extra ? 9 : 6, actual: 1, models, budget: 1, labels: [a + ' kΩ', '? kΩ'],
      title: 'Which meter explains the readings?',
      task: 'Both models fit the reading across B. Choose one more span and predict both readings before testing it.',
      conditions: 'A = ' + a + ' kΩ. The same meter moves between spans. Its input resistance is infinite in I and ' + a + ' kΩ in II.'
    })
    state.records.push(observe(state, [1, 2]))
    return state
  }
  if (mode !== 'open' && mode !== 'short') throw new RangeError('Unknown investigation')
  const open = mode === 'open'
  const values = open ? Array(extra ? 6 : 4).fill(1000) : (extra ? [20, 20, 20] : [10, 20, 30])
  const models = values.map((_, fault) => model(
    values.map((r, i) => i === fault ? (open ? Infinity : 0) : r / 1000),
    Infinity, (open ? 'Open ' : 'Short ') + letter(fault)
  ))
  const proof = !open && extra
  const budget = open ? (extra ? 3 : 2) : 1
  return Object.assign(state, {
    supply: open && extra ? 18 : 12, models, budget, proof, actual: extra ? 1 : 2,
    labels: values.map(v => v === 1000 ? '1 kΩ' : v + ' Ω'),
    title: open ? 'Find the open in ' + budget + ' readings or fewer.'
      : proof ? 'Can one reading always locate the short?' : 'Locate the short with one reading.',
    task: open ? 'One resistor has infinite resistance. Choose a span that splits the suspects.'
      : proof ? 'Test one span. Decide whether any pair of nodes can distinguish all three faults.'
        : 'One resistor has become a perfect short. Choose a span that gives a different voltage for every possible fault.',
    conditions: 'The labels show healthy values. Exactly one ' + (open ? 'open (∞ Ω)' : 'short (0 Ω)') + '. Ideal meter (∞ Ω).'
  })
}

function validSpan(state, pair) {
  return Array.isArray(pair) && pair.length === 2 && pair.every(Number.isInteger) &&
    pair[0] >= 0 && pair[0] < pair[1] && pair[1] <= state.labels.length
}

export function predict(state, candidate, pair) {
  if (!validSpan(state, pair) || !Number.isInteger(candidate) || !state.models[candidate]) {
    throw new RangeError('Choose a model and two distinct nodes in source order.')
  }
  const { r, meter } = state.models[candidate]
  const [a, b] = pair
  let inside = 0
  let outside = 0
  r.forEach((value, i) => {
    if (i >= a && i < b) inside += value
    else outside += value
  })
  // A single open and an ideal meter leave zero current through every intact part.
  if (!Number.isFinite(inside)) return state.supply
  if (!Number.isFinite(outside) || inside === 0) return 0
  if (outside === 0) return state.supply
  const loaded = Number.isFinite(meter) ? 1 / (1 / inside + 1 / meter) : inside
  return state.supply * (loaded / (outside + loaded))
}

function observe(state, pair) {
  const expected = state.models.map((_, i) => predict(state, i, pair))
  return { pair: pair.slice(), expected, reading: expected[state.actual] }
}

function same(x, y) {
  return Math.abs(x - y) < 1e-8
}

export function fits(state) {
  return state.models.map((_, i) => i)
    .filter(i => state.records.every(record => same(record.expected[i], record.reading)))
}

export function remaining(state) {
  return state.budget - state.records.length + Number(state.mode === 'load')
}

export function parseVolts(input) {
  if (typeof input !== 'string') return null
  const s = input.trim()
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)) return null
  const value = Number(s.replace(',', '.'))
  return Number.isFinite(value) ? value : null
}

export function chooseNode(pair, index) {
  if (pair.length !== 1) return [index]
  return pair[0] === index ? [] : [pair[0], index].sort((a, b) => a - b)
}

// Failed attempts leave the evidence and allowance intact.
export function measure(state, pair, guesses = []) {
  if (state.done || remaining(state) <= 0) return { error: 'No readings left. Review the evidence or retry this case.' }
  if (!validSpan(state, pair)) return { error: 'Select two different numbered nodes.' }
  if (state.records.some(row => row.pair[0] === pair[0] && row.pair[1] === pair[1])) {
    return { error: 'This reading is already in the table. Choose another span.' }
  }
  const record = observe(state, pair)
  if (state.mode === 'load') {
    const values = [0, 1].map(i => parseVolts(guesses[i]))
    if (values.some(v => v === null || v > state.supply)) {
      return { error: 'Enter two voltages from 0 to ' + volts(state.supply) + '. Use a point or comma for decimals.' }
    }
    if (!same(values[0], record.expected[0])) {
      return { error: 'Recheck I. The ideal meter draws no current. Use the fraction of total series resistance inside the span.' }
    }
    if (!same(values[1], record.expected[1])) {
      return { error: pair[1] - pair[0] === 2
        ? 'Recheck II. The ideal source keeps its voltage across the full chain, even under load.'
        : 'Recheck II. The meter and A are equal resistances in parallel. Halve A before using the divider.' }
    }
  }
  const next = { ...state, records: [...state.records, record] }
  const left = fits(next).length
  let message = spanName(pair) + ' reads ' + volts(record.reading) + '. '
  if (next.proof) message += 'Check whether two predictions coincide, even if the actual fault is clear.'
  else if (left === 1) message += 'One model fits. Identify it and explain why.'
  else if (!remaining(next)) message += left + ' models still fit. Retry with a span that separates them.'
  else message += left + ' models still fit. Test a span containing some of those suspects.'
  return { state: next, message }
}

function reasoning(state) {
  if (state.mode === 'open') return [
    ['equal', 'The source voltage divides equally among all resistors.', 'Equal drops require equal finite resistances. One path here is broken.'],
    ['zero', 'The open stops current, so intact resistors drop 0 V. Only a span crossing the open gets the source voltage.', ''],
    ['none', 'Zero current makes every pair of nodes read 0 V.', 'The source still fixes a voltage between its terminals. Which part can sustain that voltage?']
  ]
  if (state.mode === 'load') return [
    ['parallel', 'The meter shunts the selected resistor. Moving it creates a different divider.', ''],
    ['sum', 'The two readings must add to the supply, even when the meter moves.', 'The loop rule uses simultaneous drops. Does the same resistor stay in parallel with the meter?'],
    ['series', 'The meter adds its resistance in series with the entire chain.', 'The meter shares both endpoints of the span. Which connection shares the same voltage?']
  ]
  if (state.proof) return [
    ['zero', 'A zero reading always singles out the short, so every test works.', 'A guarantee must cover the nonzero readings too. Compare the other two faults.'],
    ['middle', 'The middle resistor is unique because it has two neighbours.', 'Series order cannot change the current. Compare the two outer faults.'],
    ['tie', 'Two possible faults always lie on the same side of the inside/outside split. Equal resistors make their readings identical.', '']
  ]
  return [
    ['same', 'Shorting any resistor leaves the same two-resistor total.', 'The healthy resistances differ. Subtract each possible shorted value from the total.'],
    ['ratio', 'The short drops 0 V. Each other drop depends on its share of the remaining series resistance.', ''],
    ['stop', 'A short stops current everywhere in the loop.', 'A short provides a zero-resistance path. The other two resistors still limit the current.']
  ]
}

function explanation(state) {
  const record = state.records.at(-1)
  if (state.mode === 'load') {
    const v = state.supply
    const r = state.models[1].meter
    return 'Model II fits. With no meter, each resistor drops ' + volts(v / 2) + '. The meter reduces the tested branch to ' +
      number(r / 2) + ' kΩ, so it reads ' + volts(v / 3) + ' and the other resistor drops ' + volts(2 * v / 3) +
      '. Moving the meter swaps these drops. The two ' + volts(v / 3) + ' readings belong to separate circuits.'
  }
  if (state.proof) return 'No single span guarantees it. Each intact resistor drops 6 V. One resistor can read 0 or 6 V, two can read 6 or 12 V, and all three always read 12 V. Three faults cannot give distinct results.'
  const name = state.models[state.actual].name
  if (state.mode === 'open') {
    const spans = state.records.map(row => spanName(row.pair) + ' ' + (row.reading ? 'includes' : 'excludes') + ' the break')
    return name + ' is the only fit. ' + spans.join('. ') + '. With no closed path, I = 0 A and each intact drop IR = 0 V.'
  }
  const r = state.models[state.actual].r
  const ohms = list => Math.round(1000 * list.reduce((sum, v) => sum + v, 0))
  const inside = ohms(r.slice(...record.pair))
  return name + ' is the only fit. Across ' + spanName(record.pair) + ', 12 V × ' + inside + ' Ω / ' + ohms(r) +
    ' Ω = ' + volts(record.reading) + '. The other shorts predict different voltages.'
}

export function decide(state, choice, reason) {
  if (state.done) return { error: 'This case is complete.' }
  if (remaining(state) === state.budget) return { error: 'Take a reading first.' }
  const possible = fits(state)
  if (!state.proof && possible.length > 1) return { error: 'Several models fit. ' +
    (remaining(state) ? 'Use another reading to separate them.' : 'Retry with a different span. A guess cannot establish the fault.') }
  const option = reasoning(state).find(row => row[0] === reason)
  if (!option || !choice) return { error: 'Choose a conclusion and a reason.' }
  if (state.proof && choice !== 'no') return { error: 'Test your guarantee against all three possible faults. How many different readings can one span produce?' }
  if (!state.proof && choice !== String(possible[0])) {
    const i = state.models.findIndex((_, id) => String(id) === choice)
    if (i < 0) return { error: 'Choose a model from the list.' }
    const row = state.records.find(item => !same(item.expected[i], item.reading))
    return { error: state.models[i].name + ' predicts ' + volts(row.expected[i]) + ' across ' + spanName(row.pair) +
      '. The meter showed ' + volts(row.reading) + '. Check the other rows.' }
  }
  if (option[2]) return { error: option[2] }
  return { state: { ...state, done: true }, message: explanation(state) }
}

function nodeX(count, i) {
  return 30 + 372 * i / count
}

function diagram(state) {
  const count = state.labels.length
  const x = i => nodeX(count, i)
  const resistors = state.labels.map((label, i) => {
    const center = (x(i) + x(i + 1)) / 2
    return `<g transform="translate(${center} 168)">
      <rect x="-15" y="-8" width="30" height="16" rx="2" class="pr-resistor"/>
      <text y="38" class="pr-letter">${letter(i)}</text>
      <text y="59" class="pr-value">${label}</text>
    </g>`
  }).join('')
  const nodes = Array.from({ length: count + 1 }, (_, i) =>
    `<g role="button" tabindex="0" aria-label="Node ${i}" aria-pressed="false" data-node="${i}" transform="translate(${x(i)} 168)">
       <circle r="30" class="pr-hit"/><circle r="21" class="pr-ring"/>
       <circle r="15" class="pr-port"/><text y="6">${i}</text>
     </g>`).join('')
  const grid = Array.from({ length: 19 }, (_, i) => 'M' + (i * 24) + ' 0v286M0 ' + (i * 24) + 'h432').join('')
  return `<svg viewBox="0 0 432 286" role="group" aria-label="Virtual voltmeter. Select two numbered nodes, then take a reading.">
    <path d="${grid}" class="pr-grid"/>
    <path d="M210 262H30V168H402V262H222M210 246V278M222 253V271" class="pr-wire"/>
    <text x="192" y="255" class="pr-mark">+</text>
    <text x="240" y="255" class="pr-mark">−</text>
    <text x="320" y="254" class="pr-source">${volts(state.supply)} DC</text>
    ${resistors}
    <path class="pr-lead pr-plus"/><path class="pr-lead pr-minus"/>
    <g class="pr-meter" role="button" tabindex="0" data-action="measure" aria-label="Take a voltage reading">
      <rect x="88" y="12" width="256" height="91" rx="18" class="pr-outer"/>
      <rect x="94" y="17" width="244" height="79" rx="14" class="pr-shell"/>
      <rect x="108" y="29" width="150" height="52" rx="7" class="pr-screen"/>
      <text x="183" y="66" class="pr-digits">— V</text>
      <circle cx="298" cy="55" r="26" class="pr-dial"/>
      <text x="298" y="61" class="pr-read">Read</text>
      <circle cx="127" cy="96" r="11" class="pr-socket pr-plus"/>
      <circle cx="305" cy="96" r="11" class="pr-socket pr-minus"/>
      <text x="127" y="102" class="pr-symbol">+</text>
      <text x="305" y="102" class="pr-symbol">−</text>
    </g>
    ${nodes}
  </svg>`
}

function spanOptions(state) {
  let html = '<option value="">Select two nodes</option>'
  for (let a = 0; a < state.labels.length; a++) {
    for (let b = a + 1; b <= state.labels.length; b++) {
      html += `<option value="${a}-${b}">${a} to ${b} · ${spanName([a, b])}</option>`
    }
  }
  return html
}

function evidence(state) {
  const headers = state.records.map((row, i) =>
    `<th scope="col">${state.mode === 'load' && !i ? 'Given ' : ''}${spanName(row.pair)}<strong>${volts(row.reading)}</strong></th>`).join('')
  const survivors = fits(state)
  const rows = state.models.map((item, i) => {
    const live = survivors.includes(i)
    const cells = state.records.map(row => {
      const match = same(row.expected[i], row.reading)
      return `<td class="${match ? 'pr-match' : 'pr-miss'}">${volts(row.expected[i])}
        <span aria-hidden="true">${match ? '✓' : '×'}</span><span class="pr-sr">${match ? 'matches' : 'differs'}</span></td>`
    }).join('')
    return `<tr><th scope="row">${item.name}${item.detail ? '<small>' + item.detail + '</small>' : ''}</th>
      ${cells}<td class="${live ? 'pr-possible' : 'pr-out'}">${live ? 'Fits' : 'Out'}</td></tr>`
  }).join('')
  return `<table><caption class="pr-sr">Measured voltage by span in the column headings. Model predictions below.</caption>
    <thead><tr><th scope="col">Model</th>${headers}<th scope="col">Fit</th></tr></thead>
    <tbody>${rows}</tbody></table>`
}

function verdict(state) {
  const options = state.proof ? '<option value="yes">Yes, a pair exists</option><option value="no">No pair guarantees it</option>'
    : state.models.map((item, i) => `<option value="${i}">${item.name}</option>`).join('')
  // The host can mount more than one lab. Each form owns its radio group.
  return `<form class="pr-answer" hidden>
    <label>${state.proof ? 'Can one pair always identify the short?' : 'Which model fits all readings?'}
      <select class="pr-choice"><option value="">Choose a conclusion</option>${options}</select>
    </label>
    <fieldset><legend>What explains it?</legend>
      ${reasoning(state).map(([key, text]) => `<label class="pr-reason"><input type="radio" name="pr-reason" value="${key}"><span>${text}</span></label>`).join('')}
    </fieldset>
    <button class="primary" type="submit">Check reasoning</button>
  </form>`
}

function caseView(state) {
  return `<div class="pr-brief">
    <h3>${state.title}</h3>
    <p>${state.task}</p>
  </div>
  <div class="pr-layout">
    <section class="pr-instrument" aria-label="Circuit">
      <div class="pr-board">
        ${diagram(state)}
        <div class="pr-selection"></div>
      </div>
      <div class="pr-controls">
        <label>Span<select class="pr-span">${spanOptions(state)}</select></label>
        ${state.mode === 'load' ? `<fieldset class="pr-forecast">
        <legend>Predict the selected span</legend>
        <div><label>I · Ideal (V)<input type="text" inputmode="decimal" autocomplete="off" maxlength="12" class="pr-ideal"></label>
          <label>II · Loaded (V)<input type="text" inputmode="decimal" autocomplete="off" maxlength="12" class="pr-loaded"></label></div>
        <details><summary>Divider hint</summary>
          <p>Use V = supply × R<sub>span</sub> / (R<sub>span</sub> + R<sub>outside</sub>). In II, replace the span resistance with its parallel combination with the meter. Two equal resistances in parallel give half of one.</p>
        </details></fieldset>` : ''}
        <button type="button" class="primary" data-action="measure">Take reading</button>
      </div>
      <div class="pr-warning" role="status" aria-atomic="true"></div>
      <p class="pr-givens">Virtual DC circuit · Ideal source and wires, steady state, exact readings. ${state.conditions}</p>
      <p class="pr-sr">From positive to negative, ${volts(state.supply)} across
        ${state.labels.map((v, i) => letter(i) + ' ' + (v.startsWith('?') ? 'unknown' : v) + ' between nodes ' + i + ' and ' + (i+1)).join(', ')} in series.</p>
    </section>
    <section class="pr-log" aria-label="Evidence and conclusion">
      <div class="pr-line"><h4>Evidence</h4><span class="pr-budget"></span></div>
      <div class="pr-table"></div>
      <p class="pr-key"></p>
      <div class="pr-message" role="status" aria-atomic="true"></div>
      ${verdict(state)}
      <button type="button" data-action="retry" hidden>Retry case</button>
    </section>
  </div>`
}

export async function mount(root, ctx) {
  const modes = ['open', 'load', 'short']
  const cases = modes.map(mode => start(mode))
  let tab = 0
  let pair = []
  const current = () => cases[tab]
  const find = selector => root.querySelector(selector)
  const each = (selector, fn) => root.querySelectorAll(selector).forEach(fn)
  root.innerHTML = `<div class="pr-toolbar">
    <div role="group" aria-label="Investigation" class="pr-modes">
      ${['Find the open', 'Meter load', 'One short'].map((name, i) =>
        `<button type="button" data-mode="${i}">${name}</button>`).join('')}
    </div>
    <div class="pr-tools"><button type="button" data-action="reset">Reset</button>
      <button type="button" data-action="new">New case</button></div>
    </div><div class="pr-body"></div>`

  function notice(message, kind = '') {
    const note = find('.pr-message')
    note.dataset.kind = kind
    note.textContent = message
  }

  function select(nodes) {
    const state = current()
    pair = nodes
    find('.pr-warning').textContent = ''
    const ready = pair.length === 2
    const recorded = ready && state.records.find(row => row.pair[0] === pair[0] && row.pair[1] === pair[1])
    find('.pr-span').value = ready ? pair.join('-') : ''
    each('[data-node]', node => node.setAttribute('aria-pressed', String(pair.includes(Number(node.dataset.node)))))
    const lead = (selector, from, node) => {
      const end = node === undefined ? from : nodeX(state.labels.length, node)
      find(selector).setAttribute('d', node === undefined ? 'M' + from + ' 96v24'
        : 'M' + from + ' 96 C' + from + ' 142 ' + end + ' 108 ' + end + ' 154')
    }
    lead('.pr-lead.pr-plus', 127, pair[0])
    lead('.pr-lead.pr-minus', 305, pair[1])
    const digits = recorded ? volts(recorded.reading) : '— V'
    find('.pr-digits').textContent = digits
    find('.pr-meter').setAttribute('aria-label', recorded ? 'Recorded ' + digits + ' across ' + spanName(pair) : 'Take a voltage reading')
    find('.pr-selection').textContent = ready
      ? 'Nodes ' + pair[0] + ' to ' + pair[1] + ' · ' + spanName(pair) + (recorded ? ' · ' + digits : ' · Ready')
      : pair.length ? 'Node ' + pair[0] + ' selected · Choose a second node' : 'Select two numbered nodes or use Span'
    if (state.mode === 'load') {
      find('.pr-forecast').hidden = !ready || !!recorded || !remaining(state)
      find('.pr-ideal').value = ''
      find('.pr-loaded').value = ''
    }
  }

  function refresh() {
    const state = current()
    const left = remaining(state)
    const locked = !left || state.done
    const canAnswer = !state.done && left < state.budget && (state.proof || fits(state).length === 1)
    find('.pr-budget').textContent = state.done ? 'Solved' : left + (left === 1 ? ' reading left' : ' readings left')
    find('.pr-table').innerHTML = evidence(state)
    find('.pr-key').textContent = state.records.length
      ? 'Measured voltages above. Each row predicts the same spans. ✓ Match  × Mismatch'
      : 'Each row is a possible fault. A reading adds a column of predictions.'
    each('[data-node], [data-action="measure"]', el => el.setAttribute('aria-disabled', String(locked)))
    find('.pr-span').disabled = locked
    find('.pr-answer').hidden = !canAnswer
    find('[data-action="retry"]').hidden = !locked || canAnswer
  }

  function render() {
    const state = current()
    each('[data-mode]', button => button.setAttribute('aria-pressed', String(Number(button.dataset.mode) === tab)))
    find('[data-action="new"]').textContent = state.extra ? 'Original case' : 'New case'
    find('.pr-body').innerHTML = caseView(state)
    select(state.records.at(-1)?.pair || [])
    refresh()
    notice(state.done ? explanation(state) : state.last || (state.mode === 'load'
      ? 'B reads ' + volts(state.records[0].reading) + ' in both models. Which span could separate them?'
      : state.proof ? 'The same pair must work for every fault.' : 'All ' + state.models.length + ' faults are possible.'), state.done ? 'success' : '')
  }

  function activate(el) {
    const state = current()
    const action = el.dataset.action
    if (el.dataset.mode !== undefined) {
      if (tab === Number(el.dataset.mode)) return
      tab = Number(el.dataset.mode)
      render()
    } else if (['new', 'reset', 'retry'].includes(action)) {
      cases[tab] = start(state.mode, action === 'new' ? !state.extra : state.extra)
      render()
      if (action === 'retry') find('.pr-span').focus()
    } else if (el.getAttribute('aria-disabled') === 'true') {
      return
    } else if (el.dataset.node !== undefined) {
      select(chooseNode(pair, Number(el.dataset.node)))
      notice(find('.pr-selection').textContent)
    } else if (action === 'measure') {
      const guesses = state.mode === 'load' ? [find('.pr-ideal').value, find('.pr-loaded').value] : []
      const result = measure(state, pair, guesses)
      if (result.error) {
        find('.pr-warning').textContent = result.error
        return
      }
      cases[tab] = { ...result.state, last: result.message }
      select(pair)
      refresh()
      notice(result.message)
    }
  }

  const opts = { signal: ctx.signal }
  root.addEventListener('click', event => {
    const el = event.target.closest('[data-node], [data-action], [data-mode]')
    if (el && root.contains(el)) activate(el)
  }, opts)
  root.addEventListener('keydown', event => {
    if (!event.target.matches('[data-node], .pr-meter') || !['Enter', ' '].includes(event.key)) return
    event.preventDefault()
    if (!event.repeat) activate(event.target)
  }, opts)
  root.addEventListener('change', event => {
    if (!event.target.matches('.pr-span')) return
    const value = event.target.value
    select(value ? value.split('-').map(Number) : [])
    notice(find('.pr-selection').textContent)
  }, opts)
  root.addEventListener('submit', event => {
    if (!event.target.matches('.pr-answer')) return
    event.preventDefault()
    const result = decide(current(), find('.pr-choice').value, find('.pr-reason input:checked')?.value)
    if (result.error) return notice(result.error, 'error')
    cases[tab] = result.state
    refresh()
    notice(result.message, 'success')
    find('[data-action="retry"]').focus()
  }, opts)
  render()
}
