// The website, editor and build validator share one content format.
//
//   public/content/
// site.json holds the site title and course order.
// courses/<courseId>/course.json is public. It holds settings, lessons, problem statements and
// choices visible before submission.
// courses/<courseId>/answers.json is private. It holds correct answers, hints, solutions, grading
// criteria and video quiz answers.
// courses/<courseId>/images/ holds course images.
//
// Currently both files reach the browser. A future server will send only course.json and retain
// answers.json. Return hints and solutions on request, never answers.
//
// The editor, validator and grader use full courses with each task's fields together. splitCourse
// separates public and private data. mergeCourse recombines them.
import { isGroup } from '../lib.js'
import { DEFAULT_TYPE, typeOf } from '../types/index.js'

export const FORMAT = 1

// Above this size the editor compresses the image and validation warns.
export const HEAVY_IMAGE_BYTES = 300 * 1024

export const paths = {
  site: 'site.json',
  course: (id) => `courses/${id}/course.json`,
  answers: (id) => `courses/${id}/answers.json`,
  images: (id) => `courses/${id}/images/`,
  image: (id, name) => `courses/${id}/images/${name}`,
}

// Remove empty fields and private editor fields starting with _.
const isEmpty = (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0)
function clean(obj, { keepFalse = [] } = {}) {
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue
    if (isEmpty(v) && !(v === false && keepFalse.includes(k))) continue
    out[k] = v
  }
  return out
}

// Task
function splitTask(task) {
  const type = typeOf(task)
  const { pub = {}, priv = {} } = type ? type.split(task) : {}
  return {
    pub: clean({
      id: task.id,
      type: task.type ?? DEFAULT_TYPE,
      level: task.level,
      xp: task.xp,
      title: task.title,
      text: task.text,
      ...pub,
      attach: task.attach, // Allow solution photos.
      hintCount: task.hints?.length || undefined, // Keep hint text private.
    }),
    priv: clean({ ...priv, hints: task.hints, solution: task.solution, rubric: task.rubric }),
  }
}

function mergeTask(pub, priv = {}) {
  const { hintCount, ...rest } = pub
  const type = typeOf(pub)
  return clean({
    ...rest,
    type: pub.type ?? DEFAULT_TYPE,
    ...(type ? type.merge(pub, priv) : {}),
    hints: priv.hints,
    solution: priv.solution,
    rubric: priv.rubric,
  })
}

// Split a full course into public course and private answers.
export function splitCourse(full) {
  const answers = { format: FORMAT, tasks: {}, quiz: {} }

  const task = (t) => {
    const { pub, priv } = splitTask(t)
    answers.tasks[t.id] = priv
    return pub
  }

  const lessons = (full.lessons ?? []).map((lesson) => {
    const quiz = lesson.quiz ?? []
    if (quiz.length)
      answers.quiz[lesson.id] = quiz.map((q) => clean({ correct: q.correct, explain: q.explain }, { keepFalse: [] }))
    return clean({
      ...lesson,
      quiz: quiz.map((q) => clean({ time: q.time ?? 0, question: q.question, options: q.options ?? [] })),
      tasks: (lesson.tasks ?? []).map((item) =>
        isGroup(item) ? { ...clean({ title: item.title }), tasks: item.tasks.map(task) } : task(item),
      ),
    })
  })

  return { course: { format: FORMAT, ...clean({ ...full, format: undefined, lessons: undefined }), lessons }, answers }
}

// Merge public and private data. Without private data, the course has no answers.
export function mergeCourse(course, answers) {
  const privTasks = answers?.tasks ?? {}
  const privQuiz = answers?.quiz ?? {}
  const { format, ...rest } = course

  const lessons = (course.lessons ?? []).map((lesson) => {
    const quizAnswers = privQuiz[lesson.id] ?? []
    return clean({
      ...lesson,
      quiz: (lesson.quiz ?? []).map((q, i) => ({ ...q, ...quizAnswers[i] })),
      tasks: (lesson.tasks ?? []).map((item) =>
        isGroup(item)
          ? { ...clean({ title: item.title }), tasks: item.tasks.map((t) => mergeTask(t, privTasks[t.id])) }
          : mergeTask(item, privTasks[item.id]),
      ),
    })
  })

  return { ...rest, lessons }
}

// Map full content { site, courses } to files such as { 'site.json': object,
// 'courses/…/course.json': object }.
export function contentToFiles(content) {
  const files = {}
  files[paths.site] = {
    format: FORMAT,
    ...clean({ ...content.site, format: undefined, courses: undefined }),
    courses: content.courses.map((c) => c.id),
  }
  for (const full of content.courses) {
    const { course, answers } = splitCourse(full)
    files[paths.course(full.id)] = course
    files[paths.answers(full.id)] = answers
  }
  return files
}

// Assemble full content from parsed JSON files. read(path) returns an object or undefined.
export function filesToContent(read) {
  const site = read(paths.site)
  if (!site) throw new Error(`Нет файла ${paths.site}`)
  const { format, courses: ids = [], ...rest } = site
  const courses = ids.map((id) => {
    const course = read(paths.course(id))
    if (!course) throw new Error(`Курс «${id}» указан в ${paths.site}, но файла ${paths.course(id)} нет`)
    return mergeCourse(course, read(paths.answers(id)))
  })
  return { site: rest, courses }
}

// Indent repository JSON so diffs show individual lines.
export const toJson = (value) => JSON.stringify(value, null, 2) + '\n'
