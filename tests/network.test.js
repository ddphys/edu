import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLocalApi } from '../src/api/local.js'
import { memoryKv } from '../src/api/progress.js'
import { httpSource } from '../src/content/load.js'
import { sampleContent, sourceOf } from './helpers.js'

// Источник, у которого первые n запросов указанного метода обрываются, как при пропаже связи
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
          throw new Error('Не удалось загрузить: нет связи')
        }
        return source[method](...args)
      },
    },
  }
}

describe('восстановление после сетевой ошибки (P01)', () => {
  it('первый запрос ответов оборван — повторная отправка проходит без перезагрузки, зачёт однократный', async () => {
    const { source, calls } = flaky(sourceOf(sampleContent()), 'loadPrivate')
    const kv = memoryKv()
    const api = createLocalApi({ source, kv })

    await expect(api.submitAnswer('demo', 't1', ['8'])).rejects.toThrow(/нет связи/)
    // Сбой ничего не записал в прогресс
    expect((await api.getProgress()).courses.demo?.tasks?.t1).toBeUndefined()

    const ok = await api.submitAnswer('demo', 't1', ['8'])
    expect(ok.kind).toBe('correct')
    expect(ok.state.xp).toBe(20)
    expect(calls.count).toBe(2)

    // Ещё одна отправка того же ответа не начисляет XP второй раз
    const again = await api.submitAnswer('demo', 't1', ['8'])
    expect(again.kind).toBe('noop')
    const { tasks } = (await api.getProgress()).courses.demo
    expect(tasks.t1).toMatchObject({ status: 'correct', xp: 20, errors: 0 })
    const correct = (await api.getAttempts()).events.filter((e) => e.task === 't1' && e.kind === 'correct')
    expect(correct).toHaveLength(1)
  })

  it('две одновременные отправки после восстановления дают один зачёт', async () => {
    const { source } = flaky(sourceOf(sampleContent()), 'loadPrivate')
    const api = createLocalApi({ source, kv: memoryKv() })
    await expect(api.submitAnswer('demo', 't1', ['8'])).rejects.toThrow()
    const [a, b] = await Promise.all([api.submitAnswer('demo', 't1', ['8']), api.submitAnswer('demo', 't1', ['8'])])
    expect([a.kind, b.kind].sort()).toEqual(['correct', 'noop'])
    expect((await api.getProgress()).courses.demo.tasks.t1.xp).toBe(20)
  })

  it('неудачная предзагрузка урока (подсказки и разборы) не мешает следующему действию', async () => {
    const { source } = flaky(sourceOf(sampleContent()), 'loadPrivate')
    const api = createLocalApi({ source, kv: memoryKv() })
    await expect(api.getRevealed('demo', ['t1'])).rejects.toThrow()
    expect((await api.takeHint('demo', 't1')).kind).toBe('hint')
  })

  it('оборванный запрос индекса сайта не запоминается: следующий вызов загружает заново', async () => {
    const { source, calls } = flaky(sourceOf(sampleContent()), 'loadPublic')
    const api = createLocalApi({ source, kv: memoryKv() })
    await expect(api.getContent()).rejects.toThrow(/нет связи/)
    const content = await api.getContent()
    expect(content.courses.map((c) => c.id)).toEqual(['demo'])
    // Успешный результат запомнен
    await api.getContent()
    expect(calls.count).toBe(2)
  })

  it('пока индекс недоступен, тренажёр пишет попытки в журнал', async () => {
    const { source } = flaky(sourceOf(sampleContent()), 'loadPublic', 99)
    const api = createLocalApi({ source, kv: memoryKv() })
    await api.logAttempt({ course: 'trainer-friction', task: 1, kind: 'correct' })
    expect((await api.getAttempts()).events).toHaveLength(1)
  })
})

describe('загрузка каталога: сбой одного курса локален', () => {
  afterEach(() => vi.unstubAllGlobals())

  const respond = (body) => ({ ok: true, status: 200, json: async () => body })

  it('недоступный course.json не блокирует остальные курсы', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('site.json')) return respond({ title: 'Сайт', courses: ['a', 'b'] })
        if (url.includes('courses/a/')) return respond({ id: 'a', title: 'A', lessons: [] })
        throw new TypeError('Failed to fetch')
      }),
    )
    const { site, courses, failed } = await httpSource.loadPublic()
    expect(site.title).toBe('Сайт')
    expect(courses.map((c) => c.id)).toEqual(['a'])
    expect(failed).toEqual(['b'])
  })

  it('без сбоев поля failed нет', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) =>
        url.includes('site.json') ? respond({ courses: ['a'] }) : respond({ id: 'a', title: 'A', lessons: [] }),
      ),
    )
    expect(await httpSource.loadPublic()).not.toHaveProperty('failed')
  })

  it('недоступный индекс — понятная ошибка', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503 })))
    await expect(httpSource.loadPublic()).rejects.toThrow(/ошибка 503/)
  })
})
