import { describe, expect, it } from 'vitest'
import { findDueQuiz } from '../src/lib.js'

const quiz = [{ time: 10 }, { time: 60 }]

describe('findDueQuiz video question timing', () => {
  it('triggers when normal playback crosses the timestamp', () => {
    expect(findDueQuiz(quiz, 9.0, 9.8)).toBe(-1)
    expect(findDueQuiz(quiz, 9.8, 10.2)).toBe(0)
    expect(findDueQuiz(quiz, 10.2, 10.7)).toBe(-1)
  })

  it('uses [q.time, q.time + 2) for the first timestamp after loading', () => {
    expect(findDueQuiz(quiz, null, 9.9)).toBe(-1)
    expect(findDueQuiz(quiz, null, 10)).toBe(0)
    expect(findDueQuiz(quiz, null, 11.9)).toBe(0)
    expect(findDueQuiz(quiz, null, 12)).toBe(-1)
  })

  it('catches questions at 2× speed with timestamp gaps up to 5 seconds', () => {
    // A 4-second step skips [60, 62) but still triggers the question.
    expect(findDueQuiz(quiz, 58.5, 62.5)).toBe(1)
    expect(findDueQuiz(quiz, 59, 64)).toBe(1)
    // A gap over 5 seconds counts as seeking.
    expect(findDueQuiz(quiz, 59, 64.1)).toBe(-1)
  })

  it('skips the question on a 30-second forward seek', () => {
    expect(findDueQuiz(quiz, 40, 70)).toBe(-1)
  })

  it('does not trigger on the backward seek itself', () => {
    expect(findDueQuiz(quiz, 65, 60.5)).toBe(-1)
    expect(findDueQuiz(quiz, 65, 55)).toBe(-1)
    expect(findDueQuiz(quiz, 10, 10)).toBe(-1)
  })

  it('triggers again during normal playback after rewinding', () => {
    expect(findDueQuiz(quiz, 9.5, 10.3)).toBe(0)
  })

  it('skips questions already answered or skipped', () => {
    expect(findDueQuiz(quiz, 9.5, 10.3, { quizState: { 0: { choice: 1, ok: true } } })).toBe(-1)
    expect(findDueQuiz(quiz, 9.5, 10.3, { skipped: new Set([0]) })).toBe(-1)
  })
})
