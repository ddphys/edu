// On phones, scrolling down hides the header. A short upward scroll restores it.
// Keep it visible at the top, on desktop, with menus open and while the header has focus.
// Ignore automatic scrolls from problem navigation, input focus,
// the on-screen keyboard or device rotation.
// See U01 and its test matrix in docs/review/BACKLOG.md.
import { useEffect, useState } from 'react'

// Match the mobile header breakpoint in styles.css.
export const MOBILE = '(max-width: 700px)'
// Initial pixel thresholds for hiding on downward scroll and restoring on upward scroll.
export const DOWN = 24
export const UP = 10

// Browser-independent logic tested in tests/topbar.test.js.
// step(y, { top, max }) takes the page offset, header height and
// maximum scroll offset. It returns whether the header is hidden.
export function createTracker({ down = DOWN, up = UP } = {}) {
  let last = null
  let dir = 0
  let run = 0
  let hidden = false
  return {
    step(y, { top = 0, max = Infinity } = {}) {
      // Ignore iOS overscroll past either boundary.
      const at = Math.min(Math.max(y, 0), Math.max(max, 0))
      if (at <= top) {
        // Always show the header at the top. Measure downward travel from its lower edge.
        last = top
        dir = 0
        run = 0
        hidden = false
        return hidden
      }
      if (last === null) last = at
      const d = at - last
      last = at
      if (d === 0) return hidden
      const s = Math.sign(d)
      // Reset accumulated travel on direction changes so ±2 px jitter stays below the thresholds.
      if (s !== dir) {
        dir = s
        run = 0
      }
      run += Math.abs(d)
      if (dir > 0 && !hidden && run >= down) hidden = true
      else if (dir < 0 && hidden && run >= up) hidden = false
      return hidden
    },
    // Record position without changing visibility. Restart tracking after an automatic scroll.
    hold(y) {
      last = y
      dir = 0
      run = 0
    },
    show(y) {
      last = y
      dir = 0
      run = 0
      hidden = false
    },
    get hidden() {
      return hidden
    },
  }
}

// Ignore scrolls during the quiet period after a programmatic move.
// Each frame briefly extends the period until smooth scrolling ends.
// Cap it so the header still responds if the student starts scrolling immediately.
let quietUntil = 0
let quietCap = 0
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

// Call before scrollIntoView, scrollBy or programmatic problem navigation.
export function holdTopbar(ms = 1000) {
  const t = now()
  quietUntil = Math.max(quietUntil, t + ms)
  quietCap = Math.max(quietCap, t + ms + 1000)
}

const isField = (el) => el?.matches?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')

// Report header visibility to App as a hidden flag.
export function useTopbarAutoHide() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(MOBILE)
    const tracker = createTracker()
    const bar = () => document.querySelector('.topbar')
    let focusInBar = false
    let frame = 0

    const sync = () => setHidden(tracker.hidden && !focusInBar)
    const tick = () => {
      frame = 0
      const y = window.scrollY
      const el = bar()
      if (!mq.matches || !el) {
        tracker.show(y)
        return sync()
      }
      const t = now()
      if (t < quietUntil) {
        quietUntil = Math.min(Math.max(quietUntil, t + 120), quietCap)
        tracker.hold(y)
        return
      }
      tracker.step(y, { top: el.offsetHeight, max: document.documentElement.scrollHeight - window.innerHeight })
      sync()
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }
    // Rotation, viewport resizing and the on-screen keyboard can move the page.
    const onResize = () => {
      holdTopbar(400)
      tracker.hold(window.scrollY)
    }
    const onMq = () => {
      tracker.show(window.scrollY)
      sync()
    }
    // Focus can scroll an input into view and open the keyboard for an answer.
    // Keyboard focus inside the header keeps it visible.
    const onFocusIn = (e) => {
      holdTopbar(isField(e.target) ? 700 : 300)
      focusInBar = Boolean(bar()?.contains(e.target))
      sync()
    }
    const onFocusOut = (e) => {
      if (!focusInBar) return
      focusInBar = Boolean(e.relatedTarget && bar()?.contains(e.relatedTarget))
      sync()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    mq.addEventListener?.('change', onMq)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      mq.removeEventListener?.('change', onMq)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [])
  return hidden
}
