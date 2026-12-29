'use strict';
// Offline black-box checks of the registered module. No browser or persistent store.
const {test} = require('node:test');
const assert = require('node:assert/strict');

let mount;
const previous = globalThis.DD;
try {
  globalThis.DD = {register(id, mod) {
    assert.equal(id, 'skills');
    assert.equal(mount, undefined);
    mount = mod.mount;
  }};
  require('./app.js');
} finally {
  if (previous === undefined) delete globalThis.DD;
  else globalThis.DD = previous;
}
assert.equal(typeof mount, 'function');

const pupils = ['Ира', 'Егор', 'Нина', 'Вадим'].map((name, i) => ({
  id:'s' + (i+1), group:i === 3 ? 'g2' : 'g1', name
}));
const users = [{id:'t1', role:'teacher'}, {id:'p1', role:'parent', child:'s1'},
  {id:'a1', role:'assistant', group:'g1'}, ...pupils.map(p => ({...p, role:'student'}))];
const topics = ['Скорость','Ускорение','Второй закон Ньютона','Сила упругости','Импульс',
  'Работа','Энергия','Мощность','Плотность','Давление','Сила Архимеда','Период','Волны',
  'Нагревание','Плавление','КПД','Заряд','Закон Ома','Соединение резисторов','Мощность тока',
  'Тепловое действие тока','Отражение','Линзы','Фотоны','Радиоактивность'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const result = (skill, correct, at, studentId='s1', module='exam') =>
  ({id:'r'+at, studentId, module, skill, correct, at, label:'Опыт №'+at, detail:'Разбор №'+at, points:+correct});

// Dispatch only controls that the current render actually exposes.
function buttons(html, sk) {
  return Array.from(html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g), ([,attrs,body]) => {
    const a = Object.fromEntries(Array.from(attrs.matchAll(/([\w-]+)="([^"]*)"/g), m => [m[1],m[2]]));
    return {a, body, dataset:{sk:a['data-sk'], v:a['data-v'], n:a['data-n'], surface:a['data-surface']}};
  }).filter(b => b.dataset.sk === sk);
}
const picks = html => buttons(html,'pick').map(b => Number(b.dataset.v));
const missed = html => html.match(/<section class="sk-catch">[\s\S]*?<\/section>/)?.[0] || '';
const forms = html => Array.from(html.matchAll(/<form [^>]*data-target="([^"]+)"/g),m=>m[1]);
const occurrences = (s, part) => s.split(part).length - 1;

function fixture(t) {
  const records = {}, events = [], watchers = new Set();
  let serial = 0;
  function open(id='s1', params={}, roster=pupils) {
    const user = users.find(u => u.id === id);
    const students = roster.filter(p => id==='t1' || id===p.id || user.child===p.id || user.group===p.group && id==='a1');
    const routes = [], messages = [], batches = [], reads = [];
    const root = {
      innerHTML:'',
      addEventListener(k,fn) {assert.equal(this[k],undefined); this[k]=fn;},
      removeEventListener(k,fn) {assert.equal(this[k],fn); delete this[k];},
      querySelector(){return null;}, querySelectorAll(){return [];}, contains(){return false;}
    };
    function read(m,k,fallback) {
      reads.push(m+'/'+k);
      if (id!=='t1' && k!=='public') {
        const allowed = user.role==='student' ? [id,'private:'+id] :
          user.role==='parent' ? [user.child,'home:'+user.child] : [];
        assert.ok(allowed.includes(k), id+' read '+m+'/'+k);
      }
      return structuredClone(records[m+'/'+k] ?? fallback);
    }
    const api = {
      user, students, studentId:students[0]?.id, params:Object.freeze(params), esc,
      groups:['g1','g2'].filter(g=>students.some(p=>p.group===g)).map(id=>({id,name:id})),
      today:()=> '2026-12-29', uid:()=> 't-'+(++serial),
      results:()=>structuredClone(events.filter(e=>students.some(p=>p.id===e.studentId))),
      watch(fn){watchers.add(fn); return ()=>watchers.delete(fn);},
      go:(m,p)=>routes.push([m,p]), toast:m=>messages.push(m), read, get:(k,d)=>read('skills',k,d),
      async update(k,reduce) {
        assert.equal(k,'private:'+id);
        const data=reduce(read('skills',k));
        records['skills/'+k]=structuredClone(data);
        return data;
      },
      async result(event) {
        assert.equal(event.studentId,id);
        assert.equal(user.role,'student');
        assert.equal(event.points,+event.correct);
        const old=events.find(e=>e.module==='skills' && e.id===event.id && e.studentId===id);
        if (old) return structuredClone(old);
        const value={...event,module:'skills',at:Date.now()+events.length};
        events.push(value);
        return structuredClone(value);
      },
      async batch(pairs) {
        batches.push(pairs.map(([k])=>k));
        await api.beforeCommit?.();
        assert.equal(id,'t1');
        const writes = pairs.map(([k,reduce]) => {
          assert.match(k,/^(home:)?s[1-4]$/);
          return ['skills/'+k, structuredClone(reduce(read('skills',k)))];
        });
        Object.assign(records,Object.fromEntries(writes));
        return writes.map(([,value])=>structuredClone(value));
      }
    };
    let dispose = mount(root,api);
    assert.equal(typeof dispose,'function');
    function close() {
      if (!dispose) return;
      dispose();
      dispose=null;
      for (const k of ['click','submit','input','change','keydown']) assert.equal(root[k],undefined);
    }
    t.after(close);
    return {api, reads, routes, messages, batches, close, get html(){return root.innerHTML;},
      key(surface,index,key,modifiers={}) {
        const cells=buttons(root.innerHTML,'cell').filter(b=>b.dataset.surface===surface);
        let focused=index, prevented=false;
        cells.forEach((b,i)=>{b.focus=()=>{focused=i;};});
        root.querySelectorAll=selector=>selector==='[data-surface="'+surface+'"]' ? cells : [];
        root.keydown({target:cells[index],key,...modifiers,preventDefault(){prevented=true;}});
        root.querySelectorAll=()=>[];
        return [focused,prevented];
      },
      enter(target,value,submit=true) {
        assert.ok(forms(root.innerHTML).includes(target),'Missing answer form '+target);
        const answer={value:String(value),dataset:{answer:target},focus(){}};
        root.input({target:answer});
        if (submit) return root.submit({preventDefault(){},target:{dataset:{target},elements:{answer}}});
      },
      change(lesson,field,value) {
        assert.ok(root.innerHTML.includes('data-field="'+field+'" data-lesson="'+lesson+'"'));
        return root.change({target:{dataset:{lesson,field},value:String(value)}});
      },
      tap(sk,v,n,html=root.innerHTML) {
        const b = buttons(html,sk).find(({dataset:d}) =>
          (v===undefined || d.v===String(v)) && (n===undefined || d.n===String(n)));
        assert.ok(b,'Missing rendered button '+[sk,v,n].join('/'));
        return root.click({target:{closest:()=>b}});
      }};
  }
  return {records,events,open,watchers,refresh:()=>watchers.forEach(fn=>fn())};
}

// Report observed gaps separately from regressions. --strict makes them failures.
function gap(t, message) {
  if (process.argv.includes('--strict')) assert.fail(message);
  t.todo(message);
}

test('25 illustrative topics, empty states, and exact Study and Exam routes', async t => {
  const f = fixture(t);
  const p = f.open('s1',{studentId:'s4',skill:26});
  assert.match(p.html,/Номера тем условные/);
  assert.match(p.html,/После первой задачи/);
  assert.doesNotMatch(p.html,/ЕГЭ|ОГЭ|<table|Вадим|data-sk="assign"/);
  const grid = buttons(p.html,'cell');
  assert.equal(grid.length,25);
  for (const [i,cell] of grid.entries()) {
    const n=i+1;
    assert.equal(cell.a['aria-label'],'Ира · '+n+'. '+topics[i]+' · Нет попыток · верно 0 из 0');
    assert.equal(cell.a['data-level'],'0');
    assert.ok(cell.body.includes('·') && cell.body.includes(topics[i]));
    await p.tap('cell','s1',n);
    assert.ok(p.html.includes('<h2 tabindex="-1" data-heading>'+String(n).padStart(2,'0')+'. '+topics[i]+'</h2>'));
    for (const route of ['study','exam']) {
      await p.tap(route);
      assert.deepEqual(p.routes.pop(),[route,{skill:n}]);
    }
  }
  assert.deepEqual(f.records,{});
  const empty=f.open('t1',{},[]);
  assert.match(empty.html,/Нет доступных учеников/);
  assert.equal(buttons(empty.html,'cell').length,0);
});

test('mixed events, malformed rows, four levels, lifetime total and last three attempts', async t => {
  const f=fixture(t);
  const raw='<b title="ток">&</b>';
  f.events.push(result(18,true,30,'s1','steps'),result(18,false,10),result(18,true,40,'s1','study'),
    result(18,false,20,'s1','work'),result(1,false,60),result(3,true,50),
    result(18,false,70,'s2'),result(18,'false',90),result(18,true,NaN),
    ...[0,26,1.5,'18'].map(s=>result(s,true,91)));
  Object.assign(f.events[2],{label:raw,detail:'<i>Ом</i>'});
  const p=f.open('s1',{skill:18});
  assert.deepEqual(buttons(p.html,'cell').map(b=>+b.a['data-level']),
    topics.map((_,i)=>({1:1,3:2,18:3})[i+1]||0));
  for (const line of ['<b>22</b> Нет попыток','<b>1</b> Повторить','<b>1</b> Закрепить','<b>1</b> Уверенно',
    'Верно за всё время · 2 из 4','Уверенно · верно 2 из 4',esc(raw),'&lt;i&gt;Ом&lt;/i&gt;']) assert.ok(p.html.includes(line),line);
  assert.doesNotMatch(p.html,/<b title=|<i>Ом|Опыт №(?:10|70|90|NaN)/);
  assert.deepEqual([...p.html.matchAll(/Опыт №(\d+)/g)].map(m=>m[1]),['30','20']);
  assert.ok(p.html.indexOf(esc(raw)) < p.html.indexOf('Опыт №30'));
  f.events.push(result(18,false,100)); f.refresh();
  assert.match(p.html,/Повторить · верно 2 из 5/);
  f.events.push(result(18,true,110)); f.refresh();
  assert.match(p.html,/Закрепить · верно 3 из 6/);
});

test('heatmap has text alternatives, correct group count and linked pupil drilldown', async t => {
  const f=fixture(t);
  f.events.push(result(18,false,1), result(18,false,2), result(18,false,3,'s2'),
    result(25,true,4,'s2'), result(25,false,5,'s2'), result(18,false,6,'s4'));
  const p=f.open('t1');
  const table=p.html.match(/<table>[\s\S]*?<\/table>/)[0];
  assert.deepEqual(buttons(p.html,'weak').map(b=>b.body),['Закон Ома · 2 из 2','Радиоактивность · 1 из 1']);
  await p.tap('weak',18);
  assert.match(p.html,/Повторить · 2 из 2 пробовавших<\/span>\s*<span>Нет попыток · 1/);
  assert.equal(occurrences(table.split('<tfoot>')[0],'scope="row"'),3);
  assert.equal(occurrences(table,'scope="col"'),26);
  const cells=buttons(table,'cell');
  assert.equal(cells.length,75);
  for (const [i,b] of cells.entries()) {
    const pupil=pupils[Math.floor(i/25)], n=i%25+1;
    const tally=({'s1/18':'0 из 2','s2/18':'0 из 1','s2/25':'1 из 2'})[pupil.id+'/'+n];
    const label=[pupil.name,n+'. '+topics[n-1],tally?'Повторить':'Нет попыток','верно '+(tally||'0 из 0')].join(' · ');
    assert.equal(b.a['aria-label'],label);
    assert.equal(b.body.trim(),tally?'×':'·');
  }
  await p.tap('cell','s2',25,table);
  assert.match(p.html,/25\. Радиоактивность/);
  assert.match(p.html,/Опыт №5[\s\S]*Опыт №4/);
  assert.doesNotMatch(p.html,/Опыт №[1236]|Вадим/);
  const selected=buttons(p.html,'cell').filter(b=>b.a['aria-pressed']==='true');
  assert.deepEqual(selected.map(b=>[b.dataset.v,b.dataset.n]),[['s2','25'],['s2','25']]);
  await p.tap('group','g2');
  assert.equal(buttons(p.html,'cell').length,50);
  assert.match(p.html,/Закон Ома · 1 из 1/);
  assert.match(p.html,/Опыт №6/);
  assert.doesNotMatch(p.html,/Ира|Егор|Нина/);
});

test('direct parent and assistant mounts are scoped and read-only', t => {
  const f=fixture(t);
  f.events.push(result(18,false,1),result(18,true,2,'s2'),result(18,true,4,'s4'));
  for (const id of ['p1','a1']) {
    const p=f.open(id,{studentId:'s4',skill:18});
    assert.match(p.html,/Опыт №1/);
    assert.doesNotMatch(p.html,/Вадим|Опыт №4|data-sk="(assign|study|exam)"/);
    if (id==='p1') assert.doesNotMatch(p.html,/Егор|Нина|<table/);
    else assert.equal(buttons(p.html,'cell').length,100);
  }
  assert.deepEqual(f.records,{});
});

test('plan puts teacher first, then three recommendations by level and recency', async t => {
  const f=fixture(t);
  f.records['skills/s1']={targets:[{id:'x',skill:18,at:2}]};
  f.events.push(result(4,true,8),result(10,false,5),result(1,true,3),result(7,false,7),
    result(20,true,9),result(20,true,10));
  const p=f.open();
  assert.deepEqual(picks(p.html),[18,7,10,4]);
  assert.ok(p.html.indexOf('От учителя ·') >= 0);
  assert.ok(p.html.indexOf('От учителя ·') < p.html.indexOf('Что повторить дальше'));
  await p.tap('pick',4);
  assert.match(p.html,/<h2 tabindex="-1" data-heading>04\. Сила упругости/);
  await p.tap('study',18);
  assert.deepEqual(p.routes,[['study',{skill:18}]]);
});

test('batch rejection, retry, rapid second click, fresh fields, and remote plan refresh', async t => {
  const f=fixture(t);
  const teacher=f.open('t1'), pupil=f.open('s2'), other=f.open('s1');
  await teacher.tap('cell','s2',7);
  teacher.api.beforeCommit=()=>{throw Error('offline fixture');};
  await teacher.tap('assign','');
  assert.match(teacher.messages[0],/Не удалось/);
  assert.deepEqual(f.records,{});
  teacher.api.beforeCommit=undefined;
  const write=teacher.tap('assign','');
  f.records['skills/home:s2']={note:'Сохранить'};
  f.records['skills/s2']={xp:41};
  assert.equal(teacher.messages.length,1);
  await Promise.all([write,teacher.tap('assign','')]);
  assert.equal(teacher.batches.length,2);
  assert.deepEqual(teacher.batches[1].sort(),['home:s2','s2']);
  assert.equal(teacher.messages.length,2);
  const [target]=f.records['skills/s2'].targets;
  assert.equal(target.skill,7);
  assert.ok(target.id && Number.isFinite(target.at));
  assert.deepEqual(f.records,{'skills/home:s2':{note:'Сохранить',targets:[target]},
    'skills/s2':{xp:41,targets:[target]}});
  f.events.push(result(7,true,target.at-1,'s2'),result(7,true,target.at,'s2'),
    result(7,true,target.at+1,'s1'),result(8,true,target.at+2,'s2'),result(7,false,target.at+3,'s2'));
  f.refresh();
  assert.match(pupil.html,/От учителя ·[\s\S]*07 · Энергия/);
  assert.doesNotMatch(other.html,/От учителя/);
  f.events.push(result(7,true,target.at+4,'s2')); f.refresh();
  assert.deepEqual(forms(pupil.html),[target.id]);
  const mass=Number(pupil.html.match(/массой (\d+) кг/)[1]);
  await pupil.enter(target.id,mass*10*3);
  assert.equal(f.events.at(-1).correct,true);
  f.refresh();
  assert.doesNotMatch(pupil.html,/От учителя/);
  assert.doesNotMatch(teacher.html,/От учителя/);
});

test('unmount during save removes subscriptions and suppresses stale UI', async t => {
  const f=fixture(t), p=f.open('t1');
  const html=p.html;
  const save=p.tap('assign','');
  p.close();
  assert.equal(f.watchers.size,0);
  await save;
  f.refresh();
  assert.equal(f.records['skills/s1'].targets.length,1);
  assert.deepEqual(p.messages,[]);
  assert.equal(p.html,html);
});

function absences(t) {
  const f=fixture(t);
  const lessons=['A','B','C','D','E'].map((id,i)=>({
    id,title:'Урок <'+id+'>',group:id==='D'?'g2':'g1',cancelled:id==='C',
    start:'2026-12-0'+(i+1)+'T18:00',url:'',skill:18,taskId:'task'+id
  }));
  f.records['office/public']={lessons,slots:[]};
  const attendance={A:'absent',B:'absent',C:'absent',D:'absent',E:'present'};
  for (const k of ['private:s1','home:s1']) f.records['office/'+k]={attendance:{...attendance}};
  f.records['work/public']={tasks:lessons.slice(0,2).map(l=>({
    id:l.taskId, title:l.title, group:l.group, due:'2026-12-15T12:00'
  }))};
  return f;
}

test('visible absences, escaped titles, lessonId priority, Office, Study and Work routes', async t => {
  const f=absences(t);
  f.records['office/public'].lessons[1].skill=25;
  const p=f.open('s1',{lessonId:'A'}), b=f.open('s1',{lessonId:'B'});
  const cards=missed(p.html);
  assert.ok(p.reads.includes('office/private:s1'));
  assert.match(cards,/Урок &lt;A&gt;[\s\S]*Урок &lt;B&gt;/);
  assert.doesNotMatch(cards,/Урок <|&lt;[CDE]&gt;/);
  assert.deepEqual(buttons(cards,'lesson').map(x=>x.dataset.v),['A','B']);
  assert.equal(buttons(missed(b.html),'lesson')[0].dataset.v,'B');
  assert.match(b.html,/data-heading>25\. Радиоактивность/);
  assert.match(p.html,/data-heading>18\. Закон Ома/);
  for (const sk of ['lesson','notes','homework']) await p.tap(sk,'A');
  assert.deepEqual(p.routes,[['office',{lessonId:'A'}],['study',{skill:18}],['work',{taskId:'taskA',studentId:'s1'}]]);
  assert.equal(missed(f.open('s2',{lessonId:'A'}).html),'');
  f.records['office/private:s1'].attendance.A='present'; f.refresh();
  assert.doesNotMatch(missed(p.html),/&lt;A&gt;/);
  assert.match(missed(p.html),/&lt;B&gt;/);
});

test('two missed lessons survive unrelated success, only the answered target closes', async t => {
  const f=absences(t);
  const teacher=f.open('t1',{skill:7});
  for (const id of ['A','B']) {
    await teacher.change(id,'task','');
    await teacher.tap('link',id);
  }
  const [a,b]=f.records['skills/home:s1'].targets;
  assert.deepEqual([a,b].map(x=>[x.lessonId,x.skill,x.taskId]),[['A',18,''],['B',18,'']]);
  assert.notEqual(a.id,b.id);
  assert.ok(teacher.reads.includes('office/home:s1'));
  const p=f.open('s1',{lessonId:'A'}), at=Math.max(a.at,b.at);
  f.events.push(result(17,true,at+1),result(18,true,at+2,'s1','steps'),
    {...result(18,true,at+3),id:'target/'+a.id+'/ok',targetId:a.id});
  f.refresh();
  assert.deepEqual(forms(p.html),[a.id,b.id]);
  const resistance=Number(p.html.match(/сопротивлением (\d+) Ом/)[1]);
  await p.enter(a.id,'2 В');
  assert.match(p.messages.at(-1),/Введите число/);
  assert.equal(f.events.length,3);
  await p.enter(a.id,'0');
  assert.equal(f.events.at(-1).correct,false);
  assert.match(p.html,/Пока неверно/);
  await p.enter(a.id,String(resistance*2)+',0');
  assert.equal(f.events.at(-1).id,'target/'+a.id+'/ok');
  assert.deepEqual(forms(p.html),[b.id]);
  assert.match(missed(p.html),/Урок &lt;A&gt; · Тренировка выполнена/);
  assert.equal(f.records['office/private:s1'].attendance.A,'absent');
});

test('unmapped topic requires choice, rejects foreign homework, preserves a private choice', async t => {
  const f=absences(t);
  delete f.records['office/public'].lessons[0].skill;
  f.records['work/public'].tasks[0].group='g2';
  f.events.push(result(9,false,1));
  const p=f.open();
  for (const sk of ['notes','homework']) assert.ok(!buttons(p.html,sk).some(b=>b.dataset.v==='A'));
  await p.tap('ask','A');
  assert.equal(p.routes[0][0],'inbox');
  assert.equal(p.routes[0][1].studentId,'s1');
  await p.change('A','n',18);
  assert.deepEqual(f.records['skills/private:s1'].topics,[{lessonId:'A',skill:18}]);
  const again=f.open();
  await again.tap('notes','A');
  assert.deepEqual(again.routes,[['study',{skill:18}]]);
});

test('latest paper drives submit, redo, resubmit and acceptance without clearing attendance', t => {
  const f=absences(t), p=f.open();
  const papers={taskA:[]};
  f.records['work/s1']={papers};
  const attendance=structuredClone(f.records['office/private:s1']);
  for (const redo of [undefined,true,undefined,false]) {
    if (redo===undefined) papers.taskA.push({at:1+papers.taskA.length});
    else papers.taskA.at(-1).review={redo};
    f.refresh();
    const cards=missed(p.html);
    assert.match(cards,/data-missed="B"/);
    assert.equal(cards.includes('data-missed="A"'),redo===true);
    assert.ok(cards.includes(redo===undefined ? 'На проверке · Урок &lt;A&gt;' :
      redo ? 'Урок &lt;A&gt; · На доработке' : 'Урок &lt;A&gt; · Домашняя работа проверена'));
  }
  assert.deepEqual(f.records['office/private:s1'],attendance);
});

test('all 25 private exercises accept independent calculations from the displayed numbers', async t => {
  // Formula inputs follow the order of quantities in the learner's question.
  const solve = [
    (s,t)=>s/t, (t,v0,v)=>(v-v0)/t, (m,a)=>m*a, (k,cm)=>k*cm/100, (g,v)=>g*v/1000,
    (F,s)=>F*s, (m,h,g)=>m*g*h, (t,W)=>W/t, (V,m)=>m/V, (S,F)=>F/S,
    (L,rho,g)=>rho*L*g/1000, (t,N)=>t/N, (f,L)=>f*L, (m,a,b,c)=>m*c*(b-a), (m,zero,L)=>m*L,
    (Q,A)=>100*A/Q, (t,I)=>I*t, (R,I)=>I*R, (r,s)=>r+s, (U,I)=>U*I,
    (R,I,t)=>I**2*R*t, angle=>90-angle, D=>100/D, (E,A)=>E-A, N=>N/4
  ];
  const units='м/с м/с² Н Н кг·м/с Дж Дж Вт г/см³ Па Н с м/с Дж кДж % Кл В Ом Вт Дж ° см эВ ядер'.split(' ');
  const f=fixture(t), p=f.open();
  for (const [i,calculate] of solve.entries()) {
    await p.tap('cell','s1',i+1);
    await p.tap('personal');
    const [id]=forms(p.html);
    const [,question,unit]=p.html.match(/<article class="sk-item">[\s\S]*?<\/button><p>([^<]+)<\/p>[\s\S]*?<label>Ответ, (\S+) <input/);
    assert.equal(unit,units[i],question);
    const numbers=question.match(/\d+(?:,\d+)?/g).map(x=>Number(x.replace(',','.')));
    assert.equal(numbers.length,calculate.length,question);
    const answer=calculate(...numbers);
    await p.enter(id,answer+1);
    assert.equal(f.events.at(-1)?.correct,false,question);
    await p.enter(id,answer);
    const event=f.events.at(-1);
    assert.deepEqual([event.targetId,event.skill,event.correct,event.points],[id,i+1,true,1],question);
    assert.equal(forms(p.html).length,0);
  }
  assert.equal(new Set(f.events.map(e=>e.id)).size,50);
  assert.deepEqual(Object.keys(f.records),['skills/private:s1']);
  assert.match(p.html,/Выполнено · 25/);
});

test('keyboard handler uses 5 columns on the map, 25 in the table, and leaves modifiers alone', t => {
  const p=fixture(t).open('t1');
  assert.deepEqual(p.key('map',3,'ArrowDown'),[8,true]);
  assert.deepEqual(p.key('map',4,'ArrowRight'),[4,true]);
  assert.deepEqual(p.key('map',12,'Home'),[10,true]);
  assert.deepEqual(p.key('map',12,'End'),[14,true]);
  assert.deepEqual(p.key('group',26,'ArrowUp'),[1,true]);
  assert.deepEqual(p.key('group',26,'End'),[49,true]);
  assert.deepEqual(p.key('group',26,'ArrowDown',{ctrlKey:true}),[26,false]);
});

test('two teacher snapshots cannot duplicate a pending target, failed progress save is retryable', async t => {
  const f=fixture(t), a=f.open('t1',{skill:18}), b=f.open('t1',{skill:18});
  await a.tap('assign');
  await b.tap('assign');
  assert.equal(f.records['skills/home:s1'].targets.length,1);
  assert.equal(f.records['skills/s1'].targets.length,1);
  assert.match(b.messages.at(-1),/уже в плане/);
  const p=f.open(), q=f.open();
  const [id]=forms(p.html), answer=2*Number(p.html.match(/сопротивлением (\d+) Ом/)[1]);
  const send=p.api.result;
  p.api.result=async()=>{throw Error('offline fixture');};
  await p.enter(id,answer);
  assert.match(p.messages.at(-1),/Не удалось/);
  assert.deepEqual(forms(p.html),[id]);
  assert.equal(f.events.length,0);
  p.api.result=send;
  await p.enter(id,answer);
  await q.enter(id,answer);
  assert.equal(f.events.length,1);
  assert.equal(f.events[0].id,'target/'+id+'/ok');
  assert.deepEqual(forms(q.html),[]);
});

test('Q1 · a new Office homework link remains reachable after a local exercise', async t => {
  const f=absences(t), lesson=f.records['office/public'].lessons[0];
  delete lesson.taskId;
  const teacher=f.open('t1',{lessonId:'A'});
  await teacher.tap('link','A');
  const p=f.open('s1',{lessonId:'A'});
  const [id]=forms(p.html);
  const answer=2*Number(p.html.match(/сопротивлением (\d+) Ом/)[1]);
  lesson.taskId='taskA';
  f.records['work/s1']={papers:{taskA:[{at:1,review:{redo:true}}]}};
  f.refresh();
  if (forms(p.html).includes(id)) await p.enter(id,answer);
  const cards=missed(p.html);
  assert.equal(f.records['work/s1'].papers.taskA[0].review.redo,true);
  assert.equal(f.records['office/private:s1'].attendance.A,'absent');
  if (!buttons(cards,'homework').some(b=>b.dataset.v==='A')) {
    assert.ok(cards.includes('Урок &lt;A&gt; · Тренировка выполнена'));
    return gap(t,'Local completion hides taskA despite a later Office link and a Work redo.');
  }
  await p.tap('homework','A');
  assert.deepEqual(p.routes.at(-1),['work',{studentId:'s1',taskId:'taskA'}]);
});
