import {cards, topics} from './catalog.mjs'

const fold = text => text.normalize('NFKC').toLowerCase().replaceAll('ё','е')
const compact = text => text.normalize('NFKC').replace(/[\s·×*_^]/g,'').replaceAll('−','-')
function formula(node) {
  if (!Array.isArray(node)) return String(node)
  const [op, ...parts] = node
  if (op === 'abs') return '|'+formula(parts[0])+'|'
  return parts.map((term,i) => {
    const text = formula(term)
    if (!Array.isArray(term)) return text
    const group = (['+','-'].includes(term[0]) && op !== '+') ||
      (op === '/' && i === 1 && term[0] === '*') || op === '^'
    return group ? '('+text+')' : text
  }).join(op)
}
const index = cards.map(card => {
  const variables = [card.output,...card.inputs]
  const equation = card.output[0]+'='+formula(card.rhs)
  const words = [card.id,topics[card.topic],card.title,card.aliases,card.condition,card.tip,
    ...variables.flatMap(v => v.slice(0,3))]
  return {card,variables,words:fold(words.join(' ')),
    equations:[equation,...card.aliases.split(' ').filter(s => s.includes('='))].map(compact)}
})

export function matchingVariable(variables, token) {
  return variables.find(([name]) => name === token || name.split('_')[0] === token ||
    (token === 'θ' && name === 'sin θ'))
}

export function search(query = '',topic = '',only = false, bookmarks = new Set()) {
  const q = query.trim()
  const terms = q.split(/\s+/)
  return index.filter(({card,variables,words,equations}) => {
    if ((topic && topic !== card.topic) || (only && !bookmarks.has(card.id))) return false
    if (!q) return true
    if (q.includes('=')) return equations.includes(compact(q))
    return terms.every(term => {
      if (/^[a-zA-Zα-ωΑ-Ω]$/u.test(term)) return matchingVariable(variables, term)
      if (/^\d+\.\d+\.\d+$/.test(term)) return card.aliases.split(' ').includes(term)
      return words.includes(fold(term))
    })
  }).map(item => item.card)
}

// A reload also changes the host's version token. Allow only one operation at a time.
export function bookmarkStore(ctx, notify) {
  let state = 'initial', saved = new Set(), data = {}
  const active = () => state !== 'closed' && !ctx.signal.aborted
  function publish(next) {
    if (!active()) return
    state = next
    notify(state, saved)
  }
  async function load() {
    if (!active() || !['initial','failed','conflict','unsaved'].includes(state)) return
    publish('loading')
    try {
      const result = await ctx.load()
      if (!active()) return
      if (!result || typeof result !== 'object' || Array.isArray(result) ||
          ('bookmarks' in result && (!Array.isArray(result.bookmarks) ||
           result.bookmarks.some(id => typeof id !== 'string')))) throw new Error('Invalid bookmark data')
      data = result
      saved = new Set(result.bookmarks)
    } catch {
      publish('failed')
      return
    }
    publish('ready')
  }
  async function toggle(id) {
    if (!active() || state !== 'ready' || !cards.some(c => c.id === id)) return
    const next = new Set(saved)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    publish('saving')
    try {
      await ctx.save({...data, bookmarks:[...next]})
    } catch (err) {
      publish(err?.status === 409 ? 'conflict' : 'unsaved')
      return
    }
    if (!active()) return
    saved = next
    publish('ready')
  }
  return {load,toggle,close() { state = 'closed' }}
}
