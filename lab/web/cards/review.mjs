import { deck, areas, kinds } from './deck.mjs'

const dayMs = 86400000
const gaps = [1, 3, 7, 14]
export const limit = 100
const maxBytes = 128 * 1024

// Ordinals represent calendar dates in the saved zone, never elapsed 24-hour periods.
export function dayAt(zone, now = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric'
  }).formatToParts(now)
  const date = Object.fromEntries(parts.map(p => [p.type, Number(p.value)]))
  return Date.UTC(date.year, date.month - 1, date.day) / dayMs
}

export function dateLabel(day) {
  return new Date(day * dayMs).toLocaleDateString('ru-RU', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
  })
}

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x)
const validText = (x, n) => typeof x === 'string' && x.trim().length > 0 && x.length <= n
const integer = (x, min, max) => Number.isInteger(x) && x >= min && x <= max
const bytes = x => new TextEncoder().encode(JSON.stringify(x)).length

function validCard(card) {
  return record(card) && Object.hasOwn(areas, card.area) && Object.hasOwn(kinds, card.kind)
    && typeof card.area === 'string' && typeof card.kind === 'string'
    && validText(card.question, 300) && validText(card.answer, 600)
}

function validReview(r, zone) {
  return record(r) && integer(r.at, 0, 253402300799999) && integer(r.gap, 1, 14)
    && r.due === dayAt(zone, r.at) + r.gap && integer(r.box, 0, 3)
    && integer(r.misses, 0, 1000000) && typeof r.again === 'boolean'
    && (!r.again || (r.misses > 0 && r.gap === 1 && r.box === 0))
}

export function readState(data) {
  if (record(data) && !Object.keys(data).length) {
    return { schema: 1, zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      schedule: 'fixed', mode: 'typed', personal: [], reviews: {} }
  }
  if (record(data) && data.schema === 1 && validText(data.zone, 100)
    && ['fixed','adaptive'].includes(data.schedule) && ['typed','quick'].includes(data.mode)
    && Array.isArray(data.personal) && data.personal.length <= limit && record(data.reviews)
    && data.personal.every((c, i) => validCard(c) && c.id === 'p' + (i + 1))
    && bytes(data) <= maxBytes) {
    dayAt(data.zone)
    const ids = new Set([...deck, ...data.personal].map(c => c.id))
    if (Object.entries(data.reviews).every(([id, r]) => ids.has(id) && validReview(r, data.zone))) return data
  }
  throw new Error('Unsupported or invalid cards data')
}

export function addPersonal(state, fields) {
  if (!validCard(fields) || state.personal.length >= limit) throw new RangeError('Invalid card or count')
  const card = { id: 'p' + (state.personal.length + 1), area: fields.area, kind: fields.kind,
    question: fields.question.trim(), answer: fields.answer.trim() }
  const next = { ...state, personal: [...state.personal, card] }
  // Leave room for a future review on every card, including escaped or multibyte content.
  if (bytes({ ...next, reviews: {} }) + (deck.length + next.personal.length) * 160 > maxBytes)
    throw new RangeError('Deck too large')
  return next
}

export function queue(state, day) {
  const due = [], fresh = []
  let next = null
  for (const card of [...state.personal].reverse().concat(deck)) {
    const r = state.reviews[card.id]
    if (!r) fresh.push(card)
    else if (r.due <= day) due.push(card)
    else if (next === null || r.due < next) next = r.due
  }
  due.sort((a, b) => state.reviews[a.id].due - state.reviews[b.id].due)
  return { due, fresh, next, current: due[0] ?? fresh[0] }
}

// The box follows the same rating history in both modes. Switching changes future ratings only.
export function interval(previous, schedule, again, day) {
  if (!previous || again) return 1
  if (schedule === 'fixed') return gaps[Math.min(previous.box + 1, 3)]
  const late = Math.max(0, day - previous.due)
  const factor = previous.misses > 0 ? 1.6 : 2
  return Math.min(14, Math.ceil(previous.gap * factor) + Math.min(2, Math.floor(late / 2)))
}

export function rate(state, id, again, now = Date.now()) {
  const day = dayAt(state.zone, now)
  const previous = state.reviews[id]
  if (typeof again !== 'boolean' || previous?.due > day
    || ![...state.personal, ...deck].some(card => card.id === id)) throw new RangeError('Invalid review')
  const gap = interval(previous, state.schedule, again, day)
  const review = {
    at: now, due: day + gap, gap, again, misses: (previous?.misses ?? 0) + Number(again),
    box: again || !previous ? 0 : Math.min(previous.box + 1, 3)
  }
  return { ...state, reviews: { ...state.reviews, [id]: review } }
}
