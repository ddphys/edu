import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLocalApi } from '../src/api/local.js'
import { memoryKv } from '../src/api/progress.js'
import { httpSource } from '../src/content/load.js'
import { sampleContent, sourceOf } from './helpers.js'

// Simulate a lost connection by dropping the first n calls to the selected method.
function flaky(source, method, n = 1) {
  let left = n
  const calls = { count: 0 }
  return {
    calls,
    source: {
      ...source,
      [method]: async (...args) => {
        calls.count++
        if (left > 0) {
          left--
          throw new Error('Could not load data while offline')
        }
        return source[method](...args)
      },
    },
  }
}

describe('Network recovery (P01)', () => {
  it('retries a failed answer request without reloading and awards credit once', async () => {
    const { source, calls } = flaky(sourceOf(sampleContent()), 'loadPrivate')
    const kv = memoryKv()
    const api = createLocalApi({ source, kv })

    await expect(api.submitAnswer('demo', 't1', ['8'])).rejects.toThrow(/offline/)
    // The failed request left progress unchanged.
    expect((await api.getProgress()).courses.demo?.tasks?.t1).toBeUndefined()

    const ok = await api.submitAnswer('demo', 't1', ['8'])
    expect(ok.kind).toBe('correct')
    expect(ok.state.xp).toBe(20)
    expect(calls.count).toBe(2)

    // Submitting the same answer again awards no extra XP.
    const again = await api.submitAnswer('demo', 't1', ['8'])
    expect(again.kind).toBe('noop')
    const { tasks } = (await api.getProgress()).courses.demo
    expect(tasks.t1).toMatchObject({ status: 'correct', xp: 20, errors: 0 })
    const correct = (await api.getAttempts()).events.filter((e) => e.task === 't1' && e.kind === 'correct')
    expect(correct).toHaveLength(1)
  })

  it('awards credit once for concurrent submissions after recovery', async () => {
    const { source } = flaky(sourceOf(sampleContent()), 'loadPrivate')
    const api = createLocalApi({ source, kv: memoryKv() })
    await expect(api.submitAnswer('demo', 't1', ['8'])).rejects.toThrow()
    const [a, b] = await Promise.all([api.submitAnswer('demo', 't1', ['8']), api.submitAnswer('demo', 't1', ['8'])])
    expect([a.kind, b.kind].sort()).toEqual(['correct', 'noop'])
    expect((await api.getProgress()).courses.demo.tasks.t1.xp).toBe(20)
  })

  it('allows the next action after failing to preload lesson hints and solutions', async () => {
    const { source } = flaky(sourceOf(sampleContent()), 'loadPrivate')
    const api = createLocalApi({ source, kv: memoryKv() })
    await expect(api.getRevealed('demo', ['t1'])).rejects.toThrow()
    expect((await api.takeHint('demo', 't1')).kind).toBe('hint')
  })

  it('retries a failed site index request on the next call', async () => {
    const { source, calls } = flaky(sourceOf(sampleContent()), 'loadPublic')
    const api = createLocalApi({ source, kv: memoryKv() })
    await expect(api.getContent()).rejects.toThrow(/offline/)
    const content = await api.getContent()
    expect(content.courses.map((c) => c.id)).toEqual(['demo'])
    // The successful response is cached.
    await api.getContent()
    expect(calls.count).toBe(2)
  })

  it('logs trainer attempts while the index is unavailable', async () => {
    const { source } = flaky(sourceOf(sampleContent()), 'loadPublic', 99)
    const api = createLocalApi({ source, kv: memoryKv() })
    await api.logAttempt({ course: 'trainer-friction', task: 1, kind: 'correct' })
    expect((await api.getAttempts()).events).toHaveLength(1)
  })
})

describe('Catalog loading isolates course failures', () => {
  afterEach(() => vi.unstubAllGlobals())

  const respond = (body) => ({ ok: true, status: 200, json: async () => body })

  it('loads other courses when one course.json is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('site.json')) return respond({ title: 'Site', courses: ['a', 'b'] })
        if (url.includes('courses/a/')) return respond({ id: 'a', title: 'A', lessons: [] })
        throw new TypeError('Failed to fetch')
      }),
    )
    const { site, courses, failed } = await httpSource.loadPublic()
    expect(site.title).toBe('Site')
    expect(courses.map((c) => c.id)).toEqual(['a'])
    expect(failed).toEqual(['b'])
  })

  it('omits failed when all requests succeed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) =>
        url.includes('site.json') ? respond({ courses: ['a'] }) : respond({ id: 'a', title: 'A', lessons: [] }),
      ),
    )
    expect(await httpSource.loadPublic()).not.toHaveProperty('failed')
  })

  it('reports a clear error for an unavailable index', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503 })))
    await expect(httpSource.loadPublic()).rejects.toThrow(/ошибка 503/)
  })
})
