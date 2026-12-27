const titles = ['Нагрев воды', 'Туда и обратно', 'Самопроверка']

export function start(caseId) {
  return { caseId, distance: null, pins: [], open: false, solved: false,
    step: -1, usedReplay: false, problem: 0, reasoning: false,
    firstTry: true, results: [] }
}

function numberOf(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return { error: 'Сначала введи число.' }
  if (!/^(?:\d{1,9}(?:[.,]\d{1,8})?|[.,]\d{1,8})$/.test(s))
    return { error: 'Введи положительное число. После запятой или точки допускается до 8 цифр. Не разделяй разряды.' }
  const value = Number(s.replace(',', '.'))
  return value > 0 ? { value } : { error: 'Ноль здесь не подходит. Проверь условие.' }
}

const ok = message => ({ ok: true, message })
const retry = message => ({ ok: false, message })

export function setDistance(s, raw) {
  const { value, error } = numberOf(raw)
  if (error) return retry(error)
  if (!Number.isInteger(value) || value > 999) return retry('Задай расстояние от 1 до 999 км целым числом.')
  if (s.distance === value) return ok('Это расстояние уже задано.')
  const changed = s.distance !== null
  s.distance = value
  s.pins = []
  s.step = -1
  return ok(changed ? 'Маршрут изменён. Прежние записи удалены.' : 'Расстояние задано для обоих участков.')
}

function facts(s) {
  const d = s.distance
  const energy = { kJ: 1, J: 1000 }
  const time = { min: 1, h: 1 / 60 }
  return s.caseId === 0 ? [
    ['Затраченная энергия', 200 * 300 / 1000, energy, 'Умножь мощность на время. Один ватт — это один джоуль в секунду.'],
    ['Теплота, полученная водой', 4200 * 1 * 10 / 1000, energy, 'Перемножь массу воды, её удельную теплоёмкость и изменение температуры. Получишь ответ в джоулях.'],
    ['Потери энергии', (200 * 300 - 4200 * 10) / 1000, energy, 'Вычти из затраченной электроэнергии количество теплоты, полученное водой.'],
    ['Средняя полезная мощность', 4200 * 10 / 300, { W: 1, kW: 0.001 }, 'Раздели количество теплоты, полученное водой, в джоулях на время нагрева в секундах.']
  ] : [
    ['Время в пути туда', d * 5, time, 'Раздели расстояние в одну сторону на 12 км/ч. Получишь время в часах.'],
    ['Время в пути обратно', d * 2.5, time, 'Раздели расстояние в одну сторону на 24 км/ч. Получишь время в часах.'],
    ['Общее время', d * 7.5, time, 'Вырази оба промежутка времени в одних единицах и сложи их. В часе 60 минут.'],
    ['Весь путь', 2 * d, { km: 1, m: 1000 }, 'Учти и обратный путь по той же дороге.']
  ]
}

function rounded(value, digits = 2) {
  return Math.round(value * 10 ** digits) / 10 ** digits
}

const unitName = key => ({ kJ: 'кДж', J: 'Дж', W: 'Вт', kW: 'кВт', h: 'ч', min: 'мин', km: 'км', m: 'м' })[key]
const decimal = n => String(n).replace('.', ',')

function formatPin(value, unit) {
  return (value === rounded(value) ? '' : '≈ ') + decimal(rounded(value)) + ' ' + unitName(unit)
}

export function pin(s, index, unit, raw) {
  if (s.caseId === 1 && !s.distance) return retry('Сначала задай расстояние в одну сторону.')
  const item = facts(s)[index]
  if (!item || !Object.hasOwn(item[2], unit)) return retry('Проверь величину и единицу измерения.')
  const [name, base, units, hint] = item
  const { value, error } = numberOf(raw)
  if (error) return retry(error)
  const target = base * units[unit]
  const matches = n => Math.abs(n - target) < 1e-9 ||
    (unit === 'h' && Array.from({length: 7}, (_, i) => rounded(target, i + 2)).includes(n))
  if (!matches(value)) {
    const other = Object.keys(units).find(u => u !== unit && Math.abs(base * units[u] - value) < 1e-9)
    return retry(other ? 'Это число подходит для единицы «' + unitName(other) + '». Смени единицу или пересчитай значение.' : hint)
  }
  s.pins = s.pins.filter(p => p.index !== index)
  s.pins.unshift({ index, name, result: formatPin(target, unit),
    double: s.caseId === 1 ? formatPin(target * 2, unit) : null })
  return ok('«' + name + '» — верно, результат закреплён.')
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
  if (!s.open) return retry('Сначала открой вопрос.')
  const { value, error } = numberOf(raw)
  if (error) return retry(error)
  if (s.caseId === 0) {
    if (value === 0.7) return retry('Это доля. Вырази её в процентах.')
    if (value === 30) return retry('Это доля потерь. Какая часть энергии пошла на нагрев воды?')
    if (value > 100) return retry('Вода не может получить больше энергии, чем дал нагреватель. Проверь, что на что ты делишь.')
    if (value !== 70) return retry('Вырази обе энергии в одних единицах. Сколько процентов затраченной энергии получила вода?')
  } else {
    if (value === 18) return retry('Среднее арифметическое подходит, если время в пути туда и обратно одинаково. Какой участок занимает больше времени?')
    if (value <= 12 || value >= 24) return retry('Оба участка занимают время, поэтому средняя скорость должна быть между 12 и 24 км/ч.')
    if (value !== 16) return retry('Раздели весь путь на общее время в часах. Округляй только конечный результат.')
  }
  s.solved = true
  return ok(s.caseId === 0 ? 'Верно! Из 60 кДж вода получила 42 кДж, то есть 70 %.' :
    'Верно! На более медленную поездку ушло вдвое больше времени, поэтому средняя скорость равна 16 км/ч.')
}

const problems = [
  {
    name: 'Таяние льда', unit: 'г', target: 21.6,
    text: 'Через нагреватель при напряжении 12 В в течение 5 минут идёт ток 2 А. Вся энергия идёт на плавление льда при 0 °C. Удельная теплота плавления льда равна 334 кДж/кг.',
    ask: 'Сколько граммов льда растает? Округли до десятых.',
    hint: 'Вырази время в секундах, а удельную теплоту плавления в джоулях на килограмм. Полученную массу переведи в граммы.',
    why: 'Почему массу можно найти, разделив электроэнергию на удельную теплоту плавления?',
    options: ['Лёд нагревается на один градус каждую секунду.', 'Вся энергия идёт на изменение агрегатного состояния.', 'Нагреватель отдаёт энергию только в первую минуту.'],
    key: 1, clue: 'Лёд уже при температуре плавления. На что расходуется энергия все пять минут?',
    solution: '12 В × 2 А × 300 с = 7 200 Дж. Вся энергия идёт на плавление. 7 200 Дж ÷ 334 000 Дж/кг ≈ 0,02156 кг, или 21,6 г.'
  },
  {
    name: 'Растяжение проволоки', unit: '×', target: 4,
    text: 'Однородную проволоку равномерно растянули вдвое. Объём и удельное сопротивление ρ не изменились. При длине L и площади поперечного сечения A объём равен LA, а сопротивление R = ρL/A.',
    ask: 'Во сколько раз новое сопротивление больше исходного?',
    hint: 'Произведение длины на площадь сечения не меняется. Учти, как изменятся числитель и знаменатель в формуле сопротивления.',
    why: 'Почему ответ не зависит от исходных размеров?',
    options: ['Площадь сечения постоянна, поэтому важна только длина.', 'Длина и площадь сечения удваиваются, и множители сокращаются.', 'При удвоении длины площадь сечения уменьшается вдвое. В отношении сопротивлений исходные L, A и ρ сокращаются.'],
    key: 2, clue: 'Как должна измениться площадь сечения, чтобы объём остался прежним? Сравни новое сопротивление с исходным.',
    solution: 'При том же объёме и длине 2L площадь сечения равна A/2. Тогда ρ(2L)/(A/2) = 4ρL/A = 4R. Отношение равно 4 при любых положительных L и A.'
  }
]

export function checkChallenge(s, raw) {
  const p = problems[s.problem]
  if (!p || s.results.length > s.problem) return retry('Эта задача уже решена.')
  if (!s.reasoning) {
    const { value, error } = numberOf(raw)
    if (error && !String(raw ?? '').trim()) return retry(error)
    if (value !== p.target) {
      s.firstTry = false
      return retry(error || p.hint)
    }
    s.reasoning = true
    return ok('Число верное. Теперь объясни ответ.')
  }
  if (raw == null || raw === '') return retry('Сначала выбери объяснение.')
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
  const title = trip ? 'По одной дороге без остановок. Туда 12 км/ч, обратно 24 км/ч.' :
    'Нагреватель мощностью 200 Вт работает 300 секунд. Один килограмм воды нагревается на 10 К.'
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
    <g fill="#133750" text-anchor="middle" font-weight="700" font-size="15"><text x="190" y="63">Туда · 12 км/ч</text><text x="190" y="142">Обратно · 24 км/ч</text></g>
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
    <g fill="#173859" font-weight="750" font-size="18"><text x="16" y="52">200 Вт</text><text x="15" y="119">1 кг</text><text x="292" y="59">+10 К</text><text x="290" y="148">300 с</text></g>
    <g stroke="#173859" stroke-width="3"><circle cx="316" cy="107" r="19" fill="#fff"/><path d="M316 94V107L325 112M316 83V88M311 82H321" fill="none"/></g>`}
    </svg>`
}

export function steps(s) {
  if (s.caseId === 0) return [
    ['Сколько энергии затрачено?', '200 Дж/с × 300 с = 60 000 Дж = 60 кДж.'],
    ['Сколько теплоты получила вода?', '1 кг × 4 200 Дж/(кг·К) × 10 К = 42 000 Дж = 42 кДж. Оставшиеся 18 кДж составляют потери.'],
    ['Сравни энергии в одних единицах', 'КПД = полезная энергия ÷ затраченная энергия. Получаем 42 кДж ÷ 60 кДж = 0,70, или 70 %.']
  ]
  const d = s.distance || 24
  return [
    [s.distance ? 'Возьми своё расстояние' : 'Возьми по 24 км в каждую сторону', 'При скорости 12 км/ч на километр уходит 5 мин, при 24 км/ч — 2,5 мин. Сравни поездки в таблице.'],
    ['Раздели путь на время', 2*d + ' км ÷ (' + decimal(7.5*d) + ' мин ÷ 60 мин/ч) = 16 км/ч. Если удвоить и путь, и время, их отношение не изменится.'],
    ['Почему расстояние не влияет на ответ?', 'Пусть d — любое положительное расстояние в одну сторону в километрах. Общее время в часах равно d/12 + d/24 = d/8. Средняя скорость равна 2d ÷ (d/8) = 16 км/ч. Общий множитель d сокращается.']
  ]
}

function comparison(d) {
  return `<table><caption>Две поездки с теми же скоростями</caption>
    <thead><tr><th scope="col">В одну сторону</th><th scope="col">Туда</th><th scope="col">Обратно</th><th scope="col">Всего</th></tr></thead>
    <tbody>${[d, 2*d].map(k => `<tr><th scope="row">${k} км</th><td>${5*k} мин</td><td>${decimal(2.5*k)} мин</td><td>${decimal(7.5*k)} мин</td></tr>`).join('')}</tbody></table>`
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
        ${trip ? `<p>Ты едешь на велосипеде туда и обратно по одной дороге без остановок. На каждом участке скорость постоянна. Выбери расстояние в одну сторону от 1 до 999 целых километров.</p>
          <form class="route">
            <div class="row">${field('В одну сторону', 'км', 'distance')}<button class="primary">Задать расстояние</button></div>
            <small>При смене расстояния закреплённые записи исчезнут.</small>${statusLine}
          </form>` :
          `<p>Нагреватель мощностью 200 Вт за 300 с нагревает 1 кг воды на 10 К. Полезной считается только энергия, полученная водой.</p>
          <p class="constant">Удельная теплоёмкость воды <strong>4200 Дж/(кг·К)</strong></p>`}
      </div>
      <section class="bench">
        <div class="spread"><h3>Расчёты</h3><span class="count"></span></div>
        <p class="intro">Что уже можно вычислить? Закрепи результат, прежде чем открывать вопрос.</p>
        <form class="calc">
          <fieldset>
            <label>Величина<select name="quantity">${facts(s).map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select></label>
            <div class="row">${field('Значение', '', 'amount')}<label>Единица<select name="unit"></select></label><button class="primary">Проверить и закрепить</button></div>
            <small>${trip ? 'Часы можно округлить до сотых.' : 'Введи точное число без разделителей разрядов.'}</small>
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
          <div class="row">${field('Твой ответ', trip ? 'км/ч' : '%', 'answer')}<button class="primary">Проверить ответ</button></div>
          ${statusLine}
        </form>
        <div class="row tools"><button type="button" class="replay">Разбор решения</button><button type="button" class="continue" hidden>Дальше</button></div>
        <div class="walk" hidden>
          <div aria-live="polite" class="explanation"></div>
          <div class="row"><button type="button" class="previous">Назад</button><button type="button" class="next">Следующий шаг</button></div>
        </div>
      </div>
    </section>`

  const calc = find('.calc')
  const { quantity, unit, amount } = calc.elements
  const pinNote = find('.calc .notice')
  const pins = find('.pins')
  function showUnits() {
    unit.innerHTML = Object.keys(facts(s)[quantity.value][2]).map(u => `<option value="${u}">${unitName(u)}</option>`).join('')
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
    find('.count').textContent = 'Проверено · ' + s.pins.length
    find('.calc fieldset').disabled = trip && !s.distance
    pins.innerHTML = s.pins.length ? `
      ${trip ? `<small>В каждой записи сравниваются поездки на ${s.distance} км и ${2*s.distance} км в одну сторону.</small>` : ''}
      <ol>${s.pins.map((p, i) => `<li>
        <div><small>✓ ${p.name}</small><strong>${p.result}</strong>${trip ? `<span class="double">Вдвое дальше · ${p.double}</span>` : ''}</div>
        <div class="actions">
          ${i ? `<button type="button" data-top="${i}" aria-label="Поднять «${p.name}» на первое место" title="Поднять на первое место">↑</button>` : ''}
          <button type="button" data-remove="${i}" aria-label="Удалить «${p.name}»" title="Удалить запись">×</button>
        </div>
      </li>`).join('')}</ol>` :
      `<div class="empty">${trip && !s.distance ? 'Чтобы закрепить результат, задай расстояние.' : 'Здесь появятся проверенные результаты.'}</div>`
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
    notice(pinNote, ok('«' + name + (remove ? '» — запись удалена.' : '» — теперь на первом месте.')))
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
  next.textContent = trip ? 'Самопроверка →' : 'Туда и обратно →'
  next.addEventListener('click', () => update(s.caseId + 1, true))
  function showSteps() {
    const visible = s.step >= 0
    find('.walk').hidden = !visible
    replay.textContent = visible ? 'Закрыть разбор' : 'Разбор решения'
    replay.setAttribute('aria-expanded', String(visible))
    if (!visible) return
    const list = steps(s)
    const [heading, text] = list[s.step]
    find('.explanation').innerHTML = `<small>Шаг ${s.step + 1} из ${list.length}</small><h4>${heading}</h4><p>${text}</p>${trip ? comparison(s.distance || 24) : ''}`
    find('.previous').disabled = s.step === 0
    find('.next').textContent = s.step === list.length - 1 ? 'К вопросу' : 'Следующий шаг'
  }
  function showGoal() {
    find('.inside').hidden = !s.open
    find('.goal').classList.toggle('covered', !s.open)
    reveal.setAttribute('aria-expanded', String(s.open))
    reveal.textContent = s.open ? 'Скрыть вопрос' : 'Открыть вопрос'
    prompt.textContent = !s.open ? 'Вопрос скрыт' : trip ?
      'Какова средняя скорость за всю поездку туда и обратно?' : 'Сколько процентов затраченной электроэнергии пошло на нагрев воды?'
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
    <small>Самопроверка · ${s.problem + 1} из 2</small>
    <h3 tabindex="-1">${p.name}</h3>
    <p>${p.text}</p>
    <form>
      <p><strong>${p.ask}</strong></p>
      <div class="row">${field('Твой ответ', p.unit, 'answer')}<button class="primary">Проверить число</button></div>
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
        </fieldset><button class="primary">Проверить объяснение</button>`
      find('.reason input').focus()
      return
    }
    find('fieldset').disabled = true
    find('.reason button').hidden = true
    const outcome = find('.outcome')
    outcome.innerHTML = `<h4 tabindex="-1">${s.problem ? 'Обе задачи решены' : 'Задача про лёд решена'}</h4>
      ${s.results.map((first, i) => `<p>${problems[i].name} · ${first ? 'Число и объяснение верны с первой попытки' : 'Верно после повторной попытки'}</p>`).join('')}
      ${s.problem ? '' : '<button type="button" class="primary">Следующая задача →</button>'}`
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
    <div class="switches" role="group" aria-label="Выбери задание">
      ${titles.map(() => '<button type="button"></button>').join('')}
    </div>
    ${titles.map(() => '<div class="panel" hidden></div>').join('')}
    <div class="foot spread"><small></small><button type="button">Начать заново</button></div>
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
      'Решено задач · ' + s.results.length + ' из 2' : s.solved ?
        (s.usedReplay ? 'Решено с разбором' : 'Решено') : 'Вопрос можно открыть в любой момент.'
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
