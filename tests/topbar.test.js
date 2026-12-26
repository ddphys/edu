import { describe, expect, it } from 'vitest'
import { DOWN, UP, createTracker } from '../src/topbarHide.js'

// A 73 px header and 3000 px scroll range match homework on a 390 × 844 phone.
const page = { top: 73, max: 3000 }

// Follow the scroll path and return the state at each point.
function walk(tracker, points) {
  return points.map((y) => tracker.step(y, page))
}

describe('Mobile header visibility (U01)', () => {
  it('starts with thresholds of 24 px down and 10 px up', () => {
    expect([DOWN, UP]).toEqual([24, 10])
  })

  it('hides after scrolling 280 px down from the top', () => {
    const t = createTracker()
    expect(walk(t, [0, 40, 80, 120, 200, 280]).at(-1)).toBe(true)
  })

  it('stays visible at the top and counts downward travel from the header bottom', () => {
    const t = createTracker()
    // The first 73 px count as the top. Another 20 px falls below the threshold.
    expect(walk(t, [0, 50, 73, 93])).toEqual([false, false, false, false])
    expect(t.step(97, page)).toBe(true)
  })

  it('ignores ±2 px jitter in either direction', () => {
    const hidden = createTracker()
    walk(hidden, [0, 300, 1500])
    expect(walk(hidden, [1502, 1500, 1502, 1500, 1498, 1500, 1498]).every(Boolean)).toBe(true)

    const shown = createTracker()
    walk(shown, [0, 300, 1500, 1480])
    expect(shown.hidden).toBe(false)
    expect(walk(shown, [1482, 1480, 1482, 1480, 1482]).some(Boolean)).toBe(false)
  })

  it('shows after 12–18 px upward travel following jitter', () => {
    for (const up of [12, 15, 18]) {
      const t = createTracker()
      walk(t, [0, 300, 1500, 1502, 1500, 1502])
      expect(t.step(1502 - up, page)).toBe(false)
    }
  })

  it('stays hidden after 9 px up and returns on the next pixel', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500])
    expect(t.step(1491, page)).toBe(true)
    expect(t.step(1490, page)).toBe(false)
  })

  it('needs another 24 px down to hide after returning', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500, 1480])
    expect(t.step(1500, page)).toBe(false)
    expect(t.step(1504, page)).toBe(true)
  })

  it('shows on iOS overscroll at the top and stays unchanged at the bottom', () => {
    const top = createTracker()
    walk(top, [0, 300])
    expect(top.step(-40, page)).toBe(false)

    const bottom = createTracker()
    walk(bottom, [0, 300, 2990, 3000])
    expect(walk(bottom, [3040, 3060, 3020, 3000]).every(Boolean)).toBe(true)
  })

  it('preserves visibility and resets distance during programmatic scrolling (hold)', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500])
    // Jumping to a problem higher up keeps the header hidden.
    t.hold(600)
    expect(t.hidden).toBe(true)
    // Count from the new position. Moving 9 px up is still insufficient.
    expect(t.step(591, page)).toBe(true)
    expect(t.step(590, page)).toBe(false)

    // A visible header stays visible after a programmatic jump down.
    const s = createTracker()
    walk(s, [0, 90])
    s.hold(2000)
    expect(s.step(2020, page)).toBe(false)
  })

  it('restores the header with show when switching to desktop width', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500])
    t.show(1500)
    expect(t.hidden).toBe(false)
  })
})
