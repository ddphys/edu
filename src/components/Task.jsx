import { useLayoutEffect, useRef, useState } from 'react'
import Attach from './Attach.jsx'
import MathText from './Math.jsx'
import { useActiveTime } from './useActiveTime.js'
import { calcXp, errorCost, errorsOf, hintCost, minXp, plural, taskMaxXp } from '../lib.js'
import { typeOf } from '../types/index.js'
import { views } from '../types/views.js'

// Show how XP was calculated, e.g. 20 − 5 for a hint − 8 for 2 mistakes.
function xpBreakdown(task, course, hints, errors, xp) {
  if (!hints && !errors) return 'Без ошибок и подсказок — максимум'
  const max = taskMaxXp(task, course)
  const items = [`${max}`]
  if (hints) items.push(`− ${hints * hintCost(task, course)} за ${hints > 1 ? hints + ' ' : ''}${plural(hints, 'подсказку', 'подсказки', 'подсказок')}`)
  if (errors) items.push(`− ${errors * errorCost(task, course)} за ${errors > 1 ? errors + ' ' : ''}${plural(errors, 'ошибку', 'ошибки', 'ошибок')}`)
  let line = items.join(' ')
  if (xp === minXp(task, course) && max - hints * hintCost(task, course) - errors * errorCost(task, course) < xp)
    line += ` · но не меньше ${xp} XP, раз решили сами`
  return line
}

// All task types share the XP header, prompt, hints, skip action,
// retry cooldown, explanation and result. Each types/<type>/View.jsx renders its own answer field.
// task — public task data without the answer
// state — saved progress. revealed — hints, explanation and answer currently available
// actions — { submit(input), hint(), skip() } call the API and return the result
// canAttach — student may attach solution photos when the task also enables attach
// showTitle — show task number and title unless the expandable row already provides them
//
// Emphasize the prompt, input and Submit button. Keep XP, hints,
// the skip action and solution photos visually secondary.
export default function Task({ course, task, index, state, revealed, actions, canAttach, onNext, hasNext, showTitle = true, hideXp = false }) {
  const type = typeOf(task)
  const View = views[type?.id]
  const hintCount = task.hintCount ?? 0
  const { status, hintsUsed } = state
  const errors = errorsOf(state)
  const done = status !== 'pending'

  // Current input in the format expected by the task type
  const [input, setInput] = useState(() => type?.emptyInput(task))
  const [confirmSkip, setConfirmSkip] = useState(false)
  // Field message { text, retry }. retry indicates an incorrect attempt.
  const [message, setMessage] = useState(null)
  const [delta, setDelta] = useState(null) // Show a floating −4 beside the XP badge.
  const [busy, setBusy] = useState(false)
  // Wrong attempts since opening the task signal View to refocus the field.
  const [retryKey, setRetryKey] = useState(0)

  // Log time on screen since the last action with the submitted answer.
  const root = useRef(null)
  const takeTime = useActiveTime(root, !done)
  const meta = () => ({ ms: takeTime() })

  // Tick while the retry cooldown is active.
  const [now, setNow] = useState(Date.now)
  const lockLeft = Math.max(0, Math.ceil(((state.lockUntil || 0) - now) / 1000))
  // Refresh a reused task's clock before a new countdown becomes visible.
  useLayoutEffect(() => {
    if (!state.lockUntil) return
    const time = Date.now()
    if (time !== now) setNow(time)
    if (state.lockUntil <= time) return
    const id = setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= state.lockUntil) clearInterval(id)
    }, 250)
    return () => clearInterval(id)
  }, [state.lockUntil])

  if (!type || !View)
    return (
      <div className="task">
        <h3 className="task__title">{task.title}</h3>
        <div className="msg">Этот тип задачи («{String(task.type)}») сайт пока не умеет показывать.</div>
      </div>
    )

  const potential = calcXp(task, course, hintsUsed, errors)
  const showDelta = (lost) => {
    if (!hideXp && lost > 0) setDelta({ value: lost, key: Date.now() })
  }

  // Disable repeat clicks until the API responds.
  async function run(action) {
    if (busy) return null
    setBusy(true)
    try {
      return await action()
    } catch {
      setMessage({ text: 'Не получилось отправить. Проверьте связь и попробуйте ещё раз.' })
      return null
    } finally {
      setBusy(false)
    }
  }

  async function useHint() {
    if (hintsUsed >= hintCount) return
    const result = await run(() => actions.hint(meta()))
    if (result?.kind === 'hint') showDelta(potential - calcXp(task, course, result.state.hintsUsed, errors))
  }

  async function submit(e) {
    e.preventDefault()
    if (lockLeft > 0) return
    const result = await run(() => actions.submit(input, meta()))
    if (!result) return
    // Unparseable input counts as a typo and costs no XP.
    if (result.kind === 'invalid') return setMessage({ text: result.message })
    if (result.kind === 'correct') return setMessage(null)
    if (result.kind !== 'wrong') return
    setNow(Date.now())
    showDelta(result.xpLost)
    setMessage({ note: result.note, xpLost: result.xpLost, retry: true })
    if (!type.keepInputOnWrong) setInput(type.emptyInput(task))
    setRetryKey((k) => k + 1)
  }

  async function skip() {
    const result = await run(() => actions.skip(meta()))
    if (!result) return
    setConfirmSkip(false)
    setMessage(null)
  }

  const shownHints = revealed?.hints ?? []
  const hintsLeft = hintsUsed < hintCount
  const nextHintCost = potential - calcXp(task, course, hintsUsed + 1, errors)
  const nudge = errors > 0 && hintsLeft

  const attach = task.attach && canAttach ? <Attach courseId={course.id} taskId={task.id} /> : null
  const showLinks = !done && !confirmSkip
  const pauseText = `Сделайте паузу и перепроверьте решение — ответить можно через ${lockLeft}\u00a0с.`
  // Derive the field message from hideXp so setting changes apply immediately.
  const messageText = message
    ? message.note
      ? !hideXp && message.xpLost > 0
        ? `${message.note}, −${message.xpLost} XP.`
        : `${message.note}.`
      : hideXp
        ? message.text.replace(/\s*XP за это не снимается\.?/, '')
        : message.text
    : ''

  return (
    <div className="task" ref={root}>
      <div className="task__head">
        {showTitle ? (
          <h3 className="task__title">
            {index + 1}. {task.title}
          </h3>
        ) : (
          <span />
        )}
        {!done && !hideXp && (
          <span className="xp-pill" title={`Максимум за задачу — ${taskMaxXp(task, course)} XP`}>
            {potential} XP
            {delta && (
              <span className="xp-pill__delta" key={delta.key} onAnimationEnd={() => setDelta(null)}>
                −{delta.value}
              </span>
            )}
          </span>
        )}
      </div>
      <MathText text={task.text} className="task__text" />

      <form id={`f-${task.id}`} onSubmit={submit} className={`answer ${type.inline?.(task) ? 'answer--inline' : 'answer--stack'}`}>
        <View
          task={task}
          state={state}
          done={done}
          revealed={revealed}
          input={input}
          retryKey={retryKey}
          setInput={(value) => {
            setInput(value)
            setMessage(null)
          }}
        />
        {!done && (
          <button className="btn btn--primary" type="submit" disabled={lockLeft > 0 || busy}>
            {lockLeft > 0 ? `Ответить (${lockLeft} с)` : 'Ответить'}
          </button>
        )}
      </form>

      {/* Combine the error and cooldown in one message. */}
      {!done && (message || lockLeft > 0) && (
        <div className={`msg ${message ? '' : 'msg--pause'}`} role="status">
          {messageText}
          {message?.retry ? (lockLeft > 0 ? ` ${pauseText}` : ' Попробуйте ещё раз.') : ''}
          {!message && pauseText}
        </div>
      )}

      {(showLinks || attach) && (
        <div className="task__more">
          {showLinks && hintsLeft && (
            <button type="button" className={`quiet ${nudge ? 'quiet--nudge' : ''}`} onClick={useHint} disabled={busy}>
              {nudge ? 'Застряли? ' : ''}Подсказка{!hideXp && nextHintCost > 0 ? ` −${nextHintCost} XP` : ''}
            </button>
          )}
          {showLinks && (
            <button type="button" className="quiet" onClick={() => setConfirmSkip(true)}>
              Я не знаю
            </button>
          )}
          {attach}
        </div>
      )}

      {!done && confirmSkip && (
        <div className="skip-banner">
          <span>{hideXp ? 'Показать ответ и разбор?' : 'Показать ответ и разбор? XP за задачу не будет.'}</span>
          <span className="skip-banner__btns">
            <button type="button" className="btn btn--ghost btn--small" onClick={skip} disabled={busy}>
              Показать ответ
            </button>
            <button type="button" className="quiet" onClick={() => setConfirmSkip(false)}>
              Вернуться к задаче
            </button>
          </span>
        </div>
      )}

      {shownHints.map((h, i) => (
        <div className="hint" key={i}>
          <div className="hint__title">
            Подсказка {hintCount > 1 ? `${i + 1} из ${hintCount}` : ''}
          </div>
          <MathText text={h} />
        </div>
      ))}

      {done && revealed?.solution && (
        <div className="solution">
          <div className="solution__title">Решение</div>
          <MathText text={revealed.solution} />
        </div>
      )}

      {done && (
        <div className={`result result--${status === 'correct' ? 'ok' : 'bad'}`}>
          <div>
            <div className="result__title">
              {status === 'correct'
                ? 'Классно! Так держать!'
                : status === 'skipped'
                  ? 'Задача не засчитана'
                  : 'Попытки закончились — задача не засчитана'}
            </div>
            {status === 'correct' && !hideXp && (
              <div className="result__sub">{xpBreakdown(task, course, hintsUsed, errors, state.xp)}</div>
            )}
            {status === 'skipped' && <div className="result__sub">{hideXp ? 'Ответ просмотрен' : 'Ответ просмотрен — 0 XP'}</div>}
          </div>
          <div className="result__right">
            {status === 'correct' && !hideXp && <span className="result__xp">+ {state.xp} XP</span>}
            {hasNext && (
              <button className="btn btn--white" onClick={onNext}>
                Дальше
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
