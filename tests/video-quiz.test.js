import { describe, expect, it } from 'vitest'
import { findDueQuiz } from '../src/lib.js'

const quiz = [{ time: 10 }, { time: 60 }]

describe('findDueQuiz — когда показывать вопрос по ходу видео', () => {
  it('обычный просмотр: вопрос срабатывает при пересечении отметки времени', () => {
    expect(findDueQuiz(quiz, 9.0, 9.8)).toBe(-1)
    expect(findDueQuiz(quiz, 9.8, 10.2)).toBe(0)
    expect(findDueQuiz(quiz, 10.2, 10.7)).toBe(-1)
  })

  it('первое время после загрузки (предыдущего ещё нет): окно [q.time, q.time + 2)', () => {
    expect(findDueQuiz(quiz, null, 9.9)).toBe(-1)
    expect(findDueQuiz(quiz, null, 10)).toBe(0)
    expect(findDueQuiz(quiz, null, 11.9)).toBe(0)
    expect(findDueQuiz(quiz, null, 12)).toBe(-1)
  })

  it('скорость 2× с редкими отметками времени: вопрос не проскакивает при шаге до 5 секунд', () => {
    // Окно [60, 62) уже проскочили, но шаг 4 секунды — вопрос всё равно показывается
    expect(findDueQuiz(quiz, 58.5, 62.5)).toBe(1)
    expect(findDueQuiz(quiz, 59, 64)).toBe(1)
    // Больше 5 секунд — уже перемотка
    expect(findDueQuiz(quiz, 59, 64.1)).toBe(-1)
  })

  it('скачок вперёд на 30 секунд (перемотка): вопрос не показывается', () => {
    expect(findDueQuiz(quiz, 40, 70)).toBe(-1)
  })

  it('перемотка назад: вопрос не срабатывает на самом скачке назад', () => {
    expect(findDueQuiz(quiz, 65, 60.5)).toBe(-1)
    expect(findDueQuiz(quiz, 65, 55)).toBe(-1)
    expect(findDueQuiz(quiz, 10, 10)).toBe(-1)
  })

  it('после перемотки назад вопрос снова срабатывает при обычном просмотре', () => {
    expect(findDueQuiz(quiz, 9.5, 10.3)).toBe(0)
  })

  it('уже отвеченный или пропущенный вопрос не показывается повторно', () => {
    expect(findDueQuiz(quiz, 9.5, 10.3, { quizState: { 0: { choice: 1, ok: true } } })).toBe(-1)
    expect(findDueQuiz(quiz, 9.5, 10.3, { skipped: new Set([0]) })).toBe(-1)
  })
})
