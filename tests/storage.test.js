// Student progress write failures (D01) and two tabs (D02). See docs/review/BACKLOG.md.
import { describe, expect, it } from 'vitest'
import { KEY_ATTEMPTS } from '../src/api/attempts.js'
import { createLocalApi } from '../src/api/local.js'
import { KEY_V2, memoryKv, totalXp } from '../src/api/progress.js'
import { sampleContent, sourceOf } from './helpers.js'

// Simulate localStorage running out of space on demand.
function flakyKv() {
  const inner = memoryKv()
  const kv = { broken: false, data: inner.data, get: inner.get, set: (k, v) => (kv.broken ? false : inner.set(k, v)) }
  return kv
}

const content = sampleContent()
// Each tab has its own API instance over shared storage.
const tab = (kv) => createLocalApi({ source: sourceOf(content), kv, now: () => 1_000_000 })
const stored = (kv) => JSON.parse(kv.data[KEY_V2])
const events = (kv) => JSON.parse(kv.data[KEY_ATTEMPTS] ?? '{"events":[]}').events

describe('D01 reports failed writes accurately', () => {
  it('credits answers on initial write failure but flags storage and returns stored: false', async () => {
    const kv = flakyKv()
    kv.broken = true
    const api = tab(kv)
    const r = await api.submitAnswer('demo', 't1', ['8'])
    expect(r.kind).toBe('correct')
    expect(r.stored).toBe(false)
    expect(api.getStorage()).toEqual({ ok: false, failing: expect.arrayContaining(['progress', 'journal']) })
    // This tab still shows the answer.
    expect(totalXp(await api.getProgress())).toBe(20)
    // Reloading loses the answer as the earlier warning indicated.
    expect(totalXp(await tab(kv).getProgress())).toBe(0)
  })

  it('preserves the first successful write and saves the failed second write on retry', async () => {
    const kv = flakyKv()
    const api = tab(kv)
    const seen = []
    api.subscribeStorage((s) => seen.push(s.ok))
    expect((await api.submitAnswer('demo', 't1', ['8'])).stored).toBe(true)
    expect(api.getStorage().ok).toBe(true)

    kv.broken = true
    const r = await api.submitAnswer('demo', 't2', ['2', '34.6'])
    expect(r.kind).toBe('correct')
    expect(r.stored).toBe(false)
    expect(Object.keys(stored(kv).courses.demo.tasks)).toEqual(['t1'])
    // The tab keeps unsaved changes in memory while storage is unavailable.
    expect(Object.keys((await api.getProgress()).courses.demo.tasks).sort()).toEqual(['t1', 't2'])
    expect((await api.retrySave()).ok).toBe(false)

    kv.broken = false
    expect(await api.retrySave()).toEqual({ ok: true, failing: [] })
    expect(seen[0]).toBe(false)
    expect(seen.at(-1)).toBe(true)
    expect(Object.keys(stored(kv).courses.demo.tasks).sort()).toEqual(['t1', 't2'])
    expect(events(kv).map((e) => `${e.task}:${e.kind}`)).toEqual(['t1:correct', 't2:correct'])
  })

  it('avoids duplicate XP on retry and reload', async () => {
    const kv = flakyKv()
    const api = tab(kv)
    kv.broken = true
    await api.submitAnswer('demo', 't1', ['8'])
    kv.broken = false
    await api.retrySave()
    await api.retrySave()
    // Resubmitting the same answer has no effect and awards no XP.
    expect((await api.submitAnswer('demo', 't1', ['8'])).kind).toBe('noop')
    expect(totalXp(await tab(kv).getProgress())).toBe(20)
    expect(events(kv).filter((e) => e.kind === 'correct')).toHaveLength(1)
  })

  it('includes pending changes in downloadable backups', async () => {
    const kv = flakyKv()
    kv.broken = true
    const api = tab(kv)
    await api.submitAnswer('demo', 't1', ['8'])
    await api.answerQuiz('demo', 'l1', 0, 1)
    const copy = JSON.parse(await api.exportData())
    expect(copy.app).toBe('edu')
    expect(copy.progress.courses.demo.tasks.t1.xp).toBe(20)
    expect(copy.progress.courses.demo.quiz.l1[0]).toEqual({ choice: 1, ok: true })
    expect(copy.attempts.events.map((e) => e.kind)).toEqual(['correct'])
  })

  it('reports settings write failures too', async () => {
    const kv = flakyKv()
    kv.broken = true
    const api = tab(kv)
    await api.saveSettings({ hideXp: true })
    expect(api.getStorage().failing).toEqual(['settings'])
  })
})

describe('D02 preserves changes from both tabs', () => {
  it('retains answers to different problems in separate tabs', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    // Both tabs opened the lesson before any submission.
    await a.getProgress()
    await b.getProgress()
    await a.submitAnswer('demo', 't1', ['8'])
    await b.submitAnswer('demo', 't2', ['2', '34.6'])
    const after = await tab(kv).getProgress()
    expect(Object.keys(after.courses.demo.tasks).sort()).toEqual(['t1', 't2'])
    expect(totalXp(after)).toBe(totalXp(await a.getProgress()))
  })

  it('keeps a video answer from one tab and a problem answer from the other', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.getProgress()
    await b.getProgress()
    await a.answerQuiz('demo', 'l1', 0, 1)
    await b.submitAnswer('demo', 't1', ['8'])
    const after = stored(kv).courses.demo
    expect(after.quiz.l1[0]).toEqual({ choice: 1, ok: true })
    expect(after.tasks.t1.status).toBe('correct')
  })

  it('awards XP and logs success only once for the same problem in two tabs', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.getProgress()
    await b.getProgress()
    expect((await a.submitAnswer('demo', 't1', ['8'])).kind).toBe('correct')
    const second = await b.submitAnswer('demo', 't1', ['8'])
    expect(second.kind).toBe('noop')
    expect(second.state.status).toBe('correct')
    expect(second.revealed.solution).toBe('Solution $x = 8$')
    expect(totalXp(stored(kv))).toBe(20)
    expect(events(kv).filter((e) => e.kind === 'correct')).toHaveLength(1)
  })

  it('adds errors from both tabs', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.submitAnswer('demo', 't1', ['1'])
    await b.submitAnswer('demo', 't1', ['2'])
    expect(stored(kv).courses.demo.tasks.t1.errors).toBe(2)
    expect(events(kv).map((e) => e.input[0])).toEqual(['1', '2'])
  })

  it('prevents a stale snapshot from undoing a reset in another tab', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.submitAnswer('demo', 't1', ['8'])
    await b.getProgress() // b has a solved t1 in memory.
    await a.resetProgress('demo')
    // b answers a video question without knowing about the reset.
    await b.answerQuiz('demo', 'l1', 0, 1)
    const after = stored(kv).courses.demo
    expect(after.tasks).toEqual({})
    expect(after.quiz.l1[0]).toEqual({ choice: 1, ok: true })
    expect(totalXp(stored(kv))).toBe(0)
    // The second tab preserved the reset event.
    expect(events(kv).map((e) => e.kind)).toEqual(['correct', 'reset'])
  })

  it('keeps all log events from both tabs', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.getAttempts()
    await b.getAttempts()
    await a.logAttempt({ course: 'trainer-friction', task: '1', kind: 'wrong' })
    await b.logAttempt({ course: 'trainer-friction', task: '2', kind: 'correct' })
    expect(events(kv).map((e) => e.task)).toEqual(['1', '2'])
    expect((await a.getAttempts()).events).toHaveLength(2)
  })
})
