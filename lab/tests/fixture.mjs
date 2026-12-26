import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync, rmSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {pathToFileURL} from 'node:url'

const lab = resolve(process.env.DDFIZZ_LAB || join(import.meta.dirname, '..'))
const load = path => import(pathToFileURL(join(lab, path)).href)
const {openStore} = await load('server/store.mjs')
export const engine = await load('../src/api/engine.js')
export const {DEFAULT_XP_RULES: rules} = await load('../src/lib.js')
export const source = path => load('../src/' + path)

export const base = {
  title: 'Scalar', topic: 'QA', text: 'Synthetic task', level: 3,
  hints: ['private-first', 'private-second'], solution: 'private-worked-solution',
}
export const scalar = {...base, type: 'number', answer: 17}
export const parts = {...base, type: 'number', parts: [
  {label: 'A', answer: 21.3, tolerance: 0.1}, {label: 'B', answer: 37},
]}
export const choice = {...base, type: 'choice', options: ['A','B','C'], correct: [2]}
export const multiple = {...choice, multiple: true, correct: [0,2]}
export const start = 1800000000000
export const wire = value => JSON.parse(JSON.stringify(value))
export const fails = (fn, status) => assert.throws(fn, {status})

export function setup(t) {
  const dir = mkdtempSync(join(import.meta.dirname, '.qa-'))
  const path = join(dir, 'temporary.sqlite')
  let time = start, store
  const open = () => openStore(path, {now: () => time})
  t.after(() => {
    try { store?.close() } finally { rmSync(dir, {recursive: true, force: true}) }
  })
  store = open()
  function client(sid, uid) {
    return (path, body) => wire(body === undefined
      ? store.handle(sid, 'GET', path)
      : store.handle(sid, 'POST', path, {...body, _viewer: uid}))
  }
  const teacher = client(store.enter(store.start().code), 1)
  function enroll(name) {
    const {id} = teacher('/student', {name})
    const invite = teacher('/invite', {studentId: id})
    return {id, api: client(store.enter(invite.url.split('=')[1]), id)}
  }
  const {id: studentId, api: student} = enroll('QA-one')
  const assign = (taskId, version, who = studentId) =>
    teacher('/assign', {studentId: who, taskId, version}).id
  function issue(task) {
    const {id, version} = teacher('/draft', {task})
    teacher('/publish', {id, version})
    return assign(id, version)
  }
  const act = (id, kind, input, requestId = randomUUID()) =>
    student('/act', {id, kind, requestId, ...(input === undefined ? {} : {input})})
  const read = id => student('/study').assignments.find(a => a.id === id)
  const log = id => teacher('/roster').attempts.filter(a => a.assignmentId === id).reverse()
  return {
    teacher, student, studentId, enroll, assign, issue, act, read, log,
    advance(ms) { time += ms },
    reopen() { store.close(); store = undefined; store = open() },
    sql(fn) {
      const db = new DatabaseSync(path)
      try { return fn(db) } finally { db.close() }
    },
  }
}

// Compare the entire JSON assignment, including nested fields and the released hint prefix.
export function checkView(row, task, state) {
  const {title, topic, text, level, type, hints, solution} = task
  const pub = {title, topic, text, level, type, hintCount: hints.length}
  if (task.parts) pub.parts = task.parts.map(({label}) => ({label}))
  if (task.options) pub.options = task.options
  if (task.multiple) pub.multiple = true
  const {status, errors, hintsUsed, okParts, tried, xp, lockUntil} = state
  const {id, studentId, taskId, version, updatedAt} = row
  assert.deepEqual(row, wire({
    id, studentId, taskId, version, updatedAt, task: pub,
    state: {status, errors, hintsUsed, okParts, tried, xp, lockUntil},
    hints: hints.slice(0, hintsUsed), solution: status === 'correct' ? solution : null,
  }))
}
