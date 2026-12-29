'use strict'
// Run with "node work/qa.cjs" in modules. No packages, browser, real accounts or writes.
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')
const test = require('node:test')

const read = name => readFileSync(resolve(__dirname, name), 'utf8')
const source = read('app.js')
const app = new vm.Script(source, { filename: 'work/app.js' })
const demo = read('../../../../../../DDPHYS-Homework/docs/prototypes/homework-design/work/physics/data.js')
const course = code => vm.runInNewContext(code + '\n;({TASKS, grade, correctValues, xpFor})', {}, { timeout: 2000 })
const ref = course(demo)
const rules = JSON.parse(demo.match(/^const rules = (.+)$/m)[1])
const task = id => ref.TASKS.find(t => t.id === id)

// The module keeps the native MathML. Remove only the duplicate KaTeX layout from the reference.
function nativeMath(html) {
  let start
  while ((start = html.indexOf('<span class="katex">')) >= 0) {
    const tags = /<\/?span\b[^>]*>/g
    tags.lastIndex = start
    let depth = 0
    do {
      depth += tags.exec(html)[0].startsWith('</') ? -1 : 1
    } while (depth)
    const formula = html.slice(start, tags.lastIndex).match(/<math\b[^]*?<\/math>/)[0]
    html = html.slice(0, start) + formula + html.slice(tags.lastIndex)
  }
  return html
}

function* answers(t) {
  yield []
  if (t.type === 'choice') {
    for (let mask = 0; mask < 2 ** t.options.length; mask++) {
      const chosen = t.options.map((_, i) => i).filter(i => mask & (1 << i))
      yield chosen
      yield chosen.concat(chosen).reverse()
    }
    return
  }
  const parts = t.key.parts ?? [t.key]
  for (const [i, { answer, tolerance = 0 }] of parts.entries()) {
    for (const item of ['', ' ', '1e1', '2 м', String(answer).replace('.', ','), answer,
      answer - tolerance, answer + tolerance, answer - tolerance - 1e-6, answer + tolerance + 1e-6]) {
      const values = ref.correctValues(t)
      values[i] = item
      yield values
    }
  }
}

test('Embedded problems, keys, worked solutions, grade boundaries and XP match Homework', t => {
  // Compare extracted course data separately. All interaction tests run the original script intact.
  const local = course(source.match(/const TASKS = [^]*?return \{grade,correctValues,xpFor\}\s*\}\)\(\)/)[0])
  const expected = JSON.parse(JSON.stringify(ref.TASKS, (_, v) => typeof v === 'string' ? nativeMath(v) : v))
  assert.equal(local.TASKS.length, expected.length)
  let comparisons = 0, xp = 0
  for (const [index, a] of local.TASKS.entries()) {
    const b = ref.TASKS[index]
    assert.deepEqual(structuredClone(a), expected[index], b.id + ' content')
    for (const values of answers(b)) {
      assert.deepEqual(structuredClone(local.grade(a, values)), structuredClone(ref.grade(b, values)), b.id)
      comparisons++
    }
    for (let h = 0; h <= b.hints.length; h++) {
      for (let errors = 0; errors <= 10; errors++) {
        assert.equal(local.xpFor(a, h, errors), ref.xpFor(b, h, errors), b.id)
        xp++
      }
    }
  }
  t.diagnostic(expected.length + ' tasks, ' + comparisons + ' grade comparisons, ' + xp + ' XP comparisons')
})

const escape = value => String(value ?? '').replace(/[&<>"']/g, x =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x])
const clone = structuredClone
const future = '2030-02-02T18:00'
const photo = 'data:image/jpeg;base64,/9j/AA=='

// Only the fields and events used by Work. Rebuild controls on each render so stale values
// cannot survive by accident. No layout engine, image decoder or IndexedDB is involved.
function surface() {
  const handlers = new Map()
  let controls = []
  const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)]
    .map(([, name, value]) => [name, value ?? true]))
  const decode = s => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'").replaceAll('&amp;', '&')
  const body = {
    set innerHTML(html) {
      this.html = html
      nodes.preview.innerHTML = html.match(/<div data-preview[^>]*>([^]*?)<\/div>/)?.[1] ?? ''
      controls = []
      for (const m of html.matchAll(/<(input|button|select|textarea)\b([^>]*)>/g)) {
        const [whole, tag, raw] = m
        const content = tag === 'input' ? '' : html.slice(m.index + whole.length, html.indexOf('</' + tag + '>', m.index))
        const a = attrs(raw)
        let value = a.value ?? ''
        if (tag === 'textarea') value = content
        if (tag === 'select') {
          const options = [...content.matchAll(/<option\b([^>]*)>/g)].map(m => attrs(m[1]))
          value = (options.find(o => o.selected) || options[0])?.value ?? ''
        }
        const dataset = Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-'))
          .map(([key, v]) => [key.slice(5), v]))
        controls.push({ ...a, dataset, value: decode(value), textContent: content, focus() {}, select() {},
          closest() { return this }, setAttribute(k, v) { this[k] = v } })
      }
    }
  }
  const draw = {
    matches: q => q === '[data-draw]', closest() { return this }, setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 500, height: 250 })
  }
  const nodes = { body, draw, live: {}, notice: {}, save: {}, preview: {}, label: {}, marks: {}, texts: {} }
  const named = name => controls.filter(c => c.name === name)
  const buttons = action => {
    const found = controls.filter(c => c.dataset.do === action)
    for (const box of [nodes.save, nodes.notice]) {
      if (box.innerHTML?.includes('data-do="' + action + '"')) {
        found.push({ dataset: { do: action }, closest() { return this } })
      }
    }
    return found
  }
  function all(q) {
    if (q === '[data-do]') return controls.filter(c => c.dataset.do)
    if (q === '[data-tool]') return buttons('tool')
    const name = q.match(/^\[name="(\w+)"\](:checked)?$/)
    if (name) return named(name[1]).filter(c => !name[2] || c.checked)
    const action = q.match(/^\[data-do="(\w+)"\]$/)
    if (action) return buttons(action[1])
    const data = q.match(/^\[data-(\w+)\]$/)
    if (data && nodes[data[1]]) return [nodes[data[1]]]
    return [] // Optional focus and scroll targets.
  }
  const root = {
    querySelectorAll: all, querySelector: q => all(q)[0], setAttribute() {}, removeAttribute() {},
    addEventListener: (type, fn) => handlers.set(type, fn),
    removeEventListener(type, fn) { assert.equal(handlers.get(type), fn); handlers.delete(type) }
  }
  const fire = (type, target, extra) => handlers.get(type)({ type, target, preventDefault() {}, ...extra })
  return {
    root, handlers, nodes, named, buttons, html: () => body.html, message: () => nodes.live.textContent,
    fill(name, value) {
      const fields = named(name)
      assert.ok(fields.length, 'missing field ' + name)
      for (const [i, el] of fields.entries()) {
        if (['radio', 'checkbox'].includes(el.type)) el.checked = [value].flat().includes(+el.value)
        else el.value = String(Array.isArray(value) ? value[i] : value)
      }
    },
    click(action, index = 0) {
      const button = buttons(action)[index]
      assert.ok(button, 'missing button ' + action)
      if (!button.disabled) return fire('click', button)
    },
    input(name, value) { this.fill(name, value); return fire('input', named(name)[0]) },
    change: (name, value) => fire('change', { name, value }),
    upload: file => fire('change', { name: 'photo', files: [file] }),
    key: key => fire('keydown', draw, { key }),
    point: (type, x, y) => fire(type, draw, { button: 0, pointerId: 1, clientX: x, clientY: y })
  }
}

function classroom(t, ...problems) {
  const tasks = problems.map((problemId, i) => ({
    id: 'a' + i, problemId, title: task(problemId).title, group: 'g1', due: future
  }))
  const db = { public: { tasks } }, events = [], routes = [], urls = new Set()
  const clock = { now: Date.parse('2030-02-01T12:00') }
  class LocalDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.now])) }
    static now() { return clock.now }
  }
  let seq = 0
  function open(id = 's1', params = {}) {
    const role = ({ t1: 'teacher', a1: 'assistant' })[id] ?? 'student'
    const pupils = ['s1', 's2', 's3', 's4'].map(id => ({ id, name: id, group: id === 's4' ? 'g2' : 'g1' }))
    const students = pupils.filter(p => role === 'teacher' || (role === 'assistant' ? p.group === 'g1' : p.id === id))
    const groups = [...new Set(students.map(p => p.group))].map(id => ({ id, name: id }))
    const allowed = new Set(students.map(p => p.id))
    const storageKey = key => key === 'self' ? 'self:' + id : key
    if (role === 'student') allowed.add('self')
    if (role !== 'student') allowed.add('team')
    if (role === 'teacher') {
      allowed.add('public')
      students.forEach(p => allowed.add('home:' + p.id))
    }
    const ui = surface(), timers = new Set(), socket = {}
    const api = {
      user: { id, role, group: role === 'teacher' ? null : groups[0].id }, studentId: students[0].id,
      params, students, groups, esc: escape, today: () => '2030-02-01', uid: () => 'qa-' + (++seq),
      watch(fn) { socket.notify = fn; return () => { delete socket.notify } },
      beforeLeave(fn) { socket.leave = fn; return () => { delete socket.leave } },
      toast(text) { ui.toast = text },
      go(module, params) { routes.push([module, clone(params)]) },
      get(key, fallback) {
        assert.ok(key === 'public' || allowed.has(key), 'read outside visible data: ' + key)
        return clone(db[storageKey(key)] ?? fallback)
      },
      async batch(pairs) {
        const pending = {}
        for (const [key, reducer] of pairs) {
          assert.ok(allowed.has(key), 'write outside role: ' + key)
          const value = reducer(clone(db[storageKey(key)]))
          assert.ok(value && typeof value === 'object' && !value.then)
          pending[storageKey(key)] = JSON.parse(JSON.stringify(value))
        }
        Object.assign(db, pending)
        return clone(Object.values(pending))
      },
      async update(key, reducer) { return (await api.batch([[key, reducer]]))[0] },
      results: () => clone(events.filter(e => students.some(p => p.id === e.studentId))),
      async result(e) {
        assert.equal(e.studentId, id)
        assert.ok(e.id && Number.isInteger(e.skill) && e.skill >= 1 && e.skill <= 25)
        const existing = events.find(v => v.studentId === id && v.id === e.id)
        if (existing) return clone(existing)
        const saved = { ...clone(e), at: clock.now, module: 'work' }
        events.push(saved)
        return clone(saved)
      }
    }
    let mount
    app.runInNewContext({
      structuredClone,
      DD: { register(name, module) { assert.equal(name, 'work'); mount = module.mount } },
      Date: LocalDate,
      setInterval(fn) { timers.add(fn); return fn }, clearInterval(fn) { timers.delete(fn) },
      Image: class { naturalWidth = 1000; naturalHeight = 500; async decode() {} },
      URL: { createObjectURL(f) { urls.add(f); return f }, revokeObjectURL(f) { urls.delete(f) } },
      document: { createElement(tag) {
        assert.equal(tag, 'canvas')
        return { getContext: () => ({ drawImage() {}, fillRect() {} }), toDataURL: () => photo }
      } }
    })
    const dispose = mount(ui.root, api)
    assert.equal(typeof dispose, 'function')
    let closed = false
    function close() {
      if (closed) return
      closed = true
      dispose()
      assert.equal(ui.handlers.size + timers.size + urls.size, 0, 'leaked handlers, timers or URLs')
      assert.equal(socket.notify, undefined)
      assert.equal(socket.leave, undefined)
    }
    t.after(close)
    return Object.assign(ui, { api, close, leave: socket.leave, remote: socket.notify, tick: () => timers.forEach(fn => fn()) })
  }
  // Read-only integration with the real destination scripts, using the same visible Work records.
  function peer(user, [module, params], fixture = {}) {
    assert.ok(['inbox', 'study'].includes(module))
    const ui = surface()
    let mount
    vm.runInNewContext(read('../' + module + '/app.js'), {
      DD: { register(name, handler) { assert.equal(name, module); mount = handler.mount } },
      Date: LocalDate, structuredClone
    }, { filename: module + '/app.js' })
    Object.defineProperty(ui.root, 'innerHTML', { set(html) { ui.nodes.body.innerHTML = html } })
    const api = {
      ...user.api, params, watch: () => () => {},
      get: (key, fallback) => clone(fixture[key] ?? fallback),
      read: (name, key, fallback) => name === 'work' ? user.api.get(key, fallback) : clone(fallback),
      update: undefined, batch: undefined, result: undefined
    }
    t.after(mount(ui.root, api))
    return ui
  }
  return { db, events, routes, clock, open, peer }
}

test('Reload restores the latest private paper, with independent drafts for a repeated problem', async t => {
  const { open, db, clock, events } = classroom(t, 'tower', 'tower')
  const writer = open()
  await writer.input('written', 'Первое назначение')
  const first = clone(db['self:s1'].drafts.a0)
  await writer.change('task', 'a1')
  clock.now += 1000
  const text = 'Схема <оси>\nВторое назначение'
  await writer.input('written', text)
  await writer.input('value', '2,')
  await writer.click('sample')
  assert.match(writer.html(), /\bdata-save\b/)
  assert.match(writer.nodes.save.innerHTML, /Черновик сохранён/)
  assert.equal(writer.leave(), '')
  writer.close()
  const other = open('s2', { taskId: 'a1' })
  assert.equal(other.named('written')[0].value, '')
  await other.input('written', 'Другой ученик')
  const independent = clone(db['self:s2'])
  const restored = open()
  assert.equal(restored.named('task')[0].value, 'a1')
  assert.match(restored.nodes.save.innerHTML, /Черновик восстановлен/)
  assert.equal(restored.named('value')[0].value, '2,')
  assert.equal(restored.named('written')[0].value, text)
  assert.ok(restored.nodes.preview.innerHTML.includes(photo))
  assert.equal(db.s1, undefined)
  assert.equal(events.length, 0)
  const version = db['self:s1'].draftVersions.a1
  await restored.click('send')
  const [paper] = db.s1.papers.a1
  assert.equal(paper.written, text)
  assert.equal(paper.photo, photo)
  assert.deepEqual(paper.answer, [])
  assert.deepEqual(db['self:s1'].drafts, { a0: first })
  assert.ok(db['self:s1'].draftVersions.a1 > version)
  assert.deepEqual(db['self:s2'], independent)
  restored.close()
  const after = open('s1', { taskId: 'a1' })
  assert.match(after.html(), /Работа на проверке/)
  assert.equal(after.nodes.save.innerHTML, '')
  assert.equal(after.named('value')[0].value, '')
  assert.equal(after.buttons('send').length, 0)
  assert.equal(open().named('written')[0].value, first.written)
})

test('A stale Send rolls back the paper, waits for the new version and cannot revive it after submission', async t => {
  const { open, db } = classroom(t, 'throw-time')
  const first = open()
  await first.input('written', 'Предыдущий вариант')
  const second = open()
  // Readers can retain an old cache until the remote commit notification arrives.
  const cached = clone(db['self:s1']), get = second.api.get
  second.api.get = (key, fallback) => key === 'self' ? clone(cached) : get(key, fallback)
  await first.input('written', 'Новый вариант')
  const before = clone(db)
  await second.click('send')
  assert.deepEqual(db, before)
  assert.match(second.leave(), /конфликт/)
  assert.equal(second.named('written')[0].value, 'Предыдущий вариант')
  await second.click('loadSaved')
  assert.match(second.message(), /Дождитесь обновления/)
  second.api.get = get
  second.remote()
  await second.click('loadSaved')
  assert.equal(second.named('written')[0].value, 'Новый вариант')
  assert.equal(second.leave(), '')
  await second.click('send')
  assert.equal(db.s1.papers.a0.length, 1)
  assert.equal(db.s1.papers.a0[0].written, 'Новый вариант')
  assert.ok(!Object.hasOwn(db['self:s1'].drafts, 'a0'))
  const committed = clone(db)
  await first.input('written', 'Запоздалая правка')
  assert.match(first.leave(), /конфликт/)
  assert.equal(first.named('written')[0].value, 'Запоздалая правка')
  await first.click('send')
  assert.deepEqual(db, committed)
  await first.click('loadSaved')
  assert.equal(first.buttons('send').length, 0)
  assert.equal(first.leave(), '')
})

test('Send waits for the last keystroke and a failed cleanup leaves a reloadable draft', async t => {
  const { open, db, events } = classroom(t, 'throw-time')
  const user = open()
  const batch = user.api.batch
  let unblock, writes = 0
  const gate = new Promise(resolve => { unblock = resolve })
  user.api.batch = async pairs => {
    if (++writes === 1) await gate
    if (pairs.length === 2) {
      // Abort after both reducers ran, before the staged mutations reach the shared store.
      const [paper, [key, clear]] = pairs
      return batch([paper, [key, old => {
        const next = clear(old)
        if (key === 'self' && !Object.hasOwn(next.drafts, 'a0')) throw Error('Запись прервана')
        return next
      }]])
    }
    return batch(pairs)
  }
  const first = user.input('written', 'Начало')
  const last = user.input('written', 'Последняя правка')
  const sending = user.click('send')
  assert.match(user.leave(), /сохраняется/)
  assert.equal(writes, 1)
  assert.equal(db.s1, undefined)
  unblock()
  await Promise.all([first, last, sending])
  assert.equal(user.message(), 'Запись прервана')
  assert.equal(db.s1, undefined)
  assert.equal(db['self:s1'].drafts.a0.written, 'Последняя правка')
  user.close()
  const retry = open()
  assert.equal(retry.named('written')[0].value, 'Последняя правка')
  await Promise.all([retry.click('send'), retry.click('send')])
  assert.deepEqual(db.s1.papers.a0.map(p => p.written), ['Последняя правка'])
  assert.deepEqual(db['self:s1'].drafts, {})
  assert.equal(retry.leave(), '')
  assert.equal(events.length, 0)
})

test('Assignment rejects bad local times, survives reload and stays in the chosen group', async t => {
  const { db, open } = classroom(t)
  const teacher = open('t1')
  teacher.fill('group', 'g2')
  teacher.fill('problem', 'incline-acc')
  for (const due of ['', '2030-02-01T12:00', '2030-02-31T12:00', future + 'Z']) {
    teacher.fill('due', due)
    await teacher.click('assign')
    assert.match(teacher.message(), /срок/)
    assert.equal(db.public.tasks.length, 0)
  }
  teacher.fill('due', future)
  await teacher.click('assign')
  assert.equal(db.public.tasks.length, 1)
  const [a] = db.public.tasks
  assert.ok(a.id)
  assert.equal(a.title, task('incline-acc').title)
  assert.equal(a.due, future)
  assert.equal(a.group, 'g2')
  assert.equal(a.problemId, 'incline-acc')
  const link = { taskId: a.id, studentId: 's4' }
  assert.ok(open('s4', link).html().includes(a.title))
  for (const id of ['s1', 'a1']) {
    const view = open(id, link)
    assert.ok(!view.html().includes(a.title))
    assert.equal(view.buttons('assign').length, 0)
  }
})

test('Invalid input is free, hints preserve it, cooldown starts at the course threshold', async t => {
  const { open, clock, db, events, routes } = classroom(t, 'tower', 'tower')
  const user = open(), tower = task('tower')
  user.fill('value', '1е3')
  await user.click('check')
  assert.match(user.message(), /Введите число/)
  assert.equal(db.s1, undefined)
  user.fill('value', '99')
  await user.click('hint')
  assert.ok(user.html().includes('Подсказка 1'))
  assert.equal(user.named('value')[0].value, '99')
  assert.equal(events.length, 0)
  for (let n = 1; n <= rules.cooldownFromError; n++) {
    await user.click('check')
    assert.equal(db.s1.progress.tower.errors, n)
  }
  clock.now += rules.cooldownSeconds * 1000 - 1
  user.tick()
  assert.equal(user.buttons('check')[0].disabled, true)
  await user.click('check')
  assert.equal(events.length, rules.cooldownFromError)
  clock.now++
  user.tick()
  user.fill('value', ref.correctValues(tower))
  await user.click('check')
  const xp = ref.xpFor(tower, 1, rules.cooldownFromError)
  assert.equal(db.s1.progress.tower.xp, xp)
  assert.equal(events.at(-1).correct, true)
  assert.ok(events.every(e => e.skill === 2 && e.points === +e.correct && !('xp' in e)))
  assert.match(user.html(), /Разбор решения/)
  user.change('task', 'a1')
  assert.equal(user.buttons('check').length, 0)
  await user.click('practice')
  user.fill('value', ref.correctValues(tower))
  await user.click('check')
  assert.equal(db.s1.progress.tower.xp, xp)
  assert.equal(db.s1.progress.tower.practiced, true)
  await user.click('study')
  assert.deepEqual(routes.at(-1), ['study', { skill: 2, view: 'errors' }])
})

test('Partial answers lock only the correct part. Stale attempts cannot modify the score', async t => {
  const key = 'throw-height-range'
  const { open, db, events } = classroom(t, key)
  const first = open(), stale = open()
  const correct = ref.correctValues(task(key))
  first.fill('value', [correct[0], '999'])
  await first.click('check')
  assert.deepEqual(first.named('value').map(i => !!i.readonly), [true, false])
  stale.fill('value', correct)
  await stale.click('check')
  assert.match(stale.message(), /Обновите данные/)
  assert.equal(events.length, 1)
  first.fill('value', correct)
  await first.click('check')
  assert.equal(db.s1.progress[key].xp, ref.xpFor(task(key), 0, 1))
  assert.deepEqual(events.map(e => e.correct), [false, true])
})

test('Single and multiple choice, reveal and zero-XP practice use the course answer keys', async t => {
  const { open, db, events } = classroom(t, 'throw-graph', 'throw-statements', 'incline-mass')
  const user = open()
  const index = task('throw-graph').options.findIndex((_, i) => !task('throw-graph').key.correct.includes(i))
  user.fill('pick', index)
  await user.click('check')
  assert.ok(user.named('pick')[index].disabled)
  user.fill('pick', task('throw-graph').key.correct)
  await user.click('check')
  user.change('task', 'a1')
  const choices = task('throw-statements').key.correct
  user.fill('pick', choices.slice(1))
  await user.click('check')
  user.fill('pick', choices)
  await user.click('check')
  user.change('task', 'a2')
  assert.equal(user.buttons('hint').length, 0)
  assert.doesNotMatch(user.html(), /class="wk-solution"/)
  await user.click('show')
  assert.match(user.html(), /0 XP · Разбор решения/)
  await user.click('practice')
  user.fill('pick', task('incline-mass').key.correct)
  await user.click('check')
  assert.equal(db.s1.progress['incline-mass'].xp, 0)
  assert.deepEqual(events.map(e => [e.correct, e.skill]), [[false, 1], [true, 1], [false, 2], [true, 2], [true, 3]])
})

test('A failed result write can be retried after remount with the same ID and XP', async t => {
  const { open, db, events } = classroom(t, 'throw-time')
  const user = open()
  let failed
  user.api.result = async e => { failed = e.id; throw Error('Сбой записи') }
  user.fill('value', ref.correctValues(task('throw-time')))
  await user.click('check')
  assert.match(user.message(), /журнал попыток/)
  assert.ok(failed)
  const before = clone(db.s1)
  const retry = open(), other = open()
  await retry.click('sync')
  await other.click('sync')
  assert.deepEqual(events.map(e => e.id), [failed])
  assert.deepEqual(db.s1, before)
  assert.equal(open().buttons('sync').length, 0)
})

test('Photo replacement clears stale data, rejects invalid files and retains the draft across hints', async t => {
  const { db, open } = classroom(t, 'tower')
  const user = open()
  const jpeg = new Blob([Uint8Array.of(255, 216, 255, 0)], { type: 'image/jpeg' })
  for (const file of [new Blob(['bad']), new Blob([jpeg], { type: 'image/png' }), { size: 12000001 }]) {
    await user.click('sample')
    assert.ok(user.nodes.preview.innerHTML.includes(photo))
    await user.upload(file)
    assert.equal(user.nodes.preview.innerHTML, '')
    await user.click('send')
    assert.match(user.message(), /нужно фото/)
    assert.equal(db.s1, undefined)
  }
  let release
  const slow = user.upload({ size: 4, slice: () => ({ arrayBuffer: () => new Promise(ok => { release = ok }) }) })
  assert.equal(user.buttons('send')[0].disabled, true)
  await user.click('remove')
  release(await jpeg.arrayBuffer())
  await slow
  assert.equal(user.nodes.preview.innerHTML, '')
  user.fill('written', 'Выбрана ось.')
  await user.upload(jpeg)
  await user.click('hint')
  assert.ok(user.html().includes(photo))
  await user.click('send')
  const [paper] = db.s1.papers.a0
  assert.equal(paper.photo, photo)
  assert.equal(paper.written, 'Выбрана ось.')
  assert.equal(paper.late, false)
})

test('Late photo → helper draft → teacher return → revised paper → grade history and appeal', async t => {
  const { db, open, routes, peer } = classroom(t, 'tower')
  db.public.tasks[0].due = '2030-01-31T17:00'
  let user = open()
  await user.click('ask')
  assert.deepEqual(routes.at(-1), ['inbox', { taskId: 'a0', studentId: 's1', topic: 'question' }])
  user.fill('value', ref.correctValues(task('tower')))
  await user.click('check')
  const xp = db.s1.progress.tower.xp
  const old = open()
  await old.click('sample')
  // The sample is now autosaved. Submit from a fresh tab at that exact draft version.
  user.close()
  user = open()
  const written = '<b>Ход решения</b>'
  user.fill('written', written)
  await user.click('sample')
  await user.click('send')
  const papers = () => db.s1.papers.a0
  assert.equal(papers()[0].late, true)
  await old.click('send')
  assert.match(old.message(), /Обновите данные/)
  assert.equal(papers().length, 1)

  const helper = open('a1')
  assert.equal(helper.buttons('grade').length + helper.buttons('return').length, 0)
  assert.ok(helper.html().includes(escape(written)))
  const tool = kind => helper.click('tool', helper.buttons('tool').findIndex(b => b.dataset.tool === kind))
  await tool('pen')
  helper.point('pointerdown', 30, 40)
  helper.point('pointermove', 40, 60)
  helper.point('pointerup', 60, 70)
  for (const kind of ['arrow', 'frame']) {
    await tool(kind)
    for (const key of ['Enter', 'ArrowRight', 'ArrowDown', 'Enter']) helper.key(key)
  }
  await helper.click('undo')
  await tool('text')
  helper.fill('label', '<ось>')
  helper.key('Enter')
  assert.ok(helper.nodes.draw.innerHTML.includes('&lt;ось&gt;'))
  helper.fill('comment', 'Проверь <знак>.')
  const phrase = helper.buttons('phrase')[0].textContent
  await helper.click('phrase')
  await helper.click('draft')
  const draft = db.team.drafts[papers()[0].id]
  assert.deepEqual(draft.marks.map(m => m.kind), ['pen', 'arrow', 'text'])
  assert.deepEqual(draft.marks[0].points, [[40, 40], [60, 80], [100, 100]])
  assert.deepEqual(draft.marks[1].points, [[500, 250], [510, 260]])
  assert.equal(draft.comment, 'Проверь <знак>. ' + phrase)
  assert.ok(!open().html().includes(escape(draft.comment)))
  assert.equal(db['home:s1'], undefined)

  const teacher = open('t1'), stale = open('t1')
  assert.equal(teacher.named('comment')[0].value, draft.comment)
  await teacher.click('return')
  assert.match(teacher.message(), /балл/)
  teacher.fill('score', 1)
  await teacher.click('return')
  assert.deepEqual(papers()[0].review.marks, draft.marks)
  const first = clone(papers()[0])
  stale.fill('score', 0)
  await stale.click('grade')
  assert.match(stale.message(), /Обновите данные/)
  assert.equal(db['home:s1'].grades.length, 1)

  const revision = open()
  assert.ok(revision.html().includes(escape(draft.comment)))
  assert.ok(!revision.html().includes('<ось>'))
  revision.fill('written', written)
  await revision.click('sample')
  await revision.click('send')
  assert.match(revision.message(), /исправления/)
  revision.fill('written', 'Исправлено направление оси.')
  await revision.click('send')
  assert.equal(papers().length, 2)
  const final = open('t1')
  final.fill('score', 3)
  await final.click('grade')
  const grades = db['home:s1'].grades
  assert.deepEqual(grades.map(g => [g.taskId, g.score, g.max, g.redo]), [['a0', 1, 3, true], ['a0', 3, 3, false]])
  assert.deepEqual(grades.map(g => g.paperId), papers().map(p => p.id))
  assert.ok(grades.every(g => Number.isFinite(g.at) && !('photo' in g) && !('marks' in g)))
  assert.deepEqual(papers()[0], first)
  assert.equal(db.s1.progress.tower.xp, xp)
  const done = open()
  assert.equal(done.buttons('send').length, 0)
  assert.match(done.html(), /История проверок/)
  for (const i of [1, 0]) {
    await done.click('appeal', 1 - i)
    const link = routes.at(-1)
    assert.deepEqual(link, ['inbox', { taskId: 'a0', studentId: 's1', topic: 'appeal', paperId: papers()[i].id }])
    const inbox = peer(done, link)
    assert.equal(inbox.named('paperId')[0].value, papers()[i].id)
    assert.ok(inbox.html().includes(grades[i].score + ' из 3'))
  }
  const [, params] = routes.at(-1)
  const thread = { ...params, id: 'thread', code: 'appeal', status: 'open', messages: [], updatedAt: first.at }
  const conversation = peer(done, routes.at(-1), { s1: { threads: [thread] } })
  await conversation.click('task')
  assert.deepEqual(routes.at(-1), ['work', { studentId: 's1', taskId: 'a0', paperId: first.id }])
  assert.ok(open('s1', routes.at(-1)[1]).html().includes('data-submission="' + first.id + '" data-focused open'))
  assert.match(open('s1', { ...params, paperId: 'missing' }).html(), /попытка недоступна/i)
})

test('Inbox reminders follow auto completion, photo requirements and the latest return', async t => {
  const { open, peer, db, events } = classroom(t)
  const teacher = open('t1')
  for (const problem of ref.TASKS) {
    teacher.fill('due', '2030-02-01T17:00')
    teacher.fill('problem', problem.id)
    await teacher.click('assign')
    assert.equal(db.public.tasks[0].problemId, problem.id)
    assert.equal(db.public.tasks[0].attach, problem.attach)
  }
  const user = open()
  const reminders = async () => {
    const inbox = peer(user, ['inbox', {}])
    await inbox.click('alerts')
    return inbox.buttons('task').map(b => b.dataset.value).sort()
  }
  const assigned = db.public.tasks
  const tower = assigned.find(a => a.problemId === 'tower')
  const automatic = assigned.find(a => a.problemId === 'throw-time')
  assert.deepEqual(await reminders(), assigned.map(a => a.id).sort())
  for (const a of assigned) {
    user.change('task', a.id)
    const problem = task(a.problemId)
    user.fill(problem.type === 'choice' ? 'pick' : 'value', ref.correctValues(problem))
    await user.click('check')
    assert.equal(db.s1.progress[a.problemId].xp, problem.max)
    assert.match(user.html(), problem.attach ? /Нужно фото/ : /Ответ принят/)
  }
  assert.equal(events.length, assigned.length)
  assert.equal(db.s1.papers, undefined)
  assert.equal(db['home:s1'], undefined)
  assert.deepEqual(await reminders(), [tower.id])
  user.change('task', automatic.id)
  user.fill('written', 'Первый вариант.')
  await user.click('send')
  assert.deepEqual(await reminders(), [tower.id])
  const reviewer = open('t1', { taskId: automatic.id, studentId: 's1' })
  reviewer.fill('score', 0)
  reviewer.fill('comment', 'Поясни ход решения.')
  await reviewer.click('return')
  assert.deepEqual(await reminders(), [tower.id, automatic.id].sort())
  const revision = open('s1', { taskId: automatic.id })
  revision.fill('written', 'Добавлены пояснения.')
  await revision.click('send')
  assert.deepEqual(await reminders(), [tower.id])
})
