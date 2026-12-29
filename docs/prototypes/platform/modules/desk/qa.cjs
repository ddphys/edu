// Run from modules with node --test desk/qa.cjs. No packages, disk database or browser.
'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
const catalog = JSON.parse(read('departments.json'))
const scripts = ['database.js', 'desk/app.js', 'inbox/app.js'].map(file =>
  new vm.Script(read(file), { filename: file }))
const people = [
  { id: 't1', role: 'teacher', name: 'Преподаватель' },
  { id: 'a1', role: 'assistant', group: 'g1', name: 'Помощник' },
  ...[1, 2, 3, 4].map(i => ({ id: 'p' + i, name: 'Родитель 0' + i, role: 'parent', child: 's' + i, group: i === 4 ? 'g2' : 'g1' })),
  ...[1, 2, 3, 4].map(i => ({ id: 's' + i, name: 'Ученик 0' + i, role: 'student', group: i === 4 ? 'g2' : 'g1' }))
]
const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const unesc = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&gt;/g, '>')
  .replace(/&lt;/g, '<').replace(/&amp;/g, '&')

// Only the request sequence used by databaseLayer.start/load/commit. Stage writes until
// all reducers succeed. Real IndexedDB scheduling, persistence and tab messages need HQ.
function memoryStore() {
  const rows = new Map()
  function transaction() {
    const staged = new Map(), requests = []
    const store = {
      getAll: () => ({ result: structuredClone([...rows.values()]) }),
      get(id) {
        const req = { result: structuredClone(rows.get(id)) }
        requests.push(req)
        return req
      },
      put(record) { staged.set(record.id, structuredClone(record)) }
    }
    const tx = { objectStore: () => store, abort() { tx.aborted = true } }
    queueMicrotask(() => {
      for (const request of requests) {
        request.onsuccess()
        if (tx.aborted) return tx.onabort()
      }
      staged.forEach((value, id) => rows.set(id, value))
      tx.oncomplete()
    })
    return tx
  }
  return { open() {
    const request = { result: { transaction } }
    queueMicrotask(() => request.onsuccess())
    return request
  } }
}

// Read the controls that desk actually renders. Omit unchecked or absent checkboxes.
const attr = (s, name) => unesc(s.match(new RegExp('\\b' + name + '="([^"]*)"'))?.[1] || '')
function parseForm(html) {
  const match = html.match(/<form\b([^>]*)>([\s\S]*?)<\/form>/)
  if (!match) return
  const [, tag, body] = match, elements = {}
  for (const [, type, attrs, content] of body.matchAll(/<(input|textarea|select)\b([^>]*)>(?:([\s\S]*?)<\/\1>)?/g)) {
    const name = attr(attrs, 'name')
    const options = [...(content || '').matchAll(/<option\b([^>]*)>/g)].map(m => m[1])
    const value = type === 'textarea' ? unesc(content || '') :
      type === 'select' ? attr(options.find(s => s.includes(' selected')) || options[0], 'value') : attr(attrs, 'value')
    elements[name] = {
      value, type: attr(attrs, 'type'), checked: attrs.includes(' checked'), focus() {},
      setAttribute(k, v) { this[k] = v }, getAttribute(k) { return this[k] }, removeAttribute(k) { delete this[k] }
    }
  }
  return { dataset: { form: attr(tag, 'data-form'), id: attr(tag, 'data-id') }, elements, body }
}
class Fields extends Map {
  constructor(form) {
    super()
    for (const [key, field] of Object.entries(form.elements)) {
      if (field.type !== 'checkbox') this.set(key, field.value)
      else if (field.checked) this.set(key, 'on')
    }
  }
  get(key) { return super.get(key) ?? null }
}

async function fixture(t) {
  let epoch = new Date(2026, 11, 29, 10, 0, 0).getTime(), uid = 0, notify
  class LocalClock extends Date {
    constructor(...args) { super(...(args.length ? args : [epoch])) }
    static now() { return epoch }
  }
  const modules = {}, confirms = [], errors = []
  const context = vm.createContext({
    DD: { register(id, mod) { assert.ok(!modules[id]); modules[id] = mod } },
    indexedDB: memoryStore(), crypto: { randomUUID: () => 'qa-' + ++uid }, structuredClone,
    Date: LocalClock, FormData: Fields, confirm: () => confirms.shift() ?? true,
    window: { addEventListener(name, fn) { assert.equal(name, 'focus'); notify = fn } }
  })
  scripts.forEach(script => script.runInContext(context))
  const db = context.databaseLayer(catalog, people, () => {}, err => errors.push(err))
  await db.start()
  t.after(() => assert.deepEqual(errors, []))
  const api = (id, module = 'desk') => db.api(people.find(p => p.id === id), module)
  // This database starts empty. Use the linked parent API for each participating learner.
  async function grant(...ids) {
    for (const child of ids) {
      const by = people.find(p => p.child === child).id
      const consent = { granted: true, by, at: epoch, id: 'grant-' + child, sample: true }
      await api(by, 'family').set('family:' + child, { consent, history: [consent], polls: [] })
    }
  }
  function open(id, params = {}, module = 'desk') {
    let html = '', form, labels, buttons, closed = false, renders = 0
    let leave, visibility
    const listeners = {}, timers = new Set(), focus = new Set()
    const alert = {}, update = {}, routes = [], toasts = [], reads = []
    const host = {
      setInterval(fn) { timers.add(fn); return fn }, clearInterval(fn) { timers.delete(fn) },
      setTimeout(fn) { timers.add(fn); return fn }, clearTimeout(fn) { timers.delete(fn) },
      addEventListener(name, fn) { assert.equal(name, 'focus'); focus.add(fn) },
      removeEventListener(name, fn) { assert.equal(name, 'focus'); focus.delete(fn) }
    }
    const root = {
      ownerDocument: {
        defaultView: host, activeElement: null,
        addEventListener(name, fn) { assert.equal(name, 'visibilitychange'); visibility = fn },
        removeEventListener(name, fn) { assert.equal(visibility, fn); visibility = undefined }
      },
      addEventListener(name, fn) { listeners[name] = fn },
      removeEventListener(name, fn) { assert.equal(listeners[name], fn); delete listeners[name] },
      querySelector(s) { return s === '[role=alert]' ? alert : s === '[data-update]' ? update : null },
      querySelectorAll(s) { return s === '[data-until]' ? labels : s === '[data-act]' ? buttons : [] },
      set innerHTML(markup) {
        renders++
        html = markup
        alert.textContent = ''
        update.hidden = true
        form = parseForm(html)
        labels = [...html.matchAll(/<strong[^>]*data-until="([^"]+)"[^>]*>([^<]*)<\/strong>/g)]
          .map(([, until, textContent]) => ({ dataset: { until }, textContent }))
        buttons = [...html.matchAll(/<button\b([^>]*data-act="[^"]+"[^>]*)>([\s\S]*?)<\/button>/g)]
          .map(([, attrs, caption]) => ({ dataset: { act: attr(attrs, 'data-act'), id: attr(attrs, 'data-id') },
            textContent: unesc(caption.replace(/<[^>]+>/g, '')), form }))
      }
    }
    const base = api(id, module)
    const dispose = modules[module].mount(root, {
      ...base, params, esc, toast: text => toasts.push(text), go: (m, p) => routes.push([m, structuredClone(p)]),
      beforeLeave(fn) { leave = fn; return () => { leave = undefined } },
      get(key, fallback) { reads.push(module + '/' + key); return base.get(key, fallback) },
      read(m, key, fallback) { reads.push(m + '/' + key); return base.read(m, key, fallback) }
    })
    assert.equal(typeof dispose, 'function')
    function close() {
      if (closed) return
      closed = true
      dispose()
      assert.equal(leave, undefined)
      assert.equal(visibility, undefined)
      assert.equal(Object.keys(listeners).length + timers.size + focus.size, 0, 'Leaked listeners or timer')
    }
    t.after(close)
    function click(act, key = '') {
      const b = buttons.find(x => x.dataset.act === act && x.dataset.id === key)
      assert.ok(b, 'Missing button ' + act + '/' + key)
      return listeners.click({ target: { closest: () => b } })
    }
    function edit(values, linked = true) {
      for (const [key, value] of Object.entries(values)) {
        const field = form?.elements[key]
        assert.ok(field, 'Missing control ' + key)
        // Keep the old unbound-event fallback checks alongside normal HTML form input.
        field.form = linked ? form : null
        if (field.type === 'checkbox') field.checked = value
        else field.value = value
        listeners.input({ target: field })
      }
    }
    async function save(values = {}, action = '', rejection = null) {
      edit(values)
      assert.ok(form, 'Missing form')
      if (action) assert.ok(form.body.includes('value="' + action + '"'), 'Missing action ' + action)
      const count = toasts.length
      await listeners.submit({ target: form, submitter: { value: action }, preventDefault() {} })
      if (rejection) {
        assert.match(alert.textContent, rejection)
        assert.equal(toasts.length, count)
        assert.equal(form.inert, false)
      } else {
        assert.equal(alert.textContent, '')
        assert.equal(toasts.length, count + 1)
      }
    }
    return {
      root, alert, update, toasts, routes, reads, click, edit, save, close,
      warning() { return leave?.() }, hide() { root.ownerDocument.hidden = true; visibility() },
      get html() { return html }, get renders() { return renders }, get fields() { return form?.elements },
      get late() { return [...new Set(labels.filter(l => l.textContent.includes('Просрочено')).map(l => l.dataset.until))] },
      tick() { [...timers].forEach(fn => fn()) }, focus() { focus.forEach(fn => fn()) },
      followLinks() {
        for (const b of buttons.filter(x => x.dataset.act === 'go')) click('go', b.dataset.id)
        return routes
      }
    }
  }
  return { db, modules, api, grant, open, confirms, notify, advance(minutes) { epoch += minutes * 60000 }, now: () => epoch }
}

const due = '2026-12-29T10:00', earlier = '2026-12-29T09:59', later = '2026-12-29T10:02'
const assignment = { studentId: 's2', title: 'Проверить график скорости', due }
const contact = { stage: 'После пробного', next: 'Обсудить план по оптике', follow: earlier }
const snapshot = api => [api.get('staff'), api.get('team'), api.audit()]
async function assign(f, changes = {}) {
  const teacher = f.open('t1')
  teacher.click('create')
  await teacher.save({ ...assignment, ...changes })
  teacher.close()
  return f.api('t1').get('staff').tasks[0].id
}

test('Morning list joins schedule, absence, debt, latest paper, skills and exact routes', async t => {
  const f = await fixture(t)
  await f.grant('s1', 's4')
  const put = (m, k, data) => f.api('t1', m).set(k, data)
  const lesson = (id, start, cancelled = false) => ({ id, title: 'Физика ' + id, group: 'g1', start, cancelled })
  await put('office', 'public', { lessons: [
    lesson('Силы', later), lesson('Свет', earlier), lesson('Звук', due, true),
    lesson('Ток', '2026-12-30T10:00'), lesson('Поле', '2026-02-31T11:00')
  ] })
  await put('office', 'home:s1', { attendance: { 'Свет': 'absent', 'Звук': 'absent', 'Силы': 'absent' } })
  await put('office', 'home:s4', { attendance: { 'Свет': 'absent' } })
  await put('ledger', 'home:s1', { balance: 850, dueDate: '2026-12-28' })
  await put('ledger', 'home:s2', { balance: -120, dueDate: '2026-12-28' })
  await put('ledger', 'home:s3', { balance: 600, dueDate: '2026-12-29' })
  await put('work', 'public', { tasks: [{ id: 'w', group: 'g1', title: 'Скорость тела', due: earlier }] })
  const paper = redo => ({ at: f.now() - 5000, review: { redo } })
  await put('work', 's1', { papers: { w: [paper(true), { at: f.now() }] } })
  await put('work', 's2', { papers: { w: [paper(false)] } })
  await put('work', 's3', { papers: { w: [paper(true)] } })
  for (const [id, studentId, skill, correct, label] of [
    ['x', 's1', 1, false, 'Прежний ответ'], ['y', 's1', 1, true, 'Скорость <тела>'],
    ['z', 's1', 2, false, 'Ускорение'], ['q', 's4', 3, true, 'Другая группа']
  ]) await f.api(studentId, 'study').result({ id, studentId, skill, correct, label, detail: 'Физика', points: 1 })
  const before = f.api('t1').audit()
  const day = f.open('t1')
  const routes = day.followLinks()
  const forModule = name => routes.filter(([m]) => m === name).map(([, params]) => params)
  assert.match(day.html, /Физика Свет[\s\S]+Физика Силы/)
  assert.doesNotMatch(day.html, /Физика (Звук|Ток|Поле)|Другая группа|Прежний ответ|<тела>|120 ₽/)
  for (const caption of ['Оплата просрочена', '850 ₽', 'К оплате', '600 ₽', 'Ждёт проверки',
    'Доработка просрочена', 'Похвалить', 'Повторить', 'Скорость &lt;тела&gt;', 'Ускорение']) {
    assert.ok(day.html.includes(caption), caption)
  }
  assert.deepEqual(forModule('office'), [{ lessonId: 'Свет' }, { lessonId: 'Силы' }, {}])
  assert.deepEqual(forModule('ledger'), [{ studentId: 's1' }, { studentId: 's3' }])
  assert.deepEqual(forModule('skills'), [
    { studentId: 's1', lessonId: 'Свет' }, { studentId: 's1', skill: 1 }, { studentId: 's1', skill: 2 }
  ])
  assert.deepEqual(forModule('work'), [{ studentId: 's1', taskId: 'w' }, { studentId: 's3', taskId: 'w' }])
  assert.deepEqual(f.api('t1').audit(), before, 'Read-only morning list')
})

test('A family alert opens the matching conversation even with a newer pupil question', async t => {
  const f = await fixture(t)
  await f.grant('s2')
  for (const [id, key, actor, topic] of [
    ['family-optics', 'family:s1', 'p1', 'План по оптике'], ['pupil-force', 's2', 's2', 'Задача о силе']
  ]) {
    const user = f.api(actor).user
    await f.api(actor, 'inbox').set(key, { threads: [{
      id, topic, status: 'open', taskId: '', lessonId: '', updatedAt: f.now(), teacherOnly: actor === 'p1',
      messages: [{ ...user, actor, at: f.now(), body: topic }]
    }] })
    f.advance(1)
  }
  const day = f.open('t1')
  const ids = [...day.html.matchAll(/Вопросы (семьи|ученика)<\/small>[\s\S]*?data-act="go" data-id="(\d+)"/g)]
  assert.equal(ids.length, 2)
  day.click('go', ids.find(m => m[1] === 'семьи')[2])
  const [module, params] = day.routes[0]
  assert.equal(module, 'inbox')
  const inbox = f.open('t1', params, module)
  const selectedThread = tab => tab.html.match(/data-do="select" data-value="([^"]+)" aria-current="true"/)?.[1]
  const selected = selectedThread(inbox)
  assert.deepEqual(params, { studentId: 's1', threadId: 'family-optics', family: true })
  day.click('go', ids.find(m => m[1] === 'ученика')[2])
  assert.deepEqual(day.routes[1], ['inbox', { studentId: 's2', threadId: 'pupil-force', family: false }])
  const pupil = f.open('t1', day.routes[1][1], module)
  await f.api('t1', 'inbox').update('family:s1', data => ({
    ...data, threads: data.threads.map(thread => ({ ...thread, status: 'closed' }))
  }))
  const stale = f.open('t1', params, module)
  const wrongScope = f.open('t1', { ...day.routes[1][1], family: true }, module)
  const wrongPupil = f.open('t1', { ...day.routes[1][1], studentId: 's1' }, module)
  day.click('go', ids.find(m => m[1] === 'семьи')[2])
  assert.equal(day.routes.length, 2, 'A newly closed thread must not cause a third navigation')
  const target = tab => selectedThread(tab) || (tab.fields?.key ? 'composer key=' + tab.fields.key.value : 'none')
  t.diagnostic('Inbox selection for family, pupil and closed family link: ' + [inbox, pupil, stale].map(target).join(' / '))
  assert.equal(selected, 'family-optics', 'Family route ' + JSON.stringify(params) + ' selected ' +
    (selected || 'no thread, composer key=' + inbox.fields?.key?.value))
  assert.match(inbox.html, /<h3>План по оптике<\/h3>/)
  assert.equal(selectedThread(pupil), 'pupil-force')
  for (const blocked of [stale, wrongScope, wrongPupil]) {
    assert.doesNotMatch(blocked.html, /data-do="select" data-value="[^"]+" aria-current="true"|data-form="new"|name="reply"/)
  }
})

test('A linked g2 parent question appears for the teacher only', async t => {
  const f = await fixture(t)
  await f.grant('s4')
  const thread = { id: 'optics-g2', topic: 'Уточнение по линзам', status: 'open', updatedAt: f.now(),
    teacherOnly: true, taskId: '', lessonId: '', messages: [{ actor: 'p4', role: 'parent', name: 'Родитель 04',
      body: 'Как повторить построение изображения?', at: f.now() }] }
  await f.api('p4', 'inbox').set('family:s4', { threads: [thread] })
  assert.equal(f.api('t1').read('inbox', 'family:s4').threads[0].id, thread.id)
  assert.equal(f.api('a1').read('inbox', 'family:s4'), undefined)
  const teacher = f.open('t1'), assistant = f.open('a1')
  assert.doesNotMatch(assistant.html, /Ученик 04|Вопросы семьи|Уточнение по линзам/)
  assert.ok(teacher.html.includes('Вопросы семьи') && teacher.html.includes('Ученик 04'),
    'The teacher can read family:s4 but the daily list omits the open question')
  assert.ok(!teacher.html.includes(thread.messages[0].body))
})

test('Auto-checked success suppresses missed deadlines except photo work or a returned paper', async t => {
  const f = await fixture(t), work = f.api('t1', 'work')
  const ids = ['throw-time', 'throw-height-range', 'throw-double-speed', 'throw-graph',
    'throw-statements', 'incline-acc', 'incline-mass', 'tower']
  await work.set('public', { tasks: ids.map(problemId => ({
    id: 'w-' + problemId, problemId, title: 'Задача ' + problemId, group: 'g2', due: earlier
  })) })
  await work.set('s4', { progress: Object.fromEntries(ids.map(id => [id, { status: 'correct' }])),
    papers: { 'w-throw-time': [{ at: f.now(), review: { redo: true } }] } })
  const day = f.open('t1')
  assert.match(day.html, /Доработка просрочена/)
  assert.match(day.html, /Не сдано в срок/)
  assert.deepEqual(day.followLinks().filter(([name]) => name === 'work'), [
    ['work', { studentId: 's4', taskId: 'w-throw-time' }], ['work', { studentId: 's4', taskId: 'w-tower' }]
  ])
})

test('Contact stages, paired deadlines, templates, editing, escaping and teacher-only storage', async t => {
  const f = await fixture(t), owner = f.api('t1')
  const person = { studentId: 's4' }, edit = f.open('t1', person)
  const plan = 'Разобрать </textarea><b>линзы</b> & фокус'
  edit.click('template', 'trial')
  assert.match(edit.alert.textContent, /план/)
  assert.equal(edit.fields.plan['aria-invalid'], 'true')
  for (const invalid of [{ stage: 'Нет этапа' }, { next: '  ' }, { follow: '' }, { follow: '2026-02-29T10:00' }]) {
    await edit.save({ ...contact, ...invalid }, '', /Не удалось/)
  }
  edit.edit({ ...contact, plan, note: 'Частная запись о пробном' })
  edit.click('template', 'meet')
  const invitation = edit.fields.draft.value
  assert.match(invitation, /пробного/)
  f.confirms.push(false, true, true)
  edit.click('template', 'check')
  assert.equal(edit.fields.draft.value, invitation)
  edit.click('template', 'check')
  assert.match(edit.fields.draft.value, /план занятий/)
  edit.click('template', 'trial')
  assert.ok(edit.fields.draft.value.includes(plan))
  assert.equal(owner.audit().length, 0)
  const draft = edit.fields.draft.value + '\nОбсудим во вторник.'
  await edit.save({ draft })
  assert.deepEqual(edit.routes, [])
  edit.close()
  const again = f.open('t1', person)
  assert.equal(again.fields.stage.value, contact.stage)
  assert.equal(again.fields.plan.value, plan)
  assert.equal(again.fields.draft.value, draft)
  assert.ok(again.html.includes(esc(plan)))
  assert.deepEqual(owner.audit().map(r => [r.actor, r.module, r.key]), [['t1', 'desk', 'staff']])
  assert.equal(owner.get('team'), undefined)
  for (const id of ['s1', 's4', 'p1', 'p4', 'a1']) {
    const tab = f.open(id, person)
    assert.deepEqual(tab.reads, id === 'a1' ? ['desk/team'] : [])
    assert.doesNotMatch(tab.html, /Частная запись|Ученик 04|линзы|вторник/)
    if (id !== 'a1') assert.match(tab.root.textContent, /доступен/)
    assert.equal(f.api(id).get('staff'), undefined)
    await assert.rejects(f.api(id).set('staff', {}), /Нет права/)
  }
})

test('Note-only save keeps a closed reminder closed until explicitly reopened', async t => {
  const f = await fixture(t), tab = f.open('t1', { studentId: 's1' })
  await tab.save(contact)
  assert.deepEqual(tab.late, [earlier])
  await tab.save({ closed: true })
  await tab.save({ note: 'Повторить построение изображения' })
  assert.equal(f.api('t1').get('staff').contacts[0].closed, true)
  assert.ok(!f.open('t1').html.includes(contact.next))
  await tab.save({ reopen: true, follow: later })
  assert.ok(f.open('t1').html.includes(contact.next))
  assert.deepEqual(tab.late, [])
  tab.click('log')
  assert.match(tab.html, /Назначили повторно[\s\S]*Связались с семьёй/)
})

test('An unbound edit survives notification, declined refresh and stale submit', async t => {
  const f = await fixture(t), params = { studentId: 's1' }
  const a = f.open('t1', params), b = f.open('t1', params)
  b.edit({ plan: 'Графики' }, false)
  await a.save({ ...contact, plan: 'Сила трения' })
  await f.notify()
  assert.equal(b.update.hidden, false)
  f.confirms.push(false)
  b.click('refresh')
  assert.equal(b.fields.plan.value, 'Графики')
  await b.save({}, '', /изменилась/)
  assert.equal(b.fields.plan.value, 'Графики')
  assert.equal(f.api('t1').get('staff').contacts[0].plan, 'Сила трения')
  b.click('refresh')
  assert.equal(b.fields.plan.value, 'Сила трения')
  const renders = b.renders
  b.close()
  await f.notify()
  assert.equal(b.renders, renders)
})

test('Leaving after an unbound edit keeps the last saved draft private on role change and remount', async t => {
  const f = await fixture(t), params = { studentId: 's1' }
  const tab = f.open('t1', params)
  await tab.save({ ...contact, draft: 'Разобрать закон отражения' })
  const before = snapshot(f.api('t1'))
  tab.edit({ draft: 'Сначала построить луч' }, false)
  f.confirms.push(false)
  tab.click('day')
  assert.equal(tab.fields.draft.value, 'Сначала построить луч')
  tab.close()
  const helper = f.open('a1', params)
  assert.doesNotMatch(helper.html, /закон отражения|построить луч/)
  assert.equal(f.open('t1', params).fields.draft.value, 'Разобрать закон отражения')
  assert.deepEqual(snapshot(f.api('t1')), before)
})

const settle = () => new Promise(resolve => setImmediate(resolve))

test('Shell role picker cancels or confirms a sensitive switch without carrying data to a1', async t => {
  const f = await fixture(t)
  let current, activeUser = 't1', agree = false
  const prompts = [], nodes = new Map()
  const history = {
    state: { section: 'desk', role: 't1', p: { studentId: 's4' } },
    replaceState(value) { this.state = value }, pushState(value) { this.state = value }
  }
  const node = () => ({
    dataset: {}, classList: { remove() {} }, handlers: {}, innerHTML: '',
    ownerDocument: { defaultView: { setTimeout, clearTimeout, setInterval() {}, clearInterval() {},
      addEventListener() {}, removeEventListener() {} } },
    setAttribute() {}, after() {}, append(child) { child.isConnected = true; current = child },
    remove() { this.isConnected = false },
    addEventListener(name, fn) { this.handlers[name] = fn },
    removeEventListener(name) { delete this.handlers[name] },
    querySelector(s) { return s === '[role=alert]' ? {} : null }
  })
  function get(id) {
    if (!nodes.has(id)) nodes.set(id, node())
    return nodes.get(id)
  }
  const shell = vm.createContext({
    catalog, modules: new Map(Object.entries(f.modules)), history, location: { hash: '#desk' },
    addEventListener() {}, window: { scrollTo() {} }, todayScreen() {}, folderWriter: () => ({ stop() {} }),
    desktopCopies: () => ({ start() {}, changed() {} }),
    sessionStorage: { getItem: () => activeUser, setItem(k, v) { activeUser = v } },
    localStorage: { getItem: () => null },
    document: { querySelector: s => get(s.slice(1)), getElementById: get, createElement: node,
      documentElement: node(), body: node(), addEventListener() {} },
    databaseLayer(c, users, ready) { return { ...f.db, async start() { ready() } } },
    confirm(message) { prompts.push(message); return agree },
    console: { error(err) { throw err } }, setTimeout, clearTimeout
  })
  new vm.Script(read('app-shell.js'), { filename: 'app-shell.js' }).runInContext(shell)
  const role = get('role'), teacher = current, form = parseForm(teacher.innerHTML)
  const text = 'Обсудить частный план по оптике'
  form.elements.note.value = text
  teacher.handlers.input({ target: { form } })
  const switchTo = id => { role.value = id; role.onchange() }
  switchTo('a1')
  assert.equal(role.value, 't1')
  assert.equal(activeUser, 't1')
  assert.equal(teacher.isConnected, true)
  assert.match(prompts[0], /сохраняется/)
  agree = true
  switchTo('a1')
  assert.equal(prompts.length, 2)
  assert.equal(activeUser, 'a1')
  assert.equal(teacher.isConnected, false)
  assert.equal(history.state.role, 'a1')
  assert.deepEqual(Object.keys(history.state.p), [])
  shell.navigate('desk')
  await settle()
  assert.equal(current.dataset.module, 'desk')
  assert.ok(!current.innerHTML.includes(text))
  assert.ok(!JSON.stringify(history.state).includes(text))
  assert.ok(!prompts.join('').includes(text))
  assert.equal(f.api('a1').get('self'), undefined)
  assert.equal(f.api('t1').get('staff'), undefined)
  switchTo('t1')
  shell.navigate('desk')
  assert.equal(parseForm(current.innerHTML).elements.note.value, text)
  assert.equal(prompts.length, 2)
  switchTo('a1')
})

test('Private contact flush survives immediate role change, never opens for another user or pupil', async t => {
  const f = await fixture(t), owner = f.api('t1'), params = { studentId: 's4' }
  await f.grant('s4')
  const tab = f.open('t1', params)
  await tab.save({ ...contact, draft: 'Перевод единиц' })
  const committed = owner.get('staff')
  const draft = 'Оптика </textarea><b>секрет</b>'
  tab.edit({ draft, closed: true })
  assert.match(tab.warning(), /сохраняется/)
  tab.close()
  const assistant = f.open('a1', params)
  const back = f.open('t1', params)
  await settle()
  assert.equal(assistant.renders, 1)
  assert.deepEqual(owner.get('staff'), committed)
  assert.equal(owner.get('team'), undefined)
  assert.deepEqual(owner.get('self').drafts[0].fields, { draft, closed: 'on' })
  assert.equal(owner.audit().at(-1).key, 'self:t1')
  assert.equal(back.fields.draft.value, draft)
  assert.equal(back.fields.closed.checked, true)
  assert.ok(back.html.includes(esc(draft)))
  assert.doesNotMatch(back.html, /<b>секрет/)
  assert.doesNotMatch(f.open('t1', { studentId: 's1' }).html, /секрет|Перевод единиц/)
  for (const id of ['a1', 'p4', 's4']) {
    const api = f.api(id)
    assert.equal(api.get('self:t1'), undefined)
    assert.equal(api.get('self'), undefined)
    assert.equal(api.get('staff'), undefined)
    assert.doesNotMatch(f.open(id, params).html, /секрет|Перевод единиц/)
    await assert.rejects(api.set('self:t1', {}), /Нет права/)
  }
  f.confirms.push(false)
  await back.click('discard')
  assert.equal(back.fields.draft.value, draft)
  await back.click('discard')
  assert.deepEqual(owner.get('self').drafts, [])
  assert.deepEqual(owner.get('staff'), committed)
  assert.equal(back.fields.draft.value, 'Перевод единиц')
  assert.equal(back.fields.closed.checked, false)
})

test('Private report and review remain isolated across role changes until explicit submission', async t => {
  const f = await fixture(t), owner = f.api('t1'), aide = f.api('a1')
  const id = await assign(f)
  const a = f.open('a1')
  a.edit({ text: 'Проверяю оси графика' })
  a.hide()
  a.close()
  const day = f.open('t1')
  await settle()
  assert.equal(aide.get('self').drafts[0].fields.text, 'Проверяю оси графика')
  assert.equal(owner.get('self:a1'), undefined)
  assert.equal(owner.get('self'), undefined)
  assert.equal(owner.get('team').tasks[0].state, 'open')
  await day.click('tasks', id)
  assert.doesNotMatch(day.html, /Проверяю оси графика/)
  const resume = f.open('a1')
  assert.equal(resume.fields.text.value, 'Проверяю оси графика')
  await resume.save({ text: 'Оси проверены' }, 'review')
  assert.deepEqual(aide.get('self').drafts, [])
  assert.equal(owner.get('team').tasks[0].report, 'Оси проверены')
  await f.notify()
  day.edit({ text: 'Проверить единицы скорости', revised: later })
  day.tick()
  await settle()
  assert.equal(day.warning(), '')
  day.close()
  const shared = owner.get('team')
  assert.equal(shared.tasks[0].state, 'review')
  assert.equal(shared.tasks[0].due, due)
  assert.doesNotMatch(JSON.stringify(shared), /единицы скорости/)
  assert.doesNotMatch(f.open('a1').html, /единицы скорости/)
  const review = f.open('t1')
  assert.equal(review.fields.revised.value, later)
  assert.equal(review.fields.text.value, 'Проверить единицы скорости')
  await review.save({}, 'redo')
  assert.deepEqual(owner.get('self').drafts, [])
  assert.equal(owner.get('team').tasks[0].due, later)
  assert.match(f.open('a1').html, /единицы скорости/)
})

test('Local minute boundary, sorted reminders, live report, timer and midnight', async t => {
  const f = await fixture(t)
  const id = await assign(f)
  const other = await assign(f, { title: 'Разобрать закон Ома', due: later })
  await f.open('t1', { studentId: 's1' }).save(contact)
  const day = f.open('t1'), helper = f.open('a1')
  assert.match(day.html, /Обсудить план по оптике[\s\S]*Проверить график скорости[\s\S]*Разобрать закон Ома/)
  assert.deepEqual(day.late, [earlier])
  assert.deepEqual(helper.late, [])
  helper.edit({ text: 'Проверены подписи осей' })
  const initial = helper.renders
  f.advance(1)
  day.tick()
  helper.tick()
  assert.deepEqual(day.late, [earlier, due])
  assert.deepEqual(helper.late, [due])
  f.advance(2)
  helper.focus()
  assert.deepEqual(helper.late, [due, later])
  assert.equal(helper.renders, initial)
  assert.equal(helper.fields.text.value, 'Проверены подписи осей')
  day.click('tasks', other)
  assert.ok(day.html.includes('data-task="' + other + '"'))
  assert.ok(!day.html.includes('data-task="' + id + '"'))
  const next = f.open('t1')
  f.advance(14 * 60)
  next.tick()
  assert.match(next.html, /30\.12\.2026/)
})

test('Assignment validation and teacher-only authority when a shared copy diverges', async t => {
  const f = await fixture(t), teacher = f.open('t1'), staff = f.api('t1'), a = f.api('a1')
  teacher.click('create')
  assert.doesNotMatch(teacher.html, /Ученик 04/)
  for (const bad of [{ studentId: 's4' }, { title: '  ' }, { due: '2026-02-31T12:21' }, { due: '2026-12-29T24:00' }]) {
    await teacher.save({ ...assignment, ...bad }, '', /Не удалось/)
  }
  assert.deepEqual(snapshot(staff), [undefined, undefined, []])
  await teacher.save(assignment)
  const original = a.get('team').tasks[0]
  for (const copy of [{ state: 'done' }, { state: 'review', report: '  ' },
    { state: 'review', report: 'Сдано', due: later }, { state: 'review', report: 'Сдано', rev: 7 }]) {
    await a.update('team', db => ({ ...db, tasks: [{ ...original, rev: 2, ...copy }] }))
    const day = f.open('t1')
    assert.ok(day.html.includes(original.title))
    day.click('tasks', original.id)
    assert.match(day.html, /В работе/)
    assert.doesNotMatch(day.html, /Принято|value="done"/)
    day.close()
  }
  assert.deepEqual(staff.get('staff').tasks, [original])
})

test('Report, return with new deadline, resubmit, accept, audit and reject stale decisions', async t => {
  const f = await fixture(t), owner = f.api('t1')
  const id = await assign(f, { due: earlier })
  const helper = f.open('a1'), staleHelper = f.open('a1')
  assert.deepEqual(helper.late, [earlier])
  assert.doesNotMatch(helper.html, /value="done"|value="redo"|data-act="log"/)
  await helper.save({ text: '  ' }, 'review', /результат/)
  await helper.save({ text: 'Подписаны оси' }, 'review')
  await staleHelper.save({ text: 'Устаревший отчёт' }, 'review', /изменилась/)
  assert.deepEqual(helper.late, [])
  assert.equal(owner.get('staff').tasks[0].state, 'open')
  const teacher = f.open('t1'), staleTeacher = f.open('t1')
  for (const tab of [teacher, staleTeacher]) tab.click('tasks', id)
  assert.deepEqual(teacher.late, [])
  await teacher.save({ text: '' }, 'redo', /доработать/)
  await teacher.save({ text: 'Проверить размерность', revised: later }, 'done', /срок/)
  await teacher.save({}, 'redo')
  const afterReturn = snapshot(owner)
  await staleTeacher.save({}, 'done', /изменилась/)
  assert.deepEqual(snapshot(owner), afterReturn)
  await f.notify()
  assert.match(helper.html, /Проверить размерность/)
  assert.equal(owner.get('team').tasks[0].due, later)
  assert.deepEqual(helper.late, [])
  f.advance(3)
  helper.tick()
  assert.deepEqual(helper.late, [later])
  await helper.save({ text: 'Указаны м/с' }, 'review')
  await f.notify()
  assert.match(teacher.html, /Указаны м\/с/)
  await teacher.save({ text: 'Проверено' }, 'done')
  const [staff, team, audit] = snapshot(owner)
  assert.deepEqual(staff.tasks, team.tasks)
  assert.equal(staff.tasks[0].state, 'done')
  assert.equal(staff.tasks[0].rev, 5)
  assert.deepEqual(staff.history.map(h => h.rev), [1, 3, 5])
  assert.deepEqual(staff.history.slice(1).map(({ evidence: e }) => [e.actor, e.rev, e.detail, e.due]), [
    ['a1', 2, 'Подписаны оси', earlier], ['a1', 4, 'Указаны м/с', later]
  ])
  assert.deepEqual(team.history.map(h => [h.actor, h.rev]), [['t1', 1], ['a1', 2], ['t1', 3], ['a1', 4], ['t1', 5]])
  assert.ok(team.history.every(h => h.taskId === id && h.studentId === 's2' && Number.isFinite(h.at)))
  assert.equal(audit.length, 8)
  assert.deepEqual(audit.filter(h => h.actor === 'a1').map(h => h.key), ['team', 'team'])
  teacher.click('log')
  assert.equal((teacher.html.match(/Отчёт передан на проверку/g) || []).length, 2)
  assert.match(teacher.html, /Принято[\s\S]*Указаны м\/с[\s\S]*Проверить размерность[\s\S]*Подписаны оси/)
  assert.ok(!f.open('t1').html.includes(assignment.title))
  const accepted = f.open('a1')
  assert.match(accepted.html, /Принято преподавателем/)
  assert.deepEqual(accepted.late, [])
  await f.api('a1').update('team', db => ({ ...db, history: [] }))
  const archive = f.open('t1')
  archive.click('log')
  assert.match(archive.html, /Принято[\s\S]*Указаны м\/с[\s\S]*Проверить размерность[\s\S]*Подписаны оси/)
  assert.equal((archive.html.match(/Отчёт передан на проверку/g) || []).length, 2)
  assert.deepEqual(owner.get('staff'), staff)
})

test('Second reducer rejects a stale approval without committing the first write or history', async t => {
  const f = await fixture(t), owner = f.api('t1')
  const id = await assign(f)
  await f.open('a1').save({ text: 'Проверен масштаб' }, 'review')
  const teacher = f.open('t1')
  teacher.click('tasks', id)
  await owner.update('staff', db => ({ ...db, tasks: [{ ...db.tasks[0], rev: 3 }] }))
  const before = snapshot(owner)
  await teacher.save({}, 'done', /изменилась/)
  assert.deepEqual(snapshot(owner), before)
  assert.equal(owner.get('team').tasks[0].state, 'review')
})
