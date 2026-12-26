// Self-checks only. No assignment keys or attempt history.
const routes = ['Эксперимент', 'По шагам']
const steps = [
  ['Прогноз', 'Наблюдение', 'Объяснение', 'Лыжник'],
  ['Падение', 'Подъём', 'Трение', 'Торможение']
]
const points = ['А', 'Б', 'В']
const predictions = ['Уменьшится', 'Не изменится', 'Увеличится']
const gravity = 10
const length = 1.6
const mass = 1
const initialHeight = 0.8
const total = mass * gravity * initialHeight
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

// At release the angle is −60°. Parameterize sin(angle/2) = −k cos(u).
// Integrate dt/du to slow down at both ends without small-angle assumptions.
const k = Math.sqrt(initialHeight / (2 * length))
const ticks = 240
const time = [0]
for (let i = 1; i <= ticks; i++) {
  const u = Math.PI * (i - 0.5) / ticks
  time.push(time[i - 1] + Math.PI / ticks * Math.sqrt(length / gravity / (1 - (k * Math.cos(u)) ** 2)))
}

export function sample(position) {
  const t = time[ticks] * Math.max(0, Math.min(2, position)) / 2
  let i = 1
  while (time[i] < t && i < ticks) i++
  const u = Math.PI * (i - 1 + (t - time[i - 1]) / (time[i] - time[i - 1])) / ticks
  const angle = -2 * Math.asin(k * Math.cos(u))
  const height = t === 0 || t === time[ticks] ? initialHeight : length * (1 - Math.cos(angle))
  const potential = mass * gravity * height
  const kinetic = Math.max(0, total - potential)
  const speed = Math.sqrt(2 * kinetic / mass)
  return { angle, height, speed, potential, kinetic }
}

const cases = [
  {
    title: 'Какова скорость на выкате?',
    text: 'Лыжник въезжает на спуск со скоростью 3 м/с. Перепад высот — 0,8 м. Трением и сопротивлением воздуха пренебрегаем. Примите g = 10 м/с².',
    ask: 'Найдите скорость внизу.',
    value: 5, unit: 'м/с',
    hint: 'Лыжник уже двигался. Прибавьте начальную кинетическую энергию к запасу потенциальной, затем сократите массу.',
    formula: 'v² = v₀² + 2gΔh = (9 + 16) м²/с²',
    why: 'Складываем энергии. Корень из 25 даёт 5 м/с. Ответ 4 м/с получился бы при старте из покоя.'
  },
  {
    title: 'Сколько энергии ушло на нагрев?',
    text: 'Сани с грузом общей массой 4 кг скользят вверх по шероховатому склону. Начальная скорость — 5 м/с. Поднявшись на 0,8 м по вертикали, сани останавливаются. Примите g = 10 м/с². Вся потеря механической энергии связана с трением полозьев о склон.',
    ask: 'На сколько увеличилась внутренняя энергия полозьев и склона?',
    value: 18, unit: 'Дж',
    hint: 'Сначала найдите энергию движения у подножия. Вычтите из неё прирост потенциальной энергии.',
    formula: 'ΔU = mv₀²/2 − mgΔh = 50 Дж − 32 Дж',
    why: 'В верхней точке скорость равна нулю. Из начальных 50 Дж на подъём ушло 32 Дж, на нагрев — 18 Дж.'
  }
]

const tasks = [
  [
    null,
    {
      ask: 'Сравните показания. Где кинетическая энергия максимальна?',
      options: ['В точке А', 'В точке Б', 'В точке В'], correct: 1,
      hint: 'Сравните показания кинетической энергии во всех трёх точках. Посмотрите на скорость в момент разворота.',
      why: 'В точке Б скорость равна 4 м/с, а кинетическая энергия — 8 Дж. В точках А и В груз на мгновение замирает.'
    },
    {
      title: 'Почему сумма равна 8 Дж?',
      text: 'При спуске потенциальная энергия системы «груз и Земля» переходит в кинетическую. При подъёме происходит обратное. Натяжение нити перпендикулярно движению и работы не совершает.',
      formula: 'E = mgh + mv²/2 = 8 Дж',
      detail: 'Внизу h = 0, поэтому mgh₀ = mv²/2. Массу можно сократить. Если есть трение, часть механической энергии переходит во внутреннюю.',
      ask: 'Отпустим груз массой 2 кг с той же высоты. Какой станет скорость внизу?',
      options: ['2 м/с', '4 м/с', '8 м/с'], correct: 1,
      hint: 'При удвоении массы обе части равенства удваиваются. Что остаётся после сокращения массы?',
      why: 'v = √(2gh₀) = 4 м/с. Механическая энергия удвоилась до 16 Дж, а скорость осталась прежней.'
    }
  ],
  [
    {
      title: 'Падение с платформы',
      text: 'Мешок массой 2 кг отпускают с высоты 5 м. Найдём скорость перед ударом. Сопротивлением воздуха пренебрегаем. Примем g = 10 м/с².',
      formula: 'E = mgh = 2 кг × 10 м/с² × 5 м = 100 Дж',
      detail: 'Нулевой уровень выберем на земле. В начале мешок покоится. В конце высота почти нулевая, значит, все 100 Дж стали кинетической энергией.',
      ask: 'Как выразить скорость из mv²/2 = E?',
      options: ['v = √(E/m)', 'v = √(2E/m)', 'v = 2E/m'], correct: 1,
      hint: 'Умножьте обе части на 2, разделите на массу. Пока найден только квадрат скорости.',
      why: 'v² = 2 × 100 Дж / 2 кг = 100 м²/с². Извлекаем корень и получаем 10 м/с. Расчёт верен до контакта с землёй.'
    },
    {
      title: 'Бросок вверх',
      text: 'Мяч массой 0,5 кг бросили вертикально вверх со скоростью 6 м/с. На сколько он поднимется над точкой броска? Воздух не учитываем, g = 10 м/с².',
      formula: 'E = mv₀²/2 = 0,5 кг × (6 м/с)² / 2 = 9 Дж',
      detail: 'Нулевой уровень — точка броска. На вершине скорость на мгновение равна нулю. Все 9 Дж теперь приходятся на потенциальную энергию.',
      ask: 'Найдите высоту из mgh = 9 Дж.',
      options: ['0,9 м', '3,6 м', '1,8 м'], correct: 2,
      hint: 'На каждый метр подъёма нужно mg × 1 м = 5 Дж.',
      why: 'h = E/(mg) = 9 Дж / 5 Н = 1,8 м. Это высота над рукой, даже если бросок сделан с балкона.'
    },
    {
      title: 'Спуск с трением',
      text: 'Санки массой 2 кг без толчка съезжают с горки высотой 3 м. На нагрев полозьев и снега ушло 24 Дж. Других потерь нет. Примите g = 10 м/с².',
      formula: 'E₀ = mgh = 2 кг × 10 м/с² × 3 м = 60 Дж',
      detail: 'Нулевой уровень — подножие. Учтём энергию движения санок и прирост внутренней энергии при трении.',
      ask: 'Какова кинетическая энергия у подножия?',
      options: ['36 Дж', '60 Дж', '84 Дж'], correct: 0,
      hint: 'Вместе движение и нагрев должны дать начальные 60 Дж.',
      why: '60 Дж − 24 Дж = 36 Дж. Механическая энергия уменьшилась. Полная энергия системы «санки, снег и Земля» сохранилась.'
    }
  ]
]

export function assess(route, input) {
  const raw = String(input).trim()
  if (!/^\d{1,8}([.,]\d{1,6})?$/.test(raw)) return 'invalid'
  return Number(raw.replace(',', '.')) === cases[route].value ? 'correct' : 'wrong'
}

function integer(n, max, fallback = 0) {
  return Number.isInteger(n) && n >= 0 && n <= max ? n : fallback
}

export function restore(data) {
  const prediction = integer(data?.prediction, 2, null)
  const point = prediction === null ? 0 : integer(data?.point, 2)
  const paths = routes.map((_, route) => {
    const saved = data?.paths?.[route]
    const limit = route ? 4 : prediction === null ? 0 : point < 2 ? 1 : 4
    const done = route ? integer(saved?.done, 4)
      : Math.max(prediction === null ? 0 : 1, Math.min(limit, integer(saved?.done, 4)))
    const last = Math.min(3, done)
    return { done, page: integer(saved?.page, last, last), mark: integer(saved?.mark, last, null) }
  })
  return { route: integer(data?.route, 1), prediction, point, cursor: integer(data?.cursor, point, point), paths, still: data?.still === true }
}

// Coalesce fast changes. A failed write blocks all subsequent saves until explicit recovery.
export function writer(save, report) {
  let pending, busy = false, blocked = false
  async function send(state) {
    if (blocked) return
    pending = structuredClone(state)
    if (busy) return
    busy = true
    report('saving')
    try {
      while (pending) {
        const snapshot = pending
        pending = null
        await save(snapshot)
      }
      report('saved')
    } catch (error) {
      pending = null
      blocked = true
      report(error?.status === 409 ? 'conflict' : 'error')
    } finally {
      busy = false
    }
  }
  return send
}

function el(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

function svg(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  if (text) node.textContent = text
  return node
}

function diagram() {
  const figure = el('figure', 'ls-board')
  const drawing = svg('svg', { viewBox: '0 0 360 224', role: 'img' })
  const xy = angle => [180 + 158 * Math.sin(angle), 24 + 158 * Math.cos(angle)]
  const [x, y] = xy(sample(0).angle)
  drawing.append(
    svg('path', { d: 'M150 14H210M180 14V182', class: 'ls-guide' }),
    svg('path', { d: 'M12 182H348', class: 'ls-guide' }),
    svg('path', { d: `M${x} ${y} A158 158 0 0 0 ${360 - x} ${y}`, class: 'ls-arc' }),
    svg('text', { x: 16, y: 205 }, '0 м')
  )
  for (const [index, label] of points.entries()) {
    const [cx, cy] = xy(sample(index).angle)
    drawing.append(svg('circle', { cx, cy, r: 5, class: 'ls-marker' }),
      svg('text', { x: cx, y: cy + (index === 1 ? 34 : -24), 'text-anchor': 'middle' }, label))
  }
  const link = svg('line', { x1: 180, y1: 24, class: 'ls-string' })
  const bob = svg('circle', { r: 14, class: 'ls-bob' })
  drawing.append(link, svg('circle', { cx: 180, cy: 24, r: 5, class: 'ls-pin' }), bob)
  const caption = el('figcaption')
  const readout = el('strong')
  const bars = ['Потенциальная', 'Кинетическая', 'Механическая'].map((name, i) => {
    const row = el('div', 'ls-reading')
    const value = el('b')
    const meter = el('span', 'ls-track')
    const fill = el('span', 'ls-fill ls-color-' + i)
    meter.setAttribute('aria-hidden', 'true')
    meter.append(fill)
    row.append(el('span', '', name), meter, value)
    return { row, value, fill }
  })
  caption.append(readout, ...bars.map(b => b.row))
  figure.append(drawing, caption)
  function show(position) {
    const { angle, height, speed, potential, kinetic } = sample(position)
    const [cx, cy] = xy(angle)
    link.setAttribute('x2', cx)
    link.setAttribute('y2', cy)
    bob.setAttribute('cx', cx)
    bob.setAttribute('cy', cy)
    const location = Number.isInteger(position) ? 'Точка ' + points[position] : 'В пути'
    readout.textContent = `${location} · ${decimal.format(height)} м · ${decimal.format(speed)} м/с`
    drawing.setAttribute('aria-label', 'Маятник. А слева, Б внизу, В справа. ' + readout.textContent)
    ;[potential, kinetic, total].forEach((amount, i) => {
      bars[i].value.textContent = decimal.format(amount) + ' Дж'
      bars[i].fill.style.width = 100 * amount / total + '%'
    })
  }
  return { figure, show }
}


function button(text, action, cls = '') {
  const node = el('button', cls, text)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

function group(label, cls = 'ls-row') {
  const node = el('div', cls)
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', label)
  return node
}

export async function mount(root, ctx) {
  const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const status = el('div', 'ls-status')
  const content = el('div')
  status.setAttribute('role', 'status')
  const warning = el('div', 'ls-warning')
  warning.setAttribute('role', 'alert')
  root.replaceChildren(warning, content, status)
  let state, save, frame, closed = false
  const stop = () => {
    if (frame != null) cancelAnimationFrame(frame)
    frame = null
  }
  function cleanup() {
    if (closed) return
    closed = true
    stop()
    motion?.removeEventListener('change', motionChanged)
    ctx.signal.removeEventListener('abort', cleanup)
    root.replaceChildren()
  }
  function report(kind) {
    if (closed) return
    if (kind === 'saving' || kind === 'saved') {
      status.textContent = kind === 'saving' ? 'Сохраняем…' : 'Прогресс сохранён'
      return
    }
    status.textContent = ''
    const message = {
      conflict: 'В другом окне появился новый прогресс. Изменения здесь не сохранены.',
      error: 'Не удалось сохранить прогресс. Новые изменения останутся только в этом окне.',
      load: 'Не удалось загрузить прогресс.'
    }[kind]
    const retry = button(state ? 'Загрузить сохранённое' : 'Повторить загрузку', () => load(true))
    warning.replaceChildren(el('p', '', message + (state ? ' Загрузка заменит несохранённые изменения.' : '')), retry)
  }
  async function load(focus) {
    stop()
    content.inert = true
    warning.replaceChildren()
    status.textContent = 'Загружаем урок…'
    try {
      const data = await ctx.load()
      if (closed) return
      state = restore(data)
      save = writer(snapshot => ctx.save(snapshot), report)
    } catch {
      report('load')
      return
    } finally {
      content.inert = false
    }
    status.textContent = ''
    render(focus)
  }
  function motionChanged() {
    if (state && state.route === 0 && state.paths[0].page === 1) render(true)
  }
  function commit() {
    save(state)
    render(true)
  }
  function go(page) {
    const path = state.paths[state.route]
    if (page < 0 || page > Math.min(3, path.done)) return
    path.page = page
    commit()
  }

  function render(focus = false) {
    stop()
    const { route, paths } = state
    const path = paths[route]
    const { page, done } = path
    const tabs = group('Выберите урок', 'ls-tabs')
    routes.forEach((name, i) => {
      const tab = button(name, () => {
        if (i === route) return
        state.route = i
        commit()
      })
      tab.setAttribute('aria-pressed', String(i === route))
      tab.append(el('span', '', paths[i].done === 4 ? 'Пройдено' : paths[i].done + ' из 4'))
      tabs.append(tab)
    })
    const nav = group('Шаги урока', 'ls-steps')
    steps[route].forEach((name, i) => {
      const step = button('', () => go(i))
      step.append(el('span', '', i < done ? '✓' : String(i + 1)), el('span', '', name))
      step.disabled = i > done
      if (i === page) step.setAttribute('aria-current', 'step')
      if (i < done) step.setAttribute('aria-label', name + ', пройдено')
      nav.append(step)
    })
    const bookmarks = el('div', 'ls-row')
    const mark = button('', () => {
      path.mark = path.mark === page ? null : page
      save(state)
      updateMark()
    }, 'ls-link')
    function updateMark() {
      mark.textContent = path.mark === page ? 'Убрать закладку' : path.mark === null ? 'Поставить закладку' : 'Перенести закладку сюда'
      bookmarks.replaceChildren(mark)
      if (path.mark !== null && path.mark !== page) {
        bookmarks.append(button('К закладке · ' + steps[route][path.mark], () => go(path.mark), 'ls-link'))
      }
    }
    updateMark()
    const task = page === 3 ? cases[route] : tasks[route][page]
    const title = el('h2', '', task?.title ?? (page === 0 ? 'Что изменится при спуске?' : 'Маятник в трёх точках'))
    title.tabIndex = -1
    const panel = el('section', 'ls-panel')
    const body = el('div', 'ls-copy')
    panel.append(body)
    content.replaceChildren(tabs, nav, title, panel, bookmarks)
    if (route === 0 && page < 2) {
      panel.classList.add('ls-split')
      const board = diagram()
      panel.prepend(board.figure)
      board.show(page === 0 ? 0 : state.cursor)
      if (page === 0) predict(body)
      else observe(body, board, task)
    } else {
      body.append(el('p', '', task.text))
      if (page !== 3) {
        body.append(el('p', 'ls-formula', task.formula), el('p', '', task.detail))
      } else {
        body.prepend(el('p', 'ls-caption', 'Самостоятельная задача'))
      }
      question(body, task)
    }
    if (focus) title.focus()
  }

  function predict(body) {
    body.append(el('p', '', 'Груз массой 1 кг отпускают в точке А без толчка. Нить длиной 1,6 м невесома и не растягивается. Трения нет. В точке Б высота равна нулю. Примите g = 10 м/с².'),
      el('h3', '', 'Как изменится сумма потенциальной и кинетической энергий от А до Б?'))
    if (state.prediction !== null) {
      body.append(el('p', '', 'Ваш прогноз — «' + predictions[state.prediction] + '».'),
        button('К наблюдению', () => go(1), 'primary'))
      return
    }
    body.append(el('p', 'ls-caption', 'Выберите прогноз. Проверим его в опыте.'))
    const choices = group('Ваш прогноз')
    predictions.forEach((label, i) => choices.append(button(label, () => {
      state.prediction = i
      state.paths[0].done = 1
      go(1)
    })))
    body.append(choices)
  }

  function observe(body, board, task) {
    const { cursor, point } = state
    const reduced = motion?.matches === true
    const label = el('label', 'ls-motion')
    const box = el('input')
    box.type = 'checkbox'
    box.disabled = reduced
    box.checked = state.still || reduced
    box.addEventListener('change', () => {
      state.still = box.checked
      save(state)
      if (frame != null) {
        stop()
        board.show(cursor)
      }
      refreshControls()
    })
    label.append(box, el('span', '', reduced ? 'Без анимации · настройка устройства' : 'Без анимации'))
    const controls = group('Перемещение маятника')
    const reading = el('p', 'ls-caption')
    reading.tabIndex = -1
    function move(to) {
      if (frame != null || to === cursor) return
      const finish = () => {
        frame = null
        state.cursor = to
        state.point = Math.max(point, to)
        save(state)
        render()
        content.querySelector('.ls-stop').focus()
      }
      if (box.checked || typeof requestAnimationFrame !== 'function') return finish()
      let start
      function tick(now) {
        if (closed) return
        start ??= now
        const portion = (now - start) / (time[ticks] * 500 * Math.abs(to - cursor))
        if (portion >= 1) return finish()
        board.show(cursor + (to - cursor) * portion)
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
      refreshControls()
    }
    const buttons = points.map((name, i) => {
      const control = button('К точке ' + name, () => move(i), i > point ? 'primary' : '')
      control.disabled = i === cursor || i > point + 1
      controls.append(control)
      return control
    })
    function refreshControls() {
      for (const item of buttons) item.setAttribute('aria-disabled', String(item.disabled || frame != null))
    }
    const at = sample(cursor)
    reading.classList.add('ls-stop')
    reading.textContent = 'Точка ' + points[cursor] + ' · ' + decimal.format(at.height) + ' м · ' + decimal.format(at.speed) + ' м/с. Потенциальная энергия ' + decimal.format(at.potential) +
      ' Дж, кинетическая ' + decimal.format(at.kinetic) + ' Дж. Сумма 8 Дж.'
    body.append(el('p', '', 'Ваш прогноз — «' + predictions[state.prediction] + '».'),
      el('p', '', point === 0 ? 'Переместите груз в нижнюю точку Б. Сравните три показания.' :
        point === 1 ? 'Теперь перейдите в точку В. Что произошло со скоростью?' : 'Вернитесь к любой точке, чтобы сверить показания.'),
      label, reading, controls)
    if (point === 2) question(body, task)
  }


  function question(body, task) {
    const route = state.route
    const path = state.paths[route]
    const page = path.page
    const prompt = el('h3', '', task.ask)
    const response = el('div', 'ls-response')
    const feedback = el('p', 'ls-feedback')
    feedback.setAttribute('role', 'status')
    const hint = el('details')
    hint.append(el('summary', '', 'Подсказка'), el('p', '', task.hint))
    body.append(prompt, response)
    function solved() {
      const result = el('div', 'ls-result')
      result.tabIndex = -1
      const answer = task.options ? task.options[task.correct] : decimal.format(task.value) + ' ' + task.unit
      result.append(el('strong', '', 'Верно · ' + answer))
      if (!route && page === 1) {
        result.append(el('p', '', (state.prediction === 1 ? 'Прогноз подтвердился.' : 'Опыт не подтвердил прогноз.') +
          ' В точках А и Б сумма одинакова — 8 Дж.'))
      }
      if (page === 3) result.append(el('p', 'ls-equation', task.formula))
      result.append(el('p', '', task.why))
      const next = el('div', 'ls-row')
      if (page < 3) next.append(button('Далее · ' + steps[route][page + 1], () => go(page + 1), 'primary'))
      else {
        result.append(el('strong', '', state.paths.every(p => p.done === 4) ? 'Оба урока пройдены' : 'Урок пройден'))
        next.append(button('Вернуться к началу', () => go(0)), button('Другой урок · ' + routes[1 - route], () => {
          state.route = 1 - route
          commit()
        }, 'primary'))
      }
      response.replaceChildren(result, next)

    }
    function check(value) {
      if (value !== 'correct') {
        feedback.textContent = value === 'invalid' ? 'Введите число без единиц измерения. Дробную часть отделите запятой или точкой.' :
          'Пока неверно. Попробуйте ещё раз или откройте подсказку.'
        return
      }
      path.done = page + 1
      save(state)
      render()
      content.querySelector('.ls-result').focus()
    }
    if (path.done > page) return solved()
    if (task.options) {
      const options = group(task.ask)
      task.options.forEach((option, i) => options.append(button(option, () => check(i === task.correct ? 'correct' : 'wrong'))))
      response.append(options)
    } else {
      const form = el('form', 'ls-row')
      const input = el('input')
      input.inputMode = 'decimal'
      input.autocomplete = 'off'
      input.maxLength = 16
      input.setAttribute('aria-label', task.ask + ' Ответ в ' + task.unit)
      const submit = el('button', 'primary', 'Проверить')
      submit.type = 'submit'
      form.append(input, el('strong', '', task.unit), submit)
      form.addEventListener('submit', event => {
        event.preventDefault()
        const outcome = assess(route, input.value)
        if (outcome !== 'correct') {
          input.setAttribute('aria-invalid', 'true')
          input.focus()
          input.select()
        }
        check(outcome)
      })
      response.append(form)
    }
    response.append(feedback, hint)
  }

  if (ctx.signal.aborted) {
    cleanup()
    return cleanup
  }
  ctx.signal.addEventListener('abort', cleanup, { once: true })
  motion?.addEventListener('change', motionChanged)
  await load(false)
  return cleanup
}
