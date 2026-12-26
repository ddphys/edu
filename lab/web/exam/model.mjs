import {mixed, sprints} from './items.mjs'

export const sets = [mixed, ...sprints]
export const initial = () => ({schema: 1, current: null, runs: sets.map(() => null)})
export const limit = id => sets[id].length * 120000

export function start(id, timed, now, repeat = false) {
  return {
    id, repeat, position: 0, answers: sets[id].map(() => ''), flags: sets[id].map(() => false),
    deadline: timed ? now + limit(id) : null, paused: null, status: 'active'
  }
}

export function expire(run, now) {
  if (run?.status !== 'active' || run.deadline === null || now < run.deadline) return false
  run.status = 'expired'
  return true
}

export function pause(run, now) {
  if (!run.id || run.status !== 'active' || expire(run, now)) return false
  run.paused = run.deadline === null ? 0 : run.deadline - now
  run.deadline = null
  run.status = 'paused'
  return true
}

export function resume(run, now) {
  if (run.status !== 'paused') return
  run.deadline = run.paused ? now + run.paused : null
  run.paused = null
  run.status = 'active'
}

export function restore(value) {
  const valid = value && typeof value === 'object' && !Array.isArray(value)
  if (valid && !Object.keys(value).length) return initial()
  if (!valid || value.schema !== 1 || !Array.isArray(value.runs) || value.runs.length !== sets.length ||
      (value.current !== null && (!Number.isInteger(value.current) || !value.runs[value.current])) ||
      !value.runs.every((run, id) => {
        if (run === null) return true
        const n = sets[id].length
        return run?.id === id && typeof run.repeat === 'boolean' &&
          Number.isInteger(run.position) && run.position >= 0 && run.position < n &&
          ['active','paused','finished','expired'].includes(run.status) &&
          (run.deadline === null || (Number.isSafeInteger(run.deadline) && run.deadline > 0)) &&
          (run.status !== 'expired' || run.deadline !== null) &&
          (run.status === 'paused' ? id > 0 && run.deadline === null && Number.isSafeInteger(run.paused)
            && run.paused >= 0 : run.paused === null) &&
          Array.isArray(run.answers) && run.answers.length === n &&
          run.answers.every((a, i) => typeof a === 'string' && a.length <= 32 &&
            (!sets[id][i].options || a === '' || /^[0-3]$/.test(a))) &&
          Array.isArray(run.flags) && run.flags.length === n && run.flags.every(f => typeof f === 'boolean')
      })) throw new Error('Invalid practice state')
  return value
}

// Compare canonical decimal strings. Do not round near misses into exact matches.
function decimal(raw) {
  const s = raw.trim().replace('−', '-').replace(',', '.')
  if (!/^[+-]?(?:\d+|\d*\.\d+)$/.test(s)) return null
  const [whole, fraction = ''] = s.replace(/^[+-]/, '').split('.')
  const digits = (whole.replace(/^0+/, '') || '0') + '.' + fraction.replace(/0+$/, '')
  return (s.startsWith('-') && digits !== '0.' ? '-' : '') + digits
}

export function outcome(q, raw) {
  if (!raw.trim()) return 'blank'
  if (q.options) return raw === String(q.key) ? 'correct' : 'wrong'
  const value = decimal(raw)
  if (value === null) return 'invalid'
  return value === decimal(String(q.key)) ? 'correct' : 'wrong'
}

export function report(run) {
  const counts = {correct:0, wrong:0, blank:0, invalid:0, flagged:0}
  const rows = sets[run.id].map((q, i) => {
    const status = outcome(q, run.answers[i])
    counts[status]++
    if (run.flags[i]) counts.flagged++
    return {q, i, status, flagged:run.flags[i]}
  })
  return {rows, counts, answered:counts.correct + counts.wrong}
}

// Stop after a failed write. A queued edit must never overwrite a conflicting version.
export function writer(save, notify) {
  let pending, busy = false, blocked = false
  async function flush() {
    if (busy || blocked) return
    busy = true
    notify('saving')
    try {
      while (pending) {
        const value = pending
        pending = null
        await save(value)
      }
      notify('saved')
    } catch (error) {
      blocked = true
      notify(error?.status === 409 ? 'conflict' : 'failed')
    } finally {
      busy = false
    }
  }
  return (value, retry = false) => {
    pending = structuredClone(value)
    if (retry) blocked = false
    return flush()
  }
}
