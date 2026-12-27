// The answer index and misconception feedback travel with each choice.
function pick(prompt, choices, answer, hint) {
  return { prompt, choices, answer, hint }
}

export const stations = [
  {
    name: 'Тележки', title: 'Что сохраняется при ударе?',
    setup: 'Тележка массой 1 кг едет со скоростью 4 м/с и врезается в стоящую на её пути тележку массой 1 кг. На время удара считай систему из двух тележек замкнутой.',
    scenes: [
      ['Упругие бамперы', 'Тележки разъезжаются. Первая останавливается, вторая уезжает со скоростью 4 м/с.'],
      ['Сцепки', 'Тележки сцепляются и движутся вместе с одной скоростью.']
    ],
    keep: pick('Что остаётся верным в опыте B?', [
      'Суммарный импульс тележек сохраняется.',
      'Вся кинетическая энергия тележек сохраняется.'
    ], 0, 'При ударе сцепки могут деформироваться. Какая величина может перейти во внутреннюю энергию?'),
    drop: pick('От какого допущения нужно отказаться?', [
      'Суммарный импульс внешних сил равен нулю.',
      'После удара модуль относительной скорости тележек такой же, как до него.'
    ], 1, 'Суммарный импульс внешних сил в обоих опытах равен нулю. Как движутся тележки друг относительно друга после сцепления?'),
    quantity: 'Чему равна кинетическая энергия сцепленных тележек?',
    unit: 'Дж', value: 4,
    tool: 'Импульс равен произведению массы на скорость. Кинетическая энергия равна половине произведения массы на квадрат скорости. Учти всю массу, которая движется с найденной скоростью.',
    hint: 'Чтобы найти v, раздели 4 кг·м/с на общую массу. Эту же массу подставь в ½mv².',
    zero: 'Тележки перестают двигаться друг относительно друга. Их центр масс всё ещё движется вдоль пути.',
    result: 'Кинетическая энергия — 4 Дж',
    why: 'Импульс системы остаётся равным 4 кг·м/с, поэтому тележки общей массой 2 кг движутся со скоростью 2 м/с. Кинетическая энергия уменьшается с 8 Дж до 4 Дж. Остальные 4 Дж остаются в замкнутой системе в виде энергии деформации, колебаний и теплового движения. Полная энергия сохраняется.'
  },
  {
    name: 'Свет', title: 'Найдётся ли тёмная точка?',
    setup: 'Помести крошечный чёрный шарик в вакууме посередине между двумя одинаковыми источниками. Учитывай только указанные силы, действующие на шарик, и поглощённый им свет.',
    scenes: [
      ['Два тела равной массы', 'Гравитационные поля направлены в противоположные стороны. Тела притягивают шарик с одинаковой силой.'],
      ['Две одинаковые лампы', 'Точечные лампы непрерывно излучают некогерентный свет. Каждая отталкивает шарик и передаёт ему в этой точке мощность 3 Вт. Шарик поглощает весь падающий свет.']
    ],
    keep: pick('Что остаётся верным в опыте B?', [
      'Между источниками есть точка, где на шарик не попадает свет.',
      'Посередине две силы уравновешивают друг друга.'
    ], 1, 'Каждая лампа освещает все точки между ними. Какое действие лучей имеет противоположные направления?'),
    drop: pick('От какого допущения нужно отказаться?', [
      'Каждая сила направлена к своему источнику.',
      'Оба источника находятся на одинаковом расстоянии от шарика.'
    ], 0, 'При замене источников середина остаётся на месте. Проследи путь каждого луча от лампы к шарику.'),
    quantity: 'Какую мощность поглощает шарик посередине?',
    unit: 'Вт', value: 6,
    tool: 'Один ватт означает один джоуль в секунду. Покажи каждую силу стрелкой, а джоули считай отдельно.',
    hint: 'Сколько джоулей приходит с каждой стороны за секунду? Учти обе лампы.',
    zero: 'Сила может быть направлена влево. При этом энергия, приходящая слева, увеличивает общую полученную энергию.',
    result: 'Поглощается 6 Вт, равнодействующая равна нулю',
    why: 'Каждая лампа передаёт 3 Дж в секунду. Встречные силы уравновешиваются, а шарик получает 3 + 3 = 6 Вт. Даже в стороне от середины обе лампы передают положительную мощность. Тёмной точки между ними нет. Собственное излучение шарика повлияло бы на его нагрев, но не на поступающую мощность.'
  },
  {
    name: 'Часы', title: 'Как изменится ход двух часов?',
    setup: 'Начальный период обеих систем — 1,5 с. Увеличь массу каждого груза вчетверо. Ускорение свободного падения, длину нити и жёсткость пружины оставь прежними. Считай колебания малыми и пренебреги затуханием.',
    scenes: [
      ['Математический маятник', 'Точечный груз колеблется на лёгкой нити. При увеличении массы вчетверо одно колебание по-прежнему занимает 1,5 с.'],
      ['Горизонтальная пружина', 'Брусок прикреплён к невесомой идеальной пружине и скользит по гладкой дорожке.']
    ],
    keep: pick('Что остаётся верным в опыте B?', [
      'При малых смещениях модуль возвращающей силы пропорционален модулю смещения.',
      'При увеличении массы вчетверо период не меняется.'
    ], 0, 'При одном и том же отклонении возвращающая сила больше у более тяжёлого груза маятника. А та же пружина потянет более тяжёлый брусок сильнее?'),
    drop: pick('От какого допущения нужно отказаться?', [
      'При одном и том же смещении возвращающая сила пропорциональна массе.',
      'Система не теряет энергию из-за трения.'
    ], 0, 'Затухания нет в обоих опытах. Сравни возвращающую силу маятника при малых углах mgx/L с силой упругости kx.'),
    quantity: 'Сколько длится одно колебание более тяжёлого груза на пружине?',
    unit: 'с', value: 3,
    tool: 'Для горизонтального пружинного маятника T = 2π√(m/k), где m — масса груза, k — жёсткость пружины.',
    hint: 'Для пружинного маятника T = 2π√(m/k). Умножь исходный период на √4.',
    zero: 'Грузу ненулевой массы на пружине конечной жёсткости нужно время на полное колебание.',
    result: 'Период пружинного маятника — 3 с',
    why: 'У маятника на нити возвращающая сила и инертность пропорциональны массе. Масса сокращается, и получается T = 2π√(L/g). При том же растяжении пружины на брусок действует та же сила kx. Период пропорционален √(m/k), поэтому 1,5 с × √4 = 3 с.'
  },
  {
    name: 'Газ', title: 'Куда уходит теплота?',
    setup: 'В каждом опыте медленно нагревай одно и то же количество идеального газа от 300 К до 450 К. Начальные объём и давление — 2 л и 100 кПа. Сосуд герметичен. Энергия передаётся только за счёт теплообмена и работы поршня.',
    scenes: [
      ['Закреплённый поршень', 'Поршень неподвижен. Конечное давление равно 150 кПа.'],
      ['Свободный поршень', 'Поршень без трения свободно поднимается под постоянной нагрузкой. Давление газа остаётся равным 100 кПа.']
    ],
    keep: pick('Что остаётся верным в опыте B?', [
      'Вся подведённая теплота идёт на увеличение внутренней энергии.',
      'Внутренняя энергия газа растёт.'
    ], 1, 'Газ может передавать энергию поднимаемому грузу. При этом температура газа растёт.'),
    drop: pick('От какого допущения нужно отказаться?', [
      'Количество газа постоянно.',
      'Объём газа постоянен.'
    ], 1, 'Поршень движется без утечек. Какая величина меняется при подъёме поршня?'),
    quantity: 'Какой объём занимает газ при 450 К в опыте B?',
    unit: 'л', value: 3,
    tool: 'Для данного количества идеального газа произведение давления на объём, делённое на абсолютную температуру, постоянно.',
    hint: 'При постоянном давлении для данного количества идеального газа отношение V/T постоянно. Умножь 2 л на отношение температур в кельвинах.',
    zero: 'При положительной абсолютной температуре и конечном давлении объём газа не может быть нулевым.',
    result: 'Под свободным поршнем — 3 л',
    why: 'При постоянном давлении V = 2 л × 450/300 = 3 л. Одинаковый рост температуры даёт одинаковый прирост внутренней энергии. В опыте B газ ещё и совершает работу 100 кПа × 1 л = 100 Дж, поэтому ему нужно на 100 Дж больше теплоты.'
  },
  {
    name: 'Финал', title: 'На мойке',
    setup: 'Две одинаковые струи воды бьют перпендикулярно в неподвижную пластину с противоположных сторон. Вода стекает вбок с пренебрежимо малой скоростью. Поток установившийся, давление и высота на входе и выходе одинаковы. Теплопотерь нет. Пластина не накапливает энергию.',
    scenes: [
      ['Оба крана открыты', 'Один прибор измеряет равнодействующую горизонтальных сил воды на пластину. Второй сравнивает температуры воды на выходе и на входе.'],
      ['Правый кран закрыт', 'Работает только левая струя. Её скорость и расход воды не изменились.']
    ],
    keep: pick('Что покажут приборы при двух открытых кранах?', [
      'Равнодействующая равна нулю, температура воды не меняется.',
      'Равнодействующая равна нулю, вода чуть теплее.',
      'Сила направлена вправо, вода чуть теплее.'
    ], 1, 'Разбери показания по отдельности. Сравни направления двух сил, затем проследи, как замедляется каждая струя.'),
    drop: pick('Как объяснить температуру воды на выходе?', [
      'Пластина неподвижна, поэтому вода сохраняет начальную скорость.',
      'Энергии встречных струй взаимно уничтожаются.',
      'Обе струи замедляются, и их кинетическая энергия идёт на нагрев воды.'
    ], 2, 'На выходе вода движется медленно. Неподвижная пластина не уносит энергию за счёт движения. Куда может перейти энергия двух струй?'),
    change: pick('Что изменится, если закрыть правый кран?', [
      'Сила направлена вправо, на нагрев за секунду идёт вдвое меньше энергии.',
      'Сила направлена влево, на нагрев за секунду идёт вдвое меньше энергии.',
      'Сила направлена вправо, нагрева нет.'
    ], 0, 'Проследи путь оставшейся струи слева. Она по-прежнему замедляется и передаёт за секунду столько же энергии, сколько и раньше.'),
    result: 'Силы уравновешены, а вода нагревается',
    why: 'Струи давят на пластину с равными и противоположно направленными силами. Неподвижная опора не совершает работы. Обе струи замедляются, и вода уносит энергию в виде прироста внутренней энергии. Если закрыть правый кран, останется сила вправо, а за секунду поступит вдвое меньше энергии. Расход воды тоже уменьшится вдвое, поэтому прирост температуры останется прежним.'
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
  if (!item) throw new RangeError('Неизвестный пункт')
  for (const key of ['keep', 'drop', item.change ? 'change' : 'number']) {
    const field = item[key]
    if (key === 'number') {
      const n = readNumber(draft.number)
      if (n === null) return { key, message: 'Введи одно число без единиц измерения. Дробную часть отдели точкой или запятой.' }
      if (n < 0) return { key, message: 'Эта величина не может быть отрицательной. Проверь знак.' }
      if (n !== item.value) return { key, message: n === 0 ? item.zero : item.hint }
    } else {
      const selection = draft[key]
      if (!Number.isInteger(selection) || selection < 0 || selection >= field.choices.length) {
        return { key, message: 'Выбери один ответ на этот вопрос.' }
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
      if (!Number.isInteger(index) || !pages[index]) throw new RangeError('Неизвестный пункт')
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
      <text x="31" y="59" fill="#10243a">1 кг</text>
      <g fill="#10243a" stroke="#deeaf7" stroke-width="3"><circle cx="13" cy="76" r="6"/><circle cx="49" cy="76" r="6"/></g></g>`
  }
  let content
  if (index === 0) {
    content = `<path d="M18 84H282" stroke="#95b0ce" stroke-width="2"/>
      ${cart(b ? 84 : 41, '#72ebd1')}${cart(b ? 154 : 185, '#ffcb79')}
      ${b ? '<path stroke="white" stroke-width="6" d="M146 56h8"/><text x="140" y="26">?</text>' : '<text x="72" y="26">покой</text><text x="216" y="26">4 м/с</text>'}
      ${arrow(b ? 156 : 255, b ? 21 : 54, b ? 52 : 30)}`
  } else if (index === 1) {
    const source = b
      ? '<path fill="#ffcc72" opacity=".22" d="M42 47 150 16V78Z"/><rect x="21" y="34" width="19" height="26" rx="5" fill="#98aec6"/><path d="M33 35 50 24V70L33 59Z" fill="#ffcb79"/><path d="M51 26V68" stroke="white" stroke-width="4"/>'
      : '<circle cx="41" cy="47" r="23" fill="#74e7d5"/><path d="M27 44Q31 33 42 32" stroke="#d4fff5" stroke-width="4" fill="none"/>'
    content = `${source}<g transform="translate(300 0) scale(-1 1)">${source}</g>
      <circle cx="150" cy="47" r="10" stroke="#f4f7ff" stroke-width="2" fill="#030911"/>
      ${b ? arrow(96, 47, 38) + arrow(204, 47, -38) : arrow(134, 47, -38) + arrow(166, 47, 38)}
      <text x="72" y="91">${b ? '3 Вт' : 'масса'}</text><text x="228" y="91">${b ? '3 Вт' : 'масса'}</text>`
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
      ${b ? '<path d="M90 48H210" stroke="white" stroke-dasharray="4 4"/><text x="245" y="36">? л</text>' : '<path d="M77 36v14h9M223 36v14h-9" stroke="#ffcb79" stroke-width="5" fill="none"/><text x="245" y="48">2 л</text>'}
      ${Array.from({length: 12}, (_, n) => `<circle r="3" fill="#74ebd4" cx="${102 + (n%6)*18 + (n%3)*3}" cy="${top + (86-top)*(n<6 ? .3 : .8) + (n%3-1)*3}"/>`).join('')}
      <text x="44" y="77">450 К</text>`
  } else {
    const jet = `<path d="M45 42H126Q141 42 141 17M45 53H126Q141 53 141 84" stroke="#64dafa" stroke-width="7" fill="none"/>
      ${arrow(71, 27, 38)}`
    const pipe = '<rect x="12" y="33" width="38" height="29" rx="4" fill="#9ab9d4"/><path d="M47 34v27" stroke="#cfe4ff" stroke-width="5"/>'
    content = `${jet}${pipe}<g transform="translate(300 0) scale(-1 1)">${b ? '' : jet}${pipe}</g>
      <rect x="145" y="8" width="10" height="84" rx="2" fill="#ffcb79"/>
      ${b ? '<text x="265" y="84">закрыт</text>' : ''}`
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
      ${question(item, page, 'keep', final ? '' : 'Оставить')}
      ${question(item, page, 'drop', final ? '' : 'Убрать')}
    </div>
    ${prediction}
    ${final ? '' : `<details class="cu-tool" ${Number.isInteger(page.keep) && Number.isInteger(page.drop) ? '' : 'hidden'}>
      <summary>Подсказка к расчёту</summary><p>${item.tool}</p>
    </details>`}
    <div class="cu-actions"><button type="submit" class="cu-action">${final ? 'Проверить отчёт' : 'Проверить декларацию'}</button>
      <button type="button" data-retry>Сбросить ответы</button></div>
  </form>`
}

function receipt(item, book) {
  const next = book.next()
  const paired = item.change ? '' : `<dl>
    <div><dt>Оставили</dt><dd>${item.keep.choices[item.keep.answer]}</dd></div>
    <div><dt>Убрали</dt><dd>${item.drop.choices[item.drop.answer]}</dd></div>
  </dl>`
  return `<section class="cu-receipt">
    <strong class="cu-seal">✓ ${next === null ? 'Все отметки собраны' : 'Штамп поставлен'}</strong>
    <h4>${item.result}</h4>
    <p>${item.why}</p>${paired}
    <div class="cu-actions">
    ${next === null ? '<button type="button" class="cu-action" data-again>Новый паспорт</button>' :
      `<button type="button" class="cu-action" data-visit="${next}">Далее · ${stations[next].name} →</button>`}
    <button type="button" data-retry>Ещё раз</button></div>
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
      <nav aria-label="Пункты паспортного контроля">
        <strong>Паспорт <span>${count}/${stations.length}</span></strong>
        <div>${stations.map(({ name }, i) => `
          <button type="button" data-visit="${i}" ${i === current ? 'aria-current="step"' : ''}
            aria-label="${i+1}. ${name}${book.pages[i].stamped ? ', штамп поставлен' : ''}">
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
