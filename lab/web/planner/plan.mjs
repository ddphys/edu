export const dailyDefault = 30
export const sessionDefault = 15
export const dayMax = 1440
export const tools = ['student', 'cards', 'atlas', 'graphs', 'units', 'exam', 'written', 'collection']

// Read local calendar fields, then do date arithmetic without time-of-day or DST.
export function localDay(now = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-')
}

export function shift(day, delta) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

export function weekOf(day) {
  const start = shift(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => shift(start, i))
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)
    && shift(value, 0) === value
}

export function validMinutes(value, min = 0) {
  return Number.isInteger(value) && value >= min && value <= dayMax
}

export function pendingTasks(study, userId) {
  if (!Array.isArray(study?.assignments)) throw new TypeError('Invalid study response')
  const pending = new Map()
  for (const a of study.assignments) {
    if (a.studentId !== userId) continue
    if (!Number.isSafeInteger(a.id) || a.id <= 0 || !['pending', 'skipped', 'correct'].includes(a.state?.status)) {
      throw new TypeError('Invalid assignment')
    }
    if (a.state.status !== 'pending') continue
    if (typeof a.task?.title !== 'string' || typeof a.task.topic !== 'string') throw new TypeError('Invalid task')
    pending.set('a' + a.id, { title: a.task.title, topic: a.task.topic })
  }
  return pending
}

export const isAssignment = item => item.id.startsWith('a')
export const scheduled = item => item.done || item.date
export const total = items => items.reduce((sum, item) => sum + item.minutes, 0)
export const limit = (plan, day) => plan.limits[day] ?? dailyDefault

function readItem(item) {
  if (!/^[ag][1-9]\d*$/.test(item?.id) || !validMinutes(item.minutes, 1) || !validDate(item.date)
    || (item.done && !validDate(item.done)) || (item.from && !validDate(item.from))) {
    throw new TypeError('Invalid session')
  }
  const result = { id: item.id, date: item.date, minutes: item.minutes, important: item.important === true }
  if (item.done) result.done = item.done
  if (item.from) result.from = item.from
  if (!isAssignment(item)) {
    if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 120) throw new TypeError('Invalid goal')
    result.title = item.title
    result.tool = tools.includes(item.tool) ? item.tool : ''
  }
  return result
}

export function readPlan(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && !Object.keys(raw).length) {
    return { v: 1, mode: 'days', limits: {}, items: [] }
  }
  if (raw?.v !== 1 || !Array.isArray(raw.items) || !raw.limits || typeof raw.limits !== 'object'
    || !['days', 'time'].includes(raw.mode)) throw new TypeError('Unknown planner data')
  const items = raw.items.map(readItem)
  if (new Set(items.map(item => item.id)).size !== items.length) throw new TypeError('Duplicate session')
  const limits = {}
  for (const [day, value] of Object.entries(raw.limits)) {
    if (!validDate(day) || !validMinutes(value)) throw new TypeError('Invalid limit')
    limits[day] = value
  }
  return { v: 1, mode: raw.mode, limits, items }
}

export function nextGoalId(plan) {
  const ids = new Set(plan.items.map(item => item.id))
  let next = 1
  while (ids.has('g' + next)) next++
  return 'g' + next
}

export function byPriority(a, b) {
  return Number(b.important) - Number(a.important)
    || (a.from || a.date).localeCompare(b.from || b.date)
    || a.date.localeCompare(b.date)
}

// A shorter session can wait if it would take a problem's last usable slot.
export function fit(items, capacity, largestLater = Infinity) {
  const inside = [], outside = []
  const reserve = item => largestLater > 0 && isAssignment(item)
    && item.minutes > largestLater && item.minutes <= capacity
  const ordered = items.slice().sort((a, b) => Number(reserve(b)) - Number(reserve(a)) || byPriority(a, b))
  let left = capacity
  for (const item of ordered) {
    if (item.minutes > left) outside.push(item)
    else {
      inside.push(item)
      left -= item.minutes
    }
  }
  return { inside, outside, left, reserved: inside.filter(reserve) }
}

function available(plan, days) {
  const free = new Map(days.map(d => [d, limit(plan, d)]))
  for (const item of plan.items) {
    const day = scheduled(item)
    if (free.has(day)) free.set(day, free.get(day) - item.minutes)
  }
  return free
}

// Pin explicit dates. Place only new or missed work. Keep overflow visible this week.
export function reconcile(saved, pending, today) {
  const plan = readPlan(saved)
  const week = weekOf(today)
  const open = week.filter(d => d >= today)
  const known = new Set(), waiting = []
  for (const day of Object.keys(plan.limits)) if (day < week[0]) delete plan.limits[day]
  plan.items = plan.items.filter(item => {
    if (isAssignment(item)) {
      if (!pending.has(item.id)) return false
      known.add(item.id)
      if (item.done && item.done < week[0]) delete item.done
    } else if (item.done && item.done < week[0]) return false
    if (!item.done && item.date < today) {
      item.from ||= item.date
      waiting.push(item)
    }
    return true
  })
  for (const id of pending.keys()) {
    if (known.has(id)) continue
    const item = { id, date: today, minutes: sessionDefault, important: false }
    waiting.push(item)
  }
  const free = available(plan, open)
  const overflow = []
  function place(item, day) {
    item.date = day
    free.set(day, free.get(day) - item.minutes)
    if (!known.has(item.id) && isAssignment(item)) plan.items.push(item)
  }
  // Place longer sessions first to keep scarce large slots usable.
  for (const item of waiting.sort((a, b) => b.minutes - a.minutes || byPriority(a, b))) {
    const day = open.find(d => free.get(d) >= item.minutes)
    if (day) place(item, day)
    else overflow.push(item)
  }
  // An impossible session must not consume the last five-minute opening.
  const studyDays = open.filter(d => limit(plan, d) > 0)
  for (const item of overflow) {
    const best = studyDays.length ? studyDays.reduce((a, b) => free.get(a) >= free.get(b) ? a : b) : today
    place(item, best)
  }
  return plan
}

function laterWindow(plan, day, days) {
  return Math.max(0, ...days.filter(d => d > day).map(d => limit(plan, d)))
}

export function weekView(plan, days) {
  return days.map(day => {
    const items = plan.items.filter(item => scheduled(item) === day)
    const done = items.filter(item => item.done)
    const budget = limit(plan, day)
    const spent = total(done)
    const used = total(items)
    const allocation = fit(items.filter(item => !item.done), Math.max(0, budget - spent), laterWindow(plan, day, days))
    return { day, budget, done, spent, used, excess: Math.max(0, used - budget), ...allocation }
  })
}

export function queueView(plan, today) {
  const week = weekOf(today)
  const done = plan.items.filter(item => item.done === today)
  const active = plan.items.filter(item => !item.done && week.includes(item.date))
  const budget = limit(plan, today)
  const spent = total(done)
  return { done, budget, spent, ...fit(active, Math.max(0, budget - spent), laterWindow(plan, today, week)) }
}

// Preview a minimal repair. Reserve every existing slot before moving any overflow.
export function repairs(plan, today, days) {
  const currentWeek = days.includes(today)
  const window = days.filter(d => d >= today)
  if (currentWeek) window.push(...weekOf(shift(days[6], 1)))
  const free = available(plan, window)
  const outside = weekView(plan, days).flatMap(d => d.outside).sort(byPriority)
  const moves = new Map()
  for (const item of outside) {
    const day = window.find(d => free.get(d) >= item.minutes)
    if (!day) continue
    moves.set(item.id, day)
    free.set(day, free.get(day) - item.minutes)
  }
  return moves
}

export function toggleDone(item, today) {
  if (item.done) {
    delete item.done
    if (item.date < today) {
      item.from ||= item.date
      item.date = today
    }
  } else item.done = today
}
