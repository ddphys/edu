import { describe, expect, it } from 'vitest'
import { checkFormula, evaluate, parse, reference } from '../src/types/formula/check.js'

import formula from '../src/types/formula/index.js'

const R = String.raw
const answer = R`\frac{2g\tau}{\sqrt{3}\sin\alpha}`
const task = {
  id: 'collision', answer,
  vars: { g: { min: 9.7, max: 9.9 }, '\\tau': { min: 0.1, max: 10 }, '\\alpha': { min: 0, max: R`\pi/2`, angle: true } },
  mistakes: [{ answer: answer + '/2', note: 'Время до удара' }, { answer: answer.replace('sin', 'cos'), note: 'Проекция' }],
}
describe('Ответ № 26', () => {
  it.each([answer, R`\frac{2\sqrt{3}g\tau}{3\sin\alpha}`,
    answer + R`\cdot\sin(\alpha+2\pi)/\sin\alpha`, R`(2/\sqrt{3})g\tau/\sin\alpha`,
    R`\frac{2\tau g}{\sin\alpha\cdot\sqrt{3}}`])('принимает %s', (input) => {
    expect(checkFormula(task, input)).toMatchObject({ correct: true, patch: { answer: input } })
  })
  it.each([[answer + R`\cdot\cos 2\alpha/\cos 2\alpha`, /не определён/],
    [answer + '/2', /Время/], [answer.replace('sin', 'cos'), /Проекция/],
    [answer.replace(R`\sin\alpha`, '0,5'), /Неверно/], [answer + 'm', /Неверно/]])('отклоняет %s', (input, note) => {
    expect(checkFormula(task, input)).toMatchObject({ correct: false, note: expect.stringMatching(note) })
  })
  it('просит точную запись', () => expect(checkFormula(task, answer.replace(R`\sqrt{3}`, '1{,}73')).invalid).toMatch(/Почти/))
  it.each([R`\placeholder{}`, R`\sin\alpha\tau`, '(2g', R`\frac{}{2}`, R`\unknown{x}`, R`\sqrt{}`,
    R`2\frac{3}{}`])('не штрафует за %s', (s) => expect(checkFormula(task, s).invalid).toBeTruthy())
})

describe('Разбор и область определения', () => {
  const value = (s, vars = {}) => evaluate(parse(s).tree, vars)
  it.each([['2{,}5', 2.5], [R`\frac12`, 0.5], [R`\frac1{2g}`, 0.25], [R`\frac{2}{\placeholder{}}`, 2], [R`\frac{3}{}`, 3],
    [R`\sqrt[3]{-8}`, -2], [R`\sqrt{2^2}+2^{-2}`, 2.25], ['-2^2', -4],
    [R`\sin^2\left(\pi/4\right)`, 0.5], [R`\mathrm{ctg}(\pi/4)`, 1]])('вычисляет %s', (s, n) => expect(value(s, { g: 2 })).toBeCloseTo(n))
  it.each([R`\sqrt{-1}`, R`\tan(\pi/2)`, R`\cot(0)`, '1/0'])('отмечает полюс %s', (s) => expect(value(s)).toBeNaN())
  it('различает регистр и нормализует индексы', () => expect(value(R`m_1+M_{1}+v_{\text{max}}`, { m_1: 1, M_1: 2, v_max: 3 })).toBe(6))
  it('подсказывает скобки теми буквами, что ввёл ученик', () => {
    expect(checkFormula(task, R`\sin\alpha\tau`).invalid).toBe('Поставьте скобки: sin(ατ) или sin α · τ')
    expect(checkFormula(task, R`\operatorname{tg}\beta^2 t`).invalid).toBe('Поставьте скобки: tg(βt) или tg β · t')
  })
  it('сопоставляет записи тангенса', () => {
    const tan = { ...task, answer: R`\tan\alpha` }
    for (const fn of [R`\operatorname{tg}`, R`\mathrm{tg}`, R`\tan`]) expect(checkFormula(tan, fn + R`\alpha`).correct).toBe(true)
  })
  it('воспроизводит 30 точек и меняет их с id', () => {
    expect(reference(task)).toHaveLength(30)
    expect(reference(task)).toEqual(reference(task))
    expect(reference({ ...task, id: 'other' })).not.toEqual(reference(task))
  })
  it('не оценивает запись, если эталон определён слишком редко', () => {
    expect(checkFormula({ ...task, answer: R`\sqrt{-g}` }, '2').invalid).toMatch(/Не удалось проверить/)
  })
})

describe('Тип задачи и редактор', () => {
  const full = { ...task, lhs: 'v_0', palette: 'mechanics' }
  const issues = (data) => {
    const result = []
    formula.validate(data, (field) => result.push(field))
    return result
  }
  it('разделяет открытые поля и ключ и восстанавливает задачу', () => {
    const { pub, priv } = formula.split(full)
    expect(pub).toEqual({ lhs: 'v_0', palette: 'mechanics' })
    expect(priv).toEqual({ answer, vars: task.vars, mistakes: task.mistakes })
    expect({ id: task.id, ...formula.merge(pub, priv) }).toEqual(full)
    expect(formula.reveal(full, {}, false)).toBeNull()
    expect(formula.reveal(full, {}, true)).toBe(answer)
  })
  it('проверяет эталон, описание переменных и область', () => {
    expect(issues(full)).toEqual([])
    expect(issues({ ...full, answer: '1+' })).toContain('answer')
    expect(issues({ ...full, vars: {} })).toContain('vars')
    expect(issues({ ...full, vars: { ...task.vars, g: null } })).toContain('vars')
    expect(issues({ ...full, answer: '1/(g-g)' })).toContain('vars')
    expect(issues({ ...full, mistakes: 'незаконченный JSON' })).toContain('mistakes')
  })
})
