'use strict';
// node --test club/qa.cjs. Execute the original classic script, with no packages or browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
// Optional read-only release check. Build ownership stays with HQ.
if (process.argv.includes('--bundle')) test('index.html contains the checked Club script and styles', () => {
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  const page = read('../index.html');
  for (const file of ['app.js', 'style.css']) {
    const src = read(file);
    assert.ok(src.trim() && page.includes(file === 'app.js' ? '\n;(()=>{\n' + src + '\n})();' : src),
      'Rebuild index.html with current club/' + file);
  }
});
const script = new vm.Script(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), { filename: 'club/app.js' });
const flush = () => new Promise(resolve => setImmediate(resolve));
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pupils = [
  { id: 's1', group: 'g1', name: 'Маяк_01 <b title="Огонь">А&Б</b>' },
  { id: 's2', group: 'g1', name: 'Сосед_02' },
  { id: 's4', group: 'g2', name: 'Другая_04' }
];
const roles = {
  student: { id: 's1', group: 'g1' }, parent: { id: 'p1', child: 's1' },
  teacher: { id: 't1' }, assistant: { id: 'a1', group: 'g1' }
};
function store(events = [], records = {}) {
  return { day: '2026-12-31', events, records, requests: [], writes: [], seq: 0 };
}
function practice(id, skill, correct, studentId = 's1', time = '2026-12-31T09:00:00') {
  return { module: 'exam', id, skill, studentId, at: +new Date(time), correct, points: 99,
    label: 'Контрольная_07', detail: 'Чужой_разбор' };
}

// The fake records all attempted writes before app.js can catch an error.
function mount(t, view, db = store(), role = 'student', studentId = 's4') {
  const user = { ...roles[role], role };
  const students = pupils.filter(p => role === 'teacher' || p.id === user.id ||
    p.id === user.child || (role === 'assistant' && p.group === user.group));
  const handlers = new Map(), watches = new Set(), reads = [], routes = [], cards = [], frames = [];
  const status = { dataset: {}, textContent: '' };
  let html = '', field, hint, heading;
  const focus = () => ({ focus() { document.activeElement = this; }, select() {} });
  const panel = {
    set innerHTML(markup) {
      html = markup;
      field = html.includes('name="answer"') ? focus() : null;
      hint = html.includes('<details>') ? { open: false } : null;
      heading = focus();
    },
    contains: node => !!node && (node === field || node === heading),
    querySelector: q => ({ input: field, details: hint, h3: heading })[q] ?? null,
    querySelectorAll: () => []
  };
  const root = {
    innerHTML: '', querySelectorAll: () => [],
    querySelector(q) {
      if (q === '.cl-body') return panel;
      if (q === '#cl-feedback') return status;
      if (q === '.cl-print') return frames.find(f => f.isConnected);
      return null;
    },
    addEventListener: (type, fn) => handlers.set(type, fn),
    removeEventListener(type, fn) { if (handlers.get(type) === fn) handlers.delete(type); },
    append(node) { node.isConnected = true; frames.push(node); }
  };
  const document = {
    activeElement: null,
    createElement(tag) {
      if (tag === 'a') return { click() { cards.push({ href: this.href, name: this.download }); } };
      if (tag !== 'iframe') throw Error('Unexpected element ' + tag);
      const frame = { prints: 0, remove() { this.isConnected = false; },
        contentWindow: { print() { frame.prints++; } } };
      return frame;
    }
  };
  root.ownerDocument = document;
  let mod;
  script.runInNewContext({ document, DD: { register(id, spec) {
    assert.equal(id, 'club');
    assert.equal(mod, undefined);
    mod = spec;
  } } });
  const api = {
    user, students, studentId: students[0]?.id, params: Object.freeze({ view, studentId }),
    esc: escapeHTML, today: () => db.day, uid: () => 'qa-' + ++db.seq,
    go: (id, params) => routes.push([id, structuredClone(params)]),
    watch(fn) { watches.add(fn); return () => watches.delete(fn); },
    results: () => structuredClone(db.events.filter(e => students.some(s => s.id === e.studentId)))
      .sort((a, b) => a.at - b.at),
    get(key, fallback) { reads.push(key); return structuredClone(db.records[key] ?? fallback); },
    async update(key, reduce) {
      db.writes.push({ key, role });
      if (db.rejectLineup) throw Error('Lineup rejected');
      await db.wait;
      const row = structuredClone(reduce(structuredClone(db.records[key])));
      db.records[key] = row;
      return structuredClone(row);
    },
    async result(input) {
      const event = structuredClone(input);
      db.requests.push({ event, role });
      if (db.rejectResult) throw Error('Attempt rejected');
      await db.wait;
      let row = db.events.find(e => e.module === 'club' && e.studentId === event.studentId && e.id === event.id);
      if (!row) {
        row = { ...event, module: 'club', at: +new Date(db.day + 'T12:00:00') + db.events.length };
        db.events.push(row);
      }
      return structuredClone(row);
    }
  };
  let dispose = mod.mount(root, api);
  assert.equal(typeof dispose, 'function');
  assert.equal(watches.size, 1);
  function close() {
    if (!dispose) return;
    dispose();
    dispose = null;
    assert.equal(watches.size + handlers.size, 0, 'listeners survive dispose');
  }
  t.after(() => {
    close();
    for (const key of reads) assert.ok(role !== 'assistant' && students.some(p => p.id === key), 'unexpected read ' + key);
    for (const write of db.writes) assert.deepEqual(write, { key: 's1', role: 'student' });
    for (const row of Object.values(db.records)) assert.doesNotMatch(JSON.stringify(row), /"xp"\s*:/i);
    for (const { event, role } of db.requests) {
      assert.equal(role, 'student');
      assert.deepEqual(Object.keys(event).sort(), ['correct', 'detail', 'id', 'label', 'points', 'skill', 'studentId']);
      assert.equal(event.studentId, 's1');
      assert.equal(typeof event.correct, 'boolean');
      assert.ok(Number.isInteger(event.skill) && event.skill >= 1 && event.skill <= 25);
      assert.equal(event.points, event.correct ? 2 : 0);
    }
  });
  const fire = (type, e) => handlers.get(type)(e);
  const type = value => {
    field.focus();
    fire('input', { target: Object.assign(field, { name: 'answer', value }) });
  };
  return {
    db, reads, frames, cards, routes, type, close, status,
    get html() { return root.innerHTML + html; },
    get field() { return field; },
    get hint() { return hint; },
    get headingFocused() { return document.activeElement === heading; },
    refresh() { for (const fn of watches) fn(); },
    click(key) {
      assert.ok(this.html.includes('data-club="' + key + '"'), 'missing action ' + key);
      fire('click', { target: { closest: () => ({ dataset: { club: key } }) } });
      return flush();
    },
    select(index) { fire('change', { target: { matches: s => s === 'select', value: String(index) } }); },
    answer(value) {
      assert.ok(field, 'missing answer input');
      type(value);
      fire('submit', { preventDefault() {} });
      return flush();
    }
  };
}

function total(f, n) {
  assert.match(f.html, new RegExp('class="cl-total">' + n + '<'));
  assert.match(f.html, /XP не меняется/);
}
function ownRank(f, place, name, n) {
  assert.ok(f.html.includes('<tr class="cl-own"><td>' + place + '</td><th scope="row">' +
    escapeHTML(name) + '</th><td>' + n + '</td>'), 'selected rank ' + place + ', points ' + n);
}

test('season: ties, local midnight, distinct practice skills and lifetime totals', async t => {
  const db = store([
    practice('first', 6, true), { ...practice('repeat', 6, true), module: 'study' },
    practice('miss', 18, false), practice('last', 8, true, 's1', '2026-12-31T23:59:59'),
    practice('other', 1, true, 's4')
  ]);
  const before = structuredClone(db.events);
  const f = mount(t, '__proto__', db);
  total(f, 2);
  assert.doesNotMatch(f.html, /Маяк_01|Сосед_02|Другая_04/);
  await f.click('quest');
  await f.answer('8');
  await f.click('season');
  total(f, 4);
  ownRank(f, 3, 'Вы', 4);
  assert.match(f.html, /<td>3<\/td><th scope="row">Нейтрон<\/th><td>4</);
  db.day = '2027-01-01';
  f.refresh();
  total(f, 0);
  db.events.push(practice('new', 6, true, 's1', '2027-01-01T00:00:00'));
  f.refresh();
  total(f, 1);
  await f.click('all');
  total(f, 5);
  await f.click('month');
  total(f, 1);
  await f.click('city');
  assert.match(f.html, /открыто 1 из 5/);
  assert.deepEqual(db.events.slice(0, before.length), before);
});

test('role views: selected pupil, escaped teacher ranking, parent and assistant direct mounts', async t => {
  const db = store([practice('a', 6, true), practice('b', 9, true, 's4'), practice('c', 10, true, 's4')]);
  const teacher = mount(t, 'season', db, 'teacher');
  total(teacher, 2);
  ownRank(teacher, 1, pupils[2].name, 2);
  teacher.select(0);
  total(teacher, 1);
  ownRank(teacher, 2, pupils[0].name, 1);
  assert.doesNotMatch(teacher.html, /<b title=/);
  await teacher.click('quest');
  assert.doesNotMatch(teacher.html, /name="answer"/);
  await teacher.click('boss');
  assert.doesNotMatch(teacher.html, /data-club="start"/);
  const parent = mount(t, 'season', db, 'parent');
  ownRank(parent, 4, 'Ваш ребёнок', 1);
  await parent.click('quest');
  assert.doesNotMatch(parent.html, /name="answer"|Сосед_02|Другая_04/);
  const assistant = mount(t, 'season', db, 'assistant');
  assert.match(assistant.html, /Нет доступных учеников/);
  assert.doesNotMatch(assistant.html, /Сосед_02|Маяк_01|cl-total/);
  assert.equal(assistant.reads.length + db.writes.length + db.requests.length, 0);
});

function checkPrint(f, award) {
  const frame = f.frames.at(-1);
  assert.ok(frame?.srcdoc.includes('«' + award + '»'));
  assert.ok(frame.srcdoc.includes('<h2>' + escapeHTML(pupils[0].name) + '</h2>'));
  assert.doesNotMatch(frame.srcdoc, /<b title=|<button|<script|<select|Сосед_02|Другая_04|Чужой_разбор/);
  frame.onload();
  assert.equal(frame.prints, 1);
  frame.contentWindow.onafterprint();
  assert.equal(frame.isConnected, false);
}

test('quest: sequential districts, badge gates, named print and anonymous local SVG', async t => {
  const f = mount(t, 'city', store([practice('private-id', 1, false)]));
  await f.click('site-4');
  assert.match(f.html, /Сначала откройте район «Вокзал»/);
  assert.doesNotMatch(f.html, /10 \/ 4 = 2,5/);
  await f.click('quest');
  await f.answer('9');
  await f.answer('9');
  assert.equal(new Set(f.db.events.slice(1).map(e => e.id)).size, 2);
  assert.match(f.status.textContent, /Попробуйте/);
  const answers = ['8', '2', '360', '60', '2,5'];
  for (const [index, answer] of answers.entries()) {
    await f.click('awards');
    assert.doesNotMatch(f.html, /data-club="print/);
    if (index === 3) assert.match(f.html, /откройте ещё 2 замка/);
    await f.click('quest');
    await f.answer(answer);
    const event = f.db.events.at(-1);
    assert.deepEqual([event.id, event.skill], ['lock-' + index, [1, 3, 6, 8, 12][index]]);
    await f.click('city');
    assert.match(f.html, new RegExp('открыто ' + (index + 1) + ' из 5'));
    assert.equal((f.html.match(/<small>Свет есть/g) || []).length, index + 1);
  }
  await f.click('site-4');
  assert.match(f.html, /10 \/ 4 = 2,5/);
  await f.click('quest');
  assert.match(f.html, /Маяк горит/);
  assert.equal(f.field, null);
  await f.click('awards');
  assert.match(f.html, /Значки · 3 из 5/);
  assert.match(f.html, /Работа над ошибками<\/strong><small>Получен/);
  assert.doesNotMatch(f.html, /data-club="print-boss"/);
  await f.click('print');
  checkPrint(f, 'Хранитель маяка');
  await f.click('card');
  const [{ href, name }] = f.cards;
  assert.equal(name, 'physics-2026-12.svg');
  assert.match(href, /^data:image\/svg\+xml;charset=utf-8,/);
  const svg = decodeURIComponent(href.slice(href.indexOf(',') + 1));
  assert.ok(f.html.includes(svg), 'preview differs from download');
  assert.match(svg, /Баллы — 10.*замков — 5.*неделю — 0.*ответами — 5.*ошибок — 1/);
  assert.doesNotMatch(svg, /Маяк_01|Сосед_02|Другая_04|private-id|Контрольная_07|Чужой_разбор|\b[sg][124]\b|<script|href=/);
});

test('partial history: a lone third hit must not award a boss certificate', async t => {
  const last = { ...practice('boss-2026-12-28-2', 6, true), module: 'club', points: 2 };
  const f = mount(t, 'boss', store([last], { s1: { week: '2026-12-28', skills: [25, 19, 6] } }));
  assert.match(f.html, /Точных ударов · 0 из 3/);
  await f.click('awards');
  const offered = f.html.includes('data-club="print-boss"');
  if (offered) {
    await f.click('print-boss');
    checkPrint(f, 'Громоотвод');
  }
  assert.equal(offered, false, '0/3 in the challenge, but a printable victory in awards');
  const hit = (day, i, who) => ({ ...last, id: 'boss-' + day + '-' + i, studentId: who });
  f.db.events.push(hit('2026-12-21', 0, 's1'), hit('2026-12-28', 1, 's1'), hit('2026-12-28', 0, 's4'));
  const teacher = mount(t, 'awards', f.db, 'teacher', 's1');
  assert.doesNotMatch(teacher.html, /data-club="print-boss"/);
  f.db.events.push(hit('2026-12-28', 0, 's1'));
  teacher.refresh();
  assert.match(teacher.html, /Побед всего · 1/);
});

test('breadth badge requires six distinct skills and routes unfinished work to study and skills', async t => {
  const db = store([1, 2, 3, 4, 5, 5].map((skill, i) => practice('topic-' + i, skill, true)));
  const f = mount(t, 'awards', db);
  assert.match(f.html, /Значки · 0 из 5/);
  await f.click('skills');
  await f.click('errors');
  assert.deepEqual(f.routes, [['skills', { studentId: 's1' }], ['study', { view: 'errors' }]]);
  db.events.push(practice('topic-6', 6, true));
  f.refresh();
  assert.match(f.html, /Кругозор<\/strong><small>Получен/);
  assert.match(f.html, /Значки · 1 из 5/);
});

test('boss: each prior error selects the right task, links to study and accepts the calculated answer', async t => {
  // Independent calculations in the displayed units, ordered per skills/handoff.md.
  const keys = [
    140 / 20, (15 - 3) / 4, 10 / 4, 300 * 0.04, 0.25 * 8, 35 * 2, 20 * 2 ** 2 / 2,
    750 / 25, 156 / 20, 300 / 0.5, 1000 * 10 * 0.003, 18 / 12, 4 * 0.5,
    4200 * 2 * (20 - 15) / 1000, 330 * 0.3, 600 / 800 * 100, 12 / 0.4, 0.5 * 18,
    1 / (1 / 6 + 1 / 12), 12 * 1.5, 3 ** 2 * 8 * 5, 2 * 25, 100 / 5, 5 - 2.5, 100 / 2 ** (6 / 2)
  ];
  assert.equal(keys.length, 25);
  for (const [i, value] of keys.entries()) {
    const skill = i + 1;
    const db = store([practice('miss', skill, false)]);
    const f = mount(t, 'boss', db);
    await f.click('start');
    const { skills } = db.records.s1;
    assert.equal(skills[0], skill);
    assert.equal(new Set(skills).size, 3);
    assert.match(f.html, /Повторим после ошибки/);
    await f.click('study');
    assert.deepEqual(f.routes, [['study', { skill }]]);
    await f.answer(String(value));
    const event = db.events.at(-1);
    assert.deepEqual([event.skill, event.correct, event.id], [skill, true, 'boss-2026-12-28-0'], 'skill ' + skill);
    f.close();
  }
});

test('boss: repair invalid lineup, freeze on remount, win across New Year, retain badge next Monday', async t => {
  const db = store([
    practice('a', 6, false), practice('b', 1, false), practice('c', 1, true),
    practice('d', 19, false), practice('e', 25, false), practice('f', 24, false, 's4')
  ], { s1: { week: '2026-12-28', skills: [7, 7, 28], keep: 'untouched' } });
  const f = mount(t, 'boss', db);
  db.rejectLineup = true;
  await f.click('start');
  assert.match(f.status.textContent, /не удалось/);
  assert.deepEqual(db.records.s1.skills, [7, 7, 28]);
  db.rejectLineup = false;
  await f.click('start');
  assert.deepEqual(db.records.s1.skills, [25, 19, 6]);
  assert.equal(db.records.s1.keep, 'untouched');
  await f.answer('13');
  assert.match(f.html, /Удар 1 · Распад/);
  await f.answer('12,5');
  f.close();
  db.events.push(practice('g', 24, false, 's1', '2026-12-31T23:00:00'));
  db.day = '2027-01-01';
  const g = mount(t, 'boss', db);
  assert.match(g.html, /Удар 2 · Сопротивление/);
  await g.answer('4');
  await g.click('awards');
  assert.doesNotMatch(g.html, /data-club="print-boss"/);
  await g.click('boss');
  await g.answer('70');
  assert.match(g.html, /Шторм позади/);
  assert.deepEqual(db.events.filter(e => e.module === 'club' && e.correct).map(e => e.id),
    [0, 1, 2].map(i => 'boss-2026-12-28-' + i));
  await g.click('season');
  total(g, 4);
  await g.click('all');
  total(g, 7);
  db.day = '2027-01-04';
  await g.click('boss');
  assert.match(g.html, /Точных ударов · 0 из 3/);
  await g.click('awards');
  assert.match(g.html, /Громоотвод<\/strong><small>Получен/);
  assert.match(g.html, /Побед всего · 1/);
  assert.doesNotMatch(g.html, /data-club="print"/);
  await g.click('print-boss');
  checkPrint(g, 'Громоотвод');
  await g.click('card');
  assert.match(decodeURIComponent(g.cards[0].href), /Баллы — 4.*неделю — 0/);
  await g.click('boss');
  await g.click('start');
  assert.equal(db.records.s1.week, '2027-01-04');
  assert.equal(db.records.s1.skills[0], 24);
});

test('invalid drafts, transient failure, concurrent advance and unchanged remote form', async t => {
  const f = mount(t, 'quest');
  for (const bad of ['8 м/с', '8e0', '8..0', '8.0000000', '"><img src=x>']) {
    await f.answer(bad);
    assert.equal(f.status.dataset.tone, 'error');
    assert.match(f.status.textContent, /Введите число/);
    assert.ok(f.html.includes('value="' + escapeHTML(bad) + '"'));
    assert.doesNotMatch(f.html, /<img/);
  }
  assert.equal(f.db.requests.length, 0);
  f.db.rejectResult = true;
  await f.answer('8');
  assert.match(f.status.textContent, /не удалось/);
  assert.match(f.html, /value="8"/);
  assert.equal(f.db.events.length, 0);
  f.db.rejectResult = false;
  await f.answer('8');
  assert.deepEqual(f.db.requests.map(r => r.event.id), ['lock-0', 'lock-0']);
  const field = f.field;
  f.type('2');
  f.hint.open = true;
  f.refresh();
  assert.equal(f.field, field);
  assert.equal(f.hint.open, true);
  const peer = mount(t, 'quest', f.db);
  await peer.answer('2');
  f.refresh();
  assert.notEqual(f.field, field);
  assert.ok(f.headingFocused);
  assert.match(f.status.textContent, /другой вкладке/);
  assert.match(f.html, /Замок 3 · Мост/);
  assert.doesNotMatch(f.html, /value="2"/);
  await peer.answer('360');
  await f.answer('360'); // The store has advanced but the watch has not run yet.
  assert.equal(f.db.events.length, 3);
  assert.equal(f.db.requests.length, 4);
  assert.match(f.status.textContent, /Задание изменилось/);
});

test('concurrent mounts: fresh weekly reducer, double submit, deduplication and late commit', async t => {
  const db = store([practice('first', 6, false)]);
  const a = mount(t, 'boss', db), b = mount(t, 'boss', db);
  let release;
  db.wait = new Promise(resolve => { release = resolve; });
  await a.click('start');
  db.events.push(practice('later', 18, false, 's1', '2026-12-31T10:00:00'));
  await b.click('start');
  assert.equal(db.records.s1, undefined);
  release();
  await flush();
  assert.equal(db.records.s1.skills[0], 6);
  assert.match(a.html, /Удар 1 · Работа/);
  assert.match(b.html, /Удар 1 · Работа/);
  db.wait = new Promise(resolve => { release = resolve; });
  await a.answer('70');
  await a.answer('70');
  await b.answer('70');
  assert.equal(db.requests.length, 2);
  assert.equal(db.events.length, 2);
  assert.equal(b.field.readOnly, true);
  assert.match(a.html, /Удар 1 · Работа/);
  const prior = a.html;
  a.close();
  release();
  await flush();
  assert.equal(a.html, prior);
  assert.equal(a.status.textContent, '');
  assert.equal(db.events.length, 3);
  assert.equal(db.events.at(-1).id, 'boss-2026-12-28-0');
  await b.click('season');
  total(b, 2);
});

test('print failure is visible and changing pupil invalidates a pending print', async t => {
  const locks = [1, 3, 6, 8, 12].map((skill, i) =>
    ({ ...practice('lock-' + i, skill, true), module: 'club', points: 2 }));
  const f = mount(t, 'awards', store(locks), 'teacher', 's1');
  await f.click('print');
  const first = f.frames[0];
  first.contentWindow.print = () => { throw Error('Unavailable'); };
  first.onload();
  assert.equal(first.isConnected, false);
  assert.match(f.status.textContent, /Печать не удалась/);
  await f.click('print');
  const pending = f.frames[1];
  f.select(2);
  assert.doesNotMatch(f.html, /data-club="print"/);
  pending.onload?.();
  assert.equal(pending.isConnected, false);
  assert.equal(pending.prints, 0);
});
