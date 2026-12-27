// Keep student settings in edu-settings-v1 until a server profile replaces browser storage. Pages
// need no changes.

export const KEY_SETTINGS = 'edu-settings-v1'

export const defaultSettings = () => ({ hideXp: false })

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// Normalize known fields and types. Discard unknown fields.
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
    /* Use defaults for missing or corrupt settings. */
    return defaultSettings()
  }
}

// Return false on write failure.
export function writeSettings(kv, settings) {
  return kv.set(KEY_SETTINGS, JSON.stringify(normalizeSettings(settings)))
}
