// Record homework starts in localStorage by course and lesson.
// If storage is unavailable due to privacy settings or private browsing, no flag is saved.
// In that case, treat homework as started only once at least one task has an answer.
const PREFIX = 'edu-hw-started:'

const keyOf = (courseId, lessonId) => `${PREFIX}${courseId}/${lessonId}`

function storage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function wasStarted(courseId, lessonId) {
  try {
    return storage()?.getItem(keyOf(courseId, lessonId)) === '1'
  } catch {
    return false
  }
}

export function markStarted(courseId, lessonId) {
  try {
    storage()?.setItem(keyOf(courseId, lessonId), '1')
  } catch {
    /* Skip persistence when storage is unavailable. */
  }
}

// Reset course progress by marking every lesson as unstarted.
export function forgetStarted(courseId) {
  try {
    const s = storage()
    if (!s) return
    const prefix = `${PREFIX}${courseId}/`
    const keys = []
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i)
      if (k?.startsWith(prefix)) keys.push(k)
    }
    for (const k of keys) s.removeItem(k)
  } catch {
    /* Ignore unavailable storage. */
  }
}
