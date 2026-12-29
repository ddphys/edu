'use strict';
// Run from modules with node --test inbox/qa.cjs. All records stay in memory.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const read = name => readFileSync(join(__dirname, '..', name), 'utf8');
const catalog = JSON.parse(read('departments.json'));
const source = read('inbox/app.js');
const app = new vm.Script(source, { filename: 'inbox/app.js' });
const database = new vm.Script(read('database.js') + '\n;databaseLayer', { filename: 'database.js' });
console.log('inbox/app.js SHA-256 ' + createHash('sha256').update(source).digest('hex'));

// Read the shell declarations without starting the UI or storage.
const shell = read('app-shell.js').split('const db=databaseLayer(')[0];
const { accounts, roles, esc } = vm.runInNewContext(shell + '\n;({accounts,roles,esc})', {
  catalog, document: { querySelector: () => null }, sessionStorage: { getItem: () => null },
  addEventListener: EventTarget.prototype.addEventListener.bind(new EventTarget())
});

// Only the request subset used by database.js for load and commit. Queue transactions
// in commit order. Each module instance gets a separate cache until we signal focus.
function memoryIDB(rows, transactions) {
  function transaction(storeName, mode) {
    const trace = { storeName, mode, reads: [], puts: [], aborted: false };
    transactions.push(trace);
    const requests = [], writes = new Map();
    let aborted = false;
    const store = {
      getAll: () => ({ result: structuredClone([...rows.values()]) }),
      get(id) {
        const req = {};
        requests.push(() => {
          trace.reads.push(id);
          req.result = structuredClone(rows.get(id));
          req.onsuccess();
          trace.afterRead?.(id);
        });
        return req;
      },
      put(row) { trace.puts.push(row.id); writes.set(row.id, structuredClone(row)); }
    };
    const tx = { objectStore: () => store, abort() { aborted = true; } };
    queueMicrotask(() => {
      for (const run of requests) if (!aborted) run();
      trace.aborted = aborted;
      if (aborted) return tx.onabort();
      for (const [key, row] of writes) rows.set(key, row);
      tx.oncomplete();
    });
    return tx;
  }
  return { open() {
    const req = { result: { transaction } };
    queueMicrotask(() => req.onsuccess());
    return req;
  } };
}

const noon = +new Date('2026-02-10T12:00');
const at = minutes => {
  const d = new Date(noon + minutes * 60000);
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const task = (id, title, minutes, group = 'g1') => ({ id, title, group, due: at(minutes) });
const lesson = (id, title, minutes, group = 'g1') => ({ id, title, group, start: at(minutes), cancelled: false });
const appeal = { taskId: 'F', studentId: 's1', topic: 'appeal' };
const absence = { lessonId: 'L', studentId: 's1', topic: 'absence' };

const consent = (by, granted = true) => ({ consent: { by, granted, id: 'grant-' + by, at: noon - 60000 } });
const g2Enabled = { 'family/family:s4': consent('p4') };

function classroom(t, initial = {}) {
  let seq = 0, now = noon;
  const seed = {
    ...Object.fromEntries(accounts.filter(u => u.role === 'parent' && u.child !== 's4')
      .map(u => ['family/family:' + u.child, consent(u.id)])),
    'work/public': { tasks: [task('F', 'Сила трения', 30), task('P', 'Давление', 20, 'g2')] },
    'office/public': { lessons: [lesson('L', 'Волны', 6), lesson('G', 'Гравитация', 5, 'g2')] },
    'office/home:s1': { attendance: { past: 'present' } },
    ...initial
  };
  const rows = new Map(Object.entries(seed).map(([id, data]) =>
    [id, { id, data: structuredClone(data), actor: 't1', rev: 1, at: noon }]));
  const get = key => structuredClone(rows.get(key)?.data);
  const timers = new Map();
  const schedule = (fn, ms, repeat = false) => {
    const id = ++seq;
    timers.set(id, { fn, when: now + ms, repeat: repeat && ms });
    return id;
  };
  const clear = id => timers.delete(id);
  const clock = {
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    },
    setTimeout: schedule, clearTimeout: clear,
    setInterval: (fn, ms) => schedule(fn, ms, true), clearInterval: clear
  };
  function advance(minutes) {
    const end = now + minutes * 60000;
    for (let n = 0; n < 100; n++) {
      const entry = [...timers].sort((a, b) => a[1].when - b[1].when)[0];
      if (!entry || entry[1].when > end) { now = end; return; }
      const [id, timer] = entry;
      now = timer.when;
      if (timer.repeat) timer.when += timer.repeat;
      else timers.delete(id);
      timer.fn();
    }
    assert.fail('Timer loop');
  }
  const errors = [], cleanup = [], transactions = [];
  t.after(() => {
    for (const release of cleanup) release();
    assert.deepEqual(errors, []);
    assert.equal(timers.size, 0, 'timer still active after disposal');
    for (const [key, value] of Object.entries(seed)) {
      if (!key.startsWith('inbox/')) assert.deepEqual(get(key), value, 'changed ' + key);
    }
    for (const row of get('_history') || []) assert.equal(row.module, 'inbox');
  });
  async function open(id, params = {}) {
    const user = accounts.find(u => u.id === id);
    const listeners = new Map(), watches = new Set(), routes = [];
    let refresh, mount;
    const layer = database.runInNewContext({
      structuredClone, indexedDB: memoryIDB(rows, transactions), Date: clock.Date,
      crypto: { randomUUID: () => 'qa-' + ++seq },
      window: { addEventListener(type, fn) { if (type === 'focus') refresh = fn; } }
    });
    const db = layer(catalog, accounts, () => {}, err => errors.push(String(err)));
    await db.start();
    assert.ok(db.hasConsent(user), 'fixture needs linked consent for ' + id);
    const api = db.api(user, 'inbox');
    const root = {
      innerHTML: '', ownerDocument: { activeElement: null, defaultView: clock }, querySelector: () => null,
      addEventListener(name, fn) { listeners.set(name, fn); },
      removeEventListener(name, fn) { if (listeners.get(name) === fn) listeners.delete(name); }
    };
    app.runInNewContext({
      ...clock, window: clock, document: root.ownerDocument,
      DD: { register(key, module) { assert.equal(key, 'inbox'); assert.equal(mount, undefined); mount = module.mount; } }
    });
    const dispose = mount(root, {
      ...api, params: Object.freeze({ ...params }), esc, toast() {},
      watch(fn) {
        watches.add(fn);
        const off = api.watch(fn);
        return () => { watches.delete(fn); off(); };
      },
      go(module, options = {}) { routes.push([module, structuredClone(options)]); }
    });
    assert.equal(typeof dispose, 'function');
    assert.equal(watches.size, 1);
    cleanup.push(() => {
      dispose();
      assert.equal(listeners.size, 0);
      assert.equal(watches.size, 0);
      assert.ok(!root.inert);
      for (const [mod] of routes) assert.ok(roles[user.role].includes(mod), user.role + ' cannot open ' + mod);
    });
    const html = () => root.innerHTML;
    const has = (action, value) => html().includes('data-do="' + action + '"' +
      (value === undefined ? '' : ' data-value="' + value + '"'));
    return {
      html, has, refresh, routes,
      input(name, value) { listeners.get('input')({ target: { name, value, checked: value === true } }); },
      async click(action, value) {
        assert.ok(has(action, value), 'missing button ' + action + ' ' + (value ?? ''));
        const el = { dataset: { do: action, value: value || '' } };
        await listeners.get('click')({ type: 'click', preventDefault() {}, target: { closest: () => el } });
      },
      async submit(form) {
        assert.ok(html().includes('data-form="' + form + '"'), 'missing form ' + form);
        await listeners.get('submit')({ type: 'submit', preventDefault() {}, target: { dataset: { form } } });
      },
      async write(body, form = 'new') {
        this.input(form === 'new' ? 'message' : 'reply', body);
        await this.submit(form);
      }
    };
  }
  // Fixture changes emulate a peer module commit, delivered by tab.refresh().
  function peerEdit(key, change) {
    const data = change(get(key));
    seed[key] = structuredClone(data);
    rows.set(key, { id: key, data, actor: 't1', rev: (rows.get(key)?.rev || 0) + 1, at: now });
  }
  return { open, get, advance, peerEdit, transactions, setTime: time => { now = +new Date('2026-02-10T' + time); } };
}

test('FAQ opens a local question, validates input and escapes saved text', async t => {
  const { open, get } = classroom(t);
  const s = await open('s1');
  await s.click('faq');
  assert.match(s.html(), /<summary>[^<]*балл/);
  await s.click('new');
  for (const body of ['   ', 'я'.repeat(2001)]) {
    await s.write(body);
    assert.equal(get('inbox/s1'), undefined);
    assert.match(s.html(), /role="alert"[^>]*>[^<]+</);
  }
  s.input('topic', 'Трение <i>качения</i>');
  await s.write('  Нужно ли учитывать <b>массу</b>?  ');
  const [thread] = get('inbox/s1').threads;
  assert.equal(thread.status, 'open');
  assert.equal(thread.messages[0].body, 'Нужно ли учитывать <b>массу</b>?');
  assert.match(s.html(), /&lt;b&gt;массу&lt;\/b&gt;/);
  assert.doesNotMatch((await open('a1')).html(), /<i>качения|<b>массу/);
});

test('question and appeal on the same task reopen separately, with latest review and return route', async t => {
  const review = { paperId: 'one', at: noon - 5, score: 2, max: 3, redo: false, comment: 'Уточните единицы <Н>' };
  const { open, get } = classroom(t, {
    'work/s1': { papers: { F: [{ id: 'one', at: noon - 10, review }] }, xp: 17 },
    'work/home:s1': { grades: [{ taskId: 'F', ...review }] }
  });
  const q = await open('s1', { ...appeal, topic: 'question' });
  await q.write('Как определить направление силы?');
  const a = await open('s1', appeal);
  assert.match(a.html(), /Уточните единицы &lt;Н&gt;/);
  await a.write('Перепроверьте третью строку');
  assert.deepEqual(get('inbox/s1').threads.map(x => [x.taskId, x.code]), [['F', 'question'], ['F', 'appeal']]);
  for (const [topic, body] of [['Вопрос по задаче', /определить направление/], ['Апелляция', /третью строку/]]) {
    const tab = await open('s1', { ...appeal, topic });
    assert.match(tab.html(), body);
    await tab.click('task', 'F');
    assert.deepEqual(tab.routes, [['work', { taskId: 'F', studentId: 's1' }]]);
  }
});

test('handoff locks a stale assistant reply at commit, teacher answers and pupil reopens', async t => {
  const { open, get } = classroom(t);
  await (await open('s1', appeal)).write('Прошу проверить знак');
  const a = await open('a1'), stale = await open('a1');
  const thread = () => get('inbox/s1').threads[0];
  await a.write('Проверю вместе с преподавателем', 'reply');
  assert.equal(thread().status, 'answered');
  await a.click('handoff', thread().id);
  assert.equal(thread().teacherOnly, true);
  assert.equal(thread().status, 'open');
  assert.doesNotMatch(a.html(), /data-form="reply"/);
  const before = thread();
  await stale.write('Поздний ответ', 'reply');
  assert.deepEqual(thread(), before);
  assert.match(stale.html(), /role="alert"[^>]*>[^<]+</);
  await stale.refresh();
  assert.doesNotMatch(stale.html(), /data-form="reply"/);
  const teacher = await open('t1');
  await teacher.write('Знак выбран верно', 'reply');
  assert.deepEqual(thread().messages.map(m => m.actor), ['s1', 'a1', 'a1', 't1']);
  const s = await open('s1', appeal);
  assert.match(s.html(), /Знак выбран верно/);
  await s.click('close', thread().id);
  assert.equal(thread().status, 'closed');
  await s.click('reopen', thread().id);
  assert.equal(thread().status, 'open');
  assert.equal(thread().teacherOnly, true);
});

test('g2 work and family threads stay out of the g1 assistant queue', async t => {
  const { open, get } = classroom(t, g2Enabled);
  await (await open('s4', { studentId: 's4', taskId: 'P', topic: 'question' })).write('Как найти площадь?');
  await (await open('p1', absence)).write('Нужна отработка');
  assert.equal(get('inbox/s4').threads[0].teacherOnly, true);
  assert.equal(get('inbox/family:s1').threads[0].teacherOnly, true);
  for (const id of ['a1', 's1', 's2']) {
    const tab = await open(id, { studentId: 's4', taskId: 'P' });
    assert.match(tab.html(), /недоступн/);
    assert.doesNotMatch(tab.html(), /Нужна отработка|Как найти площадь|Давление|data-do="select"/);
  }
  const teacher = await open('t1');
  await teacher.click('select', get('inbox/family:s1').threads[0].id);
  await teacher.write('Обсудим после урока', 'reply');
  assert.match((await open('p1')).html(), /Обсудим после урока/);
  assert.equal(get('inbox/s1'), undefined);
});


test('FAQ appeal requires a task and keeps the appeal code after selection', async t => {
  const { open, get } = classroom(t);
  const s = await open('s1');
  await s.click('faq');
  await s.click('appeal');
  await s.write('Уточните второй шаг');
  assert.equal(get('inbox/s1'), undefined);
  assert.match(s.html(), /Выберите задание/);
  s.input('taskId', 'F');
  await s.submit('new');
  assert.equal(get('inbox/s1').threads[0].code, 'appeal');
});

for (const [id, link, key] of [['s1', appeal, 's1'], ['p1', absence, 'family:s1']]) {
  test('two cached ' + link.topic + ' forms produce one thread and a recoverable draft', async t => {
    const { open, get } = classroom(t);
    const one = await open(id, link), two = await open(id, link);
    const threads = () => get('inbox/' + key).threads;
    await one.write('Первое сообщение');
    await two.write('Второе сообщение');
    assert.equal(threads().length, 1);
    assert.equal(threads()[0].messages.length, 1);
    assert.match(two.html(), /Второе сообщение/);
    await two.refresh();
    await two.click('continue');
    assert.match(two.html(), /Первое сообщение/);
    assert.match(two.html(), /Второе сообщение/);
    await two.submit('reply');
    assert.deepEqual(threads()[0].messages.map(m => m.body), ['Первое сообщение', 'Второе сообщение']);
  });
}

test('teacher drafts are separate per recipient, including the family channel', async t => {
  const { open, get } = classroom(t);
  const tab = await open('t1', { studentId: 's1' });
  tab.input('message', 'Повторите закон Гука');
  tab.input('key', 'family:s1');
  assert.doesNotMatch(tab.html(), /Повторите закон Гука/);
  tab.input('message', 'Уточните время занятия');
  tab.input('key', 's1');
  assert.match(tab.html(), /Повторите закон Гука/);
  assert.doesNotMatch(tab.html(), /Уточните время занятия/);
  await tab.submit('new');
  assert.equal(get('inbox/s1').threads[0].messages[0].body, 'Повторите закон Гука');
  assert.equal(get('inbox/family:s1'), undefined);
  await tab.click('new');
  tab.input('key', 'family:s1');
  assert.match(tab.html(), /Уточните время занятия/);
});

test('teacher publishes to one group, reads are personal, withdrawal needs confirmation', async t => {
  const { open, get } = classroom(t, g2Enabled);
  const teacher = await open('t1');
  await teacher.click('board');
  teacher.input('group', 'g2');
  teacher.input('title', 'Практикум по давлению');
  teacher.input('body', 'Возьмите <линейку>');
  await teacher.submit('publish');
  const posts = () => get('inbox/public').announcements;
  const [post] = posts();
  assert.equal(post.group, 'g2');
  for (const id of ['s1', 'a1', 'p1', 's4']) {
    const tab = await open(id);
    await tab.click('board');
    assert.doesNotMatch(tab.html(), /data-form="publish"|data-do="remove"|<линейку>/);
    assert.equal(tab.has('seen', post.id), id === 's4');
    assert.equal(tab.html().includes('Практикум по давлению'), id === 's4');
    if (id === 's4') {
      assert.match(tab.html(), /&lt;линейку&gt;/);
      await tab.click('seen', post.id);
      assert.deepEqual(get('inbox/self:s4').seen, [post.id]);
      assert.match(tab.html(), /Прочитано/);
    } else assert.equal(get('inbox/self:' + id), undefined);
  }
  await teacher.click('remove', post.id);
  assert.equal(posts().length, 1);
  await teacher.click('keep');
  assert.equal(posts().length, 1);
  await teacher.click('remove', post.id);
  await teacher.click('confirmRemove', post.id);
  assert.deepEqual(posts(), []);
});

test('local preview opens an editable absence draft, with no send or attendance write', async t => {
  const { open, get } = classroom(t);
  const s = await open('s1');
  await s.click('alerts');
  assert.match(s.html(), /Telegram.*без отправки/);
  await s.click('previews');
  assert.match(s.html(), /Ученику/);
  assert.doesNotMatch(s.html(), /https?:\/\/|tg:\/\/|<iframe\b|<script\b|Гравитация|Давление/i);
  await s.click('absence', 'L');
  assert.match(s.html(), /Я пропущу урок[^<]*Волны[^<]*12:06/);
  assert.equal(get('inbox/s1'), undefined);
  assert.equal(get('_history'), undefined);
  assert.deepEqual(s.routes, []);
  await s.write('Не смогу прийти на занятие по волнам');
  const [thread] = get('inbox/s1').threads;
  assert.equal(thread.lessonId, 'L');
  assert.equal(thread.messages[0].body, 'Не смогу прийти на занятие по волнам');
  const back = await open('s1', absence);
  assert.match(back.html(), /Не смогу прийти/);
  await back.click('lesson', 'L');
  assert.deepEqual(back.routes, [['office', { lessonId: 'L' }]]);
});

test('starting or cancelling a lesson during drafting prevents a new absence', async t => {
  const { open, get, advance, peerEdit } = classroom(t);
  const student = await open('s1', absence);
  const parent = await open('p1', absence);
  advance(6);
  await student.submit('new');
  assert.equal(get('inbox/s1'), undefined);
  assert.match(student.html(), /начался|недоступен/);
  peerEdit('office/public', () => ({ lessons: [{ ...lesson('L', 'Волны', 60), cancelled: true }] }));
  await parent.refresh();
  await parent.submit('new');
  assert.equal(get('inbox/family:s1'), undefined);
  assert.match(parent.html(), /отменён|недоступен/);
  const tab = await open('p1', absence);
  assert.ok(!tab.html().includes('data-form="new"'));
});

test('deleting a task before submit keeps the draft and blocks the stale link', async t => {
  const { open, get, peerEdit } = classroom(t);
  const s = await open('s1', appeal);
  s.input('message', 'Проверка второго шага');
  peerEdit('work/public', () => ({ tasks: [] }));
  await s.refresh();
  await s.submit('new');
  assert.equal(get('inbox/s1'), undefined);
  assert.match(s.html(), /Проверка второго шага/);
  assert.match(s.html(), /доступное задание|Задание недоступно/);
});


test('24 h deadline and 10 min lesson boundaries update on the next minute, including after a move', async t => {
  const { open, advance, peerEdit } = classroom(t, {
    'work/public': { tasks: [task('A', 'Кинематика', 1440), task('B', 'Динамика', 1441),
      { ...task('X', 'Некорректный срок', 1), due: 'invalid' }] },
    'office/public': { lessons: [lesson('L', 'Звук', 10), lesson('N', 'Свет', 11), lesson('P', 'Заряд', 0),
      { ...lesson('C', 'Плотность', 1), cancelled: true }] }
  });
  const s = await open('s1');
  await s.click('alerts');
  assert.ok(s.has('task', 'A') && !s.has('task', 'B'));
  assert.ok(s.has('lesson', 'L') && !s.has('lesson', 'N'));
  assert.doesNotMatch(s.html(), /Плотность|Заряд|Некорректный срок/);
  advance(1);
  assert.ok(s.has('task', 'B') && s.has('lesson', 'N'));
  peerEdit('office/public', () => ({ lessons: [lesson('L', 'Звук', 20)] }));
  await s.refresh();
  assert.ok(!s.has('lesson', 'N') && !s.has('lesson', 'L'));
  advance(9);
  assert.ok(s.has('lesson', 'L'));
  advance(10);
  assert.ok(!s.has('lesson', 'L') && !s.has('absence', 'L'));
});

test('only the last submission controls due alerts and previews, with separate study reminders', async t => {
  const { open } = classroom(t, {
    'work/public': { tasks: [
      task('A', 'На проверке', -2), task('B', 'Принято', 80), task('C', 'Трение', 25),
      task('D', 'Повторно сдано', 16), task('E', 'Скорость', -10)
    ] },
    'work/s1': { papers: {
      A: [{ at: noon }], B: [{ review: { redo: false } }],
      C: [{ review: { redo: false } }, { review: { redo: true } }],
      D: [{ review: { redo: true } }, { at: noon }]
    } },
    'study/s1': { reviews: { x: { due: '2026-02-09' }, y: { due: '2026-02-10' }, z: { due: '2026-02-11' } } }
  });
  const s = await open('s1');
  await s.click('alerts');
  await s.click('previews');
  assert.ok(s.has('task', 'C') && s.has('task', 'E'));
  assert.match(s.html(), /Нужна доработка/);
  assert.match(s.html(), /Срок прошёл/);
  assert.doesNotMatch(s.html(), /На проверке|Принято|Повторно сдано/);
  assert.match(s.html(), /Карточек на сегодня — 2/);
  await s.click('study');
  assert.deepEqual(s.routes, [['study', { view: 'cards' }]]);
});

for (const [time, startsQuiet] of [['21:59', false], ['07:59', true]]) {
  test('default quiet boundary from ' + time + ' switches without input', async t => {
    const { open, setTime, advance } = classroom(t);
    setTime(time);
    const s = await open('s1');
    await s.click('alerts');
    const check = quiet => {
      assert.equal(s.has('task', 'F'), !quiet);
      assert.equal(s.html().includes('Тихие часы до 08:00'), quiet);
    };
    check(startsQuiet);
    advance(1);
    check(!startsQuiet);
  });
}

test('personal same-day quiet schedule rejects equal times, persists and can be disabled', async t => {
  const { open, get } = classroom(t);
  const s = await open('s1');
  await s.click('alerts');
  s.input('from', '12:00');
  s.input('to', '12:00');
  await s.submit('saveQuiet');
  assert.equal(get('inbox/self:s1'), undefined);
  assert.match(s.html(), /разное время/);
  s.input('to', '13:00');
  await s.submit('saveQuiet');
  assert.deepEqual(get('inbox/self:s1').quiet, { from: '12:00', to: '13:00', enabled: true });
  const back = await open('s1'), other = await open('s2');
  await back.click('alerts');
  await other.click('alerts');
  assert.ok(!back.has('task', 'F') && other.has('task', 'F'));
  back.input('enabled', false);
  await back.submit('saveQuiet');
  assert.ok(back.has('task', 'F'));
  assert.equal(get('inbox/self:s1').quiet.enabled, false);
});

test('family consent gates weekly counts, task alerts and grade details after refresh', async t => {
  const { open, peerEdit } = classroom(t, {
    'family/family:s1': {},
    'work/home:s1': { grades: [
      { taskId: 'F', at: noon - 86400000, redo: true },
      { taskId: 'F', at: noon - 1, redo: false, comment: 'Проверка размерности', score: 3, max: 3 },
      { taskId: 'P', at: noon, redo: true }
    ] }
  });
  const p = await open('p1'), chat = await open('p1', appeal);
  await p.click('alerts');
  await p.click('previews');
  const blocked = () => {
    assert.doesNotMatch(p.html(), /Сила трения|Проверено работ/);
    assert.doesNotMatch(chat.html(), /Проверка размерности/);
    assert.match(p.html(), /согласие родителя/);
  };
  blocked();
  for (const granted of [true, false]) {
    peerEdit('family/family:s1', () => consent('p1', granted));
    await p.refresh();
    await chat.refresh();
    if (granted) {
      assert.match(p.html(), /Сила трения/);
      assert.match(p.html(), /Проверено работ с начала недели — 1.*возвращено — 0/);
      assert.match(chat.html(), /Проверка размерности/);
      assert.doesNotMatch(p.html(), /data-do="(?:task|lesson|office)"/);
      await p.click('family');
      assert.deepEqual(p.routes, [['family', { studentId: 's1', period: 'week' }]]);
    } else blocked();
  }
});

test('role-appropriate navigation and empty states with no classes or deadlines', async t => {
  const { open } = classroom(t, { 'work/public': { tasks: [] }, 'office/public': { lessons: [] } });
  for (const id of ['s1', 'a1', 'p1', 't1']) {
    const tab = await open(id);
    await tab.click('faq');
    assert.equal(tab.has('office'), id === 's1' || id === 't1');
    await tab.click('alerts');
    assert.match(tab.html(), /Срочных напоминаний нет/);
    await tab.click('previews');
    assert.doesNotMatch(tab.html(), /data-do="(?:absence|task|lesson)"/);
  }
});


test('work paperId selects the exact reviewed attempt and rejects missing, foreign and ungraded attempts', async t => {
  const grades = ['Перепроверьте знак', 'Верная проекция'].map((comment, i) => ({
    taskId: 'F', paperId: 'r' + i, score: i + 2, max: 3, redo: i === 0, comment, at: noon - 3000 + i * 1000
  }));
  const { open, get } = classroom(t, {
    'work/s1': { papers: { F: [...grades.map(review => ({ id: review.paperId, at: review.at - 500, review })),
      { id: 'pending', at: noon - 1 }] } },
    'work/home:s1': { grades },
    'work/s2': { papers: { F: [{ id: 'foreign', at: noon, review: { comment: 'Чужой ответ' } }] } }
  });
  for (const { paperId, comment } of grades) {
    const s = await open('s1', { ...appeal, paperId });
    assert.ok(s.html().includes(comment));
    await s.write('Разбор ' + paperId);
  }
  assert.deepEqual(get('inbox/s1').threads.map(x => x.paperId), ['r0', 'r1']);
  for (const id of ['s1', 't1', 'a1']) {
    const tab = await open(id, { ...appeal, paperId: 'r0' });
    assert.match(tab.html(), /Перепроверьте знак/);
    assert.match(tab.html(), /Разбор r0/);
    assert.doesNotMatch(tab.html(), /Верная проекция|Разбор r1/);
    await tab.click('task', 'F');
    assert.deepEqual(tab.routes, [['work', { studentId: 's1', taskId: 'F', paperId: 'r0' }]]);
  }
  for (const paperId of ['missing', 'foreign', 'pending']) {
    const tab = await open('s1', { ...appeal, paperId });
    assert.match(tab.html(), /Попытка недоступна/);
    assert.doesNotMatch(tab.html(), /Разбор r[01]|Чужой ответ|data-form="(?:new|reply)"/);
  }
});

test('all seven auto-only problems suppress reminders on correct, except for a returned paper', async t => {
  const auto = ['throw-time', 'throw-height-range', 'throw-double-speed', 'throw-graph',
    'throw-statements', 'incline-acc', 'incline-mass'];
  const ids = [...auto, 'tower'];
  const { open, peerEdit } = classroom(t, {
    'work/public': { tasks: ids.map(problemId => ({ ...task(problemId, 'Механика', -30), problemId })) },
    'work/s1': { progress: Object.fromEntries(ids.map(i => [i, { status: 'correct' }])) }
  });
  const s = await open('s1');
  await s.click('alerts');
  assert.deepEqual(ids.filter(id => s.has('task', id)), ['tower']);
  peerEdit('work/s1', x => ({ ...x, papers: { 'throw-time': [{ id: 'return', at: noon, review: { redo: true } }] } }));
  await s.refresh();
  assert.deepEqual(ids.filter(id => s.has('task', id)), ['throw-time', 'tower']);
});

test('starting an absence cannot replace an unsent question', async t => {
  const { open, get } = classroom(t);
  const tab = await open('s1', { ...appeal, topic: 'question' });
  tab.input('message', 'Куда направлено ускорение?');
  await tab.click('alerts');
  await tab.click('absence', 'L');
  assert.match(tab.html(), /Куда направлено ускорение/);
  assert.doesNotMatch(tab.html(), /Я пропущу урок/);
  await tab.submit('new');
  const [saved] = get('inbox/s1').threads;
  assert.equal(saved.code, 'question');
  assert.equal(saved.taskId, 'F');
});

test('fresh reducers preserve two independent replies and a still-unsubmitted draft', async t => {
  const { open, get } = classroom(t);
  const student = await open('s1', appeal);
  await student.write('Какие единицы нужны?');
  student.input('reply', 'Как перевести в СИ?');
  const teacher = await open('t1'), helper = await open('a1');
  await Promise.all([teacher.write('Используйте ньютоны', 'reply'), helper.write('Смотрите формулу', 'reply')]);
  await student.refresh();
  assert.match(student.html(), /Используйте ньютоны/);
  assert.match(student.html(), /Смотрите формулу/);
  await student.submit('reply');
  const [saved] = get('inbox/s1').threads;
  assert.equal(saved.status, 'open');
  assert.equal(saved.messages[3].body, 'Как перевести в СИ?');
  assert.deepEqual(saved.messages.map(x => x.actor).sort(), ['a1', 's1', 's1', 't1']);
});


// Regressions under review. Keep expected behavior explicit even when the implementation changes.
test('a moved lesson cannot silently commit an absence quoting its previous time', async t => {
  const { open, get, peerEdit } = classroom(t);
  const p = await open('p1', absence);
  assert.match(p.html(), /12:06/);
  peerEdit('office/public', () => ({ lessons: [lesson('L', 'Волны', 90)] }));
  await p.refresh();
  if (p.html().includes('data-form="new"')) await p.submit('new');
  const saved = get('inbox/family:s1')?.threads?.[0]?.messages?.[0]?.body;
  if (saved !== undefined) {
    assert.doesNotMatch(saved, /12:06/, 'the lesson now starts at 13:30');
    assert.match(saved, /13:30/);
  } else assert.match(p.html(), /перене|измен|13:30|недоступ/i);
});

test('reopening a closed appeal does not duplicate an active appeal for the same task', async t => {
  const { open, get } = classroom(t);
  const original = await open('s1', appeal);
  await original.write('Проверьте ход решения');
  const threads = () => get('inbox/s1').threads;
  const id = threads()[0].id;
  await original.click('close', id);
  const next = await open('s1', appeal);
  if (next.html().includes('data-form="new"')) await next.write('Проверьте также ответ');
  await original.refresh();
  await original.click('select', id);
  if (original.has('reopen', id)) await original.click('reopen', id);
  assert.equal(threads().filter(x => x.status !== 'closed').length, 1);
});

test('before cache refresh a duplicate notice must not claim an open thread has closed', async t => {
  const { open, get } = classroom(t);
  const a = await open('s1', appeal), b = await open('s1', appeal);
  await a.write('Первый текст');
  await b.write('Уточнение');
  if (b.has('continue')) await b.click('continue');
  assert.equal(get('inbox/s1').threads[0].status, 'open');
  assert.ok(!b.html().includes('уже закрыто'), 'active thread reported closed before the focus update');
  assert.match(b.html(), /Уточнение/);
});


// Exercise database.js itself. Trace executed reads, not just requests queued before abort.
function absenceTransaction(transactions, key, aborted) {
  const writes = transactions.filter(tx => tx.mode === 'readwrite');
  assert.equal(writes.length, 1, 'one readwrite transaction per attempt');
  const [tx] = writes;
  assert.equal(tx.storeName, 'records');
  assert.equal(tx.aborted, aborted);
  assert.ok(tx.reads.includes('office/public'), 'fresh Office read in the Inbox transaction');
  if (key === 'inbox/s1') assert.ok(tx.reads.includes('family/family:s1'));
  if (aborted) {
    assert.ok(!tx.reads.includes(key), 'stale schedule must stop the reducer');
    assert.deepEqual(tx.puts, []);
  } else {
    assert.ok(tx.reads.indexOf('office/public') < tx.reads.indexOf(key));
    assert.deepEqual(tx.puts, [key, '_history']);
  }
}

for (const [actor, key] of [['p1', 'inbox/family:s1'], ['s1', 'inbox/s1']]) {
  test(actor + ' absence before remote delivery checks Office in the same transaction on rejection and retry', async t => {
    const { open, peerEdit, get, transactions } = classroom(t);
    const tab = await open(actor, absence);
    const draft = tab.html().match(/<textarea name="message"[^>]*>([^<]+)<\/textarea>/)[1];
    assert.match(draft, /12:06/);
    tab.input('message', draft + ' Пришлите конспект.');
    peerEdit('office/public', () => ({ lessons: [lesson('L', 'Волны', 90)] }));
    // Do not refresh this tab, even before the retry.
    await tab.submit('new');
    absenceTransaction(transactions, key, true);
    assert.equal(get(key), undefined);
    assert.equal(get('_history'), undefined);
    assert.match(tab.html(), /Расписание изменилось/);
    assert.match(tab.html(), /13:30/);
    assert.match(tab.html(), /Пришлите конспект/);
    const mark = transactions.length;
    await tab.click('reschedule');
    assert.equal(get(key), undefined);
    await tab.submit('new');
    absenceTransaction(transactions.slice(mark), key, false);
    const { threads } = get(key);
    assert.equal(threads.length, 1);
    assert.equal(threads[0].lessonId, 'L');
    assert.equal(threads[0].messages.length, 1);
    const [saved] = threads[0].messages;
    assert.equal(saved.actor, actor);
    assert.match(saved.body, /13:30.*Пришлите конспект/);
    assert.doesNotMatch(saved.body, /12:06/);
    assert.equal(get('_history').length, 1);
    assert.equal(get('_history')[0].key, key.slice('inbox/'.length));
  });
}

test('a queued student absence expiring exactly at lesson start rolls back with the previous conversation and audit intact', async t => {
  const { open, setTime, get, transactions } = classroom(t);
  await (await open('s1')).write('Какая частота у волны?');
  const before = get('inbox/s1'), history = get('_history');
  const s = await open('s1', absence);
  const mark = transactions.length;
  setTime('12:05:59');
  const pending = s.submit('new');
  assert.equal(transactions.length, mark + 1, 'the transaction is queued');
  setTime('12:06:00');
  await pending;
  absenceTransaction(transactions.slice(mark), 'inbox/s1', true);
  assert.deepEqual(get('inbox/s1'), before);
  assert.deepEqual(get('_history'), history);
  assert.match(s.html(), /начался/);
  assert.match(s.html(), /Я пропущу урок/);
});

test('a stale family draft cannot move to a different group after confirmation, even before remote delivery', async t => {
  const { open, peerEdit, get, transactions } = classroom(t);
  const parent = await open('p1', absence);
  peerEdit('office/public', () => ({ lessons: [lesson('L', 'Волны', 90)] }));
  await parent.submit('new');
  await parent.click('reschedule');
  const mark = transactions.length;
  peerEdit('office/public', () => ({ lessons: [lesson('L', 'Чужое занятие', 90, 'g2')] }));
  await parent.submit('new');
  absenceTransaction(transactions.slice(mark), 'inbox/family:s1', true);
  assert.equal(get('inbox/family:s1'), undefined);
  assert.equal(get('_history'), undefined);
  assert.match(parent.html(), /недоступен вашей группе/);
  assert.match(parent.html(), /пропустит урок[^<]*13:30/);
  assert.doesNotMatch(parent.html(), /Чужое занятие/);
});

test('a queued student absence also expires between a successful Office check and the Inbox reducer', async t => {
  const { open, setTime, get, transactions } = classroom(t);
  const student = await open('s1', absence);
  setTime('12:05:59');
  const pending = student.submit('new');
  const tx = transactions.at(-1);
  tx.afterRead = id => { if (id === 'office/public') setTime('12:06:00'); };
  await pending;
  assert.equal(tx.mode, 'readwrite');
  assert.ok(tx.reads.includes('office/public'));
  assert.ok(tx.reads.indexOf('inbox/s1') > tx.reads.indexOf('office/public'));
  assert.ok(tx.aborted);
  assert.deepEqual(tx.puts, []);
  assert.equal(get('inbox/s1'), undefined);
  assert.equal(get('_history'), undefined);
  assert.match(student.html(), /начался/);
  assert.match(student.html(), /Я пропущу урок/);
});
