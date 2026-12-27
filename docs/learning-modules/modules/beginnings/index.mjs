const titles = ['Water heater', 'Round trip', 'Final challenge']

export function start(caseId) {
  return { caseId, distance: null, pins: [], open: false, solved: false,
    step: -1, usedReplay: false, problem: 0, reasoning: false,
    firstTry: true, results: [] }
}

function numberOf(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return { error: 'Enter a value first.' }
  if (!/^(?:\d{1,9}(?:[.,]\d{1,8})?|[.,]\d{1,8})$/.test(s))
    return { error: 'Use a positive number with up to 8 decimal places. Use a point or comma for decimals only.' }
  const value = Number(s.replace(',', '.'))
  return value > 0 ? { value } : { error: 'Zero is too small here. Check the givens.' }
}

const ok = message => ({ ok: true, message })
const retry = message => ({ ok: false, message })

export function setDistance(s, raw) {
  const { value, error } = numberOf(raw)
  if (error) return retry(error)
  if (!Number.isInteger(value) || value > 999) return retry('Choose a whole number from 1 to 999 km.')
  if (s.distance === value) return ok('This distance is already in use.')
  const changed = s.distance !== null
  s.distance = value
  s.pins = []
  s.step = -1
  return ok(changed ? 'New trip. Previous pins cleared.' : 'Distance set for both legs.')
}

function facts(s) {
  const d = s.distance
  const energy = { kJ: 1, J: 1000 }
  const time = { min: 1, h: 1 / 60 }
  return s.caseId === 0 ? [
    ['Energy supplied', 200 * 300 / 1000, energy, 'Multiply power by time. A watt is one joule per second.'],
    ['Water’s energy gain', 4200 * 1 * 10 / 1000, energy, 'Multiply mass, specific heat capacity and temperature rise. This gives joules.'],
    ['Energy lost', (200 * 300 - 4200 * 10) / 1000, energy, 'Subtract the water’s gain from the electrical input.'],
    ['Mean power heating water', 4200 * 10 / 300, { W: 1, kW: 0.001 }, 'Divide the water’s energy gain in joules by the heating time in seconds.']
  ] : [
    ['Time out', d * 5, time, 'Divide the one-way distance by 12 km/h to get hours.'],
    ['Time back', d * 2.5, time, 'Divide the one-way distance by 24 km/h to get hours.'],
    ['Total time', d * 7.5, time, 'Add both travel times in the same unit. There are 60 minutes in an hour.'],
    ['Total distance', 2 * d, { km: 1, m: 1000 }, 'Include the return leg along the same route.']
  ]
}

function rounded(value, digits = 2) {
  return Math.round(value * 10 ** digits) / 10 ** digits
}

function formatPin(value, unit) {
  return (value === rounded(value) ? '' : '≈ ') + rounded(value) + ' ' + unit
}

export function pin(s, index, unit, raw) {
  if (s.caseId === 1 && !s.distance) return retry('Set a one-way distance first.')
  const item = facts(s)[index]
  if (!item || !Object.hasOwn(item[2], unit)) return retry('Check the quantity and unit.')
  const [name, base, units, hint] = item
  const { value, error } = numberOf(raw)
  if (error) return retry(error)
  const target = base * units[unit]
  const matches = n => Math.abs(n - target) < 1e-9 ||
    (unit === 'h' && Array.from({length: 7}, (_, i) => rounded(target, i + 2)).includes(n))
  if (!matches(value)) {
    const other = Object.keys(units).find(u => u !== unit && Math.abs(base * units[u] - value) < 1e-9)
    return retry(other ? 'That number fits ' + other + '. Switch units or convert your value.' : hint)
  }
  s.pins = s.pins.filter(p => p.index !== index)
  s.pins.unshift({ index, name, result: formatPin(target, unit),
    double: s.caseId === 1 ? formatPin(target * 2, unit) : null })
  return ok(name + ' checked and pinned.')
}

export function movePin(s, index, remove = false) {
  const [item] = s.pins.splice(index, 1)
  if (item && !remove) s.pins.unshift(item)
}

export function cover(s, covered) {
  s.open = !covered
  s.step = -1
}

export function checkGoal(s, raw) {
  if (!s.open) return retry('Reveal the question first.')
  const { value, error } = numberOf(raw)
  if (error) return retry(error)
  if (s.caseId === 0) {
    if (value === 0.7) return retry('That is a fraction. Convert it to a percentage.')
    if (value === 30) return retry('That is the share lost. Which share reaches the water?')
    if (value > 100) return retry('The water cannot gain more energy than the heater supplies. Check the order of the ratio.')
    if (value !== 70) return retry('Use the water’s energy gain as a percentage of the electrical input. Match energy units first.')
  } else {
    if (value === 18) return retry('A simple mean weights both speeds equally in time. Which leg takes longer?')
    if (value <= 12 || value >= 24) return retry('Both legs take time, so the average must lie between 12 and 24 km/h.')
    if (value !== 16) return retry('Divide the full distance by the total time in hours. Avoid rounding each leg early.')
  }
  s.solved = true
  return ok(s.caseId === 0 ? 'Correct. The water gains 42 of the 60 kJ supplied, or 70%.' :
    'Correct. The slower leg takes twice as long, so the average is 16 km/h.')
}

const problems = [
  {
    name: 'Melting ice', unit: 'g', target: 21.6,
    text: 'A 12 V heater draws 2 A for 5 minutes. All its energy melts ice at 0 °C. The latent heat of fusion is 334 kJ/kg.',
    ask: 'How many grams melt? Round to one decimal place.',
    hint: 'Use seconds for time and joules per kilogram for latent heat. Convert the mass to grams.',
    why: 'Why can you divide the electrical energy by the latent heat per kilogram?',
    options: ['The ice warms by one degree each second.', 'Every joule goes into the change of state.', 'The heater transfers its power only in the first minute.'],
    key: 1, clue: 'The ice is already at its melting point. Follow the energy over all five minutes.',
    solution: '12 V × 2 A × 300 s = 7,200 J. All of it melts ice. 7,200 J ÷ 334,000 J/kg ≈ 0.02156 kg, or 21.6 g.'
  },
  {
    name: 'Stretching wire', unit: '×', target: 4,
    text: 'A uniform wire stretches to twice its length and stays uniform. Volume and resistivity ρ stay constant. For length L and cross-sectional area A, volume is LA and resistance is R = ρL/A.',
    ask: 'How many times the original resistance does the wire have now?',
    hint: 'Keep length × area fixed. Consider both the numerator and denominator of the resistance formula.',
    why: 'Why does the result hold for any starting dimensions?',
    options: ['The area stays fixed, so only length matters.', 'Length and area both double, so they cancel.', 'Area halves as length doubles. Dividing the two resistances cancels the original L, A and ρ.'],
    key: 2, clue: 'Which change in area keeps the volume fixed? Compare new resistance with old.',
    solution: 'The same volume spread over 2L gives area A/2. Then ρ(2L)/(A/2) = 4ρL/A = 4R. The ratio is 4 for every positive L and A.'
  }
]

export function checkChallenge(s, raw) {
  const p = problems[s.problem]
  if (!p || s.results.length > s.problem) return retry('This check is complete.')
  if (!s.reasoning) {
    const { value, error } = numberOf(raw)
    if (error && !String(raw ?? '').trim()) return retry(error)
    if (value !== p.target) {
      s.firstTry = false
      return retry(error || p.hint)
    }
    s.reasoning = true
    return ok('Value checked. Now explain it.')
  }
  if (raw == null || raw === '') return retry('Choose a reason first.')
  if (raw !== String(p.key)) {
    s.firstTry = false
    return retry(p.clue)
  }
  s.results.push(s.firstTry)
  return ok(p.solution)
}

export function nextProblem(s) {
  if (s.problem !== 0 || !s.results.length) return false
  s.problem++
  s.reasoning = false
  s.firstTry = true
  return true
}

function diagram(trip) {
  const title = trip ? 'Same route, 12 km/h out and 24 km/h back, without stops.' :
    'A 200 W heater runs for 300 seconds. One kilogram of water warms by 10 kelvin.'
  return `<svg class="scene" role="img" aria-label="${title}" viewBox="0 0 380 188">
    <rect width="380" height="188" fill="#e2f2ff"/>
    ${trip ? `
    <circle cx="309" cy="38" r="22" fill="#ffca55"/>
    <path d="M0 70L56 29L90 52L147 13L224 69L277 38L380 99V188H0Z" fill="#bddcf3"/>
    <path d="M109 39L147 13L181 38L151 29L140 36L132 31Z" fill="white"/>
    <path d="M0 65Q86 39 186 91T380 55V188H0Z" fill="#8bd6c3"/>
    <path d="M0 128Q120 97 202 122T380 105V188H0Z" fill="#55b5a2"/>
    <path d="M44 97H336" stroke="#1b3754" stroke-width="33" stroke-linecap="round"/>
    <path d="M49 97H331" stroke="white" stroke-width="2" stroke-dasharray="8 8"/>
    <g fill="#ffce56"><path d="M97 86H267V81L282 89L267 96V91H97Z"/><path d="M282 103H112V98L97 105L112 113V108H282Z"/></g>
    <g fill="#fff" stroke="#163550" stroke-width="3"><circle cx="44" cy="97" r="17"/><circle cx="336" cy="97" r="17"/></g>
    <g fill="#163550" text-anchor="middle" font-weight="750" font-size="18"><text x="44" y="103">A</text><text x="336" y="103">B</text></g>
    <g fill="#fff"><rect x="101" y="42" width="178" height="31" rx="15"/><rect x="101" y="121" width="178" height="31" rx="15"/></g>
    <g fill="#133750" text-anchor="middle" font-weight="700" font-size="17"><text x="190" y="63">Out · 12 km/h</text><text x="190" y="142">Back · 24 km/h</text></g>
    <path d="M44 160V168H336V160" stroke="#133750" stroke-width="2" fill="none"/>
    <rect x="170" y="155" width="40" height="27" rx="12" fill="#fff"/><text x="190" y="174" text-anchor="middle" fill="#133750" font-size="18" font-style="italic">d</text>` : `
    <ellipse cx="176" cy="168" rx="106" ry="9" fill="#beddf6"/>
    <path d="M86 32H274L261 47V149Q261 165 245 165H115Q99 165 99 149V47Z" fill="#fff"/>
    <path d="M103 78Q119 70 142 78T180 78T218 78T257 78V148Q257 161 245 161H115Q103 161 103 148Z" fill="#52c5e8"/>
    <path d="M103 104Q143 116 186 103T257 102V149Q257 161 245 161H115Q103 161 103 148Z" fill="#209ed5"/>
    <path d="M86 32H274L261 47V149Q261 165 245 165H115Q99 165 99 149V47Z M101 60h15 M101 78h10 M101 96h15 M101 114h10 M101 132h15" stroke="#173859" stroke-width="3" fill="none" stroke-linejoin="round"/>
    <path d="M17 25H126Q139 25 139 39V130H212V39Q212 15 189 15H17" fill="none" stroke="#173859" stroke-width="5"/>
    <path d="M139 130l8 -12 11 23 11 -23 11 23 11 -23 11 23 10 -11" stroke="#ff803c" fill="none" stroke-linejoin="round" stroke-width="7"/>
    <g fill="none" stroke="#fff" stroke-width="2"><circle cx="154" cy="96" r="5"/><circle cx="182" cy="105" r="3"/><circle cx="193" cy="88" r="4"/></g>
    <path d="M232 91V22a6 6 0 0 1 12 0V91a12 12 0 1 1 -12 0" fill="#fff" stroke="#173859" stroke-width="3"/>
    <path d="M238 103V46" stroke="#e45136" stroke-width="6" stroke-linecap="round"/><circle cx="238" cy="102" r="7" fill="#e45136"/>
    <path d="M247 53H287M64 112H96" stroke="#173859" stroke-width="2"/>
    <g fill="#173859" font-weight="750" font-size="19"><text x="16" y="52">200 W</text><text x="15" y="119">1 kg</text><text x="292" y="59">+10 K</text><text x="290" y="148">300 s</text></g>
    <g stroke="#173859" stroke-width="3"><circle cx="316" cy="107" r="19" fill="#fff"/><path d="M316 94V107L325 112M316 83V88M311 82H321" fill="none"/></g>`}
    </svg>`
}

export function steps(s) {
  if (s.caseId === 0) return [
    ['Count the joules supplied', '200 J/s × 300 s = 60,000 J = 60 kJ.'],
    ['Follow the heat into the water', '1 kg × 4,200 J/(kg·K) × 10 K = 42,000 J = 42 kJ. The other 18 kJ goes elsewhere.'],
    ['Compare like units', 'Efficiency = useful energy ÷ input energy. Express 42 kJ ÷ 60 kJ = 0.70 as 70%.']
  ]
  const d = s.distance || 24
  return [
    [s.distance ? 'Use your distance' : 'Try 24 km each way', 'At 12 km/h each kilometre takes 5 min. At 24 km/h it takes 2.5 min. Compare both trips below.'],
    ['Divide distance by time', 2*d + ' km ÷ (' + 7.5*d + ' min ÷ 60 min/h) = 16 km/h. Doubling both distance and time leaves that ratio unchanged.'],
    ['Why every distance works', 'Let d be any positive one-way distance in km. Total time in hours is d/12 + d/24 = d/8. Average speed is 2d ÷ (d/8) = 16 km/h. The common factor d cancels.']
  ]
}

function comparison(d) {
  return `<table><caption>Two trips at the same speeds</caption>
    <thead><tr><th scope="col">Each way</th><th scope="col">Out</th><th scope="col">Back</th><th scope="col">Total</th></tr></thead>
    <tbody>${[d, 2*d].map(k => `<tr><th scope="row">${k} km</th><td>${5*k} min</td><td>${2.5*k} min</td><td>${7.5*k} min</td></tr>`).join('')}</tbody></table>`
}

function field(label, unit, key) {
  return `<label class="value"><span>${label}</span><span class="entry"><input name="${key}" inputmode="decimal" type="text" maxlength="18" autocomplete="off">${unit ? `<b>${unit}</b>` : ''}</span></label>`
}

const statusLine = '<p class="notice" role="status" aria-live="polite"></p>'

function notice(el, reply) {
  el.textContent = reply?.message || ''
  el.dataset.kind = reply?.ok ? 'pass' : 'retry'
}

function practice(panel, s, update) {
  const trip = s.caseId === 1
  const find = selector => panel.querySelector(selector)
  panel.innerHTML = `
    <div class="lab">
      <div class="givens">
        ${diagram(trip)}
        ${trip ? `<p>Cycle out and back along the same route at constant speeds, without stopping. Choose any whole distance from 1 to 999 km each way.</p>
          <form class="route">
            <div class="row">${field('One-way distance', 'km', 'distance')}<button class="primary">Set distance</button></div>
            <small>Changing distance clears your pins.</small>${statusLine}
          </form>` :
          `<p>A 200 W heater runs for 300 s. It warms 1 kg of water by 10 K. Only heat gained by the water counts as useful.</p>
          <p class="constant">Water’s specific heat capacity <strong>4200 J/(kg·K)</strong></p>`}
      </div>
      <section class="bench">
        <div class="spread"><h3>Workbench</h3><span class="count"></span></div>
        <p class="intro">What can you work out? Pin a result before you look at the question.</p>
        <form class="calc">
          <fieldset>
            <label>Quantity<select name="quantity">${facts(s).map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select></label>
            <div class="row">${field('Value', '', 'amount')}<label>Unit<select name="unit"></select></label><button class="primary">Check &amp; pin</button></div>
            <small>${trip ? 'Round hours to 2 decimal places if needed.' : 'Enter an exact value. Leave out thousands separators.'}</small>
          </fieldset>${statusLine}
        </form>
        <div class="pins"></div>
      </section>
    </div>
    <section class="goal">
      <div class="spread">
        <h3 class="prompt" tabindex="-1"></h3>
        <button type="button" class="reveal"></button>
      </div>
      <div class="inside" hidden>
        <form class="answer">
          <div class="row">${field('Your answer', trip ? 'km/h' : '%', 'answer')}<button class="primary">Check answer</button></div>
          ${statusLine}
        </form>
        <div class="row tools"><button type="button" class="replay">Worked replay</button><button type="button" class="continue" hidden>Continue</button></div>
        <div class="walk" hidden>
          <div aria-live="polite" class="explanation"></div>
          <div class="row"><button type="button" class="previous">Back</button><button type="button" class="next">Next step</button></div>
        </div>
      </div>
    </section>`

  const calc = find('.calc')
  const { quantity, unit, amount } = calc.elements
  const pinNote = find('.calc .notice')
  const pins = find('.pins')
  function showUnits() {
    unit.innerHTML = Object.keys(facts(s)[quantity.value][2]).map(u => `<option>${u}</option>`).join('')
    amount.value = ''
    notice(pinNote)
  }
  showUnits()
  quantity.addEventListener('change', showUnits)
  calc.addEventListener('input', () => notice(pinNote))
  calc.addEventListener('submit', e => {
    e.preventDefault()
    const reply = pin(s, Number(quantity.value), unit.value, amount.value)
    notice(pinNote, reply)
    if (reply.ok) {
      amount.value = ''
      drawPins()
      quantity.focus()
    } else amount.focus()
  })
  function drawPins() {
    find('.count').textContent = s.pins.length + ' checked'
    find('.calc fieldset').disabled = trip && !s.distance
    pins.innerHTML = s.pins.length ? `
      ${trip ? `<small>Each pin compares ${s.distance} km and ${2*s.distance} km each way.</small>` : ''}
      <ol>${s.pins.map((p, i) => `<li>
        <div><small>✓ ${p.name}</small><strong>${p.result}</strong>${trip ? `<span class="double">Twice as far · ${p.double}</span>` : ''}</div>
        <div class="actions">
          ${i ? `<button type="button" data-top="${i}" aria-label="Move ${p.name} to the top" title="Move to top">↑</button>` : ''}
          <button type="button" data-remove="${i}" aria-label="Remove ${p.name}" title="Remove pin">×</button>
        </div>
      </li>`).join('')}</ol>` :
      `<div class="empty">${trip && !s.distance ? 'Set a distance to start pinning.' : 'Only checked results appear here.'}</div>`
  }
  drawPins()
  pins.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    const remove = b.hasAttribute('data-remove')
    const index = Number(b.dataset.remove ?? b.dataset.top)
    const name = s.pins[index].name
    movePin(s, index, remove)
    drawPins()
    notice(pinNote, ok(name + (remove ? ' removed.' : ' moved to the top.')))
    const buttons = pins.querySelectorAll('[data-remove]')
    const focusTarget = remove ? buttons[Math.min(index, buttons.length - 1)] : pins.querySelector('li strong')
    if (focusTarget && !remove) focusTarget.tabIndex = -1
    const target = focusTarget || quantity
    target.focus()
  })

  const reveal = find('.reveal')
  const prompt = find('.prompt')
  const answer = find('.answer')
  const replay = find('.replay')
  const next = find('.continue')
  next.textContent = trip ? 'Final challenge →' : 'Try the round trip →'
  next.addEventListener('click', () => update(s.caseId + 1, true))
  function showSteps() {
    const visible = s.step >= 0
    find('.walk').hidden = !visible
    replay.textContent = visible ? 'Close replay' : 'Worked replay'
    replay.setAttribute('aria-expanded', String(visible))
    if (!visible) return
    const list = steps(s)
    const [heading, text] = list[s.step]
    find('.explanation').innerHTML = `<small>Step ${s.step + 1} of ${list.length}</small><h4>${heading}</h4><p>${text}</p>${trip ? comparison(s.distance || 24) : ''}`
    find('.previous').disabled = s.step === 0
    find('.next').textContent = s.step === list.length - 1 ? 'Back to question' : 'Next step'
  }
  function showGoal() {
    find('.inside').hidden = !s.open
    find('.goal').classList.toggle('covered', !s.open)
    reveal.setAttribute('aria-expanded', String(s.open))
    reveal.textContent = s.open ? 'Cover again' : 'Reveal question'
    prompt.textContent = !s.open ? 'Question covered' : trip ?
      'What is the average speed for the entire round trip?' : 'What percentage of the electrical energy heats the water?'
    showSteps()
  }
  showGoal()
  reveal.addEventListener('click', () => {
    cover(s, s.open)
    showGoal()
    if (s.open) prompt.focus()
  })
  replay.addEventListener('click', () => {
    s.step = s.step < 0 ? 0 : -1
    if (s.step >= 0 && !s.solved) s.usedReplay = true
    showSteps()
  })
  find('.previous').addEventListener('click', () => {
    s.step--
    showSteps()
    if (!s.step) find('.next').focus()
  })
  find('.next').addEventListener('click', () => {
    if (++s.step === steps(s).length) {
      s.step = -1
      answer.elements.answer.focus()
    }
    showSteps()
  })
  answer.addEventListener('input', () => notice(find('.answer .notice')))
  answer.addEventListener('submit', e => {
    e.preventDefault()
    const reply = checkGoal(s, answer.elements.answer.value)
    notice(find('.answer .notice'), reply)
    if (reply.ok) {
      answer.elements.answer.readOnly = true
      find('.answer button').hidden = true
      next.hidden = false
      next.focus()
      update()
    } else answer.elements.answer.focus()
  })
  if (trip) {
    const route = find('.route')
    const distance = route.elements.distance
    route.addEventListener('input', () => {
      notice(find('.route .notice'))
      find('.calc fieldset').disabled = true
    })
    route.addEventListener('submit', e => {
      e.preventDefault()
      const old = s.distance
      const reply = setDistance(s, distance.value)
      notice(find('.route .notice'), reply)
      if (!reply.ok) return distance.focus()
      distance.value = String(s.distance)
      if (s.distance !== old) {
        amount.value = ''
        notice(pinNote)
        showSteps()
      }
      drawPins()
      quantity.focus()
    })
  }
}

function challenge(panel, s, update) {
  const p = problems[s.problem]
  const find = selector => panel.querySelector(selector)
  panel.innerHTML = `<section class="challenge">
    <small>Independent check · ${s.problem + 1} of 2</small>
    <h3 tabindex="-1">${p.name}</h3>
    <p>${p.text}</p>
    <form>
      <p><strong>${p.ask}</strong></p>
      <div class="row">${field('Your answer', p.unit, 'answer')}<button class="primary">Check value</button></div>
      <div class="reason"></div>
      ${statusLine}
    </form>
    <div class="outcome"></div>
  </section>`
  const form = find('form')
  const note = find('.notice')
  form.addEventListener('input', () => notice(note))
  form.addEventListener('submit', e => {
    e.preventDefault()
    const wasReasoning = s.reasoning
    const reply = checkChallenge(s, wasReasoning ? form.elements.reason.value : form.elements.answer.value)
    notice(note, reply)
    if (!reply.ok) {
      if (!wasReasoning) form.elements.answer.focus()
      return
    }
    if (!wasReasoning) {
      form.elements.answer.readOnly = true
      find('.row button').hidden = true
      find('.reason').innerHTML = `<fieldset><legend>${p.why}</legend>
        ${p.options.map((o, i) => `<label><input type="radio" name="reason" value="${i}"><span>${o}</span></label>`).join('')}
        </fieldset><button class="primary">Check reason</button>`
      find('.reason input').focus()
      return
    }
    find('fieldset').disabled = true
    find('.reason button').hidden = true
    const outcome = find('.outcome')
    outcome.innerHTML = `<h4 tabindex="-1">${s.problem ? 'Both checks complete' : 'Ice check complete'}</h4>
      ${s.results.map((first, i) => `<p>${problems[i].name} · ${first ? 'Value and reason correct on first try' : 'Correct after retry'}</p>`).join('')}
      ${s.problem ? '' : '<button type="button" class="primary">Next check →</button>'}`
    find('.outcome h4').focus()
    if (!s.problem) find('.outcome button').addEventListener('click', () => {
      if (nextProblem(s)) {
        challenge(panel, s, update)
        find('h3').focus()
      }
    })
    update()
  })
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  const states = titles.map((_, i) => start(i))
  root.innerHTML = `<div class="module">
    <div class="switches" role="group" aria-label="Choose an activity">
      ${titles.map(() => '<button type="button"></button>').join('')}
    </div>
    ${titles.map(() => '<div class="panel" hidden></div>').join('')}
    <div class="foot spread"><small></small><button type="button">Restart activity</button></div>
  </div>`
  const container = root.querySelector('.module')
  const buttons = container.querySelectorAll('.switches button')
  const panels = container.querySelectorAll('.panel')
  let current = 0
  function update(index, focus = false) {
    if (index !== undefined) {
      current = index
      const panel = panels[index]
      if (!panel.firstElementChild) {
        const render = index === 2 ? challenge : practice
        render(panel, states[index], update)
      }
      panels.forEach((p, i) => { p.hidden = i !== index })
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)))
    }
    const s = states[current]
    container.querySelector('.foot small').textContent = current === 2 ?
      s.results.length + ' of 2 checks complete' : s.solved ?
        (s.usedReplay ? 'Solved after opening replay' : 'Solved') : 'Reveal whenever you like.'
    buttons.forEach((b, i) => {
      const completed = states[i].solved || states[i].results.length === 2
      b.innerHTML = `<span>0${i + 1}</span> ${titles[i]}${completed ? ' ✓' : ''}`
    })
    if (focus) buttons[current].focus()
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => update(i)))
  container.querySelector('.foot button').addEventListener('click', () => {
    states[current] = start(current)
    panels[current].replaceChildren()
    update(current)
    buttons[current].focus()
  })
  update(0)
  const cleanup = () => container.remove()
  ctx.signal.addEventListener('abort', cleanup, { once: true })
  return cleanup
}
