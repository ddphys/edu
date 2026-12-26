import { afterEach, describe, expect, it } from 'vitest'
import { forgetStarted, markStarted, wasStarted } from '../src/components/hwStarted.js'

// String store with the localStorage interface
function fakeStorage() {
  const map = new Map()
  return {
    get length() {
      return map.size
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original)
  else delete globalThis.localStorage
})

describe('Homework start flag', () => {
  it('persists per course and lesson', () => {
    globalThis.localStorage = fakeStorage()
    expect(wasStarted('demo', 'throw')).toBe(false)
    markStarted('demo', 'throw')
    expect(wasStarted('demo', 'throw')).toBe(true)
    expect(wasStarted('demo', 'incline')).toBe(false)
    expect(wasStarted('other', 'throw')).toBe(false)
  })

  it('clears only the selected course flags on progress reset', () => {
    globalThis.localStorage = fakeStorage()
    markStarted('demo', 'throw')
    markStarted('demo', 'incline')
    markStarted('demo-2', 'throw')
    localStorage.setItem('edu-progress-v2', '{}')
    forgetStarted('demo')
    expect(wasStarted('demo', 'throw')).toBe(false)
    expect(wasStarted('demo', 'incline')).toBe(false)
    expect(wasStarted('demo-2', 'throw')).toBe(true)
    expect(localStorage.getItem('edu-progress-v2')).toBe('{}')
  })

  it('handles missing storage and storage errors', () => {
    delete globalThis.localStorage
    expect(wasStarted('demo', 'throw')).toBe(false)
    expect(() => markStarted('demo', 'throw')).not.toThrow()
    expect(() => forgetStarted('demo')).not.toThrow()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError')
      },
    })
    expect(wasStarted('demo', 'throw')).toBe(false)
    expect(() => markStarted('demo', 'throw')).not.toThrow()
    expect(() => forgetStarted('demo')).not.toThrow()
  })
})
