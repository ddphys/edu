// The answer index and misconception feedback travel with each choice.
function pick(prompt, choices, answer, hint) {
  return { prompt, choices, answer, hint }
}

export const stations = [
  {
    name: 'Carts', title: 'What survives the impact?',
    setup: 'A 1 kg cart moving at 4 m/s hits a stationary 1 kg cart head-on. Treat both carts together as isolated during impact.',
    scenes: [
      ['Elastic bumpers', 'The carts separate. The first stops and the second leaves at 4 m/s.'],
      ['Locking couplers', 'The carts lock together. Both now travel at one speed.']
    ],
    keep: pick('What still holds in B?', [
      'The pair keeps its total momentum.',
      'The pair keeps all its kinetic energy.'
    ], 0, 'Locking can deform the couplers. Which quantity can become internal energy?'),
    drop: pick('Which assumption must go?', [
      'External impulse is zero.',
      'The carts regain their full relative speed.'
    ], 1, 'The net external impulse is zero in both trials. Compare the carts’ speeds relative to each other after locking.'),
    quantity: 'How much kinetic energy do the locked carts have?',
    unit: 'J', value: 4,
    tool: 'Momentum is mass × velocity. Kinetic energy is ½ × mass × speed². Use the mass that travels at the speed you calculate.',
    hint: 'Divide 4 kg·m/s by the combined mass to get v. Use that same mass in ½mv².',
    zero: 'The carts stop moving relative to each other. Their centre of mass still moves along the track.',
    result: '4 J of kinetic energy',
    why: 'The pair keeps 4 kg·m/s, so 2 kg travels at 2 m/s. Its kinetic energy falls from 8 J to 4 J. The other 4 J stays inside the isolated pair as energy of deformation, vibration and thermal motion. Total energy is unchanged.'
  },
  {
    name: 'Light', title: 'Can you find a dark spot?',
    setup: 'Put a tiny black sphere midway between two equal sources in empty space. Count only the indicated forces on the sphere and the light it absorbs.',
    scenes: [
      ['Two equal masses', 'The gravitational fields point in opposite directions and pull equally on the sphere.'],
      ['Two identical lamps', 'Each steady, incoherent point lamp pushes the sphere away and delivers 3 W to it here. The sphere absorbs all incident light.']
    ],
    keep: pick('What still holds in B?', [
      'There is a point between the sources where no light reaches the sphere.',
      'The two forces balance at the midpoint.'
    ], 1, 'Each lamp illuminates every point between them. Which effect of the beams has opposing directions?'),
    drop: pick('Which assumption must go?', [
      'Each force points toward its source.',
      'The two sources are equally far away.'
    ], 0, 'Changing the sources leaves the midpoint in place. Follow each beam from lamp to sphere.'),
    quantity: 'How much power does the sphere absorb at the midpoint?',
    unit: 'W', value: 6,
    tool: 'One watt means one joule received per second. Draw an arrow for each push and count the joules separately.',
    hint: 'Track how many joules arrive from each side in one second. Count both lamps.',
    zero: 'A push can point left. Incoming energy from the left still increases the energy received.',
    result: '6 W absorbed, zero net push',
    why: 'Each lamp supplies 3 J every second. Opposite pushes cancel, but the sphere receives 3 + 3 = 6 W. Even away from the midpoint both lamps contribute positive power. No point between them is dark. Emission would affect net heating, not the incoming power.'
  },
  {
    name: 'Clocks', title: 'Two clocks, one heavier load',
    setup: 'Both oscillators start with a period of 1.5 s. Quadruple each moving mass. Keep gravity, length and spring stiffness fixed. Use small motions and ignore damping.',
    scenes: [
      ['Simple pendulum', 'A point bob swings on a light string. With four times the mass it still takes 1.5 s per cycle.'],
      ['Horizontal spring', 'A block slides on a smooth track, attached to a massless ideal spring.']
    ],
    keep: pick('What still holds in B?', [
      'Small displacements give a proportional restoring force.',
      'Quadrupling the mass leaves the period unchanged.'
    ], 0, 'At the same displacement, a heavier bob feels a stronger pull. Does the same spring pull harder on a heavier block?'),
    drop: pick('Which assumption must go?', [
      'Restoring force at a fixed displacement scales with mass.',
      'The oscillator loses no energy to friction.'
    ], 0, 'Damping is absent in both trials. Compare the small-angle pull mgx/L with the spring pull kx.'),
    quantity: 'How long does one cycle of the heavier spring system take?',
    unit: 's', value: 3,
    tool: 'For a horizontal spring, the period is T = 2π√(m/k). Here m is the moving mass and k is the spring stiffness.',
    hint: 'For a spring, T = 2π√(m/k). Multiply the original period by √4.',
    zero: 'A finite mass on a spring of finite stiffness needs time to complete a cycle.',
    result: '3 s per spring cycle',
    why: 'For the bob, both the restoring force and inertia scale with mass. They cancel in T = 2π√(L/g). For the block, the same stretch gives the same force kx. Its period scales as √(m/k), so 1.5 s × √4 = 3 s.'
  },
  {
    name: 'Gas', title: 'Where does the heat go?',
    setup: 'Heat the same amount of ideal gas slowly from 300 K to 450 K in each trial. Start at 2 L and 100 kPa. Only heat and piston work can cross the sealed gas boundary.',
    scenes: [
      ['Clamped piston', 'The piston cannot move. The final pressure is 150 kPa.'],
      ['Free piston', 'A frictionless piston can rise freely against a constant load. Gas pressure stays at 100 kPa.']
    ],
    keep: pick('What still holds in B?', [
      'All added heat stays as internal energy.',
      'The gas gains internal energy.'
    ], 1, 'The gas can transfer energy to a rising load. Its temperature still increases.'),
    drop: pick('Which assumption must go?', [
      'The amount of gas stays fixed.',
      'The gas occupies a fixed volume.'
    ], 1, 'The seal moves without leaking. Which property changes as the piston rises?'),
    quantity: 'What volume does the gas occupy at 450 K in B?',
    unit: 'L', value: 3,
    tool: 'For a fixed amount of ideal gas, pressure × volume divided by absolute temperature stays constant.',
    hint: 'At constant pressure with a fixed amount of ideal gas, V/T stays constant. Multiply 2 L by the temperature ratio in kelvin.',
    zero: 'At positive temperature and finite pressure the gas must occupy a nonzero volume.',
    result: '3 L under the free piston',
    why: 'At fixed pressure, V = 2 L × 450/300 = 3 L. The same temperature rise gives the gas the same internal energy gain. In B it also does 100 kPa × 1 L = 100 J of work on the surroundings, so it needs 100 J more heat.'
  },
  {
    name: 'Final', title: 'The wash bay',
    setup: 'Identical water jets hit opposite faces of a fixed plate head-on. Water drains sideways at negligible speed. Assume steady flow at equal inlet and outlet pressure and height. No heat escapes the wash bay. The plate stores no energy.',
    scenes: [
      ['Both taps open', 'A gauge measures the net horizontal push on the plate. A probe checks the drain water against the inlet temperature.'],
      ['Right tap closed', 'Only the jet from the left runs. Its speed and flow rate stay the same.']
    ],
    keep: pick('What do the instruments show with both taps open?', [
      'Zero net push and unchanged water temperature.',
      'Zero net push and slightly warmer water.',
      'A push to the right and slightly warmer water.'
    ], 1, 'Read the gauges separately. Compare the directions of the two pushes, then follow each stream as it slows.'),
    drop: pick('Which account fits the drain reading?', [
      'The plate stays still, so the water keeps its inlet speed.',
      'The two streams erase each other’s incoming energy.',
      'Both streams slow down and their motion heats the water.'
    ], 2, 'The outlet water is slow. The plate cannot carry energy away by moving. Where can energy from both incoming streams go?'),
    change: pick('What changes when the right tap closes?', [
      'A push to the right and half the heating per second.',
      'A push to the left and half the heating per second.',
      'A push to the right and no heating.'
    ], 0, 'Trace the remaining jet from the left. It still slows down and supplies as much energy each second as it did before.'),
    result: 'A balanced plate can have a warm drain',
    why: 'The plate feels equal opposite pushes. The fixed support does no work. Across the wash bay, both streams lose speed and the water carries the energy out as extra internal energy. Closing the right tap leaves a rightward push and halves the energy delivered per second. The flow rate also halves, so the temperature rise stays the same.'
  }
]

export function readNumber(raw) {
  if (typeof raw !== 'string') return null
  const token = raw.trim()
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(token) || token.length > 15) return null
  return Number(token.replace(',', '.'))
}

export function inspect(index, draft = {}) {
  const item = Number.isInteger(index) && stations[index]
  if (!item) throw new RangeError('Unknown crossing')
  for (const key of ['keep', 'drop', item.change ? 'change' : 'number']) {
    const field = item[key]
    if (key === 'number') {
      const n = readNumber(draft.number)
      if (n === null) return { key, message: 'Enter one number without units. Use a point or comma for decimals.' }
      if (n < 0) return { key, message: 'This quantity cannot be negative. Check the sign.' }
      if (n !== item.value) return { key, message: n === 0 ? item.zero : item.hint }
    } else {
      const selection = draft[key]
      if (!Number.isInteger(selection) || selection < 0 || selection >= field.choices.length) {
        return { key, message: 'Choose one response for this question.' }
      }
      if (selection !== field.answer) return { key, message: field.hint }
    }
  }
  return { key: null, message: item.why }
}

function blank() {
  return { number: '', stamped: false, issue: null }
}

export function passport() {
  const pages = stations.map(blank)
  let current = 0
  return {
    pages,
    get current() { return current },
    get page() { return pages[current] },
    get count() { return pages.filter(p => p.stamped).length },
    visit(index) {
      if (!Number.isInteger(index) || !pages[index]) throw new RangeError('Unknown crossing')
      current = index
    },
    next() {
      for (let step = 1; step <= pages.length; step++) {
        const index = (current + step) % pages.length
        if (!pages[index].stamped) return index
      }
      return null
    },
    check() {
      const issue = inspect(current, pages[current])
      pages[current].stamped = !issue.key
      pages[current].issue = issue.key ? issue : null
      return issue
    },
    retry() { pages[current] = blank() }
  }
}

function diagram(index, b) {
  function arrow(x, y, length) {
    return `<path transform="translate(${x} ${y}) scale(${Math.sign(length)} 1)" d="M0 0h${Math.abs(length)}m-7 -6 7 6-7 6" stroke="currentColor" stroke-width="3" fill="none"/>`
  }
  function cart(x, fill) {
    return `<g transform="translate(${x} 0)">
      <rect y="38" width="62" height="32" rx="6" fill="${fill}"/>
      <text x="31" y="59" fill="#10243a">1 kg</text>
      <g fill="#10243a" stroke="#deeaf7" stroke-width="3"><circle cx="13" cy="76" r="6"/><circle cx="49" cy="76" r="6"/></g></g>`
  }
  let content
  if (index === 0) {
    content = `<path d="M18 84H282" stroke="#95b0ce" stroke-width="2"/>
      ${cart(b ? 84 : 41, '#72ebd1')}${cart(b ? 154 : 185, '#ffcb79')}
      ${b ? '<path stroke="white" stroke-width="6" d="M146 56h8"/><text x="140" y="26">?</text>' : '<text x="72" y="26">at rest</text><text x="216" y="26">4 m/s</text>'}
      ${arrow(b ? 156 : 255, b ? 21 : 54, b ? 52 : 30)}`
  } else if (index === 1) {
    const source = b
      ? '<path fill="#ffcc72" opacity=".22" d="M42 47 150 16V78Z"/><rect x="21" y="34" width="19" height="26" rx="5" fill="#98aec6"/><path d="M33 35 50 24V70L33 59Z" fill="#ffcb79"/><path d="M51 26V68" stroke="white" stroke-width="4"/>'
      : '<circle cx="41" cy="47" r="23" fill="#74e7d5"/><path d="M27 44Q31 33 42 32" stroke="#d4fff5" stroke-width="4" fill="none"/>'
    content = `${source}<g transform="translate(300 0) scale(-1 1)">${source}</g>
      <circle cx="150" cy="47" r="10" stroke="#f4f7ff" stroke-width="2" fill="#030911"/>
      ${b ? arrow(96, 47, 38) + arrow(204, 47, -38) : arrow(134, 47, -38) + arrow(166, 47, 38)}
      <text x="72" y="91">${b ? '3 W' : 'mass'}</text><text x="228" y="91">${b ? '3 W' : 'mass'}</text>`
  } else if (index === 2) {
    content = b ? `<path stroke="#b1cce1" stroke-width="3" d="M36 21V81H268" fill="none"/>
      <path d="M36 56h13l5-12 10 24 10-24 10 24 10-24 10 24 10-24 10 24 10-24 10 24 5-12h25" fill="none" stroke="#6de6cf" stroke-width="3"/>
      <rect x="174" y="29" width="64" height="50" rx="5" fill="#ffcb79"/>
      <text x="206" y="59" fill="#10243a">4m</text>` :
      `<path d="M103 10H197M150 10 163 78" stroke="#bfdaee" stroke-width="3"/>
      <path d="M150 10V82M137 78Q150 81 163 78" stroke="#72ebd1" stroke-dasharray="4 4" fill="none"/>
      <circle cx="163" cy="78" r="19" fill="#ffcb79"/><text x="163" y="83" fill="#10243a">4m</text>`
  } else if (index === 3) {
    const top = b ? 27 : 48
    content = `<rect x="90" y="${top}" width="120" height="${90-top}" fill="#64d8d0" opacity=".18"/>
      <path d="M90 14V90H210V14" fill="none" stroke="#d6e8f4" stroke-width="3"/>
      <path d="M150 6V${top}" stroke="#b1cce1" stroke-width="10"/>
      <rect x="88" y="${top - 8}" width="124" height="10" fill="#ffcb79"/>
      ${b ? '<path d="M90 48H210" stroke="white" stroke-dasharray="4 4"/><text x="245" y="36">? L</text>' : '<path d="M77 36v14h9M223 36v14h-9" stroke="#ffcb79" stroke-width="5" fill="none"/><text x="245" y="48">2 L</text>'}
      ${Array.from({length: 12}, (_, n) => `<circle r="3" fill="#74ebd4" cx="${102 + (n%6)*18 + (n%3)*3}" cy="${top + (86-top)*(n<6 ? .3 : .8) + (n%3-1)*3}"/>`).join('')}
      <text x="44" y="77">450 K</text>`
  } else {
    const jet = `<path d="M45 42H126Q141 42 141 17M45 53H126Q141 53 141 84" stroke="#64dafa" stroke-width="7" fill="none"/>
      ${arrow(71, 27, 38)}`
    const pipe = '<rect x="12" y="33" width="38" height="29" rx="4" fill="#9ab9d4"/><path d="M47 34v27" stroke="#cfe4ff" stroke-width="5"/>'
    content = `${jet}${pipe}<g transform="translate(300 0) scale(-1 1)">${b ? '' : jet}${pipe}</g>
      <rect x="145" y="8" width="10" height="84" rx="2" fill="#ffcb79"/>
      ${b ? '<text x="265" y="84">off</text>' : ''}`
  }
  return `<svg viewBox="0 0 300 102" aria-hidden="true" focusable="false" fill="#f3f8ff" stroke-linecap="round" stroke-linejoin="round" text-anchor="middle">${content}</svg>`
}

function scenes(item, index) {
  return `<div class="cu-pair">${item.scenes.map(([name, description], i) => `
    <div><strong><span>${i ? 'B' : 'A'}</span>${name}</strong>
    ${diagram(index, i === 1)}<p>${description}</p></div>`).join('')}</div>`
}

function issueLine() {
  return '<span class="cu-issue" role="status" aria-atomic="true"></span>'
}

function question(item, page, key, label) {
  const part = item[key]
  return `<fieldset data-field="${key}">
    <legend>${label ? `<span>${label}</span> ` : ''}${part.prompt}</legend>
    ${issueLine()}
    ${part.choices.map((choice, i) => `<label class="cu-choice"><input type="radio" name="${key}" value="${i}" ${page[key] === i ? 'checked' : ''}><span>${choice}</span></label>`).join('')}
  </fieldset>`
}

function declaration(item, page) {
  const final = !!item.change
  const prediction = final ? question(item, page, 'change', '') :
    `<label class="cu-predict" data-field="number"><strong>${item.quantity}</strong>
      <span class="cu-unit"><input type="text" name="number" inputmode="decimal" autocomplete="off" spellcheck="false">${item.unit}</span>
      ${issueLine()}
    </label>`
  return `<form class="cu-form" autocomplete="off" novalidate>
    <div class="cu-groups">
      ${question(item, page, 'keep', final ? '' : 'Keep')}
      ${question(item, page, 'drop', final ? '' : 'Drop')}
    </div>
    ${prediction}
    ${final ? '' : `<details class="cu-tool" ${Number.isInteger(page.keep) && Number.isInteger(page.drop) ? '' : 'hidden'}>
      <summary>Calculation hint</summary><p>${item.tool}</p>
    </details>`}
    <div class="cu-actions"><button type="submit" class="cu-action">${final ? 'Check report' : 'Check declaration'}</button>
      <button type="button" data-retry>Clear answers</button></div>
  </form>`
}

function receipt(item, book) {
  const next = book.next()
  const paired = item.change ? '' : `<dl>
    <div><dt>Kept</dt><dd>${item.keep.choices[item.keep.answer]}</dd></div>
    <div><dt>Dropped</dt><dd>${item.drop.choices[item.drop.answer]}</dd></div>
  </dl>`
  return `<section class="cu-receipt">
    <strong class="cu-seal">✓ ${next === null ? 'Passport complete' : 'Stamped'}</strong>
    <h4>${item.result}</h4>
    <p>${item.why}</p>${paired}
    <div class="cu-actions">
    ${next === null ? '<button type="button" class="cu-action" data-again>New passport</button>' :
      `<button type="button" class="cu-action" data-visit="${next}">Next · ${stations[next].name} →</button>`}
    <button type="button" data-retry>Try again</button></div>
  </section>`
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  let book = passport()
  const find = selector => root.querySelector(selector)

  function feedback(focus) {
    const issue = book.page.issue
    for (const field of root.querySelectorAll('[data-field]')) {
      const bad = field.dataset.field === issue?.key
      field.querySelector('.cu-issue').textContent = bad ? issue.message : ''
      field.classList.toggle('cu-invalid', bad)
      for (const input of field.querySelectorAll('input')) {
        if (bad) input.setAttribute('aria-invalid', 'true')
        else input.removeAttribute('aria-invalid')
      }
      if (bad && focus) (field.querySelector('input:checked') || field.querySelector('input')).focus()
    }
  }

  function show(focus) {
    const { current, page, count } = book
    const item = stations[current]
    root.innerHTML = `<div class="cu-desk">
      <nav aria-label="Passport crossings">
        <strong>Passport <span>${count}/${stations.length}</span></strong>
        <div>${stations.map(({ name }, i) => `
          <button type="button" data-visit="${i}" ${i === current ? 'aria-current="step"' : ''}
            aria-label="${i+1}. ${name}${book.pages[i].stamped ? ', stamped' : ''}">
            <span>${book.pages[i].stamped ? '✓' : '0' + (i + 1)}</span>${name}
          </button>`).join('')}</div>
      </nav>
      <h3 tabindex="-1">${item.title}</h3>
      <p class="cu-setup">${item.setup}</p>
      ${scenes(item, current)}
      ${page.stamped ? receipt(item, book) : declaration(item, page)}
    </div>`
    if (!page.stamped) {
      const input = find('input[name="number"]')
      if (input) input.value = page.number
      feedback(false)
    }
    if (focus) {
      const target = find(focus)
      target.tabIndex = -1
      target.focus()
    }
  }

  const options = { signal: ctx.signal }
  root.addEventListener('click', event => {
    const button = event.target.closest('button[type="button"]')
    if (!button || !root.contains(button)) return
    const data = button.dataset
    if (data.visit !== undefined) book.visit(Number(data.visit))
    else if (data.retry !== undefined) book.retry()
    else if (data.again !== undefined) book = passport()
    else return
    show('h3')
  }, options)
  root.addEventListener('input', ({ target }) => {
    if (!target.matches('.cu-form input')) return
    const key = target.name
    if (key === 'number') book.page.number = target.value
    else if (['keep', 'drop', 'change'].includes(key)) book.page[key] = Number(target.value)
    if (Number.isInteger(book.page.keep) && Number.isInteger(book.page.drop)) {
      const tool = find('.cu-tool')
      if (tool) tool.hidden = false
    }
    if (book.page.issue?.key === key) {
      book.page.issue = null
      feedback(false)
    }
  }, options)
  root.addEventListener('submit', event => {
    if (!event.target.matches('.cu-form')) return
    event.preventDefault()
    if (book.check().key) feedback(true)
    else show('.cu-receipt')
  }, options)
  show()
}
