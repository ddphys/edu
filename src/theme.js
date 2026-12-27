// Follow the device theme by default. The header button overrides it.
// Persist the choice under edu-theme and set <html data-theme>.
// The palette comes from styles.css, admin.css and ege.css.
// The inline script in index.html sets the attribute before paint to prevent flashing.
import { useSyncExternalStore } from 'react'

const KEY = 'edu-theme'
const EVENT = 'edu-theme-change'

const media = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null)
const deviceTheme = () => (media()?.matches ? 'dark' : 'light')

function savedTheme() {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export const currentTheme = () => savedTheme() ?? deviceTheme()

function apply() {
  document.documentElement.dataset.theme = currentTheme()
}

// Clear the override if the selected theme matches the device.
// This restores automatic changes such as switching to dark mode at night.
export function chooseTheme(theme) {
  try {
    if (theme === deviceTheme()) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, theme)
  } catch {
    /* Without storage, the theme lasts until reload. */
    document.documentElement.dataset.theme = theme
    window.dispatchEvent(new Event(EVENT))
    return
  }
  apply()
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(onChange) {
  const update = () => {
    apply()
    onChange()
  }
  // Watch for theme changes on the device or in another tab.
  media()?.addEventListener('change', update)
  window.addEventListener('storage', update)
  window.addEventListener(EVENT, onChange)
  return () => {
    media()?.removeEventListener('change', update)
    window.removeEventListener('storage', update)
    window.removeEventListener(EVENT, onChange)
  }
}

// Current theme on screen, either 'light' or 'dark'.
export const useTheme = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme ?? 'light')
