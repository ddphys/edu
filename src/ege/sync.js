// The EGE form in a server build. The page works with the usual local store (store.js); this
// wrapper keeps it in step with the database: it takes the server copy on opening and sends changes.
// The server merges copies by the same rules as the data file (data.js), so scores from two
// computers do not overwrite each other. Without a teacher's session everything stays in the browser.
import { canonical, parseText } from './data.js'

const DELAY = 1000

export function withServerSync(store, { fetch = (...args) => globalThis.fetch(...args), base = 'api/', delay = DELAY } = {}) {
  let synced = null // what the server already has
  let off = false // no teacher session
  let failed = false
  let timer = null
  let running = null
  let snap = null
  let snapOf = null
  const listeners = new Set()
  const emit = () => listeners.forEach((fn) => fn())

  const changed = () => canonical(parseText(store.file.exportText())) !== synced

  function setFailed(value) {
    if (failed === value) return
    failed = value
    emit()
  }

  async function request(method, body) {
    const response = await fetch(`${base}ege`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json', 'x-edu': '1' } : {},
      body,
    })
    if (response.status === 401 || response.status === 403) {
      off = true
      // The session ended after the copy was already in the database: say that saving stopped
      if (synced !== null) setFailed(true)
      return null
    }
    if (!response.ok) throw new Error(`Ошибка сервера (${response.status})`)
    return response.text()
  }

  // Send this copy and merge the reply. With no changes, only fetch the server copy.
  function sync() {
    clearTimeout(timer)
    timer = null
    if (off) return Promise.resolve()
    return (running ??= (async () => {
      const mine = store.file.exportText()
      const same = synced !== null && canonical(parseText(mine)) === synced
      const theirs = await (same ? request('GET') : request('PUT', mine))
      if (theirs === null) return
      synced = canonical(parseText(theirs))
      store.file.mergeRemote(theirs)
      setFailed(false)
    })()
      .catch(() => setFailed(true))
      .finally(() => {
        running = null
        // Changes may have appeared during the request
        if (!failed && !off && changed()) schedule()
      }))
  }

  function schedule() {
    if (off) return
    clearTimeout(timer)
    timer = setTimeout(sync, delay)
  }

  const ready = store.ready.then(sync)
  store.subscribe(() => {
    if (synced !== null && !failed && changed()) schedule()
    emit()
  })
  globalThis.window?.addEventListener?.('focus', () => sync())

  return {
    ...store,
    ready,
    sync,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    // Not delivered: shown like any failed save, with the retry button
    getSnapshot() {
      const inner = store.getSnapshot()
      if (!failed) return inner
      if (snapOf !== inner) {
        snapOf = inner
        snap = { ...inner, status: 'err' }
      }
      return snap
    },
    async retry() {
      await store.retry()
      off = false
      failed = false
      await sync()
      emit()
    },
  }
}
