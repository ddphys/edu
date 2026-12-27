// Apply shared hint, answer and skip rules to all task types. Pure functions take the full task
// with answers and its state, then return the new state. The browser runs them via local.js now. A
// future server will reuse them.
import { calcXp, cooldownAfter, normalizeState } from '../lib.js'
import { typeOf } from '../types/index.js'

export const isDone = (state) => (state?.status ?? 'pending') !== 'pending'
export const normalize = normalizeState

// Reveal requested hints. Show the solution and correct answers only after completion.
export function revealedFor(task, state) {
  const s = normalize(state)
  const done = isDone(s)
  return {
    hints: (task.hints ?? []).slice(0, s.hintsUsed),
    solution: done ? (task.solution ?? null) : null,
    answer: typeOf(task)?.reveal(task, s, done) ?? null,
  }
}

export function applyHint(task, state) {
  const s = normalize(state)
  if (isDone(s) || s.hintsUsed >= (task.hints ?? []).length) return { kind: 'noop', state: s }
  return { kind: 'hint', state: { ...s, hintsUsed: s.hintsUsed + 1 } }
}

// Return noop for a completed task or locked during a cooldown. Use invalid for unparseable input
// (message, no XP penalty). Return correct with XP in state.xp or wrong with feedback in note and
// the reward reduction in xpLost.
export function applySubmit(course, task, state, input, now) {
  const s = normalize(state)
  if (isDone(s)) return { kind: 'noop', state: s }
  if ((s.lockUntil || 0) > now) return { kind: 'locked', state: s }

  const type = typeOf(task)
  const result = type.check(task, input, s)
  if (result.invalid) return { kind: 'invalid', message: result.invalid, state: s }

  const errors = s.errors
  const potential = calcXp(task, course, s.hintsUsed, errors)
  if (result.correct)
    return { kind: 'correct', state: { ...s, ...result.patch, status: 'correct', errors, xp: potential, lockUntil: 0 } }

  const nextErrors = errors + 1
  const pause = cooldownAfter(nextErrors, course)
  return {
    kind: 'wrong',
    note: result.note ?? 'Неверно',
    xpLost: potential - calcXp(task, course, s.hintsUsed, nextErrors),
    state: { ...s, ...result.patch, errors: nextErrors, lockUntil: pause ? now + pause : 0 },
  }
}

// Skipping reveals the answer and solution and awards zero XP.
export function applySkip(task, state) {
  const s = normalize(state)
  if (isDone(s)) return { kind: 'noop', state: s }
  return { kind: 'skipped', state: { ...s, ...typeOf(task).onSkip(task, s), status: 'skipped', xp: 0, lockUntil: 0 } }
}

// Answer an in-video question. saved holds its previous record.
export function applyQuizAnswer(question, saved, choice, { retry = false } = {}) {
  const ok = choice === question.correct
  return retry ? { choice, ok, retried: true } : { ...saved, choice, ok }
}
