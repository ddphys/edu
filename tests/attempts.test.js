import { describe, expect, it } from 'vitest'
import { KEY_ATTEMPTS, MAX_EVENTS, addEvent, emptyJournal, readJournal, summarize } from '../src/api/attempts.js'
import { createLocalApi } from '../src/api/local.js'
import { memoryKv } from '../src/api/progress.js'
import { sampleContent, sourceOf } from './helpers.js'

function setup() {
  const kv = memoryKv()
  const clock = { now: 1_000_000 }
  const api = createLocalApi({ source: sourceOf(sampleContent()), kv, now: () => clock.now })
  return { api, kv, clock }
}

describe('attempt log', () => {
  it('records actual wrong answers, time and hints', async () => {
    const { api, kv, clock } = setup()
    await api.submitAnswer('demo', 't1', ['-8'], { ms: 41_000 })
    clock.now += 60_000
    await api.takeHint('demo', 't1', { ms: 5_000 })
    await api.submitAnswer('demo', 't1', ['8'], { ms: 12_300.6 })

    const { events } = await api.getAttempts()
    expect(events).toEqual([
      { at: 1_000_000, course: 'demo', task: 't1', kind: 'wrong', input: ['-8'], ms: 41_000, hints: 0, errors: 1 },
      { at: 1_060_000, course: 'demo', task: 't1', kind: 'hint', ms: 5_000, hints: 1, errors: 1 },
      { at: 1_060_000, course: 'demo', task: 't1', kind: 'correct', input: ['8'], ms: 12_301, hints: 1, errors: 1 },
    ])
    // Stored events survive page reloads.
    expect(readJournal(kv).events).toHaveLength(3)
  })

  it('records unparseable input without counting an error', async () => {
    const { api } = setup()
    const r = await api.submitAnswer('demo', 't1', ['8 м/с'])
    expect(r.kind).toBe('invalid')
    const { events } = await api.getAttempts()
    expect(events).toEqual([{ at: 1_000_000, course: 'demo', task: 't1', kind: 'invalid', input: ['8 м/с'], hints: 0, errors: 0 }])
  })

  it('logs giving up and ignores further actions on a completed problem', async () => {
    const { api } = setup()
    await api.skipTask('demo', 't1', { ms: 900 })
    await api.submitAnswer('demo', 't1', ['8'])
    await api.takeHint('demo', 't1')
    const { events } = await api.getAttempts()
    expect(events.map((e) => e.kind)).toEqual(['skip'])
  })

  it('leaves grading and progress unchanged', async () => {
    const { api } = setup()
    const r = await api.submitAnswer('demo', 't1', ['7'], { ms: 1 })
    expect(r.state).not.toHaveProperty('ms')
    expect(JSON.stringify(await api.getProgress())).not.toMatch(/"input"|"events"/)
  })

  it('logs a progress reset while preserving prior events', async () => {
    const { api } = setup()
    await api.submitAnswer('demo', 't1', ['7'])
    await api.resetProgress('demo')
    const { events } = await api.getAttempts()
    expect(events.map((e) => e.kind)).toEqual(['wrong', 'reset'])
    expect(events[1]).toEqual({ at: 1_000_000, course: 'demo', kind: 'reset' })
  })

  it('starts a new log after corruption', async () => {
    const { api, kv } = setup()
    kv.set(KEY_ATTEMPTS, '{invalid json')
    await api.submitAnswer('demo', 't1', ['7'])
    expect((await api.getAttempts()).events).toHaveLength(1)
  })
})

describe('addEvent', () => {
  it('limits long input and implausible durations and evicts older events', () => {
    const journal = emptyJournal()
    addEvent(journal, { at: 1, course: 'c', task: 't', kind: 'wrong', input: ['x'.repeat(500)], ms: 9e9 })
    expect(journal.events[0].input[0]).toHaveLength(120)
    expect(journal.events[0].ms).toBe(60 * 60 * 1000)
    addEvent(journal, { at: 2, course: 'c', task: 't', kind: 'wrong', input: [1, 2], ms: -5 })
    expect(journal.events[1]).toEqual({ at: 2, course: 'c', task: 't', kind: 'wrong', input: [1, 2] })

    for (let i = 0; i < MAX_EVENTS + 10; i++) addEvent(journal, { at: 10 + i, course: 'c', task: 't', kind: 'hint' })
    expect(journal.events).toHaveLength(MAX_EVENTS)
    expect(journal.events.at(-1).at).toBe(10 + MAX_EVENTS + 9)
  })
})

describe('summarize by problem', () => {
  it('groups wrong answers, hints and time by problem and omits error-free problems', async () => {
    const { api, clock } = setup()
    await api.submitAnswer('demo', 't1', ['-8'], { ms: 40_000 })
    await api.submitAnswer('demo', 't1', ['80'], { ms: 20_000 })
    await api.takeHint('demo', 't1', { ms: 1_000 })
    clock.now += 5_000
    await api.submitAnswer('demo', 't1', ['8'], { ms: 9_000 })
    await api.submitAnswer('demo', 't2', ['2', '34,6'], { ms: 30_000 })

    expect(summarize(await api.getAttempts(), 'demo')).toEqual({
      t1: { wrong: [['-8'], ['80']], invalid: [], hints: 1, skipped: false, solved: true, ms: 70_000, lastAt: 1_005_000 },
    })
    expect(summarize(await api.getAttempts(), 'other')).toEqual({})
  })

  it('counts from the latest progress reset', async () => {
    const { api } = setup()
    await api.submitAnswer('demo', 't1', ['7'])
    await api.resetProgress('demo')
    expect(summarize(await api.getAttempts(), 'demo')).toEqual({})
    await api.skipTask('demo', 't1')
    expect(summarize(await api.getAttempts(), 'demo').t1).toMatchObject({ wrong: [], skipped: true, solved: false })
  })
})
