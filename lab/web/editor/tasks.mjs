export const kinds = {
  number: 'Число',
  parts: 'Несколько чисел',
  single: 'Один вариант',
  multi: 'Несколько вариантов'
}

export class FieldError extends Error {
  constructor(field, message) {
    super(message)
    this.field = field
  }
}

function fail(field, message) {
  throw new FieldError(field, message)
}

function fields(value, allowed, path = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    fail(path, path ? 'Для каждой части нужен объект.' : 'Для задачи нужен объект.')
  }
  const extra = Object.keys(value).find(k => !allowed.includes(k))
  if (extra !== undefined) fail(path || extra, 'Недопустимое поле «' + extra + '». Проверьте тип ответа.')
}

function line(value, max, field, name) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    fail(field, name + ' — от 1 до ' + max + ' знаков.')
  }
  return value.trim()
}

export function decimal(value, field = 'answer', tolerance = false) {
  const source = typeof value === 'string' ? value.trim().replace(/^−/, '-').replace(',', '.') : value
  const label = tolerance ? 'Допуск' : 'Ответ'
  if (typeof source !== 'number' && (typeof source !== 'string' ||
      !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(source))) {
    fail(field, label + ' — число без единиц. Подойдёт запятая или точка.')
  }
  const n = Number(source)
  if (!Number.isFinite(n) || Math.abs(n) > 1e12) fail(field, label + ' по модулю не больше 10¹².')
  if (n === 0 && /[1-9]/.test(String(source).split(/e/i)[0])) fail(field, label + ' слишком мал для записи.')
  if (tolerance && n < 0) fail(field, 'Допуск не может быть отрицательным.')
  return n
}

export const displayNumber = n => n == null ? '' : String(n).replace('.', ',')

function numeric(raw, prefix = '') {
  const result = { answer: decimal(raw.answer, prefix + 'answer') }
  if (raw.tolerance !== undefined) result.tolerance = decimal(raw.tolerance, prefix + 'tolerance', true)
  return result
}

const common = ['title', 'topic', 'level', 'text', 'hints', 'type', 'solution']
const numericKeys = ['answer', 'tolerance']
const choiceKeys = ['options', 'multiple', 'correct']
export const columns = [...common, ...numericKeys, 'parts', ...choiceKeys]

export function validate(raw) {
  fields(raw, columns)
  const task = {
    title: line(raw.title, 120, 'title', 'Название'),
    topic: line(raw.topic, 80, 'topic', 'Тема'),
    level: raw.level,
    text: line(raw.text, 4000, 'text', 'Условие'),
    type: raw.type
  }
  if (!Number.isInteger(raw.level) || raw.level < 1 || raw.level > 5) fail('level', 'Уровень — целое число от 1 до 5.')
  if (raw.type === 'number') {
    if (raw.parts !== undefined) {
      fields(raw, [...common, 'parts'])
      if (!Array.isArray(raw.parts) || raw.parts.length < 1 || raw.parts.length > 6) {
        fail('parts', 'Нужно от 1 до 6 частей.')
      }
      task.parts = raw.parts.map((part, i) => {
        const path = 'parts.' + i + '.'
        fields(part, ['label', ...numericKeys], path + 'label')
        const label = line(part.label, 120, path + 'label', 'Подпись части ' + (i + 1))
        return { label, ...numeric(part, path) }
      })
    } else {
      fields(raw, [...common, ...numericKeys])
      Object.assign(task, numeric(raw))
    }
  } else if (raw.type === 'choice') {
    fields(raw, [...common, ...choiceKeys])
    if (!Array.isArray(raw.options) || raw.options.length < 2 || raw.options.length > 8) {
      fail('options', 'Нужно от 2 до 8 вариантов.')
    }
    task.options = raw.options.map((v, i) => line(v, 500, 'options.' + i, 'Вариант ' + (i + 1)))
    const repeat = task.options.findIndex((v, i, all) => all.indexOf(v) !== i)
    if (repeat !== -1) fail('options.' + repeat, 'Вариант ' + (repeat + 1) + ' повторяется.')
    if (raw.multiple !== undefined && typeof raw.multiple !== 'boolean') {
      fail('multiple', 'Для multiple укажите true или false.')
    }
    task.multiple = raw.multiple ?? false
    const keys = raw.correct
    if (!Array.isArray(keys) || !keys.length || (!task.multiple && keys.length !== 1)) {
      fail('correct', task.multiple ? 'Отметьте хотя бы один верный ответ.' : 'Отметьте один верный ответ.')
    }
    if (new Set(keys).size !== keys.length || keys.some(k => !Number.isInteger(k) || k < 0 || k >= task.options.length)) {
      fail('correct', 'Проверьте номера верных вариантов. В correct первый номер — 0, повторы недопустимы.')
    }
    task.correct = [...keys].sort((a, b) => a - b)
  } else {
    fail('type', 'Тип задачи — number или choice.')
  }
  const hints = raw.hints === undefined ? [] : raw.hints
  if (!Array.isArray(hints) || hints.length > 6) fail('hints', 'Подсказки — список до 6 элементов.')
  task.hints = hints.map((v, i) => line(v, 500, 'hints.' + i, 'Подсказка ' + (i + 1)))
  task.solution = line(raw.solution, 4000, 'solution', 'Решение')
  return task
}

export function kindOf(task) {
  if (task.type === 'choice') return task.multiple ? 'multi' : 'single'
  return task.parts ? 'parts' : 'number'
}

export const blankPart = () => ({ label: '', answer: '', tolerance: '' })

export function nextLayout(task) {
  const { topic, level, type, multiple } = task
  return { topic, level, type, multiple, options: task.options?.map(() => ''), parts: task.parts?.map(blankPart) }
}

export function questionSignature(model) {
  const { text, kind, parts, options } = model
  return JSON.stringify([text, kind, kind === 'parts' ? parts.map(p => p.label) : kind === 'number' ? null : options])
}

export function hasKey(model) {
  if (model.kind === 'number') return !!model.answer.trim()
  if (model.kind === 'parts') return model.parts.some(p => p.answer.trim())
  return !!model.correct.length
}

// Keep inactive input fields in memory when switching answer types.
export function editModel(task = {}) {
  return {
    title: task.title ?? '', topic: task.topic ?? '', level: task.level ?? 1, text: task.text ?? '',
    kind: kindOf(task), hints: [...(task.hints ?? [])], solution: task.solution ?? '',
    answer: displayNumber(task.answer), tolerance: displayNumber(task.tolerance),
    parts: task.parts?.map(p => ({
      label: p.label, answer: displayNumber(p.answer), tolerance: displayNumber(p.tolerance)
    })) ?? [blankPart(), blankPart()],
    options: [...(task.options ?? ['', ''])], correct: [...(task.correct ?? [])]
  }
}

function fromFields({ answer, tolerance }) {
  return tolerance.trim() ? { answer, tolerance } : { answer }
}

export function toTask(model) {
  const { title, topic, level, text, kind, hints, solution, parts, options, correct } = model
  const base = { title, topic, level, text, hints, solution }
  if (kind === 'number') return validate({ ...base, type: 'number', ...fromFields(model) })
  if (kind === 'parts') return validate({
    ...base, type: 'number', parts: parts.map(p => ({ label: p.label, ...fromFields(p) }))
  })
  return validate({ ...base, type: 'choice', multiple: kind === 'multi', options, correct })
}

export function removeOption(model, index) {
  model.options.splice(index, 1)
  model.correct = model.correct.filter(k => k !== index).map(k => k > index ? k - 1 : k)
}

// Whitelist only what a learner sees before attempting the task.
export function studentView(model) {
  const { title, text, topic, level, kind } = model
  const view = { title, text, topic, level, hintCount: model.hints.filter(h => h.trim()).length }
  if (kind === 'multi' || kind === 'single') {
    return { ...view, type: 'choice', options: [...model.options], multiple: kind === 'multi' }
  }
  view.type = 'number'
  if (kind === 'parts') view.parts = model.parts.map(({ label }) => ({ label }))
  return view
}

// Add decimal coefficients exactly for the explanatory range shown to the teacher.
export function interval({ answer, tolerance }) {
  if (!tolerance) return ''
  function scaled(n) {
    const [digits, exp = 0] = String(n).split('e')
    return [BigInt(digits.replace('.', '')), Number(exp) - (digits.split('.')[1]?.length ?? 0)]
  }
  const [a, ea] = scaled(answer)
  const [t, et] = scaled(tolerance)
  const min = Math.min(ea, et, 0)
  const center = a * 10n ** BigInt(ea - min)
  const radius = t * 10n ** BigInt(et - min)
  function format(n) {
    const digits = String(n < 0n ? -n : n).padStart(1 - min, '0')
    const number = min === 0 ? digits : (digits.slice(0, min) + ',' + digits.slice(min)).replace(/,?0+$/, '')
    return (n < 0n ? '−' : '') + number
  }
  return 'от ' + format(center - radius) + ' до ' + format(center + radius)
}

export function keySummary(task) {
  if (task.type === 'choice') return task.correct.map(i => (i + 1) + '. ' + task.options[i]).join(' · ')
  const pair = p => displayNumber(p.answer) + (p.tolerance == null ? '' : ' ± ' + displayNumber(p.tolerance)) +
    (p.tolerance ? ' (' + interval(p) + ')' : '')
  return task.parts ? task.parts.map(p => p.label + ' — ' + pair(p)).join(' · ') : pair(task)
}

export function searchBank(items, query, filter) {
  const norm = s => s.toLowerCase().replaceAll('ё', 'е')
  const words = norm(query).trim().split(/\s+/)
  return items.filter(({ task, id, version, published }) => {
    if (filter === 'draft' && published === version || filter === 'published' && published !== version) return false
    const haystack = norm(['№' + id, task.title, task.topic, task.text, kinds[kindOf(task)]].join(' '))
    return words.every(word => haystack.includes(word))
  })
}
