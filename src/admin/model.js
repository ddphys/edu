// The draft holds full { site, courses } content (see content/format.js). Private fields starting
// with _ never reach exported files. _key identifies courses, lessons, tasks, groups and questions
// across edits. _orig stores the published course, lesson or task ID to detect changes.
import { textImages } from '../content/text.js'
import { DEFAULT_XP_RULES, courseTasks, isGroup } from '../lib.js'
import { types } from '../types/index.js'

export const uid = () => Math.random().toString(36).slice(2, 10)

// Add private fields. Set published for published content or archive imports.
export function decorate(content, { published = true } = {}) {
  const c = structuredClone(content)
  c.site ??= {}
  c.courses ??= []
  const mark = (node) => {
    node._key ??= uid()
    if (published && node._orig === undefined && node.id) node._orig = node.id
  }
  for (const course of c.courses) {
    mark(course)
    course.images ??= {}
    course.teacher ??= { name: '', photo: '' }
    course.lessons ??= []
    for (const lesson of course.lessons) {
      mark(lesson)
      lesson.quiz ??= []
      lesson.tasks ??= []
      for (const q of lesson.quiz) q._key ??= uid()
      for (const item of lesson.tasks) {
        if (isGroup(item)) {
          item._key ??= uid()
          item.tasks.forEach(mark)
        } else mark(item)
      }
    }
  }
  return c
}

const firstFree = (make, taken) => {
  for (let n = 1; ; n++) if (!taken.has(make(n))) return make(n)
}

export function newCourse(content) {
  const taken = new Set(content.courses.flatMap((c) => [c.id, c._orig]))
  return {
    _key: uid(),
    id: firstFree((n) => `course-${n}`, taken),
    title: 'Новый курс',
    about: '',
    teacher: { name: '', photo: '' },
    ...structuredClone(DEFAULT_XP_RULES),
    images: {},
    lessons: [],
  }
}

export function newLesson(course) {
  const taken = new Set(course.lessons.flatMap((l) => [l.id, l._orig]))
  return { _key: uid(), id: firstFree((n) => `l${n}`, taken), title: 'Новый урок', description: [], videoUrl: '', quiz: [], tasks: [] }
}

// Never reuse a task ID in this course, even a previous published ID. A new task would inherit the
// old task's progress.
export function newTaskId(course, lesson) {
  const taken = new Set(courseTasks(course).flatMap((t) => [t.id, t._orig]))
  return firstFree((n) => `${lesson.id || 'l'}t${n}`, taken)
}

export function newTask(course, lesson, typeId) {
  return { _key: uid(), id: newTaskId(course, lesson), type: typeId, title: '', text: '', ...types[typeId].create(), hints: [], solution: '' }
}

export const newGroup = () => ({ _key: uid(), title: '', tasks: [] })
export const newQuizItem = () => ({ _key: uid(), time: 0, question: '', options: ['', ''], correct: null, explain: '' })

// Move tasks and groups to { group, before }. Use a group key or null for the top level and a
// sibling key or null to append.
export function moveItem(lesson, key, to) {
  let item = null
  const take = (list) => {
    const i = list.findIndex((x) => x._key === key)
    if (i !== -1) item = list.splice(i, 1)[0]
    return item
  }
  const lists = [lesson.tasks, ...lesson.tasks.filter(isGroup).map((g) => g.tasks)]
  const before = structuredClone(lesson.tasks)
  for (const list of lists) if (take(list)) break
  if (!item) return
  const target = to.group ? lesson.tasks.find((x) => x._key === to.group)?.tasks : lesson.tasks
  // Reject nested groups. If the target disappeared, restore the original order.
  if (!target || (isGroup(item) && to.group) || to.group === key) return void (lesson.tasks = before)
  const at = to.before ? target.findIndex((x) => x._key === to.before) : -1
  target.splice(at === -1 ? target.length : at, 0, item)
}

export function moveByKey(list, key, beforeKey) {
  const i = list.findIndex((x) => x._key === key)
  if (i === -1 || key === beforeKey) return
  const [item] = list.splice(i, 1)
  const at = beforeKey ? list.findIndex((x) => x._key === beforeKey) : -1
  list.splice(at === -1 ? list.length : at, 0, item)
}

export function shift(list, index, delta) {
  const j = index + delta
  if (j < 0 || j >= list.length) return
  ;[list[index], list[j]] = [list[j], list[index]]
}

// Images in course rich text. Each pair holds the object and a field name or list index.
function* textSlots(course) {
  for (const lesson of course.lessons ?? []) {
    for (const q of lesson.quiz ?? []) {
      yield [q, 'question']
      yield [q, 'explain']
      for (let i = 0; i < (q.options ?? []).length; i++) yield [q.options, i]
    }
    for (const task of courseTasks({ lessons: [lesson] })) {
      yield [task, 'text']
      yield [task, 'solution']
      for (let i = 0; i < (task.hints ?? []).length; i++) yield [task.hints, i]
      for (let i = 0; i < (task.options ?? []).length; i++) yield [task.options, i]
    }
  }
}

// Count references to each course image.
export function imageUsage(course) {
  const usage = {}
  const add = (name) => (usage[name] = (usage[name] ?? 0) + 1)
  if (course.cover) add(course.cover)
  if (course.teacher?.photo && !/^https?:\/\//.test(course.teacher.photo)) add(course.teacher.photo)
  for (const [obj, key] of textSlots(course)) if (typeof obj[key] === 'string') textImages(obj[key]).forEach(add)
  return usage
}

// Rename an image throughout the course text.
export function renameImage(course, from, to) {
  if (from === to) return
  const pattern = new RegExp(`(!\\[[^\\]\\n]*\\]\\()${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[|)])`, 'g')
  for (const [obj, key] of textSlots(course)) if (typeof obj[key] === 'string') obj[key] = obj[key].replace(pattern, `$1${to}`)
  if (course.cover === from) course.cover = to
  if (course.teacher?.photo === from) course.teacher.photo = to
  if (course.images?.[from]) {
    course.images[to] = course.images[from]
    delete course.images[from]
  }
}

const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' }
export const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' }
export const mimeOf = (name) => MIME[name.split('.').pop().toLowerCase()] ?? 'application/octet-stream'
export const extOf = (type) => EXT[type] ?? null

// Choose a unique, space-free course image filename in Latin characters.
export function imageName(original, type, taken = []) {
  const stem =
    String(original ?? '')
      .replace(/\.[^.]*$/, '')
      .toLowerCase()
      .replace(/[а-яё]/g, (ch) => TRANSLIT[ch] ?? '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'image'
  const ext = extOf(type) ?? 'png'
  const stems = new Set(taken.map((n) => n.replace(/\.[^.]*$/, '')))
  let name = stem
  for (let n = 2; stems.has(name); n++) name = `${stem}-${n}`
  return `${name}.${ext}`
}
