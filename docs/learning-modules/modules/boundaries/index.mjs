const roleText = { internal: 'внутренняя', external: 'внешняя', outside: 'вне системы' }
const positive = axis => axis === 'right' ? 'вправо' : 'вверх'
// A force belongs to the system if it acts on a member and comes from outside.
const lessons = {
  carts: {
    name: 'Тележки', axis: 'right', component: 'horizontal',
    given: 'Заднюю тележку массой 1 кг толкают с силой 12 Н. Она упирается в переднюю тележку массой 2 кг. Обе движутся с одинаковым ускорением по горизонтальному пути без трения. На каждой тележке сила тяжести и реакция опоры уравновешивают друг друга.',
    bodies: {rear: ['Задняя тележка', 1], front: ['Передняя тележка', 2]},
    both: 'Обе тележки',
    // ID, source, target, signed component in N, interaction, displayed magnitude
    forces: [
      ['A', 'pusher', 'rear', 12, 'Толчок', true],
      ['B', 'rear', 'front', 8, 'Сила контакта', false],
      ['C', 'front', 'rear', -8, 'Сила контакта', false]
    ],
    pair: ['B', 'C'],
    law: 'Задняя тележка толкает переднюю вправо с силой 8 Н, а передняя толкает заднюю влево с той же силой.',
    start: 'Ускорение обеих тележек направлено вправо и равно 12 Н ÷ 3 кг = 4 м/с². Для этого задняя тележка должна действовать на переднюю с силой 2 кг × 4 м/с² = 8 Н.'
  },
  lift: {
    name: 'Подъёмник', axis: 'up', component: 'vertical',
    given: 'Трос тянет вверх платформу массой 4 кг с ящиком массой 1 кг. Сила натяжения равна 60 Н. Ящик не отрывается от платформы. Масса рамы входит в массу платформы. Пренебреги сопротивлением воздуха. Прими g = 10 м/с².',
    bodies: {platform: ['Платформа', 4], box: ['Ящик', 1]},
    both: 'Оба тела',
    forces: [
      ['A', 'cable', 'platform', 60, 'Натяжение', true],
      ['B', 'earth', 'platform', -40, 'Сила тяжести', true],
      ['C', 'earth', 'box', -10, 'Сила тяжести', true],
      ['D', 'platform', 'box', 12, 'Реакция опоры', false],
      ['E', 'box', 'platform', -12, 'Сила давления', false]
    ],
    pair: ['D', 'E'],
    law: 'Платформа толкает ящик вверх с силой 12 Н. Ящик давит на платформу вниз с силой 12 Н. Земля притягивает ящик с силой 10 Н. Это другое взаимодействие.',
    start: 'Суммарная сила тяжести равна 50 Н. Ускорение обоих тел направлено вверх и равно (60 − 50) Н ÷ 5 кг = 2 м/с². Для ящика равнодействующая равна 2 Н. Значит, реакция опоры на 2 Н больше силы тяжести в 10 Н.'
  }
}

const transfer = {
  name: 'Найди пары сил',
  given: 'Книга массой 2 кг лежит на полу лифта. В покое реакция опоры и сила тяжести уравновешены и равны 20 Н каждая. Теперь лифт и книга движутся с ускорением 3 м/с² вверх. Прими g = 10 м/с² и пренебреги сопротивлением воздуха.',
  questions: [
    ['claim', '«В покое эти силы уравновешены, значит, они образуют пару по третьему закону Ньютона».', [
      ['always', 'Верно даже при ускорении'],
      ['rest', 'Верно только в покое'],
      ['same', 'Нет, обе силы действуют на книгу']
    ], 'same', 'Уравновешивать друг друга могут силы, приложенные к одному телу. Силы в паре по третьему закону Ньютона действуют на разные тела, в том числе при движении с ускорением.'],
    ['normal', 'Какая сила образует пару с реакцией пола, действующей на книгу?', [
      ['earthBook', 'Земля притягивает книгу вниз'],
      ['bookFloor', 'Книга давит на пол вниз'],
      ['bookEarth', 'Книга притягивает Землю вверх']
    ], 'bookFloor', 'Поменяй местами тела, которые взаимодействуют при контакте. Вторая сила должна действовать на пол.'],
    ['weight', 'Какая сила образует пару с силой притяжения книги к Земле?', [
      ['bookEarth', 'Книга притягивает Землю вверх'],
      ['floorBook', 'Пол толкает книгу вверх'],
      ['bookFloor', 'Книга давит на пол вниз']
    ], 'bookEarth', 'Притяжение взаимно. Найди силу, которая действует на Землю.']
  ]
}

function numeric(raw) {
  const value = String(raw ?? '').trim()
  if (!/^[+-]?(?:\d{1,6}(?:[.,]\d{1,6})?|[.,]\d{1,6})$/.test(value)) return null
  return Number(value.replace(',', '.'))
}

function bodyName(lesson, id) {
  return lesson.bodies[id]?.[0].toLowerCase() ?? (id === 'earth' ? 'Земля' : id === 'cable' ? 'трос' : 'толкатель')
}

function direction(lesson, value) {
  return lesson.axis === 'right' ? (value > 0 ? 'вправо' : 'влево') : (value > 0 ? 'вверх' : 'вниз')
}

export function boundariesTask(scene, system) {
  if (scene === 'book') return {scene, ...transfer, answer: 2 * (10 + 3)}
  if (!Object.hasOwn(lessons, scene)) throw new RangeError('Неизвестная задача')
  const lesson = lessons[scene]
  const bodies = Object.keys(lesson.bodies)
  if (system !== 'both' && !bodies.includes(system)) throw new RangeError('Неизвестная система')
  const members = system === 'both' ? bodies : [system]
  const forces = lesson.forces.map(([id, from, to, value, kind, given]) => ({
    id, value, kind, given,
    label: bodyName(lesson, from) + ' → ' + bodyName(lesson, to),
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
      (external.length > 1 ? ' = ' + external.map(({value}, i) => (value < 0 ? ' − ' : i ? ' + ' : '') + Math.abs(value) + ' Н').join('') : '') +
      ' = ' + answer + ' Н ' + direction(lesson, answer)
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
    const hint = n === null ? 'Введи силу в ньютонах. После запятой или точки можно указать до шести цифр.'
      : book ? 'Ответь на все три вопроса.' : 'Выбери стрелки сил, которые нужно сложить.'
    return {status: 'incomplete', hint}
  }
  if (book) {
    const missed = task.questions.find(([key, , , correct]) => draft[key] !== correct)
    if (missed) return {status: 'retry', hint: missed[4]}
    if (n !== task.answer) return {status: 'retry', hint: 'Пары верны. Равнодействующая направлена вверх и равна разности реакции опоры и силы тяжести. Чтобы найти разность, умножь массу книги на её ускорение.'}
  } else {
    const extra = task.forces.find(f => draft.ids.includes(f.id) && f.role !== 'external')
    if (extra) return {status: 'retry', hint: extra.id + ' действует ' + (extra.role === 'outside'
      ? 'на тело за границей системы. Проверь, к какому телу приложена каждая сила.'
      : 'между двумя телами системы. Учти лишь силы, с которыми внешние тела действуют на тела системы.')}
    const missing = task.external.find(f => !draft.ids.includes(f.id))
    if (missing) return {status: 'retry', hint: 'Ещё раз посмотри на силу ' + missing.id + '. Сила действует со стороны внешнего тела на тело внутри системы.'}
    if (n !== task.answer) return {status: 'retry', hint: 'Стрелки выбраны верно. ' + (task.system === 'both'
      ? 'Сложи проекции с учётом знаков. Направление ' + positive(task.axis) + ' считай положительным.'
      : 'Найди общее ускорение тел и умножь его на массу выбранного тела — ' + task.mass + ' кг.')}
  }
  return {status: 'correct', hint: book ? 'Верно! При ускорении обе пары сил сохраняются.' : 'Стрелки и равнодействующая определены верно.'}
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
  return `<text x="390" y="46">+ вправо</text>
    <path d="M352 58 h76 l-8 -7 m8 7 l-8 7 M16 251 H464" fill="none" stroke="#b1c5df" stroke-width="3"/>
    <path d="M16 260 H464" stroke="#8fa7c9" stroke-width="6" stroke-dasharray="2 12"/>
    ${wheels}
    <rect x="141" y="115" width="97" height="105" rx="8" fill="#24496a" stroke="#8fb9e6" stroke-width="2"/>
    <rect x="252" y="115" width="154" height="105" rx="8" fill="#284568" stroke="#8fb9e6" stroke-width="2"/>
    <path d="M238 161 H252 V212 H238 Z" fill="#adbed0"/>
    ${outline(x,90,w,181)}
    <text x="189" y="144">1 кг</text><text x="329" y="144">2 кг</text>
    <text x="188" y="302">Задняя</text><text x="330" y="302">Передняя</text>`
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
    <text x="240" y="137">Ящик</text><text x="240" y="163">1 кг</text>
    <text x="258" y="241" font-size="18">Платформа 4 кг</text>
    <text x="430" y="40">+ вверх</text>`
}

function bookView(solved) {
  return [0,1].map(i => {
    const x = 120 + 240*i
    return `<g transform="translate(${x} 0)">
      <text y="36">${i ? '3 м/с² вверх' : 'В покое'}</text>
      <rect x="-88" y="167" width="176" height="17" rx="3" fill="#61819d"/>
      <rect x="-69" y="126" width="138" height="41" rx="6" fill="#67e4d3"/>
      <path d="M66 133 H-54 Q-65 146 -54 160 H66 Z" fill="#e1efff"/>
      <text y="153" fill="#122840">2 кг</text>
      ${vector(-46,167,0,i && solved ? -104 : -80,'#ffd262')}
      ${i && !solved ? '<path d="M-54 119 l16 -5 M-54 126 l16 -5" stroke="#10233c" stroke-width="4"/>' : ''}
      ${vector(48,147,0,80,'#fafcff')}
      <text x="23" y="104" fill="#ffd262">${i ? solved ? '26 Н' : '? Н' : '20 Н'}</text>
      <text x="-8" y="220">20 Н</text>
      <text y="270" fill="#ffd262">↑ Реакция опоры</text><text y="300">↓ Сила тяжести</text>
    </g>`
  }).join('<path d="M240 22 V304" stroke="#54718f" stroke-dasharray="5 6"/>')
}

const positions = {
  carts: [[24,175,117,0,70,139],[245,174,78,0,357,174],[245,202,-78,0,211,175]],
  lift: [[240,84,0,-66,298,39],[265,260,0,64,304,298],[303,132,0,65,353,159],[176,208,0,-73,130,162],[176,208,0,76,137,291]]
}

function diagram(t, r) {
  const book = t.scene === 'book'
  const description = book ? 'И в покое, и при ускорении вверх пол толкает книгу вверх, а Земля притягивает её вниз.'
    : t.title + ' внутри пунктирной границы. ' + t.forces.map(f => f.id + ', ' + f.label + ', ' + f.direction).join('. ')
  const grid = Array.from({length: 15}, (_,i) => `M0 ${20+i*20} h480`).join(' ')
  const art = book ? bookView(r.solved) : t.scene === 'carts' ? cartsView(t.system) : liftView(t.system)
  const arrows = book ? '' : t.forces.map((f,i) => {
    const [x,y,dx,dy,lx,ly] = positions[t.scene][i]
    const paired = r.trace && t.pair.includes(f.id)
    const active = r.solved ? f.role === 'external' : r.draft.ids.includes(f.id)
    const color = paired ? '#ffadca' : active ? '#ffda69' : r.solved ? '#b1c5df' : '#f5faff'
    const label = i === 0 ? 'A ' + f.value + ' Н' : f.id
    return `<g>${vector(x,y,dx,dy,color)}
      <rect x="${lx-(i ? 16 : 49)}" y="${ly-16}" width="${i ? 32 : 98}" height="32" fill="#0b1c31" rx="16" stroke="${color}" stroke-width="${active || paired ? 3 : 1}"/>
      <text x="${lx}" y="${ly+7}" fill="${color}">${label}</text></g>`
  }).join('')
  return `<svg viewBox="0 0 480 340" role="img" aria-label="${description}" fill="#f3f8ff" font-size="20" font-weight="650" text-anchor="middle">
    <path d="${grid}" stroke="#345270" stroke-width="2" stroke-dasharray="2 18" opacity=".65"/>
    ${art}${arrows}</svg>`
}

function magnitude(force, solved) {
  return (solved || force.given ? Math.abs(force.value) : '?') + ' Н'
}

function choices(t, r) {
  if (t.scene === 'book') {
    return t.questions.map(([name, label, options]) =>
      `<label class="bd-match">${label}<select name="${name}"><option value="">Выбери ответ</option>${options.map(([id,text]) =>
        `<option value="${id}" ${r.draft[name] === id ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`
    ).join('')
  }
  return t.forces.map(f => `<label class="bd-force">
    <input type="checkbox" name="force" value="${f.id}" ${r.draft.ids.includes(f.id) ? 'checked' : ''}>
    <b>${f.id}</b><span>${f.kind} · ${f.direction}<small>${f.label}</small></span>
    <strong>${magnitude(f,false)}</strong></label>`).join('')
}

function solution(t,r) {
  if (t.scene === 'book') return `<p><b>Реакция опоры − сила тяжести = равнодействующая</b></p>
    <p>2 кг × 3 м/с² = 6 Н вверх. Пол толкает книгу вверх с силой 20 Н + 6 Н = <b>26 Н</b>.</p>
    <p>Книга давит на пол вниз с силой 26 Н и притягивает Землю вверх с силой 20 Н. В каждой паре силы приложены к разным телам, равны по модулю и противоположны по направлению, даже когда книга движется с ускорением.</p>`
  const [first, second] = t.pair
  const pairText = t.system === 'both'
    ? 'Обе силы действуют внутри системы. Их сумма равна нулю. Если выбрать одно тело, на него будет действовать только одна сила из пары.'
    : 'Из пары только сила ' + t.external.find(f => t.pair.includes(f.id)).id + ' действует на это тело. Вторая сила приложена к телу за границей системы.'
  return `<div class="bd-sum">${t.equation}</div>
    <p>${t.start}</p>
    <ul class="bd-list">${t.forces.map(f => `<li><b>${f.id}</b> ${f.label} <span>${magnitude(f,true)} ${f.direction} · ${roleText[f.role]}</span></li>`).join('')}</ul>
    <button type="button" data-do="trace" aria-pressed="${!!r.trace}">Показать пару ${first} ⇄ ${second}</button>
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
    find('.bd-caption').textContent = t.scene === 'book' ? 'Силы, действующие на книгу в двух состояниях. Стрелки показаны схематично.'
      : 'Пунктиром выделена система · ' + t.title + '. ' + (r.trace ? 'Розовым отмечены силы контакта ' + t.pair.join(' и ') :
        r.solved ? 'Золотым отмечены внешние силы' : 'Золотым отмечены выбранные силы') + '. Стрелки показаны схематично.'
  }

  function render(focus = false) {
    const t = session.task, r = session.current(), book = t.scene === 'book'
    const finished = session.finished
    const next = order.find(key => !finished.some(item => item.key === key))
    const [scene,system] = next?.split('/') ?? []
    const nextLabel = next && (scene === 'book' ? transfer.name : lessons[scene].name + ' · ' + boundariesTask(scene,system).title)
    const previous = finished.filter(item => item.key.startsWith(t.scene + '/') && item.key !== currentKey())
    const systems = book ? '' : `<div class="bd-systems" role="group" aria-label="Выбери систему">
      <strong>Выбери систему</strong>${t.systems.map(id => {
        const done = finished.find(item => item.key === t.scene + '/' + id)
        return `<button type="button" data-system="${id}" aria-pressed="${id === t.system}">${boundariesTask(t.scene,id).title}${done?.correct ? ' ✓' : ''}</button>`
      }).join('')}</div>`
    const review = previous.length ? `<div class="bd-review"><strong>Предыдущие расчёты</strong>
      ${previous.map(({key,correct}) => {
        const old = boundariesTask(...key.split('/'))
        return `<p>${old.title}${correct ? ' ✓' : ' (разбор)'}<br><b>${old.equation}</b></p>`
      }).join('')}</div>` : ''
    const prediction = `<form novalidate>
      <fieldset><legend>${book ? 'Проверь утверждение и подбери пары сил' : 'Какие ' + (t.component === 'vertical' ? 'вертикальные' : 'горизонтальные') + ' силы внешние?'}</legend>
        ${choices(t,r)}
      </fieldset>
      <label class="bd-number"><span>${book ? 'Реакция опоры при ускорении' : 'Равнодействующая · ' + t.title.toLowerCase()}
        <small>${book ? 'Модуль силы, направленной вверх' : 'Положительное направление — ' + positive(t.axis)}</small></span>
        <input type="text" name="number" maxlength="14" inputmode="decimal" autocomplete="off" placeholder="?" aria-label="${book ? 'Реакция опоры' : 'Равнодействующая'}, Н"> Н
      </label>
      <button class="primary" type="submit">Проверить прогноз</button>
      <div role="status" class="bd-status"></div>
      <div class="bd-actions" hidden><button type="button" data-do="show">Показать решение</button>
      <button type="button" data-do="retry">Ещё раз</button></div>
    </form>`
    const solved = r.solved ? `<section class="bd-solution">
      <strong class="${r.result.status === 'correct' ? 'bd-good' : 'bd-example'}">${r.result.status === 'correct' ? r.result.hint : 'Разбор решения'}</strong>
      ${solution(t,r)}
      <div class="bd-end">
      ${next ? `<button class="primary" type="button" data-next="${next}">Далее · ${nextLabel}</button>` :
        `<p>Все задачи разобраны. По итогам последних проверок ${finished.filter(item => item.correct).length} из 7 задач решено верно.</p>
         <button type="button" data-do="reset">Начать заново</button>`}
      <button type="button" data-do="retry">Ещё раз</button></div></section>` : ''
    root.innerHTML = `<div class="bd-lab">
      <div class="bd-tabs" role="group" aria-label="Выбери задание">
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
