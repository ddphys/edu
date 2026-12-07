import { describe, expect, it } from 'vitest'
import { KEY_ATTEMPTS } from '../src/api/attempts.js'
import { createLocalApi } from '../src/api/local.js'
import { KEY_V2, memoryKv } from '../src/api/progress.js'
import { KEY_SETTINGS, readSettings } from '../src/api/settings.js'
import { sampleContent, sourceOf } from './helpers.js'

function setup(initialKv = {}) {
  const kv = memoryKv(initialKv)
  const clock = { now: 1_000_000 }
  const api = createLocalApi({ source: sourceOf(sampleContent()), kv, now: () => clock.now })
  return { api, kv, clock }
}

describe('настройки ученика (getSettings / saveSettings)', () => {
  it('по умолчанию hideXp выключен', async () => {
    const { api } = setup()
    expect(await api.getSettings()).toEqual({ hideXp: false })
  })

  it('сохраняет настройку в kv и читает её после «перезагрузки»', async () => {
    const { api, kv } = setup()
    expect(await api.saveSettings({ hideXp: true })).toEqual({ hideXp: true })
    expect(JSON.parse(kv.data[KEY_SETTINGS])).toEqual({ hideXp: true })

    // Новый экземпляр api поверх того же хранилища
    const reloaded = createLocalApi({ source: sourceOf(sampleContent()), kv })
    expect(await reloaded.getSettings()).toEqual({ hideXp: true })

    // Пустой патч и лишние поля не ломают сохранённое значение
    expect(await reloaded.saveSettings({ extra: 123 })).toEqual({ hideXp: true })
    expect(await reloaded.saveSettings({ hideXp: false })).toEqual({ hideXp: false })
    expect(JSON.parse(kv.data[KEY_SETTINGS])).toEqual({ hideXp: false })
  })

  it('повреждённое или пустое значение в хранилище даёт настройки по умолчанию', async () => {
    for (const raw of ['', '{сломано', 'null', '[]', '42', '{"hideXp":"yes"}']) {
      const kv = memoryKv({ [KEY_SETTINGS]: raw })
      expect(readSettings(kv)).toEqual({ hideXp: false })
      const api = createLocalApi({ source: sourceOf(sampleContent()), kv })
      expect(await api.getSettings()).toEqual({ hideXp: false })
    }
  })

  it('сброс прогресса курса и всего прогресса не меняет настройки', async () => {
    const { api, kv } = setup()
    await api.saveSettings({ hideXp: true })
    await api.submitAnswer('demo', 't1', ['8'])

    await api.resetProgress('demo')
    expect(await api.getSettings()).toEqual({ hideXp: true })
    expect(JSON.parse(kv.data[KEY_SETTINGS])).toEqual({ hideXp: true })

    await api.resetProgress()
    expect(await api.getSettings()).toEqual({ hideXp: true })
  })

  it('при hideXp: true прогресс, начисление XP и журнал попыток совпадают байт в байт', async () => {
    async function runScenario(hideXp) {
      const { api, kv, clock } = setup()
      if (hideXp) await api.saveSettings({ hideXp: true })
      const wrong = await api.submitAnswer('demo', 't1', ['7'], { ms: 1500 })
      clock.now += 2000
      const hint = await api.takeHint('demo', 't1', { ms: 800 })
      clock.now += 3000
      const ok = await api.submitAnswer('demo', 't1', ['8'], { ms: 2100 })
      clock.now += 1000
      const skipped = await api.skipTask('demo', 't2', { ms: 500 })
      return { wrong, hint, ok, skipped, progressRaw: kv.data[KEY_V2], attemptsRaw: kv.data[KEY_ATTEMPTS] }
    }

    const visible = await runScenario(false)
    const hidden = await runScenario(true)

    expect(hidden.wrong).toEqual(visible.wrong)
    expect(hidden.hint).toEqual(visible.hint)
    expect(hidden.ok).toEqual(visible.ok)
    expect(hidden.ok.state.xp).toBe(20 - 4 - 5)
    expect(hidden.skipped).toEqual(visible.skipped)
    expect(hidden.progressRaw).toBe(visible.progressRaw)
    expect(hidden.attemptsRaw).toBe(visible.attemptsRaw)
  })
})
