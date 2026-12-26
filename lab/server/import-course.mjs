// Private server only. Input is two parsed JSON values. Never log the result.
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { cleanTask, canonical } from './check.mjs'

const COURSE = ['format', 'id', 'title', 'lessons', 'defaultLevel', 'about', 'teacher',
  'images', 'cover', 'levelXp', 'errorPenalty', 'hintPenalty', 'minShare',
  'cooldownFromError', 'cooldownSeconds']
const LESSON = ['id', 'title', 'tasks', 'quiz', 'description', 'videoUrl', 'videoVertical']
const PUBLIC = ['id', 'title', 'text', 'type', 'level', 'hintCount', 'attach', 'xp']
const PRIVATE = ['solution', 'hints', 'rubric']
const NUMERIC = ['answer', 'tolerance']
const own = Object.hasOwn

class Invalid extends Error {
  constructor(path, code) {
    super(code)
    this.issue = { path, code }
  }
}

function requireField(ok, path, code) {
  if (!ok) throw new Invalid(path, code)
}

function record(value, path, allowed) {
  requireField(value !== null && typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)), path, 'expected_object')
  if (allowed) {
    // Unknown names, IDs and values can contain private data. Use fixed paths.
    requireField(Object.keys(value).every(k => allowed.includes(k)), path, 'unsupported_field')
  }
}

function list(value, path, min, max) {
  requireField(Array.isArray(value) && value.length >= min && value.length <= max,
    path, 'invalid_list_or_length')
  for (let i = 0; i < value.length; i++) requireField(own(value, i), path, 'missing_entry')
  return value
}

function line(value, path, max) {
  requireField(typeof value === 'string', path, 'expected_string')
  const s = value.trim()
  requireField(s.length > 0 && s.length <= max, path, 'empty_or_too_long')
  requireField(!/!\[[^\]\n]*\]\(/.test(s), path, 'unsupported_image')
  return s
}

function checkId(id, path, seen) {
  requireField(typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id), path, 'invalid_id')
  if (seen) {
    requireField(!seen.has(id), path, 'duplicate_id')
    seen.add(id)
  }
}

function level(value, path) {
  requireField(Number.isInteger(value) && value >= 1 && value <= 5, path, 'invalid_level')
  return value
}

function numeric(key, path) {
  const { answer, tolerance = 0 } = key
  requireField(Number.isFinite(answer) && Math.abs(answer) <= 1e12, path + '.answer', 'invalid_number')
  // Both source and target interpret a null tolerance as zero.
  requireField(tolerance === null || (Number.isFinite(tolerance) && tolerance >= 0 && tolerance <= 1e12),
    path + '.tolerance', 'invalid_tolerance')
  return { answer, tolerance: tolerance ?? 0 }
}

function choice(pub, key, path) {
  const options = list(pub.options, path + '.options', 2, 8)
    .map((v, i) => line(v, path + '.options.' + i, 500))
  requireField(new Set(options).size === options.length, path + '.options', 'duplicate_option')
  const { multiple = false } = pub
  requireField(typeof multiple === 'boolean', path + '.multiple', 'invalid_multiple')
  const p = path + '.key.correct'
  const correct = list(key.correct, p, 1, multiple ? options.length : 1)
  requireField(correct.every(i => Number.isInteger(i) && i >= 0 && i < options.length) &&
    new Set(correct).size === correct.length, p, 'invalid_selection')
  return { options, multiple, correct: [...correct].sort((a, b) => a - b) }
}

function parts(pub, key, path) {
  const labels = list(pub.parts, path + '.parts', 1, 6)
  const keys = list(key.parts, path + '.key.parts', labels.length, labels.length)
  return labels.map((part, i) => {
    const p = path + '.parts.' + i
    const k = path + '.key.parts.' + i
    record(part, p, ['label'])
    record(keys[i], k, NUMERIC)
    return { label: line(part.label, p + '.label', 120), ...numeric(keys[i], k) }
  })
}

function teacherTask(pub, key, topic, defaultLevel, path) {
  const { type = 'number', title = pub.id } = pub
  requireField(type === 'number' || type === 'choice', path + '.type', 'unsupported_type')
  const multipart = type === 'number' && own(pub, 'parts')
  record(pub, path, PUBLIC.concat(type === 'choice' ? ['options', 'multiple'] : ['parts']))
  record(key, path + '.key', PRIVATE.concat(type === 'choice' ? ['correct'] : multipart ? ['parts'] : NUMERIC))
  requireField(!own(pub, 'attach') || pub.attach === false, path + '.attach', 'unsupported_attachment')
  if (own(key, 'rubric')) {
    requireField(Array.isArray(key.rubric) && !key.rubric.length, path + '.key.rubric', 'unsupported_rubric')
  }
  const hints = list(own(key, 'hints') ? key.hints : [], path + '.key.hints', 0, 6)
    .map((h, i) => line(h, path + '.key.hints.' + i, 500))
  requireField(!own(pub, 'hintCount') || pub.hintCount === hints.length, path + '.hintCount', 'hint_mismatch')
  const task = {
    type, level: own(pub, 'level') ? level(pub.level, path + '.level') : defaultLevel,
    title: line(title, path + '.title', 120), text: line(pub.text, path + '.text', 4000),
    topic, hints, solution: line(key.solution, path + '.key.solution', 4000),
  }
  if (type === 'choice') return { ...task, ...choice(pub, key, path) }
  if (multipart) return { ...task, parts: parts(pub, key, path) }
  return { ...task, ...numeric(key, path + '.key') }
}

function convert(course, answers) {
  record(course, 'course', COURSE)
  record(answers, 'answers', ['format', 'tasks', 'quiz'])
  requireField(course.format === 1, 'course.format', 'unsupported_format')
  requireField(answers.format === 1, 'answers.format', 'unsupported_format')
  if (own(course, 'id')) checkId(course.id, 'course.id')
  if (own(answers, 'quiz')) {
    record(answers.quiz, 'answers.quiz')
    requireField(!Object.keys(answers.quiz).length, 'answers.quiz', 'unsupported_quiz')
  }
  record(answers.tasks, 'answers.tasks')
  const defaultLevel = own(course, 'defaultLevel') ? level(course.defaultLevel, 'course.defaultLevel') : 2
  const lessonIds = new Set()
  const taskIds = new Set()
  const signatures = new Set()
  const tasks = []

  function add(pub, topic, path) {
    requireField(tasks.length < 100, 'course.lessons', 'too_many_tasks')
    record(pub, path)
    requireField(!own(pub, 'tasks'), path, 'nested_group')
    checkId(pub.id, path + '.id', taskIds)
    requireField(own(answers.tasks, pub.id), path + '.key', 'missing_key')
    const task = teacherTask(pub, answers.tasks[pub.id], line(topic, path + '.topic', 80), defaultLevel, path)
    // Fixed field order, trimmed text, explicit defaults and sorted selections.
    const signature = JSON.stringify(task)
    requireField(!signatures.has(signature), path, 'duplicate_task')
    signatures.add(signature)
    tasks.push(task)
  }

  list(course.lessons, 'course.lessons', 1, Infinity).forEach((lesson, i) => {
    const p = 'course.lessons.' + i
    record(lesson, p, LESSON)
    if (own(lesson, 'id')) checkId(lesson.id, p + '.id', lessonIds)
    if (own(lesson, 'quiz')) {
      requireField(Array.isArray(lesson.quiz) && !lesson.quiz.length, p + '.quiz', 'unsupported_quiz')
    }
    if (!own(lesson, 'tasks')) return
    list(lesson.tasks, p + '.tasks', 0, Infinity).forEach((item, j) => {
      const path = p + '.tasks.' + j
      record(item, path)
      if (!own(item, 'tasks')) return add(item, lesson.title, path)
      record(item, path, ['title', 'tasks'])
      const topic = own(item, 'title') ? item.title : lesson.title
      list(item.tasks, path + '.tasks', 0, 100).forEach((task, k) =>
        add(task, topic, path + '.tasks.' + k))
    })
  })

  // Each distinct public ID matched an own key, so equal counts prove no orphans.
  requireField(Object.keys(answers.tasks).length === tasks.length, 'answers.tasks', 'orphan_key')
  requireField(tasks.length > 0, 'course.lessons', 'no_tasks')
  const body = JSON.stringify({ tasks, requestId: 'x'.repeat(36) })
  requireField(Buffer.byteLength(body) <= 2_097_152, 'course.lessons', 'batch_too_large')
  return tasks
}

// Atomic preview. Stop at the first blocker, even if preceding tasks were valid.
export function convertCourse(course, answers) {
  try {
    return { tasks: convert(course, answers), issues: [] }
  } catch (error) {
    if (!(error instanceof Invalid)) throw error
    return { tasks: [], issues: [error.issue] }
  }
}

// JSON.parse keeps only the last value of a repeated key. Inspect every key
// in the original validated text before accepting a course and its answers.
function readFile(raw, path) {
  requireField(typeof raw === 'string', path, 'invalid_json')
  let value
  try { value = JSON.parse(raw) }
  catch { throw new Invalid(path, 'invalid_json') }
  const stack = []
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]
    if (c === '{' || c === '[') {
      requireField(stack.length < 32, path, 'too_deep')
      stack.push(c === '{' ? new Set() : null)
    } else if (c === '}' || c === ']') {
      stack.pop()
    } else if (c === '"') {
      const start = i
      while (raw[++i] !== '"') if (raw[i] === '\\') i++
      let j = i + 1
      while (/\s/.test(raw[j] ?? '')) j++
      if (raw[j] === ':') {
        const name = JSON.parse(raw.slice(start, i + 1))
        const names = stack.at(-1)
        requireField(!names.has(name), path, 'duplicate_field')
        names.add(name)
      }
    } else if (c === '-' || (c >= '0' && c <= '9')) {
      const start = i
      while (/[0-9eE.+-]/.test(raw[i + 1] ?? '')) i++
      const literal = raw.slice(start, i + 1)
      // Reject overflow, underflow and other lossy conversions before review.
      requireField(Number.isFinite(Number(literal)) &&
        decimal(literal) === decimal(String(Number(literal))), path, 'number_precision')
    }
  }
  return value
}

function decimal(literal) {
  const [mantissa, exponent = 0] = literal.toLowerCase().split('e')
  const [whole, fraction = ''] = mantissa.replace(/^-/, '').split('.')
  const digits = (whole + fraction).replace(/^0+/, '')
  if (!digits) return '0'
  let end = digits.length
  while (digits[end - 1] === '0') end--
  return digits.slice(0, end) + 'e' + (Number(exponent) - fraction.length + digits.length - end)
}

// This fictional pair stays on the server. The same checks run for both sources.
function example() {
  const tasks = [
    { id: 'P1', title: 'Мощность двигателя', text: 'Двигатель за 25 с совершил работу 5 кДж. Найдите среднюю мощность в ваттах.' },
    { id: 'P2', type: 'choice', title: 'Мощность и время',
      text: 'Два двигателя совершили одинаковую работу. Второй затратил вдвое меньше времени. Какова его средняя мощность по сравнению с первым?',
      options: ['Вдвое меньше', 'Такая же', 'Вдвое больше'] },
  ]
  const course = { format: 1, lessons: [{ title: 'Работа и мощность', tasks }] }
  const answers = { format: 1, tasks: {
    P1: { answer: 200, hints: ['Переведите килоджоули в джоули.'], solution: 'P = A / t = 5000 Дж / 25 с = 200 Вт.' },
    P2: { correct: [2], solution: 'При одинаковой работе средняя мощность обратно пропорциональна времени. Если время сократить вдвое, мощность возрастёт вдвое.' },
  } }
  return { course: JSON.stringify(course), answers: JSON.stringify(answers) }
}

export function previewCourse(body) {
  try {
    const pair = body.example === true ? example() : body
    const tasks = convert(readFile(pair.course, 'course'), readFile(pair.answers, 'answers')).map(cleanTask)
    // Same normalized tasks, same teacher receipt, including after a lost reply or reload.
    const requestId = 'course1_' + createHash('sha256').update(canonical(tasks)).digest('hex')
    const payload = JSON.stringify({ tasks, requestId, _viewer: body._viewer })
    requireField(Buffer.byteLength(payload) <= 2_097_152, 'course.lessons', 'batch_too_large')
    return { tasks, requestId, issues: [] }
  } catch (error) {
    if (!(error instanceof Invalid)) throw error
    return { tasks: [], issues: [error.issue] }
  }
}
