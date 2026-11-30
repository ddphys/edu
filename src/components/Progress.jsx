import { useEffect, useState } from 'react'

// Зелёная полоса прогресса. При появлении и при каждом изменении плавно дорастает до нового значения.
//   value, max — сколько из скольких; label — подпись для экранного диктора
//   vertical   — вертикальная полоса, заполняется сверху вниз (колонка задач на компьютере)
// Цвет и толщина — в styles.css (.pbar и его варианты).
export default function Progress({ value, max, label, vertical = false, className = '' }) {
  const target = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  // Сначала рисуем прежнее значение (при появлении — ноль), на следующем кадре — новое: так работает переход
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
