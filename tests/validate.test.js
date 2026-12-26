import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertContentOk, checkContentDir } from '../scripts/content-fs.js'
import { contentToFiles, toJson } from '../src/content/format.js'
import { errorsOnly, validateContent, warningsOnly } from '../src/content/validate.js'
import { sampleContent } from './helpers.js'

// Modify sample content and return validation issues.
function issuesAfter(change) {
  const content = sampleContent()
  change(content.courses[0], content)
  return validateContent(content)
}
const messages = (issues) => issues.map((i) => i.message).join('\n')
const task = (course, n = 0) => (n === 0 ? course.lessons[0].tasks[0] : course.lessons[0].tasks[1].tasks[0])

describe('Content validation', () => {
  it('accepts sample content without issues', () => {
    expect(validateContent(sampleContent())).toEqual([])
  })

  it('flags duplicate problem IDs', () => {
    const issues = issuesAfter((c) => (task(c, 1).id = 't1'))
    expect(messages(errorsOnly(issues))).toMatch(/id задачи «t1» повторяется/)
    expect(errorsOnly(issues)[0].path).toBe('courses/0/lessons/0/tasks/1/tasks/0/id')
  })

  it('flags duplicate lesson and course IDs', () => {
    expect(messages(issuesAfter((c) => c.lessons.push({ id: 'l1', title: 'Another lesson' })))).toMatch(/id урока «l1» повторяется/)
    expect(messages(issuesAfter((c, content) => content.courses.push({ ...structuredClone(c) })))).toMatch(/id курса «demo» повторяется/)
  })

  it('rejects IDs with spaces or Cyrillic characters', () => {
    expect(messages(issuesAfter((c) => (task(c).id = 'задача 1')))).toMatch(/только латинские буквы/)
    expect(messages(issuesAfter((c) => (c.lessons[0].id = 'урок')))).toMatch(/id урока/)
  })

  it('flags missing answers', () => {
    const issues = issuesAfter((c) => delete task(c).answer)
    expect(messages(issues)).toMatch(/У задачи нет ответа/)
    expect(issues[0].path).toBe('courses/0/lessons/0/tasks/0/answer')
    expect(messages(issuesAfter((c) => (task(c).answer = '8')))).toMatch(/нет ответа/)
    expect(messages(issuesAfter((c) => (task(c, 1).parts[1].answer = null)))).toMatch(/У поля нет ответа/)
  })

  it('flags missing statements, negative tolerance, levels outside 1–5 and unknown types', () => {
    expect(messages(issuesAfter((c) => (task(c).text = ' ')))).toMatch(/нет условия/)
    expect(messages(issuesAfter((c) => (task(c).tolerance = -1)))).toMatch(/Допуск/)
    expect(messages(issuesAfter((c) => (task(c).level = 7)))).toMatch(/от 1 до 5/)
    expect(messages(issuesAfter((c) => (task(c).type = 'essay')))).toMatch(/Неизвестный тип задачи «essay»/)
  })

  it('detects missing images in statements, hints, solutions and video questions', () => {
    expect(messages(issuesAfter((c) => (task(c).text += '\n\n![Diagram](net.png)')))).toMatch(/Картинки «net.png» нет в курсе/)
    expect(messages(issuesAfter((c) => (task(c).hints[0] = '![](h.png)')))).toMatch(/«h.png»/)
    expect(messages(issuesAfter((c) => (task(c).solution = '![](s.png)')))).toMatch(/«s.png»/)
    expect(messages(issuesAfter((c) => (c.lessons[0].quiz[0].options[0] = '![](q.png)')))).toMatch(/«q.png»/)
    expect(messages(issuesAfter((c) => (c.cover = 'cover.png')))).toMatch(/«cover.png»/)
  })

  it('accepts listed images, rejects missing dimensions and warns about unused files', () => {
    const ok = issuesAfter((c) => {
      c.images = { 'a.png': { w: 100, h: 50 } }
      task(c).text += ' ![Diagram](a.png|200)'
    })
    expect(ok).toEqual([])
    expect(messages(issuesAfter((c) => {
      c.images = { 'a.png': {} }
      task(c).text += ' ![](a.png)'
    }))).toMatch(/не записан размер/)
    const unused = issuesAfter((c) => (c.images = { 'a.png': { w: 1, h: 1 } }))
    expect(errorsOnly(unused)).toEqual([])
    expect(messages(warningsOnly(unused))).toMatch(/нигде не используется/)
  })

  it('flags out-of-range video answers, too few choices and missing question times', () => {
    const issues = issuesAfter((c) => (c.lessons[0].quiz[0].correct = 3))
    expect(messages(issues)).toMatch(/Номер верного варианта \(4\) вне списка: вариантов всего 3/)
    expect(issues[0].path).toBe('courses/0/lessons/0/quiz/0/correct')
    expect(messages(issuesAfter((c) => delete c.lessons[0].quiz[0].correct))).toMatch(/Не отмечен верный вариант/)
    expect(messages(issuesAfter((c) => (c.lessons[0].quiz[0].options = ['One'])))).toMatch(/хотя бы два варианта/)
    expect(messages(issuesAfter((c) => (c.lessons[0].quiz[0].time = -5)))).toMatch(/Время вопроса/)
    expect(messages(issuesAfter((c) => (c.lessons[0].quiz[0].options[2] = '')))).toMatch(/Вариант 3 пустой/)
  })

  it('rejects unknown video URLs and warns about questions without video', () => {
    expect(messages(errorsOnly(issuesAfter((c) => (c.lessons[0].videoUrl = 'https://example.com/page'))))).toMatch(/не распознана/)
    const noVideo = issuesAfter((c) => (c.lessons[0].videoUrl = ''))
    expect(errorsOnly(noVideo)).toEqual([])
    expect(messages(warningsOnly(noVideo))).toMatch(/вопросы не появятся/)
  })

  it('detects malformed formulas and unmatched dollar signs', () => {
    expect(messages(errorsOnly(issuesAfter((c) => (task(c).text = 'Find $\\frac{1}{2$'))))).toMatch(/ошибка в формуле/)
    expect(messages(warningsOnly(issuesAfter((c) => (task(c).text = 'Price 5$ each'))))).toMatch(/знак \$ без пары/)
  })

  it('validates XP by level and penalty settings', () => {
    expect(messages(issuesAfter((c) => (c.levelXp[3] = 0)))).toMatch(/Цена задачи уровня 3/)
    expect(messages(issuesAfter((c) => (c.errorPenalty = 1.5)))).toMatch(/Штраф за ошибку/)
    expect(messages(issuesAfter((c) => delete c.cooldownSeconds))).toMatch(/Длина паузы/)
  })

  it('flags empty hints, empty groups and grading criteria without attachment support', () => {
    expect(messages(issuesAfter((c) => task(c).hints.push('')))).toMatch(/Подсказка 3 пустая/)
    expect(messages(warningsOnly(issuesAfter((c) => (c.lessons[0].tasks[1].tasks = []))))).toMatch(/В группе нет задач/)
    expect(messages(warningsOnly(issuesAfter((c) => (task(c).rubric = ['States Newton’s second law']))))).toMatch(/Критерии проверки/)
  })

  it('requires an existing target course for legacy progress', () => {
    expect(messages(issuesAfter((c, content) => (content.site.legacyCourse = 'net')))).toMatch(/старый прогресс/)
  })
})

describe('Build-time content directory checks', () => {
  // Reproduce the public/content layout in a temporary directory.
  function writeDir(content, patch = () => {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-content-'))
    const files = contentToFiles(content)
    patch(files)
    for (const [rel, value] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
      fs.writeFileSync(path.join(dir, rel), typeof value === 'string' ? value : toJson(value))
    }
    return dir
  }

  it('accepts valid content', () => {
    expect(() => assertContentOk(writeDir(sampleContent()), () => {})).not.toThrow()
  })

  it('stops the build with a clear error for invalid content', () => {
    const content = sampleContent()
    delete content.courses[0].lessons[0].tasks[0].answer
    expect(() => assertContentOk(writeDir(content), () => {})).toThrow(/build stopped[\s\S]*задача 1 «t1»: У задачи нет ответа/)
  })

  it('reports unreadable JSON', () => {
    const dir = writeDir(sampleContent(), (files) => (files['courses/demo/course.json'] = '{ "id": "demo", '))
    expect(() => assertContentOk(dir, () => {})).toThrow(/courses\/demo\/course.json: cannot read JSON/)
  })

  it('reports a course listed in site.json without a directory', () => {
    const dir = writeDir(sampleContent(), (files) => delete files['courses/demo/course.json'])
    expect(() => assertContentOk(dir, () => {})).toThrow(/Курс «demo» указан в site.json, но файла/)
  })

  it('reports a listed image with no file', () => {
    const content = sampleContent()
    content.courses[0].images = { 'a.png': { w: 10, h: 10 } }
    content.courses[0].lessons[0].tasks[0].text += ' ![](a.png)'
    const { issues } = checkContentDir(writeDir(content))
    expect(messages(errorsOnly(issues))).toMatch(/listed image file missing/)
  })

  it('detects inconsistent public and private hint counts', () => {
    const dir = writeDir(sampleContent(), (files) => (files['courses/demo/answers.json'].tasks.t1.hints = ['One']))
    expect(messages(errorsOnly(checkContentDir(dir).issues))).toMatch(/hint count is 2 in course.json and 1 in answers.json/)
  })
})
