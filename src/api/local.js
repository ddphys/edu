// Browser implementation of api/index.js. Use source for content, kv for progress strings and
// files for solution photos. Student pages, editor previews and tests supply different sources and
// stores.
import { mergeCourse } from '../content/format.js'
import { courseTasks } from '../lib.js'
import { applyHint, applyQuizAnswer, applySkip, applySubmit, normalize, revealedFor } from './engine.js'
import { addEvent, readJournal, writeJournal } from './attempts.js'
import { emptyCourseProgress, readProgress, writeProgress } from './progress.js'
import { normalizeSettings, readSettings, writeSettings } from './settings.js'

// Task outcomes recorded in the attempt log
export const LOGGED = { wrong: 'wrong', correct: 'correct', invalid: 'invalid', hint: 'hint', skipped: 'skip' }

// Prevent tabs from overwriting each other's work (D02). Reread progress and the log before each
// action, change only its task or question and save immediately. Never overwrite newer changes
// with a stale snapshot.
//
// On write failure (D01), queue changes in tab memory and apply them on every read. Return stored:
// false and report failure via getStorage(). retrySave() retries the write. exportData() supplies
// a downloadable copy.
export function createLocalApi({ source, kv, files = null, now = () => Date.now(), viewer = {} }) {
  let publicPromise = null
  const fullPromises = {}
  let progress = null
  let legacyCourse = undefined
  let settings = null
  // Pending writes include in-place progress updates and log events.
  let pendingProgress = []
  let pendingEvents = []
  let pendingSettings = false
  // Track unsaved data by type 'progress' | 'journal' | 'settings'
  const failing = new Set()
  const storageListeners = new Set()

  // Evict failed loads so resubmitting or retrying fetches fresh content without a page reload or
  // lost input. Only remove the original entry to avoid interfering with invalidateContent or newer
  // requests.
  const forgetOnFail = (promise, drop) => {
    promise.catch(() => drop(promise))
    return promise
  }

  const getContent = () =>
    (publicPromise ??= forgetOnFail(source.loadPublic(), (p) => {
      if (publicPromise === p) publicPromise = null
    }))

  // Full course with answers and a task lookup by ID
  const getFull = (courseId) =>
    (fullPromises[courseId] ??= forgetOnFail(
      (async () => {
        const { courses } = await getContent()
        const pub = courses.find((c) => c.id === courseId)
        if (!pub) throw new Error(`Курс «${courseId}» не найден`)
        const course = mergeCourse(pub, await source.loadPrivate(courseId))
        return { course, tasks: new Map(courseTasks(course).map((t) => [t.id, t])) }
      })(),
      (p) => {
        if (fullPromises[courseId] === p) delete fullPromises[courseId]
      },
    ))

  async function getTask(courseId, taskId) {
    const { course, tasks } = await getFull(courseId)
    const task = tasks.get(taskId)
    if (!task) throw new Error(`Задача «${taskId}» не найдена в курсе «${courseId}»`)
    return { course, task }
  }

  // Storage status
  const storageState = () => ({ ok: failing.size === 0, failing: [...failing] })
  function mark(what, ok) {
    const was = failing.has(what)
    if (ok) failing.delete(what)
    else failing.add(what)
    if (was !== failing.has(what)) for (const fn of [...storageListeners]) fn(storageState())
    return ok
  }

  // Read fresh progress and apply this tab's pending changes. Call synchronously just before
  // updating and saving. Never await between read and write.
  function refresh() {
    const fresh = readProgress(kv, legacyCourse)
    for (const change of pendingProgress) change(fresh)
    progress = fresh
    return progress
  }

  async function loadProgress() {
    if (legacyCourse === undefined) {
      const { site } = await getContent()
      legacyCourse = site.legacyCourse ?? site.courses?.[0] ?? null
    }
    return refresh()
  }

  // Apply a progress update and return whether it was saved.
  function commit(change) {
    change(progress)
    const ok = writeProgress(kv, progress)
    if (ok) pendingProgress = []
    else pendingProgress.push(change)
    return mark('progress', ok)
  }

  const courseOf = (p, courseId) => (p.courses[courseId] ??= emptyCourseProgress())
  const savedTasks = (courseId) => progress.courses[courseId]?.tasks ?? {}
  const loadSettings = () => (settings ??= readSettings(kv))

  // Attempt log for wrong answers, time and hints (see attempts.js)
  function writeEvents(events) {
    const journal = readJournal(kv)
    for (const e of [...pendingEvents, ...events]) addEvent(journal, e)
    const ok = writeJournal(kv, journal)
    pendingEvents = ok ? [] : [...pendingEvents, ...events]
    mark('journal', ok)
    return journal
  }
  const log = (event) => writeEvents([{ at: now(), ...event }])

  // Read fresh state, apply the rule and save. Log submitted input and time on screen (meta.ms)
  // without using that metadata for grading. If another tab already solved the task, the rule
  // returns noop to prevent duplicate XP.
  async function act(courseId, taskId, rule, { input, meta } = {}) {
    const { course, task } = await getTask(courseId, taskId)
    await loadProgress()
    const result = rule(course, task, normalize(savedTasks(courseId)[taskId]))
    let stored = failing.size === 0
    if (result.kind !== 'noop' && result.kind !== 'locked' && result.kind !== 'invalid') {
      const state = result.state
      stored = commit((p) => void (courseOf(p, courseId).tasks[taskId] = state))
    }
    if (LOGGED[result.kind])
      log({ course: courseId, task: taskId, kind: LOGGED[result.kind], input, ms: meta?.ms, hints: result.state.hintsUsed, errors: result.state.errors })
    return { ...result, revealed: revealedFor(task, result.state), stored }
  }

  return {
    getContent,

    async getViewer() {
      // Without a server there are no accounts or plans. Everyone can attach a solution.
      return { features: { attachSolution: Boolean(files), ...viewer.features } }
    },

    // Reread on every call to catch changes from other tabs.
    async getProgress() {
      return structuredClone(await loadProgress())
    },

    // Browser storage status { ok, failing: ['progress' | 'journal' | 'settings'] }
    getStorage: () => storageState(),
    // Call fn(status) when writes start failing or recover.
    subscribeStorage(fn) {
      storageListeners.add(fn)
      return () => storageListeners.delete(fn)
    },

    // Retry pending writes and return the new storage status.
    async retrySave() {
      if (failing.has('progress')) {
        await loadProgress()
        commit(() => {})
      }
      if (failing.has('journal')) writeEvents([])
      if (failing.has('settings')) mark('settings', writeSettings(kv, loadSettings()))
      return storageState()
    },

    // Export all tab data, including pending changes, as downloadable JSON.
    async exportData() {
      await loadProgress()
      const journal = readJournal(kv)
      for (const e of pendingEvents) addEvent(journal, e)
      return JSON.stringify({ app: 'edu', exportedAt: new Date(now()).toISOString(), progress, attempts: journal, settings: loadSettings() }, null, 1)
    },

    async getSettings() {
      return { ...loadSettings() }
    },

    async saveSettings(patch) {
      const current = loadSettings()
      const next = normalizeSettings({ ...current, ...(patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {}) })
      settings = next
      mark('settings', writeSettings(kv, next))
      return { ...next }
    },

    async getRevealed(courseId, taskIds) {
      const { tasks } = await getFull(courseId)
      await loadProgress()
      const saved = savedTasks(courseId)
      const out = {}
      for (const id of taskIds) if (tasks.has(id)) out[id] = revealedFor(tasks.get(id), saved[id])
      return out
    },

    takeHint: (courseId, taskId, meta) => act(courseId, taskId, (course, task, state) => applyHint(task, state), { meta }),
    submitAnswer: (courseId, taskId, input, meta) =>
      act(courseId, taskId, (course, task, state) => applySubmit(course, task, state, input, now()), { input, meta }),
    skipTask: (courseId, taskId, meta) => act(courseId, taskId, (course, task, state) => applySkip(task, state), { meta }),

    // Log trainer attempts outside courses as { course: 'trainer-…', task, kind: 'wrong' | 'correct', input?, ms? }.
    async logAttempt(event) {
      log(event)
    },

    // Full attempt log { version, events }
    async getAttempts() {
      const journal = readJournal(kv)
      for (const e of pendingEvents) addEvent(journal, e)
      return journal
    },

    async answerQuiz(courseId, lessonId, index, choice, options = {}) {
      const { course } = await getFull(courseId)
      const question = course.lessons.find((l) => l.id === lessonId)?.quiz?.[index]
      if (!question) throw new Error('Вопрос не найден')
      await loadProgress()
      const saved = applyQuizAnswer(question, progress.courses[courseId]?.quiz?.[lessonId]?.[index], choice, options)
      const stored = commit((p) => void ((courseOf(p, courseId).quiz[lessonId] ??= {})[index] = saved))
      return { saved: { ...saved }, correct: question.correct, explain: question.explain ?? null, stored }
    },

    // Skipping the retry at the end of a video uses up the only retry.
    async skipQuizRetry(courseId, lessonId, index) {
      await loadProgress()
      const saved = { ...progress.courses[courseId]?.quiz?.[lessonId]?.[index], retried: true }
      const stored = commit((p) => void ((courseOf(p, courseId).quiz[lessonId] ??= {})[index] = saved))
      return { saved: { ...saved }, stored }
    },

    async resetProgress(courseId) {
      await loadProgress()
      // Keep the log and record the reset.
      writeEvents((courseId ? [courseId] : Object.keys(progress.courses)).map((id) => ({ at: now(), course: id, kind: 'reset' })))
      commit((p) => {
        if (courseId) delete p.courses[courseId]
        else p.courses = {}
      })
      return structuredClone(progress)
    },

    imageUrl: (courseId, name) => source.imageUrl(courseId, name),

    // Solution photos
    listAttachments: async (courseId, taskId) => (files ? files.list(courseId, taskId) : []),
    addAttachment: async (courseId, taskId, file) => (files ? files.add(courseId, taskId, file) : []),
    removeAttachment: async (courseId, taskId, id) => (files ? files.remove(courseId, taskId, id) : []),

    // Clear cached content when the preview draft changes.
    invalidateContent() {
      publicPromise = null
      for (const key of Object.keys(fullPromises)) delete fullPromises[key]
    },
  }
}
