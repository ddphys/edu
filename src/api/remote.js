// The network implementation of the interface described in index.js: the server (server/) keeps
// progress and checks answers. Used by builds with VITE_BACKEND=server.
//
// The public part of the content is read from the same addresses as without a server.
// Progress collected in this browser before the server is sent to it once.
import { compressImage } from '../images.js'
import { httpSource } from '../content/load.js'
import { readJournal } from './attempts.js'
import { browserKv, readProgress } from './progress.js'
import { readSettings, KEY_SETTINGS } from './settings.js'

export const KEY_SYNC = 'edu-sync' // tells other tabs of this browser to reread progress
const KEY_IMPORTED = 'edu-imported-v1'
const KEY_QUEUE = 'edu-log-queue-v1'
const MAX_QUEUE = 500

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export function createRemoteApi({
  source = httpSource,
  kv = browserKv,
  fetch = (...args) => globalThis.fetch(...args),
  base = 'api/',
  onAuthRequired = () => globalThis.location?.assign('account'),
  compress = (file) => compressImage(file, { maxSide: 1600, quality: 0.8, forceJpeg: true }),
} = {}) {
  let publicPromise = null
  // Actions sent but not confirmed: a repeat carries the same id, so it is counted once
  const pending = new Map()

  async function call(method, path, { body, raw, type, quiet = false } = {}) {
    const headers = {}
    if (method !== 'GET') headers['x-edu'] = '1'
    if (body !== undefined) headers['content-type'] = 'application/json'
    if (raw !== undefined) headers['content-type'] = type
    const response = await fetch(base + path, {
      method,
      headers,
      credentials: 'same-origin',
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    })
    const data = await response.json().catch(() => null)
    if (response.ok && data !== null) return data
    if (response.status === 401 && !quiet) onAuthRequired()
    const error = new Error(data?.error ?? `Ошибка сервера (${response.status})`)
    error.status = response.status
    throw error
  }

  const announce = () => kv.set(KEY_SYNC, newId())

  // The pause after wrong answers is set by the server clock; the page counts by its own
  const shift = (state, now) => (state?.lockUntil ? { ...state, lockUntil: state.lockUntil - now + Date.now() } : state)

  async function act(path, key, body) {
    const id = pending.get(key) ?? newId()
    pending.set(key, id)
    try {
      const { now, ...result } = await call('POST', path, { body: { ...body, requestId: id } })
      pending.delete(key)
      if (result.state) result.state = shift(result.state, now)
      announce()
      return result
    } catch (e) {
      // A refusal is final; after a lost connection or a server error the id is kept
      if (e.status && e.status < 500) pending.delete(key)
      throw e
    }
  }

  const getContent = () => {
    if (!publicPromise) {
      const promise = (publicPromise = source.loadPublic())
      promise.catch(() => {
        if (publicPromise === promise) publicPromise = null
      })
    }
    return publicPromise
  }

  let importing = null
  function importLocal() {
    return (importing ??= (async () => {
      if (kv.get(KEY_IMPORTED)) return
      const { site } = await getContent()
      const progress = readProgress(kv, site.legacyCourse ?? site.courses?.[0] ?? null)
      const attempts = readJournal(kv)
      if (!Object.keys(progress.courses).length && !attempts.events.length) return
      const settings = kv.get(KEY_SETTINGS) ? readSettings(kv) : undefined
      await call('POST', 'import', { body: { progress, attempts, settings }, quiet: true })
      kv.set(KEY_IMPORTED, new Date().toISOString())
    })().catch(() => {
      importing = null // not sent: try again on the next read
    }))
  }

  // ---------- the trainer journal: sent later if there is no connection ----------
  const queue = () => {
    try {
      const value = JSON.parse(kv.get(KEY_QUEUE))
      return Array.isArray(value) ? value : []
    } catch {
      return []
    }
  }
  let sending = null
  function flushLog() {
    return (sending ??= (async () => {
      const events = queue().slice(0, 200)
      if (!events.length) return
      await call('POST', 'log', { body: { events }, quiet: true })
      const sent = new Set(events.map((e) => e.id))
      kv.set(KEY_QUEUE, JSON.stringify(queue().filter((e) => !sent.has(e.id))))
    })()
      .catch(() => {})
      .finally(() => {
        sending = null
      }))
  }

  const query = (courseId, taskId) => `course=${encodeURIComponent(courseId)}&task=${encodeURIComponent(taskId)}`
  const meta = (m) => (m?.ms === undefined ? {} : { ms: m.ms })

  return {
    getContent,
    invalidateContent() {
      publicPromise = null
    },
    imageUrl: (courseId, name) => source.imageUrl(courseId, name),

    // Photos are accepted only from signed-in users
    async getViewer() {
      const { user } = await call('GET', 'me')
      return { features: { attachSolution: Boolean(user && !user.guest) } }
    },

    async getProgress() {
      await importLocal()
      const { progress, now } = await call('GET', 'progress')
      for (const course of Object.values(progress.courses))
        for (const [id, state] of Object.entries(course.tasks)) course.tasks[id] = shift(state, now)
      return progress
    },

    getSettings: () => call('GET', 'settings'),
    async saveSettings(patch) {
      const next = await call('PUT', 'settings', { body: patch ?? {} })
      announce()
      return next
    },

    getRevealed: (courseId, taskIds) => call('POST', 'revealed', { body: { course: courseId, tasks: taskIds } }),

    takeHint: (course, task, m) => act('task/hint', `hint/${course}/${task}`, { course, task, ...meta(m) }),
    submitAnswer: (course, task, input, m) =>
      act('task/submit', `submit/${course}/${task}/${JSON.stringify(input)}`, { course, task, input, ...meta(m) }),
    skipTask: (course, task, m) => act('task/skip', `skip/${course}/${task}`, { course, task, ...meta(m) }),

    answerQuiz: (course, lesson, index, choice, { retry = false } = {}) =>
      act('quiz', `quiz/${course}/${lesson}/${index}/${choice}/${retry}`, { course, lesson, index, choice, retry }),
    // The page does not wait for this one, so a failure must not be thrown
    skipQuizRetry: (course, lesson, index) =>
      act('quiz/skip', `quiz-skip/${course}/${lesson}/${index}`, { course, lesson, index }).catch(() => ({ saved: { retried: true }, stored: false })),

    async resetProgress(courseId) {
      const { progress } = await act('reset', `reset/${courseId ?? ''}`, { course: courseId })
      pending.clear() // an unconfirmed answer from before the reset must not come back
      return progress
    },

    async logAttempt({ course, task, kind, input, ms }) {
      const events = [...queue(), { id: newId(), course, task: String(task), kind, input, ms }]
      kv.set(KEY_QUEUE, JSON.stringify(events.slice(-MAX_QUEUE)))
      await flushLog()
    },
    getAttempts: () => call('GET', 'attempts'),

    // Nothing is stored in the browser, so there is nothing that could fail to save
    getStorage: () => ({ ok: true, failing: [] }),
    subscribeStorage: () => () => {},
    async retrySave() {
      await flushLog()
      return { ok: true, failing: [] }
    },
    exportData: async () => JSON.stringify(await call('GET', 'export'), null, 1),

    listAttachments: (courseId, taskId) => call('GET', `attachments?${query(courseId, taskId)}`),
    async addAttachment(courseId, taskId, file) {
      if (!file?.type?.startsWith('image/')) throw new Error('Приложить можно только фотографию или картинку.')
      const { blob } = await compress(file)
      return call('POST', `attachments?${query(courseId, taskId)}&name=${encodeURIComponent(file.name || 'фото')}`, { raw: blob, type: blob.type })
    },
    removeAttachment: (courseId, taskId, id) => call('DELETE', `attachments/${id}`),
  }
}
