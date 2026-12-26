import { labels, tasks } from './prompts.mjs'

export const byId = new Map(tasks.map(t => [t.id, t]))
export const sizes = [3, 6, 9, 12]
export const dimensions = Object.keys(labels)
const normalize = text => text.toLowerCase().replaceAll('ё', 'е').replace(/(\d)\.(?=\d)/g, '$1,').trim()
const searchText = new Map(tasks.map(t => [t.id,
  normalize([t.title, t.text, t.tags, ...dimensions.map(d => labels[d][t[d]])].join(' '))]))

// Keep the original rows so an action on a filtered result addresses the right set.
export function findSets(sets, query) {
  const words = normalize(query).split(/\s+/)
  return sets.filter(row => {
    const text = [normalize(row.name), ...row.ids.map(id => searchText.get(id))].join(' ')
    return words.every(word => text.includes(word))
  })
}

export function findTasks({ query = '', ...filters }) {
  const words = normalize(query).split(/\s+/)
  return tasks.filter(t => dimensions.every(d => !filters[d] || String(t[d]) === String(filters[d]))
    && words.every(w => searchText.get(t.id).includes(w)))
}

export function groups(items, key) {
  return Object.entries(labels[key]).map(([value, name]) =>
    [name, items.filter(t => String(t[key]) === value)]).filter(([, group]) => group.length)
}

const signature = ids => ids.toSorted().join()

// Exact search over the fixed 18-item bank. Each pick adds one pair per shared attribute.
export function balanced(items, size, previous = [], seen = new Set()) {
  if (!sizes.includes(size) || items.length > 18) throw new RangeError('Unsupported pool or size')
  const k = Math.min(size, items.length)
  const prior = new Set(previous)
  const counts = dimensions.map(() => new Map())
  const picks = []
  let score = Infinity, overlap = Infinity, ids = [], repeated = true
  function choose(start, cost, shared) {
    if (cost > score || (cost === score && !repeated && shared >= overlap)) return
    if (picks.length === k) {
      // Prefer an unseen optimum, then minimize overlap with the last preview.
      const used = seen.size > 0 && seen.has(signature(picks))
      if (cost === score && used === repeated && shared >= overlap) return
      if (cost === score && used && !repeated) return
      repeated = used
      score = cost
      overlap = shared
      ids = picks.slice()
      return
    }
    for (let i = start; i <= items.length - k + picks.length; i++) {
      const t = items[i]
      let next = cost
      for (let j = 0; j < dimensions.length; j++) {
        const key = t[dimensions[j]]
        const n = counts[j].get(key) || 0
        next += n
        counts[j].set(key, n + 1)
      }
      picks.push(t.id)
      choose(i + 1, next, shared + Number(prior.has(t.id)))
      picks.pop()
      for (let j = 0; j < dimensions.length; j++) {
        const key = t[dimensions[j]]
        counts[j].set(key, counts[j].get(key) - 1)
      }
    }
  }
  choose(0, 0, 0)
  return { ids, score, overlap }
}

export function presets(items, size) {
  const seen = new Set()
  const usage = new Map()
  let current = balanced(items, size).ids
  let next
  function preview() {
    if (!next) {
      seen.add(signature(current))
      for (const id of current) usage.set(id, (usage.get(id) || 0) + 1)
      // Break remaining ties in favor of less frequently shown prompts.
      const pool = items.toSorted((a, b) => (usage.get(a.id) || 0) - (usage.get(b.id) || 0))
      next = balanced(pool, size, current, seen)
    }
    return { ids: current, hasNext: next.overlap < current.length }
  }
  function advance() {
    if (preview().hasNext) {
      current = next.ids
      if (seen.has(signature(current))) {
        seen.clear()
        usage.clear()
      }
      next = null
    }
    return preview()
  }
  return { preview, advance }
}

export const limit = 40
export const titleLength = 64
const record = x => x && typeof x === 'object' && !Array.isArray(x)
export function readLibrary(data) {
  if (record(data) && !Object.keys(data).length) return []
  if (!record(data) || data.version !== 1 || !Array.isArray(data.sets) || data.sets.length > limit)
    throw new Error('Unsupported collection')
  const names = new Set()
  return data.sets.map(row => {
    if (!record(row) || typeof row.name !== 'string' || row.name !== row.name.trim() ||
        !row.name || row.name.length > titleLength || names.has(normalize(row.name)) ||
        !Array.isArray(row.ids) || !row.ids.length || row.ids.some(id => !byId.has(id)) ||
        new Set(row.ids).size !== row.ids.length) throw new Error('Invalid collection')
    names.add(normalize(row.name))
    return { name: row.name, ids: row.ids.slice() }
  })
}

export function library(ctx) {
  let sets = [], busy = false, warning = '', ready = false
  async function run(next) {
    if (busy || ctx.signal.aborted || (next && !ready)) return false
    busy = true
    try {
      let loaded
      if (next) {
        loaded = readLibrary({ version: 1, sets: next })
        await ctx.save({ version: 1, sets: loaded })
      } else {
        loaded = readLibrary(await ctx.load())
      }
      if (ctx.signal.aborted) return false
      sets = loaded
      warning = ''
      ready = true
      return true
    } catch (error) {
      ready = false
      warning = error?.status === 409
        ? 'Список изменён в другой вкладке. Изменения не сохранены.'
        : next ? 'Изменения не сохранены. Обновите список и проверьте его перед повтором.'
          : 'Не удалось прочитать сохранённые подборки. Запись приостановлена.'
      return false
    } finally { busy = false }
  }
  return {
    load: () => run(), write: next => run(next),
    get sets() { return sets }, get busy() { return busy },
    get warning() { return warning }, get ready() { return ready && !busy },
    named: name => sets.find(row => normalize(row.name) === normalize(name))
  }
}
