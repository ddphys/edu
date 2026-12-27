// Log actual answers and thinking time for mistake review (docs/work-on-errors.md). Error counts
// alone cannot explain mistakes.
//
// Store events in one chronological list.
//   { at, course, task, kind, input?, ms?, hints, errors }
// at is the event time in ms.
// kind is 'wrong', 'correct', 'invalid' (unparseable input such as "8 m/s"), 'hint', 'skip'
// (student does not know) or 'reset' (course progress reset). input holds submitted field strings
// for numbers or option indices for choices. ms is the time the page displayed this task since its
// previous event. hints and errors are post-event counts for this task. Keep the log in
// edu-attempts-v1 across resets. A future server will receive the same events.

export const KEY_ATTEMPTS = 'edu-attempts-v1'

// Limit localStorage usage by evicting the oldest events first.
export const MAX_EVENTS = 5000
// Treat longer answers as noise or accidental pastes.
const MAX_TEXT = 120
const MAX_ITEMS = 20
// Exclude long idle intervals such as a tab left open overnight.
const MAX_MS = 60 * 60 * 1000

export const emptyJournal = () => ({ version: 1, events: [] })

export function readJournal(kv) {
  try {
    const value = JSON.parse(kv.get(KEY_ATTEMPTS))
    if (value && Array.isArray(value.events)) return { version: 1, events: value.events }
  } catch {
    /* Start a new log if missing or corrupt. */
  }
  return emptyJournal()
}

// Return false on write failure.
export function writeJournal(kv, journal) {
  return kv.set(KEY_ATTEMPTS, JSON.stringify(journal)) !== false
}

// Sanitize student input for storage.
function cleanInput(input) {
  const one = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : String(v ?? '').trim().slice(0, MAX_TEXT))
  return Array.isArray(input) ? input.slice(0, MAX_ITEMS).map(one) : [one(input)]
}

const cleanMs = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.min(Math.round(ms), MAX_MS) : undefined)

// Append an event in place and return the same log.
export function addEvent(journal, { at, course, task, kind, input, ms, hints, errors }) {
  const event = { at, course }
  if (task !== undefined) event.task = task
  event.kind = kind
  if (input !== undefined) event.input = cleanInput(input)
  if (cleanMs(ms) !== undefined) event.ms = cleanMs(ms)
  if (hints !== undefined) event.hints = hints
  if (errors !== undefined) event.errors = errors
  journal.events.push(event)
  if (journal.events.length > MAX_EVENTS) journal.events.splice(0, journal.events.length - MAX_EVENTS)
  return journal
}

// Summarize each course task for teacher and server review since the last course reset. Omit tasks
// without mistakes, hints or skips. Return { [taskId]: { wrong, invalid, hints, skipped, solved,
// ms, lastAt } }. Keep wrong answers in order, unparseable inputs in invalid and total time in ms.
export function summarize(journal, courseId) {
  let events = journal.events.filter((e) => e.course === courseId)
  const reset = events.findLastIndex((e) => e.kind === 'reset')
  if (reset !== -1) events = events.slice(reset + 1)

  const tasks = {}
  for (const e of events) {
    if (!e.task) continue
    const t = (tasks[e.task] ??= { wrong: [], invalid: [], hints: 0, skipped: false, solved: false, ms: 0, lastAt: 0 })
    if (e.kind === 'wrong') t.wrong.push(e.input ?? [])
    if (e.kind === 'invalid') t.invalid.push(e.input ?? [])
    if (e.kind === 'hint') t.hints += 1
    if (e.kind === 'skip') t.skipped = true
    if (e.kind === 'correct') t.solved = true
    t.ms += e.ms ?? 0
    t.lastAt = Math.max(t.lastAt, e.at ?? 0)
  }
  return Object.fromEntries(Object.entries(tasks).filter(([, t]) => t.wrong.length || t.hints || t.skipped))
}
