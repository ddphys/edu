import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import MathText from '../../components/Math.jsx'

const Field = lazy(() => import('./FormulaField.jsx'))

export default function FormulaView({ task, state, revealed, done, input, setInput }) {
  const placeholder = useRef(null)
  const focusOnLoad = useRef(false)
  const [visible, setVisible] = useState(false)
  // Урок сразу монтирует всю ленту ДЗ. Загружаем MathLive только когда
  // ученик дошёл до этой задачи, в том числе при переходе с клавиатуры.
  useEffect(() => {
    if (done || visible) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(true)
    })
    observer.observe(placeholder.current.closest('.task') ?? placeholder.current)
    return () => observer.disconnect()
  }, [done, visible])

  if (done) return (
    <div className="answers--done">
      {state.answer && <MathText text={'Ваш ответ: $' + task.lhs + '=' + state.answer + '$'} />}
      <MathText text={'Правильный ответ: $' + task.lhs + '=' + revealed.answer + '$'} />
    </div>
  )
  if (!visible) return (
    <button type="button" className="quiet" ref={placeholder} onFocus={() => {
      focusOnLoad.current = true
      setVisible(true)
    }}>Открыть поле для формулы</button>
  )
  return (
    <Suspense fallback={<span role="status">Загружается поле формулы…</span>}>
      <Field lhs={task.lhs} input={input} setInput={setInput} focusOnLoad={focusOnLoad.current} />
    </Suspense>
  )
}
