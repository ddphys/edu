// A force belongs to the system if it acts on a member and comes from outside.
const lessons = {
  carts: {
    name: 'Pushed carts', axis: 'right', component: 'horizontal',
    given: 'A 12 N push drives the 1 kg rear cart against the 2 kg front cart. They accelerate together on a level, frictionless track. Weight and track support balance vertically on each cart.',
    bodies: {rear: ['Rear cart', 1], front: ['Front cart', 2]},
    both: 'Both carts',
    // ID, source, target, signed component in N, interaction, displayed magnitude
    forces: [
      ['A', 'pusher', 'rear', 12, 'Push', true],
      ['B', 'rear', 'front', 8, 'Contact', false],
      ['C', 'front', 'rear', -8, 'Contact', false]
    ],
    pair: ['B', 'C'],
    law: 'The rear cart pushes the front cart right. The front cart pushes the rear cart left with the same 8 N.',
    start: 'Together they accelerate at 12 N ÷ 3 kg = 4 m/s² right. The front cart needs 2 kg × 4 m/s² = 8 N from the rear cart.'
  },
  lift: {
    name: 'Cable lift', axis: 'up', component: 'vertical',
    given: 'A 60 N cable pulls a 4 kg platform carrying a 1 kg box. They stay in contact. Include the frame in the platform mass. Ignore drag. Use g = 10 m/s².',
    bodies: {platform: ['Platform', 4], box: ['Box', 1]},
    both: 'Both bodies',
    forces: [
      ['A', 'cable', 'platform', 60, 'Tension', true],
      ['B', 'earth', 'platform', -40, 'Gravity', true],
      ['C', 'earth', 'box', -10, 'Gravity', true],
      ['D', 'platform', 'box', 12, 'Support', false],
      ['E', 'box', 'platform', -12, 'Contact', false]
    ],
    pair: ['D', 'E'],
    law: 'The platform pushes the box up with 12 N. The box presses down on the platform with 12 N. Earth’s 10 N pull on the box is a separate gravitational interaction.',
    start: 'The total weight is 50 N. Both accelerate at (60 − 50) N ÷ 5 kg = 2 m/s² up. The box needs 2 N net, so support must exceed its 10 N weight by 2 N.'
  }
}

const transfer = {
  name: 'Find the partners',
  given: 'A 2 kg book rests on a lift floor. At rest, support and weight balance at 20 N each. Now the lift and book accelerate upward at 3 m/s². Use g = 10 m/s² and ignore air resistance.',
  questions: [
    ['claim', '“They balance at rest, so they form a third-law pair.”', [
      ['always', 'True, even during acceleration'],
      ['rest', 'True only at rest'],
      ['same', 'False, both act on the book']
    ], 'same', 'Balance compares forces on one body. A third-law pair acts on two different bodies, even during acceleration.'],
    ['normal', 'Partner of the floor’s push on the book', [
      ['earthBook', 'Earth pulls the book down'],
      ['bookFloor', 'The book pushes the floor down'],
      ['bookEarth', 'The book pulls Earth up']
    ], 'bookFloor', 'Reverse the source and target of the contact force. The floor must receive the partner force.'],
    ['weight', 'Partner of Earth’s pull on the book', [
      ['bookEarth', 'The book pulls Earth up'],
      ['floorBook', 'The floor pushes the book up'],
      ['bookFloor', 'The book pushes the floor down']
    ], 'bookEarth', 'Gravity acts both ways. Look for the pull that acts on Earth.']
  ]
}

function numeric(raw) {
  const value = String(raw ?? '').trim()
  if (!/^[+-]?(?:\d{1,6}(?:[.,]\d{1,6})?|[.,]\d{1,6})$/.test(value)) return null
  return Number(value.replace(',', '.'))
}

function bodyName(lesson, id) {
  return lesson.bodies[id]?.[0].toLowerCase() ?? (id === 'earth' ? 'Earth' : id)
}

function direction(lesson, value) {
  return lesson.axis === 'right' ? (value > 0 ? 'right' : 'left') : (value > 0 ? 'up' : 'down')
}

export function boundariesTask(scene, system) {
  if (scene === 'book') return {scene, ...transfer, answer: 2 * (10 + 3)}
  if (!Object.hasOwn(lessons, scene)) throw new RangeError('Unknown case')
  const lesson = lessons[scene]
  const bodies = Object.keys(lesson.bodies)
  if (system !== 'both' && !bodies.includes(system)) throw new RangeError('Unknown system')
  const members = system === 'both' ? bodies : [system]
  const forces = lesson.forces.map(([id, from, to, value, kind, given]) => ({
    id, value, kind, given,
    label: bodyName(lesson, from) + ' on ' + bodyName(lesson, to),
    direction: direction(lesson, value),
    role: !members.includes(to) ? 'outside' : members.includes(from) ? 'internal' : 'external'
  }))
  const external = forces.filter(f => f.role === 'external').sort((a,b) => Math.sign(b.value) - Math.sign(a.value))
  const answer = external.reduce((sum, f) => sum + f.value, 0)
  const mass = members.reduce((sum, id) => sum + lesson.bodies[id][1], 0)
  return { ...lesson, scene, system, forces, external, answer, mass,
    title: system === 'both' ? lesson.both : lesson.bodies[system][0],
    systems: ['both', ...bodies.reverse()],
    equation: external.map(({id, value}, i) => (value < 0 ? ' − ' : i ? ' + ' : '') + id).join('') +
      (external.length > 1 ? ' = ' + external.map(({value}, i) => (value < 0 ? ' − ' : i ? ' + ' : '') + Math.abs(value) + ' N').join('') : '') +
      ' = ' + answer + ' N ' + direction(lesson, answer)
  }
}

export function boundariesCheck(task, draft) {
  const n = numeric(draft.number)
  const book = task.scene === 'book'
  const complete = book
    ? task.questions.every(([key, , options]) => options.some(([v]) => v === draft[key]))
    : Array.isArray(draft.ids) && draft.ids.length > 0 &&
      draft.ids.every(id => task.forces.some(f => f.id === id)) && new Set(draft.ids).size === draft.ids.length
  if (n === null || !complete) {
    const hint = n === null ? 'Enter a number in newtons. Use a point or comma and up to six decimal places.'
      : book ? 'Choose an answer for all three statements.' : 'Select the arrows you think belong in the sum.'
    return {status: 'incomplete', hint}
  }
  if (book) {
    const missed = task.questions.find(([key, , , correct]) => draft[key] !== correct)
    if (missed) return {status: 'retry', hint: missed[4]}
    if (n !== task.answer) return {status: 'retry', hint: 'The partners are right. The upward net force is support minus weight. Use the book’s mass times its acceleration for that difference.'}
  } else {
    const extra = task.forces.find(f => draft.ids.includes(f.id) && f.role !== 'external')
    if (extra) return {status: 'retry', hint: extra.id + ' acts ' + (extra.role === 'outside'
      ? 'on a body outside your boundary. Check which body receives each force.'
      : 'between two members of your system. Include only forces from outside acting on a member.')}
    const missing = task.external.find(f => !draft.ids.includes(f.id))
    if (missing) return {status: 'retry', hint: 'Look again at ' + missing.id + '. The source is outside and the receiving body is inside.'}
    if (n !== task.answer) return {status: 'retry', hint: 'The arrows are right. ' + (task.system === 'both'
      ? 'Add signed components. Take ' + task.axis + ' as positive.'
      : 'Find the acceleration of both bodies together, then multiply by the selected mass of ' + task.mass + ' kg.')}
  }
  return {status: 'correct', hint: book ? 'Correct. Both interactions keep their partners.' : 'Correct arrows and net force.'}
}

export function boundariesSession() {
  const records = new Map()
  let task
  function choose(scene, system = 'both') {
    task = boundariesTask(scene, system)
    const key = scene + '/' + (task.system ?? 'book')
    if (!records.has(key)) records.set(key, {draft: {ids: [], number: ''}})
    return records.get(key)
  }
  function current() { return records.get(task.scene + '/' + (task.system ?? 'book')) }
  function check(draft) {
    const record = current()
    if (record.solved) return record.result
    record.draft = {...draft, ids: [...(draft.ids ?? [])]}
    record.result = boundariesCheck(task, draft)
    record.solved = record.result.status === 'correct'
    return record.result
  }
  function reveal() {
    const record = current()
    if (record.result?.status !== 'retry') return false
    record.solved = true
    return true
  }
  function retry() {
    records.delete(task.scene + '/' + (task.system ?? 'book'))
    return choose(task.scene, task.system)
  }
  function reset() {
    records.clear()
    return choose('carts')
  }
  reset()
  return {choose, current, check, reveal, retry, reset,
    get task() { return task },
    get finished() { return [...records].filter(([, record]) => record.solved).map(([key, record]) => ({
      key, correct: record.result.status === 'correct'
    })) }
  }
}

function vector(x, y, dx, dy, color) {
  const length = Math.abs(dx || dy)
  const angle = dx ? dx > 0 ? 0 : 180 : dy > 0 ? 90 : -90
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${color}">
    <path d="M0 -3 H${length-15} V-10 L${length} 0 l-15 10 V3 H0 Z" stroke="#0b1c31" stroke-width="1"/>
    <circle r="4" stroke="#0b1c31"/></g>`
}

function outline(x,y,w,h) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#56ead5" fill-opacity=".08" stroke="#60f4da" stroke-width="3" stroke-dasharray="9 6"/>`
}

function cartsView(system) {
  const [x,w] = {both:[129,290], front:[245,174], rear:[129,116]}[system]
  const wheels = [164,216,279,378].map(cx => `<circle cx="${cx}" cy="233" r="16" fill="#081426" stroke="#b1c5df" stroke-width="4"/><circle cx="${cx}" cy="233" r="6" fill="#8ca7c6"/>`).join('')
  return `<text x="390" y="46">+ right</text>
    <path d="M352 58 h76 l-8 -7 m8 7 l-8 7 M16 251 H464" fill="none" stroke="#b1c5df" stroke-width="3"/>
    <path d="M16 260 H464" stroke="#8fa7c9" stroke-width="6" stroke-dasharray="2 12"/>
    ${wheels}
    <rect x="141" y="115" width="97" height="105" rx="8" fill="#24496a" stroke="#8fb9e6" stroke-width="2"/>
    <rect x="252" y="115" width="154" height="105" rx="8" fill="#284568" stroke="#8fb9e6" stroke-width="2"/>
    <path d="M238 161 H252 V212 H238 Z" fill="#adbed0"/>
    ${outline(x,90,w,181)}
    <text x="189" y="144">1 kg</text><text x="329" y="144">2 kg</text>
    <text x="188" y="302">Rear</text><text x="330" y="302">Front</text>`
}

function liftView(system) {
  const [x,y,w,h] = {both:[108,68,264,204], box:[147,99,186,109], platform:[124,208,232,64]}[system]
  const frame = system === 'platform'
    ? '<path d="M117 272 V70 H363 V272 Z M147 208 V99 H333 V208 Z" stroke="#60f4da" stroke-width="3" stroke-dasharray="9 6" fill="#56ead5" fill-rule="evenodd" fill-opacity=".08"/>'
    : ''
  return `<path d="M85 26 V310 M395 26 V310" stroke="#375371" stroke-width="8"/>
    <path d="M132 215 V84 H348 V215" stroke="#92b6d5" stroke-width="9" fill="none" stroke-linejoin="round"/>
    <rect x="156" y="110" width="168" height="98" rx="6" fill="#24496a" stroke="#9bc5eb" stroke-width="2"/>
    <rect x="135" y="208" width="210" height="52" rx="6" fill="#354a68" stroke="#c3d6e8" stroke-width="2"/>
    ${frame || outline(x,y,w,h)}
    <text x="240" y="137">Box</text><text x="240" y="163">1 kg</text>
    <text x="258" y="241" font-size="18">Platform 4 kg</text>
    <text x="430" y="40">+ up</text>`
}

function bookView(solved) {
  return [0,1].map(i => {
    const x = 120 + 240*i
    return `<g transform="translate(${x} 0)">
      <text y="36">${i ? '3 m/s² up' : 'At rest'}</text>
      <rect x="-88" y="167" width="176" height="17" rx="3" fill="#61819d"/>
      <rect x="-69" y="126" width="138" height="41" rx="6" fill="#67e4d3"/>
      <path d="M66 133 H-54 Q-65 146 -54 160 H66 Z" fill="#e1efff"/>
      <text y="153" fill="#122840">2 kg</text>
      ${vector(-46,167,0,i && solved ? -104 : -80,'#ffd262')}
      ${i && !solved ? '<path d="M-54 119 l16 -5 M-54 126 l16 -5" stroke="#10233c" stroke-width="4"/>' : ''}
      ${vector(48,147,0,80,'#fafcff')}
      <text x="23" y="104" fill="#ffd262">${i ? solved ? '26 N' : '? N' : '20 N'}</text>
      <text x="-8" y="220">20 N</text>
      <text y="270" fill="#ffd262">↑ Floor pushes</text><text y="300">↓ Earth pulls</text>
    </g>`
  }).join('<path d="M240 22 V304" stroke="#54718f" stroke-dasharray="5 6"/>')
}

const positions = {
  carts: [[24,175,117,0,70,139],[245,174,78,0,357,174],[245,202,-78,0,211,175]],
  lift: [[240,84,0,-66,298,39],[265,260,0,64,304,298],[303,132,0,65,353,159],[176,208,0,-73,130,162],[176,208,0,76,137,291]]
}

function diagram(t, r) {
  const book = t.scene === 'book'
  const description = book ? 'The floor pushes up on the book and Earth pulls down, at rest and during upward acceleration.'
    : t.title + ' inside the dashed boundary. ' + t.forces.map(f => f.id + ', ' + f.label + ', ' + f.direction).join('. ')
  const grid = Array.from({length: 15}, (_,i) => `M0 ${20+i*20} h480`).join(' ')
  const art = book ? bookView(r.solved) : t.scene === 'carts' ? cartsView(t.system) : liftView(t.system)
  const arrows = book ? '' : t.forces.map((f,i) => {
    const [x,y,dx,dy,lx,ly] = positions[t.scene][i]
    const paired = r.trace && t.pair.includes(f.id)
    const active = r.solved ? f.role === 'external' : r.draft.ids.includes(f.id)
    const color = paired ? '#ffadca' : active ? '#ffda69' : r.solved ? '#b1c5df' : '#f5faff'
    const label = i === 0 ? 'A ' + f.value + ' N' : f.id
    return `<g>${vector(x,y,dx,dy,color)}
      <rect x="${lx-(i ? 16 : 49)}" y="${ly-16}" width="${i ? 32 : 98}" height="32" fill="#0b1c31" rx="16" stroke="${color}" stroke-width="${active || paired ? 3 : 1}"/>
      <text x="${lx}" y="${ly+7}" fill="${color}">${label}</text></g>`
  }).join('')
  return `<svg viewBox="0 0 480 340" role="img" aria-label="${description}" fill="#f3f8ff" font-size="20" font-weight="650" text-anchor="middle">
    <path d="${grid}" stroke="#345270" stroke-width="2" stroke-dasharray="2 18" opacity=".65"/>
    ${art}${arrows}</svg>`
}

function magnitude(force, solved) {
  return (solved || force.given ? Math.abs(force.value) : '?') + ' N'
}

function choices(t, r) {
  if (t.scene === 'book') {
    return t.questions.map(([name, label, options]) =>
      `<label class="bd-match">${label}<select name="${name}"><option value="">Choose one</option>${options.map(([id,text]) =>
        `<option value="${id}" ${r.draft[name] === id ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`
    ).join('')
  }
  return t.forces.map(f => `<label class="bd-force">
    <input type="checkbox" name="force" value="${f.id}" ${r.draft.ids.includes(f.id) ? 'checked' : ''}>
    <b>${f.id}</b><span>${f.kind} · ${f.direction}<small>${f.label}</small></span>
    <strong>${magnitude(f,false)}</strong></label>`).join('')
}

function solution(t,r) {
  if (t.scene === 'book') return `<p><b>Support − weight = net force</b></p>
    <p>2 kg × 3 m/s² = 6 N up. The floor pushes up with 20 N + 6 N = <b>26 N</b>.</p>
    <p>The book pushes the floor down with 26 N and pulls Earth up with 20 N. Each interaction has equal and opposite forces on different bodies, even as the book accelerates.</p>`
  const [first, second] = t.pair
  const pairText = t.system === 'both'
    ? 'Both act within the boundary. Their sum is zero for the combined system. On either body alone, only one of these forces acts.'
    : 'Only ' + t.external.find(f => t.pair.includes(f.id)).id + ' acts on this body. Its partner acts outside the boundary.'
  return `<div class="bd-sum">${t.equation}</div>
    <p>${t.start}</p>
    <ul class="bd-list">${t.forces.map(f => `<li><b>${f.id}</b> ${f.label} <span>${magnitude(f,true)} ${f.direction} · ${f.role}</span></li>`).join('')}</ul>
    <button type="button" data-do="trace" aria-pressed="${!!r.trace}">Trace pair ${first} ⇄ ${second}</button>
    <p class="bd-pair" ${r.trace ? '' : 'hidden'}>${t.law} ${pairText}</p>`
}

const order = ['carts/both','carts/front','carts/rear','lift/both','lift/box','lift/platform','book/book']

export async function mount(root, ctx) {
  const session = boundariesSession()
  const find = selector => root.querySelector(selector)
  const currentKey = () => session.task.scene + '/' + (session.task.system ?? 'book')

  function updateFigure() {
    const t = session.task, r = session.current()
    find('.bd-art').innerHTML = diagram(t,r)
    find('.bd-caption').textContent = t.scene === 'book' ? 'Forces on the book in two states. Arrows are schematic.'
      : 'Dashed outline · ' + t.title + '. ' + (r.trace ? 'Pink marks the contact pair ' + t.pair.join(' and ') :
        r.solved ? 'Gold marks external forces' : 'Gold marks your picks') + '. Arrows are schematic.'
  }

  function render(focus = false) {
    const t = session.task, r = session.current(), book = t.scene === 'book'
    const finished = session.finished
    const next = order.find(key => !finished.some(item => item.key === key))
    const [scene,system] = next?.split('/') ?? []
    const nextLabel = next && (scene === 'book' ? transfer.name : lessons[scene].name + ' · ' + boundariesTask(scene,system).title)
    const previous = finished.filter(item => item.key.startsWith(t.scene + '/') && item.key !== currentKey())
    const systems = book ? '' : `<div class="bd-systems" role="group" aria-label="Choose the system">
      <strong>Choose the system</strong>${t.systems.map(id => {
        const done = finished.find(item => item.key === t.scene + '/' + id)
        return `<button type="button" data-system="${id}" aria-pressed="${id === t.system}">${boundariesTask(t.scene,id).title}${done?.correct ? ' ✓' : ''}</button>`
      }).join('')}</div>`
    const review = previous.length ? `<div class="bd-review"><strong>Earlier sums</strong>
      ${previous.map(({key,correct}) => {
        const old = boundariesTask(...key.split('/'))
        return `<p>${old.title}${correct ? ' ✓' : ' (worked example)'}<br><b>${old.equation}</b></p>`
      }).join('')}</div>` : ''
    const prediction = `<form novalidate>
      <fieldset><legend>${book ? 'Check the claim and match each partner' : 'Which ' + t.component + ' forces are external?'}</legend>
        ${choices(t,r)}
      </fieldset>
      <label class="bd-number"><span>${book ? 'Support during acceleration' : 'Net force on ' + t.title.toLowerCase()}
        <small>${book ? 'Upward magnitude' : 'Positive ' + t.axis}</small></span>
        <input type="text" name="number" maxlength="14" inputmode="decimal" autocomplete="off" placeholder="?" aria-label="${book ? 'Support' : 'Net force'}, newtons"> N
      </label>
      <button class="primary" type="submit">Check prediction</button>
      <div role="status" class="bd-status"></div>
      <div class="bd-actions" hidden><button type="button" data-do="show">Show reasoning</button>
      <button type="button" data-do="retry">Try again</button></div>
    </form>`
    const solved = r.solved ? `<section class="bd-solution">
      <strong class="${r.result.status === 'correct' ? 'bd-good' : 'bd-example'}">${r.result.status === 'correct' ? r.result.hint : 'Worked example'}</strong>
      ${solution(t,r)}
      <div class="bd-end">
      ${next ? `<button class="primary" type="button" data-next="${next}">Next · ${nextLabel}</button>` :
        `<p>All seven tasks reviewed. ${finished.filter(item => item.correct).length} correct on your latest checks.</p>
         <button type="button" data-do="reset">Start over</button>`}
      <button type="button" data-do="retry">Try again</button></div></section>` : ''
    root.innerHTML = `<div class="bd-lab">
      <div class="bd-tabs" role="group" aria-label="Choose an activity">
        ${['carts','lift','book'].map((key,i) => `<button type="button" data-scene="${key}" aria-pressed="${t.scene === key}">
          <span>0${i+1}</span> ${key === 'book' ? transfer.name : lessons[key].name}</button>`).join('')}
      </div>
      <p class="bd-given" tabindex="-1">${t.given}</p>${systems}
      <div class="bd-main">
        <div><figure><div class="bd-art"></div><figcaption class="bd-caption"></figcaption></figure>${review}</div>
        <div class="bd-response" tabindex="-1">${r.solved ? solved : prediction}</div>
      </div></div>`
    updateFigure()
    if (!r.solved) {
      find('[name="number"]').value = r.draft.number
      feedback()
    }
    if (focus) find(r.solved ? '.bd-response' : '.bd-given').focus()
  }

  function feedback() {
    const result = session.current().result
    find('.bd-status').textContent = result?.hint ?? ''
    find('.bd-actions').hidden = result?.status !== 'retry'
  }

  function readForm() {
    const form = find('form')
    const draft = {number: form.elements.namedItem('number').value,
      ids: Array.from(form.querySelectorAll('input:checked'), el => el.value)}
    for (const select of form.querySelectorAll('select')) draft[select.name] = select.value
    return draft
  }

  const opts = {signal:ctx.signal}
  root.addEventListener('input', () => {
    const r = session.current()
    if (r.solved) return
    r.draft = readForm()
    r.result = null
    feedback()
    updateFigure()
  },opts)
  root.addEventListener('submit', event => {
    event.preventDefault()
    if (session.check(readForm()).status === 'correct') render(true)
    else feedback()
  },opts)
  const last = {carts:'both', lift:'both', book:'book'}
  root.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button || button.type === 'submit') return
    const data = button.dataset
    if (data.do === 'trace') {
      const r = session.current()
      r.trace = !r.trace
      button.setAttribute('aria-pressed',String(r.trace))
      find('.bd-pair').hidden = !r.trace
      updateFigure()
      return
    }
    if (data.do === 'show') session.reveal()
    else if (data.do === 'retry') session.retry()
    else if (data.do === 'reset') {
      session.reset()
      last.carts = last.lift = 'both'
    } else {
      const [scene,system] = data.next ? data.next.split('/') : [data.scene ?? session.task.scene, data.system]
      if (system) last[scene] = system
      session.choose(scene,last[scene])
    }
    render(true)
  },opts)
  render()
}
