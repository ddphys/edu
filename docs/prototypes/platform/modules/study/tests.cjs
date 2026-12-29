'use strict';

// Run from modules with node --test study/tests.cjs. No browser, network or database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
let mount;
global.DD = {register(id, definition) {
  assert.equal(id, 'study');
  mount = definition.mount;
}};
require('./app.js');
delete global.DD;

const tick = () => new Promise(resolve => setImmediate(resolve));
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const users = {
  student:{role:'student',id:'s1',group:'g1'}, teacher:{role:'teacher',id:'t1'},
  assistant:{role:'assistant',id:'a1',group:'g1'}, parent:{role:'parent',id:'p1',child:'s1'}
};
const students = [{id:'s1',name:'Аня',group:'g1'}, {id:'s2',name:'Борис',group:'g1'}];
const error = (i, skill = 1, extra = {}) => ({
  studentId:'s1', skill, correct:false, label:'Задача №' + i, detail:'Условие ' + i,
  module:'exam', id:'e' + i, at:Date.UTC(2026,0,1) + i, ...extra
});
function db(events = []) {
  return {day:'2028-02-28', seq:0, records:{}, writes:[], reads:[], events, attempts:[], calls:[]};
}
function open(state, params = {}, role = 'student') {
  const user = users[role], listeners = new Map(), message = { textContent:'' };
  const attrs = {}, watchers = new Set();
  const root = {
    html:'',
    get innerHTML() {return this.html;},
    set innerHTML(v) { this.html = v; message.textContent = ''; },
    addEventListener:(k,fn)=>listeners.set(k,fn),
    removeEventListener:(k,fn)=>{assert.equal(listeners.get(k),fn); listeners.delete(k);},
    contains:()=>true, setAttribute:(k,v)=>attrs[k]=v, removeAttribute:k=>delete attrs[k],
    querySelector:selector=>selector === '.st-message' ? message : null
  };
  const api = {
    user, params:Object.freeze(params), students:role === 'teacher' ? students : students.slice(0,1),
    studentId:'s1', esc, uid:()=>`id-${++state.seq}`, today:()=>state.day,
    go:(id,params)=>state.calls.push([id,params]),
    get(k,fallback) { state.reads.push(k); return structuredClone(state.records[k] ?? fallback); },
    read:(module,key,fallback)=>structuredClone(state.other?.[module]?.[key] ?? fallback),
    results:()=>structuredClone(state.events),
    async update(k, fn) {
      state.writes.push(k);
      if (state.fail) throw Error('write failed');
      const next = fn(structuredClone(state.records[k]));
      assert.equal(typeof next, 'object');
      state.records[k] = structuredClone(next);
      return next;
    },
    async result(e) {
      state.attempts.push(e);
      if (state.fail) throw Error('outcome failed');
      if (state.gate) await state.gate;
      const old = state.events.find(x=>x.id===e.id && e.studentId===x.studentId && x.module==='study');
      if (old) return old;
      const saved = {...e,module:'study',at:Date.now()};
      state.events.push(saved);
      return saved;
    },
    watch(fn) { watchers.add(fn); return ()=>watchers.delete(fn); }
  };
  const dispose = mount(root, api);
  return {
    get html(){return root.html;},
    get warning(){return message.textContent;},
    get busy(){return attrs['aria-busy'];},
    refresh(){ for(const fn of watchers) fn(); },
    async click(act,val='',force=false) {
      if (!force) assert.ok(root.html.includes(`data-act="${act}" data-val="${val}"`), 'Missing button: '+act+' '+val);
      const b = {dataset:{act,val:String(val)}};
      listeners.get('click')({target:{closest:()=>b}});
      await tick();
    },
    async change(field,value) {
      listeners.get('change')({target:{dataset:{field},value:String(value),checked:!!value}});
      await tick();
    },
    async submit(answer,question) {
      const form = question === undefined ? 'solve' : 'add';
      const elements = {answer:{value:answer},question:{value:question}};
      listeners.get('submit')({preventDefault(){},target:{dataset:{form},elements}});
      await tick();
    },
    close(){ dispose(); assert.equal(listeners.size+watchers.size,0); }
  };
}

test('topic routing, notes, units and worked exercises for every skill', async () => {
  const state = db();
  const answers = [2,2,6,4,10,12,4,20,2,200,20,2,6,'8,4',660,20,6,2,9,24,40,80,2,2,2000];
  const app = open(state, {skill:18});
  assert.match(app.html,/U \/ R/);
  await app.click('exam');
  assert.deepEqual(state.calls,[['exam',{skill:18}]]);
  for (const [i,answer] of answers.entries()) {
    const skill = i+1;
    await app.change('topic',skill);
    assert.match(app.html,/class="st-formula"/);
    await app.click('try');
    await app.submit(String(answer));
    assert.match(app.html,/st-good/,'skill '+skill);
    assert.equal(state.events.at(-1).skill,skill);
    assert.ok(state.events.at(-1).correct);
    assert.equal(state.events.at(-1).points,1);
    await app.click('next');
    await app.click('topic');
  }
  assert.equal(new Set(state.events.map(e=>e.id)).size,25);
  app.close();
});

test('four confidence choices use local calendar dates and persist independently of outcomes', async () => {
  for (const [grade,due] of ['2028-02-29','2028-03-01','2028-03-03','2028-03-06'].entries()) {
    const state = db(), params = {skill:18,view:'cards'};
    let app = open(state,params);
    assert.doesNotMatch(app.html,/Уменьшится вдвое/);
    assert.doesNotMatch(app.html,/data-act="rate"/);
    await app.click('show');
    assert.match(app.html,/Уменьшится вдвое/);
    await app.click('rate',grade);
    assert.deepEqual(state.writes,['s1']);
    const reviewed = state.records.s1.reviews['basic-18'];
    assert.equal(reviewed.due,due);
    assert.equal(reviewed.grade,grade);
    assert.equal(state.events.length,0);
    app.close();
    app = open(state,params);
    assert.match(app.html,/На сегодня всё/);
    state.day=due;
    app.refresh();
    await app.click('show');
    await app.click('rate',2);
    const twice = state.records.s1.reviews['basic-18'];
    assert.equal(twice.count,2);
    assert.equal(twice.days,Math.max(4,reviewed.days*2));
    app.close();
  }
});

test('single review wins when two tabs reveal one card', async () => {
  const state = db(), params={view:'cards',skill:1};
  const a = open(state,params), b = open(state,params);
  await a.click('show'); await b.click('show');
  await a.click('rate',3);
  b.refresh();
  await b.click('rate',0);
  assert.equal(state.records.s1.reviews['basic-1'].count,1);
  assert.equal(state.records.s1.reviews['basic-1'].grade,3);
  assert.match(b.html,/другой вкладке/);
  a.close(); b.close();
});

test('teacher publication is escaped, atomic and visible to learners', async () => {
  const state = db(), params = {skill:7};
  const teacher = open(state,params,'teacher');
  await teacher.click('add');
  const q = '<img src=x onerror="x">', a = '</p><script>alert(1)</script>';
  await teacher.submit(' ','Не пусто');
  assert.match(teacher.warning,/Заполните/);
  assert.equal(state.writes.length,0);
  state.fail = true;
  await teacher.submit(a,q);
  assert.match(teacher.warning,/Не удалось/);
  assert.match(teacher.html,/data-form="add"/);
  state.fail = false;
  state.records.public = {extra:42,cards:[]};
  await teacher.submit(a,q);
  assert.equal(state.records.public.extra,42);
  assert.equal(state.records.public.cards.length,1);
  assert.match(teacher.html,/&lt;img/);
  assert.doesNotMatch(teacher.html,/<img/);
  await teacher.click('show');
  assert.match(teacher.html,/&lt;script/);
  assert.doesNotMatch(teacher.html,/<script/);
  teacher.close();
  const learner = open(state,{...params,view:'cards'});
  for(let i=0; i<2 && !learner.html.includes('&lt;img'); i++) {
    await learner.click('show');
    await learner.click('rate',2);
  }
  assert.match(learner.html,/&lt;img/);
  assert.doesNotMatch(learner.html,/data-act="add"/);
  learner.close();
});

test('a five-item warm-up keeps failures open, archives only the matching source, isolates pupils', async () => {
  const state = db([0,1,2,3,4,5].map(i=>error(i)));
  state.events.push(error(6,1,{studentId:'s2'}), error(7,1,{correct:true}),error(8,47));
  const app = open(state,{view:'errors'});
  assert.match(app.html,/Разминка · 5/);
  assert.match(app.html,/Повторить · 6/);
  assert.doesNotMatch(app.html,/Условие [678]/);
  await app.click('warm');
  for (let i=0;i<5;i++) {
    const answer = Number(app.html.match(/прошла (\d+) м/)[1])/4;
    await app.submit(i===0 ? '-15':String(answer));
    await app.click('next');
  }
  assert.match(app.html,/Верно · 4 из 5/);
  assert.equal(state.attempts.length,5);
  await app.click('errors');
  assert.match(app.html,/Повторить · 2/);
  assert.match(app.html,/Условие 0/);
  assert.match(app.html,/Условие 5/);
  await app.click('done');
  assert.match(app.html,/Условие 1/);
  assert.doesNotMatch(app.html,/Условие 0/);
  app.close();
});

test('fresh retry, invalid input, rejected commit and eventual correction', async () => {
  const state = db(), app = open(state,{skill:1});
  await app.click('try');
  for(const bad of ['','  ','1e2','0x1','2,3.1','∞','<script>','3 м/с']) {
    await app.submit(bad);
    assert.match(app.warning,/Введите число/);
  }
  assert.equal(state.attempts.length,0);
  state.fail = true;
  await app.submit('999');
  assert.match(app.warning,/Не удалось/);
  assert.match(app.html,/data-form="solve"/);
  state.fail = false;
  const first = app.html.match(/прошла (\d+) м/)[1];
  await app.submit('999');
  assert.equal(state.attempts[0].id,state.attempts[1].id);
  assert.match(app.html,/st-bad/);
  await app.click('again');
  const second = app.html.match(/прошла (\d+) м/)[1];
  assert.notEqual(first,second,'new question after wrong answer');
  await app.submit(String(+second/4));
  assert.match(app.html,/st-good/);
  await app.click('errors');
  assert.match(app.html,/Повторить · 0/);
  assert.match(app.html,/Исправлено · 1/);
  app.close();
});

test('duplicate IDs in different source modules, malicious detail and filtered skill', async () => {
  const state = db([error(1,2),error(1,2,{module:'lab',detail:'</p><svg onload=x>'}),error(3,3)]);
  const app = open(state,{view:'errors',skill:2});
  assert.match(app.html,/Повторить · 2/);
  assert.doesNotMatch(app.html,/<svg onload|Условие 3/);
  assert.match(app.html,/&lt;svg/);
  await app.click('retry',0);
  const v = Number(app.html.match(/с 2 до (\d+) м/)[1]);
  await app.submit(String((v-2)/3));
  await app.click('errors');
  assert.match(app.html,/Повторить · 1/);
  await app.change('all',true);
  assert.match(app.html,/Повторить · 2/);
  app.close();
});

test('read-only roles and visible teacher scope', async () => {
  const state = db([error(1),error(2,1,{studentId:'s2'})]);
  const teacher = open(state,{view:'errors'},'teacher');
  assert.doesNotMatch(teacher.html,/data-act="warm"|Условие 2/);
  await teacher.change('pupil','s2');
  assert.match(teacher.html,/Условие 2/);
  assert.doesNotMatch(teacher.html,/Условие 1/);
  teacher.close();
  const parent = open(state,{view:'errors',studentId:'s2'},'parent');
  assert.doesNotMatch(parent.html,/data-act="retry"|Условие 2|data-act="add"/);
  parent.close();
  state.reads=[];
  const assistant = open(state,{view:'errors'},'assistant');
  assert.doesNotMatch(assistant.html,/data-act="errors"|data-act="try"|data-act="add"/);
  assert.ok(state.reads.every(k=>k==='public'));
  assistant.close();
  assert.equal(state.writes.length+state.attempts.length,0);
});

test('a pending result cannot submit twice, stale mounts stay disposed', async () => {
  const state = db(), app = open(state);
  let release;
  state.gate = new Promise(resolve=>{release=resolve;});
  await app.click('try');
  await app.submit('2');
  await app.submit('2');
  assert.equal(state.attempts.length,1);
  assert.equal(app.busy,'true');
  const html = app.html;
  app.close();
  release(); await tick();
  assert.equal(app.html,html);
  assert.equal(state.events.length,1);
});

test('the same retry has identical numbers and ID alone and fifth in a warm-up', async () => {
  const state = db([1,2,3,4,5].map(i=>error(i, i===5 ? 18 : 1)));
  const single = open(state,{view:'errors',skill:18});
  const warm = open(state,{view:'errors'});
  await single.click('retry',0);
  await warm.click('warm');
  for(let i=0;i<4;i++) {
    await warm.submit('9999');
    await warm.click('next');
  }
  const volts = app => Number(app.html.match(/равно (\d+) В/)[1]);
  assert.equal(volts(warm),volts(single));
  const value = volts(single) / 4;
  await single.submit(String(value));
  await warm.submit(String(value));
  assert.equal(state.attempts[4].id,state.attempts[5].id);
  assert.equal(state.events.filter(e=>e.module==='study' && e.correct).length,1);
  single.close(); warm.close();
});

test('subsequent own exercises vary while a linked failure persists across mounts', async () => {
  const state = db(), app = open(state);
  await app.click('try'); await app.submit('2'); await app.click('next');
  await app.click('try');
  const read = screen => Number(screen.html.match(/прошла (\d+) м/)[1]);
  assert.notEqual(read(app),8);
  const original = read(app);
  await app.submit('999'); await app.click('again');
  const retry = read(app);
  assert.notEqual(retry,original);
  await app.submit('999');
  app.close();
  const again = open(state,{view:'errors'});
  assert.match(again.html,/Повторить · 1/);
  await again.click('retry',0);
  assert.notEqual(read(again),retry);
  await again.submit(String(read(again)/4));
  await again.click('errors');
  assert.match(again.html,/Исправлено · 1/);
  again.close();
});

test('Work arrival order cannot reopen earlier checks or close later and unrelated ones', async () => {
  const make = (index,id,correct=false,extra={})=>error(index,2,{module:'work',id,correct,...extra});
  const initial = [
    make(1,'tower-10',true), make(2,'tower-11'), make(3,'tower-2'),
    make(4,'throw-time-2'), make(5,'tower-12',true,{studentId:'s2'}),
    make(6,'tower-13',true,{skill:3}), make(7,'tower-1',false,{module:'exam'})
  ];
  const state = db(structuredClone(initial));
  const app = open(state,{view:'errors',skill:2,sourceModule:'work',sourceId:'tower-2'});
  assert.match(app.html,/Исправлено в разделе «Задания»/);
  assert.match(app.html,/Условие 3/);
  assert.doesNotMatch(app.html,/Условие [124567]|data-act="retry"/);
  await app.click('clear');
  assert.match(app.html,/Повторить · 3/);
  for(const n of [2,4,7]) assert.ok(app.html.includes('Условие '+n));
  assert.deepEqual(state.events,initial);
  assert.equal(state.writes.length+state.attempts.length,0);
  app.close();
});

test('a Work retry uses its original problem and seconds, never another tower attempt', async () => {
  const state = db([
    error(1,2,{module:'work',id:'tower-2'}),error(2,2,{module:'work',id:'tower-3'}),
    error(3,2,{module:'exam',id:'tower-2'}),error(4,2,{module:'work',id:'tower-2',studentId:'s2'})
  ]);
  const params = {view:'errors',skill:2,sourceModule:'work',sourceId:'tower-2'};
  const app = open(state,params);
  assert.match(app.html,/Условие 1/);
  assert.doesNotMatch(app.html,/Условие [234]/);
  await app.click('warm');
  const h = Number(app.html.match(/С высоты (\d+) м/)[1]);
  assert.match(app.html,/Ответ, с /);
  await app.submit(String(Math.sqrt(2*h/10)));
  assert.equal(state.events.at(-1).id,'repeat:["work","tower-2",1]');
  assert.equal(state.events.at(-1).correct,true);
  app.close();
  const other = open(state,{...params,sourceId:'tower-3'});
  assert.match(other.html,/Повторить · 1/);
  assert.match(other.html,/Условие 2/);
  other.close();
  const missing = open(state,{...params,sourceId:'tower-999'});
  assert.doesNotMatch(missing.html,/Условие |data-act="warm"/);
  missing.close();
});

test('exam retries retain the physical quantity and operation for skills 3, 14, 19 and 24', async () => {
  const cases = [
    [3,'м/с²',/вправо силой (\d+) Н/,f=>(f-4)/2],
    [14,'°C',/получило (\d+) Дж/,q=>q/(500*2)],
    [19,'Ом',/сопротивлениями (\d+) Ом и (\d+) Ом соединены параллельно/,(r1,r2)=>r1*r2/(r1+r2)],
    [24,'эВ',/энергией (\d+) эВ. Работа выхода равна (\d+) эВ/,(energy,w)=>energy-w]
  ];
  for(const [skill,unit,pattern,solve] of cases) {
    const state=db([error(1,skill)]);
    const app=open(state,{view:'errors',skill});
    await app.click('retry',0);
    assert.ok(app.html.includes('Ответ, '+unit));
    await app.submit(String(solve(...app.html.match(pattern).slice(1).map(Number))));
    assert.equal(state.events.at(-1).correct,true);
    assert.equal(state.events.at(-1).skill,skill);
    assert.equal(state.events.at(-1).id,'repeat:["exam","e1",1]');
    app.close();
  }
});
test('restored records with other skills reserve IDs but cannot close, credit or reorder a retry', async () => {
  const event = (i,skill)=>error(i,skill,{module:'study',id:'repeat:["exam","legacy",'+i+']',correct:true});
  const state = db([error(0,18,{id:'legacy'}),event(1,2),event(3,3)]);
  const app = open(state,{view:'errors',skill:18});
  assert.match(app.html,/Повторить · 1/);
  await app.click('retry',0);
  await app.submit('999');
  assert.equal(state.events.at(-1).id,'repeat:["exam","legacy",2]');
  await app.click('again');
  const volts = Number(app.html.match(/равно (\d+) В/)[1]);
  await app.submit(String(volts/4));
  assert.equal(state.events.at(-1).id,'repeat:["exam","legacy",4]');
  assert.equal(state.events.at(-1).skill,18);
  assert.equal(state.events.at(-1).correct,true);
  app.close();
  const reopened = open(state,{view:'errors',skill:18});
  assert.match(reopened.html,/Исправлено · 1/);
  assert.match(reopened.html,/Повторить · 0/);
  reopened.close();
});

test('a different skill occupying the ID during submission cannot give correct feedback', async () => {
  const state = db([error(0,18,{id:'legacy'})]);
  const app = open(state,{view:'errors',skill:18});
  await app.click('retry',0);
  const volts = Number(app.html.match(/равно (\d+) В/)[1]);
  state.events.push(error(1,2,{module:'study',id:'repeat:["exam","legacy",1]',correct:true}));
  await app.submit(String(volts/4));
  assert.doesNotMatch(app.html,/st-good/);
  assert.match(app.html,/Повторить · 1/);
  await app.click('retry',0);
  await app.submit(String(volts/4));
  assert.match(app.html,/st-good/);
  assert.equal(state.events.at(-1).id,'repeat:["exam","legacy",2]');
  app.close();
});
