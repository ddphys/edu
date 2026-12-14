import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import Catalog from './components/Catalog.jsx'
import Lesson from './components/Lesson.jsx'
import LessonList from './components/LessonList.jsx'
import PrintSheet from './components/PrintSheet.jsx'
import { ImagesContext } from './components/Math.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'
import { forgetStarted } from './components/hwStarted.js'
import { totalXp } from './api/progress.js'
import { href, legacyTarget, parseRoute } from './routes.js'
import { useTopbarAutoHide } from './topbarHide.js'
import { useStore } from './store.jsx'

const pct = (x) => Math.round(x * 100) + '%'

// Редактор курса подгружается отдельно: на страницу ученика его код не попадает
const Admin = lazy(() => import('./admin/Admin.jsx'))
// Бланк проверки ЕГЭ — тоже отдельным файлом, курсы ему не нужны
const Ege = lazy(() => import('./ege/Ege.jsx'))
// Тренажёры — тоже отдельным файлом: код и шрифты скачиваются, только когда ученик открыл тренажёр
const Trainers = lazy(() => import('./trainers/Trainers.jsx'))

const currentRoute = () => parseRoute(window.location.hash)

function NotFound({ what }) {
  return (
    <div className="notfound">
      <h1>{what} не найден</h1>
      <p className="muted">Возможно, ссылка устарела или в ней опечатка.</p>
      <a className="btn btn--primary" href={href.catalog()}>
        К списку курсов
      </a>
    </div>
  )
}

// Хранилище браузера отказало в записи: ответы засчитаны, но после закрытия вкладки пропадут.
// Ученик может повторить запись или скачать копию.
function StorageAlert({ actions }) {
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  async function retry() {
    setBusy(true)
    try {
      await actions.retrySave()
    } finally {
      setBusy(false)
      setTried(true)
    }
  }
  async function download() {
    const text = await actions.exportData()
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `progress-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="save-alert" role="alert">
      <p>
        <b>Прогресс не сохраняется.</b> Браузер не дал записать данные: ответы засчитаны только в этой вкладке и пропадут после её закрытия.
        {tried && ' Повторить не получилось.'}
      </p>
      <div className="save-alert__actions">
        <button type="button" className="btn btn--primary btn--small" onClick={retry} disabled={busy}>
          {busy ? 'Сохраняю…' : 'Повторить сохранение'}
        </button>
        <button type="button" className="btn btn--white btn--small" onClick={download}>
          Скачать копию
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const { status, error, content, progress, hideXp, actions, api, storage } = useStore()
  const [route, setRoute] = useState(currentRoute)
  const [showRules, setShowRules] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  // Телефон: шапка уходит при прокрутке вниз и возвращается от движения вверх. Открытое меню держит её на месте
  const topbarHidden = useTopbarAutoHide() && !showRules && !showSettings
  useLayoutEffect(() => {
    const root = document.documentElement
    if (topbarHidden) root.dataset.topbar = 'hidden'
    else delete root.dataset.topbar
  }, [topbarHidden])

  useEffect(() => {
    const onHash = () => {
      setRoute(currentRoute())
      setShowRules(false)
      setShowSettings(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Всплывающие окна в шапке (правила опыта и настройки) закрываются по Esc и по щелчку мимо них
  useEffect(() => {
    if (!showRules && !showSettings) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setShowRules(false)
      setShowSettings(false)
    }
    const onDown = (e) => {
      if (showRules && !e.target.closest?.('.rules, .xp')) setShowRules(false)
      if (showSettings && !e.target.closest?.('.settings-pop, .settings-btn')) setShowSettings(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [showRules, showSettings])

  const ready = status === 'ready'
  const course = ready && route.courseId ? content.courses.find((c) => c.id === route.courseId) : null
  const lessons = course?.lessons ?? []
  const index = route.page === 'lesson' || route.page === 'print' ? lessons.findIndex((l) => l.id === route.lessonId) : -1
  const lesson = lessons[index]

  // Старая ссылка #/lesson/l1 — подменяем адрес на новый (кнопка «Назад» при этом не ломается)
  const redirect = ready && route.page === 'legacy-lesson' ? legacyTarget(route.lessonId, content) : null
  useEffect(() => {
    if (redirect) window.location.replace(redirect)
  }, [redirect])

  // Картинки курса: имя файла → адрес и размер
  const images = useMemo(
    () => (name) => (course?.images?.[name] ? { src: api.imageUrl(course.id, name), ...course.images[name] } : null),
    [api, course],
  )

  const title = ready && route.page !== 'ege' ? [route.page === 'trainers' ? 'Тренажёры' : lesson?.title, course?.title, content.site.title].filter(Boolean).join(' · ') : ''
  useEffect(() => {
    if (title) document.title = title
  }, [title])

  // Вид страницы зависит от того, что открыто: у страниц ученика — белый лист (см. начало styles.css)
  useLayoutEffect(() => {
    document.documentElement.dataset.page = route.page
  }, [route.page])

  if (route.page === 'admin')
    return (
      <Suspense fallback={<div className="page muted">Открываем редактор…</div>}>
        <Admin />
      </Suspense>
    )

  if (route.page === 'ege')
    return (
      <Suspense fallback={<div className="page muted">Открываем бланк…</div>}>
        <Ege view={route.view} />
      </Suspense>
    )

  if (status === 'loading' || redirect) return <div className="page muted">Загрузка…</div>
  // Тренажёру курсы не нужны: при сбое их загрузки он всё равно открывается
  if (status === 'error' && route.page === 'trainers')
    return (
      <div className="page page--tr">
        <Suspense fallback={<div className="muted">Открываем тренажёр…</div>}>
          <Trainers route={route} />
        </Suspense>
      </div>
    )
  if (status === 'error')
    return (
      <div className="page">
        <p>Не удалось загрузить курсы. Проверьте связь и попробуйте ещё раз.</p>
        <p className="muted">{String(error?.message ?? error)}</p>
        <p>
          <button type="button" className="btn btn--primary" onClick={() => actions.reload()}>
            Повторить
          </button>{' '}
          <a className="btn btn--ghost" href={href.trainers()}>
            К тренажёрам
          </a>
        </p>
      </div>
    )

  const { site, courses } = content
  const xpLevels = course ? Object.values(course.levelXp) : []
  const reset = () => {
    const msg = hideXp
      ? `Сбросить весь прогресс по курсу «${course.title}»?`
      : `Сбросить весь прогресс и XP по курсу «${course.title}»?`
    if (!confirm(msg)) return
    actions.resetProgress(course.id)
    // Домашние задания курса снова начинаются с обложки «Приступить к ДЗ»
    forgetStarted(course.id)
  }

  // Каталог, курс и урок открываются плакатной шапкой во всю ширину окна — она встаёт вплотную к шапке сайта
  const poster = Boolean(route.page === 'catalog' || (route.page === 'course' && course) || (route.page === 'lesson' && lesson))

  // Курс из адреса есть в списке, но не загрузился из-за связи — это не «курс не найден»
  const courseFailed = Boolean(route.courseId && !course && content.failed?.includes(route.courseId))

  let body
  if (route.page === 'catalog')
    body = (
      <Catalog
        site={site}
        courses={courses}
        progress={progress}
        imageUrl={(c, name) => api.imageUrl(c.id, name)}
        hideXp={hideXp}
        failed={content.failed?.length ?? 0}
        onRetry={() => actions.reload()}
      />
    )
  else if (route.page === 'legacy-lesson') body = <NotFound what="Урок" />
  else if (route.page === 'trainers')
    body = (
      <Suspense fallback={<div className="muted">Открываем тренажёр…</div>}>
        <Trainers route={route} />
      </Suspense>
    )
  else if (courseFailed)
    body = (
      <div className="notfound">
        <h1>Курс не загрузился</h1>
        <p className="muted">Проверьте связь и попробуйте ещё раз.</p>
        <button type="button" className="btn btn--primary" onClick={() => actions.reload()}>
          Повторить
        </button>
      </div>
    )
  else if (!course) body = <NotFound what={route.page === 'unknown' ? 'Адрес' : 'Курс'} />
  else if (route.page === 'course') body = <LessonList course={course} progress={progress.courses[course.id]} onReset={reset} hideXp={hideXp} />
  else if (!lesson) body = <NotFound what="Урок" />
  else if (route.page === 'print') body = <PrintSheet key={`${course.id}/${lesson.id}`} course={course} lesson={lesson} number={index + 1} />
  else body = <Lesson key={`${course.id}/${lesson.id}`} course={course} lesson={lesson} number={index + 1} prev={lessons[index - 1]} next={lessons[index + 1]} />

  return (
    <ImagesContext.Provider value={images}>
      <header className="topbar">
        <div className="topbar__in">
          <div className="topbar__title">
            <a href={href.catalog()}>{site.title || 'Курсы'}</a>
            {course && (
              <>
                <span className="topbar__sep" aria-hidden="true">
                  /
                </span>
                <a href={href.course(course.id)}>{course.title}</a>
              </>
            )}
          </div>
          <div className="topbar__right">
            <nav className="topbar__links" aria-label="Разделы сайта">
              <a className={`topbar__nav${route.page === 'trainers' ? ' is-on' : ''}`} href={href.trainers()}>
                Тренажёры
              </a>
              <a className="topbar__nav" href="./formuly/">
                Формулы
              </a>
              <a className="topbar__nav" href={href.ege()} aria-label="Подсчёт баллов ЕГЭ">
                <span className="topbar__ege-full">Подсчёт баллов ЕГЭ</span>
                <span className="topbar__ege-short">Баллы ЕГЭ</span>
              </a>
            </nav>
            <ThemeToggle />
            <button
              type="button"
              className={`settings-btn${showSettings ? ' is-on' : ''}`}
              title="Настройки"
              aria-label="Настройки"
              aria-expanded={showSettings}
              onClick={() => {
                setShowSettings((v) => !v)
                setShowRules(false)
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
            {!hideXp && (
              <button
                className="xp"
                onClick={() => {
                  setShowRules((v) => !v)
                  setShowSettings(false)
                }}
                title="Как начисляется опыт"
                aria-expanded={showRules}
              >
                {totalXp(progress)} XP <span className="xp__q">?</span>
              </button>
            )}
          </div>
        </div>
        {showSettings && (
          <div className="topbar__in topbar__in--pop">
            <div className="rules settings-pop" role="dialog" aria-label="Настройки">
              <h2 className="rules__title">Настройки</h2>
              <label className="settings-pop__item">
                <input type="checkbox" checked={hideXp} onChange={(e) => actions.setHideXp(e.target.checked)} />
                <span>Скрывать XP</span>
              </label>
            </div>
          </div>
        )}
        {showRules && !hideXp && (
          <div className="topbar__in topbar__in--pop">
            <div className="rules" role="dialog" aria-label="Как начисляется опыт">
              <h2 className="rules__title">Как начисляется опыт</h2>
              {course ? (
                <>
                  <dl className="rules__facts">
                    <div>
                      <dt>за задачу</dt>
                      <dd>
                        {Math.min(...xpLevels)}–{Math.max(...xpLevels)} XP
                      </dd>
                    </div>
                    <div>
                      <dt>ошибка</dt>
                      <dd>−{pct(course.errorPenalty)}</dd>
                    </div>
                    <div>
                      <dt>подсказка</dt>
                      <dd>−{pct(course.hintPenalty)}</dd>
                    </div>
                  </dl>
                  <ul className="rules__list">
                    <li>Чем сложнее задача, тем она дороже. Ошибка и подсказка снимают часть её цены.</li>
                    <li>Решили сами — получите не меньше {pct(course.minShare)} цены.</li>
                    <li>«Я не знаю» открывает решение, но XP за задачу не будет.</li>
                    <li>
                      В этом курсе у вас {totalXp(progress, course.id)} XP. В шапке — сумма по всем курсам.
                    </li>
                  </ul>
                </>
              ) : (
                <ul className="rules__list">
                  <li>XP начисляется за решённые задачи. В шапке — сумма по всем курсам.</li>
                  <li>Чем сложнее задача, тем она дороже. Ошибки и подсказки уменьшают награду.</li>
                  <li>«Я не знаю» открывает решение, но XP за задачу не будет.</li>
                </ul>
              )}
            </div>
          </div>
        )}
      </header>

      {storage && !storage.ok && <StorageAlert actions={actions} />}
      <div className={`page ${poster ? 'page--poster' : ''} ${route.page === 'trainers' ? 'page--tr' : ''}`}>{body}</div>
    </ImagesContext.Provider>
  )
}
