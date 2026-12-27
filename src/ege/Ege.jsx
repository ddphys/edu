// Teacher page for grading the physics EGE.
// Routes cover grading (#/ege), history (#/ege/history) and students (#/ege/students).
// Load this module separately to keep its code off student pages.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import './ege.css'
import { href } from '../routes.js'
import { examsOf, sortStudents, today } from './calc.js'
import { createLocalEgeStore } from './store.js'
import { withServerSync } from './sync.js'
import { useOnestFont } from './ui.jsx'
import CheckView from './CheckView.jsx'
import HistoryView from './HistoryView.jsx'
import StudentsView from './StudentsView.jsx'

// The data lives in the browser (store.js). A server build also keeps it in the database (sync.js).
let storeInstance = null
const getStore = () =>
  (storeInstance ??= import.meta.env?.VITE_BACKEND === 'server' ? withServerSync(createLocalEgeStore()) : createLocalEgeStore())


const SEL_KEY = 'ege-blank-sel'
function loadSel() {
  try {
    return JSON.parse(localStorage.getItem(SEL_KEY) || 'null') || {}
  } catch {
    return {}
  }
}
function saveSel(sel) {
  try {
    localStorage.setItem(SEL_KEY, JSON.stringify(sel))
  } catch {
    /* Skip saving the selection. */
  }
}

const newId = () => 'x' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36)

const SAVE_TEXT = { loading: 'загрузка', ok: 'сохранено', saving: 'сохраняю…', err: 'не сохранилось' }

// Field labels for conflicting copies
const FIELD = { title: 'Название', date: 'Дата', name: 'Имя', goal: 'Цель', studentId: 'Ученик' }
const fieldName = (key) => (key.startsWith('scores.') ? `Задание ${key.slice(7)}` : (FIELD[key] ?? key))
const shown = (v) => (v === undefined || v === null || v === '' ? '—' : String(v))

// The same record can diverge in two tabs or on two computers sharing a file.
// Show both versions of each conflicting field and let the user choose.
function Conflicts({ conflicts, data, store }) {
  if (!conflicts.length) return null
  const nameOf = (c) => {
    if (c.kind === 'students') return data.students.find((s) => s.id === c.id)?.name || 'Ученик'
    const e = data.exams.find((x) => x.id === c.id)
    const st = data.students.find((s) => s.id === e?.studentId)
    return `${e?.title || 'Пробник'}${st?.name ? ` · ${st.name}` : ''}`
  }
  return (
    <section className="e-conflicts" role="alert" aria-label="Расхождения копий">
      {conflicts.map((c) => (
        <div className="e-conflict" key={`${c.kind}/${c.id}`}>
          <p>
            <b>{nameOf(c)}</b>: изменено в двух местах по-разному. Сейчас показана более поздняя версия, проверь и выбери.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Поле</th>
                <th scope="col">Сейчас</th>
                <th scope="col">Другая копия</th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row">{fieldName(r.key)}</th>
                  <td>{shown(r.current)}</td>
                  <td>{shown(r.other)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="e-conflict__btns">
            <button type="button" className="e-btn e-btn--pri" onClick={() => store.resolve(c.kind, c.id, 'keep')}>
              Оставить как сейчас
            </button>
            <button type="button" className="e-btn" onClick={() => store.resolve(c.kind, c.id, 'other')}>
              Взять из другой копии
            </button>
          </div>
        </div>
      ))}
    </section>
  )
}

export default function Ege({ view = 'check' }) {
  useOnestFont()
  const store = getStore()
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const ready = data.status !== 'loading'
  const [sel, setSel] = useState(loadSel)
  const [toastText, setToastText] = useState(null)
  const [formFor, setFormFor] = useState(null) // null closes the form, 'new' adds a student and an ID selects an existing student.
  const toastTimer = useRef(0)

  const toast = (text, ms = 2600) => {
    setToastText(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastText(null), ms)
  }

  // Storage notifications such as file connection and write failure
  const noticeId = data.notice?.id
  useEffect(() => {
    if (data.notice) toast(data.notice.text, 4000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noticeId])

  useEffect(() => {
    document.title = 'Бланк ЕГЭ'
  }, [])

  // Restore the selected student and practice exam. If unavailable, use the first student and their latest exam.
  const students = sortStudents(data.students)
  const student = students.find((s) => s.id === sel.sid) ?? students[0] ?? null
  const exams = student ? examsOf(data.exams, student.id) : []
  const exam = exams.find((e) => e.id === sel.eid) ?? exams.at(-1) ?? null

  const select = (next) => {
    setSel(next)
    saveSel(next)
  }
  const go = (v) => {
    if (window.location.hash !== href.ege(v)) window.location.hash = href.ege(v)
  }

  const actions = {
    selectStudent: (id) => select({ sid: id, eid: null }),
    selectExam: (id) => select({ sid: student?.id, eid: id }),
    setScore(n, v) {
      if (!exam) return
      const scores = { ...exam.scores }
      if (scores[n] === v) delete scores[n]
      else scores[n] = v
      store.put('exams', { ...exam, scores })
    },
    newExam() {
      if (!student) return
      const e = { id: newId(), studentId: student.id, title: 'Пробник ' + (exams.length + 1), date: today(), scores: {}, createdAt: Date.now() }
      store.put('exams', e)
      select({ sid: student.id, eid: e.id })
      go('check')
    },
    updateExam: (e, patch) => store.put('exams', { ...e, ...patch }),
    deleteExam(id) {
      store.remove('exams', id)
      if (exam?.id === id) select({ sid: student?.id, eid: null })
    },
    saveStudent(id, name, goal) {
      const old = id && data.students.find((s) => s.id === id)
      if (old) store.put('students', { ...old, name, goal })
      else {
        const ns = { id: newId(), name, goal, createdAt: Date.now() }
        store.put('students', ns)
        select({ sid: ns.id, eid: null })
      }
      setFormFor(null)
    },
    deleteStudent(id) {
      for (const e of examsOf(data.exams, id)) store.remove('exams', e.id)
      store.remove('students', id)
      if (student?.id === id) select({})
      setFormFor(null)
    },
    addStudent() {
      go('students')
      setFormFor('new')
    },
  }

  const nudge =
    store.file?.supported && ready && data.file.state !== 'ready' ? (data.file.state === 'none' ? 'подключи файл данных' : 'файл не подключён') : null

  return (
    <div className="ege">
      <div className="e-app">
        <header className="e-top">
          <div className="e-brand">
            <h1>Бланк ЕГЭ</h1>
            <span className="e-savestate" data-k={data.status} role="status">
              {SAVE_TEXT[data.status]}
            </span>
            {data.status === 'err' && (
              <button type="button" className="e-nudge e-retry" onClick={() => store.retry()}>
                повторить
              </button>
            )}
            {nudge && (
              <a className="e-nudge" href={href.ege('students')}>
                {nudge}
              </a>
            )}
          </div>
          <nav className="e-nav" aria-label="Разделы">
            <a href={href.ege()} aria-current={view === 'check' ? 'page' : undefined}>
              Проверка
            </a>
            <a href={href.ege('history')} aria-current={view === 'history' ? 'page' : undefined}>
              История
            </a>
            <a href={href.ege('students')} aria-current={view === 'students' ? 'page' : undefined}>
              Ученики
            </a>
          </nav>
          <div className="e-who">
            <label className="e-sr" htmlFor="e-student">
              Ученик
            </label>
            <select id="e-student" value={student?.id ?? ''} disabled={!students.length} onChange={(ev) => actions.selectStudent(ev.target.value)}>
              {!students.length && <option value="">{ready ? 'Нет учеников' : 'Загрузка…'}</option>}
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || 'Без имени'}
                </option>
              ))}
            </select>
          </div>
        </header>

        <Conflicts conflicts={data.conflicts ?? []} data={data} store={store} />

        {view === 'check' && <CheckView ready={ready} student={student} exam={exam} exams={exams} actions={actions} toast={toast} />}
        {view === 'history' && (
          <HistoryView
            student={student}
            exams={exams}
            selectedId={exam?.id}
            actions={actions}
            onOpen={(id) => {
              actions.selectExam(id)
              go('check')
            }}
          />
        )}
        {view === 'students' && (
          <StudentsView
            ready={ready}
            students={students}
            allExams={data.exams}
            file={store.file}
            fileState={data.file}
            formFor={formFor}
            setFormFor={setFormFor}
            actions={actions}
            onPick={(id) => {
              actions.selectStudent(id)
              go('check')
            }}
            toast={toast}
          />
        )}
      </div>
      {toastText && (
        <div className="e-toast" role="status">
          {toastText}
        </div>
      )}
    </div>
  )
}

