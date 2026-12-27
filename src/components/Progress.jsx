import { useEffect, useState } from 'react'

// Animate the green progress bar to its target on first display and every update.
// value and max give progress and total. label names the bar for screen readers.
// vertical fills from top to bottom in the desktop task column.
// See .pbar and its variants in styles.css for color and thickness.
export default function Progress({ value, max, label, vertical = false, className = '' }) {
  const target = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  // Render the previous value first (zero on mount), then the new value on the next frame to trigger the transition.
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(target)))
    return () => cancelAnimationFrame(id)
  }, [target])
  return (
    <div
      className={`pbar ${vertical ? 'pbar--v' : ''} ${target >= 1 ? 'is-full' : ''} ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      <span className="pbar__fill" style={{ '--p': shown }} />
    </div>
  )
}
