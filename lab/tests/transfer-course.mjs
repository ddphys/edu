import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { convertCourse } from '../server/import-course.mjs'

function sample() {
  const scalar = { id: 'zero', text: ' Find $x$. ', hintCount: 1 }
  const vector = { id: 'vec', type: 'number', text: 'Components', level: 5,
    parts: [{ label: ' x ' }, { label: 'y' }] }
  const one = { id: 'one', type: 'choice', text: 'Select one', options: [' A ', 'B'] }
  const many = { id: 'many', type: 'choice', title: 'Many', text: 'Select all',
    multiple: true, options: ['A', 'B', 'C'] }
  const group = { title: 'Vectors', tasks: [vector, one] }
  const lesson = { id: 'L1', title: 'Motion', tasks: [scalar, group] }
  const course = { format: 1, id: 'c', title: 'Synthetic', defaultLevel: 3, lessons: [
    lesson, { id: 'L2', title: 'Empty' }, { id: 'L3', title: 'Forces', tasks: [{ tasks: [many] }] },
  ] }
  const keys = {
    many: { correct: [2, 0], solution: 'Set' },
    one: { correct: [0], solution: 'First' },
    vec: { parts: [{ answer: -2, tolerance: 0.1 }, { answer: 0 }], solution: 'Components' },
    zero: { answer: 0, tolerance: 0, hints: [' Start '], solution: ' Origin ' },
  }
  const answers = { format: 1, tasks: keys, quiz: {} }
  return { course, answers, lesson, group, scalar, vector, one, many, keys }
}

function accept({ course, answers }) {
  const result = convertCourse(course, answers)
  assert.deepEqual(result.issues, [])
  assert.ok(result.tasks.length)
  return result.tasks
}

function reject({ course, answers }, code) {
  const result = convertCourse(course, answers)
  assert.deepEqual(result.tasks, [])
  assert.equal(result.issues.length, 1)
  const [issue] = result.issues
  assert.ok(issue.path && issue.code)
  if (code) assert.equal(issue.code, code)
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/)
}

function invalidCases(...mutations) {
  for (const change of mutations) {
    const s = sample()
    change(s)
    try { reject(s) } catch (e) { throw new Error(String(change), { cause: e }) }
  }
}

test('joins by ID in course order, preserves zeros, labels and choice sets', () => {
  const s = sample()
  const before = structuredClone(s)
  const tasks = accept(s)
  assert.deepEqual(tasks, [
    { type: 'number', title: 'zero', text: 'Find $x$.', topic: 'Motion', level: 3,
      hints: ['Start'], solution: 'Origin', answer: 0, tolerance: 0 },
    { type: 'number', title: 'vec', text: 'Components', topic: 'Vectors', level: 5,
      hints: [], solution: 'Components', parts: [
        { label: 'x', answer: -2, tolerance: 0.1 }, { label: 'y', answer: 0, tolerance: 0 }] },
    { type: 'choice', title: 'one', text: 'Select one', topic: 'Vectors', level: 3,
      hints: [], solution: 'First', options: ['A', 'B'], multiple: false, correct: [0] },
    { type: 'choice', title: 'Many', text: 'Select all', topic: 'Forces', level: 3,
      hints: [], solution: 'Set', options: ['A', 'B', 'C'], multiple: true, correct: [0, 2] },
  ])
  assert.deepEqual(accept(s), tasks)
  tasks[0].hints.pop()
  tasks[1].parts[0].answer++
  tasks[2].options.reverse()
  tasks[3].correct.pop()
  assert.deepEqual(s, before)
})

test('legacy defaults and own properties only', () => {
  const s = sample()
  delete s.course.defaultLevel
  s.scalar.id = 'constructor'
  const key = s.keys.zero
  delete s.keys.zero
  reject(s, 'missing_key')
  s.keys.constructor = { ...key, tolerance: null }
  assert.equal(accept(s)[0].level, 2)
  assert.equal(accept(s)[0].tolerance, 0)
  s.answers.tasks = JSON.parse(JSON.stringify(s.keys).replace('constructor', '__proto__'))
  reject(s, 'missing_key')
})

test('rejects malformed or mixed formats and nested groups', () => {
  invalidCases(
    s => s.course = null, s => s.answers = [], s => s.course.format = '1',
    s => delete s.answers.format, s => s.answers.format = 2,
    s => s.answers.tasks = null, s => s.course.lessons = {}, s => s.lesson.tasks = null,
    s => s.group.tasks.push({ tasks: [] }), s => s.group.tasks = 'bad',
    s => s.lesson.tasks.push(null), s => s.course.lessons = new Array(1),
    s => s.scalar.type = 'essay', s => s.scalar.type = 'constructor',
    s => s.scalar.correct = [0], s => s.one.answer = 0, s => s.vector.parts[0].answer = 0,
    s => s.keys.many.answer = 4, s => s.keys.zero.correct = [0],
    s => s.answers.PRIVATE = true, s => s.keys.one.PRIVATE = 'PRIVATE',
  )
})

test('rejects missing, duplicate and orphan IDs across lessons and groups', () => {
  invalidCases(
    s => delete s.scalar.id, s => s.one.id = 'bad id', s => s.scalar.id = 1,
    s => s.vector.id = 'zero', s => s.many.id = 'one', s => s.course.lessons[2].id = 'L1',
    s => delete s.keys.many, s => s.keys.PRIVATE = { answer: 55 },
    s => s.keys.one = null, s => s.keys.many = { solution: 'PRIVATE' },
  )
})

test('rejects extra, missing or competing part answers and label replacement', () => {
  invalidCases(
    s => s.keys.vec.parts.push({ answer: 9 }), s => s.keys.vec.parts.pop(),
    s => s.keys.vec.parts[0].label = 'PRIVATE', s => s.keys.vec.parts[0].answer = '2',
    s => s.keys.vec.answer = 1, s => s.keys.vec.tolerance = 1,
    s => s.keys.zero.parts = [], s => delete s.keys.vec.parts,
    s => s.vector.parts[0].label = ' ', s => s.vector.parts[1].label = 'x'.repeat(121),
    s => s.vector.parts = [], s => s.vector.parts = Array(7).fill({ label: 'x' }),
    s => s.keys.vec.parts[1].tolerance = -1,
  )
})

test('rejects invalid numbers, missing text, inconsistent hints and invalid levels', () => {
  invalidCases(
    s => delete s.keys.zero.answer, s => s.keys.zero.answer = '0',
    s => s.keys.zero.answer = Infinity, s => s.keys.zero.answer = -1e12 - 1,
    s => s.keys.zero.tolerance = NaN, s => s.keys.zero.tolerance = 1e12 + 1,
    s => delete s.keys.many.solution, s => s.keys.many.solution = '  ',
    s => s.keys.one.solution = 's'.repeat(4001), s => delete s.scalar.text,
    s => s.one.text = 't'.repeat(4001), s => s.scalar.title = 't'.repeat(121),
    s => s.group.title = 't'.repeat(81), s => delete s.lesson.title,
    s => s.scalar.level = 0, s => s.scalar.level = 1.1, s => s.course.defaultLevel = 6,
    s => s.scalar.hintCount = 0, s => s.keys.zero.hints = [' '],
    s => s.keys.one.hints = Array(7).fill('x'), s => s.keys.zero.hints = ['x'.repeat(501)],
  )
})

test('rejects invalid choices without guessing intent', () => {
  invalidCases(
    s => s.one.options = ['A', ' A '], s => s.one.options = ['A'],
    s => s.one.options[1] = 'x'.repeat(501), s => s.one.options = Array.from('abcdefghi'),
    s => s.one.multiple = 1, s => s.keys.one.correct = [0, 1],
    s => s.keys.many.correct = [], s => s.keys.many.correct = [1, 1],
    s => s.keys.one.correct = [2], s => s.keys.one.correct = ['0'],
    s => s.keys.one.correct = [-1], s => s.keys.one.correct = [0.1],
  )
})

test('refuses quiz keys, attachments, rubrics and embedded images anywhere in a task', () => {
  const image = '![PRIVATE](diagram.png|320)'
  invalidCases(
    s => s.lesson.quiz = [{}], s => s.answers.quiz.L1 = [{ correct: 0 }],
    s => s.one.attach = true, s => s.one.attach = 'false', s => s.one.attachments = [],
    s => s.keys.zero.rubric = ['PRIVATE'], s => s.scalar.text += image,
    s => s.keys.many.solution = image, s => s.keys.zero.hints[0] = image,
    s => s.one.options[0] = image, s => s.vector.parts[1].label = image,
  )
})

test('rejects canonical duplicates even with distinct IDs and reordered answers', () => {
  const s = sample()
  s.course.lessons[2].tasks.push({ ...s.many, id: 'other', title: ' Many ' })
  s.keys.other = { ...s.keys.many, correct: [0, 2] }
  reject(s, 'duplicate_task')
})

test('accepts inclusive teacher limits', () => {
  const s = sample()
  Object.assign(s.scalar, { title: 't'.repeat(120), text: 'x'.repeat(4000), level: 1, hintCount: 6 })
  s.lesson.title = 'l'.repeat(80)
  Object.assign(s.keys.zero, { answer: -1e12, tolerance: 1e12, solution: 's'.repeat(4000),
    hints: Array(6).fill('h'.repeat(500)) })
  s.vector.parts = Array(6).fill({ label: 'p'.repeat(120) })
  s.keys.vec.parts = Array(6).fill({ answer: 1e12 })
  s.many.options = Array.from('abcdefgh', x => x.repeat(500))
  s.keys.many.correct = [7, 0]
  assert.equal(accept(s).length, 4)
})

function batch(n, text = 'Question') {
  const tasks = Array.from({ length: n }, (_, i) => ({ id: 't' + i, text }))
  const keys = Object.fromEntries(tasks.map(({ id }) => [id, { answer: 1, solution: text }]))
  return { course: { format: 1, lessons: [{ title: 'Batch', tasks }] },
    answers: { format: 1, tasks: keys } }
}

test('preflights import count and UTF-8 bytes without partial batches', () => {
  reject(batch(0), 'no_tasks')
  assert.equal(accept(batch(1)).length, 1)
  assert.equal(accept(batch(100)).length, 100)
  reject(batch(101), 'too_many_tasks')
  reject(batch(100, '\u2206'.repeat(4000)), 'batch_too_large')
})

// The standalone review kit may omit the original course editor.
const root = [new URL('../../', import.meta.url)]
  .find(url => existsSync(new URL('lab/server/check.mjs', url)) && existsSync(new URL('src/content/format.js', url)))

test('real format-1 writer and server validator preserve the synthetic key split', { skip: !root }, async () => {
  const { splitCourse } = await import(new URL('src/content/format.js', root))
  const { cleanTask, split, full } = await import(new URL('lab/server/check.mjs', root))
  const tasks = accept(sample())
  const lessons = tasks.map(({ topic, ...task }, i) => ({
    id: 'L' + i, title: topic, tasks: [{ id: 'q' + i, ...task }],
  }))
  const pair = splitCourse({ id: 'generated', title: 'Synthetic', lessons })
  assert.deepEqual(accept(pair), tasks)
  for (const task of tasks) {
    assert.deepEqual(cleanTask(task), task)
    const [pub, priv] = split(task)
    assert.doesNotMatch(JSON.stringify(pub), /"(answer|tolerance|correct|solution|hints)":/)
    const restored = full({ public: JSON.stringify(pub), private: JSON.stringify(priv) })
    // The writer omits false. Restore only this known default before comparing all fields.
    if (task.multiple === false) assert.equal(restored.multiple ?? false, false)
    assert.deepEqual(task.multiple === false ? { multiple: false, ...restored } : restored, task)
    assert.deepEqual(cleanTask(restored), task)
  }
})
