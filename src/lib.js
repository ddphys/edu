// Pure functions shared by the student view, editor, build checks and future server.
// Keep content access and storage outside these helpers.

// Video
// Identify the video provider from the URL.
//   YouTube   — youtube.com/watch?v=…, youtu.be/…, /shorts/…, /embed/…, /live/…
//   Rutube    — rutube.ru/video/…, rutube.ru/play/embed/… or a bare 32-character ID
//   Kinescope — kinescope.io/… or kinescope.io/embed/…
//   File      — direct .mp4, .webm, .m4v, .mov or .ogv URL
// Return { type, id, embed } for players or { type: 'file', src } for files.
export function parseVideo(input) {
  const url = String(input ?? '').trim()
  if (!url) return null

  let m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)
  if (m) return { type: 'youtube', id: m[1], embed: `https://www.youtube.com/embed/${m[1]}?rel=0&playsinline=1` }

  m = url.match(/kinescope\.io\/(?:embed\/)?([A-Za-z0-9]+)/)
  if (m) return { type: 'kinescope', id: m[1], embed: `https://kinescope.io/embed/${m[1]}` }

  if (/\.(mp4|webm|m4v|mov|ogv)([?#]|$)/i.test(url)) return { type: 'file', src: url }

  m = url.match(/[0-9a-f]{32}/i)
  if (m) {
    const id = m[0].toLowerCase()
    // Unlisted videos include the access key ?p=…
    const key = url.match(/[?&]p=([\w-]+)/)
    return { type: 'rutube', id, embed: `https://rutube.ru/play/embed/${id}${key ? `/?p=${key[1]}` : ''}` }
  }
  return null
}

export const VIDEO_PLATFORMS = { youtube: 'YouTube', rutube: 'Rutube', kinescope: 'Kinescope', file: 'видеофайл' }

// Largest forward jump in seconds treated as playback instead of a seek.
// Sparse timestamps at 1.5–2× speed must still trigger questions.
export const VIDEO_QUIZ_MAX_STEP = 5

// Return the index of the first question due at t, or -1.
// prev is the last player timestamp, initially null after loading.
export function findDueQuiz(quiz, prev, t, { quizState = {}, skipped = new Set() } = {}) {
  const canShow = (k) => quizState[k]?.choice == null && !skipped.has(k)
  if (prev == null) return quiz.findIndex((q, k) => t >= q.time && t < q.time + 2 && canShow(k))
  if (t <= prev || t - prev > VIDEO_QUIZ_MAX_STEP) return -1
  return quiz.findIndex((q, k) => q.time > prev && q.time <= t && canShow(k))
}

// Lesson problems
// A lesson can mix individual problems and groups shaped as { title, tasks: [...] }.
export const isGroup = (item) => Array.isArray(item?.tasks)

// Flatten all problems in the lesson.
export function allTasks(lesson) {
  return (lesson?.tasks ?? []).flatMap((t) => (isGroup(t) ? t.tasks : [t]))
}

// Flatten all problems in the course.
export function courseTasks(course) {
  return (course?.lessons ?? []).flatMap(allTasks)
}

// Number parsing
// Accept common input formats.
// Ignore spaces, including nonbreaking spaces, in inputs such as “ 1 000 ” or “- 6”.
// Treat hyphens, minus signs and dashes alike in -6, −6, –6 and —6.
// Accept both 2.5 and 2,5.
// Return null for unsupported input such as “8 m/s”, “abc” or “1e3”.
export function parseNumber(s) {
  const t = String(s ?? '')
    .replace(/\s/g, '')
    .replace(/[‐-―−﹘﹣－]/g, '-')
    .replace(/[,，]/g, '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null
  return Number(t)
}

// Display a decimal comma to students.
export const fmtNumber = (n) => String(n).replace('.', ',')

// Numeric keypads on iOS and some Android devices such as Samsung lack a minus key.
// Use the standard keyboard for numeric answers on every device.
export const answerInputMode = 'text'

// Local progress warning on course and lesson pages.
export const STORAGE_NOTE =
  'Прогресс сохраняется только в этом браузере на этом устройстве. На другом телефоне или компьютере его не будет, а очистка данных браузера его сотрёт.'

// ---------- XP ----------
// Courses store XP settings. These are the defaults for new courses.
export const DEFAULT_XP_RULES = {
  // Problem value by level, from 1 (very easy) to 5 (very hard).
  levelXp: { 1: 5, 2: 10, 3: 20, 4: 35, 5: 50 },
  defaultLevel: 2,
  // Penalties as fractions of the original value.
  errorPenalty: 0.2,
  hintPenalty: 0.25,
  // Students who solve the problem themselves earn at least this share.
  minShare: 0.25,
  // Start a cooldown after each wrong submission from this error count onward.
  cooldownFromError: 3,
  cooldownSeconds: 20,
}

// Difficulty sets the initial value. Each error and hint deducts a fixed
// fraction of that value. The deductions add up without compounding.
// Independent solutions earn at least minShare. Giving up earns zero.
export function taskMaxXp(task, course) {
  return task.xp ?? course.levelXp[task.level ?? course.defaultLevel]
}

export const errorCost = (task, course) => Math.max(1, Math.round(taskMaxXp(task, course) * course.errorPenalty))
export const hintCost = (task, course) => Math.max(1, Math.round(taskMaxXp(task, course) * course.hintPenalty))
export const minXp = (task, course) => Math.max(1, Math.round(taskMaxXp(task, course) * course.minShare))

export function calcXp(task, course, hintsUsed, errors) {
  const raw = taskMaxXp(task, course) - errors * errorCost(task, course) - hintsUsed * hintCost(task, course)
  return Math.max(minXp(task, course), raw)
}

// From error cooldownFromError onward, each wrong submission locks retries for cooldownSeconds.
export function cooldownAfter(errors, course) {
  return errors >= course.cooldownFromError ? course.cooldownSeconds * 1000 : 0
}

// Problem state
export const emptyTaskState = {
  status: 'pending',
  errors: 0, // Number of incorrect submissions.
  lockUntil: 0, // Time in ms when submissions unlock after repeated errors.
  hintsUsed: 0,
  answers: [], // Entered answers in the format defined by the problem type.
  okParts: [], // Fields already answered correctly.
  xp: 0,
}

// Legacy attempts included the correct submission. New saves count only errors.
export function errorsOf(state) {
  if (state.errors != null) return state.errors
  return Math.max(0, (state.attempts || 0) - (state.status === 'correct' ? 1 : 0))
}

// Fill missing fields from the empty state.
// Convert legacy attempt counts to errors.
export function normalizeState(state) {
  return { ...emptyTaskState, ...state, errors: errorsOf(state ?? {}) }
}

export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
