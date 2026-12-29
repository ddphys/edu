'use strict';
// Run from modules with node --test office/qa.cjs.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const source = name => new vm.Script(readFileSync(join(__dirname, name), 'utf8'), { filename: name });
const database = source('../database.js'), app = source('app.js');
const accounts = [
  { id: 't1', role: 'teacher' },
  ...[1,2,3,4].map(n => ({ id:'p'+n, role:'parent', child:'s'+n, group:n === 4 ? 'g2' : 'g1' })),
  { id: 'a1', role: 'assistant', group: 'g1' },
  ...[1,2,3,4].map(n => ({ id: 's'+n, role: 'student', name: 'Ученик 0'+n, group: n === 4 ? 'g2' : 'g1' }))
];
const tick = () => new Promise(resolve => setImmediate(resolve));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

// Only emulate the storage calls used by databaseLayer. Each transaction gets a fresh
// snapshot when its turn starts. Commit all staged writes together or discard them.
function memoryStore(firstRun) {
  let records = new Map();
  function transaction() {
    let staged, aborted = false;
    const reads = [];
    function request(read) {
      const req = {};
      reads.push(() => { req.result = structuredClone(read()); req.onsuccess?.(); });
      return req;
    }
    const store = {
      get: id => request(() => staged.get(id)),
      getAll: () => request(() => [...staged.values()]),
      put: row => staged.set(row.id, structuredClone(row))
    };
    const tx = { objectStore: () => store, abort() { aborted = true; } };
    queueMicrotask(() => {
      staged = new Map(records);
      for (const read of reads) { read(); if (aborted) return tx.onabort(); }
      records = staged;
      tx.oncomplete();
    });
    return tx;
  }
  return {
    open() {
      const req = { result: { transaction } };
      queueMicrotask(() => {
        if (firstRun) {
          firstRun = false;
          req.result.createObjectStore = () => ({ add(row) {
            assert.ok(!records.has(row.id));
            records.set(row.id, structuredClone(row));
          } });
          req.onupgradeneeded();
        }
        req.onsuccess();
      });
      return req;
    },
    read: key => structuredClone(records.get('office/' + key)?.data)
  };
}

// Use data attributes actually emitted by the module. A saved button models an older
// render. Only fields supplied by a test and hidden form values enter FormData.
function controls(html, tag) {
  return [...html.matchAll(new RegExp('<'+tag+'\\b([^>]*)>([\\s\\S]*?)</'+tag+'>', 'g'))].map(([,attrs,body]) => {
    const dataset = Object.fromEntries([...attrs.matchAll(/data-([\w-]+)="([^"]*)"/g)].map(([,k,v]) => [k,v]));
    return { dataset, body, closest() { return this; } };
  });
}
function mount(office, base, params, refresh) {
  const events = new Map(), calls = [], toasts = [], downloads = [];
  const notice = { textContent: '' };
  let html = '', focused = false, watchers = 0;
  const root = {
    set innerHTML(s) { html = s; notice.textContent = ''; },
    get innerHTML() { return html; },
    addEventListener(type, fn) { events.set(type, fn); },
    removeEventListener(type, fn) { assert.equal(events.get(type), fn); events.delete(type); },
    contains: () => true,
    querySelector(sel) {
      if (sel === '[data-notice]') return notice;
      if (sel === 'form:focus-within' && focused) return {};
      return null;
    },
    ownerDocument: { createElement(tag) {
      assert.equal(tag, 'a');
      return { click() { downloads.push({ name: this.download, href: this.href }); } };
    } }
  };
  const dispose = office.mount(root, {
    ...base, params, esc, toast: msg => toasts.push(msg),
    go: (id, p) => calls.push([id, structuredClone(p)]),
    watch(fn) {
      const off = base.watch(fn);
      watchers++;
      return () => { watchers--; off(); };
    }
  });
  assert.equal(typeof dispose, 'function');
  function find(tag, wanted) {
    const item = controls(html, tag).find(el => Object.entries(wanted).every(([k,v]) => el.dataset[k] === v));
    assert.ok(item, 'Missing '+tag+' '+JSON.stringify(wanted)+' '+notice.textContent);
    return item;
  }
  const button = (action, key = '', extra = {}) => find('button', { do: action, key, ...extra });
  function press(target) { events.get('click')({ target }); return tick(); }
  function submit(kind, fields, key = '') {
    const target = find('form', { kind, key });
    const hidden = [...target.body.matchAll(/type="hidden" name="(\w+)" value="([^"]*)"/g)];
    target.fields = { ...Object.fromEntries(hidden.map(([,k,v]) => [k,v])), ...fields };
    events.get('submit')({ target, preventDefault() {} });
    return tick();
  }
  return {
    get html() { return html; }, get notice() { return notice.textContent; },
    focus: b => { focused = b; }, refresh, calls, downloads, toasts, button, press, submit,
    click: (...args) => press(button(...args)),
    filter: value => events.get('change')({ target: { name: 'filter', value } }),
    close() { assert.equal(dispose(), undefined); assert.equal(events.size, 0); assert.equal(watchers, 0); }
  };
}

async function classroom(seed = {}, work = {}, firstRun = false) {
  const store = memoryStore(firstRun);
  let sequence = 0xab, now = '2028-02-23T10:00';
  class LocalDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return Date.parse(now); }
  }
  async function connect() {
    let office, refresh;
    const ctx = vm.createContext({
      Date: LocalDate, structuredClone, URL, indexedDB: store,
      crypto: { randomUUID: () => (++sequence).toString(16).padStart(8,'0')+'-1234-4321-8000-000000000000' },
      window: { addEventListener(type, fn) { assert.equal(type, 'focus'); refresh = fn; } },
      DD: { register(id, spec) { assert.equal(id, 'office'); assert.ok(!office); office = spec; } },
      FormData: class { constructor(el) { this.get = k => el.fields[k] ?? null; } }
    });
    database.runInContext(ctx);
    app.runInContext(ctx);
    const db = ctx.databaseLayer([['office'],['work'],['study'],['inbox'],['family']], accounts, () => {}, e => { throw e; });
    await db.start();
    return { db, office, refresh };
  }
  // Each fixture parent sets fictional consent via the family API. First-run tests
  // use the shell's upgrade handler as-is, including the unapproved s4 account.
  function consent(db, child, granted) {
    const parent = accounts.find(p => p.child === child);
    const record = { granted, id:db.api(parent,'family').uid(), at:LocalDate.now(), by:parent.id, sample:true };
    return db.api(parent,'family').set('family:'+child,{ consent:record, history:[record], polls:[] });
  }
  if (!firstRun || Object.keys(seed).length || Object.keys(work).length) {
    const { db } = await connect();
    if (!firstRun) for (const p of accounts.filter(p => p.role === 'parent')) await consent(db,p.child,true);
    await db.api(accounts[0], 'office').batch(Object.entries(seed));
    await db.api(accounts[0], 'work').batch(Object.entries(work));
  }
  async function open(id = 't1', params = {}) {
    const { db, office, refresh } = await connect();
    return mount(office, db.api(accounts.find(a => a.id === id), 'office'), params, refresh);
  }
  return { open, read: store.read, setTime: value => { now = value; },
    revoke: async child => consent((await connect()).db,child,false) };
}
const lesson = (id, start, group = 'g1', title = 'Закон Гука') =>
  ({ id, start, group, title, cancelled: false, url: '' });
const next = lesson('l1','2028-02-29T17:00');
const slot = { id: 'c1', start: '2028-02-29T15:00' };
const schedule = (lessons = [next], slots = [slot]) => ({ lessons, slots });
const keys = (tab, action) => controls(tab.html, 'button').filter(el => el.dataset.do === action).map(el => el.dataset.key);

test('first opening by a pupil uses the database seed once and preserves a later cancellation', async () => {
  const { open, read } = await classroom({}, {}, true);
  const pupil = await open('s1');
  const seeded = read('public');
  const lessons = seeded.lessons.filter(x => x.group === 'g1' && x.start >= '2028-02-23').map(x => x.id);
  assert.ok(lessons.length && seeded.slots.length);
  assert.deepEqual(keys(pupil,'focus'), lessons);
  const teacher = await open('t1',{ lessonId:lessons[0] });
  await teacher.click('cancel',lessons[0]);
  const reopened = await open('s1',{ lessonId:lessons[0] });
  assert.match(reopened.html, /Урок отменён/);
  assert.equal(read('public').lessons.length, seeded.lessons.length);
});

test('unapproved pupils see no lessons and a stale request fails after consent is withdrawn', async () => {
  const { open, read, revoke } = await classroom({}, {}, true);
  const denied = await open('s4', { lessonId:'dyn1' });
  assert.ok(read('public').lessons.some(x => x.group === 'g2'));
  assert.deepEqual(keys(denied,'focus'), []);
  const pupil = await section(open,'s1');
  const key = read('public').slots[0].id;
  await revoke('s1');
  await pupil.click('request',key);
  assert.match(pupil.notice, /согласия родителя/);
  assert.equal(read('s1'), undefined);
  await pupil.refresh();
  assert.deepEqual(keys(pupil,'request'), []);
});

test('14 local dates, leap day, group filter and scoped deep links', async () => {
  const lessons = [
    lesson('edge', '2028-03-07T23:59', 'g1', 'Работа силы'), next,
    lesson('after', '2028-03-08T00:00', 'g1', 'Мощность'),
    lesson('before', '2028-02-22T23:59', 'g1', 'Гравитация'),
    lesson('first', '2028-02-23T00:00', 'g1', 'Инерция'),
    lesson('other', '2028-02-26T16:00', 'g2', 'Импульс')
  ];
  const { open } = await classroom({ public: schedule(lessons) });
  const teacher = await open();
  assert.equal(keys(teacher,'day').length, 14);
  assert.deepEqual(keys(teacher,'focus'), ['first','other','l1','edge']);
  await teacher.click('day','2028-02-29');
  assert.deepEqual(keys(teacher,'focus'), ['l1']);
  teacher.filter('g2');
  assert.deepEqual(keys(teacher,'focus'), ['other']);
  const pupil = await open('s1', { lessonId:'other' });
  assert.deepEqual(keys(pupil,'focus'), ['first','l1','edge']);
  assert.doesNotMatch(pupil.html, /data-key="roster"|data-do="mark"/);
  await pupil.click('next');
  assert.deepEqual(keys(pupil,'focus'), ['after']);
  await pupil.click('today');
  await pupil.click('prev');
  assert.deepEqual(keys(pupil,'focus'), ['before']);
  const linked = await open('s4', { lessonId:'other' });
  await linked.click('help','other');
  await linked.click('absent','other');
  assert.deepEqual(linked.calls, [
    ['inbox',{ topic:'Импульс', studentId:'s4' }],
    ['inbox',{ topic:'absence', studentId:'s4', lessonId:'other' }]
  ]);
  assert.deepEqual(keys(linked,'focus'), ['other']);
  for (const tab of [teacher,pupil,linked]) tab.close();
});

test('create, edit HTTPS recording, move, reject stale edit and cancel by stable ID', async () => {
  const { open, read } = await classroom({ public: schedule([]) });
  const teacher = await open();
  const fields = { title:'Трение <качения>', group:'g1', start:next.start, url:'https://example.invalid/lesson?a=1&b=2' };
  await teacher.submit('lesson', fields);
  const created = read('public').lessons[0];
  assert.deepEqual(created, { ...next, ...fields, id:created.id });
  assert.match(teacher.html, /Трение &lt;качения&gt;/);
  const stale = await open('t1', { lessonId:created.id });
  const start = '2028-03-09T16:00';
  await teacher.submit('lesson', { ...fields, start, url:'https://example.invalid/record?a=3&b=4' }, created.id);
  const moved = read('public').lessons;
  assert.deepEqual(moved, [{ ...created, start, previous:fields.start, url:'https://example.invalid/record?a=3&b=4' }]);
  await stale.submit('lesson', { ...fields, start:'2028-03-10T15:00' }, created.id);
  assert.ok(stale.notice);
  assert.deepEqual(read('public').lessons, moved);
  const pupil = await open('s1', { lessonId:created.id });
  assert.match(pupil.html, /value="https:\/\/example\.invalid\/record\?a=3&amp;b=4" readonly data-record/);
  assert.doesNotMatch(pupil.html, /href=|src=/);
  await teacher.click('cancel', created.id);
  await pupil.refresh();
  assert.match(pupil.html, /Отменён/);
  assert.doesNotMatch(pupil.html, /data-record|data-do="help"/);
  assert.deepEqual(read('public').lessons, [{ ...moved[0], cancelled:true }]);
});

test('invalid date, non-HTTPS, credentials and occupied starts leave the schedule intact', async () => {
  const original = schedule();
  const { open, read } = await classroom({ public:original });
  const tab = await open();
  const valid = { title:'Энергия', group:'g2', start:'2028-03-01T12:00' };
  for (const change of [{ start:'2028-02-30T12:00' }, { start:next.start }, { start:slot.start },
    { url:'http://example.invalid/' }, { url:'https://user:pass@example.invalid/' }, { url:'file:///record' }]) {
    await tab.submit('lesson', { ...valid, ...change });
    assert.ok(tab.notice);
    assert.deepEqual(read('public'), original);
  }
  await tab.click('section','consultations');
  await tab.submit('slot',{ start:next.start });
  assert.match(tab.notice, /уже есть/);
  assert.deepEqual(read('public'), original);
});

test('teacher records and clears attendance without erasing other fields or pupils', async () => {
  const extra = { confirmed:['old'], attendance:{ past:'present' } };
  const { open, read } = await classroom({ public:schedule(), 'home:s1':extra, 'private:s1':extra });
  const teacher = await open('t1', { lessonId:next.id });
  for (const mark of ['present','absent','clear']) {
    await teacher.click('mark','s1',{ lesson:next.id, mark });
    const expected = structuredClone(extra);
    if (mark !== 'clear') expected.attendance[next.id] = mark;
    for (const k of ['home:s1','private:s1']) assert.deepEqual(read(k), expected);
    for (const k of ['home:s2','private:s2','s1']) assert.equal(read(k), undefined);
    assert.deepEqual(read('staff'), {}); // A fresh roster guard may initialize the empty key.
    assert.deepEqual(read('public'), schedule());
    for (const id of ['s1','p1','s2']) {
      const tab = await open(id);
      await tab.click('section','missed');
      assert.equal(tab.html.includes(next.title), mark === 'absent' && id !== 's2');
      tab.close();
    }
  }
  const assistant = await open('a1', { lessonId:next.id });
  assert.doesNotMatch(assistant.html, /data-key="(missed|roster)"|data-do="(mark|cancel|invite)"/);
});

test('absences omit cancelled and unmarked lessons, reopen the right past date and link its recording', async () => {
  const past = { ...next, start:'2028-02-04T16:30', url:'https://example.invalid/hooke' };
  const cancelled = { ...lesson('l2','2028-02-08T16:30','g1','Маятник'), cancelled:true };
  const { open } = await classroom({
    public: schedule([cancelled, past, lesson('l3','2028-02-07T16:30','g1','Скорость')]),
    'private:s1': { attendance:{ l1:'absent', l2:'absent' } }
  });
  const tab = await open('s1');
  await tab.click('section','missed');
  assert.doesNotMatch(tab.html, /Маятник|Скорость/);
  assert.match(tab.html, /Закон Гука.*https:\/\/example\.invalid\/hooke.*data-do="study".*data-do="work"/s);
  await tab.click('study','l1');
  await tab.click('work','l1');
  assert.deepEqual(tab.calls, [['study',{}],['work',{ studentId:'s1' }]]);
  await tab.click('open','l1');
  assert.match(tab.html, /aria-expanded="true"/);
  assert.deepEqual(keys(tab,'absent'), []);
  assert.match(tab.html, /Закон Гука/);
});

test('manual roster, local attendance, archive, restore and duplicate group guard stay in staff', async () => {
  const { open, read } = await classroom({ public:schedule() });
  const tab = await open();
  await tab.click('section','roster');
  await tab.submit('group', { name:'Физика 8' });
  await tab.submit('group', { name:'  физика    8 ' });
  assert.match(tab.notice, /уже существует/);
  const [group] = read('staff').groups;
  assert.equal(read('staff').groups.length, 1);
  await tab.submit('pupil', { name:'Анна <А>', group:group.id });
  const [pupil] = read('staff').pupils;
  assert.equal(pupil.group, group.id);
  assert.match(tab.html, /Анна &lt;А&gt;/);
  await tab.submit('rename',{ name:'Физика 8 Б' },group.id);
  assert.deepEqual(read('staff').groups, [{ id:group.id, name:'Физика 8 Б' }]);
  await tab.click('edit',pupil.id);
  await tab.submit('edit',{ name:'Анна <А> Б.', group:group.id },pupil.id);
  assert.deepEqual(read('staff').pupils, [{ ...pupil, name:'Анна <А> Б.' }]);
  await tab.click('section','calendar');
  await tab.submit('lesson', { group:group.id, start:'2028-03-03T17:00', title:'Колебания' });
  const id = read('public').lessons.find(x => x.group === group.id).id;
  await tab.click('mark',pupil.id,{ lesson:id, mark:'absent' });
  assert.equal(read('staff').marks[pupil.id][id], 'absent');
  assert.equal(read('home:'+pupil.id), undefined);
  assert.doesNotMatch(JSON.stringify(read('public')), /Анна/);
  await tab.click('section','roster');
  await tab.click('archive',pupil.id);
  await tab.click('section','missed');
  assert.doesNotMatch(tab.html, /Анна/);
  await tab.click('section','roster');
  await tab.click('archive',pupil.id);
  await tab.click('section','missed');
  assert.match(tab.html, /Анна &lt;А&gt;/);
});

test('UTF-8 CSV from file and text, duplicate normalization, quoting, active-only export and reimport', async () => {
  const { open, read } = await classroom();
  const tab = await open();
  await tab.click('section','roster');
  const csv = '\uFEFFИмя,Группа\r\n"Вера ""В""","Физика, 9"\r\n" вера   ""в"" ","ФИЗИКА, 9"\r\nЮра,10 А';
  await tab.submit('import', { file:{ name:'список.csv', size:Buffer.byteLength(csv), text:async () => csv } });
  assert.equal(read('staff'), undefined);
  assert.match(tab.html, /Повторов · 1/);
  await tab.click('import-now');
  assert.deepEqual(read('staff').pupils.map(p => p.name), ['Вера "В"','Юра']);
  assert.equal(read('staff').groups.length, 1);
  await tab.submit('import', { csv:'Имя;Группа\n"=1+2";"8; А"\nЮра;10 Б' });
  await tab.click('import-now');
  assert.equal(read('staff').pupils.length, 4);
  const [,pupil] = read('staff').pupils;
  await tab.click('invite',pupil.id);
  const code = read('staff').codes[0].code;
  await tab.submit('redeem', { code });
  assert.equal(read('staff').codes[0].used, true);
  await tab.submit('redeem', { code });
  assert.match(tab.notice, /использован/);
  await tab.click('invite',read('staff').pupils[0].id);
  await tab.click('archive',pupil.id);
  await tab.click('export');
  const [{name,href}] = tab.downloads;
  assert.equal(name, 'Ученики.csv');
  assert.match(href, /^data:text\/csv;charset=utf-8,/);
  const text = decodeURIComponent(href.slice(href.indexOf(',')+1));
  assert.ok(text.startsWith('\uFEFFИмя;Группа\r\n'));
  assert.ok(text.includes('"Вера ""В""";"Физика, 9"'));
  assert.ok(text.includes('"\'=1+2";"8; А"'));
  assert.ok(text.includes('"Юра";"10 Б"'));
  assert.ok(!text.includes('"Юра";"10 А"') && !text.includes(read('staff').codes[0].code));
  const target = await classroom();
  const copy = await target.open();
  await copy.click('section','roster');
  await copy.submit('import', { csv:text });
  await copy.click('import-now');
  assert.deepEqual(target.read('staff').pupils.map(p => p.name), ['Вера "В"',"'=1+2",'Юра']);
});

test('invalid, mixed-source, oversized and 501-row CSV inputs never partially commit', async () => {
  const { open, read } = await classroom({ staff:{ bookings:{ c0:'s1' } } });
  const tab = await open();
  await tab.click('section','roster');
  const file = { name:'ученики.csv', size:100001, text:async () => 'Имя;Группа\nВера;10 А' };
  for (const attempt of [{ file }, { file:{...file,size:10}, csv:'Имя;Группа\nВера;10 А' },
    { csv:'Имя;Группа\nВера;10 А\n"Юра;10 Б' }, { csv:'Имя;Группа\nВера;10 А\nЮра;10 А;8' },
    { csv:'Имя;Группа\nВера;10 А\n;10 Б' }, { csv:'Имя;Группа\n'+'Вера;10 А\n'.repeat(501) }]) {
    await tab.submit('import', attempt);
    assert.ok(tab.notice);
    assert.deepEqual(keys(tab,'import-now'), []);
    assert.deepEqual(read('staff'), { bookings:{ c0:'s1' } });
  }
});

test('new invite replaces old code, archive blocks use, only one stale tab redeems', async () => {
  const { open, read } = await classroom();
  const t = await open();
  await t.click('section','roster');
  await t.click('invite','s1');
  const oldCode = read('private:s1').invite.code;
  await t.click('invite','s1');
  let code = read('private:s1').invite.code;
  assert.notEqual(code, oldCode);
  await t.submit('redeem', { code:oldCode });
  assert.match(t.notice, /отозван/);
  await t.click('archive','s1');
  assert.equal(read('private:s1').invite, null);
  await t.click('archive','s1');
  await t.submit('redeem', { code });
  assert.match(t.notice, /отозван/);
  await t.click('invite','s1');
  code = read('private:s1').invite.code;
  const wrong = await open('s2');
  await wrong.click('section','invite');
  await wrong.submit('redeem',{code});
  assert.match(wrong.notice, /неверен/);
  assert.equal(read('private:s1').invite.used, false);
  const stale = await open('s1');
  await stale.click('section','invite');
  await Promise.all([stale.submit('redeem',{ code:code.toLowerCase() }), t.submit('redeem',{ code })]);
  assert.match(stale.notice, /принято/);
  assert.equal([t,stale].filter(x => /использован/.test(x.notice)).length, 1);
  assert.deepEqual(read('private:s1').invite, { id:'s1',code,used:true });
  assert.deepEqual(read('staff').codes, []);
  assert.equal(read('s1'), undefined);
  assert.equal(read('public'), undefined);
});

test('catch-up routes the actual pupil, matched assignment and skill, rejects another group', async () => {
  const tasks = [
    { id:'w1', group:'g1', title:'Сила упругости' }, { id:'w2', group:'g2', title:'Сила тяжести' }
  ];
  const { open, read } = await classroom({ public:schedule([]) }, { public:{ tasks } });
  const tab = await open();
  const fields = { start:'2028-02-22T16:00', title:'Закон Гука', group:'g1', skill:'4' };
  await tab.submit('lesson', { ...fields, task:'w2' });
  assert.match(tab.notice, /этой группе/);
  assert.equal(read('public').lessons.length, 0);
  await tab.submit('lesson', { ...fields, task:'w1' });
  const id = read('public').lessons[0].id;
  await tab.click('mark','s2',{ lesson:id, mark:'absent' });
  await tab.click('section','missed');
  for (const action of ['study','work','help']) await tab.click(action,id,{ pupil:'s2' });
  assert.deepEqual(tab.calls, [
    ['study',{ skill:4 }], ['work',{ studentId:'s2', taskId:'w1' }],
    ['inbox',{ studentId:'s2', topic:fields.title }]
  ]);
});

test('only latest matching homework closes the catch-up card, redo reopens it and history stays', async () => {
  const past = { ...next, start:'2028-02-22T16:00', taskId:'w1', skill:4 };
  const absent = { attendance:{ l1:'absent' } };
  const attempt = { at:1 }, redo = { at:2, review:{ redo:true } }, done = { at:3, review:{ redo:false } };
  for (const [attempts, active] of [[[],true],[[attempt],false],[[done,redo],true],[[redo,done],false]]) {
    const { open, read } = await classroom({
      public:schedule([past]), 'home:s1':absent, 'private:s1':absent
    }, {
      public:{ tasks:[{ id:'w1', group:'g1', title:'Пружина' }] },
      s1:{ papers:{ w1:attempts, w2:[done] } }, s2:{ papers:{ w1:[done] } }
    });
    const pupil = await open('s1');
    assert.equal(pupil.html.includes('План разбора'), active);
    await pupil.click('section','missed');
    assert.deepEqual(keys(pupil,'work'), active ? ['l1'] : []);
    assert.equal(pupil.html.includes('Работа сдана'), !active);
    assert.deepEqual(read('home:s1'), absent);
  }
});

async function section(open, id, name = 'consultations') {
  const tab = await open(id);
  await tab.click('section',name);
  return tab;
}

test('booking uses one request per pupil per slot and one confirmed pupil in either order', async () => {
  for (const [winner, loser] of [['s1','s2'],['s2','s1']]) {
    const { open, read } = await classroom({ public:schedule([],[]) });
    const teacher = await section(open,'t1');
    await teacher.submit('slot',{ start:slot.start });
    const [created] = read('public').slots;
    const key = created.id;
    const a = await section(open,winner), b = await section(open,loser), duplicate = await section(open,winner);
    await Promise.all([a.click('request',key), b.click('request',key), duplicate.click('request',key)]);
    assert.match(duplicate.notice, /уже отправили/);
    assert.match(a.html, /Ждём подтверждения/);
    assert.deepEqual(read(winner), { requests:[key] });
    await teacher.refresh();
    const second = await section(open,'t1');
    await Promise.all([teacher.click('confirm',key,{ pupil:winner }), second.click('confirm',key,{ pupil:loser })]);
    assert.match(second.notice, /занято/);
    assert.deepEqual(read('public').slots, [{ ...created, booked:true }]);
    assert.deepEqual(read('staff').bookings, { [key]:winner });
    assert.deepEqual(read(winner).confirmed, [key]);
    assert.deepEqual(read('home:'+winner).confirmed, [key]);
    assert.equal(read(loser).confirmed, undefined);
    assert.equal(read('home:'+loser), undefined);
    await a.refresh();
    await b.refresh();
    assert.match(a.html, /Вы записаны/);
    assert.match(b.html, /Занято/);
    assert.doesNotMatch(b.html, /Ученик 0|data-do="request"/);
    const parent = await section(open,'p1');
    assert.equal(parent.html.includes('Вы записаны'), winner === 's1');
    await a.click('section','calendar');
    assert.match(a.html, /<b>Консультация<\/b>/);
  }
});

test('past and current minute slots are blocked at creation, request and confirmation', async () => {
  const past = { id:'past', start:'2028-02-23T09:59' };
  const { open, read, setTime } = await classroom({ public:schedule([], [past,slot]), s2:{ requests:[slot.id] } });
  const teacher = await section(open,'t1');
  for (const start of [past.start,'2028-02-23T10:00']) {
    await teacher.submit('slot',{ start });
    assert.match(teacher.notice, /будущее/);
  }
  const pupil = await section(open,'s1');
  assert.deepEqual(keys(pupil,'request'), [slot.id]);
  setTime(slot.start);
  await pupil.click('request',slot.id);
  await teacher.click('confirm',slot.id,{ pupil:'s2' });
  assert.match(pupil.notice, /недоступно|прошло/);
  assert.match(teacher.notice, /прошло/);
  assert.deepEqual(read('public').slots, [past,slot]);
  for (const k of ['s1','staff','home:s2']) assert.equal(read(k), undefined);
});

test('fresh staff archive aborts an otherwise valid cached confirmation and rolls back public', async () => {
  const { open, read } = await classroom({ public:schedule(), s1:{ requests:[slot.id] } });
  const stale = await section(open,'t1');
  const current = await section(open,'t1','roster');
  await current.click('archive','s1');
  const archived = read('staff');
  await stale.click('confirm',slot.id,{ pupil:'s1' });
  assert.match(stale.notice, /изменились/);
  assert.deepEqual(read('public'), schedule());
  assert.deepEqual(read('staff'), archived);
  assert.deepEqual(read('s1'), { requests:[slot.id] });
  assert.equal(read('home:s1'), undefined);
});

test('a pending CSV read cannot render or import after disposal and a pupil remount', async () => {
  const { open, read } = await classroom();
  const old = await section(open,'t1','roster');
  let finish;
  const file = { name:'группа.csv', size:55, text:() => new Promise(resolve => { finish = resolve; }) };
  const before = old.html;
  const pending = old.submit('import',{ file });
  old.close();
  const pupil = await open('s1');
  finish('Имя;Группа\nВера;10 А');
  await pending;
  await old.refresh();
  assert.equal(old.html, before);
  assert.deepEqual(old.toasts, []);
  assert.equal(read('staff'), undefined);
  assert.doesNotMatch(pupil.html, /Вера|data-do="import-now"|data-kind="import"/);
});

test('same-time lesson changes invalidate cached edits and cancellation, then refresh on focus change', async () => {
  const { open, read } = await classroom({ public:schedule() });
  const current = await open('t1',{ lessonId:'l1' });
  const stale = await open('t1',{ lessonId:'l1' });
  const changes = { ...next, title:'Закон Гука и пружина', url:'https://example.invalid/force' };
  await current.submit('lesson',changes,'l1');
  assert.deepEqual(read('public').lessons, [changes]);
  await stale.submit('lesson',{ ...next, title:'Колебания' },'l1');
  assert.ok(stale.notice);
  await stale.click('cancel','l1');
  assert.ok(stale.notice);
  assert.deepEqual(read('public').lessons, [changes]);
  stale.focus(true);
  await stale.refresh();
  assert.match(stale.notice,/другой вкладке/);
  assert.ok(!stale.html.includes(changes.title));
  stale.focus(false);
  await stale.refresh();
  assert.ok(stale.html.includes(changes.title));
});

test('a late request cannot change the winner and stops showing as pending on refresh', async t => {
  const { open, read } = await classroom({ public:schedule(), s1:{ requests:[slot.id] } });
  const pupil = await section(open,'s2');
  const teacher = await section(open,'t1');
  await teacher.click('confirm',slot.id,{ pupil:'s1' });
  await pupil.click('request',slot.id);
  if (read('s2')?.requests?.includes(slot.id)) t.diagnostic('Late request stored. Before refresh: '+pupil.notice);
  await pupil.refresh();
  assert.doesNotMatch(pupil.html, /Ждём подтверждения|Вы записаны/);
  assert.match(pupil.html, /Занято/);
  assert.equal(read('staff').bookings[slot.id], 's1');
  assert.equal(read('s2')?.confirmed, undefined);
  assert.equal(read('home:s2'), undefined);
});

test('O1 | a stale teacher cannot issue a redeemable code to an archived platform pupil', async () => {
  const { open, read } = await classroom();
  const first = await section(open,'t1','roster');
  const second = await section(open,'t1','roster');
  await first.click('archive','s1');
  assert.equal(read('private:s1').invite, null);
  await second.click('invite','s1');
  const code = read('private:s1').invite?.code;
  if (code) {
    const pupil = await section(open,'s1','invite');
    await pupil.submit('redeem',{ code });
  }
  assert.equal(read('staff').pupils.find(p => p.id === 's1').archived, true);
  assert.deepEqual({ issued:!!code, used:!!read('private:s1').invite?.used }, { issued:false, used:false });
  assert.match(second.notice, /архив/);
});

test('O2 | a stale mark after cancellation must preserve both attendance records', async () => {
  const present = { attendance:{ l1:'present' } };
  const { open, read } = await classroom({ public:schedule(), 'home:s1':present, 'private:s1':present });
  const first = await open('t1',{ lessonId:'l1' });
  const second = await open('t1',{ lessonId:'l1' });
  await first.click('cancel','l1');
  assert.equal(read('public').lessons[0].cancelled, true);
  await second.click('mark','s1',{ lesson:'l1', mark:'absent' });
  assert.deepEqual(['home:s1','private:s1'].map(k => read(k).attendance.l1), ['present','present']);
  assert.match(second.notice,/изменились/);
});

test('O3 | export after 497 local additions must be reusable with four platform pupils', async t => {
  const { open, read } = await classroom();
  const teacher = await section(open,'t1','roster');
  const csv = 'Имя;Группа\n'+Array.from({ length:497 }, (_,i) => 'Ученик №'+i+';10 А').join('\n');
  await teacher.submit('import',{ csv });
  await teacher.click('import-now');
  assert.equal(read('staff').pupils.length, 497);
  for (const key of keys(teacher,'export')) await teacher.click('export',key);
  assert.equal(teacher.downloads.length, 2);
  const other = await classroom();
  const copy = await section(other.open,'t1','roster');
  const all = [];
  for (const { href, name } of teacher.downloads) {
    const text = decodeURIComponent(href.slice(href.indexOf(',')+1));
    const [header, ...rows] = text.split('\r\n');
    assert.equal(header, '\uFEFFИмя;Группа');
    const size = Buffer.byteLength(text);
    assert.ok(rows.length && rows.length <= 500 && size <= 100000);
    all.push(...rows);
    t.diagnostic(name+' '+rows.length+' rows, '+size+' bytes');
    await copy.submit('import',{ file:{ name, size, text:async () => text } });
    assert.match(copy.html,/Новых учеников/);
    if (keys(copy,'import-now').length) await copy.click('import-now');
    else await copy.click('discard');
  }
  assert.equal(all.length, 501);
  assert.equal(new Set(all).size, 501);
  for (const p of accounts.filter(a => a.role === 'student')) {
    assert.ok(all.includes('"'+p.name+'";"'+(p.group === 'g1' ? '10 А' : '10 Б')+'"'));
  }
  assert.deepEqual(other.read('staff').pupils.map(p => p.name),read('staff').pupils.map(p => p.name));
});
