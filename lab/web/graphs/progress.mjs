import { count } from './motion.mjs'

const validId = id => Number.isInteger(id) && id >= 0 && id < count
const validList = ids => Array.isArray(ids) && ids.length <= count && ids.every(validId)
  && new Set(ids).size === ids.length

// Do not replace a future or unreadable schema with an empty save.
export function restore(data) {
  if (data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 0) {
    return { version: 1, mode: 'story', id: 0, solved: { story: [], quantity: [] } }
  }
  if (data?.version !== 1 || !validId(data.id) || !['story', 'quantity'].includes(data.mode)
      || !validList(data.solved?.story) || !validList(data.solved?.quantity)) {
    throw new Error('Invalid graph progress')
  }
  const { mode, id, solved } = data
  return { version: 1, mode, id, solved: { story: [...solved.story], quantity: [...solved.quantity] } }
}

export function credit(state) {
  const { mode, id, solved } = state
  if (solved[mode].includes(id)) return state
  return { ...state, solved: { ...solved, [mode]: [...solved[mode], id] } }
}

export function nextId({ mode, id, solved }) {
  for (let step = 1; step < count; step++) {
    const candidate = (id + step) % count
    if (!solved[mode].includes(candidate)) return candidate
  }
  return (id + 1) % count
}

// States are immutable. Keep only the newest pending snapshot. A failure
// pauses writes until explicit retry or a fresh load with the server version.
export function createWriter(save, report) {
  let pending = null, busy = false, failed = false, conflict = false
  async function flush() {
    if (!pending || busy || failed) return
    busy = true
    report('saving')
    while (pending) {
      const writing = pending
      pending = null
      try {
        await save(writing)
      } catch (error) {
        pending ??= writing
        failed = true
        conflict = error?.status === 409
        break
      }
    }
    busy = false
    report(failed ? (conflict ? 'conflict' : 'unsaved') : 'saved')
  }
  return {
    write(state) {
      pending = state
      return flush()
    },
    retry() {
      if (conflict || !failed) return
      failed = false
      return flush()
    }
  }
}
