'use strict';

// Run the unmodified classic script through its public mount and event handlers.
// This is a narrow DOM double. Storage, form values and remote events are supplied by the tests.
const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const script = new Script(readFileSync(join(__dirname, 'app.js'), 'utf8'), { filename: 'ledger/app.js' });
const today = '2028-03-10';
const owner = { id: 't1', role: 'teacher' };
const parent = { id: 'p1', role: 'parent', child: 's1' };
const pupils = ['Ученик <А>', '\t=2+2;"Б"\n', 'Ученик 03', 'Ученик 04']
  .map((name, i) => ({ id: 's' + (i + 1), name, group: i === 3 ? 'g2' : 'g1' }));
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pay = (amount, date = today) => ({ amount: String(amount), date });
const fee = (amount, due, through = due, date = today) => ({ ...pay(amount, date), due, through });

function fixture(t) {
  const db = {}, downloads = [], requests = [], batches = [];
  let sequence = 0, mount, blob;
  function blocked() { requests.push('network'); throw Error('Unexpected network call'); }
  script.runInNewContext({
    DD: { register(id, mod) { assert.equal(id, 'ledger'); assert.equal(mount, undefined); mount = mod.mount; } },
    FormData: class { constructor(form) { return Object.entries(form.fields); } },
    window: { confirm: () => env.discard, fetch: blocked },
    fetch: blocked, WebSocket: blocked, XMLHttpRequest: blocked, navigator: { sendBeacon: blocked },
    document: { createElement(tag) {
      assert.equal(tag, 'a');
      return { click() { downloads.push({ name: this.download, blob }); } };
    } },
    Blob, URL: { createObjectURL(b) { blob = b; return 'blob:mock'; }, revokeObjectURL() { blob = null; } },
    setTimeout(fn) { fn(); }
  });
  const env = { db, downloads, batches, open, discard: true, fail: false };
  t.after(() => assert.deepEqual(requests, []));
  function open(user = owner, studentId = 's1') {
    const events = new Map(), nodes = new Map(), reads = [], messages = [];
    let watcher, markup = '', closed = false;
    function q(key) {
      if (!nodes.has(key)) nodes.set(key, {
        innerHTML: '', fields: {}, disabled: false, focus() {},
        set textContent(text) { this.innerHTML = esc(text); },
        get textContent() { return this.innerHTML.replace(/<[^>]*>/g, ''); },
        matches: s => key === s, closest: s => s === 'form' && key === 'form'
      });
      return nodes.get(key);
    }
    const root = {
      set innerHTML(html) {
        markup = html;
        nodes.clear();
        q('[data-month]').value = html.match(/data-month[^>]*value="([^"]+)"/)?.[1];
      },
      querySelector: q,
      querySelectorAll: () => [...nodes.values()].filter(n => !n.disabled),
      addEventListener(key, fn) { assert(!events.has(key)); events.set(key, fn); },
      removeEventListener(key, fn) { assert.equal(events.get(key), fn); events.delete(key); }
    };
    const dispose = mount(root, {
      user, students: pupils, params: { studentId }, esc, today: () => today,
      uid: () => 'qa-' + (++sequence), toast: msg => messages.push(msg),
      get(key, fallback) { reads.push(key); return structuredClone(db[key] ?? fallback); },
      watch(fn) { watcher = fn; return () => { watcher = undefined; }; },
      async batch(pairs) {
        batches.push(Array.from(pairs, ([key]) => key));
        const draft = structuredClone(db);
        for (const [key, reduce] of pairs) draft[key] = structuredClone(reduce(draft[key]));
        if (env.fail) throw Error('Ошибка записи');
        Object.assign(db, draft);
      }
    });
    function close() {
      if (closed) return;
      closed = true;
      dispose();
      assert.equal(events.size, 0);
      assert.equal(watcher, undefined);
    }
    t.after(close);
    function click(action, id) {
      const b = q('[data-action="' + action + '"]');
      b.dataset = { action, id };
      events.get('click')?.({ target: { closest: () => b } });
    }
    function month(value) {
      const target = q('[data-month]');
      target.value = value;
      events.get('input')({ target });
      events.get('change')({ target });
    }
    function edit(fields) {
      const target = q('form');
      target.fields = fields;
      q('input[name=void]').checked = fields.void === 'yes';
      events.get('input')({ target });
    }
    const submit = () => events.get('submit')?.({ target: q('form'), preventDefault() {} });
    async function post(action, fields, id) {
      const previous = messages.length;
      assert(markup.includes('data-action="' + action + '"'), action);
      if (id) assert(markup.includes('data-id="' + id + '"'), id);
      click(action, id);
      edit(fields);
      await submit();
      assert.equal(messages.length, previous + 1, q('[data-error]').textContent || action);
    }
    return { reads, messages, q, click, edit, close, month, submit, post, notify: () => watcher?.(),
      get html() { return root.textContent || markup; }, get error() { return q('[data-error]').textContent; } };
  }
  return env;
}

test('Deadlines, same-day grouping, gaps in coverage and credit', async t => {
  const { open, db, batches } = fixture(t);
  const a = open();
  assert.match(a.html, /Начислите стоимость/);
  await a.post('charge', fee(300, today, '2028-03-01'));
  await a.post('charge', fee(400, '2028-03-09', '2028-03-08'));
  await a.post('charge', fee(200, '2028-03-09', '2028-03-03'));
  for (const [paid, debt, deadline, next, coverage] of [
    [250, 650, '2028-03-09', 350, null], [350, 300, today, 300, null],
    [300, 0, null, 0, '2028-03-08'], [50, -50, null, 0, '2028-03-08']
  ]) {
    await a.post('payment', pay(paid));
    const { balance, dueDate, nextAmount, paidThrough, revision } = db['home:s1'];
    assert.deepEqual([balance, dueDate, nextAmount, paidThrough], [debt, deadline, next, coverage]);
    assert.equal(revision, db.staff.books.s1.revision);
    assert.deepEqual(batches.at(-1), ['staff', 'home:s1']);
    if (debt === 650) assert.match(a.html, /Просрочено 350 ₽/);
    else assert.doesNotMatch(a.html, /Просрочено \d/);
  }
  assert.match(open(parent).html, /Оплачено по 08\.03\.2028/);
});

test('Parent reads only linked receipts even with a wider roster and a foreign route', async t => {
  const { open, db, downloads, batches } = fixture(t);
  const p = open(parent, 's4');
  assert.match(p.html, /Пока нет оплат/);
  const a = open();
  await a.post('charge', fee(900, today));
  await a.post('payment', pay(125));
  await open(owner, 's4').post('payment', pay(733));
  p.notify();
  assert.deepEqual(p.reads, ['home:s1', 'home:s1']);
  assert.match(p.html, /Ученик &lt;А&gt;/);
  assert.match(p.html, /К оплате 775 ₽/);
  assert.match(p.html, /125 ₽/);
  assert.doesNotMatch(p.html, /<А>|733|Ученик 04|900|Начисление|data-action/);
  assert.deepEqual(Object.keys(db['home:s1']).sort(),
    ['balance','dueDate','history','nextAmount','paidThrough','revision']);
  assert.deepEqual(db['home:s1'].history, [{ kind: 'payment', amount: 125, date: today }]);
  const before = batches.length;
  for (const user of [{ id: 's1', role: 'student' }, { id: 'a1', role: 'assistant' },
    { id: 't2', role: 'teacher' }, { ...parent, child: null }]) {
    const other = open(user);
    assert.match(other.html, /Нет доступных записей/);
    assert.deepEqual(other.reads, []);
    other.click('export');
  }
  p.click('export');
  p.click('charge');
  await p.submit();
  assert.equal(downloads.length, 0);
  assert.equal(batches.length, before);
  p.close();
  p.notify();
  assert.equal(p.reads.length, 2);
});

test('Mismatch, correction across months, private audit, repeat checks and void', async t => {
  const { db, open } = fixture(t);
  const a = open(), checks = () => db.staff.books.s1.checks.map(c => c.month);
  for (const [month, amount] of [['01',100], ['02',200], ['03',300]]) {
    await a.post('payment', pay(amount, '2028-' + month + '-05'));
    await a.post('check', { amount: String(amount) });
  }
  a.click('check');
  for (const [amount, direction] of [['299', /В журнале на 1 ₽/], ['301', /В выписке на 1 ₽/]]) {
    a.edit({ amount });
    const before = structuredClone(db);
    await a.submit();
    assert.match(a.error, direction);
    assert.deepEqual(db, before);
  }
  a.click('close');
  await a.post('check', { amount: '300' });
  assert.deepEqual(checks(), ['2028-01','2028-02','2028-03']);
  a.month('2028-02');
  const id = db.staff.books.s1.entries[1].id;
  const reason = '<Причина>';
  a.click('correct', id);
  a.edit({ ...pay(220), reason: ' ' });
  await a.submit();
  assert.match(a.error, /причину/);
  a.edit({ ...pay(220), reason });
  assert.match(a.q('[data-delta]').textContent, /Повторите сверку/);
  await a.submit();
  assert.deepEqual(checks(), ['2028-01']);
  assert.match(a.html, /&lt;Причина&gt;/);
  assert.doesNotMatch(a.html, /<Причина>/);
  const change = db.staff.books.s1.changes[0];
  assert.deepEqual([change.before.amount, change.after.amount, change.reason], [200,220,reason]);
  assert.equal(db['home:s1'].balance, -620);
  await a.post('check', { amount: '520' });
  await a.post('correct', { void: 'yes', reason: 'Дубликат' }, id);
  assert.deepEqual(checks(), ['2028-01']);
  assert.equal(db.staff.books.s1.changes[1].after, null);
  assert.equal(db['home:s1'].balance, -400);
  assert.doesNotMatch(JSON.stringify(db['home:s1']), /Причина|Дубликат|checks|changes|"id"/);
  a.month('2028-02');
  await a.post('check', { amount: '0' });
});

test('Owner CSV bytes separate month end from current credit and exclude audit details', async t => {
  const { open, db, downloads } = fixture(t);
  const a = open();
  await a.post('charge', fee(1000,'2028-01-31','2028-01-31','2028-01-10'));
  await a.post('charge', fee(300,'2028-02-29','2028-02-29','2028-02-10'));
  await a.post('payment', pay(160,'2028-02-20'));
  await a.post('correct', { ...pay(150,'2028-02-20'), reason: 'Личная пометка' }, db.staff.books.s1.entries[2].id);
  await a.post('check', { amount: '150' });
  await a.post('payment', pay(1200));
  a.month('2028-02');
  a.click('export');
  assert.equal(downloads.length, 1);
  const { name, blob } = downloads[0];
  assert.equal(name, 'ddphys-ledger-2028-02.csv');
  const csv = Buffer.from(await blob.arrayBuffer()).toString('utf8');
  assert.ok(csv.startsWith('\uFEFF"Ученик";'));
  const rows = csv.split('\r\n');
  assert.equal(rows.length, pupils.length + 2);
  assert.equal(rows[1], '"Ученик <А>";"2028-02";"2028-03-10";1000;300;150;1150;0;50;0;"";"2028-02-29";"2028-03-10"');
  assert.ok(rows[2].startsWith('"\'=2+2;""Б""";'));
  assert.doesNotMatch(csv, /Личная пометка|qa-|staff|history/);
});

test('Invalid entries never reach batch. Leap, non-leap and year-end previews stay local', async t => {
  const { open, batches, downloads } = fixture(t);
  const a = open();
  a.click('charge');
  for (const fields of [ ...['','0','-1','1.25','1e3','1000000000'].map(n => fee(n,today)),
    fee(10,'2028-02-30'), fee(10,today,'2027-02-29'), fee(10,today,today,'2028-03-11') ]) {
    a.edit(fields);
    await a.submit();
    assert.ok(a.error, JSON.stringify(fields));
  }
  a.click('preview');
  for (const [date, dates] of [
    ['2028-01-31', ['31.01.2028','29.02.2028','31.03.2028']],
    ['2027-01-31', ['31.01.2027','28.02.2027','31.03.2027']],
    ['2028-12-31', ['31.12.2028','31.01.2029','28.02.2029']]
  ]) {
    a.edit(pay(210,date));
    await a.submit();
    const html = a.q('output').innerHTML;
    assert.deepEqual(html.match(/\d\d\.\d\d\.\d{4}/g), dates);
    assert.equal(html.match(/210 ₽/g)?.length, 3);
    assert.match(html, /630 ₽/);
  }
  a.edit(pay(210,'9999-11-01'));
  await a.submit();
  assert.ok(a.error);
  assert.equal(a.q('output').innerHTML, '');
  assert.equal(batches.length + downloads.length, 0);
});

test('Remote warning and independent revision guards prevent stale writes', async t => {
  const { open, db, downloads } = fixture(t);
  const notified = open(), silent = open(), writer = open();
  for (const a of [notified, silent]) { a.click('payment'); a.edit(pay(50)); }
  await writer.post('payment', pay(80));
  notified.notify();
  assert.match(notified.q('[data-remote]').textContent, /другой вкладке/);
  notified.click('export');
  assert.equal(downloads.length, 0);
  await notified.submit();
  assert.match(notified.error, /Закройте форму/);
  const saved = structuredClone(db);
  await silent.submit();
  assert.match(silent.error, /другой вкладке/);
  assert.deepEqual(db, saved);
  db['home:s1'].revision = 'different';
  const split = structuredClone(db);
  writer.click('payment');
  writer.edit(pay(120));
  await writer.submit();
  assert.match(writer.error, /другой вкладке/);
  assert.deepEqual(db, split);
});

test('Rejected batch can retry. Double submit and disposal during save', async t => {
  const env = fixture(t);
  const a = env.open();
  a.click('payment');
  a.edit(pay(110));
  env.fail = true;
  await a.submit();
  assert.equal(a.error, 'Ошибка записи');
  assert.deepEqual(env.db, {});
  env.fail = false;
  const first = a.submit(), second = a.submit();
  a.close();
  await Promise.all([first, second]);
  assert.equal(env.batches.length, 2);
  assert.equal(a.messages.length, 0);
  assert.equal(env.db.staff.books.s1.entries.length, 1);
  assert.match(env.open(parent).html, /Аванс 110 ₽/);
});

test('Invalid report month blocks a new check and export', async t => {
  const { open, downloads } = fixture(t);
  const a = open();
  for (const value of ['', '2028-13']) {
    a.month(value);
    assert.match(a.q('[data-month-error]').textContent, /Выберите месяц/);
    assert.ok(a.q('[data-action="check"]').disabled);
    assert.ok(a.q('[data-action="export"]').disabled);
    a.click('export');
    a.click('check');
    assert.equal(a.q('[data-form]').innerHTML, '');
  }
  assert.equal(downloads.length, 0);
});

test('Clearing the report month also blocks a check already open', async t => {
  const { open, db } = fixture(t);
  const a = open();
  await a.post('payment', pay(125));
  a.click('check');
  assert.match(a.q('[data-form]').innerHTML, /Сверка поступлений/);
  a.edit({ amount: '125' });
  a.month('');
  if (!a.q('[type=submit]').disabled) {
    await a.submit();
    assert.match(a.error, /месяц/);
  }
  assert.deepEqual(db.staff.books.s1.checks, []);
});

test('Cancelling a month change cannot reactivate a stale class export', async t => {
  const env = fixture(t);
  const a = env.open();
  a.click('payment');
  a.edit(pay(50));
  await env.open(owner, 's4').post('payment', pay(733));
  a.notify();
  env.discard = false;
  a.month('2028-02');
  assert.equal(a.q('[data-month]').value, '2028-03');
  a.click('export');
  assert.equal(env.downloads.length, 0);
  env.discard = true;
  a.click('close');
  a.click('export');
  assert.equal(env.downloads.length, 1);
  assert.match(await env.downloads[0].blob.text(), /"Ученик 04";"2028-03";"2028-03-10";0;0;733;-733;/);
});

test('Monthly reconciliation accepts the exact sum of two valid 500 million receipts', async t => {
  const { open, db } = fixture(t);
  const a = open();
  await a.post('payment', pay(500000000));
  await a.post('payment', pay(500000000));
  a.click('check');
  a.edit({ amount: '1000000000' });
  await a.submit();
  assert.equal(db.staff.books.s1.checks[0]?.amount, 1000000000, a.error);
});

test('A partial credit does not cancel another pupil’s debt in class totals', async t => {
  const { open, db } = fixture(t);
  const a = open();
  await a.post('payment', pay(90));
  a.click('select', 's4');
  await a.post('charge', fee(320, '2028-03-09'));
  assert.equal(db['home:s1'].balance, -90);
  assert.equal(db['home:s4'].balance, 320);
  assert.match(a.html, /Долг на сегодня<\/dt><dd>320 ₽/);
  assert.ok(a.html.indexOf('data-id="s4"') < a.html.indexOf('data-id="s1"'));
});

// Opt in to the sibling consumer check so the ledger suite also works in isolation.
if (process.argv.includes('--family')) test('Family distinguishes the next amount from total debt', async t => {
  const { open, db } = fixture(t);
  const a = open();
  await a.post('charge', fee(600, '2028-03-09'));
  await a.post('charge', fee(300, '2028-03-15'));
  await a.post('payment', pay(250));
  const record = db['home:s1'];
  assert.deepEqual([record.balance, record.nextAmount, record.dueDate], [650,350,'2028-03-09']);
  const p = open(parent);
  assert.match(p.html, /650 ₽/);
  assert.match(p.html, /09\.03\.2028 · 350 ₽/);

  let family;
  const source = readFileSync(join(__dirname, '..', 'family', 'app.js'), 'utf8');
  new Script(source, { filename: 'family/app.js' }).runInNewContext({
    DD: { register(id, mod) { assert.equal(id, 'family'); family = mod; } }
  });
  const root = { addEventListener() {}, removeEventListener() {}, querySelector() {} };
  const dispose = family.mount(root, {
    user: parent, students: pupils.slice(0, 1), params: {}, today: () => today, esc,
    get: (k, fallback) => k === 'family:s1' ? { consent: { granted: true, by: 'p1', id: 'test' } } : fallback,
    read: (m,k,fallback) => m === 'ledger' && k === 'home:s1' ? structuredClone(record) : fallback,
    results: () => [], watch: () => () => {}
  });
  t.after(dispose);
  const panel = root.innerHTML.match(/<section class="fm-payment">[\s\S]*?<\/section>/)?.[0];
  assert.ok(panel, 'Missing family payment section');
  const text = panel.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.match(text, /650 ₽/);
  assert.match(text, /350 ₽/);
});
