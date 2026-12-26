import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createLocalApi } from '../src/api/local.js'
import { memoryFiles } from '../src/api/files.js'
import { memoryKv } from '../src/api/progress.js'
import { mergeCourse, splitCourse } from '../src/content/format.js'
import { validateContent } from '../src/content/validate.js'
import { courseTasks } from '../src/lib.js'
import { CONTENT_DIR } from '../scripts/content-fs.js'
import { sampleContent, sourceOf } from './helpers.js'

// Sample course with single-choice and multiple-choice problems.
function content(change = () => {}) {
  const c = sampleContent()
  c.courses[0].lessons[0].tasks.push(
    {
      id: 'c1',
      type: 'choice',
      level: 3,
      title: 'Single choice',
      text: 'By what factor?',
      options: ['By 2', 'By $4$', 'By 8', 'No change'],
      correct: [1],
      hints: ['Hint'],
      solution: 'Choice explanation',
    },
    {
      id: 'c2',
      type: 'choice',
      level: 3,
      title: 'Multiple choice',
      text: 'Select all correct options',
      options: ['First', 'Second', 'Third'],
      multiple: true,
      correct: [0, 2],
      attach: true,
      rubric: ['Includes an explanation'],
    },
  )
  change(c.courses[0].lessons[0].tasks)
  return c
}
function setup(change) {
  const clock = { now: 1000 }
  const api = createLocalApi({ source: sourceOf(content(change)), kv: memoryKv(), files: memoryFiles(), now: () => clock.now })
  return { api, clock, submit: (id, input) => api.submitAnswer('demo', id, input) }
}
const messages = (issues) => issues.map((i) => i.message).join('\n')

describe('choice format', () => {
  it('exposes options but keeps correct indices and grading criteria private', () => {
    const { course, answers } = splitCourse(content().courses[0])
    const [c1, c2] = courseTasks(course).slice(-2)
    expect(c1).toEqual({ id: 'c1', type: 'choice', level: 3, title: 'Single choice', text: 'By what factor?', options: ['By 2', 'By $4$', 'By 8', 'No change'], hintCount: 1 })
    expect(c2).toMatchObject({ multiple: true, attach: true })
    expect(JSON.stringify(course)).not.toMatch(/"correct"|"rubric"|Includes an explanation/)
    expect(answers.tasks.c1).toEqual({ correct: [1], hints: ['Hint'], solution: 'Choice explanation' })
    expect(answers.tasks.c2).toEqual({ correct: [0, 2], rubric: ['Includes an explanation'] })
  })

  it('preserves the course through splitting and merging', () => {
    const full = content().courses[0]
    const { course, answers } = splitCourse(full)
    expect(mergeCourse(course, answers)).toEqual(full)
  })
})

describe('choice validation', () => {
  const issuesAfter = (change) => validateContent(content(change))
  const c1 = (tasks) => tasks.at(-2)

  it('accepts valid problems without issues', () => {
    expect(validateContent(content())).toEqual([])
  })

  it('flags missing or out-of-range answers, too few options and blank options', () => {
    expect(messages(issuesAfter((t) => (c1(t).correct = [])))).toMatch(/Не отмечен верный вариант/)
    expect(messages(issuesAfter((t) => delete c1(t).correct))).toMatch(/Не отмечен верный вариант/)
    expect(messages(issuesAfter((t) => (c1(t).correct = [4])))).toMatch(/вне списка: вариантов всего 4/)
    expect(messages(issuesAfter((t) => (c1(t).options = ['One'])))).toMatch(/хотя бы два варианта/)
    expect(messages(issuesAfter((t) => (c1(t).options[2] = ' ')))).toMatch(/Вариант 3 пустой/)
  })

  it('rejects multiple correct options unless multiple selection is enabled', () => {
    const issues = issuesAfter((t) => (c1(t).correct = [0, 1]))
    expect(messages(issues)).toMatch(/включите «Несколько верных»/)
    expect(issues[0].path).toBe('courses/0/lessons/0/tasks/2/correct')
  })

  it('validates formulas and images in options', () => {
    expect(messages(issuesAfter((t) => (c1(t).options[0] = '![](net.png)')))).toMatch(/Картинки «net.png» нет в курсе/)
    expect(messages(issuesAfter((t) => (c1(t).options[0] = '$\\frac{1$')))).toMatch(/Вариант 1: ошибка в формуле/)
  })
})

describe('single-choice scoring', () => {
  it('awards full XP and reveals the answer and explanation on first-try success', async () => {
    const { api, submit } = setup()
    expect((await api.getRevealed('demo', ['c1'])).c1.answer).toBeNull()
    const r = await submit('c1', [1])
    expect(r.kind).toBe('correct')
    expect(r.state).toMatchObject({ status: 'correct', xp: 20, answers: [1] })
    expect(r.revealed).toMatchObject({ solution: 'Choice explanation', answer: { correct: [1] } })
  })

  it('treats an empty selection as invalid without penalty', async () => {
    const { submit } = setup()
    expect(await submit('c1', [])).toMatchObject({ kind: 'invalid', message: 'Выберите вариант ответа' })
    expect((await submit('c1', [7])).kind).toBe('invalid')
  })

  it('deducts 20% for an error and blocks rejected options', async () => {
    const { submit } = setup()
    const wrong = await submit('c1', [0])
    expect(wrong).toMatchObject({ kind: 'wrong', note: 'Неверно', xpLost: 4 })
    expect(wrong.state).toMatchObject({ errors: 1, tried: [0] })
    expect(wrong.revealed.answer).toBeNull()

    const again = await submit('c1', [0])
    expect(again.kind).toBe('invalid')
    expect(again.state.errors).toBe(1)
    expect((await submit('c1', [1])).state.xp).toBe(16)
  })

  it('starts cooldown at the third error and limits credit to remaining XP with a 25% floor', async () => {
    const { submit, clock } = setup()
    await submit('c1', [0])
    await submit('c1', [2])
    const third = await submit('c1', [3])
    expect(third.state).toMatchObject({ errors: 3, tried: [0, 2, 3], lockUntil: clock.now + 20_000 })
    expect((await submit('c1', [1])).kind).toBe('locked')
    clock.now += 21_000
    // 20 − 3·4 = 8
    expect((await submit('c1', [1])).state.xp).toBe(8)
  })

  it('handles hints and giving up as for numeric answers', async () => {
    const { api, submit } = setup()
    const hint = await api.takeHint('demo', 'c1')
    expect(hint.revealed.hints).toEqual(['Hint'])
    expect((await submit('c1', [1])).state.xp).toBe(15)

    const other = setup().api
    const skipped = await other.skipTask('demo', 'c1')
    expect(skipped.state).toMatchObject({ status: 'skipped', xp: 0, answers: [] })
    expect(skipped.revealed.answer).toEqual({ correct: [1] })
  })
})

describe('multiple selection', () => {
  it('accepts only the exact set in any order', async () => {
    const { submit } = setup()
    expect((await submit('c2', [0])).kind).toBe('wrong')
    expect((await submit('c2', [0, 1, 2])).kind).toBe('wrong')
    const ok = await submit('c2', [2, 0])
    expect(ok.state).toMatchObject({ status: 'correct', errors: 2, answers: [0, 2], xp: 20 - 8 })
  })

  it('keeps individual wrong options hidden', async () => {
    const { submit } = setup()
    const wrong = await submit('c2', [0, 1])
    expect(wrong.note).toBe('Неверно')
    expect(wrong.state.tried).toBeUndefined()
    expect(wrong.revealed.answer).toBeNull()
    // Submitting the same set again counts as another error.
    expect((await submit('c2', [0, 1])).state.errors).toBe(2)
  })

  it('rejects empty selections without penalty', async () => {
    const { submit } = setup()
    expect(await submit('c2', [])).toMatchObject({ kind: 'invalid', message: 'Отметьте хотя бы один вариант' })
  })
})

describe('solution photos', () => {
  const photo = (name = 'решение.jpg') => new Blob(['фото'], { type: 'image/jpeg' }) && Object.assign(new Blob(['фото'], { type: 'image/jpeg' }), { name })

  it('adds and removes photos without affecting XP or problem state', async () => {
    const { api } = setup()
    expect((await api.getViewer()).features.attachSolution).toBe(true)
    expect(await api.listAttachments('demo', 'c2')).toEqual([])
    const list = await api.addAttachment('demo', 'c2', photo())
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ name: 'решение.jpg', size: 8 })
    expect(await api.listAttachments('demo', 'c1')).toEqual([])
    expect((await api.getProgress()).courses).toEqual({})
    expect(await api.removeAttachment('demo', 'c2', list[0].id)).toEqual([])
  })

  it('explains why a non-image or a sixth photo is rejected', async () => {
    const { api } = setup()
    await expect(api.addAttachment('demo', 'c2', new Blob(['x'], { type: 'application/pdf' }))).rejects.toThrow(/только фотографию/)
    for (let i = 0; i < 5; i++) await api.addAttachment('demo', 'c2', photo(`${i}.jpg`))
    await expect(api.addAttachment('demo', 'c2', photo())).rejects.toThrow(/не больше 5 фото/)
  })

  it('disables attachments without file storage', async () => {
    const api = createLocalApi({ source: sourceOf(content()), kv: memoryKv() })
    expect((await api.getViewer()).features.attachSolution).toBe(false)
  })
})

// The demo course is absent from site.json and the catalog but still illustrates every problem type.
describe('demo course on disk (public/content/courses/demo)', () => {
  const read = (rel) => JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, rel), 'utf8'))
  const demo = mergeCourse(read('courses/demo/course.json'), read('courses/demo/answers.json'))
  const demoContent = { site: { title: 'Site' }, courses: [demo] }
  const api = () => createLocalApi({ source: sourceOf(demoContent), kv: memoryKv(), now: () => 0 })

  it('passes content validation without errors', () => {
    expect(validateContent(demoContent).filter((i) => i.level === 'error')).toEqual([])
  })

  it('includes both types, multiple fields, images and solution photos', () => {
    const tasks = courseTasks(demo)
    expect(new Set(tasks.map((t) => t.type))).toEqual(new Set(['number', 'choice']))
    expect(tasks.some((t) => t.parts)).toBe(true)
    expect(tasks.some((t) => t.multiple)).toBe(true)
    expect(tasks.some((t) => t.attach && t.rubric?.length)).toBe(true)
    expect(tasks.some((t) => /!\[/.test(t.text))).toBe(true)
    expect(tasks.some((t) => t.options?.some((o) => /!\[/.test(o)))).toBe(true)
  })

  it('accepts the recorded answers', async () => {
    const a = api()
    const answers = {
      'throw-time': ['2'],
      'throw-height-range': ['5', '34,6'],
      'throw-double-speed': [3],
      'throw-graph': [1],
      'throw-statements': [0, 2, 3],
      tower: ['2,3'],
      'incline-acc': ['5'],
      'incline-mass': [2],
    }
    expect(Object.keys(answers)).toEqual(courseTasks(demo).map((t) => t.id))
    for (const [id, input] of Object.entries(answers)) expect((await a.submitAnswer('demo', id, input)).kind, id).toBe('correct')
  })
})
