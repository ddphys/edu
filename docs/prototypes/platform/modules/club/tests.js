'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
let club;
global.DD = {register(id,spec){assert.equal(id,'club');club=spec;}};
await import('./app.js');
delete global.DD;

function fixture(view='quest', role='student', data={}) {
  const listeners = {}, reads=[], writes=[], routes=[];
  let onWatch, sequence = 0;
  const state = {events:[], records:{},day:'2026-12-29',...data};
  const status={dataset:{},textContent:''};
  const panel={
    markup:'',writes:0,set innerHTML(s){this.writes++;this.markup=s;},get innerHTML(){return this.markup;},
    querySelector(){return null;},querySelectorAll(){return [];},contains(){return false;}
  };
  const root = {
    append(frame){frame.isConnected=true;},
    innerHTML:'', addEventListener(t,fn){listeners[t]=fn;}, removeEventListener(t){delete listeners[t];},
    querySelector(q){return q==='.cl-body'?panel:q==='#cl-feedback'?status:null;}, querySelectorAll(){return [];}, contains(){return false;}
  };
  const students = [{id:'s1',name:'<b onclick="bad">Маяк</b>',group:'g1'},{id:'s4',name:'Другой ученик',group:'g2'}];
  const api = {
    user:{id:role==='student'?'s1':'viewer',role,child:'s1'},students,params:{view,studentId:'s4'},
    today:()=>state.day, esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
    uid:()=>String(++sequence),results:()=>structuredClone(state.events),
    get(key,def){reads.push(key);return structuredClone(state.records[key]??def);},
    go(id,params){routes.push([id,params]);},
    async update(key,fn){
      writes.push(key);
      assert.equal(key,'s1');
      if (state.failStart) throw Error('lineup rejected');
      return state.records[key]=fn(state.records[key]);
    },
    watch(fn){onWatch=fn;return ()=>{onWatch=null;};},
    async result(e){
      writes.push(e);
      await state.wait;
      assert.equal(e.studentId,'s1');
      assert.ok(Number.isInteger(e.skill)&&e.skill>=1&&e.skill<=25);
      assert.ok([0,2].includes(e.points));
      assert.equal('xp' in e,false);
      if (state.fail) throw Error('write rejected');
      const old=state.events.find(v=>v.id===e.id && v.studentId===e.studentId);
      if(old) return old;
      const stored={...e,module:'club',at:+new Date(state.day+'T12:00:00')};
      state.events.push(stored);
      return stored;
    }
  };
  const dispose=club.mount(root,api);
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  return {state,api,root,listeners,dispose,reads,writes,routes,panel,refresh:()=>onWatch?.(),
    get html(){return root.innerHTML+status.textContent+panel.innerHTML;},
    click(key){listeners.click({target:{closest:()=>({dataset:{club:key}})}});return flush();},
    type(value){listeners.input({target:{name:'answer',value}});},
    answer(value){this.type(value);listeners.submit({preventDefault(){}});return flush();}
  };
}

test('five locks, decimal comma, repeat, map, annual boundary and cleanup',async()=>{
  const f=fixture();
  await f.answer('1e309');
  assert.equal(f.state.events.length,0);
  await f.answer('6');
  assert.match(f.html,/Попробуйте/);
  for(const a of ['8','2','360','60','2,5']) await f.answer(a);
  assert.match(f.html,/Маяк горит/);
  await f.answer('2.5');
  assert.equal(f.state.events.length,6);
  await f.click('city');
  assert.match(f.html,/открыто 5 из 5/);
  await f.click('awards');
  assert.match(f.html,/Печать грамоты/);
  assert.doesNotMatch(f.html,/<b onclick|Другой ученик/);
  await f.click('season');
  assert.match(f.html,/>10<\/strong>/);
  f.state.day='2027-01-01';
  f.refresh();
  assert.match(f.html,/>0<\/strong>/);
  await f.click('quest');
  assert.match(f.html,/Маяк горит/);
  f.dispose();
  assert.deepEqual(Object.keys(f.listeners),[]);
});

test('save failure, hostile draft, retry and remote refresh',async()=>{
  const f=fixture();
  f.type('"><img src=x>');
  f.refresh();
  await f.click('season');
  await f.click('quest');
  assert.match(f.html,/&quot;&gt;&lt;img/);
  assert.doesNotMatch(f.html,/<img/);
  f.state.fail=true;
  await f.answer('8');
  assert.match(f.html,/не удалось/);
  assert.match(f.html,/value="8"/);
  f.state.fail=false;
  await f.answer('8');
  assert.equal(f.state.events.length,1);
  f.dispose();
});

const example=(skill,correct=true,studentId='s1',day='2026-12-29')=>({
  skill,correct,studentId,at:+new Date(day+'T10:00:00'),module:'exam',points:98,label:'Скрытая запись',detail:'Запрещено выгружать'
});
const expected=[7,3,2.5,12,2,70,40,30,7.8,600,30,1.5,2,42,99,75,30,9,4,18,360,50,20,2.5,12.5];

test('each of 25 errors selects the matching original weekly task and accepts its numerical answer',async()=>{
  for (let skill=1;skill<=25;skill++) {
    const f=fixture('boss','student',{events:[example(skill,false),example(5,false,'s4')]});
    await f.click('start');
    const row=f.state.records.s1;
    assert.equal(row.skills[0],skill);
    assert.equal(new Set(row.skills).size,3);
    assert.deepEqual(row.review,[skill]);
    assert.match(f.html,/Повторим после ошибки/);
    await f.answer(String(expected[skill-1]).replace('.',','));
    assert.match(f.html,/Верно!/);
    assert.equal(f.state.events.at(-1).skill,skill);
    assert.equal(f.state.events.at(-1).id,'boss-2026-12-28-0');
    f.dispose();
  }
});

test('weekly lineup retries safely, stays frozen on reload, crosses month and resets Monday',async()=>{
  const events=[example(6,false),example(9,false),example(9,true),example(13,false),example(25,false)];
  const f=fixture('boss','student',{events,failStart:true,records:{s1:{week:'2026-12-28',skills:[3,3,42]}}});
  await f.click('start');
  assert.match(f.html,/не удалось/);
  f.state.failStart=false;
  await f.click('start');
  assert.deepEqual(f.state.records.s1.skills,[25,13,6]);
  await f.answer('0');
  assert.match(f.html,/Попробуйте/);
  await f.answer('12.5');
  events.push(example(21,false));
  f.dispose();
  const g=fixture('boss','student',f.state);
  assert.match(g.html,/Удар 2 · Волны/);
  await g.click('study');
  assert.deepEqual(g.routes,[['study',{skill:13}]]);
  await g.answer('2');
  await g.answer('70');
  assert.match(g.html,/Шторм позади/);
  await g.click('season');
  assert.match(g.html,/cl-total">7</);
  g.state.day='2027-01-01';
  g.refresh();
  assert.match(g.html,/cl-total">0</);
  await g.click('boss');
  assert.match(g.html,/Шторм позади/);
  g.state.day='2027-01-04';
  g.refresh();
  assert.match(g.html,/Начать бой/);
  await g.click('start');
  assert.equal(g.state.records.s1.week,'2027-01-04');
  assert.equal(g.state.records.s1.skills[0],21);
  await g.click('awards');
  assert.match(g.html,/Побед всего · 1/);
  assert.match(g.html,/data-club="print-boss"/);
  g.dispose();
});

test('seasons count each external skill once per month, ignore peers and large point fields and rank ties equally',async()=>{
  const f=fixture('season','student',{events:[example(3,true,'s1','2026-11-07'),example(3),example(3),example(2),example(8),example(6),example(7,true,'s4')]});
  assert.match(f.html,/cl-total">4</);
  assert.match(f.html,/cl-own"><td>3<\/td><th scope="row">Вы/);
  assert.doesNotMatch(f.html,/Другой ученик|Скрытая запись/);
  await f.click('all');
  assert.match(f.html,/cl-total">5</);
  await f.click('month');
  assert.match(f.html,/cl-total">4</);
  f.dispose();
});

test('teacher and linked parent cannot play, teacher switches pupil, assistant has no view',async()=>{
  for (const role of ['teacher','parent','assistant']) {
    const f=fixture('quest',role,{events:[example(2,true,'s4')]});
    assert.doesNotMatch(f.html,/name="answer"/);
    await f.answer('8');
    await f.click('boss');
    await f.click('start');
    assert.deepEqual(f.writes,[]);
    await f.click('season');
    if(role==='teacher') {
      assert.match(f.html,/Другой ученик/);
      assert.match(f.html,/cl-total">1</);
      f.listeners.change({target:{matches:()=>true,value:'0'}});
      assert.match(f.html,/cl-total">0</);
      assert.match(f.html,/&lt;b/);
    } else assert.doesNotMatch(f.html,/Другой ученик/);
    if(role==='assistant') {
      assert.match(f.html,/Нет доступных учеников/);
      assert.deepEqual(f.reads,[]);
    }
    f.dispose();
  }
});

test('local export matches preview, omits pupil and group, print contains only the escaped name and earned award',async t=>{
  const frames=[],files=[];
  global.document={createElement(tag){
    if(tag==='a') return {click(){files.push(this);}};
    const frame={prints:0,isConnected:false,remove(){this.isConnected=false;},contentWindow:{print(){frame.prints++;}}};
    frames.push(frame);
    return frame;
  }};
  t.after(()=>{delete global.document;});
  const f=fixture('awards','student',{events:[example(3)]});
  await f.click('print');
  await f.click('print-boss');
  assert.equal(frames.length,0);
  await f.click('card');
  const svg=decodeURIComponent(files[0].href.split(',')[1]);
  assert.ok(f.html.includes(svg));
  assert.match(files[0].download,/^physics-\d{4}-\d\d\.svg$/);
  assert.doesNotMatch(svg,/Маяк|s1|Другой ученик|g1|Скрытая запись|Запрещено выгружать|onclick|script|<image|href=/);
  await f.click('quest');
  for(const val of ['8','2','360','60','2,5']) await f.answer(val);
  await f.click('awards');
  await f.click('print');
  const doc=frames[0];
  assert.ok(doc.isConnected);
  assert.match(doc.srcdoc,/&lt;b onclick=&quot;bad&quot;&gt;Маяк/);
  assert.doesNotMatch(doc.srcdoc,/<b onclick|Другой ученик|Скрытая запись|Рейтинг/);
  doc.onload();
  assert.equal(doc.prints,1);
  doc.contentWindow.onafterprint();
  assert.equal(doc.isConnected,false);
  f.dispose();
});

test('a concurrent solve invalidates the old question and never submits a stale value', async()=>{
  const a=fixture(), b=fixture('quest','student',a.state);
  b.type('777');
  const renders=b.panel.writes;
  b.refresh();
  assert.equal(b.panel.writes,renders);
  await a.answer('8');
  b.refresh();
  assert.match(b.html,/Задание изменилось/);
  assert.match(b.html,/Замок 2/);
  assert.doesNotMatch(b.html,/value="777"/);
  await a.answer('2');
  await b.answer('2');
  assert.equal(a.state.events.length,2);
  assert.deepEqual(b.writes,[]);
  assert.match(b.html,/Замок 3/);
  a.dispose();
  b.dispose();
});

test('busy submit, cross-tab duplicate event IDs, and late resolution after disposal',async()=>{
  const gate=Promise.withResolvers();
  const a=fixture('quest','student',{wait:gate.promise}),b=fixture('quest','student',a.state);
  await Promise.all([a.answer('8'),a.answer('8'),b.answer('8')]);
  assert.equal(a.writes.length,1);
  assert.equal(b.writes.length,1);
  assert.equal(a.state.events.length,0);
  const before=a.html;
  a.dispose();
  gate.resolve();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(a.html,before);
  assert.equal(b.state.events.length,1);
  assert.match(b.html,/Замок 2/);
  b.dispose();
});
