import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Confetti from './Confetti.jsx'
import Poster from './Poster.jsx'
import Progress from './Progress.jsx'
import Video from './Video.jsx'
import Task from './Task.jsx'
import { markStarted, wasStarted } from './hwStarted.js'
import { STORAGE_NOTE, allTasks, isGroup, normalizeState, parseVideo, plural, taskMaxXp } from '../lib.js'
import { href } from '../routes.js'
import { holdTopbar } from '../topbarHide.js'
import { useStore } from '../store.jsx'

const STATUS = {
  pending: ['gray', 'ждёт решения'],
  correct: ['green', 'решена верно'],
  wrong: ['red', 'решена неверно'],
  skipped: ['red', 'не засчитана'],
}
const MARK = { pending: '', correct: '✓', wrong: '✗', skipped: '–' }

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Задачи урока по ячейкам ленты: отдельная задача или группа (её задачи идут подряд в одной карточке).
// Номера сквозные по всему уроку. У каждой задачи своё место на странице: #hw-<id задачи>.
function layoutOf(lesson) {
  const items = []
  let count = 0
  for (const item of lesson.tasks ?? []) {
    if (isGroup(item)) {
      if (item.tasks.length === 0) continue
      items.push({ key: item.tasks[0].id, group: item, tasks: item.tasks, first: count + 1 })
      count += item.tasks.length
    } else {
      items.push({ key: item.id, group: null, tasks: [item], first: count + 1 })
      count += 1
    }
  }
  return items
}

// Одна задача ленты. Решённая в прошлый раз свёрнута в строку и раскрывается по щелчку
// (или из списка задач — тогда open приходит от урока); решённая только что остаётся открытой.
// Отдельная задача — своя карточка, задача из группы — часть карточки группы.
function TaskItem({ props, number, open, onToggle, hasNext, onNext, inGroup }) {
  const { task, state } = props
  const [wasDone] = useState(state.status !== 'pending')
  const anchor = { id: `hw-${task.id}`, 'data-key': task.id }
  if (!wasDone)
    return (
      <div className={`hw-anchor ${inGroup ? 'hw-sub' : 'card'}`} {...anchor}>
        <Task {...props} index={number - 1} hasNext={hasNext} onNext={onNext} />
      </div>
    )
  const ok = state.status === 'correct'
  return (
    <div className={`hw-anchor ${inGroup ? 'hw-sub hw-sub--row' : 'card card--row'}`} {...anchor}>
      <button type="button" className="task-row" aria-expanded={open} onClick={onToggle}>
        <span className={`task-row__mark ${ok ? 'is-ok' : ''}`} aria-hidden="true">
          {ok ? '✓' : '–'}
        </span>
        <span className="task-row__title">
          {number}. {task.title}
        </span>
        <span className="task-row__xp">{ok ? (props.hideXp ? 'решена' : `+${state.xp} XP`) : 'не засчитана'}</span>
        <span className="task-row__chev" aria-hidden="true">
          {open ? '▾' : '▸'}
        </span>
      </button>
      {open && <Task {...props} index={number - 1} hasNext={false} showTitle={false} />}
    </div>
  )
}

const PrintIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z" />
  </svg>
)

// Обложка домашнего задания: весь объём списком, полоса прогресса и одна большая кнопка.
// Пока ДЗ не начато — «Приступить к ДЗ»; начато — статусы задач и «Продолжить ДЗ» (откроется первая нерешённая);
// на всё дан ответ — «Посмотреть решения». Щелчок по задаче в списке сразу открывает её.
function HwCover({ entries, begun, finished, passed, solved, xpEarned, xpMax, hideXp, printHref, onStart, leaving }) {
  const n = entries.length
  const sum = begun
    ? hideXp
      ? `Решено ${solved} из ${n}`
      : `Решено ${solved} из ${n} · ${xpEarned} из ${xpMax} XP`
    : hideXp
      ? `${n} ${plural(n, 'задача', 'задачи', 'задач')}`
      : `${n} ${plural(n, 'задача', 'задачи', 'задач')} · до ${xpMax} XP`
  const go = finished ? 'Посмотреть решения' : begun ? 'Продолжить ДЗ' : 'Приступить к ДЗ'
  return (
    <div className={`hw-cover ${passed ? 'hw-cover--done' : ''} ${leaving ? 'is-leaving' : ''}`}>
      <span className="hw-cover__mark" aria-hidden="true">
        ДЗ
      </span>
      <div className="hw-cover__in">
        <h2 className="hw-cover__title">Домашнее задание</h2>
        <p className="hw-cover__sum">{sum}</p>
        <Progress className="pbar--poster hw-cover__bar" value={solved} max={n} label={`Решено ${solved} из ${n}`} />
        <ol className={`hw-cover__list ${n > 4 ? 'hw-cover__list--cols' : ''}`}>
          {entries.map((e) => (
            <li key={e.task.id} className={`hw-cover__item ${begun ? `is-${e.status}` : ''}`}>
              <button type="button" className="hw-cover__pick" onClick={() => onStart(e.task.id)} title={`Открыть задачу ${e.number}`}>
                <span className="hw-cover__num">{e.number}</span>
                <span className="hw-cover__name">{e.task.title}</span>
                {(!hideXp || begun) && (
                  <span className="hw-cover__st">
                    {!begun
                      ? `${e.maxXp} XP`
                      : e.status === 'correct'
                        ? hideXp
                          ? '✓'
                          : `✓ ${e.xp} XP`
                        : e.status === 'wrong'
                          ? '✗ неверно'
                          : e.status === 'skipped'
                            ? '– не засчитана'
                            : 'ждёт'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
        <div className="hw-cover__actions">
          <button type="button" className="hw-cover__go" onClick={() => onStart()}>
            {go}
            {/* Неразрывный пробел: стрелка не уходит на отдельную строку */}
            <span aria-hidden="true">{' →'}</span>
          </button>
          {printHref && (
            <a className="hw-cover__print" href={printHref}>
              <PrintIcon />
              Версия для печати
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

// Список задач во время решения. На широком экране — закреплённая колонка слева от ленты
// с вертикальной полосой прогресса; на узком — полоса сегментов под шапкой сайта. Какая видна, решает CSS.
function HwToc({ entries, current, onGo, solved, xpEarned, hideXp, pops }) {
  return (
    <nav className="hw-toc" aria-label="Задачи домашнего задания">
      <div className="hw-toc__in">
        <div className="hw-toc__title">
          Задачи
          <span className="hw-toc__count">
            {solved} из {entries.length}
          </span>
        </div>
        <div className="hw-toc__body">
          <Progress className="pbar--vertical hw-toc__track" value={solved} max={entries.length} label={`Решено ${solved} из ${entries.length}`} vertical />
          <ol className="hw-toc__list">
            {entries.map((e, i) => {
              const [color, label] = STATUS[e.status] ?? STATUS.pending
              const cur = e.task.id === current
              return (
                <li key={e.task.id} style={{ '--i': i }}>
                  <button
                    type="button"
                    className={`hw-toc__item hw-toc__item--${color} ${cur ? 'is-current' : ''} ${pops[e.task.id] ? 'is-pop' : ''}`}
                    aria-current={cur ? 'step' : undefined}
                    data-n={e.number}
                    title={`Задача ${e.number}: ${e.task.title} — ${label}`}
                    onClick={() => onGo(e.task.id)}
                  >
                    <span className="hw-toc__num">{e.status === 'correct' ? '✓' : e.number}</span>
                    <span className="hw-toc__name">{e.task.title}</span>
                    <span className="hw-toc__mark" aria-hidden="true">
                      {e.status === 'correct' ? (hideXp ? '' : `+${e.xp}`) : MARK[e.status]}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        <div className="hw-toc__sum">
          Решено {solved} из {entries.length}
          {hideXp ? '' : ` · ${xpEarned} XP`}
        </div>
      </div>
    </nav>
  )
}

// Телефон: полоса сегментов, как в сторис. Сегмент — задача, цвет — её статус, текущая выделена.
// Подпись сверху открывает шторку со списком задач. Пока задач немного, по сегменту можно перейти
// к задаче; когда их больше SEG_TAP_MAX, сегменты слишком узкие для пальца — тогда вся полоса
// работает как одна кнопка и открывает ту же шторку.
const SEG_TAP_MAX = 10

function HwBar({ entries, current, onGo, onList, solved, pops }) {
  const cur = entries.find((e) => e.task.id === current) ?? entries[0]
  const tappable = entries.length <= SEG_TAP_MAX
  const segs = entries.map((e, i) => {
    const [color, label] = STATUS[e.status] ?? STATUS.pending
    const isCur = e.task.id === current
    const common = {
      style: { '--i': i },
      className: `hw-bar__seg hw-bar__seg--${color} ${isCur ? 'is-current' : ''} ${pops[e.task.id] ? 'is-pop' : ''}`,
      'aria-current': isCur ? 'step' : undefined,
      'data-n': e.number,
    }
    return tappable ? (
      <button key={e.task.id} type="button" {...common} aria-label={`Задача ${e.number}: ${e.task.title} — ${label}`} onClick={() => onGo(e.task.id)}>
        <span />
      </button>
    ) : (
      <span key={e.task.id} {...common}>
        <span />
      </span>
    )
  })
  return (
    <nav className="hw-bar" aria-label="Задачи домашнего задания">
      <button type="button" className="hw-bar__head" onClick={onList} aria-haspopup="dialog">
        <span className="hw-bar__now">
          Задача {cur.number} из {entries.length}
        </span>
        <span className="hw-bar__solved">
          решено {solved}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
      {tappable ? (
        <div className="hw-bar__segs">{segs}</div>
      ) : (
        <button type="button" className="hw-bar__segs hw-bar__segs--all" onClick={onList} aria-haspopup="dialog" aria-label={`Решено ${solved} из ${entries.length}. Открыть список задач`}>
          {segs}
        </button>
      )}
    </nav>
  )
}

// Шторка со списком задач (телефон): выезжает снизу, закрывается щелчком мимо, крестиком или Esc
function HwSheet({ entries, current, solved, xpEarned, hideXp, onGo, onClose }) {
  const [closing, setClosing] = useState(false)
  const close = (then) => {
    if (closing) return
    setClosing(true)
    setTimeout(() => {
      onClose()
      then?.()
    }, reduceMotion() ? 0 : 220)
  }
  const panel = useRef(null)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    panel.current?.querySelector('[aria-current]')?.focus({ preventScroll: true })
    // Страница под шторкой не прокручивается
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      html.style.overflow = prev
    }
  }, [])
  return (
    <div className={`hw-sheet ${closing ? 'is-closing' : ''}`}>
      <div className="hw-sheet__dim" onClick={() => close()} />
      <div className="hw-sheet__panel" role="dialog" aria-modal="true" aria-label="Задачи домашнего задания" ref={panel}>
        <div className="hw-sheet__grip" aria-hidden="true" />
        <div className="hw-sheet__head">
          <div>
            <div className="hw-sheet__title">Задачи</div>
            <div className="hw-sheet__sub">
              Решено {solved} из {entries.length}
              {hideXp ? '' : ` · ${xpEarned} XP`}
            </div>
          </div>
          <button type="button" className="hw-sheet__x" aria-label="Закрыть" onClick={() => close()}>
            ×
          </button>
        </div>
        <Progress className="hw-sheet__bar" value={solved} max={entries.length} label={`Решено ${solved} из ${entries.length}`} />
        <ol className="hw-sheet__list">
          {entries.map((e) => {
            const [color, label] = STATUS[e.status] ?? STATUS.pending
            const cur = e.task.id === current
            return (
              <li key={e.task.id}>
                <button
                  type="button"
                  className={`hw-toc__item hw-toc__item--${color} ${cur ? 'is-current' : ''}`}
                  aria-current={cur ? 'step' : undefined}
                  title={label}
                  onClick={() => close(() => onGo(e.task.id))}
                >
                  <span className="hw-toc__num">{e.status === 'correct' ? '✓' : e.number}</span>
                  <span className="hw-toc__name">{e.task.title}</span>
                  <span className="hw-toc__mark" aria-hidden="true">
                    {e.status === 'correct' ? (hideXp ? '' : `+${e.xp}`) : MARK[e.status]}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

// course и lesson — открытая часть контента; прогресс и действия берутся из общего состояния
// links: false — без переходов между страницами (предпросмотр в редакторе)
export default function Lesson({ course, lesson, number, prev, next, links = true }) {
  const { progress, actions, revealedOf, viewer, hideXp } = useStore()
  const saved = progress.courses[course.id]
  const st = (t) => normalizeState(saved?.tasks?.[t.id])
  const tasks = allTasks(lesson)
  const xpEarned = tasks.reduce((s, t) => s + (st(t).xp || 0), 0)
  const solved = tasks.filter((t) => st(t).status === 'correct').length
  const xpMax = tasks.reduce((s, t) => s + (taskMaxXp(t, course) || 0), 0)
  // Урок завершён, когда не осталось задач без ответа; пройден — когда все решены верно
  const finished = tasks.length > 0 && tasks.every((t) => st(t).status !== 'pending')
  const passed = finished && solved === tasks.length
  const perfect = passed && xpEarned === xpMax
  // Салют — только в ту минуту, когда дан ответ на последнюю задачу, а не при каждом заходе на пройденный урок.
  // Все задачи решены — салют в полную силу; решена часть — поскромнее; не решено ничего — без салюта.
  const wasFinished = useRef(finished)
  const [salute, setSalute] = useState(0)
  useEffect(() => {
    if (finished && !wasFinished.current && links && solved > 0) setSalute(passed ? 1 : 0.35)
    wasFinished.current = finished
  }, [finished, passed, solved, links])

  const facts =
    tasks.length > 0
      ? [
          { value: tasks.length, label: plural(tasks.length, 'задача', 'задачи', 'задач') },
          { value: solved, label: 'решено' },
          ...(hideXp ? [] : [{ value: xpEarned, label: `XP из ${xpMax}` }]),
        ]
      : []

  // Открытые подсказки и разборы уже начатых задач приходят отдельным запросом
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    actions
      .loadRevealed(course.id, allTasks(lesson).map((t) => t.id))
      .catch(() => {})
      .then(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [actions, course.id, lesson])

  const taskProps = (task) => ({
    course,
    task,
    state: st(task),
    revealed: revealedOf(course.id, task.id),
    canAttach: Boolean(viewer?.features?.attachSolution),
    hideXp,
    actions: {
      submit: (input, meta) => actions.submitAnswer(course.id, task.id, input, meta),
      hint: (meta) => actions.takeHint(course.id, task.id, meta),
      skip: (meta) => actions.skipTask(course.id, task.id, meta),
    },
  })

  // ---------- обложка и список задач ДЗ ----------
  const items = useMemo(() => layoutOf(lesson), [lesson])
  const entries = items.flatMap((it) =>
    it.tasks.map((t, i) => {
      const s = st(t)
      return { task: t, number: it.first + i, status: s.status in STATUS ? s.status : 'pending', xp: s.xp || 0, maxXp: taskMaxXp(t, course) || 0 }
    }),
  )
  const order = entries.map((e) => e.task.id)
  // «Приступить» уже нажимали в этом уроке. В предпросмотре редактора отметку не храним
  const [started, setStarted] = useState(() => links && wasStarted(course.id, lesson.id))
  const begun = started || entries.some((e) => e.status !== 'pending')
  const resume = entries.find((e) => e.status === 'pending') ?? entries[0]
  // Обложка закрыта — задачи на экране (только на этот заход: при новом заходе снова обложка).
  // leaving — обложка тает; entering — задачи проявляются на её месте
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [entering, setEntering] = useState(false)
  const [sheet, setSheet] = useState(false)
  // Свёрнутые строки, раскрытые учеником или из списка задач
  const [expanded, setExpanded] = useState({})
  // Задача, которая сейчас на экране, и куда прокрутить
  const [current, setCurrent] = useState(null)
  const [jump, setJump] = useState(null)
  const lockUntil = useRef(0)
  const rootRef = useRef(null)

  // Только что получен ответ на задачу — её пункт в списке на миг «вспыхивает»
  const [pops, setPops] = useState({})
  const statusKey = entries.map((e) => e.status).join()
  const prevStatus = useRef(null)
  useEffect(() => {
    const now = Object.fromEntries(entries.map((e) => [e.task.id, e.status]))
    const before = prevStatus.current
    prevStatus.current = now
    if (!before) return
    const fresh = entries.filter((e) => before[e.task.id] === 'pending' && e.status !== 'pending').map((e) => e.task.id)
    if (fresh.length === 0) return
    setPops((p) => ({ ...p, ...Object.fromEntries(fresh.map((id) => [id, true])) }))
    const t = setTimeout(() => setPops((p) => Object.fromEntries(Object.entries(p).filter(([id]) => !fresh.includes(id)))), 900)
    return () => clearTimeout(t)
  }, [statusKey])

  // Высота закреплённой шапки над уроком: под ней встаёт полоса задач и останавливается прокрутка
  const [barH, setBarH] = useState(0)
  useLayoutEffect(() => {
    const root = rootRef.current
    const bar = links ? document.querySelector('.topbar') : root?.closest('.adm-preview')?.querySelector('.adm-preview__bar')
    if (!bar) return
    const update = () => setBarH(bar.offsetHeight)
    update()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(update)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [links])

  // Переход к задаче: раскрыли свёрнутую строку и прокрутили к ней.
  // smooth — плавно (щелчок по списку); иначе мгновенно, пока задачи ещё не проявились
  function goTo(taskId, smooth = true) {
    if (!order.includes(taskId)) return
    setExpanded((x) => ({ ...x, [taskId]: true }))
    lockUntil.current = Date.now() + 900
    // Переход к задаче — программная прокрутка: шапка сайта не должна от неё прятаться или мигать
    holdTopbar()
    setCurrent(taskId)
    setJump({ id: taskId, smooth, at: Date.now() })
  }

  useLayoutEffect(() => {
    if (!jump) return
    const el = document.getElementById(`hw-${jump.id}`)
    if (!el) return
    // Ничего не возвращаем: в новых браузерах scrollIntoView отдаёт Promise, а React ждёт от эффекта функцию
    if (jump.smooth) {
      el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })
      return
    }
    // После обложки экран не прыгает: задачи проявляются там, где была обложка. Решённые раньше задачи
    // свёрнуты в строки, поэтому и «Продолжить ДЗ» (первая нерешённая) почти всегда уже на виду. Двигаем страницу,
    // только если задачи совсем не видно, и то плавно и ровно настолько, чтобы она показалась
    const box = el.closest('.adm-preview')
    const view = box?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight }
    const strip = rootRef.current?.querySelector('.hw-bar')
    const top = view.top + barH + (strip && strip.offsetParent !== null ? strip.offsetHeight : 0)
    // Пока задачи проявляются, они сдвинуты вниз (hw-rise) — берём их место без этого сдвига
    const rise = el.closest('.hw-rise')
    const shift = rise ? new DOMMatrixReadOnly(getComputedStyle(rise).transform).m42 : 0
    const y = el.getBoundingClientRect().top - shift
    const bottom = view.bottom - 140
    if (y >= top + 8 && y <= bottom) return
    const by = y < top + 8 ? y - top - 12 : y - (view.top + (view.bottom - view.top) * 0.35)
    const behavior = reduceMotion() ? 'auto' : 'smooth'
    if (box) box.scrollBy({ top: by, behavior })
    else window.scrollBy({ top: by, behavior })
  }, [jump, barH])

  // target — задача, к которой перейти; без него — первая нерешённая (или первая, если всё решено)
  function start(target) {
    if (leaving) return
    if (links) markStarted(course.id, lesson.id)
    const id = target ?? (finished ? entries[0] : resume).task.id
    // Отметку «начато» ставим, когда обложка уже растаяла: иначе надпись на кнопке успеет смениться
    const show = () => {
      setStarted(true)
      setLeaving(false)
      setOpen(true)
      setEntering(true)
      goTo(id, false)
      setTimeout(() => setEntering(false), 1500)
    }
    if (reduceMotion()) return show()
    setLeaving(true)
    setTimeout(show, 170)
  }

  // Какая задача сейчас на экране: верхняя из попавших в полосу под шапкой
  const [vw, setVw] = useState(0)
  useEffect(() => {
    let t
    const onResize = () => {
      clearTimeout(t)
      t = setTimeout(() => setVw(window.innerWidth), 150)
    }
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', onResize)
    }
  }, [])
  const orderKey = order.join()
  useEffect(() => {
    if (!open || typeof IntersectionObserver !== 'function') return
    const bar = rootRef.current?.querySelector('.hw-bar')
    const barOwn = bar && bar.offsetParent !== null ? bar.offsetHeight : 0
    const root = links ? null : rootRef.current?.closest('.adm-preview')
    // Полоса под шапкой (и под полосой сегментов), в которой задача считается текущей
    const top = barH + barOwn + 8
    const ids = orderKey.split(',')
    const seen = new Map()
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) seen.set(e.target.dataset.key, e.isIntersecting)
        if (Date.now() < lockUntil.current) return
        const id = ids.find((k) => seen.get(k))
        if (id) setCurrent(id)
      },
      { root, rootMargin: `-${top}px 0px -45% 0px` },
    )
    for (const id of ids) {
      const el = document.getElementById(`hw-${id}`)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [open, orderKey, barH, links, vw])

  const nextOf = (id) => order[order.indexOf(id) + 1]
  const item = (task, n, inGroup) => {
    const nextId = nextOf(task.id)
    return (
      <TaskItem
        key={task.id}
        props={taskProps(task)}
        number={n}
        inGroup={inGroup}
        open={Boolean(expanded[task.id])}
        onToggle={() => setExpanded((x) => ({ ...x, [task.id]: !x[task.id] }))}
        hasNext={Boolean(nextId)}
        onNext={() => goTo(nextId)}
      />
    )
  }

  return (
    <div className="lesson" ref={rootRef} style={barH ? { '--hw-top': `${barH}px` } : undefined}>
      <Poster
        className="lesson__head"
        back={links ? { href: href.course(course.id), text: 'Все уроки' } : null}
        label={passed ? `Урок ${number} · пройден` : finished ? `Урок ${number} · завершён` : `Урок ${number}`}
        mark={number}
        done={passed}
        title={lesson.title}
        facts={facts}
        progress={tasks.length > 0 ? { value: solved, max: tasks.length, label: `Решено ${solved} из ${tasks.length}` } : null}
      >
        {(lesson.description ?? []).length > 0 && (
          <ul className="poster__list">
            {lesson.description.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
      </Poster>

      {parseVideo(lesson.videoUrl) && (
        <section className="section" aria-label="Запись занятия">
          <Video
            url={lesson.videoUrl}
            title={lesson.title}
            vertical={lesson.videoVertical}
            quiz={lesson.quiz}
            quizState={saved?.quiz?.[lesson.id]}
            onQuizAnswer={(i, choice, options) => actions.answerQuiz(course.id, lesson.id, i, choice, options)}
            onQuizSkipRetry={(i) => actions.skipQuizRetry(course.id, lesson.id, i)}
          />
        </section>
      )}

      {tasks.length > 0 && ready && (
        <section className={`section ${entering ? 'hw-enter' : ''}`} id="homework" aria-label="Домашнее задание">
          {!open ? (
            <HwCover
              entries={entries}
              begun={begun}
              finished={finished}
              passed={passed}
              solved={solved}
              xpEarned={xpEarned}
              xpMax={xpMax}
              hideXp={hideXp}
              printHref={links ? href.print(course.id, lesson.id) : null}
              onStart={start}
              leaving={leaving}
            />
          ) : (
            <>
              <div className="hw-head hw-rise" style={{ '--i': 0 }}>
                <h2 className="section-title">Домашнее задание</h2>
              </div>
              {links && (
                <a className="print-link hw-rise" style={{ '--i': 0 }} href={href.print(course.id, lesson.id)}>
                  <PrintIcon />
                  Версия для печати
                </a>
              )}

              <div className="hw-body">
                <HwToc entries={entries} current={current} onGo={goTo} solved={solved} xpEarned={xpEarned} hideXp={hideXp} pops={pops} />
                <HwBar entries={entries} current={current} onGo={goTo} onList={() => setSheet(true)} solved={solved} pops={pops} />
                <div className="hw">
                  {items.map((it, i) =>
                    it.group ? (
                      <div key={it.key} className="card hw-group hw-rise" style={{ '--i': Math.min(i, 6) }}>
                        {it.group.title && <div className="group-title">{it.group.title}</div>}
                        {it.tasks.map((t, j) => item(t, it.first + j, true))}
                      </div>
                    ) : (
                      <div key={it.key} className="hw-rise" style={{ '--i': Math.min(i, 6) }}>
                        {item(it.tasks[0], it.first, false)}
                      </div>
                    ),
                  )}
                </div>
              </div>
              {sheet && <HwSheet entries={entries} current={current} solved={solved} xpEarned={xpEarned} hideXp={hideXp} onGo={goTo} onClose={() => setSheet(false)} />}
            </>
          )}
        </section>
      )}

      {finished && ready && (
        <section className={`done ${passed ? 'done--ok' : solved > 0 ? 'done--fine' : ''}`} aria-live="polite">
          <h2 className="done__title">{perfect ? 'Идеально!' : passed ? 'Молодец!' : solved > 0 ? 'Ура, урок завершён!' : 'Урок завершён'}</h2>
          <p className="done__text">
            {perfect
              ? hideXp
                ? 'Все задачи решены без ошибок и подсказок.'
                : `Все задачи решены без ошибок и подсказок — ${xpEarned} XP из ${xpMax}.`
              : passed
                ? hideXp
                  ? 'Урок пройден: все задачи решены.'
                  : `Урок пройден: все задачи решены. Заработано ${xpEarned} XP из ${xpMax}.`
                : solved > 0
                  ? hideXp
                    ? `Решено ${solved} из ${tasks.length} — это уже здорово.`
                    : `Решено ${solved} из ${tasks.length} — это уже здорово. Заработано ${xpEarned} XP из ${xpMax}.`
                  : 'Засчитанных задач нет, зато все решения открыты — разберите их.'}
          </p>
        </section>
      )}
      {salute > 0 && <Confetti amount={salute} onDone={() => setSalute(0)} />}

      {/* Под ДЗ, а в уроке без задач — если есть вопросы к видео: их ответы тоже хранятся в браузере */}
      {links && (tasks.length > 0 ? ready : lesson.quiz?.length > 0) && <p className="muted storage-note">{STORAGE_NOTE}</p>}

      {links && (
        <nav className="lesson-nav" aria-label="Другие уроки">
          {prev ? (
            <a href={href.lesson(course.id, prev.id)}>
              <small>← Предыдущий урок</small>
              {prev.title}
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a className="lesson-nav__next" href={href.lesson(course.id, next.id)}>
              <small>Следующий урок →</small>
              {next.title}
            </a>
          ) : (
            <span />
          )}
          <a className="lesson-nav__list" href={href.course(course.id)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
            </svg>
            К списку уроков
          </a>
        </nav>
      )}
    </div>
  )
}
