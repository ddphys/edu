import { axes, buildRange, fmt, letters, parseNumber, units } from './motion.mjs'
import { el, plot, table } from './plot.mjs'

export function button(text, action, signal, style = '') {
  const node = el('button', style, text)
  node.type = 'button'
  node.addEventListener('click', action, { signal })
  return node
}

export function select(label, options, value) {
  const node = el('select')
  node.setAttribute('aria-label', label)
  for (const [id, name] of options) {
    const option = el('option', '', name)
    option.value = String(id)
    node.append(option)
  }
  node.value = String(value)
  return node
}

export function choices(task, answer) {
  const group = el('fieldset', 'g-choices')
  group.append(el('legend', 'g-sr', 'Выберите один график'))
  const levels = task.options.flatMap(o => o.points.map(p => p[1]))
  const inputs = task.options.map(({ points }, i) => {
    const card = el('div', 'g-option')
    const label = el('label', 'g-choice')
    const heading = el('span', 'g-option-title')
    const radio = el('input')
    radio.type = 'radio'
    radio.name = 'graph'
    radio.checked = answer?.choice === i
    radio.disabled = Boolean(answer)
    const name = `График ${letters[i]}`
    heading.append(radio, name)
    if (answer && (i === task.correct || radio.checked)) {
      const correct = i === task.correct
      card.classList.add(correct ? 'g-right' : 'g-wrong')
      heading.append(el('span', 'g-tag', correct ? 'Верно' : 'Ваш выбор'))
    }
    label.append(heading, plot(task.axis, points, { levels }).chart)
    card.append(label, table(task.axis, points, name))
    group.append(card)
    return radio
  })
  return {
    node: group, first: inputs[0],
    read() {
      const choice = inputs.findIndex(input => input.checked)
      return choice < 0 ? { error: 'Выберите один из трёх графиков.', target: inputs[0] } : { choice }
    }
  }
}

export function buildGraph(task, answer, signal) {
  const node = el('div', 'g-split')
  const preview = el('div', 'g-panel')
  const controls = el('div', 'g-editor')
  const start = task.points[0][1]
  controls.append(el('h3', '', answer ? 'Ваши точки' : 'Задайте координаты'),
    el('p', 'g-sub', `При t = 0 с задано x = ${fmt(start)} м. Точки соединяются отрезками.`))
  const options = []
  for (let n = buildRange[0]; n <= buildRange[1]; n++) options.push([n, fmt(n)])
  const inputs = task.points.slice(1).map(([time], i) => {
    const label = el('label', 'g-vertex', `t = ${time} с`)
    const field = select(`Координата в метрах при t = ${time} с`, options, answer?.vertices[i] ?? start)
    field.addEventListener('change', redraw, { signal })
    field.disabled = Boolean(answer)
    label.append(field, 'м')
    controls.append(label)
    return field
  })
  function redraw() {
    const points = answer ? task.points : [task.points[0],
      ...inputs.map((field, i) => [task.points[i+1][0], Number(field.value)])]
    const title = answer ? 'Верный график' : 'Ваш график'
    preview.replaceChildren(el('strong', 'g-caption', title),
      plot(task.axis, points, { build: true }).chart, table(task.axis, points, title))
  }
  redraw()
  node.append(preview, controls)
  return { node, first: inputs[0], read: () => ({ vertices: inputs.map(field => Number(field.value)) }) }
}

export function quantity(task, answer, signal) {
  const node = el('div', 'g-split')
  const panel = el('div', 'g-panel')
  const { chart, move } = plot(task.axis, task.points, { probe: !answer, solution: answer && task.quantity })
  panel.append(chart)
  const axis = axes[task.axis]
  if (move) {
    const scrubber = el('label', 'g-probe')
    const value = el('span')
    const slider = el('input')
    slider.type = 'range'
    slider.min = '0'
    slider.max = String(task.points.at(-1)[0])
    slider.step = '0.5'
    slider.value = '0'
    slider.setAttribute('aria-label', 'Время в секундах. Перемещайте точку по графику')
    function update() {
      value.textContent = move(Number(slider.value))
      slider.setAttribute('aria-valuetext', value.textContent)
    }
    update()
    slider.addEventListener('input', update, { signal })
    scrubber.append(el('span', '', 'Точка на графике'), value, slider)
    panel.append(scrubber)
  }
  panel.append(table(task.axis, task.points, axis.name))

  const controls = el('div', 'g-editor')
  const sign = button('±', () => {
    const raw = number.value.trim()
    number.value = /^[-−]/.test(raw) ? raw.slice(1) : '-' + raw.replace(/^\+/, '')
    number.focus()
  }, signal, 'g-sign-button')
  sign.setAttribute('aria-label', 'Изменить знак числа')
  const number = el('input')
  number.type = 'text'
  number.inputMode = 'decimal'
  number.autocomplete = 'off'
  number.maxLength = 16
  number.setAttribute('aria-label', 'Числовой ответ')
  number.placeholder = 'Число'
  number.value = answer?.number ?? ''
  const unit = select('Единица измерения', [['', 'Ед. изм.'], ...units.map(name => [name, name])], answer?.unit ?? '')
  sign.disabled = number.disabled = unit.disabled = Boolean(answer)
  const row = el('div', 'g-entry')
  row.append(sign, number, unit)
  controls.append(el('h3', '', 'Ваш ответ'), row,
    el('p', 'g-sub', 'Введите число и выберите единицу измерения. Для отрицательного числа поставьте минус.'))
  node.append(panel, controls)
  return {
    node, first: number,
    read() {
      if (parseNumber(number.value) === null) return { error: 'Введите число, например −1,5.', target: number }
      if (!unit.value) return { error: 'Выберите единицу измерения.', target: unit }
      return { number: number.value.trim(), unit: unit.value }
    }
  }
}

export function resultBox(task, mode, result) {
  const node = el('section', `g-feedback ${result.correct ? 'g-right' : 'g-wrong'}`)
  node.tabIndex = -1
  const story = mode === 'story'
  const q = task.quantity
  let title = result.correct ? 'Верно' : 'Разберём ответ'
  let note
  if (story && task.build) {
    if (!result.correct) {
      const [time, x] = task.points[result.first]
      note = `Первое расхождение при t = ${time} с. Здесь x = ${fmt(x)} м. Сверьтесь с верным графиком.`
    }
  } else if (story) {
    title += ` · График ${letters[task.correct]}`
    note = task.options[result.picked].error
  } else {
    title += ` · ${fmt(q.value)} ${q.unit}`
    if (result.numberOK && !result.unitOK) note = 'Число верное. Проверьте единицу измерения.'
    if (!result.numberOK && !result.unitOK) note = 'Проверьте и число, и единицу измерения.'
  }
  node.setAttribute('aria-label', title)
  node.append(el('h3', '', title))
  if (note) node.append(el('p', 'g-tip', note))
  for (const text of story ? task.reasons : q.steps) node.append(el('p', '', text))
  return node
}
