import test from 'node:test'
import assert from 'node:assert/strict'
import { mount } from './index.mjs'
import { inspect, prepareImport, jsonTemplate, tsvTemplate } from './imports.mjs'
import {
  decimal, displayNumber, editModel, hasKey, interval, keySummary, nextLayout,
  questionSignature, removeOption, searchBank, studentView, toTask, validate
} from './tasks.mjs'

const base = { title: 'Run', text: 'Speed in m/s?', topic: 'Motion', level: 2, hints: ['cue'], solution: 'explanation' }
const num = { ...base, type: 'number', answer: 2.5, tolerance: 0.01 }
const parts = { ...base, type: 'number', parts: [{ label: 'm', answer: -2 }, { label: 's', answer: 0.1, tolerance: 0 }] }
const choice = { ...base, type: 'choice', multiple: true, options: ['A', 'B', 'C'], correct: [0, 2] }
const single = { ...choice, multiple: false, correct: [1] }
const bankItem = (id, task, version = 1, published = null) => ({ id, version, published, task })

test('complete decimal parsing, maximum magnitude, Unicode minus, tiny and negative values', () => {
  for (const [source, expected] of [[' 0,05 ', 0.05], ['−2.5', -2.5], ['+,5', 0.5], ['1e12', 1e12],
    ['-1E-4', -0.0001], ['0', 0], [1e-10, 1e-10], ['-1000000000000', -1e12]]) {
    assert.equal(decimal(source), expected)
    assert.equal(decimal(displayNumber(expected)), expected)
  }
  assert.equal(displayNumber(0.000125), '0,000125')
  for (const v of ['', ' ', null, false, undefined, {}, [], '0x10', '1 234', '1,2.3', '2 m', '2,5,0', '1e-500',
    '0,', '1e', NaN, -Infinity, 1e12 + 1, -1e12 - 1]) assert.throws(() => decimal(v))
  assert.throws(() => decimal('-0,1', 'tolerance', true))
  assert.equal(interval({ answer: 0.1, tolerance: 0.2 }), 'от −0,1 до 0,3')
  assert.equal(interval({ answer: 3.25, tolerance: 0.25 }), 'от 3 до 3,5')
  assert.equal(interval({ answer: 1e-8, tolerance: 1e-9 }), 'от 0,000000009 до 0,000000011')
})

test('task fields and collections respect all inclusive limits', () => {
  for (const [field, length] of [['title', 120], ['text', 4000], ['topic', 80], ['solution', 4000]]) {
    assert.equal(validate({ ...num, [field]: 'x'.repeat(length) })[field].length, length)
    for (const value of [' ', 'x'.repeat(length + 1), 0]) assert.throws(() => validate({ ...num, [field]: value }))
  }
  for (const level of [0, 1.5, 6, '2', null]) assert.throws(() => validate({ ...num, level }))
  for (const hints of [null, [''], ['x'.repeat(501)], Array(7).fill('a')]) assert.throws(() => validate({ ...num, hints }))
  assert.equal(validate({ ...num, level: 5, hints: Array(6).fill('x'.repeat(500)) }).hints.length, 6)
  const part = { label: 'x'.repeat(120), answer: '1,25', tolerance: '0,1' }
  for (const n of [1, 6]) assert.equal(validate({ ...parts, parts: Array(n).fill(part) }).parts[0].answer, 1.25)
  for (const list of [[], null, Array(7).fill(part), [{ ...part, label: '' }], [{ ...part, label: 'x'.repeat(121) }],
    [{ ...part, tolerance: -1 }], [{ label: 'x' }]]) assert.throws(() => validate({ ...parts, parts: list }))
  for (const bad of [{ ...num, parts: [] }, { ...num, multiple: false }, { ...parts, tolerance: 0 },
    { ...choice, answer: 2 }, { ...choice, multiple: 1 }, { ...num, type: 'other' }, { ...num, id: 8 }]) {
    assert.throws(() => validate(bad))
  }
})

test('choice indices are zero-based, unique, in range and never shifted by blank filtering', () => {
  for (const options of [[], ['A'], ['A', ' A '], ['A', '', 'B'], ['a', 'b'.repeat(501)], Array.from('123456789')]) {
    assert.throws(() => validate({ ...single, options }))
  }
  for (const correct of [null, [], [1, 1], [1, 3], [-1], [1.25], ['2']]) {
    assert.throws(() => validate({ ...choice, correct }))
  }
  assert.throws(() => validate({ ...single, correct: [1, 2] }))
  assert.equal(validate({ ...single, options: ['A', 'B'.repeat(500)] }).options.length, 2)
  assert.equal(validate({ ...choice, options: Array.from('12345678') }).options.length, 8)
  const model = editModel(choice)
  removeOption(model, 1)
  assert.deepEqual(toTask(model).correct, [0, 1])
  assert.equal(keySummary(toTask(model)), '1. A · 2. C')
  removeOption(model, 0)
  assert.deepEqual(model.correct, [0])
})

test('form round trip, private fields excluded from preview, add-next clears every key', () => {
  for (const task of [num, parts, single, choice]) {
    const model = editModel(task)
    assert.deepEqual(toTask(model), task)
    const preview = studentView(model)
    assert.equal(preview.hintCount, 1)
    assert.doesNotMatch(JSON.stringify(preview), /"(answer|tolerance|solution|correct|hints)"|cue|explanation/)
    if (task.parts) assert.deepEqual(preview.parts, [{ label: 'm' }, { label: 's' }])
    const next = editModel(nextLayout(task))
    assert.equal(next.kind, model.kind)
    assert.equal(next.level, task.level)
    assert.equal(next.topic, task.topic)
    assert.equal(next.parts.length, model.parts.length)
    assert.equal(next.options.length, model.options.length)
    assert.ok(next.options.every(v => !v))
    assert.ok(next.parts.every(p => !p.label && !p.answer && !p.tolerance))
    assert.ok(!hasKey(next) && !next.solution && !next.hints.length && !next.text && !next.title && !next.tolerance)
    assert.throws(() => toTask(next))
    const signature = questionSignature(model)
    model.text += ' in cm'
    assert.notEqual(questionSignature(model), signature)
  }
})

test('bank searches by tokens, topic, prompt or id and distinguishes unpublished revisions', () => {
  const items = [bankItem(1, choice, 2, 1), bankItem(2, { ...num, topic: 'Energy' }, 1, 1)]
  assert.deepEqual(searchBank(items, 'MOTION speED', 'all'), [items[0]])
  assert.deepEqual(searchBank(items, '№2', 'published'), [items[1]])
  assert.deepEqual(searchBank(items, '', 'draft'), [items[0]])
  assert.deepEqual(searchBank(items, 'cue', 'all'), [])
})

test('both original templates produce valid independent drafts, with duplicate prompts flagged', () => {
  const tsv = inspect(tsvTemplate)
  assert.ok(tsv.ready)
  assert.deepEqual(tsv.rows.map(r => [r.task.answer, r.task.tolerance]), [[1.5, 0.01], [0.25, 0]])
  const json = inspect(jsonTemplate)
  assert.ok(json.ready)
  assert.deepEqual(json.rows.map(r => editModel(r.task).kind), ['number', 'parts', 'single', 'multi'])
  const matches = inspect(JSON.stringify([num, choice, parts]), [bankItem(3, num)])
  assert.ok(matches.ready && matches.rows.every(r => r.duplicate.includes('№3')))
  const repeated = inspect(JSON.stringify([num, num]))
  assert.ok(!repeated.rows[0].duplicate && repeated.rows[1].duplicate)
  assert.equal(prepareImport(repeated).tasks.length, 2)
})

const header = ['title', 'topic', 'level', 'text', 'answer', 'solution', 'tolerance'].join('\t')
const simpleRow = ['Name', 'Motion', '1', 'Speed?', '0,05', 'v', ''].join('\t')

test('BOM, embedded CRLF and tabs, doubled quotes, empty last cells and physical error lines', () => {
  const quoted = ['"My ""title"""', 'Motion', 1, '"A\tB\r\nC"', '−2,5', 'x', ''].join('\t')
  const report = inspect(['\uFEFF' + header, quoted, simpleRow.replace('0,05', '1 metre')].join('\r\n'))
  assert.equal(report.rows[0].task.title, 'My "title"')
  assert.equal(report.rows[0].task.text, 'A\tB\nC')
  assert.equal(report.rows[0].task.answer, -2.5)
  assert.ok(!('tolerance' in report.rows[0].task))
  assert.equal(report.rows[1].row, 4)
  assert.ok(report.rows[1].error)
  assert.throws(() => prepareImport(report))
  for (const bad of [header + '\n"open', header + '\n"value"oops', header + '\n' + simpleRow.trimEnd(),
    header + '\n' + simpleRow + '\t', header + '\ttitle\n' + simpleRow, header.replace('title', 'email') + '\n' + simpleRow,
    header.replace('title\t', '') + '\n' + simpleRow, header, '']) assert.equal(inspect(bad).ready, false)
})

test('optional TSV columns handle multipart answers and multiple choices as JSON', () => {
  const names = ['title', 'topic', 'level', 'text', 'type', 'solution', 'options', 'correct', 'parts', 'hints', 'multiple']
  const matrix = [names, ...[parts, choice].map(task => names.map(k => {
    const v = task[k]
    return v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)
  }))]
  const report = inspect(matrix.map(row => row.join('\t')).join('\n'))
  assert.ok(report.ready)
  assert.deepEqual(report.rows.map(r => r.task), [parts, choice])
})

test('invalid JSON shapes, escaping, duplicate keys, conflicting fields and silent numeric underflow', () => {
  const json = JSON.stringify([num])
  for (const bad of [JSON.stringify(num), '{}', '[', '[]', '[null]', '[2]', '[{"title":"broken"}]',
    json.replace('"answer":2.5', '"answer":0,"answ\\u0065r":2.5'), json.replace('2.5', '1e-500'),
    json.replace('2.5', 'null'), json.replace('2.5', 'false'), json.replace('2.5', '1e999')]) {
    assert.equal(inspect(bad).ready, false)
  }
  const task = { ...num, title: '<script>\\"> { "quoted":', answer: '2,5' }
  assert.equal(inspect(JSON.stringify([task])).rows[0].task.answer, 2.5)
  const mixed = inspect(JSON.stringify([num, { ...choice, answer: 2 }, parts]))
  assert.equal(mixed.rows[1].row, 2)
  assert.throws(() => prepareImport(mixed))
})

test('100 rows are allowed, one bad row blocks all, no imported ids or publication flags', () => {
  for (const size of [1, 100, 101]) {
    for (const source of [JSON.stringify(Array(size).fill(num)), [header, ...Array(size).fill(simpleRow)].join('\n')]) {
      const report = inspect(source)
      if (size === 101) { assert.throws(() => prepareImport(report)); continue }
      const payload = prepareImport(report)
      assert.deepEqual(Object.keys(payload).sort(), ['requestId', 'tasks'])
      assert.equal(payload.tasks.length, size)
      assert.ok(payload.tasks.every(task => !('id' in task) && !('published' in task)))
      assert.notEqual(prepareImport(report).requestId, payload.requestId)
    }
  }
  assert.throws(() => prepareImport(inspect(JSON.stringify([...Array(99).fill(num), { ...num, answer: '' }]))))
})

// Exercise the actual listeners and host boundary in Node. Layout belongs to HQ's browser checks.
function fixture(t, api, role = 'teacher') {
  class Element extends EventTarget {
    children = []
    attrs = {}
    className = ''
    value = ''
    classList = { add: k => this.classList.toggle(k, true), toggle: (k, on) => {
      const names = new Set(this.className.split(' '))
      if (on) names.add(k)
      else names.delete(k)
      this.className = [...names].join(' ')
    }}
    constructor(tag) { super(); this.tag = tag }
    setAttribute(k, v) { this.attrs[k] = v }
    removeAttribute(k) { delete this.attrs[k] }
    append(...nodes) {
      for (let node of nodes) {
        if (!(node instanceof Element)) node = Object.assign(new Element('#text'), { data: String(node) })
        node.remove()
        node.parent = this
        this.children.push(node)
      }
    }
    remove() {
      if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this)
      this.parent = null
    }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes) }
    set textContent(value) {
      if (this.tag === '#text') this.data = value
      else this.replaceChildren(value)
    }
    get textContent() { return this.data ?? this.children.map(c => c.textContent).join('') }
    get lastChild() { return this.children.at(-1) }
    all() { return this.hidden ? [] : [this, ...this.children.flatMap(n => n.all())] }
    focus() {}
    select() {}
    scrollIntoView() {}
  }
  const doc = { createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag) }
  const root = Object.assign(new Element('root'), { ownerDocument: doc })
  const controller = new AbortController()
  const original = globalThis.document
  globalThis.document = doc
  t.after(() => {
    controller.abort()
    if (original) globalThis.document = original
    else delete globalThis.document
  })
  const calls = []
  const ctx = { user: { id: 1, role }, signal: controller.signal, toast() {}, api(path, body) {
    calls.push([path, structuredClone(body)])
    return api(path, body)
  }}
  function find(predicate) {
    const node = root.all().find(predicate)
    assert.ok(node, 'Missing ' + predicate + ' in ' + root.textContent.slice(0, 400))
    return node
  }
  const named = name => find(n => n.attrs['aria-label'] === name)
  const btn = name => find(n => n.tag === 'button' && n.textContent.startsWith(name))
  const click = name => {
    const node = btn(name)
    assert.ok(!node.disabled, name)
    node.dispatchEvent(new Event('click'))
  }
  function type(name, value) {
    const input = named(name)
    input.value = value
    input.dispatchEvent(new Event('input'))
  }
  return { start: () => mount(root, ctx), root, calls, click, type, named, btn, controller }
}
const tick = () => new Promise(resolve => setImmediate(resolve))

test('student never fetches the bank and navigation drops a delayed teacher response', async t => {
  const student = fixture(t, () => {}, 'student')
  await student.start()
  assert.equal(student.calls.length, 0)
  const delayed = Promise.withResolvers()
  const page = fixture(t, () => delayed.promise)
  const mounting = page.start()
  page.controller.abort()
  delayed.resolve({ items: [bankItem(1, num)] })
  await mounting
  assert.equal(page.root.textContent, '')
})

test('mounted form pins draft revision, protects unsaved work, publishes only on confirmation', async t => {
  const page = fixture(t, (path, body) => {
    if (path === '/bank') return { items: [bankItem(4, num, 3, 3)] }
    if (path === '/draft') return bankItem(4, body.task, 4, 3)
    if (path === '/publish') return bankItem(4, { ...num, answer: 9.5 }, 4, 4)
  })
  const { click, type, calls, named, btn } = page
  await page.start()
  click('№4')
  click('С предпросмотром')
  type('Ответ', '9,5')
  assert.doesNotMatch(named('Предпросмотр для ученика').textContent, /9,5|cue|explanation/)
  assert.ok(btn('Опубликовать').disabled)
  click('Новая задача')
  click('Отмена')
  assert.equal(named('Ответ').value, '9,5')
  click('Сохранить черновик')
  await tick()
  assert.deepEqual(calls[1], ['/draft', { id: 4, version: 3, task: { ...num, answer: 9.5 } }])
  click('Опубликовать')
  assert.equal(calls.length, 2)
  click('Подтвердить публикацию')
  await tick()
  assert.deepEqual(calls[2], ['/publish', { id: 4, version: 4 }])
  assert.ok(btn('Опубликовать').disabled)
})

test('409 retains local edits, fresh copy needs key review and never carries an old id', async t => {
  const page = fixture(t, (path, body) => {
    if (path === '/bank') return { items: [bankItem(5, num)] }
    if (body.id) throw Object.assign(new Error('conflict'), { status: 409 })
    return bankItem(6, body.task)
  })
  const { click, named, type, btn, calls } = page
  await page.start()
  click('№5')
  type('Название', 'Local')
  click('Сохранить черновик')
  await tick()
  assert.equal(named('Название').value, 'Local')
  assert.ok(btn('Сохранить черновик').disabled)
  click('Сделать копию')
  click('Сохранить и ещё')
  assert.equal(calls.length, 2)
  click('Ответ верный, сохранить')
  await tick()
  assert.deepEqual(calls[2], ['/draft', { task: { ...num, title: 'Local' } }])
  assert.equal(named('Тема').value, num.topic)
  assert.equal(named('Ответ').value, '')
})

test('explicit conflict reload discards only after confirmation and fetches latest revision', async t => {
  let version = 0
  const page = fixture(t, path => {
    if (path !== '/bank') throw Object.assign(new Error('conflict'), { status: 409 })
    return { items: [bankItem(1, { ...num, title: 'Version ' + ++version }, version)] }
  })
  const { click, type, named } = page
  await page.start()
  click('№1')
  type('Условие', 'Speed in cm/s?')
  click('Сохранить черновик')
  click('Ответ верный, сохранить')
  await tick()
  click('Загрузить актуальную')
  assert.equal(version, 1)
  click('Отказаться от правок')
  await tick()
  assert.equal(named('Название').value, 'Version 2')
})

test('bulk edit invalidates preview, locks double submission, lost reply reuses exact batch and UUID', async t => {
  const lost = Promise.withResolvers()
  let imports = 0
  const page = fixture(t, (path, body) => {
    if (path === '/bank') return { items: [] }
    if (!imports++) return lost.promise
    return { items: body.tasks.map((task, i) => bankItem(i + 1, task)) }
  })
  const { click, btn, calls, root, type, named } = page
  await page.start()
  type('Название', 'Unfinished')
  click('Импорт')
  click('Шаблон TSV')
  click('Проверить')
  const area = root.all().find(n => n.className === 'ed-paste')
  area.value += '\ninvalid'
  area.dispatchEvent(new Event('input'))
  assert.ok(btn('Создать черновики').disabled)
  click('Проверить')
  assert.ok(btn('Создать черновики').disabled)
  area.value = tsvTemplate
  area.dispatchEvent(new Event('input'))
  click('Проверить')
  click('Создать черновики')
  click('Повторить запрос')
  assert.equal(calls.length, 2)
  lost.reject(new Error('lost response'))
  await tick()
  assert.ok(area.readOnly)
  click('Повторить запрос')
  await tick()
  assert.equal(calls.length, 3)
  assert.deepEqual(calls[1], calls[2])
  assert.equal(calls[1][0], '/import')
  assert.equal(calls[1][1].tasks.length, 2)
  assert.equal(area.value, '')
  click('К задаче')
  assert.equal(named('Название').value, 'Unfinished')
})

test('lost creation reply requires a bank check before a fresh save', async t => {
  const { start, type, click, calls, btn, named } = fixture(t, path => {
    if (path === '/bank') return { items: [] }
    throw new Error('lost')
  })
  await start()
  type('Название', 'Local')
  type('Тема', num.topic)
  type('Условие', num.text)
  type('Ответ', '2,5')
  type('Решение', num.solution)
  click('Сохранить черновик')
  await tick()
  assert.ok(btn('Сохранить черновик').disabled)
  click('Сверить с банком')
  await tick()
  assert.equal(named('Ответ').value, '2,5')
  assert.ok(btn('Сохранить черновик').disabled)
  click('Разрешить повтор')
  assert.ok(!btn('Сохранить черновик').disabled)
  assert.deepEqual(calls.map(c => c[0]), ['/bank', '/draft', '/bank'])
})

test('stale publish is blocked and never retried automatically', async t => {
  const { start, click, btn, calls } = fixture(t, path => {
    if (path === '/bank') return { items: [bankItem(9, num, 4, 3)] }
    throw Object.assign(new Error('stale'), { status: 409 })
  })
  await start()
  click('№9')
  click('Опубликовать')
  click('Подтвердить публикацию')
  await tick()
  assert.ok(btn('Опубликовать').disabled)
  assert.deepEqual(calls, [['/bank', undefined], ['/publish', { id: 9, version: 4 }]])
})
