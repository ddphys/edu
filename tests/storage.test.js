// Сохранение прогресса ученика: отказ записи (D01) и две вкладки (D02), docs/review/BACKLOG.md
import { describe, expect, it } from 'vitest'
import { KEY_ATTEMPTS } from '../src/api/attempts.js'
import { createLocalApi } from '../src/api/local.js'
import { KEY_V2, memoryKv, totalXp } from '../src/api/progress.js'
import { sampleContent, sourceOf } from './helpers.js'

// Хранилище, которое по команде отказывает в записи (как localStorage без места)
function flakyKv() {
  const inner = memoryKv()
  const kv = { broken: false, data: inner.data, get: inner.get, set: (k, v) => (kv.broken ? false : inner.set(k, v)) }
  return kv
}

const content = sampleContent()
// Каждая «вкладка» — отдельный api над общим хранилищем, как две вкладки над одним localStorage
const tab = (kv) => createLocalApi({ source: sourceOf(content), kv, now: () => 1_000_000 })
const stored = (kv) => JSON.parse(kv.data[KEY_V2])
const events = (kv) => JSON.parse(kv.data[KEY_ATTEMPTS] ?? '{"events":[]}').events

describe('D01: отказ записи не выдаётся за сохранение', () => {
  it('отказ с самого начала: ответ засчитан, но stored: false и хранилище помечено', async () => {
    const kv = flakyKv()
    kv.broken = true
    const api = tab(kv)
    const r = await api.submitAnswer('demo', 't1', ['8'])
    expect(r.kind).toBe('correct')
    expect(r.stored).toBe(false)
    expect(api.getStorage()).toEqual({ ok: false, failing: expect.arrayContaining(['progress', 'journal']) })
    // В этой вкладке ответ виден
    expect(totalXp(await api.getProgress())).toBe(20)
    // А после «перезагрузки» его нет — и вкладка честно сказала об этом выше
    expect(totalXp(await tab(kv).getProgress())).toBe(0)
  })

  it('отказ после первого успеха: первое сохранено, второе нет; повтор записывает', async () => {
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
    // Пока хранилище не работает, незаписанное не теряется в памяти вкладки
    expect(Object.keys((await api.getProgress()).courses.demo.tasks).sort()).toEqual(['t1', 't2'])
    expect((await api.retrySave()).ok).toBe(false)

    kv.broken = false
    expect(await api.retrySave()).toEqual({ ok: true, failing: [] })
    expect(seen[0]).toBe(false)
    expect(seen.at(-1)).toBe(true)
    expect(Object.keys(stored(kv).courses.demo.tasks).sort()).toEqual(['t1', 't2'])
    expect(events(kv).map((e) => `${e.task}:${e.kind}`)).toEqual(['t1:correct', 't2:correct'])
  })

  it('повтор и перезагрузка не удваивают XP', async () => {
    const kv = flakyKv()
    const api = tab(kv)
    kv.broken = true
    await api.submitAnswer('demo', 't1', ['8'])
    kv.broken = false
    await api.retrySave()
    await api.retrySave()
    // Повторная отправка того же ответа — noop, опыт не начисляется
    expect((await api.submitAnswer('demo', 't1', ['8'])).kind).toBe('noop')
    expect(totalXp(await tab(kv).getProgress())).toBe(20)
    expect(events(kv).filter((e) => e.kind === 'correct')).toHaveLength(1)
  })

  it('копия для скачивания содержит и незаписанное', async () => {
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

  it('настройки: отказ записи тоже виден', async () => {
    const kv = flakyKv()
    kv.broken = true
    const api = tab(kv)
    await api.saveSettings({ hideXp: true })
    expect(api.getStorage().failing).toEqual(['settings'])
  })
})

describe('D02: вторая вкладка не затирает первую', () => {
  it('разные задачи в двух вкладках остаются обе', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    // Обе вкладки открыли урок до ответа
    await a.getProgress()
    await b.getProgress()
    await a.submitAnswer('demo', 't1', ['8'])
    await b.submitAnswer('demo', 't2', ['2', '34.6'])
    const after = await tab(kv).getProgress()
    expect(Object.keys(after.courses.demo.tasks).sort()).toEqual(['t1', 't2'])
    expect(totalXp(after)).toBe(totalXp(await a.getProgress()))
  })

  it('ответ на видео в одной вкладке и задача в другой', async () => {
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

  it('одна задача в двух вкладках: опыт и событие «верно» один раз', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.getProgress()
    await b.getProgress()
    expect((await a.submitAnswer('demo', 't1', ['8'])).kind).toBe('correct')
    const second = await b.submitAnswer('demo', 't1', ['8'])
    expect(second.kind).toBe('noop')
    expect(second.state.status).toBe('correct')
    expect(second.revealed.solution).toBe('Разбор $x = 8$')
    expect(totalXp(stored(kv))).toBe(20)
    expect(events(kv).filter((e) => e.kind === 'correct')).toHaveLength(1)
  })

  it('ошибки из обеих вкладок суммируются, а не перезаписываются', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.submitAnswer('demo', 't1', ['1'])
    await b.submitAnswer('demo', 't1', ['2'])
    expect(stored(kv).courses.demo.tasks.t1.errors).toBe(2)
    expect(events(kv).map((e) => e.input[0])).toEqual(['1', '2'])
  })

  it('сброс в одной вкладке не воскрешается старым снимком другой', async () => {
    const kv = memoryKv()
    const a = tab(kv)
    const b = tab(kv)
    await a.submitAnswer('demo', 't1', ['8'])
    await b.getProgress() // у b в памяти решённая t1
    await a.resetProgress('demo')
    // b ничего не знает о сбросе и отвечает на вопрос к видео
    await b.answerQuiz('demo', 'l1', 0, 1)
    const after = stored(kv).courses.demo
    expect(after.tasks).toEqual({})
    expect(after.quiz.l1[0]).toEqual({ choice: 1, ok: true })
    expect(totalXp(stored(kv))).toBe(0)
    // Отметка о сбросе в журнале не потерялась из-за второй вкладки
    expect(events(kv).map((e) => e.kind)).toEqual(['correct', 'reset'])
  })

  it('журнал из двух вкладок не теряет событий', async () => {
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
