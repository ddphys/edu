'use strict'

// Run with node family/qa.cjs from modules. Exercise the registered module only.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { Script } = require('node:vm')
const { setImmediate: tick } = require('node:timers/promises')

const script = new Script(readFileSync(join(__dirname, 'app.js'), 'utf8'), { filename: 'family/app.js' })
const parent = { role: 'parent', id: 'p1', child: 's1' }
const teacher = { role: 'teacher', id: 't1' }
const students = [
  { id: 's1', name: 'Аня <А>', group: 'g1' },
  { id: 's2', name: 'Борис', group: 'g1' },
  { id: 's4', name: 'Виктор', group: 'g2' }
]
const key = 'family:s1'
const grant = { granted: true, id: 'first', at: 1, by: 'p1' }
const approved = () => ({ [key]: { consent: grant, history: [grant] } })
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c])
const closed = /fm-sheet|fm-payment|<form|data-family="(?:ledger|download|print)"/
let serial = 0

// Each mount caches its own reads. An update sees the latest committed record
// even when the other tab has not yet received a notification.
function open(t, { db = approved(), user = parent, studentId = 's2', period = 'week', events = [] } = {}) {
  let view = structuredClone(db), mount, sequence = 0
  const listeners = new Map(), watches = new Set(), classes = new Set()
  const x = {
    db, day: '2024-03-01', reads: [], writes: [], routes: [], notices: [],
    downloads: [], prints: [], revoked: [], alert: {}, classes, patches: [],
    notify() {
      view = structuredClone(db)
      for (const fn of watches) fn()
    }
  }
  const root = {
    innerHTML: '',
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener(type, fn) {
      assert.equal(listeners.get(type), fn)
      listeners.delete(type)
    },
    querySelector(selector) {
      if (selector === '[role="alert"]') return x.alert
      if (selector === '.fm-wrap') return { classList: {
        add: c => classes.add(c), remove: c => classes.delete(c)
      } }
      const block = selector === '.fm-sheet' ? /<article class="fm-sheet">.*?<\/article>/s
        : selector === '.fm-payment' ? /<section class="fm-payment">.*?<\/section>/s : null
      if (block?.test(root.innerHTML)) return {
        set outerHTML(html) {
          x.patches.push(selector)
          root.innerHTML = root.innerHTML.replace(block, () => html)
        }
      }
      return null
    }
  }
  const blobs = new Map()
  script.runInNewContext({
    DD: { register(id, m) { assert.equal(id, 'family'); mount = m.mount } },
    Blob,
    URL: {
      createObjectURL(blob) {
        const url = 'blob:qa-' + (++sequence)
        blobs.set(url, blob)
        return url
      },
      revokeObjectURL(url) { x.revoked.push(url); blobs.delete(url) }
    },
    document: { createElement(tag) {
      assert.equal(tag, 'a')
      return { click() { x.downloads.push({ name: this.download, file: blobs.get(this.href) }) } }
    } },
    window: { print() { x.prints.push(classes.has('fm-printing')) } },
    setTimeout(fn) { fn() }
  })
  function read(k, fallback) {
    x.reads.push(k)
    return structuredClone(view[k] ?? fallback)
  }
  const api = {
    user, students, studentId, params: { studentId, period }, esc,
    today: () => x.day, uid: () => 'qa-' + (++serial),
    get: read, read: (mod, k, fallback) => read(mod + '/' + k, fallback),
    results() { x.reads.push('results'); return structuredClone(events) },
    watch(fn) { watches.add(fn); return () => watches.delete(fn) },
    toast: message => x.notices.push(message),
    go: (mod, params) => x.routes.push([mod, params.studentId]),
    async update(k, reducer) {
      x.writes.push(k)
      if (x.pending) await x.pending
      if (x.fail) throw Error('Storage unavailable')
      const next = reducer(structuredClone(db[k]))
      db[k] = JSON.parse(JSON.stringify(next))
      view[k] = structuredClone(db[k])
      return structuredClone(db[k])
    }
  }
  const dispose = mount(root, api)
  assert.equal(typeof dispose, 'function')
  let done = false
  x.dispose = () => {
    if (!done) dispose()
    done = true
    assert.equal(listeners.size + watches.size, 0)
  }
  t.after(x.dispose)
  x.html = () => root.innerHTML
  x.click = async family => {
    assert.ok(x.html().includes('data-family="' + family + '"'), 'Missing control ' + family)
    await listeners.get('click')({ target: { closest: () => ({ dataset: { family } }) } })
    await tick()
  }
  x.select = value => listeners.get('input')({ target: { name: 'pupil', value } })
  x.poll = async (rating, trend, note, month = x.day.slice(0, 7)) => {
    assert.match(x.html(), /<form/)
    const form = { dataset: { month }, elements: { rating: { value: rating }, trend: { value: trend }, note: { value: note } } }
    listeners.get('input')({ target: { form } })
    listeners.get('submit')({ target: form, preventDefault() {} })
    await tick()
  }
  return x
}

test('no readings for a student, assistant or parent without a visible linked child', t => {
  for (const user of [{ role: 'student', id: 's1' }, { role: 'assistant', id: 'a1' },
    { ...parent, child: null }, { ...parent, child: 's3' }]) {
    const x = open(t, { user })
    assert.doesNotMatch(x.html(), closed)
    assert.deepEqual(x.reads, [])
    assert.deepEqual(x.writes, [])
  }
})

test('missing, revoked and other-parent consent block the report before any cross-module read', t => {
  for (const consent of [undefined, { ...grant, granted: false }, { ...grant, by: 'p2' }]) {
    const x = open(t, { db: { [key]: { consent } } })
    assert.doesNotMatch(x.html(), closed)
    assert.deepEqual(x.reads, [key])
    assert.deepEqual(x.writes, [])
  }
})

function classroom() {
  const db = approved()
  const lesson = (id, start, title, group = 'g1') => ({ id, start, title, group })
  db['office/public'] = { lessons: [
    lesson('a', '2024-02-26T00:00', 'Давление'),
    lesson('b', '2024-02-29T23:59', 'Плотность'),
    lesson('c', '2024-03-01T09:00', 'Масса <в кг>'),
    lesson('d', '2024-03-01T10:00', 'Вес'),
    lesson('e', '2024-03-03T23:59', 'Сила тяжести'),
    { ...lesson('x', '2024-03-01T09:00', 'Отмена'), cancelled: true },
    lesson('y', '2024-03-01T09:00', 'Другой класс', 'g2'),
    lesson('z', '2024-03-00T10:00', 'Ошибка даты')
  ] }
  db['office/home:s1'] = { attendance: { a: 'present', b: 'absent', c: 'present', e: 'present', x: 'absent', y: 'present' } }
  db['office/home:s2'] = { attendance: { c: 'absent' } }
  db['work/public'] = { tasks: [
    { id: 'h', group: 'g1', due: '2024-02-29T23:59', title: 'Объём' },
    { id: 'i', group: 'g1', due: '2024-03-01T00:00', title: 'Скорость <img src=x>' },
    { id: 'j', group: 'g1', due: '2024-03-03T23:59', title: 'Ускорение' },
    { id: 'k', group: 'g1', due: '2024-03-31T23:59', title: 'Оптика' },
    { id: 'l', group: 'g2', due: '2024-03-01T13:00', title: 'Чужое задание' }
  ] }
  const grade = (taskId, score, redo, at) => ({ taskId, score, max: 3, redo, at, comment: 'Замечание преподавателя' })
  db['work/home:s1'] = { grades: [
    grade('h', 0, true, 1), grade('i', 3, false, 2), grade('h', 3, false, 3), grade('i', 1, true, 4)
  ] }
  db['ledger/home:s1'] = { balance: 745, dueDate: '2024-02-29' }
  db['ledger/home:s2'] = { balance: -239 }
  const attempt = (time, skill, correct, studentId = 's1') => ({
    id: time + studentId, studentId, at: +new Date('2024-' + time), skill, correct, detail: 'Личная подсказка'
  })
  const events = [
    attempt('02-19T00:00', 1, false), attempt('02-23T23:59', 1, true), attempt('02-24T00:00', 1, true),
    attempt('02-26T00:00', 1, true), attempt('02-29T23:59', 1, true), attempt('03-01T00:00', 2, false),
    attempt('03-02T00:00', 1, true), attempt('03-01T00:00', 25, true, 's2')
  ]
  return { db, events }
}

function totals(html, expected) {
  const stats = html.split('class="fm-stats">')[1]?.split('</div></div>')[0] ?? ''
  assert.deepEqual([...stats.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m => m[1]), expected)
}

test('leap week, current month and previous month use local boundaries and latest published grades', async t => {
  const x = open(t, classroom())
  totals(x.html(), ['2 из 3', '2 из 3', '1 из 3'])
  for (const fragment of ['Запланировано', 'Нет отметки', 'Пропуск', 'Доработать · 1 из 3',
    'Зачтено · 3 из 3', 'Нет оценки', '+50 п. п. · было 1 из 2', 'Что повторить', 'К оплате 745']) {
    assert.ok(x.html().includes(fragment), fragment)
  }
  assert.doesNotMatch(x.html(), /Отмена|Другой класс|Ошибка даты|Чужое задание|Оптика|Радиоактивность|Борис|<img|Личная подсказка|Замечание преподавателя/)
  await x.click('month')
  totals(x.html(), ['1 из 1', '0 из 1', '0 из 3'])
  assert.match(x.html(), /Оптика/)
  assert.doesNotMatch(x.html(), /Плотность|Объём/)
  await x.click('previous')
  totals(x.html(), ['1 из 2', '4 из 5', '1 из 1'])
  assert.match(x.html(), /Плотность/)
  assert.doesNotMatch(x.html(), /Оптика|Доработать/)
  await x.click('ledger')
  assert.deepEqual(x.routes, [['ledger', 's1']])
  assert.deepEqual(new Set(x.reads), new Set([key, 'office/home:s1', 'office/public', 'work/home:s1', 'work/public', 'ledger/home:s1', 'results']))
  assert.deepEqual(x.writes, [])
})

test('teacher switches within one group and cannot edit parental consent or the poll', async t => {
  const x = open(t, { ...classroom(), user: teacher, period: 'month' })
  totals(x.html(), ['0 из 1', '1 из 1', '0 из 3'])
  assert.match(x.html(), /Аванс 239/)
  assert.doesNotMatch(x.html(), /<form|data-family="(?:grant|confirm|withdraw)"|К оплате 745/)
  await x.click('download')
  const html = await x.downloads[0].file.text()
  assert.match(html, /Борис/)
  assert.doesNotMatch(html, /Аня|Виктор|239|Зачтено ·|Доработать/)
  await x.click('ledger')
  x.select('s1')
  totals(x.html(), ['1 из 1', '0 из 1', '0 из 3'])
  assert.doesNotMatch(x.html(), /<form|data-family="(?:grant|confirm|withdraw)"|Аванс 239/)
  await x.click('ledger')
  assert.deepEqual(x.routes, [['ledger', 's2'], ['ledger', 's1']])
  assert.deepEqual(x.writes, [])
})

test('empty report and live payment distinguish unknown, zero, advance and due today', t => {
  const x = open(t)
  totals(x.html(), ['Нет отметок', 'Нет попыток', 'Нет заданий'])
  assert.match(x.html(), /Данных пока нет/)
  assert.doesNotMatch(x.html(), /0 из 0|NaN|Infinity/)
  for (const [balance, expected] of [[0, /Всё оплачено/], [-25, /Аванс 25/], [12, /К оплате 12/]]) {
    x.db['ledger/home:s1'] = { balance, dueDate: x.day }
    x.notify()
    assert.match(x.html(), expected)
    assert.doesNotMatch(x.html(), /истёк/)
  }
  x.db['ledger/home:s1'].dueDate = '2024-02-29'
  x.notify()
  assert.match(x.html(), /истёк/)
  assert.deepEqual(x.patches, Array(4).fill('.fm-payment'))
})

test('monthly survey stays on the current month in an older report and serializes competing responses', async t => {
  const db = approved()
  const a = open(t, { db, period: 'month' }), b = open(t, { db })
  await a.click('previous')
  assert.match(a.html(), /data-month="2024-03"/)
  for (const args of [['11', '0', ''], ['9', '4', ''], ['0', '3', 'я'.repeat(401)], ['1', '1', '', '2024-02']]) {
    await a.poll(...args)
    assert.equal(db[key].polls, undefined)
  }
  await a.poll('0', '3', '  <b>Ещё раз</b>  ')
  await b.poll('10', '0', 'Второй ответ')
  assert.equal(db[key].polls.length, 1)
  assert.match(b.alert.textContent, /уже сохранён|не записан|Не удалось/)
  b.notify()
  assert.match(b.html(), /&lt;b&gt;Ещё раз&lt;\/b&gt;/)
  assert.doesNotMatch(b.html(), /Второй ответ|<form/)
  a.day = '2024-04-01'
  a.notify()
  await a.poll('10', '0', 'Апрель')
  assert.deepEqual(db[key].polls.map(p => [p.month, p.by, p.rating, p.trend, p.note]), [
    ['2024-03', 'p1', 0, 3, '<b>Ещё раз</b>'], ['2024-04', 'p1', 10, 0, 'Апрель']
  ])
  const staff = open(t, { db, user: teacher, studentId: 's1' })
  staff.day = a.day
  staff.notify()
  assert.match(staff.html(), /Апрель/)
  assert.match(staff.html(), /&lt;b&gt;Ещё раз/)
  assert.doesNotMatch(staff.html(), /<form|<b>Ещё раз/)
})

test('grant, cancel, withdraw, re-grant preserve history and block reuse of stale permission', async t => {
  const db = {}
  const a = open(t, { db })
  await a.click('grant')
  await a.poll('8', '1', 'Сохранено')
  const b = open(t, { db })
  await a.click('confirm')
  await a.click('cancel')
  assert.equal(db[key].history.length, 1)
  await a.click('confirm')
  await a.click('withdraw')
  assert.doesNotMatch(a.html(), closed)
  assert.doesNotMatch(a.html(), /Сохранено/)
  await a.click('grant')
  assert.match(a.html(), /Сохранено/)
  assert.deepEqual(db[key].history.map(c => [c.granted, c.by]), [[true, 'p1'], [false, 'p1'], [true, 'p1']])
  assert.equal(new Set(db[key].history.map(c => c.id)).size, 3)
  const before = structuredClone(db)
  await b.click('download')
  assert.equal(b.downloads.length, 0)
  assert.doesNotMatch(b.html(), closed)
  assert.deepEqual(db, before)
  b.notify()
  assert.match(b.html(), /fm-sheet/)
})

test('delayed withdrawal notification blocks both export paths and a pending poll before commit', async t => {
  const db = approved()
  const stale = ['download', 'print', 'poll'].map(() => open(t, { db }))
  const current = open(t, { db })
  await current.click('confirm')
  await current.click('withdraw')
  const withdrawn = structuredClone(db)
  await stale[0].click('download')
  await stale[1].click('print')
  await stale[2].poll('7', '2', 'Поздний ответ')
  for (const tab of stale) {
    assert.deepEqual(tab.writes, [key])
    assert.equal(tab.downloads.length + tab.prints.length, 0)
    assert.doesNotMatch(tab.html(), closed)
    tab.notify()
    assert.match(tab.html(), /Согласие отозвано/)
  }
  assert.deepEqual(db, withdrawn)
})

test('parent HTML excludes private details and print mode is scoped to the print call', async t => {
  const data = classroom()
  const x = open(t, data)
  await x.poll('10', '0', 'Закрытый ответ')
  const before = structuredClone(x.db[key])
  await x.click('download')
  assert.equal(x.downloads.length, 1)
  const { file, name } = x.downloads[0]
  assert.match(name, /2024-02-26.*2024-03-03\.html$/)
  assert.match(file.type, /^text\/html/)
  const html = await file.text()
  totals(html, ['2 из 3', '2 из 3', '1 из 3'])
  assert.match(html, /Аня &lt;А&gt;/)
  assert.match(html, /Скорость &lt;img src=x&gt;/)
  assert.match(html, /Масса &lt;в кг&gt;/)
  assert.doesNotMatch(html, /<img|<script|<button|<form|Закрытый ответ|745|239|Борис|Виктор|Согласие|Личная подсказка|Замечание преподавателя|Оптика/)
  assert.equal(x.revoked.length, 1)
  await x.click('print')
  assert.deepEqual(x.prints, [true])
  assert.equal(x.classes.has('fm-printing'), false)
  assert.deepEqual(x.writes, [key, key, key])
  const { lastExportRequest, ...after } = x.db[key]
  assert.equal(lastExportRequest.kind, 'print')
  assert.deepEqual(after, before)
})

test('storage rejection shows an error, no export starts after disposal', async t => {
  const x = open(t)
  x.fail = true
  await x.click('print')
  assert.match(x.alert.textContent, /Не удалось/)
  assert.deepEqual(x.db, approved())
  x.fail = false
  const { promise, resolve } = Promise.withResolvers()
  x.pending = promise
  const download = x.click('download')
  x.dispose()
  resolve()
  await download
  assert.equal(x.downloads.length + x.prints.length, 0)
})

test('a grant without parental identity or a revision must not open or export a report', t => {
  for (const consent of [{ granted: true }, { ...grant, id: '' }, { ...grant, by: '' }]) {
    const x = open(t, { db: { [key]: { consent } } })
    assert.doesNotMatch(x.html(), closed)
    assert.deepEqual(x.reads, [key])
  }
})

test('an open report and its HTML export agree across a local month change without a remote commit', async t => {
  const x = open(t, { ...classroom(), period: 'month' })
  x.day = '2024-03-31'
  x.notify()
  assert.match(x.html(), /Оптика/)
  x.day = '2024-04-01'
  await x.click('download')
  const report = html => html.match(/<p role="status">([^<]+)<\/p>/)?.[1]
  const shown = report(x.html())
  assert.ok(shown)
  if (x.downloads.length) assert.equal(report(await x.downloads[0].file.text()), shown)
  else assert.ok(x.alert.textContent || x.notices.length || !x.html().includes('Оптика'))
})
