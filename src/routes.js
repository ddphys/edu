// Hash routes support GitHub Pages subdirectories,
// browser history and shareable lesson links.
//   #/ — course catalog
//   #/course/<course> — course and lesson list
//   #/course/<course>/lesson/<lesson> — lesson
//   #/course/<course>/lesson/<lesson>/print — printable lesson
//   #/trainers — trainer list
//   #/trainers/friction — friction level map
//   #/trainers/friction/<level> — problem series for levels 1–7
//   #/admin — course editor
//   #/ege, #/ege/history, #/ege/students — teacher grading form
//   #/lesson/<lesson> — redirect legacy single-course links

const decode = (s) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

const EGE_VIEWS = ['history', 'students']
// Register each trainer and its level count here.
// Keep trainer code in its separate lazy-loaded bundle.
export const TRAINERS = { friction: 7 }

export function parseRoute(hash) {
  const parts = String(hash ?? '')
    .replace(/^#/, '')
    .split('/')
    .filter(Boolean)
    .map(decode)
  if (parts.length === 0) return { page: 'catalog' }
  if (parts[0] === 'admin' && parts.length === 1) return { page: 'admin' }
  if (parts[0] === 'ege' && parts.length === 1) return { page: 'ege', view: 'check' }
  if (parts[0] === 'ege' && parts.length === 2 && EGE_VIEWS.includes(parts[1])) return { page: 'ege', view: parts[1] }
  if (parts[0] === 'trainers') {
    if (parts.length === 1) return { page: 'trainers', view: 'list' }
    const levels = Object.hasOwn(TRAINERS, parts[1]) ? TRAINERS[parts[1]] : 0
    if (!levels) return { page: 'unknown' }
    if (parts.length === 2) return { page: 'trainers', view: 'levels', trainer: parts[1] }
    const level = /^[1-9]\d*$/.test(parts[2]) ? Number(parts[2]) : 0
    if (parts.length === 3 && level >= 1 && level <= levels) return { page: 'trainers', view: 'play', trainer: parts[1], level }
    return { page: 'unknown' }
  }
  if (parts[0] === 'course' && parts.length === 2) return { page: 'course', courseId: parts[1] }
  if (parts[0] === 'course' && parts[2] === 'lesson' && parts.length === 4) return { page: 'lesson', courseId: parts[1], lessonId: parts[3] }
  if (parts[0] === 'course' && parts[2] === 'lesson' && parts[4] === 'print' && parts.length === 5)
    return { page: 'print', courseId: parts[1], lessonId: parts[3] }
  if (parts[0] === 'lesson' && parts.length === 2) return { page: 'legacy-lesson', lessonId: parts[1] }
  return { page: 'unknown' }
}

export const href = {
  catalog: () => '#/',
  course: (courseId) => `#/course/${encodeURIComponent(courseId)}`,
  lesson: (courseId, lessonId) => `#/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`,
  print: (courseId, lessonId) => `${href.lesson(courseId, lessonId)}/print`,
  admin: () => '#/admin',
  trainers: () => '#/trainers',
  trainer: (id) => `#/trainers/${encodeURIComponent(id)}`,
  trainerLevel: (id, level) => `#/trainers/${encodeURIComponent(id)}/${level}`,
  ege: (view = 'check') => (view === 'check' ? '#/ege' : `#/ege/${view}`),
}

// Resolve legacy #/lesson/<lesson> links in site.legacyCourse first,
// then search the other courses. Return null if none has that lesson.
export function legacyTarget(lessonId, content) {
  const courses = content?.courses ?? []
  const legacy = content?.site?.legacyCourse
  const ordered = [...courses.filter((c) => c.id === legacy), ...courses.filter((c) => c.id !== legacy)]
  const course = ordered.find((c) => (c.lessons ?? []).some((l) => l.id === lessonId))
  return course ? href.lesson(course.id, lessonId) : null
}
