// Run with node --test desk/tests.cjs in modules. No browser or dependencies.
'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')

let desk
global.DD = { register(id, mod) { assert.equal(id, 'desk'); desk = mod } }
require('./app.js')
delete global.DD
global.FormData = class {
  constructor(form) { this.values = form.values }
  get(k) { return this.values[k] ?? '' }
  has(k) { return Object.hasOwn(this.values, k) }
}
global.confirm = () => true

const users = {
  t1: { id: 't1', role: 'teacher' },
  a1: { id: 'a1', role: 'assistant', group: 'g1' },
  p1: { id: 'p1', role: 'parent', child: 's1' },
  s1: { id: 's1', role: 'student', group: 'g1' }
}
const clone = structuredClone
const pupils = ['s1', 's2', 's3', 's4'].map((id, i) => ({ id, name: 'Ученик 0' + (i + 1), group: i === 3 ? 'g2' : 'g1' }))
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const day = '2026-12-29'
const past = '2026-12-28T21:00'
const future = '2026-12-30T14:00'

function classroom(data = {}, external = {}) {
  let count = 0
  const tabs = new Set()
  const open = (id, params = {}, host) => {
    let watch, dispose, leave
    const handlers = {}, alert = {}, update = {}, calls = [], writes = [], routes = []
    const root = {
      innerHTML: '', ownerDocument: host ? { defaultView: host } : undefined,
      querySelectorAll(selector) { return selector === '[data-until]' ? host.labels : [] },
      addEventListener(k, f) { handlers[k] = f },
      removeEventListener(k, f) { assert.equal(handlers[k], f); delete handlers[k] },
      querySelector(sel) { return sel === '[role=alert]' ? alert : sel === '[data-update]' ? update : null }
    }
    function storageKey(key) {
      assert.ok(key === 'team' || key === 'self' || (key === 'staff' && id === 't1'), id + ' cannot access ' + key)
      return key === 'self' ? 'self:' + id : key
    }
    const api = {
      user: users[id], students: pupils, params,
      groups: [{id:'g1',name:'10 А'},{id:'g2',name:'10 Б'}],
      today: () => day, uid: () => 'id' + (++count), esc,
      get(key, fallback) { calls.push(key); return clone(data[storageKey(key)] ?? fallback) },
      read(mod, key, fallback) { assert.equal(id, 't1'); calls.push(mod+'/'+key); return clone(external[mod+'/'+key] ?? fallback) },
      results() { assert.equal(id, 't1'); return clone(external.results || []) },
      audit() { assert.equal(id, 't1'); return clone(external.audit || []) },
      toast(msg) { calls.push(msg) },
      go(mod, p) { routes.push([mod, p]) },
      watch(fn) { watch = fn; tabs.add(fn); return () => tabs.delete(fn) },
      beforeLeave(check) { leave = check; return () => { leave = null } },
      async batch(pairs) {
        const patch = {}
        for (const [slot, fn] of pairs) {
          const key = storageKey(slot)
          const val = fn(clone(data[key]))
          assert.ok(val && typeof val === 'object' && !val.then)
          patch[key] = JSON.parse(JSON.stringify(val))
        }
        Object.assign(data, patch)
        writes.push(Object.keys(patch))
        for (const fn of tabs) if (fn !== watch) fn()
        return Object.values(clone(patch))
      },
      async update(k, f) { return (await api.batch([[k, f]]))[0] }
    }
    dispose = desk.mount(root, api)
    return {
      get html() { return root.innerHTML },
      root, alert, update, calls, writes, routes, api, handlers,
      close() { dispose(); assert.equal(Object.keys(handlers).length, 0); assert.ok(!tabs.has(watch)); assert.ok(!leave) },
      warning() { return leave() },
      edit(kind, values, id) { handlers.input({ target:{form:{dataset:{form:kind,id},values}} }) },
      click(act, id = '', form) { return handlers.click({ target: { closest: () => ({dataset: {act, id}, form}) } }) },
      type() { handlers.input({ target: {} }) },
      async save(form, values, action, id) {
        alert.textContent = ''
        await handlers.submit({ preventDefault() {}, target: { dataset: { form, id }, values }, submitter: { value: action } })
        return alert.textContent
      }
    }
  }
  return { data, open }
}
const assignment = { title: 'Проверить график пути', studentId: 's1', due: past }

test('Teacher assigns, assistant submits, teacher returns and accepts the revision', async () => {
  const { data, open } = classroom()
  const t = open('t1'), a = open('a1')
  t.click('tasks')
  assert.equal(await t.save('new', assignment), '')
  const id = data.team.tasks[0].id
  assert.match(a.html, /Просрочено/)
  assert.match(a.html, /график пути/)
  assert.equal(await a.save('step', { text: 'Оси подписаны' }, 'review', id), '')
  assert.equal(data.staff.tasks[0].state, 'open')
  assert.equal(data.team.tasks[0].state, 'review')
  assert.ok(await t.save('step', { text: '   ' }, 'redo', id))
  assert.equal(await t.save('step', { text: 'Проверить единицы' }, 'redo', id), '')
  assert.match(a.html, /Проверить единицы/)
  assert.equal(await a.save('step', { text: 'Секунды и метры' }, 'review', id), '')
  assert.equal(await t.save('step', { text: '' }, 'done', id), '')
  assert.equal(data.staff.tasks[0].state, 'done')
  assert.equal(data.team.tasks[0].state, 'done')
  assert.match(a.html, /Принято/)
  assert.doesNotMatch(a.html, /Просрочено/)
  assert.ok(await t.save('step', {}, 'done', id))
  assert.equal(t.writes.length, 3)
  assert.equal(a.writes.length, 2)
  assert.deepEqual(data.staff.history.map(h => h.rev),[1,3,5])
  assert.deepEqual(data.team.history.map(h => h.rev),[1,2,3,4,5])
  data.team.history = []
  t.click('log')
  assert.match(t.html, /Помощник/)
  assert.match(t.html, /Принято[\s\S]*Секунды и метры[\s\S]*Проверить единицы[\s\S]*Оси подписаны/)
  t.close(); a.close()
})

test('Family record survives remount, is escaped and remains teacher-only', async () => {
  const { open, data } = classroom()
  const t = open('t1', { studentId: 's4' })
  const note = '<img src=x onerror=boom()>'
  const plan = 'Повторить теплопередачу'
  const contact = { stage: 'После пробного', note, plan, next: 'Позвонить', follow: past, draft: 'Только черновик' }
  assert.equal(await t.save('contact', contact), '')
  assert.match(t.html, /&lt;img/)
  assert.doesNotMatch(t.html, /<img/)
  t.close()
  const next = open('t1')
  assert.match(next.html, /Позвонить/)
  assert.match(next.html, /Просрочено/)
  next.click('contact', 's4')
  assert.match(next.html, /Только черновик/)
  assert.match(next.html, /Повторить теплопередачу/)
  assert.equal(data.team, undefined)
  const a = open('a1', { studentId: 's4' })
  assert.doesNotMatch(a.html, /черновик|теплопередачу|Ученик 04/)
  assert.ok(await a.save('contact', contact))
  for (const id of ['p1', 's1']) {
    const denied = open(id)
    assert.deepEqual(denied.calls, [])
    assert.doesNotMatch(denied.html, /черновик|теплопередачу|Ученик 04/)
    denied.close()
  }
  a.close(); next.close()
})

test('Invalid data, cross-group assignments and role escalation never commit', async () => {
  const { open, data } = classroom()
  const t = open('t1'), a = open('a1')
  t.click('tasks')
  for (const changes of [{ studentId: 's4' }, { title: '  ' }, { due: '2026-02-31T21:00' }, { due: '2026-01-01T24:00' }]) {
    assert.ok(await t.save('new', { ...assignment, ...changes }))
  }
  assert.ok(await a.save('new', assignment))
  assert.deepEqual(data, {})
  await t.save('new', assignment)
  const id = data.team.tasks[0].id
  assert.ok(await a.save('step', {}, 'done', id))
  assert.ok(await t.save('step', {text:'Текст'}, 'review', id))
  assert.ok(await a.save('step', {text:'   '}, 'review', id))
  assert.equal(data.team.tasks[0].state, 'open')
  t.close(); a.close()
})

test('Two editors keep dirty inputs and reject stale contact writes', async () => {
  const { open, data } = classroom()
  const a = open('t1', {studentId:'s1'}), b = open('t1', {studentId:'s1'})
  const contact = { stage: 'Первое обращение', note: 'Обсудили оптику' }
  b.type()
  const before = b.html
  assert.equal(await a.save('contact', contact), '')
  assert.equal(before, b.html)
  assert.equal(b.update.hidden, false)
  assert.match(await b.save('contact', {...contact, note:'Замена'}), /изменилась/)
  assert.equal(data.staff.contacts[0].note, contact.note)
  a.close(); b.close()
})

test('Closing a follow-up survives edits and remounts until explicitly scheduled again', async () => {
  const { open, data } = classroom()
  const t = open('t1', {studentId:'s2'})
  const info = { stage:'Ждём решения', next:'Обсудить время', follow:past, plan:'Механика' }
  assert.ok(await t.save('contact', {...info, next:' '}))
  assert.ok(await t.save('contact', {...info, follow:''}))
  assert.ok(await t.save('contact', {...info, stage:'constructor'}))
  assert.equal(data.staff, undefined)
  await t.save('contact', info)
  await t.save('contact', {...info, closed:'on'})
  assert.match(t.html, /Назначить снова/)
  t.close()
  const editor = open('t1', {studentId:'s2'})
  await editor.save('contact', {...info, note:'Договорились'})
  assert.equal(data.staff.contacts[0].closed, true)
  editor.click('day')
  assert.doesNotMatch(editor.html, /Обсудить время|Просрочено/)
  editor.click('contact', 's2')
  await editor.save('contact', {...info, reopen:'on', follow:future})
  editor.click('day')
  assert.equal(data.staff.contacts[0].closed, false)
  assert.match(editor.html, /Обсудить время/)
  assert.doesNotMatch(editor.html, /Просрочено/)
  editor.click('log')
  assert.match(editor.html, /Связались с семьёй/)
  assert.match(editor.html, /Назначили повторно/)
  editor.close()
})

test('Drafts use the current plan, require confirmation for replacement and never send', () => {
  const { open, data } = classroom()
  const t = open('t1', {studentId:'s1'})
  const control = () => ({ value:'', focus(){}, setAttribute(){} })
  const f = { elements: { draft:control(), plan:control() } }
  const { draft, plan } = f.elements
  t.click('template','trial',f)
  assert.match(t.alert.textContent, /запишите план/)
  t.click('template','meet',f)
  assert.match(draft.value, /согласуем время/)
  plan.value = 'Разобрать закон Ома'
  t.click('template','trial',f)
  assert.match(draft.value, /Разобрать закон Ома/)
  const confirm = global.confirm
  try {
    global.confirm = () => false
    t.click('template','check',f)
    assert.match(draft.value, /закон Ома/)
  } finally { global.confirm = confirm }
  t.click('template','check',f)
  assert.match(draft.value, /обсудить план/)
  assert.deepEqual(data, {})
  assert.deepEqual(t.routes, [])
  t.close()
})

test('Daily view combines only relevant external records, with scoped links and no automatic writes', () => {
  const lesson = { id:'one', group:'g1', title:'Сила <трения>', start:day+'T14:00' }
  const task = { id:'m', group:'g1', title:'Закон Ома', due:past }
  const external = {
    'office/public': { lessons:[
      lesson, {...lesson, id:'two', title:'Отменённый урок', cancelled:true},
      {...lesson, id:'am', title:'Давление', start:day+'T08:00'},
      {...lesson, id:'other', title:'Через день', start:future},
      {...lesson, id:'missed', title:'Упругость', start:past}
    ]},
    'office/home:s1': { attendance:{ missed:'absent', two:'absent', other:'absent' } },
    'office/home:s4': { attendance:{ missed:'absent' } },
    'ledger/home:s1': { balance:800, dueDate:past.slice(0,10), nextAmount:250 },
    'ledger/home:s2': { balance:-500, dueDate:past.slice(0,10) },
    'inbox/s2': { threads:[{status:'open',taskId:'m',id:'s2-pupil',messages:[],updatedAt:3}, {status:'closed',id:'closed',messages:[],updatedAt:4}] },
    'inbox/family:s1': { threads:[{status:'open',teacherOnly:true,id:'s1-family',messages:[],updatedAt:2},
      {status:'open',teacherOnly:true,id:'earlier',messages:[],updatedAt:1}] },
    'work/public': { tasks:[task,{...task,id:'n',title:'Линзы',group:'g2'}, {...task,id:'x',title:'Будущее задание',due:future}] },
    'work/s1': { papers:{m:[{review:{redo:true}}, {at:1}]} },
    'work/s2': { papers:{m:[{review:{redo:false}}]} },
    'work/s3': { papers:{m:[{review:{redo:true}}]} },
    results:[
      {studentId:'s1',skill:2,label:'Ускорение',correct:true,at:3},
      {studentId:'s1',skill:2,label:'Исправленная ошибка',correct:false,at:1},
      {studentId:'s1',skill:9,label:'Плотность',correct:false,at:4},
      {studentId:'s4',skill:3,label:'Другая группа',correct:true,at:6}
    ]
  }
  const { open, data } = classroom({},external)
  const t = open('t1')
  assert.ok(t.html.indexOf('Давление') < t.html.indexOf('Сила &lt;трения&gt;'))
  assert.doesNotMatch(t.html, /Отменённый урок|Через день|Исправленная ошибка|Другая группа|Будущее задание|500 ₽/)
  for (const s of ['Упругость','Оплата просрочена','800 ₽','250 ₽','Ждёт проверки','Не сдано в срок','Доработка просрочена',
    'Вопросы семьи','Вопросы ученика','Похвалить','Ускорение','Повторить','Плотность']) assert.ok(t.html.includes(s), s)
  assert.equal((t.html.match(/Упругость/g)||[]).length,1)
  assert.equal((t.html.match(/Закон Ома/g)||[]).length,2)
  for (const [,id] of t.html.matchAll(/data-act="go" data-id="(\d+)"/g)) t.click('go', id)
  for (const target of [
    ['office',{lessonId:'one'}], ['ledger',{studentId:'s1'}], ['inbox',{studentId:'s2',threadId:'s2-pupil',family:false}],
    ['skills',{studentId:'s1',skill:9}], ['skills',{studentId:'s1',lessonId:'missed'}],
    ['work',{studentId:'s3',taskId:'m'}], ['inbox',{studentId:'s1',threadId:'s1-family',family:true}]
  ]) assert.ok(t.routes.some(r => JSON.stringify(r) === JSON.stringify(target)), JSON.stringify(target))
  assert.deepEqual(data, {})
  t.close()
  const assistant = open('a1')
  assert.deepEqual(assistant.calls, ['team'])
  assert.doesNotMatch(assistant.html, /Оплата|Плотность|Ученик 04/)
  assistant.close()
})

test('Changing the shared mirror alone cannot mark a teacher assignment complete', async () => {
  const { open, data } = classroom()
  const teacher = open('t1')
  await teacher.save('new', assignment)
  teacher.close()
  const t = data.team.tasks[0]
  t.state = 'done'
  t.checked = 1
  data.team.tasks.push({...t, id:'outside', state:'review', studentId:'s4', title:'Чужая группа'})
  const other = open('t1')
  assert.match(other.html, /В работе/)
  assert.match(other.html, /Просрочено/)
  assert.doesNotMatch(other.html, /Чужая группа|Принято/)
  assert.ok(await other.save('step', {}, 'done', t.id))
  assert.equal(data.staff.tasks[0].state,'open')
  const a = open('a1')
  assert.doesNotMatch(a.html, /Чужая группа|Ученик 04/)
  a.close(); other.close()
})

test('Competing reports, changed evidence and a stale approval cannot overwrite other work', async () => {
  const { open, data } = classroom()
  const t = open('t1')
  await t.save('new', assignment)
  t.click('tasks')
  const first = open('a1'), second = open('a1')
  const id = data.team.tasks[0].id
  second.type()
  await first.save('step', {text:'Первая версия'}, 'review', id)
  assert.ok(await second.save('step', {text:'Вторая версия'}, 'review', id))
  assert.equal(data.team.tasks[0].report,'Первая версия')
  const stale = open('t1')
  stale.click('tasks')
  stale.type()
  const clean = clone(data.team)
  data.team.tasks[0].report = 'Чужая замена'
  assert.ok(await t.save('step', {}, 'done', id))
  assert.equal(data.staff.tasks[0].state,'open')
  data.team = clean
  assert.equal(await t.save('step', {text:'Исправить оси',revised:future}, 'redo', id),'')
  assert.equal(data.staff.tasks[0].due,future)
  assert.equal(data.team.tasks[0].due,future)
  assert.doesNotMatch(first.html,/Просрочено/)
  assert.ok(await stale.save('step', {}, 'done', id))
  assert.equal(data.staff.tasks[0].state,'redo')
  assert.equal(data.team.tasks[0].state,'redo')
  assert.equal(stale.writes.length,0)
  for (const tab of [first,second,stale,t]) tab.close()
})

test('A failed second reducer rolls back the review and leaves the report visible', async () => {
  const { open, data } = classroom()
  const t = open('t1')
  await t.save('new', assignment)
  const a = open('a1')
  const id = data.team.tasks[0].id
  await a.save('step', {text:'Проверены подписи'}, 'review', id)
  t.click('tasks',id)
  data.staff.tasks[0].rev += 1
  const before = clone(data)
  assert.ok(await t.save('step', {}, 'done', id))
  assert.deepEqual(data,before)
  assert.match(t.html, /Проверены подписи/)
  t.close(); a.close()
})

test('Overdue minute comparison is strict; focus and timer update labels without replacing a draft', async context => {
  let clock = '13:59:40', tick, focus
  context.mock.method(Date.prototype,'toTimeString', () => clock)
  const deadline = day+'T14:00'
  const host = {
    labels:[{dataset:{until:deadline},textContent:''}],
    setInterval(fn) { tick = fn; return 7 },
    clearInterval(k) { assert.equal(k,7); tick = null },
    addEventListener(k,fn) { assert.equal(k,'focus'); focus = fn },
    removeEventListener(k,fn) { assert.equal(k,'focus'); assert.equal(focus,fn); focus = null }
  }
  const { open } = classroom()
  const t = open('t1')
  await t.save('new',{...assignment, due:deadline})
  const a = open('a1',{},host)
  a.type()
  const before = a.html
  clock = '14:00:59'
  tick()
  assert.equal(host.labels[0].textContent,'')
  clock = '14:01:00'
  focus()
  assert.match(host.labels[0].textContent, /Просрочено/)
  assert.equal(a.html,before)
  t.close(); a.close()
  assert.equal(focus,null)
  assert.equal(tick,null)
})

test('Persistence failure is visible and a disposed tab never paints after save', async () => {
  const { open, data } = classroom()
  const t = open('t1')
  t.click('create')
  t.type()
  const before = t.html, original = t.api.batch
  t.api.batch = async () => { throw Error('Ошибка базы') }
  assert.match(await t.save('new',assignment),/Ошибка базы/)
  assert.equal(t.html,before)
  assert.deepEqual(data,{})
  let commit
  t.api.batch = pairs => new Promise(resolve => { commit = () => resolve(original(pairs)) })
  const waiting = t.save('new',assignment)
  t.close()
  commit()
  await waiting
  assert.equal(t.html,before)
  assert.ok(!t.calls.includes('Сохранено'))
  assert.equal(data.team.tasks.length,1)
})

test('Work suppresses solved automatic exercises, keeps a required photo and an explicit revision', () => {
  const problems = ['throw-time','throw-height-range','throw-double-speed','throw-graph','throw-statements','incline-acc','incline-mass','tower']
  const external = {
    'work/public': { tasks:problems.map(problemId => ({id:problemId,problemId,title:'Пример '+problemId,group:'g2',due:past})) },
    'work/s4': {
      progress:Object.fromEntries(problems.map(p => [p,{status:'correct'}])),
      papers:{ 'throw-time':[{review:{redo:true}}] }
    }
  }
  const t = classroom({},external).open('t1')
  assert.equal((t.html.match(/Пример /g)||[]).length,2)
  assert.match(t.html, /Доработка просрочена[\s\S]*Пример throw-time/)
  assert.match(t.html, /Не сдано в срок[\s\S]*Пример tower/)
  t.close()
})

test('Family-optics route stays bound to the original pupil and thread, or stops when the thread closes', () => {
  const thread = (id, updatedAt) => ({ id, status:'open', updatedAt, messages:[{body:'Содержание переписки'}] })
  const target = thread('family-optics',2)
  const external = {
    'inbox/family:s1':{threads:[thread('older',1),target]},
    'inbox/s1':{threads:[thread('same-pupil',3)]},
    'inbox/s2':{threads:[thread('pupil-force',4)]}
  }
  const view = classroom({},external).open('t1')
  const match = view.html.match(/Вопросы семьи<\/small>[\s\S]*?data-act="go" data-id="(\d+)"/)
  assert.ok(match)
  assert.doesNotMatch(view.html,/Содержание переписки/)
  view.click('go',match[1])
  assert.deepEqual(view.routes,[['inbox',{studentId:'s1',threadId:'family-optics',family:true}]])
  target.status = 'closed'
  view.click('go',match[1])
  assert.equal(view.routes.length,1)
  assert.match(view.alert.textContent,/Переписка изменилась/)
  view.close()
})

const settled = () => new Promise(resolve => setImmediate(resolve))

test('Leaving flushes contact deltas to self. Only the right pupil and user restore them', async () => {
  const {open, data} = classroom()
  const t = open('t1',{studentId:'s4'})
  const fields = {stage:'Первое обращение',draft:'Обсудить <линзу>'}
  t.edit('contact',fields)
  assert.match(t.warning(), /сохраняется/)
  await settled()
  assert.equal(t.warning(),'')
  assert.deepEqual(data['self:t1'].drafts[0].fields,{draft:fields.draft})
  assert.equal(data.staff,undefined)
  assert.equal(data.team,undefined)
  t.close()
  for (const id of ['a1','s1','p1','t1']) {
    const other = open(id,{studentId:'s1'})
    assert.doesNotMatch(other.html,/Обсудить/)
    other.close()
  }
  const back = open('t1')
  assert.match(back.html,/Обсудить &lt;линзу&gt;/)
  assert.ok(await back.save('contact',{...fields, next:'Звонок'}))
  assert.equal(data['self:t1'].drafts.length,1)
  assert.equal(await back.save('contact',fields),'')
  assert.deepEqual(back.writes,[['staff','self:t1']])
  assert.equal(data['self:t1'].drafts.length,0)
  back.close()
})

test('New assignment survives internal navigation and remount, then clears atomically', async () => {
  const {open,data} = classroom()
  const t = open('t1')
  t.click('create')
  const values = {...assignment, studentId:'s3'}
  t.edit('new',values)
  await t.click('day')
  assert.match(t.html,/Мои черновики/)
  assert.equal(data.team,undefined)
  t.close()
  const again = open('t1')
  assert.match(again.html,/value="s3" selected/)
  assert.match(again.html,/Проверить график пути/)
  assert.equal(await again.save('new',values),'')
  assert.deepEqual(again.writes,[['staff','team','self:t1']])
  assert.deepEqual(data['self:t1'].drafts,[])
  again.close()
})

test('Assignment switches preserve separate reports and private teacher feedback', async () => {
  const {open,data} = classroom()
  const t = open('t1')
  await t.save('new',assignment)
  await t.save('new',{...assignment,due:future})
  const [second,first] = data.team.tasks.map(t => t.id)
  const a = open('a1')
  a.edit('step',{text:'Масштаб'},first)
  await a.click('tasks',second)
  a.edit('step',{text:'Деления'},second)
  a.close()
  await settled()
  assert.doesNotMatch(JSON.stringify(data.team),/Масштаб|Деления/)
  const back = open('a1')
  assert.match(back.html,/>Деления<\/textarea>/)
  await back.click('tasks',first)
  assert.match(back.html,/>Масштаб<\/textarea>/)
  assert.equal(await back.save('step',{text:'Масштаб'},'review',first),'')
  assert.deepEqual(data['self:a1'].drafts.map(d => d.id),[second])
  t.click('tasks',first)
  t.edit('step',{text:'Уточнить единицы',revised:future},first)
  t.close()
  await settled()
  assert.doesNotMatch(back.html,/Уточнить единицы/)
  const review = open('t1')
  assert.match(review.html,/Уточнить единицы/)
  assert.match(review.html,/name="revised" value="2026-12-30T14:00"/)
  await review.click('discard')
  assert.deepEqual(data['self:t1'].drafts,[])
  assert.equal(data.team.tasks[0].state,'review')
  review.close(); back.close()
})

test('New task or contact revisions invalidate a draft. Another tab cannot erase a newer draft', async () => {
  const {open,data} = classroom()
  const t = open('t1')
  await t.save('new',assignment)
  const a = open('a1'), id = data.team.tasks[0].id
  a.edit('step',{text:'Прежний отчёт'},id)
  a.close()
  await settled()
  Object.assign(data.team.tasks[0],{rev:3, state:'redo', feedback:'Иной срок'})
  const next = open('a1')
  assert.doesNotMatch(next.html,/Прежний отчёт/)
  assert.match(next.html,/Иной срок/)
  next.close()
  t.click('contact','s1')
  t.edit('contact',{stage:'Первое обращение',note:'Первая версия'})
  t.warning()
  await settled()
  const other = open('t1',{studentId:'s1'})
  other.edit('contact',{stage:'Первое обращение',note:'Вторая версия'})
  other.warning()
  await settled()
  assert.match(await t.save('contact',{stage:'Первое обращение',note:'Первая версия'}),/другой вкладке/)
  assert.equal(data.staff.contacts,undefined)
  assert.equal(data['self:t1'].drafts[0].fields.note,'Вторая версия')
  data.staff.contacts = [{studentId:'s1',rev:1,note:'Изменено'}]
  const latest = open('t1',{studentId:'s1'})
  assert.match(latest.html,/Изменено/)
  assert.doesNotMatch(latest.html,/Вторая версия/)
  t.close(); other.close(); latest.close()
})

test('A private write failure keeps the warning. Submit waits for a pending write without resurrection', async () => {
  const {open,data} = classroom()
  const tab = open('t1',{studentId:'s2'})
  const values = {stage:'Первое обращение',plan:'Сила и ускорение'}
  const update = tab.api.update
  tab.api.update = async () => { throw Error('Сбой записи') }
  tab.edit('contact',values)
  tab.warning()
  await settled()
  assert.match(tab.warning(),/не сохранены/)
  let release
  tab.api.update = (...args) => new Promise(resolve => { release = () => resolve(update(...args)) })
  tab.edit('contact',values)
  tab.warning()
  const save = tab.save('contact',values)
  assert.match(tab.warning(),/не завершено/)
  release()
  assert.equal(await save,'')
  assert.deepEqual(data['self:t1'].drafts,[])
  assert.equal(tab.warning(),'')
  tab.close()
})

test('Idle autosave coalesces edits and a rapid remount picks up the finishing write', async () => {
  const {open,data} = classroom()
  const timers = new Set()
  const host = {
    setTimeout(fn) { timers.add(fn); return fn }, clearTimeout(fn) { timers.delete(fn) },
    setInterval() {}, clearInterval() {}, addEventListener() {}, removeEventListener() {}
  }
  const t = open('t1',{studentId:'s2'},host)
  const update = t.api.update
  let release
  t.api.update = (...args) => new Promise(resolve => { release = () => resolve(update(...args)) })
  t.edit('contact',{stage:'Первое обращение',note:'Скорость'})
  t.edit('contact',{stage:'Первое обращение',note:'Скорость волны'})
  assert.equal(timers.size,1)
  const [fire] = timers
  fire()
  t.close()
  const back = open('t1')
  assert.doesNotMatch(back.html,/Скорость волны/)
  release()
  await settled()
  assert.match(back.html,/Скорость волны/)
  assert.equal(data['self:t1'].drafts.length,1)
  assert.equal(timers.size,0)
  back.close()
})
