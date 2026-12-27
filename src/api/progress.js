// Stored progress format and migration
//
// edu-progress-v1 stored one course as { l1t1: taskState, 'quiz:l1': { 0: videoAnswer } }.
// edu-progress-v2 supports multiple courses with { version: 2, courses: { [courseId]: { tasks: {
// l1t1: ... }, quiz: { l1: { 0: ... } } } } }.
// On first open, migrate old progress to site.legacyCourse. Keep edu-progress-v1 as a backup.

export const KEY_V1 = 'edu-progress-v1'
export const KEY_V2 = 'edu-progress-v2'

export const emptyProgress = () => ({ version: 2, courses: {} })
export const emptyCourseProgress = () => ({ tasks: {}, quiz: {} })

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// Move flat progress into courseId.
export function migrateV1(v1, courseId) {
  const progress = emptyProgress()
  if (!isObject(v1) || !courseId) return progress
  const course = emptyCourseProgress()
  for (const [key, value] of Object.entries(v1)) {
    if (!isObject(value)) continue
    if (key.startsWith('quiz:')) course.quiz[key.slice(5)] = value
    else course.tasks[key] = value
  }
  if (Object.keys(course.tasks).length || Object.keys(course.quiz).length) progress.courses[courseId] = course
  progress.migratedFrom = KEY_V1
  return progress
}

function parse(text) {
  try {
    const value = JSON.parse(text)
    return isObject(value) ? value : null
  } catch {
    return null
  }
}

// kv stores strings via { get(key), set(key, value) } using localStorage in the browser. Return
// current-format progress. Migrate and save legacy data immediately if needed.
export function readProgress(kv, legacyCourseId) {
  const v2 = parse(kv.get(KEY_V2))
  if (v2 && isObject(v2.courses)) return v2
  const v1 = parse(kv.get(KEY_V1))
  if (!v1) return emptyProgress()
  const migrated = migrateV1(v1, legacyCourseId)
  writeProgress(kv, migrated)
  return migrated
}

// Return false if quota or permissions prevent writing. Tell students their progress exists only
// in this tab's memory.
export function writeProgress(kv, progress) {
  return kv.set(KEY_V2, JSON.stringify(progress)) !== false
}

// Private browsing, settings or quota limits can block localStorage. set() must report success
// with true and failure with false. Never lose writes silently.
export const browserKv = {
  get(key) {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value)
      return true
    } catch {
      return false
    }
  },
}

// In-memory storage for editor previews and tests
export function memoryKv(initial = {}) {
  const data = { ...initial }
  return { get: (k) => (k in data ? data[k] : null), set: (k, v) => ((data[k] = String(v)), true), data }
}

// Sum XP from saved task states for one course or all courses.
export function totalXp(progress, courseId) {
  const courses = courseId ? [progress?.courses?.[courseId]] : Object.values(progress?.courses ?? {})
  return courses.reduce((sum, c) => sum + Object.values(c?.tasks ?? {}).reduce((s, t) => s + (t?.xp || 0), 0), 0)
}
