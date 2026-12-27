// Each series has 10 shuffled tasks, including retries. These functions run without React.
// Pass rng for reproducible tests. It defaults to Math.random.
//
// Each task occupies a slot { id, mirror, variant, repeat }.
//   id identifies the scenario in the answer key (e.g. "1.2").
//   mirror flips the diagram. variant selects the incline angle.
//   repeat marks a retry after a mistake.
// Each scenario in pool has { id, mirrorable, variants }.
//
// The teacher requires 10 slots, including retries. After an error, replace a later unseen task
// with the same scenario. Flip the diagram and change the angle where supported.
// Count the retry toward the score out of 10. A failed retry never schedules another.
// Skip the retry if no later slot is available, including after the final task.
export const SERIES_LENGTH = 10
// Prefer 2–4 slots later to reduce immediate recall. Otherwise use any open later slot.
const REPEAT_WINDOW = [2, 4]

const int = (rng, n) => Math.min(n - 1, Math.floor(rng() * n))

export function shuffle(list, rng = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(rng, i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function startSeries(pool, { rng = Math.random, length = SERIES_LENGTH } = {}) {
  let order = []
  while (order.length < length) order = order.concat(shuffle(pool, rng))
  const slots = order.slice(0, length).map((s) => ({
    id: s.id,
    mirror: s.mirrorable ? rng() < 0.5 : false,
    variant: int(rng, s.variants ?? 1),
    repeat: false,
  }))
  return { slots, pos: 0, results: [] }
}

function scheduleRepeat(slots, pos, pool, rng) {
  const failed = slots[pos]
  const sit = pool.find((s) => s.id === failed.id)
  const open = (j) => j > pos && j < slots.length && !slots[j].repeat
  const [from, to] = REPEAT_WINDOW
  let candidates = []
  for (let j = pos + from; j <= pos + to; j++) if (open(j)) candidates.push(j)
  if (!candidates.length) for (let j = pos + 1; j < slots.length; j++) if (open(j)) candidates.push(j)
  if (!candidates.length || !sit) return slots
  const at = candidates[int(rng, candidates.length)]
  const variants = sit.variants ?? 1
  const next = [...slots]
  next[at] = {
    id: failed.id,
    mirror: sit.mirrorable ? !failed.mirror : false,
    variant: variants > 1 ? (failed.variant + 1 + int(rng, variants - 1)) % variants : failed.variant,
    repeat: true,
  }
  return next
}

// Record the result and advance. ok means the student got both steps right on the first try.
export function answer(series, ok, pool, rng = Math.random) {
  const { slots, pos } = series
  if (pos >= slots.length) return series
  const next = !ok && !slots[pos].repeat ? scheduleRepeat(slots, pos, pool, rng) : slots
  return { slots: next, pos: pos + 1, results: [...series.results, Boolean(ok)] }
}

export const current = (series) => series.slots[series.pos] ?? null

export function stats(series) {
  const answered = series.results.length
  return {
    total: series.slots.length,
    answered,
    correct: series.results.filter(Boolean).length,
    finished: answered >= series.slots.length,
  }
}
