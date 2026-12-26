import { blankPart, decimal as numberValue, interval, kinds, removeOption, studentView } from './tasks.mjs'
import { button, el, field, iconButton, identify, liveNotice, select } from './ui.mjs'

export function renderPreview(node, model) {
  const task = studentView(model)
  const controls = el('div', 'ed-sample-controls')
  if (task.type === 'choice') {
    controls.append(el('p', 'ed-note', task.multiple ? 'Выберите все верные ответы' : 'Выберите один ответ'))
    task.options.forEach((value, i) => {
      const option = el('input')
      option.type = task.multiple ? 'checkbox' : 'radio'
      option.disabled = true
      controls.append(el('label', 'ed-sample-option', option, el('span', '', value || 'Вариант ' + (i + 1))))
    })
  } else {
    for (const { label } of task.parts ?? [{ label: 'Ответ' }]) {
      const input = el('input')
      input.disabled = true
      input.placeholder = 'Введите число'
      controls.append(field(label || 'Часть ответа', input))
    }
  }
  node.replaceChildren(
    el('div', 'ed-line', el('strong', 'ed-tag', 'Глазами ученика'), el('span', 'ed-note', 'Уровень ' + task.level)),
    el('p', 'ed-topic', task.topic || 'Тема задачи'),
    el('h3', 'ed-sample-title', task.title || 'Название задачи'),
    el('p', 'ed-prose', task.text || 'Здесь появится условие.'),
    controls, el('p', 'ed-note', 'Подсказок — ' + task.hintCount + ' · Ответы и решение скрыты')
  )
}

export function createForm(model, onChange, save) {
  const form = el('form', 'ed-form')
  form.autocomplete = 'off'
  form.addEventListener('submit', event => { event.preventDefault(); save() })
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault()
      if (!event.repeat) save()
    }
  })
  const fields = new Map()
  const error = liveNotice()
  const range = el('p', 'ed-note ed-range')
  let invalid
  function change() {
    invalid?.removeAttribute('aria-invalid')
    error.replaceChildren()
    showRange()
    onChange()
  }
  function showRange() {
    const parts = model.kind === 'parts' ? model.parts : model.kind === 'number' ? [model] : []
    range.textContent = parts.flatMap((part, i) => {
      try {
        const tolerance = numberValue(part.tolerance, 'tolerance', true)
        if (!tolerance) return []
        const name = part.label?.trim() || (model.kind === 'parts' ? 'Часть ' + (i + 1) : 'Диапазон')
        return [name + ' — ' + interval({ answer: numberValue(part.answer), tolerance })]
      } catch { return [] }
    }).join(' · ')
    range.hidden = !range.textContent
  }
  function showError(reason) {
    error.textContent = reason.message
    invalid?.removeAttribute('aria-invalid')
    invalid = fields.get(reason.field)
    invalid?.setAttribute('aria-invalid', 'true')
    invalid?.focus()
  }
  function entry(key, name, value, update, placeholder, rows = 0) {
    const input = identify(el(rows ? 'textarea' : 'input'), name)
    if (rows) input.rows = rows
    input.value = value
    input.placeholder = placeholder
    input.addEventListener('input', () => { update(input.value); change() })
    fields.set(key, input)
    return input
  }
  function decimal(target, prefix, key, name) {
    const input = entry(prefix + key, name, target[key], val => { target[key] = val },
      key === 'answer' ? 'Например, 1,5' : 'Необязательно')
    input.inputMode = 'decimal'
    input.spellcheck = false
    return input
  }

  const title = entry('title', 'Название', model.title, v => { model.title = v }, 'Например, разгон поезда')
  const topic = entry('topic', 'Тема', model.topic, v => { model.topic = v }, 'Кинематика')
  const topics = el('datalist')
  topics.id = 'ed-topics-' + crypto.randomUUID()
  topic.setAttribute('list', topics.id)
  function setTopics(items) {
    const unique = new Set(items.map(item => item.task.topic))
    topics.replaceChildren(...[...unique].sort((a, b) => a.localeCompare(b, 'ru')).map(value => el('option', '', value)))
  }
  const level = select([1, 2, 3, 4, 5].map(n => [n, n]), model.level, v => { model.level = Number(v); change() })
  const text = entry('text', 'Условие', model.text, v => { model.text = v },
    'Опишите задачу и укажите, в каких единицах дать ответ.', 3)
  const units = identify(el('div', 'ed-units'), 'Вставить единицу в условие')
  for (const unit of ['м/с', 'м/с²', 'кг', 'Н', 'Дж', '°C']) {
    const insert = button(unit, () => {
      const space = /\d$/.test(text.value.slice(0, text.selectionStart)) ? '\u00a0' : ''
      text.setRangeText(space + unit, text.selectionStart, text.selectionEnd, 'end')
      model.text = text.value
      text.focus()
      change()
    })
    identify(insert, 'Вставить в условие ' + unit)
    units.append(insert)
  }

  const answer = el('div', 'ed-answer')
  const kind = select(Object.entries(kinds), model.kind, value => {
    model.kind = value
    if (value === 'single' && model.correct.length > 1) model.correct = []
    drawAnswer()
    change()
  })
  const type = field('Тип ответа', kind)
  function drawAnswer() {
    answer.replaceChildren(type)
    answer.classList.toggle('ed-numeric', model.kind === 'number')
    if (model.kind === 'number') {
      answer.append(field('Ответ', decimal(model, '', 'answer', 'Ответ')),
        field('Допуск ±', decimal(model, '', 'tolerance', 'Допуск')))
    } else if (model.kind === 'parts') {
      const rows = el('div', 'ed-rows')
      model.parts.forEach((part, i) => {
        const prefix = 'parts.' + i + '.'
        const suffix = ' · часть ' + (i + 1)
        const label = entry(prefix + 'label', 'Подпись' + suffix, part.label, v => { part.label = v }, 'Скорость, м/с')
        const remove = iconButton('Убрать часть ' + (i + 1), 'remove', () => {
          model.parts.splice(i, 1)
          drawAnswer()
          change()
          fields.get('parts.' + Math.min(i, model.parts.length - 1) + '.label').focus()
        })
        remove.disabled = model.parts.length === 1
        rows.append(el('div', 'ed-part', field('Подпись и единицы', label),
          field('Ответ', decimal(part, prefix, 'answer', 'Ответ' + suffix)),
          field('Допуск ±', decimal(part, prefix, 'tolerance', 'Допуск' + suffix)), remove))
      })
      answer.append(rows)
      if (model.parts.length < 6) answer.append(button('Добавить часть', () => {
        model.parts.push(blankPart())
        drawAnswer()
        change()
        fields.get('parts.' + (model.parts.length - 1) + '.label').focus()
      }, 'ed-link', 'add'))
    } else {
      const multi = model.kind === 'multi'
      const group = el('fieldset', 'ed-rows', el('legend', 'ed-note',
        multi ? 'Отметьте все верные варианты' : 'Отметьте один верный вариант'))
      model.options.forEach((option, i) => {
        const mark = identify(el('input'), 'Верный вариант ' + (i + 1))
        mark.type = multi ? 'checkbox' : 'radio'
        mark.name = 'editor-correct'
        mark.checked = model.correct.includes(i)
        if (i === 0) fields.set('correct', mark)
        mark.addEventListener('change', () => {
          model.correct = multi ? model.correct.filter(k => k !== i) : []
          if (mark.checked) model.correct.push(i)
          change()
        })
        const name = 'Вариант ' + (i + 1)
        const input = entry('options.' + i, name, option, v => { model.options[i] = v }, name, 1)
        const remove = iconButton('Убрать вариант ' + (i + 1), 'remove', () => {
          removeOption(model, i)
          drawAnswer()
          change()
          fields.get('options.' + Math.min(i, model.options.length - 1)).focus()
        })
        remove.disabled = model.options.length === 2
        group.append(el('div', 'ed-option', mark, input, remove))
      })
      answer.append(group)
      if (model.options.length < 8) answer.append(button('Добавить вариант', () => {
        model.options.push('')
        drawAnswer()
        change()
        fields.get('options.' + (model.options.length - 1)).focus()
      }, 'ed-link', 'add'))
    }
  }
  drawAnswer()
  showRange()

  const hints = el('div', 'ed-rows')
  function drawHints() {
    hints.replaceChildren()
    model.hints.forEach((hint, i) => {
      const name = 'Подсказка ' + (i + 1)
      const input = entry('hints.' + i, name, hint, v => { model.hints[i] = v }, 'Помогите сделать следующий шаг', 2)
      hints.append(el('div', 'ed-hint', field(name, input), iconButton('Убрать подсказку ' + (i + 1), 'remove', () => {
        model.hints.splice(i, 1)
        drawHints()
        change()
        hints.querySelector('button')?.focus()
      })))
    })
    if (model.hints.length < 6) hints.append(button('Добавить подсказку', () => {
      model.hints.push('')
      drawHints()
      change()
      fields.get('hints.' + (model.hints.length - 1)).focus()
    }, 'ed-link', 'add'))
  }
  drawHints()
  const solution = entry('solution', 'Решение', model.solution, v => { model.solution = v },
    'Объясните ход решения и запишите результат с единицами.', 2)
  const actions = el('div', 'ed-actions')
  form.append(el('div', 'ed-meta', field('Название', title), field('Тема', topic), field('Уровень', level)), topics,
    el('div', 'ed-problem', field('Условие', text), units), answer, range, hints, field('Решение', solution), error, actions)
  return { form, actions, showError, setTopics, title }
}
