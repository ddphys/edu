// Локальная реализация интерфейса (описан в api/index.js): всё происходит в браузере.
// Контент берётся из источника (source), прогресс хранится в хранилище строк (kv),
// фото решений — в хранилище файлов (files). Страница ученика, предпросмотр в редакторе
// и тесты собирают её с разными источниками и хранилищами.
import { mergeCourse } from '../content/format.js'
import { courseTasks } from '../lib.js'
import { applyHint, applyQuizAnswer, applySkip, applySubmit, normalize, revealedFor } from './engine.js'
import { addEvent, readJournal, writeJournal } from './attempts.js'
import { emptyCourseProgress, readProgress, writeProgress } from './progress.js'
import { normalizeSettings, readSettings, writeSettings } from './settings.js'

// Какие исходы действия над задачей попадают в журнал попыток
const LOGGED = { wrong: 'wrong', correct: 'correct', invalid: 'invalid', hint: 'hint', skipped: 'skip' }

// Сохранение устроено так, чтобы две открытые вкладки не затирали друг друга (D02):
// перед каждым действием прогресс и журнал перечитываются из хранилища, действие меняет
// только свою задачу или свой вопрос, и результат сразу записывается. Снимок, загруженный
// раньше, целиком поверх чужих изменений не пишется.
//
// Если хранилище отказало в записи (D01), изменение остаётся в памяти вкладки в очереди
// и накладывается на каждое следующее чтение; результат действия приходит с stored: false,
// а getStorage() сообщает, что сохранить не удалось. retrySave() пробует записать ещё раз,
// exportData() отдаёт копию, которую ученик может скачать.
export function createLocalApi({ source, kv, files = null, now = () => Date.now(), viewer = {} }) {
  let publicPromise = null
  const fullPromises = {}
  let progress = null
  let legacyCourse = undefined
  let settings = null
  // Изменения, которые не удалось записать: функции, меняющие прогресс на месте, и события журнала
  let pendingProgress = []
  let pendingEvents = []
  let pendingSettings = false
  // Что сейчас не записано: 'progress' | 'journal' | 'settings'
  const failing = new Set()
  const storageListeners = new Set()

  // Неудачная загрузка не запоминается: следующее действие ученика (повторная отправка,
  // «Повторить») запросит контент заново, без обновления страницы и без потери введённого.
  // Запись снимается, только если её ещё не заменили (не мешаем invalidateContent и новым запросам).
  const forgetOnFail = (promise, drop) => {
    promise.catch(() => drop(promise))
    return promise
  }

  const getContent = () =>
    (publicPromise ??= forgetOnFail(source.loadPublic(), (p) => {
      if (publicPromise === p) publicPromise = null
    }))

  // Полный курс (с ответами) и быстрый поиск задач по id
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

  // ---------- состояние хранения ----------
  const storageState = () => ({ ok: failing.size === 0, failing: [...failing] })
  function mark(what, ok) {
    const was = failing.has(what)
    if (ok) failing.delete(what)
    else failing.add(what)
    if (was !== failing.has(what)) for (const fn of [...storageListeners]) fn(storageState())
    return ok
  }

  // ---------- прогресс ----------
  // Свежая копия из хранилища с наложенными незаписанными изменениями этой вкладки.
  // Вызывать только синхронно перед изменением и записью: между чтением и записью нет await.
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

  // Применить изменение к прогрессу и записать. Возвращает, записалось ли.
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

  // ---------- журнал попыток (см. attempts.js): неверные ответы, время, подсказки ----------
  function writeEvents(events) {
    const journal = readJournal(kv)
    for (const e of [...pendingEvents, ...events]) addEvent(journal, e)
    const ok = writeJournal(kv, journal)
    pendingEvents = ok ? [] : [...pendingEvents, ...events]
    mark('journal', ok)
    return journal
  }
  const log = (event) => writeEvents([{ at: now(), ...event }])

  // Общий ход действия над задачей: взять свежее состояние, применить правило, сохранить.
  // input — что отправил ученик, meta.ms — сколько задача была на экране; оба идут только в журнал.
  // Если задачу уже решили в другой вкладке, правило вернёт noop: опыт второй раз не начисляется.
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
      // Без сервера аккаунтов и тарифов нет: приложить решение может каждый
      return { features: { attachSolution: Boolean(files), ...viewer.features } }
    },

    // Всегда читает заново: другая вкладка могла что-то записать
    async getProgress() {
      return structuredClone(await loadProgress())
    },

    // Удалось ли записать всё в хранилище браузера: { ok, failing: ['progress' | 'journal' | 'settings'] }
    getStorage: () => storageState(),
    // fn(состояние) вызывается, когда запись перестала или снова начала получаться
    subscribeStorage(fn) {
      storageListeners.add(fn)
      return () => storageListeners.delete(fn)
    },

    // Повторить незаписанное. Возвращает новое состояние хранения.
    async retrySave() {
      if (failing.has('progress')) {
        await loadProgress()
        commit(() => {})
      }
      if (failing.has('journal')) writeEvents([])
      if (failing.has('settings')) mark('settings', writeSettings(kv, loadSettings()))
      return storageState()
    },

    // Копия всего, что есть у этой вкладки (включая незаписанное), — текст JSON для скачивания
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

    // Запись в журнал вне курсов — для тренажёров: { course: 'trainer-…', task, kind: 'wrong' | 'correct', input?, ms? }
    async logAttempt(event) {
      log(event)
    },

    // Журнал попыток целиком: { version, events }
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

    // Пропуск вопроса при повторе в конце видео тоже считается: повтор бывает один раз
    async skipQuizRetry(courseId, lessonId, index) {
      await loadProgress()
      const saved = { ...progress.courses[courseId]?.quiz?.[lessonId]?.[index], retried: true }
      const stored = commit((p) => void ((courseOf(p, courseId).quiz[lessonId] ??= {})[index] = saved))
      return { saved: { ...saved }, stored }
    },

    async resetProgress(courseId) {
      await loadProgress()
      // Журнал попыток не стираем: в нём остаётся отметка о сбросе
      writeEvents((courseId ? [courseId] : Object.keys(progress.courses)).map((id) => ({ at: now(), course: id, kind: 'reset' })))
      commit((p) => {
        if (courseId) delete p.courses[courseId]
        else p.courses = {}
      })
      return structuredClone(progress)
    },

    imageUrl: (courseId, name) => source.imageUrl(courseId, name),

    // Фото решений
    listAttachments: async (courseId, taskId) => (files ? files.list(courseId, taskId) : []),
    addAttachment: async (courseId, taskId, file) => (files ? files.add(courseId, taskId, file) : []),
    removeAttachment: async (courseId, taskId, id) => (files ? files.remove(courseId, taskId, id) : []),

    // Забыть загруженный контент (нужно предпросмотру, когда черновик изменился)
    invalidateContent() {
      publicPromise = null
      for (const key of Object.keys(fullPromises)) delete fullPromises[key]
    },
  }
}
