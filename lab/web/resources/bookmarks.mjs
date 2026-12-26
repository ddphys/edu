import { byId } from './library.mjs'

export function localDay(now = new Date()) {
  const part = n => String(n).padStart(2, '0')
  return [now.getFullYear(), part(now.getMonth() + 1), part(now.getDate())].join('-')
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function decode(data) {
  if (isRecord(data) && !Object.keys(data).length) return {}
  if (!isRecord(data) || data.version !== 1 || !isRecord(data.bookmarks)) throw Error()
  const entries = Object.entries(data.bookmarks)
  for (const [id, day] of entries) {
    if (!/^[a-z][a-z0-9-]{0,47}$/.test(id) || typeof day !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(day) || new Date(day).toISOString().slice(0, 10) !== day) throw Error()
  }
  // Retain bookmarks for retired sources without rendering them or trusting saved URLs.
  return Object.fromEntries(entries)
}

export function createBookmarks(ctx, publish) {
  let phase = 'initial'
  let marks = {}
  let disposed = false
  const stopped = () => disposed || ctx.signal.aborted
  function notify(next) {
    if (stopped()) return
    phase = next
    publish(phase, marks)
  }

  async function reload() {
    if (stopped() || phase === 'loading' || phase === 'saving') return
    notify('loading')
    try {
      marks = decode(await ctx.load())
    } catch {
      notify('unavailable')
      return
    }
    notify('ready')
  }

  async function flush() {
    notify('saving')
    while (!stopped()) {
      const snapshot = marks
      try {
        await ctx.save({ version: 1, bookmarks: snapshot })
      } catch (error) {
        notify(error?.status === 409 ? 'conflict' : 'unsaved')
        return
      }
      if (snapshot === marks) {
        notify('ready')
        return
      }
    }
  }

  function toggle(id) {
    if (stopped() || !byId.has(id) || !['ready', 'saving'].includes(phase)) return
    marks = { ...marks }
    if (Object.hasOwn(marks, id)) delete marks[id]
    else marks[id] = localDay()
    if (phase === 'saving') notify('saving')
    else return flush()
  }

  return {
    toggle, reload,
    retry() { if (phase === 'unsaved' && !stopped()) return flush() },
    dispose() { disposed = true }
  }
}
