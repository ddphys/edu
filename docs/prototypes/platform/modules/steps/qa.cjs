'use strict';

// Run with Node from any directory. No browser, external packages or writes.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, 'app.js'), 'utf8');
const document = { activeElement: null };
let mount, check, tasks;
const DD = {
  register(id, mod) {
    assert.equal(id, 'steps');
    assert.equal(mount, undefined);
    mount = mod.mount;
  },
  inspect(fn, list) { check = fn; tasks = list; }
};
// Expose the two private values in the test copy only. No learner input is code.
const script = source.replace(/\bDD\.register\s*\(/, 'DD.inspect(check, tasks); DD.register(');
vm.runInNewContext(script, { DD, document }, {
  filename: 'steps/app.js', contextCodeGeneration: { strings: false, wasm: false }, timeout: 2000
});
assert.equal(typeof mount, 'function');
assert.equal(typeof check, 'function');

// Independent answer keys from the four problem statements.
const cases = [
  ['walk', 1, 't', 6, 1, '4t=12+2t', '2t=12', '12:2=t'],
  ['force', 3, 'F', 17, 1, '(F-5)/4=3', '3×4=F−5', 'F=5+3⋅4'],
  ['current', 18, 'I', 1, 2, '4I+8I=6', '6=12I', 'I=0,3+0.2'],
  ['speed', 7, 'v', 5, 1, '2v²/2=25', '√(9v²)=15', 'sqrt(25)=v']
];
const task = id => tasks.find(t => t.id === id);
function verdict(id, lines, type, at) {
  const out = check(task(id), lines);
  assert.deepEqual([out.type, out.at], [type, at], JSON.stringify({ id, lines, out }));
  return out;
}

test('classic script, offline API boundary and four known single-root problems', () => {
  assert.doesNotMatch(source, /\b(?:eval|Function|fetch|XMLHttpRequest|WebSocket|importScripts)\s*\(|\b(?:localStorage|sessionStorage|indexedDB)\b/);
  for (const [id, skill, x, n, d, given, mid, end] of cases) {
    const t = task(id);
    assert.deepEqual([t.skill, t.variable, ...t.answer], [skill, x, n, d]);
    assert.equal(t.start.replace(/\s/g, ''), given);
    assert.equal(verdict(id, [given], 'next').unchanged, true);
    verdict(id, [mid, end], 'solved');
    verdict(id, [end, mid], 'next');
    verdict(id, [end, x + '=0', end], 'wrong', 1);
  }
});

test('same nonnegative solution set after scaling, moving terms and adding a second root', t => {
  let count = 0;
  for (const [id, , x, n, d, , mid, end] of cases) {
    // Build a(dx-p)(bx-c)+R(x)=R(x) in expanded form, with R(x)=3x²-4x+7.
    // Derive expectations solely from the supplied factors, including a=0 and c=0.
    for (const a of [-3, 0, 2]) for (const b of [2, 3, 10]) {
      for (const p of [n, n + 1]) for (const c of [-7, -1, 0, 1, 3, 13, b*n/d, b*n/d+1]) {
        if (!Number.isInteger(c)) continue;
        const left = '(' + (a*d*b+3) + ')' + x + '²+(' + (-a*(d*c+b*p)-4) + ')' + x + '+(' + (a*p*c+7) + ')';
        const right = '3' + x + '²-4' + x + '+7';
        const valid = a !== 0 && p === n && (c < 0 || c*d === n*b);
        for (const line of [left + '=' + right, right + '=' + left]) {
          verdict(id, [mid, line, end], valid ? 'solved' : 'wrong', valid ? undefined : 1);
          count++;
        }
      }
    }
  }
  t.diagnostic(count + ' independently constructed transitions');
});

test('exact rationals, domain boundary and principal roots', () => {
  verdict('walk', ['(t−6)(t+0,00000000000000000001)=0', 't=√(9/4)÷0,25'], 'solved');
  verdict('walk', ['(t-6)(t-0.00000000000000000001)=0'], 'wrong', 0);
  verdict('walk', ['(t-6)(t-6.00000000000000000001)=0'], 'wrong', 0);
  verdict('current', ['(2I-1)²=0', 'I=4^(-1)+1/4'], 'solved');
  verdict('current', ['I=1/2+1/10^8/10^8/10^8'], 'wrong', 0);
  verdict('speed', ['v²=25', '√((-v)²)=5', 'v=5'], 'solved');
  verdict('force', ['F=2³+3²'], 'solved');
  verdict('force', ['F=−2²+21'], 'solved');
});

test('first invalid transition wins and the hint addresses that operation', () => {
  const sign = verdict('walk', ['6t=12', 't=2'], 'wrong', 0);
  assert.match(sign.hint, /знак.*2t|2t.*знак/i);
  const neg = verdict('walk', ['2t=12', 't=-6', 't=6'], 'wrong', 1);
  assert.match(neg.hint, /знак|нул|отрицат/i);
  const extra = verdict('walk', ['2t=12', 't(t−6)=0', 't=6'], 'wrong', 1);
  assert.match(extra.message, /корень.*0/i);
  assert.match(verdict('current', ['12I=6', 'I=2'], 'wrong', 1).hint, /числител|дроб/i);
  assert.match(verdict('speed', ['v²=25', 'v=25'], 'wrong', 1).hint, /квадрат|корень/i);
  for (const line of ['0=0', 't=t', '0=1', '2t=6', 't²+1=0']) {
    verdict('walk', ['12=2t', line, 't=6'], 'wrong', 1);
  }
});

test('unfinished, malformed, unsupported and oversized rows stay distinct from math errors', () => {
  const groups = {
    incomplete: ['', '   '],
    syntax: ['t=1/0', 't=0^0', 't=√(-1)', 't=6=6', 't=6,0,0', 't=12 2', 't=6 с',
      't=6;alert(1)', 't=6<script>', 't=6' + ' '.repeat(118)],
    unsupported: ['t/t=1', '1/(t-6)=1', 't=√(2)', 't³=216', '√(t)=2', 't=2^9',
      '9*((10^8)^8)^3*10^6*t=0', 't*(((10^8)^6)^4)*9999999=0']
  };
  for (const [type, lines] of Object.entries(groups)) {
    for (const line of lines) verdict('walk', ['2t=12', line, 't=6'], type, 1);
  }
  verdict('walk', ['t=6' + ' '.repeat(117)], 'solved');
});

// A model of the fields used by mount(), not an HTML parser or a rendering test.
const escapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = value => String(value).replace(/[&<>"']/g, c => escapeMap[c]);
const unesc = text => text.replace(/&(?:amp|lt|gt|quot|#39);/g,
  value => Object.keys(escapeMap).find(c => escapeMap[c] === value));
const idle = () => new Promise(resolve => setImmediate(resolve));
let revision = 0;

function element() {
  const classes = new Set();
  return {
    dataset: {}, classes, innerHTML: '',
    classList: { toggle(name, on) { if (on) classes.add(name); else classes.delete(name); } },
    get textContent() { return unesc(this.innerHTML.replace(/<[^>]*>/g, '')); },
    set textContent(value) { this.innerHTML = esc(value); }
  };
}
function row(html) {
  const line = element(), note = element();
  note.id = html.match(/class="st-note" id="([^"]+)"/)[1];
  const match = html.match(/<input [^>]*data-line="(\d+)"[^>]*value="([^"]*)"/);
  const input = match && {
    dataset: { line: match[1] }, value: unesc(match[2]), attributes: {},
    selectionStart: 0, selectionEnd: 0,
    matches: s => s === '[data-line]',
    setAttribute(k, v) { this.attributes[k] = v; },
    removeAttribute(k) { delete this.attributes[k]; },
    focus() { document.activeElement = this; },
    setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
    setRangeText(value, a, b) { this.value = this.value.slice(0, a) + value + this.value.slice(b); }
  };
  return { ...element(), line, note, input,
    querySelector: s => ({ '.st-line': line, '.st-note': note, input })[s] };
}
function notebook(t, { role = 'student', params = {}, data = {} } = {}) {
  const handlers = new Map(), parts = new Map(), results = new Map();
  const reads = [], writes = [], posts = [], notices = [];
  const fail = { save: false, post: false };
  let rows = [], watch;
  const lines = {
    get innerHTML() { return this.html; },
    set innerHTML(html) {
      this.html = html;
      rows = html.split('<div class="st-entry">').slice(1).map(row);
    }
  };
  function find(s) {
    if (s === '[data-lines]') return lines;
    if (s === '[data-hint]') return null; // Only initial disclosure markup is tested.
    if (!parts.has(s)) parts.set(s, element());
    return parts.get(s);
  }
  const root = {
    set innerHTML(html) { parts.clear(); this.html = html; },
    get innerHTML() { return this.html; },
    querySelector: find,
    querySelectorAll(s) {
      if (s === '.st-entry') return rows;
      assert.equal(s, '[data-line]');
      return rows.map(r => r.input).filter(Boolean);
    },
    contains: el => rows.some(r => r.input && r.input === el),
    addEventListener: (name, fn) => handlers.set(name, fn),
    removeEventListener(name, fn) { assert.equal(handlers.get(name), fn); handlers.delete(name); }
  };
  const people = [
    { id: 's1', group: 'g1', name: 'Ира' }, { id: 's4', group: 'g2', name: 'Юра' }
  ];
  const students = role === 'teacher' ? people : people.slice(0, 1);
  const api = {
    user: { role, id: ({ student: 's1', teacher: 't1', parent: 'p1', assistant: 'a1' })[role],
      child: role === 'parent' ? 's1' : undefined },
    students, studentId: 's1', params, esc, uid: () => 'rev-' + ++revision,
    toast: msg => notices.push(msg),
    watch(fn) { watch = fn; return () => { watch = undefined; }; },
    get(k, fallback) {
      reads.push(k);
      assert.ok(students.some(s => s.id === k) && role !== 'assistant');
      return structuredClone(data[k] ?? fallback);
    },
    async update(k, reduce) {
      writes.push(k);
      await Promise.resolve();
      if (fail.save) throw Error('simulated write failure');
      const next = reduce(structuredClone(data[k]));
      assert.ok(next && !next.then);
      data[k] = JSON.parse(JSON.stringify(next));
      return structuredClone(data[k]);
    },
    async result(event) {
      posts.push(structuredClone(event));
      if (fail.post) throw Error('simulated result failure');
      if (!results.has(event.id)) results.set(event.id, structuredClone(event));
      return results.get(event.id);
    }
  };
  const dispose = mount(root, api);
  t.after(() => {
    assert.equal(dispose(), undefined);
    assert.equal(handlers.size, 0);
    assert.equal(watch, undefined);
    assert.ok(writes.every(k => k === 's1' && role === 'student'));
    assert.ok(posts.every(e => e.studentId === 's1' && role === 'student'));
  });
  const send = (name, target, extra) => handlers.get(name)({ target, preventDefault() {}, ...extra });
  const click = dataset => send('click', { closest: s => s === 'button' ? { dataset } : null });
  return {
    root, find, reads, writes, posts, results, notices, fail, data, click,
    get rows() { return rows; },
    get book() { return data.s1?.books?.walk; },
    remote: () => watch(),
    action: action => click({ action }),
    choose: (field, value) => send('change', { value, matches: s => s === '[data-' + field + ']' }),
    enter: (i, ctrlKey = false) => send('keydown', rows[i].input, { key: 'Enter', ctrlKey }),
    edit(i, value) {
      const input = rows[i].input;
      input.value = value;
      input.focus();
      input.setSelectionRange(value.length, value.length);
      send('input', input);
      return input;
    }
  };
}

test('copy the last row, stop at 2 → 3, edit, submit, deduplicate and review', async t => {
  const b = notebook(t, { params: { studentId: 's4' } });
  assert.match(b.root.innerHTML, /value="guide" selected/);
  assert.match(b.find('[data-guide]').textContent, /Подсказка/);
  b.action('copy');
  assert.equal(b.rows[0].input.value, task('walk').start);
  b.edit(0, '2t=12');
  b.enter(0);
  assert.equal(b.rows[1].input.value, '2t=12');
  assert.equal(b.rows[1].input.selectionStart, 5);
  b.edit(1, 't=-6');
  b.enter(0);
  assert.equal(b.rows[2].input.value, 't=-6');
  b.edit(2, 't=6');
  await idle();
  assert.deepEqual(b.book.lines, ['2t=12', 't=-6', 't=6']);
  assert.equal(b.posts.length, 0);
  b.enter(2, true);
  await idle();
  assert.equal(b.book.attempts, 1);
  assert.deepEqual(b.rows.map(r => r.input.attributes['aria-invalid']), ['false', 'true', 'false']);
  assert.equal(document.activeElement, b.rows[1].input);
  assert.equal(b.rows[1].input.attributes['aria-describedby'], b.rows[1].note.id);
  assert.match(b.rows[1].note.textContent, /2 → 3[\s\S]*знак/);
  assert.match(b.rows[2].note.textContent, /не проверен/);
  assert.equal(b.rows[2].line.classes.has('st-valid'), false);
  const teacher = notebook(t, { role: 'teacher', data: b.data });
  assert.match(teacher.rows[1].note.textContent, /2 → 3/);
  assert.match(teacher.find('[data-count]').textContent, /1/);
  await b.action('check');
  assert.equal(b.posts.length, 1);
  b.edit(1, 't=6');
  b.click({ remove: '2' });
  await b.action('check');
  teacher.remote();
  assert.match(teacher.find('[data-feedback]').textContent, /t = 6 с/);
  b.edit(1, 't=12/2');
  await b.action('check');
  assert.deepEqual([...b.results.values()].map(e => [e.skill, e.correct, e.points]),
    [[1, false, 0], [1, true, 1]]);
  assert.equal(b.posts.at(-1).id, b.posts[1].id);
  assert.equal(teacher.writes.length + teacher.posts.length, 0);
});

test('keypad digits, selected expressions, caret, line limits and mode changes', async t => {
  const b = notebook(t, { params: { skill: 18 } });
  assert.match(b.root.innerHTML, /value="solo" selected/);
  assert.match(b.find('[data-guide]').innerHTML, /<details data-hint\s*>/);
  for (const key of [...'0123456789I,+-*/=()²^', 'fraction', 'root', 'back', 'left', 'right']) {
    assert.ok(b.root.innerHTML.includes('data-key="' + key + '"'), key);
  }
  b.action('empty');
  for (const [key, expected, pos] of [
    ['fraction', 'I=(2+3)/()', 9], ['root', 'I=√(2+3)', 8],
    ['²', 'I=(2+3)²', 8], ['^', 'I=(2+3)^', 8]
  ]) {
    const field = b.edit(0, 'I=2+3');
    field.setSelectionRange(2, 5);
    b.click({ key });
    assert.deepEqual([field.value, field.selectionStart, field.selectionEnd], [expected, pos, pos]);
  }
  b.edit(0, 'I=');
  for (const key of ['fraction', '1', 'right', 'right', 'right', '2']) b.click({ key });
  assert.equal(b.rows[0].input.value, 'I=(1)/(2)');
  b.choose('mode', 'guide');
  await b.action('check');
  assert.equal(b.data.s1.books.current.mode, 'guide');
  assert.equal(b.posts[0].skill, 18);
  assert.match(b.find('[data-feedback]').textContent, /I = 1\/2 А/);
  b.edit(0, '1'.repeat(120));
  b.click({ key: 'root' });
  assert.equal(b.rows[0].input.value.length, 120);
  assert.match(b.notices.at(-1), /120/);
  for (let i = 0; i < 17; i++) b.enter(0);
  await idle();
  assert.equal(b.data.s1.books.current.lines.length, 16);
  assert.ok(b.find('[data-action="copy"]').disabled);
});

test('teacher selection, linked parent, assistant exclusion and escaped learner text', t => {
  const line = 't=6"><b>текст</b>';
  const data = {
    s1: { books: { walk: { lines: [line], checked: true } } },
    s4: { books: { walk: { lines: ['3t=18'], mode: 'solo' } } }
  };
  const student = notebookForRole('student');
  const teacher = notebookForRole('teacher');
  const parent = notebookForRole('parent');
  const assistant = notebookForRole('assistant');
  function notebookForRole(role) {
    return notebook(t, { role, params: { studentId: 's4' }, data });
  }
  assert.match(teacher.find('[data-lines]').innerHTML, /3t=18/);
  teacher.choose('pupil', 's1');
  for (const b of [teacher, parent, student]) {
    assert.ok(b.find('[data-lines]').innerHTML.includes(esc(line)));
    assert.doesNotMatch(b.find('[data-lines]').innerHTML, /<b>/);
  }
  for (const b of [teacher, parent]) {
    assert.doesNotMatch(b.root.innerHTML, /data-action="check"|data-key=|data-mode/);
    assert.doesNotMatch(b.find('[data-lines]').innerHTML, /<input|data-remove/);
    b.action('copy');
    b.action('check');
    assert.equal(b.writes.length + b.posts.length, 0);
  }
  assert.doesNotMatch(parent.root.innerHTML, /data-pupil/);
  assert.deepEqual([...new Set(parent.reads)], ['s1']);
  assert.deepEqual([...new Set(student.reads)], ['s1']);
  assert.match(assistant.root.textContent, /Тетрадь/);
  assert.equal(assistant.reads.length, 0);
});

test('only explicit math outcomes are posted, other books and sibling fields survive', async t => {
  const data = { s1: { extra: 9, books: { force: { lines: ['F=17'] } } } };
  const b = notebook(t, { data });
  b.action('empty');
  for (const line of ['', 't=', 't/t=1', '2t=12', '2t=12']) {
    b.edit(0, line);
    await b.action('check');
    assert.equal(b.posts.length, 0, line);
  }
  assert.equal(data.s1.extra, 9);
  assert.deepEqual(data.s1.books.force, { lines: ['F=17'] });
  b.edit(0, 't=6');
  b.click({ task: 'force' });
  await idle();
  assert.deepEqual(b.book.lines, ['t=6']);
  assert.equal(b.rows[0].input.value, 'F=17');
  assert.match(b.root.innerHTML, /value="guide" selected/);
  b.click({ task: 'speed' });
  assert.match(b.root.innerHTML, /value="solo" selected/);
  assert.equal(b.posts.length, 0);
});

test('failed draft blocks navigation, retry commits, failed posting can resume after remount', async t => {
  const b = notebook(t);
  b.fail.save = true;
  b.action('empty');
  b.edit(0, 't=6');
  await idle();
  assert.match(b.find('[data-issue]').innerHTML, /data-action="retry"/);
  b.click({ task: 'force' });
  assert.equal(b.rows[0].input.value, 't=6');
  await b.action('check');
  assert.equal(b.posts.length, 0);
  assert.equal(b.book, undefined);
  b.fail.save = false;
  await b.action('retry');
  assert.deepEqual(b.book.lines, ['t=6']);
  b.fail.post = true;
  await b.action('check');
  assert.equal(b.results.size, 0);
  assert.equal(b.book.resultPending, true);
  assert.match(b.find('[data-issue]').innerHTML, /data-action="post"/);
  const reopened = notebook(t, { data: b.data });
  await reopened.action('post');
  assert.equal(reopened.posts[0].id, b.posts[0].id);
  assert.equal(reopened.book.resultPending, false);
  assert.equal(reopened.book.attempts, 1);
  assert.equal(reopened.results.size, 1);
});

test('a racing write keeps both drafts until an explicit reload or overwrite', async t => {
  for (const action of ['reload', 'keep']) {
    const b = notebook(t);
    b.action('empty');
    await idle();
    b.edit(0, 't=6');
    b.data.s1.books.walk = { lines: ['t=5'], revision: 'remote' };
    await idle();
    assert.match(b.find('[data-issue]').innerHTML, /data-action="reload"/);
    assert.equal(b.rows[0].input.value, 't=6');
    assert.deepEqual(b.book.lines, ['t=5']);
    await b.action(action);
    assert.equal(b.rows[0].input.value, action === 'reload' ? 't=5' : 't=6');
    assert.deepEqual(b.book.lines, [b.rows[0].input.value]);
    assert.equal(b.results.size, 0);
  }
});

test('a remote edit during focus must not post a result before conflict resolution', async t => {
  const b = notebook(t);
  b.action('empty');
  b.edit(0, 't=6');
  await idle();
  b.data.s1.books.walk = { lines: ['t=5'], revision: 'remote' };
  b.remote();
  assert.match(b.find('[data-issue]').innerHTML, /data-action="keep"/);
  b.enter(0, true);
  await idle();
  await b.action('check');
  assert.deepEqual(b.book.lines, ['t=5']);
  assert.equal(b.posts.length, 0, JSON.stringify(b.posts));
  await b.action('keep');
  assert.deepEqual(b.book.lines, ['t=6']);
  assert.equal(b.book.attempts, 0);
  await b.action('check');
  assert.equal(b.posts.length, 1);
  assert.equal(b.posts[0].correct, true);
});

test('a failed result survives further edits and a later correct solution', async t => {
  const b = notebook(t);
  b.fail.post = true;
  b.action('empty');
  b.edit(0, 't=-6');
  await b.action('check');
  b.edit(0, 't=6');
  await b.action('check');
  b.edit(0, '2t=12');
  await idle();
  assert.equal(b.book.resultPending, true);
  assert.equal(b.results.size, 0);
  const reopened = notebook(t, { data: b.data });
  await reopened.action('post');
  assert.deepEqual(reopened.posts.map(e => [e.correct, e.points]), [[false, 0], [true, 1]]);
  assert.equal(reopened.results.size, 2);
  assert.equal(reopened.posts[0].id, b.posts[0].id);
  assert.equal(reopened.book.attempts, 2);
  assert.equal(reopened.book.checked, false);
  assert.equal(reopened.book.resultPending, false);
  assert.deepEqual(reopened.book.lines, ['2t=12']);
});

test('out-of-range stored work cannot become a correct solution through truncation', async t => {
  // These records are outside the editor limits. Simulate previously saved data at api.get.
  const oversized = ['t=6' + ' '.repeat(117) + '+1'];
  const tooMany = [...Array(15).fill('2t=12'), 't=6', 't=-6'];
  const errors = [];
  for (const lines of [oversized, tooMany]) {
    const key = lines.length === 1 ? '122 characters' : '17 rows';
    const data = { s1: { books: { walk: { lines, checked: true } } } };
    const teacher = notebook(t, { role: 'teacher', data });
    if (/Верно|Решено/.test(teacher.find('[data-feedback]').textContent + teacher.root.innerHTML)) {
      errors.push(key + ' marked solved for teacher');
    }
    data.s1.books.walk.checked = false;
    const b = notebook(t, { data });
    await b.action('check');
    if (b.posts.length) errors.push(key + ' posted an outcome');
    assert.deepEqual(b.book.lines, lines);
    assert.match(b.rows.at(-1).note.textContent, /120|лимит/);
    if (lines === oversized) b.edit(0, 't=6');
    else b.click({ remove: '16' });
    await b.action('check');
    assert.equal(b.results.size, 1);
    assert.ok(b.posts.at(-1).correct);
  }
  assert.deepEqual(errors, []);
});

test('keypad navigation is safe before focusing a row in an oversized stored book', async t => {
  const lines = [...Array(15).fill('2t=12'), 't=6', 't=-6', 't=9'];
  const b = notebook(t, { data: { s1: { books: { walk: { lines } } } } });
  b.click({ key: 'left' });
  assert.deepEqual(b.book.lines, lines);
  b.click({ remove: '16' });
  assert.equal(b.rows.at(-1).input.value, 't=9');
  b.click({ remove: '16' });
  await b.action('check');
  assert.deepEqual(b.book.lines, lines.slice(0, 16));
  assert.equal(b.posts.length, 1);
  assert.equal(b.posts[0].correct, true);
});
