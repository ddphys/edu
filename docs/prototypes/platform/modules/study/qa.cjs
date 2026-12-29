'use strict';

// From modules: node --test study/qa.cjs. Classic scripts, synthetic records, no browser.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {Script} = require('node:vm');
const {setImmediate: settle} = require('node:timers/promises');

const read = path => readFileSync(join(__dirname, '..', path), 'utf8');
function load(name) {
  const filename = name + '/app.js';
  let mount;
  const DD = {register(id, mod) {
    assert.equal(id, name);
    assert.equal(mount, undefined);
    mount = mod.mount;
  }};
  new Script(read(filename), {filename}).runInNewContext({DD, setInterval, clearInterval});
  assert.equal(typeof mount, 'function');
  return mount;
}
const study = load('study');
const esc = value => String(value ?? '').replace(/[<>&"']/g, c =>
  ({'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;'}[c]));
const pupils = ['s1','s2','s3','s4'].map((id,i) =>
  ({id, role:'student', name:'Ученик ' + (i+1), group:i===3?'g2':'g1'}));
const accounts = [...pupils, {id:'t1',role:'teacher'}, {id:'p1',role:'parent',child:'s1'},
  {id:'a1',role:'assistant',group:'g1'}];
const epoch = Date.UTC(2028,1,28,12);

function memory(events = []) {
  return {events:structuredClone(events), records:{}, day:'2028-02-28', seq:0,
    writes:[], attempts:[], routes:[], violations:[]};
}
function miss(module, id, skill, order, extra = {}) {
  return {module, id, skill, at:epoch + order, studentId:'s1', correct:false, points:0,
    label:'Ошибка ' + id, detail:'Условие ' + module + '/' + id, ...extra};
}

// Exercise the registered handlers. A markup replacement resets the simulated form fields.
function open(t, db, params = {}, actor = 's1', module = 'study') {
  const mount = module === 'study' ? study : load(module);
  const user = accounts.find(u => u.id === actor);
  const students = pupils.filter(s => actor==='t1' || s.id===actor || s.id===user.child ||
    (actor==='a1' && s.group===user.group));
  const visible = id => students.some(s => s.id===id);
  const listeners = new Map(), watchers = new Set(), attrs = new Map();
  const message = {textContent:''}, plot = {innerHTML:''};
  let html = '', form;
  const root = {
    get innerHTML() {return html;},
    set innerHTML(value) {
      html = value;
      message.textContent = '';
      const type = value.match(/<form\b[^>]*data-form="([^"]+)"/)?.[1];
      form = type ? {dataset:{form:type}, elements:{}} : null;
      if (!form) return;
      for (const [,name,content] of value.matchAll(/<textarea\b[^>]*name="(\w+)"[^>]*>([\s\S]*?)<\/textarea>/g)) {
        form.elements[name] = {name, value:content, form};
      }
      if (type==='solve') form.elements.answer = {name:'answer', value:'', form};
    },
    querySelector(selector) {
      if (selector==='.st-message') return message;
      if (selector==='.st-plot') return plot;
      if (selector.includes('[data-form=')) return form;
      const field = selector.match(/\[name=["']?(\w+)/)?.[1];
      return form?.elements[field] ?? null;
    },
    addEventListener(type, fn) {assert.ok(!listeners.has(type)); listeners.set(type,fn);},
    removeEventListener(type, fn) {assert.equal(listeners.get(type),fn); listeners.delete(type);},
    setAttribute:(name,value) => attrs.set(name,value),
    removeAttribute:name => attrs.delete(name),
    contains:() => true
  };
  const api = {
    user, students, studentId:students[0]?.id, params:Object.freeze({...params}), esc,
    today:() => db.day, uid:() => 'qa-' + (++db.seq),
    go:(id, options) => db.routes.push([id,structuredClone(options)]),
    watch(fn) {watchers.add(fn); return () => watchers.delete(fn);},
    get(key, fallback) {
      if (module==='study' && key!=='public' && (!visible(key) || actor==='a1')) db.violations.push('get ' + key);
      return structuredClone(db.records[module+'/'+key] ?? fallback);
    },
    read(other,key,fallback) {
      if (other!=='office' || key!=='public') db.violations.push('unexpected shared read '+other+'/'+key);
      return structuredClone(db.records[other+'/'+key] ?? fallback);
    },
    async update(key, reduce) {
      db.writes.push([module,actor,key]);
      if (!(actor==='t1' && key==='public' || user.role==='student' && key===actor)) db.violations.push('update ' + key);
      if (db.reject) throw Error('test rejection');
      const path = module+'/'+key;
      const next = reduce(structuredClone(db.records[path]));
      if (!next || typeof next!=='object' || next.then) db.violations.push('invalid reducer');
      db.records[path] = structuredClone(next);
      return structuredClone(next);
    },
    results:() => structuredClone(db.events.filter(e => visible(e.studentId)).sort((a,b) => a.at-b.at)),
    async result(value) {
      const e = structuredClone(value);
      db.attempts.push(e);
      if (actor!==e.studentId || !e.id || typeof e.correct!=='boolean' || !Number.isInteger(e.skill)
        || e.skill<1 || e.skill>25 || 'xp' in e) db.violations.push('invalid result');
      if (db.reject) throw Error('test rejection');
      const old = db.events.find(x => x.module===module && x.studentId===e.studentId && x.id===e.id);
      if (old) return structuredClone(old);
      const row = {...e, module, at:epoch+1000+db.events.length};
      db.events.push(row);
      return structuredClone(row);
    }
  };
  const dispose = mount(root,api);
  assert.equal(typeof dispose,'function');
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    dispose();
    assert.equal(listeners.size + watchers.size,0,'leaked listener or subscription');
    assert.ok(!attrs.has('aria-busy'));
    assert.deepEqual(db.violations,[]);
  }
  t.after(close);
  return {
    get html() {return html;},
    get notice() {return message.textContent;},
    get fields() {return form?.elements;},
    get prompt() {
      const question = html.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1];
      assert.ok(question && form?.dataset.form==='solve','expected a numerical exercise');
      return question;
    },
    close,
    async click(act, value='') {
      const val = String(value);
      assert.ok(html.includes('data-act="'+act+'" data-val="'+val+'"'), 'missing action '+act+' '+val);
      const button = {dataset:{act,val}};
      listeners.get('click')({target:{closest:()=>button}});
      await settle();
    },
    async change(field,value) {
      assert.ok(html.includes('data-field="'+field+'"'), 'missing filter '+field);
      listeners.get('change')({target:{dataset:{field},value:String(value),checked:!!value}});
      await settle();
    },
    slide(n) {
      const el = {dataset:{field:'position'}, value:String(n), setAttribute(k,v){this[k]=v;}};
      listeners.get('input')({target:el});
      const text = el['aria-valuetext'];
      assert.ok(text && plot.innerHTML.includes(esc(text)), 'readout must match the accessible value');
      return text;
    },
    fill(name,value) {
      const target = form.elements[name];
      target.value = value;
      listeners.get('input')?.({target});
    },
    async submit(answer) {
      if (answer!==undefined) this.fill('answer',String(answer));
      listeners.get('submit')({target:form,preventDefault(){}});
      await settle();
    },
    async remote() {for (const fn of watchers) fn(); await settle();}
  };
}

// Independent arithmetic from the displayed numbers in each problem, in reading order.
const product = (a,b) => a*b, ratio = (a,b) => a/b;
const physics = [
  ['м/с',ratio], ['м/с²',(t,v0,v)=>(v-v0)/t], ['Н',product], ['Н',(k,cm)=>k*cm/100],
  ['кг·м/с',product], ['Дж',product], ['Дж',(m,v)=>m*v*v/2], ['Вт',ratio],
  ['г/см³',ratio], ['Па',ratio], ['Н',(litres,rho,g)=>litres*rho*g/1000],
  ['с',ratio], ['м/с',product], ['кДж',(m,delta,c)=>m*c*delta/1000], ['кДж',product],
  ['%',(a,b)=>100*a/b], ['Кл',product], ['А',(r,u)=>u/r], ['Ом',(a,b)=>a+b],
  ['Вт',product], ['Дж',(i,r,t)=>i*i*r*t], ['°',angle=>90-angle], ['дптр',cm=>100/cm],
  ['раз',factor=>factor], ['ядер',initial=>initial/4]
];
const work = {
  'throw-time':[2,'с',(vy,g)=>2*vy/g],
  'throw-height-range':[2,'м',(vx,vy,g)=>2*vx*vy/g],
  'throw-double-speed':[1,'раз',(_angle,factor)=>factor**2],
  'throw-graph':[1,'м/с',(t0,x0,t,x)=>(x-x0)/(t-t0)],
  'throw-statements':[2,'м/с',(_vx,vy,t,g)=>vy-g*t],
  tower:[2,'с',(h,g)=>Math.sqrt(2*h/g)],
  'incline-acc':[3,'м/с²',(m,deg,f,g)=>g*Math.sin(deg*Math.PI/180)-f/m],
  'incline-mass':[3,'м/с²',(sin,g)=>sin*g]
};
function numbers(text) {
  return text.match(/\d+(?:[.,]\d+)?/g).map(x=>Number(x.replace(',','.')));
}
function solve(app,skill,problem) {
  const [unit,calculate] = problem ? work[problem].slice(1) : physics[skill-1];
  assert.ok(app.html.includes('Ответ, '+unit), 'wrong unit for '+(problem || skill));
  const answer = Number(calculate(...numbers(app.prompt)).toFixed(8));
  assert.ok(Number.isFinite(answer),app.prompt);
  return String(answer).replace('.',',');
}

test('p18 | 25 shared topics, offline notes, recall, exam route and 200 calculated answers', async t => {
  const topics = [...read('skills/handoff.md').matchAll(/^(\d+)\. (.+)$/gm)].slice(0,25);
  assert.equal(topics.length,25);
  for (const [,number,title] of topics) {
    const skill = Number(number), db = memory(), app = open(t,db,{skill});
    assert.ok(app.html.includes('<h2>'+title.trim()+'</h2>'),title);
    assert.match(app.html,/class="st-formula">[^<]+<\/p>\s*<p>[^<]+<\/p>/);
    assert.match(app.html,/Проверьте себя/);
    await app.click('exam');
    assert.deepEqual(db.routes,[['exam',{skill}]]);
    const seen = new Set();
    for (let i=0;i<8;i++) {
      await app.click('try');
      const prompt = app.prompt;
      seen.add(prompt);
      assert.doesNotMatch(prompt,/undefined|NaN|Infinity/);
      await app.submit(solve(app,skill));
      const event = db.events[i];
      assert.ok(event?.correct, prompt);
      assert.equal(event.points,1);
      assert.equal(event.skill,skill);
      assert.equal(event.detail,prompt);
      assert.match(app.html,/class="st-answer">[^<]+/);
      await app.click('next');
      await app.click('topic');
    }
    assert.equal(seen.size,8,title);
    assert.equal(new Set(db.events.map(e=>e.id)).size,8);
    assert.deepEqual(db.writes,[]);
    app.close();
  }
});

test('p18 | reveal first, local leap/year boundaries, overdue intervals, reset and 365-day cap', async t => {
  const params = {skill:18,view:'cards'};
  for (const [day, prior, grade, days, due] of [
    ['2028-02-28',0,0,1,'2028-02-29'], ['2028-02-28',0,1,2,'2028-03-01'],
    ['2028-02-28',0,2,4,'2028-03-03'], ['2028-02-28',0,3,7,'2028-03-06'],
    ['2028-12-31',180,0,1,'2029-01-01'], ['2028-12-31',7,1,9,'2029-01-09'],
    ['2028-12-31',7,2,14,'2029-01-14'], ['2028-12-31',7,3,21,'2029-01-21'],
    ['2028-01-01',189,3,365,'2028-12-31']
  ]) {
    const db = memory();
    db.day = day;
    const reviews = prior ? {'basic-18':{count:6,grade:3,days:prior,due:'2027-12-20'}} : {};
    db.records['study/s1'] = {reviews,xp:80};
    const a = open(t,db,params);
    assert.doesNotMatch(a.html,/data-act="rate"|Уменьшится вдвое/);
    await a.click('show');
    assert.match(a.html,/Уменьшится вдвое/);
    const label = ['Не помню','Трудно','Помню','Легко'][grade];
    assert.ok(a.html.includes(label+'<small>'+due.split('-').reverse().join('.')+'</small>'));
    await a.click('rate',grade);
    assert.deepEqual(db.records['study/s1'].reviews['basic-18'],
      {grade,days,due,reviewed:day,count:prior?7:1});
    a.close();
    assert.equal(db.records['study/s1'].xp,80);
    assert.deepEqual(db.events,[]);
    db.day = new Date(Date.parse(due)-86400000).toISOString().slice(0,10);
    const b = open(t,db,params);
    assert.match(b.html,/На сегодня всё/);
    assert.doesNotMatch(b.html,/data-act="show"/);
    b.close();
    db.day = due;
    const c = open(t,db,params);
    assert.match(c.html,/data-act="show"/);
    c.close();
  }
});

test('p18 | oldest due first, stale review cannot override, unrelated fresh fields survive', async t => {
  const db = memory(), reviews = {
    'basic-2':{grade:3,count:2,days:7,due:'2028-02-27'},
    'basic-4':{grade:2,count:1,days:4,due:'2028-02-25'},
    'basic-6':{grade:1,count:1,days:2,due:'2028-03-01'}
  };
  db.records['study/s1'] = {reviews};
  const a = open(t,db,{view:'cards'}), b = open(t,db,{view:'cards'});
  assert.match(a.html,/Сила упругости · Осталось 24/);
  await a.click('show');
  await b.click('show');
  db.reject = true;
  await a.click('rate',2);
  assert.match(a.notice,/Не удалось/);
  assert.deepEqual(db.records['study/s1'],{reviews});
  db.reject = false;
  db.records['study/s1'].xp = 91;
  await a.click('rate',2);
  await b.remote();
  await b.click('rate',0);
  assert.match(b.html,/другой вкладке/);
  assert.match(b.html,/Ускорение · Осталось 23/);
  const saved = db.records['study/s1'];
  assert.equal(saved.xp,91);
  assert.equal(saved.reviews['basic-4'].count,2);
  assert.equal(saved.reviews['basic-4'].due,'2028-03-07');
  assert.deepEqual(saved.reviews['basic-6'],reviews['basic-6']);
  assert.equal(db.attempts.length,0);
});

test('p18 | the summary button returns to the note after two consecutive practice rounds', async t => {
  const db = memory(), a = open(t,db,{skill:18});
  for (let i=0;i<2;i++) {
    await a.click('try');
    await a.submit(solve(a,18));
    await a.click('next');
  }
  const action = a.html.match(/data-act="(\w+)"[^>]*>К конспекту<\/button>/)?.[1];
  assert.ok(action,'summary link missing');
  await a.click(action);
  assert.ok(a.html.includes('class="st-formula"'), 'К конспекту invoked '+action+' and did not return to the note');
});

test('p18 | topic changes keep both teacher draft fields', async t => {
  const db = memory(), a = open(t,db,{skill:1},'t1');
  await a.click('add');
  a.fill('question','Как найти ускорение?');
  a.fill('answer','Разделите изменение скорости на время.');
  await a.remote();
  assert.equal(a.fields.question.value,'Как найти ускорение?');
  await a.change('topic',2);
  assert.deepEqual([a.fields.question.value,a.fields.answer.value],
    ['Как найти ускорение?','Разделите изменение скорости на время.']);
  assert.equal(db.writes.length,0);
});

async function examHistory(t) {
  const db = memory();
  db.records['exam/s1'] = {runs:Array.from({length:25}, (_,i) => ({
    id:'probe-'+(i+1), kind:'drill', ids:[i+1], forms:[false], answers:['-10000'],
    position:0, start:epoch-100, end:0, done:epoch
  }))};
  const exam = open(t,db,{},'s1','exam');
  await settle();
  exam.close();
  return db;
}

test('p24 | real Exam sync sends all 25 skills with matching topic names', async t => {
  const db = await examHistory(t);
  const initial = structuredClone(db.events);
  assert.equal(initial.length,25);
  assert.ok(initial.every(e=>e.module==='exam' && !e.correct && !e.detail.includes('-10000')));
  const hub = open(t,db,{view:'errors'});
  for (const e of initial) {
    assert.ok(hub.html.includes(esc(e.label)) && hub.html.includes(esc(e.detail)),e.label);
    assert.ok(hub.html.includes('>'+e.skill+'. '+esc(e.label.split(' · ').at(-1))+'</option>'),e.label);
  }
  hub.close();
  assert.deepEqual(db.writes,[]);
});

function examAnswer(a,skill) {
  const values = numbers(a.prompt);
  if (skill===3) {
    assert.ok(a.html.includes('Ответ, м/с²'));
    const [mass,force,friction] = values;
    return (force-friction)/mass;
  }
  if (skill===14) {
    assert.ok(a.html.includes('Ответ, °C'));
    const [mass,heat,c] = values;
    return heat/(mass*c);
  }
  if (skill===19) {
    assert.match(a.prompt,/параллельн/i);
    assert.ok(a.html.includes('Ответ, Ом'));
    const [r1,r2] = values;
    return String(r1*r2/(r1+r2)).replace('.',',');
  }
  if (skill===24) {
    assert.match(a.prompt,/работ[аыуеой]+ выхода/i);
    assert.ok(a.html.includes('Ответ, эВ'));
    const [energy,workFunction] = values;
    return String(energy-workFunction).replace('.',',');
  }
  return solve(a,skill);
}

for (const skill of [3,14,18,19,24]) {
  test('p24 | Exam '+skill+' correction preserves the operation and archives one source', async t => {
    const db = await examHistory(t);
    const initial = structuredClone(db.events);
    const source = initial.find(e=>e.skill===skill);
    const a = open(t,db,{skill,view:'errors'});
    await a.click('retry',0);
    await a.submit(examAnswer(a,skill));
    const saved = db.events.at(-1);
    assert.equal(saved.id,'repeat:'+JSON.stringify(['exam',source.id,1]));
    assert.ok(saved.correct && saved.skill===skill);
    await a.click('errors');
    assert.match(a.html,/Исправлено · 1/);
    await a.click('done');
    assert.ok(a.html.includes(esc(source.label)));
    a.close();
    assert.deepEqual(db.events.slice(0,25),initial);
    const again = open(t,db,{view:'errors'});
    assert.match(again.html,/Повторить · 24/);
    assert.match(again.html,/Исправлено · 1/);
    assert.equal(db.writes.length,0);
  });
}

test('p24 | five oldest untried items, isolated pupils, wrong links, failure, remount and archive', async t => {
  const rows = [6,3,1,5,2,4].map(i => miss(i%2?'exam':'lab','a'+i,18,i));
  const repeat = (id,n) => 'repeat:'+JSON.stringify(['exam',id,n]);
  const db = memory([...rows,miss('exam','old',18,0),miss('study',repeat('old',1),18,8),
    miss('study',repeat('a3',2),2,9,{correct:true}),miss('study','repeat:bad',18,10),
    miss('study',repeat('a1',1),18,11,{studentId:'s2',correct:true}),
    miss('lab','hidden',26,12),miss('exam','other',18,13,{studentId:'s4'})]);
  const original = structuredClone(db.events);
  const a = open(t,db,{view:'errors'});
  assert.match(a.html,/Повторить · 7/);
  assert.match(a.html,/Разминка · 5/);
  assert.doesNotMatch(a.html,/Ошибка (other|hidden)/);
  await a.click('warm');
  for (let i=1;i<=5;i++) {
    assert.ok(a.html.includes('Ошибка a'+i),'unexpected queue slot '+i);
    await a.submit(i===2?'-1':solve(a,18));
    await a.click('next');
  }
  assert.match(a.html,/Верно · 4 из 5/);
  a.close();
  const b = open(t,db,{view:'errors'});
  assert.match(b.html,/Повторить · 3/);
  assert.match(b.html,/Исправлено · 4/);
  assert.match(b.html,/Ошибка a6[\s\S]+Ошибка old[\s\S]+Ошибка a2/);
  assert.deepEqual(db.events.slice(0,original.length),original);
  assert.equal(db.events.length,original.length+5);
  assert.equal(db.events.at(-4).points,0);
});

test('p24 | retry prompt is slot-independent and the first saved outcome wins a conflicting submission', async t => {
  const source = miss('lab','a"б/[]',18,7);
  const db = memory([1,2,3,4].map(i=>miss('exam',String(i),1,i)).concat(source));
  const single = open(t,db,{skill:18,view:'errors'}), warm = open(t,db,{view:'errors'});
  await single.click('retry',0);
  await warm.click('warm');
  for (let i=0;i<4;i++) {
    await warm.submit(solve(warm,1));
    await warm.click('next');
  }
  assert.equal(single.prompt,warm.prompt);
  await single.submit(solve(single,18));
  await warm.remote();
  await warm.submit('-1');
  assert.equal(db.attempts.at(-1).id,db.attempts.at(-2).id);
  assert.equal(db.events.length,10);
  assert.equal(db.events.at(-1).correct,true);
  assert.match(warm.html,/другой вкладке/);
  assert.match(warm.html,/Исправлено · 5/);
  assert.doesNotMatch(warm.html,/st-bad/);
});

test('p24 | bad numbers and rejected result leave the retry recoverable, re-entry varies the prompt', async t => {
  const db = memory(), a = open(t,db,{skill:14});
  await a.click('try');
  const first = a.prompt;
  await a.submit('−1');
  await a.click('again');
  const second = a.prompt;
  assert.notEqual(first,second);
  for (const bad of [' ', '8,4кДж', '0x10', '8.4.0', '4e3']) {
    await a.submit(bad);
    assert.match(a.notice,/Введите число/);
  }
  assert.equal(db.attempts.length,1);
  db.reject = true;
  await a.submit('-1');
  assert.match(a.notice,/Не удалось/);
  assert.equal(db.events.length,1);
  assert.equal(a.prompt,second);
  db.reject = false;
  await a.submit('-1');
  assert.equal(db.attempts[1].id,db.attempts[2].id);
  a.close();
  const b = open(t,db,{view:'errors'});
  assert.match(b.html,/Повторить · 1/);
  await b.click('retry',0);
  assert.notEqual(b.prompt,second);
  await b.submit(solve(b,14));
  await b.click('errors');
  assert.match(b.html,/Исправлено · 1/);
  assert.deepEqual(db.events.map(e=>e.points),[0,0,1]);
});

test('p18 | publication preserves concurrent cards and custom fields, reject oversize, escape both sides', async t => {
  const db = memory(), params = {skill:18};
  const a = open(t,db,params,'t1'), b = open(t,db,params,'t1');
  await a.click('add');
  await b.click('add');
  const question = '<b>Ток & напряжение</b>', answer = 'I = U/R < 2 А';
  for (const [q,r] of [[' ','Ответ'],['а'.repeat(351),answer],[question,'б'.repeat(901)]]) {
    a.fill('question',q);
    await a.submit(r);
    assert.match(a.notice,/Заполните/);
  }
  assert.equal(db.writes.length,0);
  db.records['study/public'] = {version:7,cards:[]};
  a.fill('question',question);
  b.fill('question','Что измеряют в амперах?');
  await b.submit('Силу тока.');
  await a.remote();
  await a.submit(answer);
  const record = db.records['study/public'];
  assert.equal(record.cards.length,2);
  assert.equal(record.version,7);
  assert.equal(new Set(record.cards.map(c=>c.id)).size,2);
  assert.deepEqual(db.writes,[['study','t1','public'],['study','t1','public']]);
  const c = open(t,db,{...params,view:'cards'},'s4');
  await c.click('show');
  await c.click('rate',2);
  assert.ok(c.html.includes(esc(question)));
  assert.ok(!c.html.includes(question) && !c.html.includes(esc(answer)));
  await c.click('show');
  assert.ok(c.html.includes(esc(answer)));
  await c.click('rate',3);
  assert.equal(db.records['study/s4'].reviews[record.cards[0].id].days,7);
  assert.equal(db.records['study/s1'],undefined);
  assert.equal(db.attempts.length,0);
});

test('roles | direct mounts restrict reads and actions, teacher can switch visible groups', async t => {
  const db = memory([miss('lab','same',1,1,{label:'<b>Один</b>', detail:'<i>Условие</i>'}),
    miss('lab','same',1,2,{studentId:'s4',label:'Другой класс'})]);
  const params = {view:'errors',studentId:'s4'};
  const teacher = open(t,db,params,'t1');
  await teacher.change('pupil','s4');
  assert.match(teacher.html,/Другой класс/);
  assert.doesNotMatch(teacher.html,/Один|data-act="(?:retry|warm)"/);
  await teacher.change('pupil','s1');
  assert.doesNotMatch(teacher.html,/Другой класс/);
  for (const actor of ['p1','a1']) {
    const guest = open(t,db,params,actor);
    assert.doesNotMatch(guest.html,/Другой класс|data-act="(?:add|retry|try|warm|exam)"|data-field="pupil"/);
    if (actor==='a1') assert.doesNotMatch(guest.html,/Один|data-act="errors"/);
    else {
      assert.match(guest.html,/&lt;b&gt;Один&lt;\/b&gt;/);
      assert.match(guest.html,/&lt;i&gt;Условие&lt;\/i&gt;/);
    }
    await guest.click('cards');
    await guest.click('show');
    assert.doesNotMatch(guest.html,/data-act="rate"/);
  }
  assert.equal(db.writes.length+db.attempts.length,0);
});

test('Work link | select one wrong result by module, skill, pupil and exact ID', async t => {
  const db = memory([miss('work','tower-1',2,1), miss('exam','tower-2',2,2),
    miss('work','tower-2',2,3), miss('work','tower-2',2,4,{studentId:'s4'})]);
  const a = open(t,db,{view:'errors',skill:2,sourceModule:'work',sourceId:'tower-2'});
  assert.ok(a.html.includes('Условие work/tower-2'));
  assert.ok(!a.html.includes('Условие exam/tower-2') && !a.html.includes('Условие work/tower-1'),
    'Work link also lists unrelated attempts');
  const alias = open(t,db,{view:'errors',skill:2,problemId:'tower',resultId:'tower-2'});
  assert.equal(alias.html,a.html);
  await alias.click('clear');
  assert.match(alias.html,/Повторить · 3/);
  const mismatch = open(t,db,{view:'errors',skill:2,problemId:'throw-time',resultId:'tower-2'});
  assert.match(mismatch.html,/Ошибка из задания не найдена/);
  assert.doesNotMatch(mismatch.html,/data-act="(?:retry|warm)"/);
  await a.click('warm');
  await a.submit(solve(a,2,'tower'));
  assert.equal(db.events.at(-1).id,'repeat:["work","tower-2",1]');
  const all = open(t,db,{view:'errors',skill:2});
  assert.match(all.html,/Повторить · 2/);
  assert.match(all.html,/Исправлено · 1/);
});

test('Work revisions | delayed sync archives earlier failures only for the same problem and pupil', t => {
  const db = memory([
    miss('work','tower-10',2,1,{correct:true}), miss('work','tower-2',2,9),
    miss('work','tower-11',2,2), miss('work','throw-time-2',2,3),
    miss('work','tower-12',2,5,{studentId:'s2',correct:true}),
    miss('work','tower-13',3,6,{correct:true}), miss('lab','tower-1',2,7)
  ]);
  const a = open(t,db,{view:'errors',skill:2});
  assert.ok(!a.html.includes('Условие work/tower-2'),'revision 2 still open after successful revision 10');
  for (const id of ['work/tower-11','work/throw-time-2','lab/tower-1']) assert.ok(a.html.includes('Условие '+id),id);
  assert.match(a.html,/Исправлено · 1/);
  const done = open(t,db,{view:'errors',skill:2,sourceModule:'work',sourceId:'tower-2'});
  assert.match(done.html,/Исправлено в разделе «Задания»/);
  assert.doesNotMatch(done.html,/data-act="(?:retry|warm)"/);
  assert.equal(db.writes.length+db.attempts.length,0);
});

test('Work | eight source-specific calculations, exact retry linkage and no writes to Work', async t => {
  for (const [problem,[skill]] of Object.entries(work)) {
    const sourceId = problem+'-3', source = miss('work',sourceId,skill,0);
    const db = memory([source]);
    const a = open(t,db,{view:'errors',skill,sourceModule:'work',sourceId});
    await a.click('retry',0);
    const first = a.prompt;
    await a.submit('-99');
    await a.click('again');
    assert.notEqual(a.prompt,first,problem);
    await a.submit(solve(a,skill,problem));
    await a.click('next');
    await a.click('errors');
    assert.ok(a.html.includes('Исправлено · 1'),problem);
    assert.equal(db.events.length,3);
    assert.deepEqual(db.events[0],source);
    assert.equal(db.events[2].id,'repeat:'+JSON.stringify(['work',sourceId,2]));
    assert.equal(db.events[2].skill,skill);
    assert.equal(db.events[2].correct,true);
    assert.deepEqual(db.writes,[]);
    a.close();
  }
});

test('p18 | all 100 reference readings, slider text and worked examples', t => {
  // Relations follow the conditions printed above each graph, x in displayed units.
  const y = [
    x=>3*x, x=>2+2*x, x=>5*x, x=>300*x/100, x=>4*x, x=>4*x, x=>2*x*x, x=>48/x,
    x=>x, x=>120/x, x=>10*x, x=>2*x, x=>24/x, x=>500*x, x=>330*x, x=>100*x/50,
    x=>2*x, x=>x/3, x=>4+x, x=>6*x, x=>6*x*x, x=>x, x=>100/x, x=>0.066*x, x=>800/2**x
  ];
  for (const [i,expected] of y.entries()) {
    const a = open(t,memory(),{skill:i+1});
    assert.match(a.html,/Справочник по теме/);
    const example = a.html.match(/Пример с решением<\/h3><p>([^<]+)<\/p><p>([^<]+)<\/p>/);
    assert.ok(example,'missing worked example '+(i+1));
    const value = physics[i][1](...numbers(example[1]));
    assert.ok(Math.abs(value-numbers(example[2]).at(-1))<1e-8,example[1]);
    assert.doesNotMatch(a.html,/undefined|NaN|Infinity/);
    const xs = new Set();
    for (let n=1;n<=4;n++) {
      const text = a.slide(n).replace(/[\u00a0\u202f]/g,'');
      const [x,v] = numbers(text);
      xs.add(x);
      assert.ok(Math.abs(v-expected(x))<=0.005,'skill '+(i+1)+' '+text);
    }
    assert.equal(xs.size,4);
    a.close();
  }
});

test('p18 | lessons match group and skill, cancelled lessons excluded, skills link follows pupil', async t => {
  const db = memory();
  db.records['office/public'] = {lessons:[
    {id:'ok',group:'g1',skill:18,title:'Ток < 1 А'},
    {id:'skip',group:'g1',skill:18,title:'Отмена',cancelled:true},
    {id:'next',group:'g1',skill:19,title:'Соединения'},
    {id:'g2',group:'g2',skill:18,title:'Другой класс'}
  ]};
  const a = open(t,db,{skill:18});
  assert.match(a.html,/Ток &lt; 1 А/);
  assert.doesNotMatch(a.html,/Отмена|Другой класс|data-val="next"/);
  await a.click('lesson','ok');
  const b = open(t,db,{skill:18,studentId:'s4'},'t1');
  assert.match(b.html,/Другой класс/);
  assert.doesNotMatch(b.html,/Ток &lt; 1 А/);
  await b.click('skills');
  assert.deepEqual(db.routes,[['office',{lessonId:'ok'}],['skills',{skill:18,studentId:'s4'}]]);
});

test('p24 | a restored retry ID with the wrong skill must not produce a false completion', async t => {
  // Synthetic inconsistent history. The result store deduplicates by module, pupil and ID.
  const id = 'repeat:["exam","legacy",1]';
  const db = memory([miss('exam','legacy',18,1),miss('study',id,2,2,{correct:true})]);
  const a = open(t,db,{view:'errors',skill:18});
  assert.match(a.html,/Повторить · 1/);
  await a.click('retry',0);
  await a.submit(solve(a,18));
  if (a.html.includes('data-act="next"')) await a.click('next');
  const again = open(t,db,{view:'errors',skill:18});
  assert.ok(!a.html.includes('Все задачи разобраны') || again.html.includes('Исправлено · 1'),
    'Round marked complete but the source stays open because a different skill occupied this retry ID');
  if (db.events.length===2) {
    assert.ok(a.notice || a.html.includes('другой вкладке'), 'the conflict needs a visible explanation');
  } else {
    assert.equal(db.events.at(-1).skill,18);
    assert.equal(db.events.at(-1).correct,true);
    assert.match(again.html,/Исправлено · 1/);
  }
});
