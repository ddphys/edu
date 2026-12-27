import { useCallback, useEffect, useRef } from 'react'

// Measure time while the tab is active and the student can see the block.
// Return take(), which reports elapsed milliseconds and resets the counter.
// Use this estimate of thinking time in the attempt log.
// The student may be working on paper or away from the screen.
export function useActiveTime(ref, enabled = true) {
  const total = useRef(0)
  const since = useRef(null) // Time when the block became visible, or null while hidden

  const flush = useCallback(() => {
    if (since.current === null) return
    const now = performance.now()
    total.current += now - since.current
    since.current = now
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!enabled || !el || typeof IntersectionObserver !== 'function') return
    let onScreen = false
    const update = () => {
      const active = onScreen && document.visibilityState === 'visible'
      if (active && since.current === null) since.current = performance.now()
      if (!active && since.current !== null) {
        flush()
        since.current = null
      }
    }
    // Count the block as visible if at least half of it is on screen or it fills half the viewport.
    const io = new IntersectionObserver(
      ([entry]) => {
        const seen = entry.intersectionRect.height
        onScreen = entry.isIntersecting && seen >= Math.min(entry.boundingClientRect.height, window.innerHeight) / 2
        update()
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    )
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
      flush()
      since.current = null
    }
  }, [ref, enabled, flush])

  return useCallback(() => {
    flush()
    const ms = Math.round(total.current)
    total.current = 0
    return ms
  }, [flush])
}
