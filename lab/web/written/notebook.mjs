import { cases } from './cases.mjs'

export const modes = ['guide', 'flaw']
export const marks = ['', 'found', 'add', 'unsure', 'other']
export const prompts = (item, mode = 'guide') => mode === 'flaw' ? [
  'Первая ошибка отделена от её последствий.',
  'Объяснено, какой закон или какое условие нарушено.',
  'Вместо ошибочной записи приведено верное соотношение.',
  'Проверено, как исправление влияет на ответ и его единицы.'
] : [
  ...item.review,
  'Показаны подстановка и ответ со всеми запрошенными величинами и единицами.'
]
export const limits = {
  guide: { draft: 2000, revision: 2000 },
  flaw: { draft: 900, revision: 1500 }
}
export const maxBytes = 128 * 1024

export function entryKey(book, id = book.id) {
  return book.mode + '/' + id
}

export function currentEntry(book) {
  const item = cases.find(item => item.id === book.id)
  return book.entries[entryKey(book)] ??= {
    draft: '', pick: null, revealed: false, revision: '',
    checks: prompts(item, book.mode).map(() => '')
  }
}

export function canCompare(mode, entry, item) {
  if (typeof entry.draft !== 'string' || !/[^\s\p{C}\p{Default_Ignorable_Code_Point}]/u.test(entry.draft)) return false
  return mode === 'guide' || (mode === 'flaw' && Number.isInteger(entry.pick)
    && entry.pick >= 1 && entry.pick <= item?.flaw.lines.length)
}

function ensure(valid) {
  if (!valid) throw new Error('Unsupported workshop data')
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export function openBook(data) {
  ensure(object(data))
  if (Object.keys(data).length === 0) {
    return { schema: 1, id: cases[0].id, mode: modes[0], entries: {} }
  }
  ensure(data.schema === 1 && cases.some(item => item.id === data.id))
  ensure(modes.includes(data.mode) && object(data.entries))
  for (const [key, entry] of Object.entries(data.entries)) {
    const [mode, id] = key.split('/')
    const item = cases.find(test => test.id === id)
    ensure(item && modes.includes(mode) && key === mode + '/' + id && object(entry))
    ensure(entry.pick === null || (mode === 'flaw' && Number.isInteger(entry.pick)
      && entry.pick >= 1 && entry.pick <= item.flaw.lines.length))
    ensure(Array.isArray(entry.checks) && entry.checks.length === prompts(item, mode).length
      && entry.checks.every(check => marks.includes(check)))
    for (const field of ['draft', 'revision']) {
      ensure(typeof entry[field] === 'string' && entry[field].length <= limits[mode][field])
    }
    ensure(typeof entry.revealed === 'boolean')
    if (entry.revealed) ensure(canCompare(mode, entry, item))
    else ensure(!entry.revision && !entry.checks.some(Boolean))
  }
  return structuredClone(data)
}

// Save a snapshot at a time, coalescing edits behind the in-flight request.
// Keep the last local changes on failure. A 409 requires a fresh load.
export function createSaver(save, report, delay = 350) {
  let pending = null
  let busy = false
  let failure = ''
  let timer
  let closed = false

  function status(value) {
    if (!closed) report(value)
  }
  function cancelDelay() {
    clearTimeout(timer)
    timer = undefined
  }
  async function flush() {
    cancelDelay()
    if (busy || !pending || failure) return
    const snapshot = structuredClone(pending)
    pending = null
    busy = true
    status('saving')
    try {
      if (new TextEncoder().encode(JSON.stringify(snapshot)).length > maxBytes) {
        failure = 'large'
      } else {
        await save(snapshot)
      }
    } catch (error) {
      failure = error?.status === 409 ? 'conflict' : 'failed'
    } finally {
      busy = false
      if (failure) {
        pending ??= snapshot
        status(failure)
      } else if (!pending) {
        status('saved')
      } else if (timer === undefined) {
        void flush()
      }
    }
  }
  function update(book, immediate = false) {
    if (closed) return
    pending = book
    cancelDelay()
    if (failure === 'large') failure = ''
    if (failure) return
    if (immediate) void flush()
    else {
      status('pending')
      timer = setTimeout(flush, delay)
    }
  }
  return {
    update, flush,
    dirty: () => Boolean(pending || busy),
    retry() {
      if (closed || failure !== 'failed') return
      failure = ''
      void flush()
    },
    close() {
      if (closed) return
      closed = true
      void flush()
    }
  }
}
