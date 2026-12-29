'use strict';
// node --test exam/qa.cjs
// Execute the shipped classic scripts. Only clock, I/O and a small DOM surface are simulated.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {Script, createContext} = require('node:vm');
const read = file => readFileSync(join(__dirname, file), 'utf8');
const scripts = ['../database.js', 'app.js'].map(file => new Script(read(file), {filename:file}));
const catalog = JSON.parse(read('../departments.json').replace(/^\uFEFF/, ''));
const accounts = [
  {id:'s1', role:'student', group:'g1', name:'Ученик <1>'},
  {id:'s4', role:'student', group:'g2', name:'Ученик 04'},
  {id:'p1', role:'parent', child:'s1'}, {id:'p4', role:'parent', child:'s4'},
  {id:'t1', role:'teacher'}, {id:'a1', role:'assistant', group:'g1'}
];
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const settle = () => new Promise(resolve => setImmediate(resolve));

// Minimal queued transactions for databaseLayer. Each transaction sees the previous commit.
// No disk DB, browser, network, packages, or changes to app.js.
function classroom(t) {
  let now = 1800000000000, seq = 0, failPath = '', failed = 0;
  const rows = new Map(), tabs = new Set();
  const db = {createObjectStore() {
    return {add(record) { assert.ok(!rows.has(record.id)); rows.set(record.id,structuredClone(record)); }};
  }, transaction() {
    const ops = [], writes = new Map();
    let aborted = false;
    function request(load) {
      const req = {};
      ops.push(() => { req.result = structuredClone(load()); req.onsuccess?.(); });
      return req;
    }
    const store = {
      getAll: () => request(() => [...rows.values()]),
      get: key => request(() => writes.get(key) ?? rows.get(key)),
      put(record) {
        if (failPath && record.id === failPath) {
          failPath = ''; failed++; aborted = true;
        }
        writes.set(record.id, structuredClone(record));
      }
    };
    const tx = {objectStore: () => store, abort() { aborted = true; }};
    queueMicrotask(() => {
      for (const op of ops) { if (aborted) break; op(); }
      if (aborted) return tx.onabort();
      for (const [id, row] of writes) rows.set(id, row);
      tx.oncomplete();
    });
    return tx;
  }};
  let created = false;
  const indexedDB = {open() {
    const req = {result:db};
    queueMicrotask(() => {
      if (!created) { created = true; req.onupgradeneeded(); }
      req.onsuccess();
    });
    return req;
  }};
  async function open(id = 's1', params = {}, beforeResult) {
    let mount, refresh, subscriptions = 0;
    const timers = new Set(), routes = [], root = makeRoot();
    const vm = createContext({
      indexedDB, structuredClone, crypto:{randomUUID:() => 'qa-' + ++seq},
      Date:class extends Date { static now() { return now; } },
      window:{addEventListener(name, fn) { assert.equal(name, 'focus'); refresh = fn; }},
      setInterval(fn) { timers.add(fn); return fn; }, clearInterval:fn => timers.delete(fn),
      FileReader:class { readAsDataURL(file) { this.result = file.src; queueMicrotask(() => this.onload()); } },
      Image:class { async decode() { if (this.src.endsWith(',YmFk')) throw Error('decode'); } },
      DD:{register(name, module) { assert.equal(name, 'exam'); mount = module.mount; }}
    });
    for (const script of scripts) script.runInContext(vm);
    const layer = vm.databaseLayer(catalog, accounts, () => {}, err => assert.fail(err));
    await layer.start();
    const user = accounts.find(a => a.id === id);
    const api = layer.api(user, 'exam');
    if (beforeResult) {
      const publish = api.result;
      api.result = async event => { await beforeResult(event); return publish(event); };
    }
    const watch = api.watch;
    Object.assign(api, {esc, params, toast() {}, go:(...args) => routes.push(structuredClone(args)),
      watch(fn) { const off = watch(fn); subscriptions++; return () => { subscriptions--; off(); }; }});
    const dispose = mount(root, api);
    const tab = {
      root, api, routes, get html() { return root.innerHTML; },
      // Test setup for the simulated parent in this fixture only.
      consent(granted) {
        assert.equal(user.role,'parent');
        return layer.api(user,'family').update('family:'+user.child,old => ({...old,consent:{granted,by:id,id:'fixture-'+id+'-'+now,at:now,sample:true}}));
      },
      get run() { return api.get(api.studentId, {}).runs?.[0]; },
      events:() => structuredClone(api.results()),
      async focus() { refresh(); await settle(); },
      async tick() { for (const fn of timers) fn(); await settle(); },
      async click(action, value) {
        const el = root.buttons(action).find(b => value === undefined || b.dataset.val === String(value));
        assert.ok(el && !el.disabled, 'Missing or disabled button ' + action + ' ' + (value ?? ''));
        root.emit('click', el); await settle();
      },
      input(value, field = 'answer') {
        const el = root.field(field);
        assert.ok(!el.disabled && !el.readOnly);
        el.value = value; el.selectionStart = el.selectionEnd = value.length; root.emit('input', el);
      },
      async change(field, value) {
        const el = root.field(field);
        if (field === 'file') el.files = [value]; else el.value = value;
        root.emit('change', el); await settle();
      },
      async submit() { await tab.click('finishAsk'); await tab.click('finish'); },
      async score(value, comment = '') {
        await tab.change('score', String(value)); tab.input(comment, 'comment');
        await tab.click('score');
      },
      close() {
        dispose(); tabs.delete(tab);
        assert.equal(subscriptions, 0); assert.equal(timers.size, 0); assert.equal(root.handlers.size, 0);
      }
    };
    tabs.add(tab);
    return tab;
  }
  t.after(() => { for (const tab of tabs) tab.close(); assert.equal(failPath, '', 'Fault never reached'); });
  return {open, advance(ms) { now += ms; }, reject(path) { failPath = path; }, get failed() { return failed; }};
}

// Derive target and index from actual rendered tags. Never invent unavailable actions.
function makeRoot() {
  let markup, nodes;
  const handlers = new Map();
  function parse(html) {
    return [...html.matchAll(/<[\w-]+\b[^>]*\bdata-[^>]*>/g)].map(([tag]) => {
      const dataset = Object.fromEntries([...tag.matchAll(/\bdata-([\w-]+)(?:="([^"]*)")?/g)].map(m => [m[1], m[2] ?? '']));
      const attrs = new Map([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1],m[2]]));
      let content = '';
      return {
        tag, dataset, value:attrs.get('value') ?? '', textContent:'', children:[],
        get innerHTML() { return content; },
        set innerHTML(value) { content = value; this.children = parse(value); },
        disabled:/\sdisabled\b/.test(tag), readOnly:/\sreadonly\b/.test(tag),
        focus() { this.focused = true; },
        setAttribute(key,v) { attrs.set(key,v); }, getAttribute(key) { return attrs.get(key); },
        setRangeText(text,a,b) {
          this.value = this.value.slice(0,a) + text + this.value.slice(b);
          this.selectionStart = this.selectionEnd = a + text.length;
        },
        matches(sel) {
          return sel.split(',').some(s => {
            const m = s.trim().match(/^\[data-([\w-]+)(?:="([^"]*)")?\]$/);
            assert.ok(m,'Unsupported selector ' + s);
            return Object.hasOwn(dataset,m[1]) && (m[2] === undefined || dataset[m[1]] === m[2]);
          });
        },
        closest(sel) { return this.matches(sel) ? this : null; }
      };
    });
  }
  const all = () => nodes.flatMap(node => [node,...node.children]);
  return {
    handlers,
    addEventListener(type, fn) { handlers.set(type, fn); },
    removeEventListener(type, fn) { assert.equal(handlers.get(type), fn); handlers.delete(type); },
    emit(type, target) { handlers.get(type)({target}); },
    set innerHTML(html) { markup = html; nodes = parse(html); },
    get innerHTML() { return markup; },
    querySelector(sel) { return all().find(el => el.matches(sel)) ?? null; },
    field(name) { const el = this.querySelector('[data-' + name + ']'); assert.ok(el, 'Missing data-' + name); return el; },
    buttons(action) { return all().filter(el => el.dataset.ex === action); },
    values(action) { return this.buttons(action).map(el => Number(el.dataset.val)); }
  };
}

// Independently calculated from the stated quantities, in the requested units.
const answers = [
  360/20, (12-2)/4, 18/3, 200*3/100, 400/1000*5, 15*4, 2*3**2/2, 600/30, 81/30,
  80/0.2, 1000*10*2/1000, 30/20, 2*8, 8400/(4200*1), 330*200/1000, 100*150/500,
  0.3*10, 12/8, 1/(1/6+1/6), 24*2, 2**2*5*3, 90-35, 1/(25/100), 6-4, 800/2**(6/3)
];
const retryAnswers = [
  900/180, (18-6)/3, (14-4)/2, 150*2/100, 160*10/1000, 30*2.5, 0.5*4**2/2, 3600/120,
  32/40, 120/0.4, 1000*10*500/1e6, 60/24, 0.68*500, 9000/(900*2), 330*0.5, 100*320/800,
  250*20/1000, 9/12, 1/(1/6+1/3), 12*0.5, 0.5**2*8*10, 90-25, 1/0.2, 5-2.5, 1200/2**(6/2)
];
const skills = [...read('../skills/handoff.md').matchAll(/^(\d+)\. ([^\r\n]+)/gm)].map(m => m[2]);
const examIds = [2,3,5,9,11,13,16,19,20,22];
const decimal = n => String(answers[n-1]).replace('.', ',');
const reply = (tab, id) => tab.api.get('private:s1', {}).replies?.[id];

test('both forms of all 25 drills match numerical calculations and the agreed skill order', async t => {
  const f = classroom(t);
  const u = await f.open('s1', {skill:26});
  assert.equal(u.root.buttons('drill').length, 0);
  assert.equal(skills.length, 25);
  assert.deepEqual(u.root.values('pick'), Array.from({length:25}, (_,i) => i+1));
  assert.match(u.html, /Авторские задачи и нумерация для занятий/);
  for (const form of [answers,retryAnswers]) for (let n = 1; n <= 25; n++) {
    await u.click('pick', n); await u.click('drill');
    assert.ok(u.html.includes(skills[n-1]));
    assert.equal(u.run.forms[0],form === retryAnswers);
    u.input(' +' + String(form[n-1]).replace('.',',') + ' '); await u.submit();
    const e = u.events().at(-1);
    assert.equal(e.skill, n); assert.equal(e.label, '№ '+n+' · '+skills[n-1]); assert.equal(e.correct, true, 'Skill ' + n);
    assert.equal(e.points, 1); assert.equal(e.module, 'exam'); assert.ok(e.detail); assert.ok(!('xp' in e));
    await u.click('back');
  }
  assert.equal(new Set(u.events().map(e => e.id)).size, 50);
});

test('diagnostic skips, invalid input, confirmation, explanations and targeted retry', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('test'); assert.deepEqual(u.run.ids, [1,7,14,18,23]);
  assert.deepEqual(u.root.values('jump').slice(0,5), [0,1,2,3,4]);
  u.input('18'); await u.click('jump',1); u.input('<b>9</b>');
  await u.click('jump',2); u.input('2.0'); u.input('2,00');
  await u.click('jump',3); u.input('1.5e0'); await u.click('finishAsk');
  assert.match(u.html, /№ 5 · пропуск/); assert.match(u.html, /№ 4 · формат/);
  await u.click('cancel'); assert.equal(u.run.done, 0); assert.equal(u.events().length, 0);
  await u.submit();
  assert.deepEqual(u.run.answers, ['18','<b>9</b>','2,00','1.5e0','']);
  assert.deepEqual(u.events().map(e => e.points), [1,0,1,0,0]);
  assert.match(u.html, /&lt;b&gt;9&lt;\/b&gt;/); assert.doesNotMatch(u.html, /<b>9<\/b>/);
  assert.match(u.html, /12\/8 = 1,5 А/);
  assert.deepEqual(u.root.values('study'), [7,18,23]); assert.deepEqual(u.root.values('again'), [7,18,23]);
  await u.click('study',18); assert.deepEqual(u.routes, [['study',{skill:18}]]);
  u.close();
  const retry = await f.open('s1',{skill:18});
  f.advance(10); await retry.click('drill'); retry.input('0.75'); await retry.submit();
  assert.equal(retry.events().length, 6); assert.equal(retry.events()[5].correct, true);
  assert.equal(retry.events()[3].correct, false);
  await retry.click('back'); await retry.click('open', u.run.id); assert.match(retry.html,/Исправлено/);
});

test('queued answers, remount, original deadline and exactly one outcome per short answer', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('exam');
  const {start,end,id,ids} = u.run;
  assert.deepEqual(ids, examIds); assert.equal(end-start, 1200000);
  u.input('2'); u.input('2,5'); await u.click('jump',9); u.input('55');
  await u.click('jump',10); u.input('a < b', 'text');
  await settle(); u.close(); f.advance(60000);
  const a = await f.open();
  assert.equal(a.run.end,end); assert.match(a.html, /19:00/); assert.match(a.html,/a &lt; b/);
  assert.equal(a.run.position,10); assert.equal(a.run.answers[9],'55');
  const b = await f.open(); await a.click('jump',0);
  assert.equal(a.root.field('answer').value,'2,5');
  f.advance(1080000); await a.tick(); assert.match(a.root.field('announce').textContent,/последняя минута/);
  f.advance(60000);
  a.input('99'); b.input('late', 'text'); await Promise.all([a.tick(), b.tick()]);
  await a.focus();
  assert.equal(a.run.done,end); assert.equal(a.run.answers[0],'2,5');
  assert.equal(reply(a,id).text, 'a < b'); assert.equal(reply(a,id).locked,true);
  assert.equal(a.root.querySelector('[data-answer]'), null);
  assert.equal(a.events().length,10); assert.equal(a.events().filter(e => e.correct).length,2);
  assert.deepEqual(a.events().map(e => e.skill),examIds);
});

test('a failed submission rolls back both locks and supports a clean retry', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('exam'); await u.click('jump',10); u.input('Черновик','text'); await u.click('finishAsk');
  f.reject('exam/private:s1'); await u.click('finish');
  assert.equal(f.failed,1); assert.equal(u.run.done,0); assert.ok(!reply(u,u.run.id).locked);
  assert.equal(u.events().length,0); assert.ok(u.root.field('error').textContent);
  await u.click('finish'); assert.ok(u.run.done); assert.equal(u.events().length,10);
});

test('photo checks, replacement, removal, private work and role boundaries', async t => {
  const f = classroom(t), u = await f.open(), teacher = await f.open('t1');
  const png = {type:'image/png', size:8, src:'data:image/png;base64,cWE='};
  const jpeg = {type:'image/jpeg', size:8, src:'data:image/jpeg;base64,cTQ='};
  await u.click('exam'); await u.click('jump',10);
  const id = u.run.id;
  for (const bad of [{...png,type:'image/svg+xml'}, {...png,size:1100001}, {...png,src:''},
    {...png,src:'data:image/png;base64,YmFk'}]) {
    await u.change('file',bad);
    assert.ok(!reply(u,id)?.photo); assert.match(u.root.field('error').textContent, /Не удалось открыть фото/);
  }
  await u.change('file',png); assert.ok(u.root.field('preview').innerHTML.includes(png.src));
  await u.change('file',jpeg); assert.equal(reply(u,id).photo,jpeg.src);
  await u.click('clear'); assert.ok(!reply(u,id).photo); assert.ok(!u.html.includes(jpeg.src));
  await u.change('file',png); u.input('Решение </pre><svg>', 'text'); await u.submit();
  assert.ok(!JSON.stringify([u.run,u.events()]).includes('Решение'));
  assert.ok(!JSON.stringify([u.run,u.events()]).includes(png.src));
  assert.ok(!teacher.html.includes(id)); await teacher.focus(); await teacher.click('open',id);
  assert.match(teacher.html, /Решение &lt;\/pre&gt;&lt;svg&gt;/); assert.ok(teacher.html.includes(png.src));
  assert.doesNotMatch(teacher.html, /Ученик <1>/);
  await teacher.score(0,'Проверьте <силы>');
  assert.equal(teacher.api.get('home:s1').grades[id].score,0);
  const event = teacher.events().at(-1);
  assert.equal(event.skill,3); assert.equal(event.points,0); assert.equal(event.correct,false);
  assert.doesNotMatch(JSON.stringify(event), /Решение|Проверьте|base64/);
  const parent = await f.open('p1'); await parent.click('open',id);
  assert.match(parent.html,/Проверьте &lt;силы&gt;/); assert.doesNotMatch(parent.html,/&lt;svg&gt;|base64|data-score/);
  assert.equal(parent.api.get('private:s1'), undefined);
  const p4 = await f.open('p4'); await p4.consent(true);
  const other = await f.open('s4'); assert.equal(other.api.get('s1'),undefined); assert.equal(other.events().length,0);
  await other.click('test'); await other.submit(); await teacher.focus(); await parent.focus();
  await teacher.change('student','s4'); await teacher.click('open',other.run.id);
  assert.doesNotMatch(teacher.html,/&lt;svg&gt;|base64|&lt;силы&gt;/); assert.equal(parent.api.get('s4'),undefined);
  const assistant = await f.open('a1'); assert.doesNotMatch(assistant.html,/data-ex|&lt;svg&gt;|base64/);
});

async function submitted(f, perfect = false) {
  const u = await f.open(); await u.click('exam');
  if (perfect) {
    for (const [i, n] of examIds.entries()) {
      await u.click('jump',i); u.input(decimal(n));
    }
    await u.click('jump',10); u.input('a = (24 − 6)/6 = 3 м/с²', 'text');
  }
  await u.submit();
  const id = u.run.id, teacher = await f.open('t1');
  await teacher.click('open',id);
  return {u,id,teacher};
}

test('Q1: published score and comment reach the student', async t => {
  const f = classroom(t), {u,id,teacher} = await submitted(f,true);
  assert.match(u.html,/Часть 2 · На проверке/); assert.equal(u.api.get('home:s1'),undefined);
  await teacher.score(2,'Проверьте путь'); await u.focus();
  assert.equal(teacher.api.get('home:s1').grades[id].score,2);
  assert.equal(u.events().at(-1).points,2);
  const reloaded = await f.open(); await reloaded.click('open',id);
  for (const tab of [u,reloaded]) {
    assert.match(tab.html,/Проверьте путь/); assert.match(tab.html,/Всего · 12 из 13/);
    assert.deepEqual(tab.root.values('again'),[3]); assert.equal(tab.api.get('s1').grades[id].score,2);
  }
  await reloaded.click('again',3); assert.deepEqual(reloaded.run.ids,[3]); assert.deepEqual(reloaded.run.forms,[true]);
});

test('Q2: a rejected autosave must not silently drop the latest input on navigation', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('test'); u.input('1'); await settle();
  f.reject('exam/s1'); u.input('18'); await settle();
  assert.equal(f.failed,1); assert.equal(u.root.field('answer').value,'18');
  assert.match(u.root.field('status').textContent,/несохранённые/);
  await u.click('jump',1);
  assert.equal(u.run.position,0); assert.equal(u.root.field('answer').value,'18');
  assert.equal(u.run.answers[0],'1'); await u.click('retry'); await u.click('jump',1);
  assert.equal(u.run.position,1); assert.equal(u.run.answers[0],'18');
});

test('Q3: a failed edit cannot be silently replaced with an earlier answer at submission', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('test'); u.input('1'); await settle();
  f.reject('exam/s1'); u.input('18'); await u.click('finishAsk');
  assert.equal(f.failed,1);
  assert.equal(u.root.buttons('finish').length,0); assert.equal(u.run.done,0);
  await u.click('retry'); await u.submit(); assert.equal(u.events()[0].correct,true);
});

test('Q4: recover missing short results after partial publication', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('test'); const id = u.run.id;
  f.reject('_events/exam/s1/exam-'+id+'-1');
  await u.submit(); assert.equal(f.failed,1);
  assert.ok(u.run.done); assert.equal(u.events().length,1); assert.equal(u.root.buttons('sync').length,1); u.close();
  const reloaded = await f.open(); await settle(); await reloaded.click('open',id);
  assert.equal(reloaded.events().length,5); assert.equal(reloaded.root.buttons('sync').length,0);
});

test('Q5: recover a missing written result after the grade commits', async t => {
  const f = classroom(t), {id,teacher} = await submitted(f);
  f.reject('_events/exam/s1/exam-'+id+'-written');
  await teacher.score(3); assert.equal(f.failed,1); assert.equal(teacher.root.buttons('sync').length,1);
  assert.equal(teacher.events().length,10);
  teacher.close(); const reloaded = await f.open('t1'); await settle(); await reloaded.click('open',id);
  assert.equal(reloaded.api.get('home:s1').grades[id].score,3);
  assert.equal(reloaded.events().length,11); assert.equal(reloaded.events().at(-1).correct,true);
});

test('Q6: key insertion, format markers, exact fractions and square roots', async t => {
  const f = classroom(t), u = await f.open('s1',{skill:18});
  await u.click('drill');
  const marker = u.root.querySelector('[data-index="0"]');
  assert.equal(marker.getAttribute('aria-current'),'step');
  u.input('3'); await u.click('key','/'); assert.match(marker.getAttribute('aria-label'),/формат/);
  u.input('3/0'); assert.match(marker.getAttribute('aria-label'),/формат/);
  u.input('3/2'); assert.match(marker.getAttribute('aria-label'),/ответ введён/);
  await u.submit(); assert.equal(u.events()[0].correct,true);
  await u.click('back'); await u.click('pick',12); await u.click('drill');
  u.input('9/42'); await u.click('key','⌫');
  const el = u.root.field('answer'); el.selectionStart = el.selectionEnd = 0;
  await u.click('key','√'); assert.equal(el.value,'√9/4'); await u.submit();
  assert.equal(u.events()[1].correct,true);
});

test('Q7: equivalent decimal ratio on the 12 V, 8 ohm problem', async t => {
  const f = classroom(t), u = await f.open('s1',{skill:18});
  await u.click('drill'); u.input('0,3/0,2');
  assert.match(u.root.querySelector('[data-index="0"]').getAttribute('aria-label'),/ответ введён/);
  await u.submit(); assert.equal(u.run.answers[0],'0,3/0,2'); assert.equal(u.events()[0].skill,18);
  assert.equal(u.events()[0].correct,true,'0,3/0,2 = 3/2');
  await u.click('back'); await u.click('pick',12); await u.click('drill');
  u.input('1,50000000000000001'); await u.submit(); assert.equal(u.events()[1].correct,false);
});

test('Q8: remove a failed attachment and submit text only', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('exam'); await u.click('jump',10); u.input('3 м/с², 24 м','text'); await settle();
  f.reject('exam/private:s1');
  await u.change('file',{type:'image/png',size:8,src:'data:image/png;base64,cWE='});
  assert.equal(f.failed,1); assert.ok(!reply(u,u.run.id).photo);
  assert.equal(u.root.buttons('retry').length,1);
  await u.click('clear'); await u.click('finishAsk');
  assert.equal(u.root.buttons('retry').length,0); assert.equal(u.root.buttons('finish').length,1);
  await u.click('finish'); assert.equal(reply(u,u.run.id).text,'3 м/с², 24 м'); assert.ok(!reply(u,u.run.id).photo);
});

test('Q9: missing marks are rejected, and two teacher tabs cannot publish conflicting scores', async t => {
  const f = classroom(t), {id,teacher} = await submitted(f);
  await teacher.click('score');
  assert.match(teacher.root.field('error').textContent,/Выберите оценку/);
  assert.ok(teacher.root.field('score').focused); assert.equal(teacher.api.get('home:s1'),undefined);
  const other = await f.open('t1'); await other.click('open',id);
  await other.change('score','3'); other.input('Вторая вкладка','comment');
  await teacher.score(1,'Первая вкладка'); await other.focus();
  assert.equal(other.root.field('comment').value,'Вторая вкладка'); await other.click('score');
  assert.match(other.root.field('error').textContent,/уже опубликована/);
  assert.equal(other.api.get('home:s1').grades[id].score,1); assert.equal(other.api.get('s1').grades[id].score,1);
  assert.equal(other.events().length,11); assert.equal(other.events().at(-1).points,1);
});

test('Q10: expired remount locks immediately and permits retry after a failed automatic batch', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('exam'); const end = u.run.end; u.input('2,5'); await settle(); u.close();
  f.advance(1200001); f.reject('exam/private:s1');
  const expired = await f.open();
  assert.equal(expired.root.querySelector('[data-answer]'),null); await settle();
  assert.equal(f.failed,1); assert.equal(expired.run.done,0); assert.equal(expired.events().length,0);
  await expired.click('expire'); assert.equal(expired.run.done,end); assert.equal(expired.run.auto,true);
  assert.equal(expired.events().length,10); assert.ok(expired.events()[0].correct);
});

test('Q11: switching pupils during grade recovery must never credit the next pupil', async t => {
  const f = classroom(t), {u,id,teacher} = await submitted(f);
  const p4 = await f.open('p4'); await p4.consent(true);
  const first = 'exam-'+id+'-written', path = '_events/exam/s1/'+first;
  f.reject(path); await teacher.score(1);
  await u.click('back'); await u.click('exam'); await u.submit();
  const second = u.run.id;
  await teacher.focus(); await teacher.click('back'); await teacher.click('open',second);
  f.reject(path); await teacher.score(3);
  assert.equal(f.failed,2); assert.equal(teacher.events().length,20);
  assert.equal(teacher.api.get('home:s1').grades[second].score,3); teacher.close();
  let paused = false;
  const gate = Promise.withResolvers();
  const tab = await f.open('t1',{},e => {
    if (e.id === first) { paused = true; return gate.promise; }
  });
  assert.ok(paused);
  const switchable = !tab.root.field('student').disabled && !tab.root.field('body').disabled;
  if (switchable) await tab.change('student','s4');
  gate.resolve(); await settle();
  if (!switchable) await tab.change('student','s4');
  const other = await f.open('s4');
  assert.equal(other.run,undefined);
  assert.deepEqual(other.events(),[]);
  assert.equal(tab.api.get('home:s4'),undefined);
  await tab.change('student','s1'); await settle();
  assert.equal(tab.events().filter(e => e.studentId === 's1').length,22);
  assert.equal(tab.events().find(e => e.id === 'exam-'+second+'-written').points,3);
});

test('Q12: permanent answer failure at expiry uses the last commit and warns the student', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('exam'); u.input('1'); await settle();
  f.reject('exam/s1'); u.input('2,5'); await settle();
  f.reject('exam/s1'); f.advance(1200000); await u.tick();
  assert.equal(f.failed,2); assert.equal(u.run.done,u.run.end); assert.deepEqual(u.run.unsaved,['0']);
  assert.equal(u.run.answers[0],'1'); assert.match(u.html,/Часть изменений не сохранилась/);
  assert.equal(u.events().length,10); assert.equal(u.events()[0].correct,false);
});

test('Q13: third event fails, then two remounts recover exactly ten outcomes', async t => {
  const f = classroom(t), u = await f.open();
  await u.click('exam'); const id = u.run.id;
  f.reject('_events/exam/s1/exam-'+id+'-2'); await u.submit();
  assert.equal(f.failed,1); assert.equal(u.events().length,2); u.close();
  for (let i = 0; i < 2; i++) {
    const reopened = await f.open(); await settle();
    assert.equal(reopened.events().length,10); assert.deepEqual(reopened.events().map(e => e.skill),examIds);
    reopened.close();
  }
});

test('Q14: no student attempt without consent, revocation stops an already open editor', async t => {
  const f = classroom(t), parent = await f.open('p4'), blocked = await f.open('s4');
  // Direct mount to exercise database checks independently of the shell route guard.
  await assert.rejects(blocked.api.update('s4',() => ({runs:[]})));
  assert.equal(blocked.run,undefined); blocked.close();
  await parent.consent(true); const u = await f.open('s4');
  await u.click('test'); u.input('18'); await settle();
  await parent.consent(false); u.input('15'); await settle();
  await parent.focus(); assert.equal(parent.api.get('s4').runs[0].answers[0],'18');
  assert.deepEqual(parent.events(),[]);
  await u.focus(); assert.equal(u.api.get('s4'),undefined); assert.deepEqual(u.events(),[]);
});

test('Q15: a stale editor can use the saved answer or deliberately replace it', async t => {
  const f = classroom(t), a = await f.open();
  await a.click('test'); const b = await f.open();
  a.input('18'); await settle(); await b.focus();
  assert.equal(b.root.field('answer').value,''); assert.equal(b.root.buttons('refresh').length,1);
  b.input('15'); await settle(); assert.equal(b.run.answers[0],'18');
  assert.equal(b.root.field('answer').value,'15'); await b.click('acceptRemote');
  assert.equal(b.root.field('answer').value,'18');
  b.input('14'); await settle(); a.input('17'); await settle();
  assert.equal(a.run.answers[0],'14'); await a.click('keepLocal');
  await b.focus(); await b.click('refresh');
  assert.equal(b.root.field('answer').value,'17'); assert.equal(b.run.answers[0],'17');
});

test('Q16: changing the written response during confirmation rolls back short-answer submission', async t => {
  const f = classroom(t), a = await f.open();
  await a.click('exam'); await a.click('jump',10); a.input('3 м/с²','text'); await settle();
  const b = await f.open(), id = a.run.id;
  await a.click('finishAsk'); b.input('3 м/с², 24 м','text'); await settle(); await a.focus();
  await a.click('finish'); assert.match(a.root.field('error').textContent,/другой вкладке/);
  const observer = await f.open();
  assert.equal(observer.run.done,0); assert.ok(!reply(observer,id).locked); assert.deepEqual(observer.events(),[]);
  assert.match(a.html,/3 м\/с², 24 м/);
  await a.click('finishAsk'); await b.click('finishAsk');
  await Promise.all([a.click('finish'),b.click('finish')]); await observer.focus();
  assert.ok(observer.run.done); assert.ok(reply(observer,id).locked); assert.equal(observer.events().length,10);
  assert.equal(reply(observer,id).text,'3 м/с², 24 м'); assert.equal(observer.root.querySelector('[data-text]'),null);
});

test('Q17: grade and pupil copy either both commit or both stay pending', async t => {
  const f = classroom(t), {id,u,teacher} = await submitted(f);
  f.reject('exam/s1'); await teacher.score(2,'Дописать формулу пути');
  assert.equal(f.failed,1); assert.ok(teacher.root.field('error').textContent);
  const observer = await f.open('t1');
  assert.equal(observer.api.get('home:s1'),undefined); assert.equal(observer.api.get('s1').grades,undefined);
  assert.equal(observer.events().length,10); assert.equal(teacher.root.field('comment').value,'Дописать формулу пути');
  await teacher.click('score'); await u.focus();
  assert.equal(u.api.get('s1').grades[id].score,2); assert.equal(u.events().length,11);
  await u.click('map'); assert.deepEqual(u.routes,[['skills',{studentId:'s1'}]]);
});
