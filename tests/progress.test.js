import { describe, expect, it } from 'vitest'
import { createLocalApi } from '../src/api/local.js'
import { KEY_V1, KEY_V2, browserKv, memoryKv, migrateV1, readProgress, totalXp } from '../src/api/progress.js'
import { checkContentDir } from '../scripts/content-fs.js'
import { sourceOf } from './helpers.js'

// Legacy site save (edu-progress-v1) with solved problems in both formats,
// an unfinished problem and video question responses.
const OLD = {
  l1t1: { status: 'correct', errors: 1, lockUntil: 0, hintsUsed: 1, answers: ['8'], okParts: [true], xp: 5 },
  // Earliest format uses attempts instead of errors and a single answer string.
  l1t2: { status: 'correct', attempts: 3, hintsUsed: 0, answer: '-6', xp: 3 },
  l1t3: { status: 'pending', errors: 2, lockUntil: 0, hintsUsed: 1, answers: [], okParts: [], xp: 0 },
  // Earliest format for an unfinished problem with two wrong attempts
  l2t2: { status: 'pending', attempts: 2, hintsUsed: 0 },
  l2t1: { status: 'skipped', errors: 0, lockUntil: 0, hintsUsed: 0, answers: [''], okParts: [], xp: 0 },
  'quiz:l1': { 0: { choice: 2, ok: false, retried: true } },
}

describe('Legacy progress migration (edu-progress-v1 → v2)', () => {
  it('moves problems and video responses to the selected course unchanged', () => {
    const v2 = migrateV1(OLD, 'physics-olymp-10-11')
    expect(v2.version).toBe(2)
    const course = v2.courses['physics-olymp-10-11']
    expect(course.tasks).toEqual({ l1t1: OLD.l1t1, l1t2: OLD.l1t2, l1t3: OLD.l1t3, l2t1: OLD.l2t1, l2t2: OLD.l2t2 })
    expect(course.quiz).toEqual({ l1: OLD['quiz:l1'] })
    expect(totalXp(v2)).toBe(8)
  })

  it('returns empty progress for an empty or corrupt legacy save', () => {
    for (const bad of [null, undefined, [], 'string', 5]) expect(migrateV1(bad, 'c').courses).toEqual({})
    expect(migrateV1({ l1t1: null, x: 'junk' }, 'c').courses).toEqual({})
  })

  it('migrates once and keeps the old key as a backup', () => {
    const kv = memoryKv({ [KEY_V1]: JSON.stringify(OLD) })
    const first = readProgress(kv, 'physics-olymp-10-11')
    expect(first.courses['physics-olymp-10-11'].tasks.l1t1.xp).toBe(5)
    expect(kv.data[KEY_V1]).toBe(JSON.stringify(OLD))
    expect(JSON.parse(kv.data[KEY_V2])).toEqual(first)

    // An old tab changed the legacy key after migration. Prefer newer progress.
    kv.set(KEY_V1, JSON.stringify({ l1t1: { status: 'pending', xp: 0 } }))
    expect(readProgress(kv, 'physics-olymp-10-11')).toEqual(first)
  })

  it('recovers the old save if the new key is corrupt', () => {
    const kv = memoryKv({ [KEY_V1]: JSON.stringify(OLD), [KEY_V2]: '{invalid json' })
    expect(totalXp(readProgress(kv, 'c'))).toBe(8)
  })

  it('returns empty progress without writing to storage when no save exists', () => {
    const kv = memoryKv()
    expect(readProgress(kv, 'c')).toEqual({ version: 2, courses: {} })
    expect(kv.data).toEqual({})
  })

  it('keeps the page working when localStorage is unavailable', () => {
    const original = globalThis.localStorage
    globalThis.localStorage = {
      getItem() {
        throw new Error('access denied')
      },
      setItem() {
        throw new Error('out of space')
      },
    }
    try {
      expect(readProgress(browserKv, 'c')).toEqual({ version: 2, courses: {} })
      expect(() => browserKv.set('a', '1')).not.toThrow()
    } finally {
      globalThis.localStorage = original
    }
  })
})

describe('Legacy progress on a published course', () => {
  // Load real public/content data in a browser with only a legacy save.
  const { content } = checkContentDir()
  const open = () => {
    const kv = memoryKv({ [KEY_V1]: JSON.stringify(OLD) })
    return { kv, api: createLocalApi({ source: sourceOf(content), kv }) }
  }
  const COURSE = 'physics-olymp-10-11'

  it('preserves XP and problem statuses', async () => {
    const { api } = open()
    const progress = await api.getProgress()
    expect(totalXp(progress)).toBe(8)
    const tasks = progress.courses[COURSE].tasks
    expect(tasks.l1t1.status).toBe('correct')
    expect(tasks.l1t2.status).toBe('correct')
    expect(tasks.l2t1.status).toBe('skipped')
    expect(progress.courses[COURSE].quiz.l1[0]).toEqual({ choice: 2, ok: false, retried: true })
  })

  it('reveals answers and solutions for solved problems and a previously used hint for an unfinished problem', async () => {
    const { api } = open()
    const revealed = await api.getRevealed(COURSE, ['l1t1', 'l1t2', 'l1t3', 'l2t1', 'l3t1'])
    expect(revealed.l1t1.solution).toMatch(/Запишем формулу/)
    expect(revealed.l1t1.answer.parts).toEqual(['8'])
    expect(revealed.l1t2.answer.parts).toEqual(['-6'])
    expect(revealed.l1t3.hints).toHaveLength(1)
    expect(revealed.l1t3.solution).toBeNull()
    expect(revealed.l2t1.solution).toBeTruthy()
    expect(revealed.l3t1).toEqual({ hints: [], solution: null, answer: { parts: [null] } })
  })

  it('lets students finish a problem with prior errors and hints counted', async () => {
    const { api } = open()
    // l1t3 at level 1 starts at 5 XP. Two errors and a hint cost 1 XP each, leaving 2 XP.
    const r = await api.submitAnswer(COURSE, 'l1t3', ['25'])
    expect(r.state).toMatchObject({ status: 'correct', errors: 2, hintsUsed: 1, xp: 2 })
    expect(totalXp(await api.getProgress())).toBe(10)
  })

  it('preserves errors from early saves that used attempts instead of errors', async () => {
    const { api } = open()
    // l2t2 at level 1 starts at 5 XP. Two earlier errors cost 1 XP each, leaving 3 XP.
    const r = await api.submitAnswer(COURSE, 'l2t2', ['50'])
    expect(r.state).toMatchObject({ status: 'correct', errors: 2, xp: 3 })
    // The third error including legacy attempts triggers the cooldown.
    const other = open().api
    const wrong = await other.submitAnswer(COURSE, 'l2t2', ['1'])
    expect(wrong.state.errors).toBe(3)
    expect(wrong.state.lockUntil).toBeGreaterThan(0)
  })

  it('awards no repeat credit for a solved problem', async () => {
    const { api } = open()
    expect((await api.submitAnswer(COURSE, 'l1t1', ['8'])).kind).toBe('noop')
    expect(totalXp(await api.getProgress())).toBe(8)
  })
})
