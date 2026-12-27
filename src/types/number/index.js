// Numeric questions accept one or more answer fields.
//
// Question fields
//   answer and tolerance define a single field.
//   parts: [{ label, answer, tolerance }] replaces answer for multiple fields.
// Before submission, expose only field labels. Keep answers and tolerances private.
import { fmtNumber, parseNumber } from '../../lib.js'

// A question defines one field with answer or several with parts.
// Normalize both formats to a list of fields.
export function getParts(task) {
  return task.parts ?? [{ label: 'Ваш ответ', answer: task.answer, tolerance: task.tolerance }]
}

export function isCorrect(part, raw) {
  const n = parseNumber(raw)
  if (n === null) return false
  return Math.abs(n - part.answer) <= (part.tolerance ?? 0) + 1e-9
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const drop = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined))

export default {
  id: 'number',
  title: 'Число',
  hint: 'Ученик вводит число. Полей ответа может быть несколько.',
  // Remove these type-specific fields when the editor switches types.
  fields: ['answer', 'tolerance', 'parts'],

  // Place a single answer field alongside the submit button.
  inline: (task) => !task.parts,

  // Keep incorrect entries visible so students can spot typos.
  keepInputOnWrong: true,

  // Default fields for a new question in the editor
  create: () => ({ answer: null }),

  // Separate data available before submission (pub) from private data (priv).
  split(task) {
    if (task.parts)
      return {
        pub: { parts: task.parts.map((p) => ({ label: p.label })) },
        priv: { parts: task.parts.map((p) => drop({ answer: p.answer, tolerance: p.tolerance })) },
      }
    return { pub: {}, priv: drop({ answer: task.answer, tolerance: task.tolerance }) }
  },

  merge(pub, priv = {}) {
    if (pub.parts) return { parts: pub.parts.map((p, i) => ({ ...p, ...priv.parts?.[i] })) }
    return drop({ answer: priv.answer, tolerance: priv.tolerance })
  },

  // Report validation issues with issue(field, message, level = 'error').
  validate(task, issue) {
    const checkTolerance = (v, field) => {
      if (v !== undefined && v !== null && !(isNum(v) && v >= 0)) issue(field, 'Допуск — число не меньше нуля')
    }
    if (task.parts !== undefined) {
      if (!Array.isArray(task.parts) || task.parts.length === 0) return issue('parts', 'У задачи нет ни одного поля ответа')
      task.parts.forEach((p, i) => {
        if (!String(p?.label ?? '').trim()) issue(`parts/${i}/label`, 'У поля ответа нет подписи')
        if (!isNum(p?.answer)) issue(`parts/${i}/answer`, 'У поля нет ответа — нужно число')
        checkTolerance(p?.tolerance, `parts/${i}/tolerance`)
      })
      return
    }
    if (!isNum(task.answer)) issue('answer', 'У задачи нет ответа — нужно число')
    checkTolerance(task.tolerance, 'tolerance')
  },

  // On printed worksheets, list the quantities to find for multi-field questions.
  sheet: (task) => (task.parts ? { title: 'Найдите:', items: task.parts.map((p) => p.label) } : null),

  // Start with one empty string per field.
  emptyInput: (task) => getParts(task).map(() => ''),

  // Check a submission and return one of these results.
  //   { invalid: 'message' } means parsing failed. Count no mistake and deduct no XP.
  //   { correct: true, patch } marks success. Apply patch to the task state.
  //   { correct: false, patch, note } marks an error. Show note to the student.
  check(task, input, state) {
    const parts = getParts(task)
    const multi = parts.length > 1
    const okParts = state.okParts || []
    const value = (i) => String(input?.[i] ?? '')
    const open = parts.map((_, i) => i).filter((i) => !okParts[i])

    if (open.some((i) => !value(i).trim())) return { invalid: multi ? 'Заполните все поля ответа' : 'Введите ответ' }
    // Treat nonnumeric input as a typo without counting a solution error.
    if (open.some((i) => parseNumber(value(i)) === null))
      return {
        invalid: 'Ответ должен быть числом, например 12, −6 или 2,5 — без единиц измерения. XP за это не снимается.',
      }

    const nowOk = parts.map((p, i) => Boolean(okParts[i]) || isCorrect(p, value(i)))
    if (nowOk.every(Boolean)) return { correct: true, patch: { answers: parts.map((p) => fmtNumber(p.answer)), okParts: nowOk } }

    // Lock correct fields. Count one mistake per submission regardless of how many fields are wrong.
    const wrongCount = nowOk.filter((v) => !v).length
    return { correct: false, patch: { okParts: nowOk }, note: multi ? `Неверных ответов: ${wrongCount}` : 'Неверно' }
  },

  // When a student gives up, retain the correct answers for fields already solved.
  onSkip(task, state) {
    const okParts = state.okParts || []
    return { answers: getParts(task).map((p, i) => (okParts[i] ? fmtNumber(p.answer) : '')) }
  },

  // Reveal answers according to the current task state.
  // Show only solved fields until the task ends, then show all correct values.
  reveal(task, state, done) {
    const okParts = state.okParts || []
    return { parts: getParts(task).map((p, i) => (done || okParts[i] ? fmtNumber(p.answer) : null)) }
  },
}
