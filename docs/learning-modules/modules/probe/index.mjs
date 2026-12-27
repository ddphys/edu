// Resistances are in kΩ, voltages in V. Spans use ordered node indices.
function letter(i) {
  return 'ABCDEF'[i]
}

function number(value) {
  return String(Number(value.toFixed(3)))
}

function volts(value) {
  return number(value) + ' В'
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
      model([a, a / 2], Infinity, 'I · Идеальный прибор', 'B = ' + a / 2 + ' кОм'),
      model([a, a], a, 'II · ' + a + ' кОм', 'B = ' + a + ' кОм')
    ]
    Object.assign(state, {
      supply: extra ? 9 : 6, actual: 1, models, budget: 1, labels: [a + ' кОм', '? кОм'],
      title: 'Какой вольтметр даёт такие показания?',
      task: 'Для резистора B обе модели дают одинаковые показания. Выбери ещё один участок и предскажи напряжение для каждой модели до измерения.',
      conditions: 'A = ' + a + ' кОм. Вольтметр переносят с участка на участок. Его входное сопротивление в модели I бесконечно, а в модели II равно ' + a + ' кОм.'
    })
    state.records.push(observe(state, [1, 2]))
    return state
  }
  if (mode !== 'open' && mode !== 'short') throw new RangeError('Неизвестный опыт')
  const open = mode === 'open'
  const values = open ? Array(extra ? 6 : 4).fill(1000) : (extra ? [20, 20, 20] : [10, 20, 30])
  const models = values.map((_, fault) => model(
    values.map((r, i) => i === fault ? (open ? Infinity : 0) : r / 1000),
    Infinity, (open ? 'Обрыв ' : 'КЗ ') + letter(fault)
  ))
  const proof = !open && extra
  const budget = open ? (extra ? 3 : 2) : 1
  return Object.assign(state, {
    supply: open && extra ? 18 : 12, models, budget, proof, actual: extra ? 1 : 2,
    labels: values.map(v => v === 1000 ? '1 кОм' : v + ' Ом'),
    title: open ? 'Найди обрыв максимум за ' + budget + ' измерения.'
      : proof ? 'Всегда ли одного измерения хватает, чтобы найти короткое замыкание?' : 'Найди короткое замыкание за одно измерение.',
    task: open ? 'Сопротивление одного резистора бесконечно. Выбери участок, который разделит возможные места обрыва на две группы.'
      : proof ? 'Проверь один участок. Реши, есть ли пара узлов, позволяющая различить все три неисправности.'
        : 'Один резистор замкнут накоротко. Выбери участок, на котором при каждой из трёх неисправностей напряжение будет разным.',
    conditions: 'Подписаны сопротивления исправных резисторов. В цепи ровно одно повреждение — ' + (open ? 'обрыв (∞ Ом)' : 'короткое замыкание (0 Ом)') + '. Вольтметр идеальный (∞ Ом).'
  })
}

function validSpan(state, pair) {
  return Array.isArray(pair) && pair.length === 2 && pair.every(Number.isInteger) &&
    pair[0] >= 0 && pair[0] < pair[1] && pair[1] <= state.labels.length
}

export function predict(state, candidate, pair) {
  if (!validSpan(state, pair) || !Number.isInteger(candidate) || !state.models[candidate]) {
    throw new RangeError('Выбери модель и два разных узла по порядку от плюса источника.')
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
  if (state.done || remaining(state) <= 0) return { error: 'Измерения закончились. Изучи результаты или попробуй ещё раз.' }
  if (!validSpan(state, pair)) return { error: 'Выбери два разных узла по номерам.' }
  if (state.records.some(row => row.pair[0] === pair[0] && row.pair[1] === pair[1])) {
    return { error: 'Это измерение уже есть в таблице. Выбери другой участок.' }
  }
  const record = observe(state, pair)
  if (state.mode === 'load') {
    const values = [0, 1].map(i => parseVolts(guesses[i]))
    if (values.some(v => v === null || v > state.supply)) {
      return { error: 'Введи два значения напряжения от 0 до ' + volts(state.supply) + '. Дробную часть отдели точкой или запятой.' }
    }
    if (!same(values[0], record.expected[0])) {
      return { error: 'Проверь модель I. Через идеальный вольтметр ток не течёт. Найди долю сопротивления выбранного участка в общем сопротивлении цепи.' }
    }
    if (!same(values[1], record.expected[1])) {
      return { error: pair[1] - pair[0] === 2
        ? 'Проверь модель II. Идеальный источник поддерживает напряжение на всей цепи даже под нагрузкой.'
        : 'Проверь модель II. Вольтметр и A соединены параллельно, их сопротивления равны. Перед расчётом делителя раздели сопротивление A пополам.' }
    }
  }
  const next = { ...state, records: [...state.records, record] }
  const left = fits(next).length
  let message = spanName(pair) + ' — ' + volts(record.reading) + '. '
  if (next.proof) message += 'Даже если неисправность очевидна, проверь, нет ли двух одинаковых прогнозов.'
  else if (left === 1) message += 'Подходит одна модель. Укажи её и объясни почему.'
  else if (!remaining(next)) message += 'Подходящих моделей — ' + left + '. Попробуй снова на участке, который позволит их различить.'
  else message += 'Подходящих моделей — ' + left + '. Выбери участок, где возможна лишь часть этих неисправностей.'
  return { state: next, message }
}

function reasoning(state) {
  if (state.mode === 'open') return [
    ['equal', 'Напряжение источника делится поровну между всеми резисторами.', 'Равные падения напряжения требуют равных конечных сопротивлений. Здесь есть обрыв.'],
    ['zero', 'Из-за обрыва ток не течёт, поэтому на исправных резисторах напряжение равно 0 В. Только на участке с обрывом оно равно напряжению источника.', ''],
    ['none', 'При нулевом токе между любыми узлами будет 0 В.', 'Напряжение на клеммах источника сохраняется. На какой части цепи оно может падать?']
  ]
  if (state.mode === 'load') return [
    ['parallel', 'Вольтметр подключён параллельно выбранному резистору. Если перенести прибор, получится другой делитель напряжения.', ''],
    ['sum', 'Сумма двух показаний должна равняться напряжению источника, даже если прибор переносили.', 'Правило для замкнутого контура относится к одновременным падениям напряжения. Прибор всё время подключён параллельно одному резистору?'],
    ['series', 'Сопротивление прибора прибавляется последовательно ко всей цепи.', 'Прибор подключён к обоим концам участка. При каком соединении напряжение одинаково?']
  ]
  if (state.proof) return [
    ['zero', 'Нулевое показание всегда указывает на короткое замыкание, поэтому подойдёт любая проверка.', 'Гарантия должна распространяться и на ненулевые показания. Сравни две другие неисправности.'],
    ['middle', 'Средний резистор особенный, ведь у него два соседа.', 'Порядок последовательного соединения не влияет на ток. Сравни замыкания двух крайних резисторов.'],
    ['tie', 'Хотя бы два возможных места замыкания окажутся либо внутри участка, либо вне его. При равных сопротивлениях показания совпадут.', '']
  ]
  return [
    ['same', 'При замыкании любого резистора общее сопротивление двух оставшихся одинаково.', 'У исправных резисторов разные сопротивления. По очереди вычти из суммы сопротивление каждого возможного замкнутого резистора.'],
    ['ratio', 'На замкнутом резисторе напряжение равно 0 В. На каждом из остальных оно зависит от его доли в оставшемся сопротивлении цепи.', ''],
    ['stop', 'Короткое замыкание прекращает ток во всей цепи.', 'При замыкании появляется путь с нулевым сопротивлением. Два других резистора по-прежнему ограничивают ток.']
  ]
}

function explanation(state) {
  const record = state.records.at(-1)
  if (state.mode === 'load') {
    const v = state.supply
    const r = state.models[1].meter
    return 'Подходит модель II. Без прибора на каждом резисторе падает ' + volts(v / 2) + '. Прибор снижает сопротивление измеряемого участка до ' +
      number(r / 2) + ' кОм и показывает ' + volts(v / 3) + ', а на другом резисторе падает ' + volts(2 * v / 3) +
      '. При переносе прибора напряжения меняются местами. Оба показания по ' + volts(v / 3) + ' получены в разных схемах.'
  }
  if (state.proof) return 'Ни один участок не даёт гарантии. На каждом исправном резисторе падает 6 В. На одном резисторе можно получить 0 или 6 В, на двух — 6 или 12 В, а на всех трёх всегда 12 В. Различить все три неисправности нельзя.'
  const name = state.models[state.actual].name
  if (state.mode === 'open') {
    const spans = state.records.map(row => spanName(row.pair) + ' ' + (row.reading ? 'содержит' : 'не содержит') + ' обрыв')
    return name + ' — единственный вариант. ' + spans.join('. ') + '. Цепь разомкнута, поэтому I = 0 А. На каждом исправном резисторе IR = 0 В.'
  }
  const r = state.models[state.actual].r
  const ohms = list => Math.round(1000 * list.reduce((sum, v) => sum + v, 0))
  const inside = ohms(r.slice(...record.pair))
  return name + ' — единственный вариант. На участке ' + spanName(record.pair) + ' напряжение равно 12 В × ' + inside + ' Ом / ' + ohms(r) +
    ' Ом = ' + volts(record.reading) + '. Другие места замыкания дали бы иное напряжение.'
}

export function decide(state, choice, reason) {
  if (state.done) return { error: 'Задача уже решена.' }
  if (remaining(state) === state.budget) return { error: 'Сначала измерь напряжение.' }
  const possible = fits(state)
  if (!state.proof && possible.length > 1) return { error: 'Подходят несколько моделей. ' +
    (remaining(state) ? 'Сделай ещё одно измерение, чтобы их различить.' : 'Попробуй другой участок. Догадка не доказывает, где неисправность.') }
  const option = reasoning(state).find(row => row[0] === reason)
  if (!option || !choice) return { error: 'Выбери вывод и обоснование.' }
  if (state.proof && choice !== 'no') return { error: 'Проверь вывод для всех трёх неисправностей. Сколько разных показаний можно получить на одном участке?' }
  if (!state.proof && choice !== String(possible[0])) {
    const i = state.models.findIndex((_, id) => String(id) === choice)
    if (i < 0) return { error: 'Выбери модель из списка.' }
    const row = state.records.find(item => !same(item.expected[i], item.reading))
    return { error: state.models[i].name + ' даёт ' + volts(row.expected[i]) + ' на участке ' + spanName(row.pair) +
      '. Прибор показал ' + volts(row.reading) + '. Проверь остальные строки.' }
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
    `<g role="button" tabindex="0" aria-label="Узел ${i}" aria-pressed="false" data-node="${i}" transform="translate(${x(i)} 168)">
       <circle r="30" class="pr-hit"/><circle r="21" class="pr-ring"/>
       <circle r="15" class="pr-port"/><text y="6">${i}</text>
     </g>`).join('')
  const grid = Array.from({ length: 19 }, (_, i) => 'M' + (i * 24) + ' 0v286M0 ' + (i * 24) + 'h432').join('')
  return `<svg viewBox="0 0 432 286" role="group" aria-label="Виртуальный вольтметр. Выбери два узла по номерам и измерь напряжение.">
    <path d="${grid}" class="pr-grid"/>
    <path d="M210 262H30V168H402V262H222M210 246V278M222 253V271" class="pr-wire"/>
    <text x="192" y="255" class="pr-mark">+</text>
    <text x="240" y="255" class="pr-mark">−</text>
    <text x="320" y="254" class="pr-source">${volts(state.supply)} ⎓</text>
    ${resistors}
    <path class="pr-lead pr-plus"/><path class="pr-lead pr-minus"/>
    <g class="pr-meter" role="button" tabindex="0" data-action="measure" aria-label="Измерить напряжение">
      <rect x="88" y="12" width="256" height="91" rx="18" class="pr-outer"/>
      <rect x="94" y="17" width="244" height="79" rx="14" class="pr-shell"/>
      <rect x="108" y="29" width="150" height="52" rx="7" class="pr-screen"/>
      <text x="183" y="66" class="pr-digits">— В</text>
      <circle cx="298" cy="55" r="26" class="pr-dial"/>
      <text x="298" y="61" class="pr-read">Пуск</text>
      <circle cx="127" cy="96" r="11" class="pr-socket pr-plus"/>
      <circle cx="305" cy="96" r="11" class="pr-socket pr-minus"/>
      <text x="127" y="102" class="pr-symbol">+</text>
      <text x="305" y="102" class="pr-symbol">−</text>
    </g>
    ${nodes}
  </svg>`
}

function spanOptions(state) {
  let html = '<option value="">Выбери два узла</option>'
  for (let a = 0; a < state.labels.length; a++) {
    for (let b = a + 1; b <= state.labels.length; b++) {
      html += `<option value="${a}-${b}">${a} — ${b} · ${spanName([a, b])}</option>`
    }
  }
  return html
}

function evidence(state) {
  const headers = state.records.map((row, i) =>
    `<th scope="col">${state.mode === 'load' && !i ? 'Дано ' : ''}${spanName(row.pair)}<strong>${volts(row.reading)}</strong></th>`).join('')
  const survivors = fits(state)
  const rows = state.models.map((item, i) => {
    const live = survivors.includes(i)
    const cells = state.records.map(row => {
      const match = same(row.expected[i], row.reading)
      return `<td class="${match ? 'pr-match' : 'pr-miss'}">${volts(row.expected[i])}
        <span aria-hidden="true">${match ? '✓' : '×'}</span><span class="pr-sr">${match ? 'совпадает' : 'не совпадает'}</span></td>`
    }).join('')
    return `<tr><th scope="row">${item.name}${item.detail ? '<small>' + item.detail + '</small>' : ''}</th>
      ${cells}<td class="${live ? 'pr-possible' : 'pr-out'}">${live ? 'Да' : 'Нет'}</td></tr>`
  }).join('')
  return `<table><caption class="pr-sr">В заголовках столбцов указаны измеренные напряжения на участках. Ниже — прогнозы моделей.</caption>
    <thead><tr><th scope="col">Модель</th>${headers}<th scope="col">Подходит</th></tr></thead>
    <tbody>${rows}</tbody></table>`
}

function verdict(state) {
  const options = state.proof ? '<option value="yes">Да, такая пара есть</option><option value="no">Нет, гарантии нет</option>'
    : state.models.map((item, i) => `<option value="${i}">${item.name}</option>`).join('')
  // The host can mount more than one lab. Each form owns its radio group.
  return `<form class="pr-answer" hidden>
    <label>${state.proof ? 'Можно ли одной парой узлов всегда определить место замыкания?' : 'Какая модель объясняет все показания?'}
      <select class="pr-choice"><option value="">Выбери вывод</option>${options}</select>
    </label>
    <fieldset><legend>Чем это объясняется?</legend>
      ${reasoning(state).map(([key, text]) => `<label class="pr-reason"><input type="radio" name="pr-reason" value="${key}"><span>${text}</span></label>`).join('')}
    </fieldset>
    <button class="primary" type="submit">Проверить обоснование</button>
  </form>`
}

function caseView(state) {
  return `<div class="pr-brief">
    <h3>${state.title}</h3>
    <p>${state.task}</p>
  </div>
  <div class="pr-layout">
    <section class="pr-instrument" aria-label="Цепь">
      <div class="pr-board">
        ${diagram(state)}
        <div class="pr-selection"></div>
      </div>
      <div class="pr-controls">
        <label>Участок<select class="pr-span">${spanOptions(state)}</select></label>
        ${state.mode === 'load' ? `<fieldset class="pr-forecast">
        <legend>Предскажи напряжение на участке</legend>
        <div><label>I · Идеальный (В)<input type="text" inputmode="decimal" autocomplete="off" maxlength="12" class="pr-ideal"></label>
          <label>II · С нагрузкой (В)<input type="text" inputmode="decimal" autocomplete="off" maxlength="12" class="pr-loaded"></label></div>
        <details><summary>Подсказка о делителе</summary>
          <p>Используй V = напряжение источника × R<sub>уч</sub> / (R<sub>уч</sub> + R<sub>ост</sub>). В модели II вместо сопротивления участка возьми общее сопротивление участка и параллельно подключённого прибора. Если два одинаковых резистора соединены параллельно, общее сопротивление вдвое меньше сопротивления каждого.</p>
        </details></fieldset>` : ''}
        <button type="button" class="primary" data-action="measure">Измерить</button>
      </div>
      <div class="pr-warning" role="status" aria-atomic="true"></div>
      <p class="pr-givens">Модель цепи постоянного тока · Источник и провода идеальны. Режим установившийся, показания точные. ${state.conditions}</p>
      <p class="pr-sr">Напряжение источника ${volts(state.supply)}. От плюса к минусу последовательно соединены
        ${state.labels.map((v, i) => letter(i) + ' ' + (v.startsWith('?') ? 'сопротивление неизвестно' : v) + ' между узлами ' + i + ' и ' + (i+1)).join(', ')}.</p>
    </section>
    <section class="pr-log" aria-label="Результаты и вывод">
      <div class="pr-line"><h4>Результаты</h4><span class="pr-budget"></span></div>
      <div class="pr-table"></div>
      <p class="pr-key"></p>
      <div class="pr-message" role="status" aria-atomic="true"></div>
      ${verdict(state)}
      <button type="button" data-action="retry" hidden>Повторить</button>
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
    <div role="group" aria-label="Опыт" class="pr-modes">
      ${['Где обрыв?', 'Влияние прибора', 'Одно КЗ'].map((name, i) =>
        `<button type="button" data-mode="${i}">${name}</button>`).join('')}
    </div>
    <div class="pr-tools"><button type="button" data-action="reset">Сбросить</button>
      <button type="button" data-action="new">Новая задача</button></div>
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
    const digits = recorded ? volts(recorded.reading) : '— В'
    find('.pr-digits').textContent = digits
    find('.pr-meter').setAttribute('aria-label', recorded ? 'Измерено ' + digits + ' на участке ' + spanName(pair) : 'Измерить напряжение')
    find('.pr-selection').textContent = ready
      ? 'Узлы ' + pair[0] + ' и ' + pair[1] + ' · ' + spanName(pair) + (recorded ? ' · ' + digits : ' · Готово')
      : pair.length ? 'Узел ' + pair[0] + ' выбран · Выбери второй узел' : 'Выбери два узла по номерам или открой список «Участок»'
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
    find('.pr-budget').textContent = state.done ? 'Решено' : left + (left === 1 ? ' замер в запасе' : left ? ' замера в запасе' : ' замеров в запасе')
    find('.pr-table').innerHTML = evidence(state)
    find('.pr-key').textContent = state.records.length
      ? 'Сверху указаны результаты измерений, в строках — прогнозы для тех же участков. ✓ Совпадает  × Не совпадает'
      : 'Каждая строка — возможная неисправность. Измерение добавляет столбец прогнозов.'
    each('[data-node], [data-action="measure"]', el => el.setAttribute('aria-disabled', String(locked)))
    find('.pr-span').disabled = locked
    find('.pr-answer').hidden = !canAnswer
    find('[data-action="retry"]').hidden = !locked || canAnswer
  }

  function render() {
    const state = current()
    each('[data-mode]', button => button.setAttribute('aria-pressed', String(Number(button.dataset.mode) === tab)))
    find('[data-action="new"]').textContent = state.extra ? 'Исходная задача' : 'Новая задача'
    find('.pr-body').innerHTML = caseView(state)
    select(state.records.at(-1)?.pair || [])
    refresh()
    notice(state.done ? explanation(state) : state.last || (state.mode === 'load'
      ? 'На B получено ' + volts(state.records[0].reading) + ' в обеих моделях. Какой участок поможет их различить?'
      : state.proof ? 'Одна и та же пара должна подходить для любой неисправности.' : 'Возможных неисправностей — ' + state.models.length + '.'), state.done ? 'success' : '')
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
