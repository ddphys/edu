// Настройки ученика. Сейчас лежат в браузере (ключ edu-settings-v1),
// с сервером переедут в профиль без переделки страниц.

export const KEY_SETTINGS = 'edu-settings-v1'

export const defaultSettings = () => ({ hideXp: false })

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// Приводит объект настроек к известным полям и типам; неизвестные поля отбрасывает.
export function normalizeSettings(raw) {
  const base = defaultSettings()
  if (!isObject(raw)) return base
  return {
    hideXp: typeof raw.hideXp === 'boolean' ? raw.hideXp : base.hideXp,
  }
}

export function readSettings(kv) {
  try {
    return normalizeSettings(JSON.parse(kv.get(KEY_SETTINGS)))
  } catch {
    /* настроек нет или запись повреждена — значения по умолчанию */
    return defaultSettings()
  }
}

// false — хранилище отказало в записи
export function writeSettings(kv, settings) {
  return kv.set(KEY_SETTINGS, JSON.stringify(normalizeSettings(settings)))
}
