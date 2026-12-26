import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contentToFiles, filesToContent, mergeCourse, splitCourse, toJson } from '../src/content/format.js'
import { checkContentDir } from '../scripts/content-fs.js'
import { allTasks, courseTasks } from '../src/lib.js'
import { sampleContent, sampleCourse } from './helpers.js'

describe('public and private course data', () => {
  it('excludes answers, hints and solutions from public data', () => {
    const { course } = splitCourse(sampleCourse())
    const text = JSON.stringify(course)
    for (const secret of ['"answer"', '"tolerance"', '"hints"', '"solution"', '"correct"', '"explain"', 'Because', 'Solution', 'First hint'])
      expect(text).not.toContain(secret)
  })

  it('exposes statements, types, field labels and hint counts before submission', () => {
    const { course } = splitCourse(sampleCourse())
    const [t1, t2] = courseTasks(course)
    expect(t1).toEqual({ id: 't1', type: 'number', level: 3, title: 'One number', text: 'Find $x$', hintCount: 2 })
    expect(t2.parts).toEqual([{ label: 'Time, s' }, { label: 'Range, m' }])
    expect(course.lessons[0].quiz).toEqual([{ time: 10, question: 'Question?', options: ['A', 'B', 'C'] }])
  })

  it('indexes private problem answers by problem ID and quiz answers by lesson ID', () => {
    const { answers } = splitCourse(sampleCourse())
    expect(answers.tasks.t1).toEqual({ answer: 8, hints: ['First hint', 'Second hint'], solution: 'Solution $x = 8$' })
    expect(answers.tasks.t2).toEqual({ parts: [{ answer: 2 }, { answer: 34.6, tolerance: 0.1 }] })
    expect(answers.quiz).toEqual({ l1: [{ correct: 1, explain: 'Because B is correct' }] })
  })

  it('preserves the course through splitting and merging', () => {
    const full = sampleCourse()
    const { course, answers } = splitCourse(full)
    expect(mergeCourse(course, answers)).toEqual(full)
  })

  it('excludes editor fields prefixed with an underscore from files', () => {
    const full = sampleCourse({ _orig: 'demo' })
    full.lessons[0]._key = 'k1'
    full.lessons[0].tasks[0]._orig = 't1'
    const files = contentToFiles({ site: { title: 'Site', _x: 1 }, courses: [full] })
    expect(toJson(files)).not.toMatch(/"_\w+"/)
  })

  it('preserves all content through file conversion and import', () => {
    const content = sampleContent()
    const files = contentToFiles(content)
    expect(Object.keys(files)).toEqual(['site.json', 'courses/demo/course.json', 'courses/demo/answers.json'])
    expect(files['site.json'].courses).toEqual(['demo'])
    const back = filesToContent((path) => JSON.parse(JSON.stringify(files[path])))
    expect(back).toEqual(content)
  })

  it('assembles a course without answers from public data alone for future server use', () => {
    const { course } = splitCourse(sampleCourse())
    const merged = mergeCourse(course)
    expect(courseTasks(merged)[0].answer).toBeUndefined()
    expect(merged.lessons[0].quiz[0].correct).toBeUndefined()
  })
})

describe('published content (public/content)', () => {
  const { content, issues } = checkContentDir()

  it('passes validation without errors', () => {
    expect(issues.filter((i) => i.level === 'error')).toEqual([])
  })

  it('preserves legacy IDs and answer keys for 3 lessons and 7 problems', () => {
    const course = content.courses.find((c) => c.id === 'physics-olymp-10-11')
    expect(course.lessons.map((l) => l.id)).toEqual(['l1', 'l2', 'l3'])
    expect(courseTasks(course).map((t) => t.id)).toEqual(['l1t1', 'l1t2', 'l1t3', 'l2t1', 'l2t2', 'l3t1', 'l3t2'])
    expect(courseTasks(course).map((t) => t.answer)).toEqual([8, -6, 25, 5, 50, 9, 20])
    // l1t2 and l1t3 form a group.
    expect(course.lessons[0].tasks[1].title).toBe('Тренировочные задачи')
    expect(allTasks(course.lessons[0])).toHaveLength(3)
  })

  // A01 covered three lessons linking to an unrelated RUTUBE video and a question in the first.
  it('excludes the unrelated video, questions without videos and the fictitious teacher', () => {
    const raw = readdirSync('public/content', { recursive: true })
      .filter((f) => f.endsWith('.json'))
      .map((f) => readFileSync(join('public/content', f), 'utf8'))
      .join('\n')
    expect(raw).not.toContain('09391c5817d4189bc014b23f904e324c')
    expect(raw).not.toContain('Дипсикович')
    for (const course of content.courses)
      for (const lesson of course.lessons ?? []) {
        if (!lesson.videoUrl) expect(lesson.quiz ?? [], `${course.id}/${lesson.id}`).toEqual([])
      }
  })

  it('targets an existing course for legacy progress', () => {
    expect(content.courses.map((c) => c.id)).toContain(content.site.legacyCourse)
  })
})
