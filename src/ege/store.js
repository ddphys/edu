// Store EGE data locally until the site has a server.
//
// The future server adapter must support the same page interface.
// subscribe(fn) returns an unsubscribe function. getSnapshot() returns { status, students, exams, file, notice }.
// put(kind, record) saves a student ('students') or practice exam ('exams'). Require record.id.
// remove(kind, id) deletes a record.
// flush() writes pending changes immediately.
// retry() retries a failed write.
// resolve(kind, id, 'keep' | 'other') keeps the current version or selects the other copy.
// The snapshot includes conflicts as [{ kind, id, rows: [{ key, current, other }] }]. See data.js.
// file manages the local data file and backups. The server adapter omits it.
//
// Keep local data in memory. Write every change to localStorage immediately
// so the latest score survives closing the tab. If a data file is connected
// via the File System Access API in desktop Chrome or Edge, rewrite it 350 ms after a change
// or immediately on page exit. Merge copies by record field via data.js.
//
// Show saved status only after a successful write to the connected file
// or to browser storage when no file is connected. Before writing to either destination,
// merge its current data with this tab’s changes to preserve other tabs’ and computers’ scores.
import { openDb } from '../idb.js'
import { blank, canonical, conflictList, count, merge, norm, parseText, serialize, stamp, toLists } from './data.js'

export const LS_KEY = 'ege-blank-data-v1'
const WRITE_DELAY = 350
const TYPES = [{ description: 'Данные бланка', accept: { 'application/json': ['.json'] } }]

// Give each tab a unique _vv identifier that survives page reloads.
function tabId(win) {
  const make = () => 't' + Math.random().toString(36).slice(2, 10)
  try {
    const ss = win?.sessionStorage
    if (!ss) return make()
    let id = ss.getItem('ege-blank-tab')
    if (!id) ss.setItem('ege-blank-tab', (id = make()))
    return id
  } catch {
    return make()
  }
}

export function createLocalEgeStore({ storage = globalThis.localStorage, win = globalThis.window, idb = null, now = () => Date.now(), writer = tabId(win) } = {}) {
  const fsSupported = !!win && typeof win.showSaveFilePicker === 'function' && typeof win.showOpenFilePicker === 'function'
  const kv = idb ?? (fsSupported && typeof indexedDB !== 'undefined' ? openDb('ege-blank', { kv: undefined }) : null)

  let data = blank()
  let status = 'loading' // loading | ok | saving | err
  let handle = null
  let fileState = fsSupported ? 'none' : 'unsupported' // none | ready | needsperm | lost | unsupported
  let fileName = ''
  let notice = null
  let noticeId = 0
  let chain = Promise.resolve()
  let timer = null
  let warned = false
  let lsOk = true
  let lsWarned = false
  let snap = null
  const listeners = new Set()

  const say = (text) => (notice = { id: ++noticeId, text })

  function emit() {
    snap = null
    for (const fn of [...listeners]) fn()
  }

  // Merge changes from other tabs before writing the browser copy.
  // Return whether the write succeeded.
  function lsSave() {
    if (!storage) return (lsOk = false)
    try {
      const t = storage.getItem(LS_KEY)
      if (t) data = merge(data, norm(JSON.parse(t)))
    } catch {
      /* Replace the corrupt copy with ours. */
    }
    try {
      storage.setItem(LS_KEY, serialize(data))
      lsOk = true
      lsWarned = false
    } catch {
      lsOk = false
    }
    return lsOk
  }
  const lsFailNotice = () => {
    if (lsWarned) return
    lsWarned = true
    say('Браузер не дал сохранить данные. Скачай копию на вкладке «Ученики» или подключи файл, иначе после закрытия страницы баллы пропадут.')
  }
  function lsLoad() {
    try {
      const t = storage?.getItem(LS_KEY)
      if (t) data = merge(data, norm(JSON.parse(t)))
    } catch {
      /* Start with available data if the browser copy is corrupt. */
    }
  }

  // Write the current state to the file. Serialize all writes.
  function writeFile() {
    clearTimeout(timer)
    timer = null
    if (!handle || fileState !== 'ready') return Promise.resolve()
    const h = handle
    const p = chain
      .catch(() => {})
      .then(async () => {
        // Merge file changes from other tabs or computers first.
        try {
          const inc = parseText(await (await h.getFile()).text())
          if (inc) data = merge(data, inc)
        } catch {
          /* Read failed. Write available data. */
        }
        const w = await h.createWritable()
        await w.write(serialize(data))
        await w.close()
      })
    chain = p
    return p.then(
      () => {
        warned = false
        if (!timer && chain === p) status = 'ok'
        emit()
      },
      () => {
        status = 'err'
        if (!warned) {
          warned = true
          say(
            lsOk
              ? `Не получилось записать в файл «${fileName}». Данные пока сохранены в браузере.`
              : `Не получилось записать ни в файл «${fileName}», ни в браузер. Скачай копию, иначе баллы пропадут.`,
          )
        }
        emit()
      },
    )
  }

  function changed() {
    const ok = lsSave()
    if (handle && fileState === 'ready') {
      status = 'saving'
      clearTimeout(timer)
      timer = setTimeout(writeFile, WRITE_DELAY)
    } else {
      status = ok ? 'ok' : 'err'
      if (!ok) lsFailNotice()
    }
    emit()
  }

  // Read the file, merge it with browser data and write the result back.
  // This preserves scores entered before connecting the file.
  async function syncFrom() {
    const inc = parseText(await (await handle.getFile()).text())
    fileState = 'ready'
    if (inc) {
      data = merge(data, inc)
      lsSave()
    }
    await writeFile()
    return inc && count(inc) ? 'merged' : 'written'
  }

  async function attach(h) {
    const prev = { handle, fileName, fileState }
    handle = h
    fileName = h.name || 'файл'
    let r
    try {
      r = await syncFrom()
    } catch (e) {
      ;({ handle, fileName, fileState } = prev)
      emit()
      throw e
    }
    try {
      await kv?.put('kv', h, 'handle')
    } catch {
      /* If the file handle cannot be saved, reopen the file manually next time. */
    }
    say(r === 'merged' ? 'Файл подключён, данные из него загружены' : 'Файл создан, данные записаны')
    emit()
  }

  async function restore() {
    if (!fsSupported || !kv) return
    let h = null
    try {
      h = await kv.get('kv', 'handle')
    } catch {
      /* No saved file. */
    }
    if (!h) return
    handle = h
    fileName = h.name || 'файл'
    let perm = 'prompt'
    try {
      perm = await h.queryPermission({ mode: 'readwrite' })
    } catch {
      /* Legacy browser. */
    }
    if (perm !== 'granted') {
      fileState = 'needsperm'
      return
    }
    try {
      await syncFrom()
    } catch {
      fileState = 'lost'
    }
  }

  // Ignore canceled selections. Leave unrelated files untouched.
  function fileError(e) {
    if (e?.name === 'AbortError') return
    say(e instanceof SyntaxError ? 'Это не файл данных бланка, он не тронут' : 'Не получилось подключить файл')
    emit()
  }

  const file = {
    supported: fsSupported,
    async create() {
      try {
        await attach(await win.showSaveFilePicker({ suggestedName: 'ege-данные.json', types: TYPES }))
      } catch (e) {
        fileError(e)
      }
    },
    async open() {
      try {
        const [h] = await win.showOpenFilePicker({ types: TYPES, multiple: false })
        await attach(h)
      } catch (e) {
        fileError(e)
      }
    },
    async reconnect() {
      try {
        if ((await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') return
        await syncFrom()
        say('Файл подключён')
        emit()
      } catch (e) {
        fileState = e instanceof SyntaxError ? 'needsperm' : 'lost'
        emit()
        fileError(e)
      }
    },
    // Backup text
    exportText: () => serialize(data),
    // Merge in the server's copy (sync.js). Returns whether anything changed.
    mergeRemote(text) {
      const inc = parseText(text)
      if (!inc) return false
      const before = canonical(data)
      data = merge(data, inc)
      if (canonical(data) === before) return false
      changed()
      return true
    },
    // Merge a backup file. Return the number of additions or throw a user-readable error.
    importText(text) {
      let inc
      try {
        inc = parseText(text)
      } catch {
        throw new Error('Это не файл данных бланка')
      }
      if (!inc || !count(inc)) throw new Error('В файле нет учеников и пробников')
      const students = Object.keys(inc.students).filter((id) => !data.students[id]).length
      const exams = Object.keys(inc.exams).filter((id) => !data.exams[id]).length
      data = merge(data, inc)
      changed()
      return { students, exams }
    },
  }

  // Merge changes saved by another grading tab.
  win?.addEventListener?.('storage', (ev) => {
    if (ev.key !== LS_KEY || !ev.newValue) return
    try {
      data = merge(data, norm(JSON.parse(ev.newValue)))
      emit()
    } catch {
      /* Ignore corrupt data from another tab. */
    }
  })
  // Flush the file immediately on page exit.
  const flushNow = () => (timer ? writeFile() : chain.catch(() => {}))
  win?.addEventListener?.('pagehide', flushNow)
  win?.document?.addEventListener?.('visibilitychange', () => {
    if (win.document.visibilityState === 'hidden') flushNow()
  })

  const ready = (async () => {
    lsLoad()
    try {
      await restore()
    } catch {
      /* Use browser storage when the file is unavailable. */
    }
  })().then(() => {
    if (status === 'loading') status = 'ok'
    emit()
  })

  return {
    ready,
    file,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    getSnapshot() {
      if (!snap) snap = { status, ...toLists(data), conflicts: conflictList(data), file: { state: fileState, name: fileName }, notice }
      return snap
    },
    put(kind, record) {
      const { id, ...rest } = record
      data[kind][id] = stamp(kind, data[kind][id], structuredClone(rest), now(), writer)
      delete data.deleted[`${kind}/${id}`]
      changed()
    },
    resolve(kind, id, choice) {
      const key = `${kind}/${id}`
      const c = data.conflicts[key]
      const old = data[kind][id]
      if (!c || !old) return
      const one = (rec) => toLists({ ...blank(), [kind]: { [id]: rec } })[kind][0]
      const next = one(old)
      if (choice === 'other') {
        // Copy conflicting field values from the other version into the current record.
        const other = one(c.other)
        if (kind === 'exams') next.scores = { ...next.scores }
        for (const k of c.keys) {
          if (k.startsWith('scores.')) {
            const n = k.slice(7)
            if (other.scores?.[n] === undefined) delete next.scores[n]
            else next.scores[n] = other.scores[n]
          } else if (other[k] === undefined) delete next[k]
          else next[k] = other[k]
        }
      }
      const { id: _, ...rest } = next
      const rec = stamp(kind, old, rest, now(), writer)
      rec._r = rec._t
      data[kind][id] = rec
      delete data.conflicts[key]
      changed()
    },
    retry() {
      lsWarned = false
      warned = false
      changed()
      return flushNow()
    },
    remove(kind, id) {
      delete data[kind][id]
      data.deleted[`${kind}/${id}`] = Date.now()
      changed()
    },
    flush: flushNow,
  }
}
