// A task revision is a separate assignment target, even if its title is unchanged.
export const revision = (id, version) => id + ':' + version

function totals(work) {
  const result = { total: work.length, pending: 0, correct: 0, skipped: 0, errors: 0, hints: 0, xp: 0 }
  for (const row of work) {
    result[row.status]++
    result.errors += row.errors
    result.hints += row.hintsUsed
    result.xp += row.xp
  }
  return result
}

// Keep only display fields. Historical assignments keep their own title, topic and version.
export function dashboard({ students, assignments, attempts }, { items }) {
  const pupils = new Map(students.map(({ id, name, hideXp }) =>
    [id, { id, key: String(id), name, hideXp, work: [] }]))
  const tasks = new Map()
  for (const { id, version, published, task } of items) {
    if (published !== version) continue
    const key = revision(id, version)
    const { title, topic, text, level, type, options } = task
    tasks.set(key, { id, key, version, name: title, topic, text, level, type, options, work: [] })
  }
  const byId = new Map()
  for (const a of assignments) {
    const pupil = pupils.get(a.studentId)
    if (!pupil) continue
    const key = revision(a.taskId, a.version)
    const row = { ...a, key, events: [] }
    pupil.work.push(row)
    tasks.get(key)?.work.push(row)
    byId.set(row.id, row)
  }
  // The feed covers the group, in descending event order. It cannot supply totals.
  for (const event of attempts.slice(0, 200)) {
    const row = byId.get(event.assignmentId)
    if (row?.studentId === event.studentId) row.events.push(event)
  }
  const pupil = [...pupils.values()], task = [...tasks.values()]
  for (const entry of [...pupil, ...task]) {
    entry.work.sort((a, b) => b.updatedAt - a.updatedAt || b.id - a.id)
    entry.stats = totals(entry.work)
  }
  return { pupil, task, unpublished: items.length - task.length, stats: totals([...byId.values()]) }
}

const normalize = value => value.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim()

export function directory(model, mode, query, filter) {
  const terms = normalize(query).split(/\s+/)
  return model[mode].filter(row => {
    const fields = mode === 'pupil' ? [row.name] : [row.name, row.topic, '№' + row.id]
    const searchable = normalize(fields.join(' '))
    if (!terms.every(term => searchable.includes(term))) return false
    switch (filter) {
      case 'pending': return row.stats.pending > 0
      case 'errors': return row.stats.errors > 0
      case 'unused': return !row.stats.total
      case 'hidden': return row.hideXp
      case 'visible': return !row.hideXp
      case 'available': return row.stats.total < model.pupil.length
      default: return true
    }
  })
}

// No implicit fallback after a filter, a profile change or a new bank revision.
export function resolvePair(model, selection, mode, visible = model[mode]) {
  const primary = visible.find(row => row.key === selection[mode])
  if (!primary) return {}
  const pupil = mode === 'pupil' ? primary : model.pupil.find(row => row.key === selection.pupil)
  const task = mode === 'task' ? primary : model.task.find(row => row.key === selection.task)
  if (!pupil || !task) return { primary, pupil, task }
  const existing = pupil.work.find(row => row.key === task.key)
  const payload = existing ? null : { studentId: pupil.id, taskId: task.id, version: task.version }
  return { primary, pupil, task, existing, payload }
}

export function activity(model, mode, primary, filter) {
  const rows = mode === 'pupil'
    ? primary.work.map(work => ({ work }))
    : model.pupil.map(pupil => ({ pupil, work: pupil.work.find(work => work.key === primary.key) }))
  return rows.filter(({ work }) => {
    switch (filter) {
      case 'all': return true
      case 'unassigned': return !work
      case 'errors': return work?.errors > 0
      default: return work?.status === filter
    }
  })
}

// Choice inputs use zero-based indexes. Avoid substituting labels from a newer draft.
export function answerText(input) {
  if (!Array.isArray(input) || !input.length) return ''
  if (input.every(Number.isInteger)) return input.map(index => '№ ' + (index + 1)).join(', ')
  return input.map(value => {
    const raw = String(value).trim()
    if (!raw) return '—'
    return /^[+−-]?\d+\.\d+(?:e[+-]?\d+)?$/i.test(raw) ? raw.replace('.', ',') : raw
  }).join(' · ')
}

export async function loadDashboard(api) {
  return dashboard(...await Promise.all([api('/roster'), api('/bank')]))
}
