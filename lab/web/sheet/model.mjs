// Keep private bank records out of search, previews, settings and student output.
export function question({id, version, published, task}) {
  const {title, text, topic, level, type} = task
  const base = {id, version, draft: published !== version, title, text, topic, level, type}
  if (type === 'choice') return {...base, options: [...task.options], multiple: !!task.multiple}
  if (type === 'number') return {...base, labels: task.parts?.map(p => p.label) ?? ['Ответ']}
  throw new Error('Unsupported question type')
}

const decimal = n => String(n).replace('.', ',').replace('-', '−')
export function keyLines(task) {
  if (task.type === 'choice') {
    return ['Номера вариантов: ' + task.correct.map(i => i + 1).sort((a,b) => a-b).join(', ')]
  }
  return (task.parts ?? [task]).map(({label, answer, tolerance}) =>
    (label || 'Ответ') + ': ' + decimal(answer) + (tolerance ? ' ± ' + decimal(tolerance) : ''))
}

const normalize = s => s.toLocaleLowerCase('ru').replaceAll('ё', 'е')
export function matches(q, topics, query) {
  if (topics.length && !topics.includes(q.topic)) return false
  const haystack = normalize([q.title, q.topic, q.text].join(' '))
  return normalize(query).trim().split(/\s+/).every(word => haystack.includes(word))
}

const valid = n => Number.isSafeInteger(n) && n > 0
export function settings(data, topics) {
  const order = []
  const seen = new Set()
  if (Array.isArray(data?.order)) {
    for (const ref of data.order) {
      if (!valid(ref?.id) || !valid(ref.version) || seen.has(ref.id)) continue
      seen.add(ref.id)
      order.push({id:ref.id, version:ref.version})
    }
  }
  return {
    order, layout: data?.layout === 'B' ? 'B' : 'A',
    topics: topics.filter(t => Array.isArray(data?.topics) && data.topics.includes(t))
  }
}

export function printReady(order, bank) {
  return order.length > 0 && order.every(({id, version}) => bank.get(id)?.version === version)
}

// Coalesce pending snapshots. After an error, never issue a stale write.
export function writer(save, report) {
  let next, busy = false, failed = false
  return async data => {
    if (failed) return
    next = structuredClone(data)
    if (busy) return
    busy = true
    report('saving')
    try {
      while (next) {
        const current = next
        next = null
        await save(current)
      }
      report('saved')
    } catch (error) {
      failed = true
      report(error?.status === 409 ? 'conflict' : 'error')
    } finally {
      busy = false
    }
  }
}
