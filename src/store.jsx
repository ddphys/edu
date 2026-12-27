import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

// Shared content, student progress and problem actions.
// Components access data only through api/index.js.
const StoreContext = createContext(null)
export const useStore = () => useContext(StoreContext)

const key = (courseId, taskId) => `${courseId}/${taskId}`

// Reload state when another tab changes these localStorage keys.
// edu-sync: the network implementation marks that progress changed on the server
const SHARED_KEYS = ['edu-progress-v2', 'edu-progress-v1', 'edu-settings-v1', 'edu-sync']

export function StoreProvider({ api, children }) {
  const [data, setData] = useState({ status: 'loading' })
  const [progress, setProgress] = useState(null)
  const [settings, setSettings] = useState({ hideXp: false })
  // Hints, explanations and correct answers the student has unlocked.
  const [revealed, setRevealed] = useState({})
  // Browser persistence status { ok, failing }. Warn the student when ok is false.
  const [storage, setStorage] = useState(() => api.getStorage?.() ?? { ok: true, failing: [] })
  const revealedRef = useRef(revealed)
  revealedRef.current = revealed

  useEffect(() => api.subscribeStorage?.(setStorage), [api])

  // Refresh progress and unlocked content after another tab writes.
  // Avoid showing stale state or asking students to repeat solved problems.
  const sync = useCallback(async () => {
    const [saved, savedSettings] = await Promise.all([api.getProgress(), api.getSettings ? api.getSettings() : null])
    setProgress(saved)
    if (savedSettings) setSettings(savedSettings)
    const byCourse = {}
    for (const k of Object.keys(revealedRef.current)) {
      const [courseId, taskId] = k.split('/')
      ;(byCourse[courseId] ??= []).push(taskId)
    }
    for (const [courseId, ids] of Object.entries(byCourse)) {
      const map = await api.getRevealed(courseId, ids)
      setRevealed((r) => ({ ...r, ...Object.fromEntries(Object.entries(map).map(([id, v]) => [key(courseId, id), v])) }))
    }
  }, [api])

  useEffect(() => {
    if (data.status !== 'ready') return
    const onStorage = (e) => {
      if (e.key === null || SHARED_KEYS.includes(e.key)) sync().catch(() => {})
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [data.status, sync])

  const load = useCallback(async () => {
    try {
      const [content, viewer, saved, savedSettings] = await Promise.all([
        api.getContent(),
        api.getViewer(),
        api.getProgress(),
        api.getSettings ? api.getSettings() : { hideXp: false },
      ])
      setProgress(saved)
      setSettings(savedSettings ?? { hideXp: false })
      setData({ status: 'ready', content, viewer })
    } catch (error) {
      setData({ status: 'error', error })
    }
  }, [api])

  useEffect(() => {
    load()
  }, [load])

  const actions = useMemo(() => {
    const putTask = (courseId, taskId, result) => {
      setRevealed((r) => ({ ...r, [key(courseId, taskId)]: result.revealed }))
      if (['noop', 'locked', 'invalid'].includes(result.kind)) return
      setProgress((p) => {
        const course = p.courses[courseId] ?? { tasks: {}, quiz: {} }
        return { ...p, courses: { ...p.courses, [courseId]: { ...course, tasks: { ...course.tasks, [taskId]: result.state } } } }
      })
    }
    const putQuiz = (courseId, lessonId, index, saved) =>
      setProgress((p) => {
        const course = p.courses[courseId] ?? { tasks: {}, quiz: {} }
        const quiz = { ...course.quiz, [lessonId]: { ...course.quiz?.[lessonId], [index]: saved } }
        return { ...p, courses: { ...p.courses, [courseId]: { ...course, quiz } } }
      })
    const taskAction = (method) => async (courseId, taskId, ...args) => {
      const result = await api[method](courseId, taskId, ...args)
      putTask(courseId, taskId, result)
      // noop means the problem is already complete, possibly in another tab. Show the saved state.
      if (result.kind === 'noop') setProgress(await api.getProgress())
      return result
    }

    return {
      // Retry a failed network load by fetching fresh content in place.
      // Keep progress and entered answers.
      async reload() {
        api.invalidateContent?.()
        await load()
      },
      // Retry failed writes and return { ok, failing }.
      async retrySave() {
        const next = await api.retrySave()
        setStorage(next)
        return next
      },
      exportData: () => api.exportData(),
      // Load unlocked content for all problems in the lesson.
      async loadRevealed(courseId, taskIds) {
        const map = await api.getRevealed(courseId, taskIds)
        setRevealed((r) => ({ ...r, ...Object.fromEntries(Object.entries(map).map(([id, v]) => [key(courseId, id), v])) }))
      },
      takeHint: taskAction('takeHint'),
      submitAnswer: taskAction('submitAnswer'),
      skipTask: taskAction('skipTask'),
      async answerQuiz(courseId, lessonId, index, choice, options) {
        const result = await api.answerQuiz(courseId, lessonId, index, choice, options)
        putQuiz(courseId, lessonId, index, result.saved)
        return result
      },
      async skipQuizRetry(courseId, lessonId, index) {
        const result = await api.skipQuizRetry(courseId, lessonId, index)
        putQuiz(courseId, lessonId, index, result.saved)
        return result
      },
      async resetProgress(courseId) {
        setProgress(await api.resetProgress(courseId))
        setRevealed({})
      },
      async saveSettings(patch) {
        const next = await api.saveSettings(patch)
        setSettings(next)
        return next
      },
      async setHideXp(hideXp) {
        const next = await api.saveSettings({ hideXp: Boolean(hideXp) })
        setSettings(next)
        return next
      },
    }
  }, [api, load])

  const value = useMemo(
    () => ({
      ...data,
      api,
      progress,
      settings,
      storage,
      hideXp: Boolean(settings?.hideXp),
      actions,
      revealedOf: (courseId, taskId) => revealed[key(courseId, taskId)],
    }),
    [data, api, progress, settings, storage, actions, revealed],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
