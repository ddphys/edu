'use strict';

// Contract-level DOM and API probes. No browser, packages or persistent writes.
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
let mount;
global.DD={register(name, api){assert.equal(name,'sheets');mount=api.mount;}};
require('./app.js');
delete global.DD;
global.document={activeElement:null,createElement:()=>({})};
global.window={confirm:()=>true};
const dispose=[];
afterEach(()=>{while(dispose.length) dispose.pop()();document.activeElement=null;});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const students=['s1','s2','s3','s4'].map((id,i)=>({id,group:i<3?'g1':'g2',name:i===0?'Фёдор <img>':'Ученик '+(i+1)}));
function setup() {
  const data={}, tabs=new Set(), events=[], alerts=[];
  let seq=0;
  function tab(role, params={}, studentId='s1', identity={}) {
    const nodes=new Map(), handlers={}, keys=[];
    function node(q){
      if(!nodes.has(q)) nodes.set(q,{innerHTML:'',textContent:'',classList:{toggle(){}},
        setAttribute(key,value){this[key]=value;},focus(){document.activeElement=this;},replaceChildren(){this.innerHTML='';}});
      return nodes.get(q);
    }
    let html='';
    const root={
      get innerHTML(){return html;},
      set innerHTML(value){html=value;nodes.clear();},
      querySelector:node, querySelectorAll:()=>[],
      addEventListener(k,f){handlers[k]=f;},
      removeEventListener(k,f){assert.equal(handlers[k],f);delete handlers[k];}
    };
    const api={
      user:{role,id:({student:studentId,teacher:'t1',parent:'p1',assistant:'a1'})[role],child:'s1',
        group:role==='teacher'?null:students.find(s=>s.id===studentId)?.group,...identity},
      studentId,students,groups:[{id:'g1',name:'Группа «Север»'},{id:'g2',name:'Группа «Юг»'}],params,
      get(k,fallback){keys.push(k);return structuredClone(data[k]??fallback);},
      esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
      uid:()=>('mock-'+(++seq)),
      async update(k,fn){
        await Promise.resolve();
        if(api.reject) throw Error('disk full');
        assert.notEqual(role,'parent');
        if(k==='public')assert.equal(role,'teacher');
        if(role==='assistant')assert.notEqual(k,'s4');
        data[k]=structuredClone(fn(structuredClone(data[k])));
        for(const t of tabs) if(t!==api)t.refresh();
        return structuredClone(data[k]);
      },
      watch(f){api.refresh=f;tabs.add(api);return ()=>tabs.delete(api);},
      toast:s=>alerts.push(s),
      results:()=>structuredClone(events),
      async result(r){assert.equal(role,'student');if(api.failEvent)throw Error('event failed');events.push(r);}
    };
    const off=mount(root,api);
    dispose.push(off);
    function click(act, page, open) {
      handlers.click({target:{closest:()=>({dataset:{act,i:page,open}})}});
      return flush();
    }
    const svg={getBoundingClientRect:()=>({width:360,height:260,left:10,top:20}),setPointerCapture(){}};
    function draw(y=100,x=25,end=150) {
      const e={target:{closest:()=>svg},button:0,pointerId:1,preventDefault(){},clientX:10+x,clientY:20+y};
      handlers.pointerdown(e);
      handlers.pointermove({...e,clientX:10+end});
      handlers.pointerup(e);
      return flush();
    }
    const type=value=>{
      const field=node('#sh-value');field.value=value;field.id='sh-value';document.activeElement=field;
      handlers.input({target:field});return flush();
    };
    return {root,node,click,draw,type,handlers,api,keys,submit:()=>{handlers.submit({preventDefault(){}});return flush();}};
  }
  return {tab,tabs,data,events,alerts};
}
test('Student and teacher write concurrently, then erase or clear only their own ink', async ()=>{
  const {tab,data}=setup();
  const student=tab('student'), teacher=tab('teacher',{studentId:'s1'});
  await Promise.all([student.draw(),teacher.draw(125)]);
  const page=()=>data.s1.pages[0];
  assert.deepEqual(page().ink[0].p,[[50,200],[300,200]]);
  assert.equal(page().red.length,1);
  assert.match(student.node('[data-red]').innerHTML,/c72135/);
  assert.match(teacher.node('[data-ink]').innerHTML,/154cac/);
  await student.click('erase');
  await student.draw(100,95,95);
  assert.equal(page().ink.length,0);
  assert.equal(page().red.length,1);
  await student.click('pen');await student.draw();await student.draw(135);
  await student.click('undo');
  assert.equal(page().ink.length,1);
  await teacher.click('clear');
  assert.equal(page().red.length,0);
  assert.equal(page().ink.length,1);
  assert.match(tab('parent').root.innerHTML,/154cac/);
});
test('Validates numbers, saves drafts, records retries, locks solved work and restores active page',async()=>{
  const {tab,data,events}=setup();
  const s=tab('student');
  await s.click(null,1);
  await s.type('1.5e0');await s.submit();
  assert.equal(events.length,0);
  await s.type('6');await s.submit();
  await s.type('1,5');await Promise.all([s.submit(),s.submit()]);
  const page=data.s1.pages[1];
  assert.equal(page.answer,'1,5');
  assert.ok(page.done>=page.started);
  assert.deepEqual(events.map(e=>[e.correct,e.points]),[[false,0],[true,1]]);
  assert.equal(page.tries.length,2);
  assert.notEqual(events[0].id,events[1].id);
  assert.match(tab('student').root.innerHTML,/Разгон тележки/);
  await s.submit();assert.equal(events.length,2);
});
test('Grid shows all visible sheets, handles help, keeps parents read-only, filters deep links',async()=>{
  const {tab,data}=setup();
  const s=tab('student'), t=tab('teacher'), a=tab('assistant',{studentId:'s4'}), p=tab('parent');
  await s.click('help');
  assert.ok(data.s1.pages[0].help);
  assert.match(t.node('[data-count]').textContent,/Просят помощи · 1/);
  assert.match(t.root.innerHTML,/Ученик 4/);
  assert.doesNotMatch(a.root.innerHTML,/Ученик 4/);
  assert.ok(!a.keys.includes('s4'));
  assert.doesNotMatch(p.root.innerHTML,/data-draw|data-answer|data-act="pen"/);
  assert.doesNotMatch(t.root.innerHTML,/<img>/);
  await a.click(null,0,'s1');
  await a.click('help');
  assert.equal(data.s1.pages[0].help,null);
  assert.match(t.node('[data-count]').textContent,/Просят помощи · 0/);
});
test('Anonymous preview excludes attribution and typed content. Publishing is explicit, frozen and retractable',async()=>{
  const {tab,data}=setup();
  const s=tab('student'), t=tab('teacher',{studentId:'s1'});
  await s.type('private <img>');await s.draw();await t.draw(150);
  assert.match(t.node('[data-review]').innerHTML,/&lt;img&gt;/);
  await t.click('preview');
  assert.equal(data.public,undefined);
  assert.doesNotMatch(t.root.innerHTML,/private|Фёдор|s1/);
  await t.click('publish');
  const board=data.public.board;
  assert.deepEqual(Object.keys(board).sort(),['group','i','ink','red']);
  assert.equal(board.group,'g1');
  assert.doesNotMatch(t.root.innerHTML,/private|Фёдор|data-draw|data-answer/);
  assert.doesNotMatch(JSON.stringify(board),/private|mock-|s1|Фёдор/);
  await s.draw();
  assert.equal(board.ink.length,1);
  await s.click('board');
  assert.doesNotMatch(s.root.innerHTML,/private|Фёдор|data-draw/);
  await t.click('stop');
  assert.equal(data.public.board,null);
  assert.match(s.root.innerHTML,/data-draw/);
  assert.doesNotMatch(t.root.innerHTML,/private|Фёдор|data-draw/);
  await t.click('back');
  assert.match(t.root.innerHTML,/Фёдор/);
});
test('Group comes from the selected pupil. Replacement withdraws the first board across live tabs',async()=>{
  const {tab,data}=setup();
  const first=tab('teacher',{studentId:'s1',group:'g2'});
  const next=tab('teacher',{studentId:'s4',group:'g1'});
  const peer=tab('student',{},'s2'), other=tab('student',{group:'g1',studentId:'s1'},'s4');
  const assistant=tab('assistant'), parent=tab('parent');
  await first.draw(87);await first.click('preview');
  assert.match(first.root.innerHTML,/Группа «Север»/);
  await first.click('publish');
  assert.equal(data.public.board.group,'g1');
  assert.match(peer.node('[data-banner]').innerHTML,/data-act="board"/);
  assert.doesNotMatch(other.node('[data-banner]').innerHTML,/data-act="board"/);
  for (const viewer of [peer,assistant]) {
    await viewer.click('board');
    assert.match(viewer.root.innerHTML,/M50 174L300 174/);
    assert.doesNotMatch(viewer.root.innerHTML,/Фёдор|data-act="(?:stop|publish)"/);
  }
  for (const viewer of [other,parent]) {
    await viewer.click('board');
    assert.doesNotMatch(viewer.root.innerHTML,/M50 174L300 174|data-act="board"/);
  }
  await next.draw(119);await next.click('preview');await next.click('publish');
  assert.equal(data.public.board.group,'g2');
  for (const viewer of [peer,assistant,first]) {
    assert.doesNotMatch(viewer.root.innerHTML,/M50 (174|238)L300/);
  }
  assert.match(peer.root.innerHTML,/data-answer/);
  assert.doesNotMatch(first.root.innerHTML,/Фёдор|data-draw/);
  await other.click('board');
  assert.match(other.root.innerHTML,/M50 238L300 238/);
  assert.doesNotMatch(other.root.innerHTML,/Ученик 4|data-draw|data-answer/);
  assert.doesNotMatch(tab('student',{},'s3').root.innerHTML,/data-act="board"/);
  assert.match(tab('student',{},'s4').root.innerHTML,/data-act="board"/);
  await next.click('stop');
  assert.equal(data.public.board,null);
  assert.doesNotMatch(other.root.innerHTML,/M50 174L300|data-act="board"|Разбор для класса/);
  // The g2 viewer owns this source sheet. Its original correction must survive withdrawal.
  assert.match(other.root.innerHTML,/data-draw[^]*M50 238L300/);
});
test('Missing, unknown or mismatched groups never expose the board, including on a forced action',async()=>{
  const {tab,data}=setup();
  for (const group of [undefined,null,'','g3','g2']) {
    data.public={board:{group,i:0,ink:[{p:[[11,22]]}],red:[]}};
    const viewer=tab('student',{group},'s1');
    assert.doesNotMatch(viewer.root.innerHTML,/data-act="board"/);
    await viewer.click('board');
    assert.doesNotMatch(viewer.root.innerHTML,/M11 22|Разбор для класса/);
    dispose.pop()();
  }
  data.public.board.group='g1';
  for(const group of ['g2',null]) {
    const viewer=tab('student',{},'s1',{group});
    assert.doesNotMatch(viewer.root.innerHTML,/data-act="board"/);
  }
});
test('A g2 projection cannot follow a g1 replacement. Same-group viewers receive the next snapshot',async()=>{
  const {tab,data}=setup();
  const g2=tab('teacher',{studentId:'s4'}), g1=tab('teacher',{studentId:'s1'});
  const south=tab('student',{},'s4'), north=tab('student',{},'s3');
  await g2.draw(75);await g2.click('preview');await g2.click('publish');
  await south.click('board');
  assert.match(south.root.innerHTML,/Разбор для класса/);
  assert.doesNotMatch(north.node('[data-banner]').innerHTML,/data-act="board"/);
  await g1.draw(80);await g1.click('preview');await g1.click('publish');
  assert.equal(data.public.board.group,'g1');
  assert.match(g2.root.innerHTML,/Показ завершён/);
  assert.doesNotMatch(g2.root.innerHTML,/Ученик 4|M50 160L300/);
  assert.match(south.root.innerHTML,/data-answer/);
  assert.doesNotMatch(south.root.innerHTML,/data-act="board"|M50 160L300/);
  await north.click('board');
  assert.match(north.root.innerHTML,/M50 160L300/);
  await g1.click('back');await g1.draw(125);await g1.click('preview');await g1.click('publish');
  assert.match(north.root.innerHTML,/M50 160L300[^]*M50 250L300/);
  assert.doesNotMatch(south.node('[data-banner]').innerHTML,/data-act="board"/);
  await south.click('board');
  assert.doesNotMatch(south.root.innerHTML,/M50 (160|250)L300|Разбор для класса|data-act="board"/);
  assert.match(g2.root.innerHTML,/Показ завершён/);
});
test('Students, parents and assistants cannot publish or withdraw through synthetic commands',async()=>{
  const {tab,data}=setup();
  const t=tab('teacher',{studentId:'s1'});
  await t.draw();await t.click('preview');await t.click('publish');
  const original=structuredClone(data.public.board);
  for (const role of ['student','parent','assistant']) {
    const viewer=tab(role,{studentId:'s1'});
    for(const action of ['preview','publish','stop']) await viewer.click(action);
    assert.deepEqual(data.public.board,original);
    assert.doesNotMatch(viewer.root.innerHTML,/data-act="(?:preview|stop|publish)"/);
  }
});
test('Rejected writes notify the user, disposal removes listeners and subscriptions',async()=>{
  const {tab,tabs,alerts}=setup();
  const s=tab('student');await flush();s.api.reject=true;
  await s.draw();
  assert.equal(alerts.length,1);
  dispose.pop()();
  assert.equal(tabs.size,0);
  assert.deepEqual(Object.keys(s.handlers),[]);
});
test('Teacher undo after assistant correction keeps the newer assistant stroke',async()=>{
  const {tab,data}=setup();
  const teacher=tab('teacher',{studentId:'s1'}), assistant=tab('assistant',{studentId:'s1'});
  await teacher.draw(90);await assistant.draw(120);
  const second=data.s1.pages[0].red[1];
  await teacher.click('undo');
  assert.deepEqual(data.s1.pages[0].red,[second]);
  await teacher.click('undo');
  assert.deepEqual(data.s1.pages[0].red,[second]);
});
test('Erase and clear undo restore the original order, including single-point strokes',async()=>{
  const {tab,data}=setup();
  const s=tab('student');
  await s.draw(90);await s.draw(120,75,75);await s.draw(150);
  const before=structuredClone(data.s1.pages[0].ink);
  await s.click('erase');await s.draw(120,20,140);
  assert.equal(data.s1.pages[0].ink.length,2);
  await s.click('undo');
  assert.deepEqual(data.s1.pages[0].ink,before);
  await s.click('clear');assert.equal(data.s1.pages[0].ink.length,0);
  await s.click('undo');assert.deepEqual(data.s1.pages[0].ink,before);
});
test('Failed marks stay visible. Retry keeps newer remote work and emits one result per submission',async()=>{
  const {tab,data,events}=setup();
  const s=tab('student'),t=tab('teacher',{studentId:'s1'});
  await flush();
  s.api.reject=true;await s.draw();
  assert.equal(s.node('[data-retry]').hidden,false);
  assert.match(s.node('[data-ink]').innerHTML,/154cac/);
  await s.draw(120);
  await t.draw(130);
  assert.match(s.node('[data-ink]').innerHTML,/154cac/);
  s.api.reject=false;
  await s.click('retry');await s.click('retry');
  assert.equal(data.s1.pages[0].ink.length,2);
  assert.equal(data.s1.pages[0].red.length,1);
  await s.type('3');
  s.api.failEvent=true;await s.submit();
  assert.equal(data.s1.pages[0].tries.length,1);
  assert.equal(events.length,0);
  s.api.failEvent=false;await s.click('retry');
  assert.equal(events.length,1);
  assert.equal(events[0].id,data.s1.pages[0].tries[0].id);
  assert.equal(data.s1.pages[0].tries.length,1);
});
test('Help survives page change, deep link targets requesting sheet, edits preserve focus',async()=>{
  const {tab,data}=setup();
  const s=tab('student');
  await s.click('help');await s.click(null,1);
  const grid=tab('teacher');
  assert.match(grid.root.innerHTML,/№1 · <strong class="sh-need">Ждёт помощи/);
  const t=tab('teacher',{studentId:'s1',page:0});
  assert.match(t.root.innerHTML,/Скорость тележки/);
  await s.type('1,');const input=document.activeElement;
  await t.draw();await t.click('help');
  assert.equal(data.s1.pages[0].help,null);
  assert.equal(data.s1.active,1);
  assert.equal(document.activeElement,input);
  assert.equal(input.value,'1,');
  assert.equal(data.s1.pages[1].answer,'1,');
});
test('Independent exercise records use the shared skill numbers and SI answers',async()=>{
  const {tab,events,data}=setup();
  const s=tab('student');
  for(const [i,n] of ['3','1.5','25'].entries()) {
    await s.click(null,i);await s.type(n);await s.submit();
    assert.equal(data.s1.pages[i].tries.length,1);
  }
  assert.deepEqual(events.map(r=>r.skill),[1,2,1]);
  assert.ok(events.every(r=>r.correct&&r.points===1));
});

test('A result rejected after saving the correct answer is replayed once after remount',async()=>{
  const {tab,data,events}=setup();
  const s=tab('student');await s.type('3');
  s.api.failEvent=true;await s.submit();
  assert.equal(events.length,0);
  const id=data.s1.pages[0].tries[0].id;
  dispose.pop()();
  tab('student',{page:2});await flush();
  assert.equal(data.s1.active,2);
  assert.equal(data.s1.pages[0].tries.length,1);
  assert.deepEqual(events.map(e=>e.id),[id]);
  dispose.pop()();
  tab('student');await flush();
  assert.deepEqual(events.map(e=>e.id),[id]);
});
test('Malformed markup cannot inject into answer, name, timer, path, or the class snapshot',async()=>{
  const {tab,data}=setup();
  const attack='"><script>unsafe()</script>';
  data.s1={pages:{0:{answer:attack,started:attack,help:attack,ink:[{id:attack,p:[[attack,200]]}]}}};
  const t=tab('teacher',{studentId:'s1'});
  assert.doesNotMatch(t.root.innerHTML,/<script>|<img>/);
  assert.match(t.root.innerHTML,/&lt;script&gt;/);
  await t.click('preview');await t.click('publish');
  assert.doesNotMatch(JSON.stringify(data.public.board),/script|unsafe/);
});

test('A statistics outage does not stop later autosaves or a help request',async()=>{
  const {tab,data,events}=setup();
  const s=tab('student');await s.type('5');
  s.api.failEvent=true;
  await s.submit();
  await s.draw();await s.click('help');
  assert.equal(data.s1.pages[0].ink.length,1);
  assert.ok(data.s1.pages[0].help);
  await s.click(null,2);await s.type('25');
  assert.equal(data.s1.pages[2].answer,'25');
  assert.equal(s.node('[data-retry]').hidden,false);
  s.api.failEvent=false;await s.click('retry');
  assert.deepEqual(events.map(e=>e.id),[data.s1.pages[0].tries[0].id]);
  assert.equal(s.node('[data-retry]').hidden,true);
});
