'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
let mount;
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : [Clock.now()])); }
  static now() { return Clock.fixed ?? Date.now(); }
}
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), {
  Date: Clock,
  DD: { register(id, module) { assert.equal(id, 'inbox'); mount = module.mount; } }
});

const accounts = {
  t1: { role: 'teacher' }, a1: { role: 'assistant', group: 'g1' },
  ...Object.fromEntries([1, 2, 3, 4].flatMap(i => [
    ['s' + i, { role: 'student', group: i === 4 ? 'g2' : 'g1' }],
    ['p' + i, { role: 'parent', child: 's' + i }]
  ]))
};
function classData() {
  return {
    'work/public': { tasks: [
      { id: 'force', title: 'Сила трения', group: 'g1', problemId: 'incline-acc', due: new Date(Clock.now() + 600000).toISOString() },
      { id: 'field', title: 'Поле', group: 'g2', due: '2020-01-01T10:00' }
    ] },
    'office/public': { lessons: [
      { id: 'L1', title: 'Волны', group: 'g1', start: new Date(Clock.now() + 300000).toISOString() }
    ] }
  };
}
let seq = 0;
function open(data, id, params = {}, overrides = {}) {
  const user = { id, name: id, ...accounts[id] };
  const listeners = {}, callbacks = new Set(), calls = [], reads = [], timers = new Map();
  const leaveChecks = new Set();
  const root = {
    ownerDocument: { defaultView: {
      setTimeout(fn, ms) { const id = ++seq; timers.set(id, {fn, ms}); return id; },
      clearTimeout(id) { timers.delete(id); }
    } },
    addEventListener: (name, fn) => listeners[name] = fn,
    removeEventListener: name => delete listeners[name],
    querySelector: () => null
  };
  const read = (mod, key, fallback) => {
    reads.push(mod + '/' + key);
    return structuredClone(data[mod + '/' + (key === 'self' ? 'self:' + id : key)] ?? fallback);
  };
  const students = ['s1', 's2', 's3', 's4'].filter(s => id === 't1' || id === s || user.child === s ||
    (id === 'a1' && accounts[s].group === 'g1')).map(s => ({ id: s, name: s, group: accounts[s].group }));
  const api = {
    user, params, students, studentId: students[0].id,
    today: () => new Date(Clock.now() - new Clock().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    groups: Array.from(new Set(students.map(p => p.group)), group => ({ id: group, name: group })),
    get: (k, fallback) => read('inbox', k, fallback), read,
    async batch(pairs, checks = []) {
      assert.equal(pairs.length, 1);
      for (const [module, key, guard] of checks) {
        const result = guard(structuredClone(data[module + '/' + key]));
        assert.equal(result, true);
      }
      return [await api.update(...pairs[0])];
    },
    async update(key, fn) {
      const dest = 'inbox/' + (key === 'self' ? 'self:' + id : key);
      const result = fn(structuredClone(data[dest]));
      data[dest] = structuredClone(result);
      return structuredClone(result);
    },
    watch(fn) { callbacks.add(fn); return () => callbacks.delete(fn); },
    uid: () => 'uid-' + ++seq, toast() {},
    esc: x => String(x ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'),
    go: (mod, options) => calls.push([mod, structuredClone(options)]),
    beforeLeave(fn) { leaveChecks.add(fn); return () => leaveChecks.delete(fn); },
    ...overrides
  };
  const dispose = mount(root, api);
  return {
    api, root, calls, listeners, callbacks, reads, timers, dispose, html: () => root.innerHTML,
    pending: () => [...leaveChecks].map(fn => fn()).find(Boolean) || '',
    leaveChecks,
    tick() { const [key, timer] = timers.entries().next().value; timers.delete(key); timer.fn(); },
    input: (name, value, checked) => listeners.input({ target: { name, value, checked } }),
    click: (action, value = '', textContent = '') => listeners.click({ type: 'click', preventDefault() {},
      target: { closest: () => ({ dataset: { do: action, value }, textContent }) } }),
    submit: form => listeners.submit({ type: 'submit', preventDefault() {}, target: { dataset: { form } } }),
    refresh: () => callbacks.forEach(fn => fn())
  };
}

test('task appeal, assistant handoff, teacher reply, reload and navigation', async () => {
  const data = classData();
  const s = open(data, 's1', { taskId: 'force', topic: 'appeal' });
  assert.match(s.html(), /Пересмотр балла/);
  s.input('message', '<img onerror=x> Проверьте единицы');
  await s.submit('new');
  assert.doesNotMatch(s.html(), /<img/);
  const a = open(data, 'a1');
  a.input('reply', 'Уточню');
  await a.submit('reply');
  await a.click('handoff');
  assert.match(a.html(), /передан преподавателю/);
  const t = open(data, 't1');
  t.input('reply', 'Укажите силу в ньютонах');
  await t.submit('reply');
  const back = open(data, 's1', { taskId: 'force' });
  assert.match(back.html(), /Укажите силу/);
  await back.click('task', 'force');
  assert.deepEqual(back.calls, [['work', { taskId: 'force', studentId: 's1' }]]);
  assert.equal(data['inbox/s1'].threads[0].messages.length, 4);
  s.dispose();
  assert.equal(s.callbacks.size, 0);
  assert.equal(s.timers.size, 0);
  assert.deepEqual(Object.keys(s.listeners), []);
});

test('all four linked parents see their own reminders, weekly template and private teacher replies only', async () => {
  const data = classData();
  data['office/public'].lessons.push({
    id: 'G', title: 'Поле', group: 'g2', start: new Date(Clock.now() + 600000).toISOString()
  });
  for (let i = 1; i <= 4; i++) {
    const studentId = 's' + i, parent = 'p' + i;
    data['family/family:' + studentId] = { consent: { by: parent, granted: true } };
    const viewer = open(data, parent);
    await viewer.click('alerts');
    await viewer.click('previews');
    assert.match(viewer.html(), /Итоги недели/);
    assert.match(viewer.html(), i === 4 ? /Поле/ : /Сила трения/);
    assert.doesNotMatch(viewer.html(), i === 4 ? /Сила трения/ : /Поле/);
    assert.doesNotMatch(viewer.html(), /data-do="(?:task|office|lesson)"/);
    await viewer.click('absence', i === 4 ? 'G' : 'L1');
    viewer.input('message', 'Отработка для ' + studentId);
    await viewer.submit('new');
    const threadId = data['inbox/family:' + studentId].threads[0].id;
    const teacher = open(data, 't1', { studentId, family: true, threadId });
    assert.ok(teacher.html().includes('Отработка для ' + studentId));
    teacher.input('reply', 'Ответ для ' + studentId);
    await teacher.submit('reply');
    assert.ok(open(data, parent).html().includes('Ответ для ' + studentId));
    data['family/family:' + studentId].consent.by = 'unlinked';
    await viewer.click('alerts');
    assert.doesNotMatch(viewer.html(), /Итоги недели/);
    assert.match(viewer.html(), /согласие родителя/);
  }
  const assistant = open(data, 'a1');
  assert.doesNotMatch(assistant.html(), /Отработка для|Ответ для/);
  assert.ok(!assistant.reads.some(k => k.includes('family:') || k.endsWith('/s4')));
  assert.equal((open(data, 't1').html().match(/data-do="select"/g) || []).length, 4);
});

test('Desk selection scopes identical IDs to one channel, blocks ambiguous and stale routes', async () => {
  const data = classData();
  const make = (who, id = 'same') => ({
    id, status: 'open', topic: 'Вопрос', updatedAt: Clock.now(), teacherOnly: false,
    messages: [{ actor: who, name: who, role: accounts[who].role, at: Clock.now(), body: 'Сообщение от ' + who }]
  });
  data['inbox/s2'] = { threads: [make('s2')] };
  data['inbox/family:s1'] = { threads: [make('p1')] };
  const link = { studentId: 's1', threadId: 'same', family: true };
  const teacher = open(data, 't1', link);
  assert.match(teacher.html(), /Сообщение от p1/);
  assert.doesNotMatch(teacher.html(), /Сообщение от s2/);
  teacher.input('reply', 'Встреча в среду');
  await teacher.submit('reply');
  assert.equal(data['inbox/s2'].threads[0].messages.length, 1);
  assert.equal(data['inbox/family:s1'].threads[0].messages.at(-1).body, 'Встреча в среду');
  for (const stale of [link, { ...link, family: false }, { ...link, family: 'true' },
    { ...link, studentId: 's2' }, { ...link, threadId: 'missing' }]) {
    const tab = open(data, 't1', stale);
    assert.doesNotMatch(tab.html(), /data-form="(?:new|reply)"|data-do="select" data-value="[^"]+" aria-current/);
  }
  data['inbox/family:s1'].threads = [make('p1'), make('p1')];
  assert.doesNotMatch(open(data, 't1', link).html(), /data-form="(?:new|reply)"/);
  assert.doesNotMatch(open(data, 'a1', link).html(), /data-form="(?:new|reply)"/);
});

test('targeted remote refresh appends only new messages without replacing a focused reply', async () => {
  const data = classData();
  const s = open(data, 's1', { taskId: 'force' });
  s.input('message', 'Вопрос о силе трения');
  await s.submit('new');
  const root = s.root;
  const input = { name: 'reply', value: 'Мой черновик', selectionStart: 3 };
  s.input(input.name, input.value);
  root.ownerDocument.activeElement = input;
  const make = () => ({ innerHTML: '', contains: () => false, scrollTop: 42 });
  const appended = [];
  const log = { ...make(), scrollHeight: 560, clientHeight: 150,
    insertAdjacentHTML(position, html) { appended.push([position, html]); } };
  const parts = { '.ib': {}, '.ib-tabs': make(), '.ib-rows': make(), '.ib-context': make(), '.ib-log': log };
  root.querySelector = key => parts[key] || null;
  Object.defineProperty(root, 'innerHTML', { set() { assert.fail('replaced editable subtree'); } });
  const teacher = open(data, 't1');
  teacher.input('reply', 'Проверьте <проекцию>');
  await teacher.submit('reply');
  s.refresh();
  s.refresh();
  assert.equal(appended.length, 1);
  assert.equal(appended[0][0], 'beforeend');
  assert.match(appended[0][1], /Проверьте &lt;проекцию&gt;/);
  assert.doesNotMatch(appended[0][1], /Вопрос о силе/);
  assert.equal(log.scrollTop, 42);
  assert.equal(parts['.ib-rows'].scrollTop, 42);
  assert.equal(root.ownerDocument.activeElement, input);
  assert.equal(input.selectionStart, 3);
  s.dispose();
});

test('parent absence stays in family channel', async () => {
  const data = classData();
  const p = open(data, 'p1');
  await p.click('alerts');
  assert.match(p.html(), /Волны/);
  await p.click('absence', 'L1');
  await p.submit('new');
  assert.equal(data['inbox/family:s1'].threads[0].lessonId, 'L1');
  assert.equal(data['inbox/s1'], undefined);
  assert.doesNotMatch(open(data, 'a1').html(), /Волны/);
  assert.match(open(data, 't1').html(), /Волны/);
});

function addReviews(data) {
  const items = ['первый комментарий', 'повторная проверка'].map((comment, i) => {
    const id = 'paper-' + i, at = Clock.now() - (2 - i) * 60000;
    return { id, at, review: { taskId: 'force', paperId: id, at, score: i + 1, max: 3, comment, redo: !i } };
  });
  data['work/s1'] = { papers: { force: items } };
  data['work/home:s1'] = { grades: items.map(p => p.review) };
}

test('appeals retain the exact reviewed paper through resubmission, answer and Work return', async () => {
  const data = classData();
  addReviews(data);
  const args = { taskId: 'force', studentId: 's1', topic: 'appeal', paperId: 'paper-0' };
  const old = open(data, 's1', args);
  assert.match(old.html(), /первый комментарий/);
  assert.doesNotMatch(old.html(), /повторная проверка/);
  old.input('message', 'Проверьте знак в первой попытке');
  await old.submit('new');
  assert.equal(data['inbox/s1'].threads[0].paperId, 'paper-0');
  data['work/s1'].papers.force.push({ id: 'pending', at: Clock.now() });
  const t = open(data, 't1', args);
  assert.match(t.html(), /первый комментарий/);
  t.input('reply', 'Да, проверю первый вариант');
  await t.submit('reply');
  await t.click('task', 'force');
  assert.deepEqual(t.calls[0], ['work', { studentId: 's1', taskId: 'force', paperId: 'paper-0' }]);
  const other = open(data, 's1', { ...args, paperId: 'paper-1' });
  assert.match(other.html(), /повторная проверка/);
  assert.doesNotMatch(other.html(), /первый комментарий/);
  other.input('message', 'Вопрос ко второй попытке');
  await other.submit('new');
  assert.equal(data['inbox/s1'].threads.length, 2);
  assert.match(open(data, 's1', args).html(), /проверю первый вариант/);
  for (const paperId of ['pending', 'missing', 'wrong-task', 'constructor']) {
    const invalid = open(data, 's1', { ...args, paperId });
    assert.match(invalid.html(), /Попытка недоступна/);
    assert.doesNotMatch(invalid.html(), /первый комментарий|повторная проверка|data-form="reply"/);
  }
});

test('concurrent appeals and absences do not fork, preserve text, everyday questions may repeat', async () => {
  for (const [id, params] of [['s1', { taskId: 'force', topic: 'Апелляция' }], ['p1', { lessonId: 'L1', topic: 'absence' }]]) {
    const data = classData(), one = open(data, id, params), two = open(data, id, params);
    one.input('message', 'Первая вкладка');
    two.input('message', 'Мой черновик');
    await Promise.all([one.submit('new'), two.submit('new')]);
    const key = id === 'p1' ? 'inbox/family:s1' : 'inbox/s1';
    assert.equal(data[key].threads.length, 1);
    assert.match(two.html(), /уже началось/);
    assert.match(two.html(), /Мой черновик/);
    await two.click('continue');
    assert.match(two.html(), /Первая вкладка/);
    assert.match(two.html(), /Мой черновик/);
    await two.submit('reply');
    assert.equal(data[key].threads[0].messages[1].body, 'Мой черновик');
  }
  const data = classData();
  for (const topic of ['Вопрос по задаче', 'Апелляция', 'Общий', 'Общий']) {
    const s = open(data, 's1', { topic, taskId: topic === 'Общий' ? '' : 'force' });
    s.input('message', 'Уточнение');
    await s.submit('new');
  }
  assert.deepEqual(data['inbox/s1'].threads.map(t => t.code), ['question', 'appeal', 'general', 'general']);
  assert.match(open(data, 's1', { taskId: 'force', topic: 'appeal' }).html(), /data-form="reply"/);
});

test('automatic completion, photo requirement, returned and pending papers follow Work rules', async () => {
  const data = classData();
  data['inbox/self:s1'] = { quiet: { enabled: false } };
  const task = data['work/public'].tasks[0];
  task.due = new Date(Clock.now() - 3600000).toISOString();
  const record = data['work/s1'] = { progress: { 'incline-acc': { status: 'correct' }, tower: { status: 'correct' } } };
  const s = open(data, 's1');
  await s.click('alerts');
  await s.click('previews');
  assert.doesNotMatch(s.html(), /Сила трения|Срок прошёл/);
  task.problemId = 'tower';
  s.refresh();
  assert.match(s.html(), /Срок прошёл/);
  task.problemId = 'incline-acc';
  const attempts = [{ id: 'rev', review: { redo: true } }];
  record.papers = { force: attempts };
  s.refresh();
  assert.match(s.html(), /Исправьте решение/);
  attempts.push({ id: 'second' });
  s.refresh();
  assert.doesNotMatch(s.html(), /Сила трения/);
  attempts[1].review = { redo: false };
  s.refresh();
  assert.doesNotMatch(s.html(), /Сила трения/);
  record.papers = {};
  record.progress['incline-acc'].status = 'wrong';
  s.refresh();
  assert.match(s.html(), /Сила трения/);
});

test('quiet interval boundaries, ten minutes and 24 hours, cancelled lessons and minute cleanup', async t => {
  t.after(() => { Clock.fixed = undefined; });
  Clock.fixed = new Date(2026, 11, 22, 21, 59, 57).getTime();
  const data = classData();
  const lesson = data['office/public'].lessons[0];
  const task = data['work/public'].tasks[0];
  lesson.start = new Date(Clock.now() + 600001).toISOString();
  task.due = new Date(Clock.now() + 86400001).toISOString();
  const s = open(data, 's1');
  await s.click('alerts');
  assert.doesNotMatch(s.html(), /Скоро урок|Сдать задание/);
  assert.equal(s.timers.values().next().value.ms, 3000);
  Clock.fixed++;
  s.refresh();
  assert.match(s.html(), /Скоро урок/);
  assert.match(s.html(), /Сдать задание/);
  Clock.fixed += 2999;
  s.tick();
  assert.match(s.html(), /приостановлены/);
  assert.doesNotMatch(s.html(), /Скоро урок|Сдать задание/);
  Clock.fixed = new Date(2026, 11, 23, 7, 59).getTime();
  s.tick();
  assert.match(s.html(), /приостановлены/);
  Clock.fixed += 60000;
  s.tick();
  assert.match(s.html(), /Сдать задание/);
  assert.doesNotMatch(s.html(), /приостановлены|Волны/);
  lesson.start = new Date(Clock.now() + 60000).toISOString();
  lesson.cancelled = true;
  s.refresh();
  assert.doesNotMatch(s.html(), /Волны/);
  s.input('from', '08:00');
  s.input('to', '08:00');
  await s.submit('saveQuiet');
  assert.match(s.html(), /разное время/);
  s.input('to', '08:10');
  await s.submit('saveQuiet');
  const reload = open(data, 's1');
  await reload.click('alerts');
  assert.match(reload.html(), /Тихие часы до 08:10/);
  assert.match(s.html(), /приостановлены/);
  Clock.fixed += 600000;
  s.tick();
  assert.doesNotMatch(s.html(), /приостановлены/);
  s.dispose();
  assert.equal(s.timers.size, 0);
});

// Run the real database layer with one in-memory store per case. Independent
// tab caches stay stale until focus() and writes execute against the shared rows.
const database = new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'database.js'), 'utf8') + '\n;databaseLayer');
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'departments.json'), 'utf8'));
const people = Object.keys(accounts).map(id => ({ id, name: id, ...accounts[id] }));

async function scheduleRace(t) {
  Clock.fixed = +new Date('2026-02-10T12:00');
  const source = classData();
  source['office/public'].lessons[0].start = '2026-02-10T12:06';
  source['family/family:s1'] = { consent: { by: 'p1', granted: true, id: 'grant' } };
  source['office/home:s1'] = { attendance: { past: 'present' } };
  const rows = new Map(Object.entries(source).map(([id, data]) => [id, {id, data: structuredClone(data)}]));
  const errors = [], tabs = [];
  function transaction() {
    const tasks = [], writes = new Map();
    let stopped = false;
    const store = {
      getAll() { return { result: structuredClone([...rows.values()]) }; },
      get(id) {
        const req = {};
        tasks.push(() => { req.result = structuredClone(rows.get(id)); req.onsuccess(); });
        return req;
      },
      put(item) { writes.set(item.id, structuredClone(item)); }
    };
    const tx = { objectStore: () => store, abort() { stopped = true; } };
    queueMicrotask(() => {
      for (const fn of tasks) if (!stopped) fn();
      if (stopped) return tx.onabort();
      writes.forEach((value, id) => rows.set(id, value));
      tx.oncomplete();
    });
    return tx;
  }
  const indexedDB = { open() {
    const request = { result: { transaction } };
    queueMicrotask(() => request.onsuccess());
    return request;
  } };
  const tab = async (id = 'p1', params = { studentId: 's1', topic: 'absence', lessonId: 'L1' }) => {
    let focus;
    const layer = database.runInNewContext({
      indexedDB, structuredClone, Date: Clock,
      window: { addEventListener(name, fn) { if (name === 'focus') focus = fn; } },
      crypto: { randomUUID: () => 'race-' + ++seq }
    })(catalog, people, () => {}, error => errors.push(error.message));
    await layer.start();
    const api = layer.api(people.find(u => u.id === id), 'inbox');
    const handle = open(source, id, params, api);
    tabs.push(handle);
    return { ...handle, focus };
  };
  const get = key => rows.get(key)?.data;
  const edit = patch => {
    const original = source['office/public'].lessons[0];
    rows.set('office/public', { id: 'office/public', data: { lessons: [{ ...original, ...patch }] } });
  };
  t.after(() => {
    Clock.fixed = undefined;
    tabs.forEach(a => a.dispose());
    assert.deepEqual(errors, []);
    assert.deepEqual(get('office/home:s1'), source['office/home:s1']);
    assert.deepEqual(get('work/public'), source['work/public']);
    assert.ok((get('_history') || []).every(row => row.module === 'inbox'));
  });
  return { tab, rows, get, edit };
}

test('real batch rejects a moved lesson before cache delivery, updates the quoted time, retains edits', async t => {
  const f = await scheduleRace(t);
  const p = await f.tab();
  const template = p.html().match(/<textarea[^>]*name="message"[^>]*>([^<]+)<\/textarea>/)[1];
  p.input('message', template + ' Дополнение о конспекте.');
  f.edit({ start: '2026-02-10T13:30', title: 'Поперечные волны' });
  assert.match(p.api.read('office', 'public').lessons[0].start, /12:06/);
  const commit = p.submit('new');
  assert.match(p.pending(), /сохраняются/);
  await commit;
  assert.equal(f.get('inbox/family:s1'), undefined);
  assert.equal(f.get('_history'), undefined);
  assert.match(p.html(), /Расписание изменилось/);
  assert.match(p.html(), /13:30/);
  assert.match(p.html(), /Дополнение о конспекте/);
  assert.match(p.pending(), /черновик/);
  await p.click('reschedule');
  assert.equal(f.get('inbox/family:s1'), undefined);
  await p.submit('new');
  const saved = f.get('inbox/family:s1').threads[0].messages[0];
  assert.match(saved.body, /Поперечные волны.*13:30.*Дополнение о конспекте/);
  assert.doesNotMatch(saved.body, /12:06/);
  assert.equal(p.pending(), '');
});

for (const [reason, change] of [
  ['cancelled', f => f.edit({ cancelled: true })],
  ['moved to another group', f => f.edit({ group: 'g2', title: 'Чужая группа' })],
  ['removed', f => f.rows.delete('office/public')],
  ['already started', f => f.edit({ start: '2026-02-10T11:59' })],
  ['invalid time', f => f.edit({ start: 'invalid' })],
  ['duplicated ID', f => f.get('office/public').lessons.push({ ...f.get('office/public').lessons[0] })]
]) {
  test('stale student cache cannot commit an absence for a lesson that is ' + reason, async t => {
    const f = await scheduleRace(t);
    const pupil = await f.tab('s1');
    pupil.input('message', 'Сохраните мой текст <личное>.');
    change(f);
    await pupil.submit('new');
    assert.equal(f.get('inbox/s1'), undefined);
    assert.equal(f.get('_history'), undefined);
    assert.match(pupil.html(), /Проверьте расписание/);
    assert.match(pupil.html(), /Сохраните мой текст &lt;личное&gt;/);
    assert.doesNotMatch(pupil.html(), /Чужая группа/);
    assert.ok(pupil.pending());
  });
}

test('transferred absence draft still uses the guard, teacher follow-up remains a normal local reply', async t => {
  const f = await scheduleRace(t);
  const one = await f.tab(), two = await f.tab();
  await one.submit('new');
  two.input('message', 'Уточнение к пропуску');
  await two.submit('new');
  await two.focus();
  await two.click('continue');
  f.edit({ cancelled: true });
  await two.submit('reply');
  const saved = () => f.get('inbox/family:s1').threads[0];
  assert.equal(saved().messages.length, 1);
  assert.match(two.html(), /Уточнение к пропуску/);
  assert.match(two.html(), /Проверьте расписание/);
  assert.equal(f.get('_history').length, 1);
  const route = { studentId: 's1', threadId: saved().id, family: true };
  const teacher = await f.tab('t1', route);
  teacher.input('reply', 'Урок отменён. Отработка не нужна.');
  await teacher.submit('reply');
  assert.equal(saved().messages.length, 2);
  assert.equal(saved().messages[1].actor, 't1');
  assert.equal(saved().messages[1].role, 'teacher');
  assert.equal(saved().status, 'answered');
  const parent = await f.tab('p1', route);
  assert.match(parent.html(), /Ответ преподавателя/);
  assert.match(parent.html(), /Отработка не нужна/);
});

test('custom text quoting the old time needs a manual correction after a move', async t => {
  const f = await scheduleRace(t);
  const p = await f.tab();
  p.input('message', 'Мы не успеем к 12:06. Пришлите материал.');
  f.edit({ start: '2026-02-10T13:30' });
  await p.submit('new');
  await p.click('reschedule');
  assert.match(p.html(), /прежнее время/);
  await p.submit('new');
  assert.equal(f.get('inbox/family:s1'), undefined);
  p.input('message', 'Мы не успеем к 13:30. Пришлите материал.');
  await p.click('reschedule');
  await p.submit('new');
  assert.match(f.get('inbox/family:s1').threads[0].messages[0].body, /13:30/);
});

test('absence reducer fails closed if an older host ignores guard arguments', async () => {
  const data = classData();
  const p = open(data, 'p1', { topic: 'absence', lessonId: 'L1' });
  p.api.batch = async pairs => p.api.update(...pairs[0]);
  await p.submit('new');
  assert.equal(data['inbox/family:s1'], undefined);
  assert.match(p.html(), /Не удалось сверить расписание/);
  assert.ok(p.pending());
});

test('rechecking each send catches a second move and a cancellation, then permits an explicit new lesson', async t => {
  const f = await scheduleRace(t);
  const p = await f.tab();
  const template = p.html().match(/<textarea[^>]*name="message"[^>]*>([^<]+)<\/textarea>/)[1];
  p.input('message', template + ' Нужна ссылка на материал.');
  for (const start of ['2026-02-10T13:30', '2026-02-10T14:15']) {
    f.edit({ start });
    await p.submit('new');
    assert.match(p.html(), /Расписание изменилось/);
    await p.click('reschedule');
    assert.equal(f.get('inbox/family:s1'), undefined);
  }
  f.edit({ cancelled: true });
  f.get('office/public').lessons.push(
    { id: 'new', group: 'g1', start: '2026-02-10T16:00', title: 'Энергия' },
    { id: 'private', group: 'g2', start: '2026-02-10T16:30', title: 'Чужой урок' }
  );
  await p.submit('new');
  assert.match(p.html(), /data-do="retarget" data-value="new"/);
  assert.doesNotMatch(p.html(), /Чужой урок/);
  await p.click('retarget', 'new');
  assert.equal(f.get('_history'), undefined);
  await p.submit('new');
  const thread = f.get('inbox/family:s1').threads[0];
  assert.equal(thread.lessonId, 'new');
  assert.match(thread.messages[0].body, /Энергия.*16:00.*Нужна ссылка/);
  assert.equal(f.get('_history').length, 1);
});

test('teacher and assistant replies show the actual author, without misrouting answered links', async () => {
  const data = classData();
  const s = open(data, 's1');
  s.input('message', 'Уточните знак ускорения');
  await s.submit('new');
  const route = { studentId: 's1', family: false, threadId: data['inbox/s1'].threads[0].id };
  const a = open(data, 'a1', route);
  a.input('reply', 'Сначала направьте ось');
  await a.submit('reply');
  const student = open(data, 's1', route);
  assert.match(student.html(), /Ответ помощника/);
  assert.doesNotMatch(student.html(), /Ответ преподавателя/);
  await a.click('handoff');
  const teacher = open(data, 't1', route);
  teacher.input('reply', 'Проекция отрицательна');
  await teacher.submit('reply');
  student.refresh();
  assert.match(student.html(), /Ответ преподавателя/);
  assert.doesNotMatch(student.html(), /Ответ помощника/);
  assert.doesNotMatch(open(data, 's2', route).html(), /Проекция отрицательна/);
  assert.doesNotMatch(open(data, 't1', route).html(), /data-form="reply"/);
});

test('optional leave check protects drafts across sections and is removed on dispose', async () => {
  const data = classData();
  const tab = open(data, 't1');
  assert.equal(tab.pending(), '');
  await tab.click('board');
  tab.input('body', 'Завтра лабораторная');
  await tab.click('faq');
  assert.match(tab.pending(), /Объявление/);
  await tab.click('board');
  tab.input('title', 'К уроку');
  await tab.submit('publish');
  assert.equal(tab.pending(), '');
  await tab.click('alerts');
  tab.input('from', '21:00');
  assert.match(tab.pending(), /тихих часов/);
  await tab.submit('saveQuiet');
  assert.equal(tab.pending(), '');
  await tab.click('new');
  tab.input('message', 'Уточнение');
  assert.ok(tab.pending());
  await tab.click('cancel');
  assert.equal(tab.pending(), '');
  tab.dispose();
  assert.equal(tab.leaveChecks.size, 0);
  open(data, 's1', {}, { beforeLeave: undefined }).dispose();
});
