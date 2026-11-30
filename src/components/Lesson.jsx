import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Confetti from './Confetti.jsx'
import Poster from './Poster.jsx'
import Video from './Video.jsx'
import Task from './Task.jsx'
import { markStarted, wasStarted } from './hwStarted.js'
import { allTasks, isGroup, normalizeState, plural, taskMaxXp } from '../lib.js'
import { href } from '../routes.js'
import { useStore } from '../store.jsx'

const STATUS = {
  pending: ['gray', 'ждёт решения'],
  correct: ['green', 'решена верно'],
  wrong: ['red', 'решена неверно'],
  skipped: ['red', 'не засчитана'],
}
const MARK = { pending: '', correct: '✓', wrong: '✗', skipped: '–' }

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Задачи урока по ячейкам ленты: отдельная задача или группа. key — id первой задачи ячейки,
// по нему у карточки адрес #hw-<key>. Номера сквозные по всему уроку.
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
  // Где лежит каждая задача: номер, ячейка и место внутри группы
  const where = {}
  for (const it of items) it.tasks.forEach((t, i) => (where[t.id] = { number: it.first + i, key: it.key, index: i, item: it }))
  return { items, where }
}

// Несколько задач в одной ячейке: сверху номера, ниже выбранная задача.
// Какая открыта, решает урок (active / onActive): на неё же переключает оглавление.
function TaskGroup({ id, group, firstNumber, st, taskProps, active, onActive }) {
  const task = group.tasks[active] ?? group.tasks[0]

  return (
    <div className="card hw-card" id={`hw-${id}`} data-key={id}>
      {group.title && <div className="group-title">{group.title}</div>}
      <div className="steps" role="tablist" aria-label={group.title || 'Задачи'}>
        {group.tasks.map((t, i) => {
          const [color, label] = STATUS[st(t).status] ?? STATUS.pending
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={i === active}
              title={`Задача ${firstNumber + i}: ${t.title} — ${label}`}
              className={`step step--${color} ${i === active ? 'is-active' : ''}`}
              onClick={() => onActive(i)}
            >
              {firstNumber + i}
            </button>
          )
        })}
      </div>
      <Task
        key={task.id}
        {...taskProps(task)}
        index={firstNumber + active - 1}
        hasNext={active < group.tasks.length - 1}
        onNext={() => onActive(active + 1)}
      />
    </div>
  )
}

// Отдельная задача урока. Решённая в прошлый раз свёрнута в строку и раскрывается по щелчку
// (или из оглавления — тогда open приходит от урока); решённая только что остаётся открытой.
function TaskCard({ id, props, number, open, onToggle }) {
  const { task, state } = props
  const [wasDone] = useState(state.status !== 'pending')
  if (!wasDone)
    return (
      <div className="card hw-card" id={`hw-${id}`} data-key={id}>
        <Task {...props} index={number - 1} hasNext={false} />
      </div>
    )
  const ok = state.status === 'correct'
  return (
    <div className="card card--row hw-card" id={`hw-${id}`} data-key={id}>
      <button type="button" className="task-row" aria-expanded={open} onClick={onToggle}>
        <span className={`task-row__mark ${ok ? 'is-ok' : ''}`} aria-hidden="true">
          {ok ? '✓' : '–'}
        </span>
        <span className="task-row__title">
          {number}. {task.title}
        </span>
        <span className="task-row__xp">{ok ? `+${state.xp} XP` : 'не засчитана'}</span>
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

// Обложка домашнего задания: весь объём списком и одна большая кнопка.
// Пока ДЗ не начато — «Приступить к ДЗ»; начато — статусы задач и «Продолжить с задачи N»;
// на всё дан ответ — «Посмотреть решения». Щелчок по задаче в списке сразу открывает её.
function HwCover({ entries, begun, finished, passed, solved, xpEarned, xpMax, resumeNumber, printHref, onStart }) {
  const n = entries.length
  const sum = begun
    ? `Решено ${solved} из ${n} · ${xpEarned} из ${xpMax} XP`
    : `${n} ${plural(n, 'задача', 'задачи', 'задач')} · до ${xpMax} XP`
  const go = finished ? 'Посмотреть решения' : begun ? `Продолжить с задачи ${resumeNumber}` : 'Приступить к ДЗ'
  return (
    <div className={`hw-cover ${passed ? 'hw-cover--done' : ''}`}>
      <span className="hw-cover__mark" aria-hidden="true">
        ДЗ
      </span>
      <div className="hw-cover__in">
        <h2 className="hw-cover__title">Домашнее задание</h2>
        <p className="hw-cover__sum">{sum}</p>
        <ol className={`hw-cover__list ${n > 4 ? 'hw-cover__list--cols' : ''}`}>
          {entries.map((e) => (
            <li key={e.task.id} className={`hw-cover__item ${begun ? `is-${e.status}` : ''}`}>
              <button type="button" className="hw-cover__pick" onClick={() => onStart(e.task.id)} title={`Открыть задачу ${e.number}`}>
                <span className="hw-cover__num">{e.number}</span>
                <span className="hw-cover__name">{e.task.title}</span>
                <span className="hw-cover__st">
                  {!begun
                    ? `${e.maxXp} XP`
                    : e.status === 'correct'
                      ? `✓ ${e.xp} XP`
                      : e.status === 'wrong'
                        ? '✗ неверно'
                        : e.status === 'skipped'
                          ? '– не засчитана'
                          : 'ждёт'}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="hw-cover__actions">
          <button type="button" className="hw-cover__go" onClick={() => onStart()}>
            {go}
            {/* Неразрывный пробел: стрелка не уходит на отдельную строку */}
            <span aria-hidden="true">{'\u00a0→'}</span>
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

// Оглавление во время решения. На широком экране — закреплённая колонка слева от ленты,
// на узком — полоса кружков под шапкой сайта. Какая из двух видна, решает CSS.
function HwToc({ entries, current, onGo, solved, xpEarned }) {
  return (
    <nav className="hw-toc" aria-label="Задачи домашнего задания">
      <div className="hw-toc__in">
        <div className="hw-toc__title">Задачи</div>
        <ol className="hw-toc__list">
          {entries.map((e) => {
            const [color, label] = STATUS[e.status] ?? STATUS.pending
            const cur = e.task.id === current
            return (
              <li key={e.task.id}>
                <button
                  type="button"
                  className={`hw-toc__item hw-toc__item--${color} ${cur ? 'is-current' : ''}`}
                  aria-current={cur ? 'step' : undefined}
                  title={`Задача ${e.number}: ${e.task.title} — ${label}`}
                  onClick={() => onGo(e.task.id)}
                >
                  <span className="hw-toc__num">{e.number}</span>
                  <span className="hw-toc__name">{e.task.title}</span>
                  <span className="hw-toc__mark" aria-hidden="true">
                    {MARK[e.status]}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="hw-toc__sum">
          Решено {solved} из {entries.length} · {xpEarned} XP
        </div>
      </div>
    </nav>
  )
}

function HwStrip({ entries, current, onGo, stripRef }) {
  // Текущий кружок держится в поле зрения: полоса прокручивается вбок сама
  useEffect(() => {
    const strip = stripRef.current
    const btn = strip?.querySelector('[aria-current]')
    if (!strip || !btn || strip.offsetParent === null) return
    const left = btn.offsetLeft - strip.clientWidth / 2 + btn.offsetWidth / 2
    strip.scrollTo({ left: Math.max(0, left), behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [current, stripRef])
  return (
    <nav className="hw-strip" aria-label="Задачи домашнего задания" ref={stripRef}>
      {entries.map((e) => {
        const [color, label] = STATUS[e.status] ?? STATUS.pending
        const cur = e.task.id === current
        return (
          <button
            key={e.task.id}
            type="button"
            className={`step step--${color} hw-strip__step ${cur ? 'is-active' : ''}`}
            aria-current={cur ? 'step' : undefined}
            title={`Задача ${e.number}: ${e.task.title} — ${label}`}
            onClick={() => onGo(e.task.id)}
          >
            {e.number}
          </button>
        )
      })}
    </nav>
  )
}

// course и lesson — открытая часть контента; прогресс и действия берутся из общего состояния
// links: false — без переходов между страницами (предпросмотр в редакторе)
export default function Lesson({ course, lesson, number, prev, next, links = true }) {
  const { progress, actions, revealedOf, viewer } = useStore()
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
          { value: xpEarned, label: `XP из ${xpMax}` },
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
    actions: {
      submit: (input, meta) => actions.submitAnswer(course.id, task.id, input, meta),
      hint: (meta) => actions.takeHint(course.id, task.id, meta),
      skip: (meta) => actions.skipTask(course.id, task.id, meta),
    },
  })

  // ---------- обложка и оглавление ДЗ ----------
  const { items, where } = useMemo(() => layoutOf(lesson), [lesson])
  const entries = items.flatMap((it) =>
    it.tasks.map((t, i) => {
      const s = st(t)
      return { task: t, number: it.first + i, status: s.status in STATUS ? s.status : 'pending', xp: s.xp || 0, maxXp: taskMaxXp(t, course) || 0 }
    }),
  )
  // «Приступить» уже нажимали в этом уроке. В предпросмотре редактора отметку не храним
  const [started, setStarted] = useState(() => links && wasStarted(course.id, lesson.id))
  const begun = started || entries.some((e) => e.status !== 'pending')
  const resume = entries.find((e) => e.status === 'pending') ?? entries[0]
  // Обложка закрыта — задачи на экране (только на этот заход: при новом заходе снова обложка)
  const [open, setOpen] = useState(false)
  // Какая задача открыта в каждой группе и какие свёрнутые строки раскрыты
  const [groupActive, setGroupActive] = useState({})
  const [expanded, setExpanded] = useState({})
  // Ячейка ленты, которая сейчас на экране, и куда плавно прокрутить
  const [currentKey, setCurrentKey] = useState(null)
  const [jump, setJump] = useState(null)
  const lockUntil = useRef(0)
  const rootRef = useRef(null)
  const stripRef = useRef(null)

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

  // Перешли к задаче: переключили вкладку группы или раскрыли строку, потом прокрутили к ячейке
  function goTo(taskId) {
    const loc = where[taskId]
    if (!loc) return
    if (loc.item.group) setGroupActive((g) => ({ ...g, [loc.key]: loc.index }))
    else setExpanded((x) => ({ ...x, [taskId]: true }))
    lockUntil.current = Date.now() + 900
    setCurrentKey(loc.key)
    setJump({ key: loc.key, at: Date.now() })
  }

  useEffect(() => {
    if (!jump) return
    document.getElementById(`hw-${jump.key}`)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })
  }, [jump])

  // target — задача, к которой перейти; без него — первая нерешённая (или первая, если всё решено)
  function start(target) {
    // В группах открываем первую ещё не решённую задачу
    const init = {}
    for (const it of items) {
      if (!it.group) continue
      const i = it.tasks.findIndex((t) => st(t).status === 'pending')
      init[it.key] = i === -1 ? 0 : i
    }
    setGroupActive(init)
    if (links) markStarted(course.id, lesson.id)
    setStarted(true)
    setOpen(true)
    goTo(target ?? (finished ? entries[0] : resume).task.id)
  }

  // Какая ячейка сейчас на экране: верхняя из попавших в полосу под шапкой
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
  useEffect(() => {
    if (!open || typeof IntersectionObserver !== 'function') return
    const strip = stripRef.current
    const stripH = strip && strip.offsetParent !== null ? strip.offsetHeight : 0
    const root = links ? null : rootRef.current?.closest('.adm-preview')
    // Полоса под шапкой (и под полосой кружков), в которой ячейка считается текущей
    const top = barH + stripH + 8
    const seen = new Map()
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) seen.set(e.target.dataset.key, e.isIntersecting)
        if (Date.now() < lockUntil.current) return
        const key = items.find((it) => seen.get(it.key))?.key
        if (key) setCurrentKey(key)
      },
      { root, rootMargin: `-${top}px 0px -45% 0px` },
    )
    for (const it of items) {
      const el = document.getElementById(`hw-${it.key}`)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [open, items, barH, links, vw])

  const currentItem = items.find((it) => it.key === currentKey)
  const current = currentItem ? (currentItem.tasks[groupActive[currentItem.key] ?? 0] ?? currentItem.tasks[0]).id : null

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
      >
        {(lesson.description ?? []).length > 0 && (
          <ul className="poster__list">
            {lesson.description.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
      </Poster>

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

      {tasks.length > 0 && ready && (
        <section className="section" id="homework" aria-label="Домашнее задание">
          {!open ? (
            <HwCover
              entries={entries}
              begun={begun}
              finished={finished}
              passed={passed}
              solved={solved}
              xpEarned={xpEarned}
              xpMax={xpMax}
              resumeNumber={resume.number}
              printHref={links ? href.print(course.id, lesson.id) : null}
              onStart={start}
            />
          ) : (
            <>
              <div className="hw-head">
                <h2 className="section-title">Домашнее задание</h2>
                <div className="hw-head__stat">
                  Решено {solved} из {tasks.length} · {xpEarned} XP
                </div>
              </div>
              {links && (
                <a className="print-link" href={href.print(course.id, lesson.id)}>
                  <PrintIcon />
                  Версия для печати
                </a>
              )}

              <div className="hw-body">
                <HwToc entries={entries} current={current} onGo={goTo} solved={solved} xpEarned={xpEarned} />
                <HwStrip entries={entries} current={current} onGo={goTo} stripRef={stripRef} />
                <div className="hw">
                  {items.map((it) =>
                    it.group ? (
                      <TaskGroup
                        key={it.key}
                        id={it.key}
                        group={it.group}
                        firstNumber={it.first}
                        st={st}
                        taskProps={taskProps}
                        active={groupActive[it.key] ?? 0}
                        onActive={(i) => setGroupActive((g) => ({ ...g, [it.key]: i }))}
                      />
                    ) : (
                      <TaskCard
                        key={it.key}
                        id={it.key}
                        props={taskProps(it.tasks[0])}
                        number={it.first}
                        open={Boolean(expanded[it.key])}
                        onToggle={() => setExpanded((x) => ({ ...x, [it.key]: !x[it.key] }))}
                      />
                    ),
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {finished && ready && (
        <section className={`done ${passed ? 'done--ok' : solved > 0 ? 'done--fine' : ''}`} aria-live="polite">
          <h2 className="done__title">{perfect ? 'Идеально!' : passed ? 'Молодец!' : solved > 0 ? 'Ура, урок завершён!' : 'Урок завершён'}</h2>
          <p className="done__text">
            {perfect
              ? `Все задачи решены без ошибок и подсказок — ${xpEarned} XP из ${xpMax}.`
              : passed
                ? `Урок пройден: все задачи решены. Заработано ${xpEarned} XP из ${xpMax}.`
                : solved > 0
                  ? `Решено ${solved} из ${tasks.length} — это уже здорово. Заработано ${xpEarned} XP из ${xpMax}.`
                  : 'Засчитанных задач нет, зато все решения открыты — разберите их.'}
          </p>
        </section>
      )}
      {salute > 0 && <Confetti amount={salute} onDone={() => setSalute(0)} />}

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
