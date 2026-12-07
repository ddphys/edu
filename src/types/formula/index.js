import { checkFormula, parse, reference } from './check.js'

export const emptyFraction = '\\frac{\\placeholder{}}{\\placeholder{}}'
export default {
  id: 'formula',
  title: 'Формула',
  hint: 'Ученик составляет ответ в общем виде.',
  fields: ['lhs', 'palette', 'answer', 'vars', 'mistakes'],
  create: () => ({ lhs: '', palette: 'mechanics', answer: '', vars: {}, mistakes: [] }),
  split: ({ lhs, palette, answer, vars, mistakes }) => ({ pub: { lhs, palette }, priv: { answer, vars, mistakes } }),
  merge: ({ lhs, palette }, { answer, vars, mistakes } = {}) => ({ lhs, palette, answer, vars, mistakes }),
  emptyInput: () => emptyFraction,
  check: checkFormula,
  onSkip: () => ({}),
  reveal: (task, state, done) => done ? task.answer : null,
  sheet: ({ lhs }) => ({ items: ['$' + lhs + ' =$ ______'] }),
  validate(task, issue) {
    if (!task.lhs?.trim()) issue('lhs', 'Укажите искомую величину')
    if (task.palette !== 'mechanics') issue('palette', 'Выберите набор букв для механики')
    try {
      parse(task.answer)
    } catch (e) {
      issue('answer', e.message)
      return
    }
    try {
      reference(task)
    } catch (e) {
      issue('vars', e.message)
    }
    if (task.mistakes === undefined) return
    if (!Array.isArray(task.mistakes)) return issue('mistakes', 'Введите список типичных ошибок')
    for (const m of task.mistakes) {
      try {
        reference({ ...task, answer: m?.answer })
        if (!m.note?.trim()) issue('mistakes', 'Добавьте пояснение к типичной ошибке')
      } catch (e) {
        issue('mistakes', e.message)
      }
    }
  },
}
