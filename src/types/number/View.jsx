import { useEffect, useRef } from 'react'
import { answerInputMode } from '../../lib.js'
import { getParts } from './index.js'

// Numeric answers use one field or several labeled fields.
//   input / setInput read and write one string per field.
//   revealed.answer.parts holds correct values available for display.
export default function NumberView({ task, state, done, revealed, input, setInput, retryKey }) {
  const parts = getParts(task)
  const multi = parts.length > 1
  const inputs = useRef([])
  // The oldest saves omit the list of correct fields for solved tasks.
  const okParts = state.status === 'correct' ? parts.map(() => true) : state.okParts || []
  const right = (i) => revealed?.answer?.parts?.[i] ?? ''

  // After an error, focus the first incorrect field and select its text
  // so the next number replaces the old value.
  useEffect(() => {
    if (!retryKey || done) return
    const el = inputs.current[parts.findIndex((_, i) => !okParts[i])]
    if (!el) return
    el.focus()
    el.select()
  }, [retryKey])

  // Legacy saves store a single answer string in state.answer.
  const savedAnswer = (i) => state.answers?.[i] ?? (i === 0 ? state.answer : '') ?? ''
  const shownValue = (i) => (done ? savedAnswer(i) : okParts[i] ? right(i) : (input[i] ?? ''))
  const cls = (i) => (done ? (okParts[i] ? 'ok' : 'bad') : okParts[i] ? 'ok' : '')
  const change = (i, value) => setInput(parts.map((_, k) => (k === i ? value : (input[k] ?? ''))))

  if (multi)
    return (
      <div className="parts">
        {parts.map((p, i) => (
          <div className="part" key={i}>
            <span className="part__label">{p.label}</span>
            <input
              ref={(el) => {
                inputs.current[i] = el
              }}
              inputMode={answerInputMode}
              autoComplete="off"
              className={cls(i)}
              readOnly={done || okParts[i]}
              value={shownValue(i)}
              placeholder={done ? 'Нет ответа' : 'Введите число'}
              onChange={(e) => change(i, e.target.value)}
            />
            {done && <span className="part__right">Верно: {right(i)}</span>}
          </div>
        ))}
      </div>
    )

  // Show one field before submission. Then show the student's answer and, if wrong, the correct one.
  if (!done)
    return (
      <div className="answers">
        <input
          ref={(el) => {
            inputs.current[0] = el
          }}
          inputMode={answerInputMode}
          autoComplete="off"
          aria-label="Ваш ответ"
          value={shownValue(0)}
          placeholder="Ваш ответ — число"
          onChange={(e) => change(0, e.target.value)}
        />
      </div>
    )

  return (
    <div className="answers answers--done">
      <label>
        <span>Ваш ответ</span>
        <input readOnly className={cls(0)} value={shownValue(0)} placeholder="Нет ответа" />
      </label>
      {state.status !== 'correct' && (
        <label>
          <span>Правильный ответ</span>
          <input readOnly value={right(0)} />
        </label>
      )}
    </div>
  )
}
