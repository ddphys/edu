'use strict';

// Run from modules with node space/tests.cjs. Uses only Node built-ins.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'style.css'),'utf8');
const doc={activeElement:null};
let mount;
const env={document:doc,DD:{register(id,component) {
  assert.equal(id,'space');
  assert.equal(mount,undefined);
  mount=component.mount;
}}};
const entry="DD.register('space',{mount});";
assert.ok(source.includes(entry));
vm.runInNewContext(source.replace(entry,'Object.assign(globalThis,{models,inspect,diagram,project,pressureOK,readData,advice});'+entry),env);
const {models,inspect,diagram,project,pressureOK,readData,advice}=env;
assert.equal(typeof mount,'function');
assert.doesNotMatch(source,/\b(?:localStorage|indexedDB|fetch|eval|XMLHttpRequest)\b/);
for(const line of css.split('\n').map(line=>line.trim()).filter(line=>line.includes('{')&&!line.startsWith('@'))) {
  assert.ok(line.startsWith('[data-module="space"]'),line);
}
function equivalent(a,b) {assert.deepEqual(JSON.parse(JSON.stringify(a)),b);}
const cube=[1,2,11,7,4,9], prism=[0,2,5,3];
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' != '+y);
function* permutations(arr) {
  if(!arr.length) {yield []; return;}
  for(const value of arr) {
    for(const suffix of permutations(arr.filter(x=>x!==value))) yield [value,...suffix];
  }
}
function adjacent(m,a,b) {
  const e=m.edges[a], f=m.edges[b];
  return m.faces.some(face=>[e.a,e.b,f.a,f.b].every(v=>face.includes(v)));
}

function geometry() {
  let checks=0, outside=0;
  for(const [id,ids,area,correct] of [['cube',cube,75*Math.sqrt(3),'6,0'],['prism',prism,50,'15,6']]) {
    const m=models[id];
    near(m.area,area);
    near(m.pressure,780/area);
    equivalent([...m.cycle].sort((a,b)=>a-b),[...ids].sort((a,b)=>a-b));
    assert.ok(pressureOK(m,correct)&&pressureOK(m,correct.replace(',','.')));
    for(const bad of ['',' ','1e1','<img>','Infinity','-6','15,6 кПа','6,1','15.66','0x6','NaN','6.0.0']) assert.ok(!pressureOK(m,bad));
    let accepted=0;
    for(const p of permutations(ids)) {
      const valid=p.every((a,i)=>adjacent(m,a,p[(i+1)%p.length]));
      assert.equal(inspect(m,p).ok,valid,p.join('-'));
      checks++;
      if(!valid) continue;
      accepted++;
      for(let j=0;j<p.length;j++) {
        const prefix=p.slice(0,j);
        const preview=inspect(m,prefix);
        assert.ok(!preview.ok&&preview.bad==null);
        assert.ok(ids.includes(preview.next));
        assert.ok(!prefix.includes(preview.next));
        assert.ok(inspect(m,[...prefix,preview.next]).bad==null);
        for(let k=0;k<m.edges.length;k++) {
          if(ids.includes(k)) continue;
          const bad=[...p]; bad[j]=k;
          assert.equal(inspect(m,bad).bad,j);
          outside++;
        }
      }
    }
    assert.equal(accepted,ids.length*2);
    const view=project(m,...m.view);
    const zs=ids.map(i=>view(m.edges[i].point)[2]);
    zs.forEach(z=>near(z,zs[0]));
    for(const cam of [[.55,.43,1],m.view,[-2.45,.75,.65,35,-54],[0,0,1.5]]) {
      const html=diagram(m,{path:ids,checked:true},cam,false,true);
      assert.doesNotMatch(html,/NaN|undefined|Infinity/);
      assert.match(html,/sp-cut/);
      assert.equal(html.match(/data-edge=/g).length,m.edges.length);
      assert.equal(html.match(/class="sp-trace"/g).length,ids.length);
    }
    const start=project(m,.55,.43,1);
    for(const vertex of m.vertices) {
      const [x,y]=start(vertex);
      assert.ok(x>=25&&x<=455&&y>=25&&y<=415);
    }
    const result=readData({[id]:{path:['0',null,1,1,-1,2.1,22,{}],answer:'x'.repeat(100),tries:-20,attempt:'"><',checked:1}},m);
    equivalent(result.path,[1]); assert.equal(result.tries,0); assert.equal(result.answer.length,24);
    assert.ok(!result.attempt&&!result.checked);
  }
  assert.equal(checks,744); assert.equal(outside,592);
  const skip=inspect(models.cube,[1,11]);
  assert.equal(skip.bad,1); assert.equal(skip.next,2);
  assert.match(skip.text,/K и L не лежат на одной грани/);
  assert.match(advice(models.cube,skip),/CD/);
  console.log('PASS geometry: 744 permutations, 592 off-plane substitutions, area, pressure, views and sanitization');
}

class Element {
  constructor() {
    this.listeners=new Map();
    this.dataset={};
    this.attributes={};
    this._html='';
    this.textContent='';
    this.value='';
    this.clientWidth=480;
  }
  get innerHTML(){return this._html;}
  set innerHTML(s){this._html=s;this.changed?.(s);}
  addEventListener(k,fn){assert.ok(!this.listeners.has(k));this.listeners.set(k,fn);}
  removeEventListener(k,fn){assert.equal(this.listeners.get(k),fn);this.listeners.delete(k);}
  fire(k,evt={}) {
    return this.listeners.get(k)?.({type:k,preventDefault(){},target:this,...evt});
  }
  setAttribute(k,v){this.attributes[k]=v;}
  focus(){doc.activeElement=this;}
  setPointerCapture(id){this.capture=id;}
  hasPointerCapture(id){return this.capture===id;}
  releasePointerCapture(id){this.capture=null;}
  closest(){return this;}
  contains(target){return this===target;}
}

function dom() {
  const root=new Element(), svg=new Element(), panel=new Element(), field=new Element();
  const selector=new Element(), notice=new Element(), status=new Element(), message=new Element(), feedback=new Element();
  const nodes={svg,'.sp-panel':panel,'.sp-student':selector,'.sp-notice':notice,'.sp-status':status,
    '.sp-announce':message,'.sp-feedback':feedback};
  const buttons=new Map();
  const btn=act=>{
    if(!buttons.has(act)) {
      const el=new Element();
      el.dataset.act=act;
      buttons.set(act,el);
    }
    return buttons.get(act);
  };
  root.querySelector=sel=>{
    const match=sel.match(/^\[data-act="(.+)"\]$/);
    if(match) return btn(match[1]);
    if(sel==='input'||sel==='input:focus') {
      if(sel==='input:focus'&&doc.activeElement!==field) return null;
      return panel.innerHTML.includes('<input')?field:null;
    }
    if(sel==='.sp-student'&&!root.innerHTML.includes('sp-student')) return null;
    return nodes[sel]||null;
  };
  panel.changed=html=>{field.value=html.match(/<input[^>]+value="([^"]*)"/)?.[1]||'';};
  root.contains=el=>el===field||[...buttons.values()].includes(el);
  notice.querySelector=()=>btn('retry');
  const click=act=>root.fire('click',{target:btn(act)});
  const input=value=>{field.value=value;field.focus();return root.fire('input',{target:field});};
  const send=()=>root.fire('submit');
  const point=(type,i,x=0,y=0,shiftKey=false)=>{
    const point=new Element();
    if(i!=null) point.dataset.edge=String(i);
    svg.fire(type,{button:0,pointerId:7,clientX:x,clientY:y,target:point,shiftKey});
  };
  const listeners=()=>[root,svg,panel,selector].reduce((total,el)=>total+el.listeners.size,0);
  return {root,svg,panel,selector,field,notice,status,message,feedback,listeners,click,input,send,point};
}

function classroom() {
  const db={s1:{preserve:23},s2:{},s4:{}}, results=new Map(), watchers=new Set(), logs=[];
  const state={db,results,watchers,logs,failedWrites:0,failedEvents:0,uid:0};
  const students=[{id:'s1',name:'Анна'},{id:'s2',name:'<img src=x>'},{id:'s4',name:'Семён'}];
  function open(role='student',params={},sid='s1') {
    const ui=dom();
    const source=Symbol(role);
    const api={
      user:{id:role==='student'?sid:role,role},studentId:sid,students,params,
      toast(message){logs.push(['toast',message]);},
      uid:()=>'id-'+(++state.uid),
      esc:str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
      get(id,fallback) {
        assert.ok(role==='teacher'||(['student','parent'].includes(role)&&id===sid),'Invalid read');
        logs.push(['get',id,role]);
        return structuredClone(db[id]??fallback);
      },
      async update(id,reducer) {
        assert.ok(role==='student'&&id===sid,'Invalid update');
        logs.push(['update',id,role]);
        await Promise.resolve();
        if(state.failedWrites>0){state.failedWrites--;throw new Error('offline write failure');}
        db[id]=structuredClone(reducer(structuredClone(db[id])));
        if(!state.silent) for(const w of watchers) if(w.source!==source) w.fn();
        return structuredClone(db[id]);
      },
      async result(event) {
        assert.equal(role,'student');
        logs.push(['result',event.id]);
        if(state.failedEvents>0){state.failedEvents--;throw new Error('event rejected');}
        results.set(event.id,structuredClone(event));
      },
      results:()=>Array.from(results.values()),
      watch(fn){const w={source,fn};watchers.add(w);return ()=>watchers.delete(w);},
      go(name,params){logs.push(['go',name,structuredClone(params)]);}
    };
    const dispose=mount(ui.root,api);
    const close=()=>{dispose();assert.equal(ui.listeners(),0);};
    return {...ui,close};
  }
  return {...state,state,open};
}

const flush=()=>new Promise(resolve=>setImmediate(resolve));
const points=(ui,ids)=>ids.forEach(i=>ui.click('edge-'+i));

function pressureBoundaries() {
  const cases=[
    ['15,55',true],['15,65',true],['15,56',true],['15,64',true],
    ['15,54',false],['15,66',false],['15,549999999999999999',false],['15,650000000000000001',false],
    ['15,550000000000000001',true],['15,649999999999999999',true]
  ];
  for(const [value,expected] of cases) {
    for(const input of [value,value.replace(',','.')]) {
      assert.equal(pressureOK(models.prism,input),expected,'prism '+input);
    }
  }
  // The cube uses its unrounded reference, not the displayed 6.0 kPa.
  for(const [input,expected] of [['5.95',false],['5.955',true],['6.054',true],['6.055',false]]) {
    assert.equal(pressureOK(models.cube,input),expected,'cube '+input);
  }
  console.log('PASS pressure: inclusive endpoints, adjacent decimals, unrounded cube and both separators');
}

async function teacherUpdates() {
  const {open,db,results,watchers}=classroom();
  const teacher=open('teacher',{studentId:'s1',shape:'prism'});
  const a=open('student',{shape:'prism'},'s1'), b=open('student',{shape:'prism'},'s2');
  points(a,prism);
  points(b,prism.toReversed());
  await Promise.all([a.click('check'),b.click('check')]);
  await flush();
  assert.equal(db.s1.prism.revision,db.s2.prism.revision);
  assert.match(teacher.panel.innerHTML,/K → L → C₁A₁ → M → K/);
  assert.match(a.panel.innerHTML,/±0,05 кПа/);
  assert.match(a.panel.innerHTML,/Обе границы включены/);
  a.input('15,55');
  await a.send();
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15,55 кПа/);
  assert.match(teacher.panel.innerHTML,/sp-physics[\s\S]*sp-good/);
  const first=teacher.panel.innerHTML;
  b.input('15,65');
  await flush();
  assert.equal(teacher.panel.innerHTML,first);
  // Switch pupils while the first pupil's next write is queued.
  const reset=a.click('again');
  teacher.selector.value='s2';
  teacher.selector.fire('change');
  await reset;
  await flush();
  assert.deepEqual(db.s1.prism.path,[]);
  assert.match(teacher.svg.innerHTML,/sp-cut/);
  assert.match(teacher.panel.innerHTML,/M → C₁A₁ → L → K → M/);
  assert.match(teacher.panel.innerHTML,/Черновик ученика · «15,65»/);
  assert.doesNotMatch(teacher.panel.innerHTML,/15,55|Ответ ученика ·/);
  await b.send();
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15,65 кПа/);
  assert.match(teacher.panel.innerHTML,/sp-physics[\s\S]*sp-good/);
  assert.doesNotMatch(teacher.panel.innerHTML,/Черновик ученика/);
  assert.deepEqual([...results.values()].map(r=>[r.studentId,r.skill,r.correct,r.points]),
    [['s1',10,true,1],['s2',10,true,1]]);
  await b.click('cube');
  points(b,[1,2]);
  await flush();
  assert.match(teacher.status.textContent,/Куб/);
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15,65 кПа/);
  await teacher.click('cube');
  assert.match(teacher.panel.innerHTML,/K → CD/);
  teacher.selector.value='s1';
  teacher.selector.fire('change');
  assert.match(teacher.panel.innerHTML,/ещё не начал/);
  assert.doesNotMatch(teacher.svg.innerHTML,/sp-cut/);
  for(const tab of [a,b,teacher]) tab.close();
  assert.equal(watchers.size,0);
  console.log('PASS teacher watch: interleaved pupil saves, switch during write, drafts, results and selected solid');
}

async function exercise() {
  const room=classroom(), {db,open,logs,watchers,results}=room;
  const t=open('teacher',{studentId:'s1'});
  assert.ok(t.root.innerHTML.includes('&lt;img src=x&gt;'));
  assert.doesNotMatch(t.root.innerHTML,/<img/);
  const u=open();
  const start=u.svg.innerHTML;
  assert.match(start,/sp-back/);
  assert.match(start,/sp-front/);
  u.point('pointerdown',1);
  u.point('pointermove',1,80,-16);
  u.point('pointerup',1,80,-16);
  assert.notEqual(u.svg.innerHTML,start);
  u.point('pointerdown',1);
  u.point('pointercancel',1);
  u.point('pointerup',1);
  await u.click('home');
  assert.equal(u.svg.innerHTML,start);
  u.point('pointerdown',1,0,0,true);
  u.point('pointerup',1,40,16,true);
  assert.notEqual(u.svg.innerHTML,start);
  await u.click('home');
  u.svg.fire('keydown',{key:'ArrowLeft'});
  assert.notEqual(u.svg.innerHTML,start);
  await u.click('home');
  await u.click('in');
  assert.notEqual(u.svg.innerHTML,start);
  await u.click('out');
  await flush();
  assert.deepEqual(db.s1,{preserve:23});
  u.point('pointerdown',1); u.point('pointerup',1);
  await u.click('edge-11');
  await u.click('check');
  assert.match(u.panel.innerHTML,/Шаг 2\. Точки K и L/);
  assert.match(u.svg.innerHTML,/wrong/);
  await u.click('hint');
  assert.match(u.panel.innerHTML,/середине ребра CD/);
  await u.click('fix');
  await flush();
  assert.deepEqual(db.s1.cube.path,[1]);
  assert.match(u.svg.innerHTML,/sp-halo/);
  points(u,cube.slice(1));
  assert.match(u.svg.innerHTML,/sp-close/);
  assert.doesNotMatch(u.panel.innerHTML,/<form/);
  await u.click('check');
  await flush();
  assert.equal(doc.activeElement,u.field);
  assert.deepEqual(db.s1.cube.path,cube);
  assert.equal(db.s1.cube.tries,2);
  assert.match(t.svg.innerHTML,/sp-cut/);
  assert.doesNotMatch(t.svg.innerHTML,/data-edge/);
  assert.match(t.panel.innerHTML,/129,9 см²/);
  assert.doesNotMatch(t.panel.innerHTML,/data-act="(?:check|edge-|clear|again)|<form/);
  const before=t.svg.innerHTML;
  await t.click('normal');assert.notEqual(t.svg.innerHTML,before);
  await t.click('clear');await t.click('check');
  assert.equal(db.s1.cube.tries,2);
  u.input('<script>alert(0)');
  await u.send(); await flush();
  assert.match(u.feedback.textContent,/Введите число/);
  assert.match(t.panel.innerHTML,/&lt;script&gt;/);
  assert.match(t.panel.innerHTML,/Черновик ученика/);
  assert.doesNotMatch(t.panel.innerHTML,/Ответ ученика ·/);
  assert.doesNotMatch(t.panel.innerHTML,/<script>/);
  assert.equal(results.size,0);
  u.input('60');
  await u.send();await u.send();
  assert.equal(results.size,1);
  assert.match(u.panel.innerHTML,/sp-bad/);
  const wrong=[...results.values()][0];
  assert.equal(wrong.skill,10);assert.equal(wrong.correct,false);assert.equal(wrong.points,0);
  assert.ok(!wrong.detail.includes('60'));
  u.input('6,0');
  await u.send();
  assert.equal(results.size,2);
  const correct=[...results.values()][1];
  assert.equal(correct.correct,true);assert.equal(correct.points,1);
  assert.match(u.panel.innerHTML,/Верно/);
  assert.match(t.panel.innerHTML,/Ответ ученика · 6,0 кПа/);
  assert.doesNotMatch(t.panel.innerHTML,/Черновик ученика/);
  await u.click('study');
  assert.deepEqual(logs.at(-1),['go','study',{skill:10}]);
  await u.click('prism');
  points(u,[0,1,2]);
  await u.click('undo');
  await u.click('clear');
  points(u,prism.toReversed());
  await u.click('check');
  await flush();
  assert.match(u.panel.innerHTML,/50 см²/);
  u.input('15.');
  await u.click('cube');
  assert.equal(db.s1.prism.answer,'15.');
  assert.match(t.status.textContent,/Призма/);
  await t.click('prism');
  assert.match(t.panel.innerHTML,/Черновик ученика · «15\.»/);
  assert.doesNotMatch(t.panel.innerHTML,/Ответ ученика ·/);
  assert.equal(db.s1.cube.answer,'6,0');
  assert.equal(db.s1.preserve,23);
  u.close();
  const resume=open();
  assert.equal(resume.field.value,'15.');
  resume.input('15.6');await resume.send();
  await t.click('prism');
  assert.match(t.panel.innerHTML,/15\.6 кПа/);
  assert.equal(results.size,3);
  t.selector.value='s2';t.selector.fire('change');
  assert.match(t.panel.innerHTML,/ещё не начал/);
  assert.doesNotMatch(t.svg.innerHTML,/sp-cut/);
  const parent=open('parent',{studentId:'s2'});
  assert.match(parent.panel.innerHTML,/15\.6 кПа/);
  await parent.click('again');
  assert.doesNotMatch(parent.root.innerHTML,/sp-student/);
  assert.doesNotMatch(parent.panel.innerHTML,/<form|data-act="again"/);
  assert.ok(logs.every(x=>x[0]!=='update'||x[2]==='student'));
  const length=logs.length;
  const assistant=open('assistant');
  assert.equal(logs.length,length);
  assert.equal(assistant.listeners(),0);
  for(const session of [resume,t,parent,assistant]) session.close();
  assert.equal(watchers.size,0);
  console.log('PASS interactions: pointer, pan, keyboard, hints, correction, both tasks, reload, live review, roles and cleanup');
}

async function recovery() {
  const {state,db,results,logs,open,watchers}=classroom();
  const v=open();
  state.failedWrites=1;
  points(v,cube.slice(0,3));
  await v.click('prism');
  assert.equal(db.s1.cube,undefined);
  assert.match(v.notice.innerHTML,/Повторить сохранение/);
  assert.match(v.panel.innerHTML,/K → CD → L/);
  await v.click('retry');
  assert.ok(v.notice.hidden);
  assert.deepEqual(db.s1.cube.path,[1,2,11]);
  points(v,cube.slice(3));
  await v.click('check');
  await flush();
  state.failedEvents=1;
  v.input('6.0');
  await v.send();
  assert.match(v.notice.innerHTML,/запись результата/);
  assert.equal(results.size,0);
  assert.equal(db.s1.cube.answer,'6.0');
  const first=logs.at(-1)[1];
  v.close();
  const retry=open();
  assert.match(retry.notice.innerHTML,/запись результата/);
  const revision=db.s1.cube.revision;
  await retry.click('retry');
  assert.equal(db.s1.cube.revision,revision);
  assert.equal(results.size,1);
  assert.ok(results.has(first));
  retry.close();
  const x=open('student',{shape:'prism'}),y=open('student',{shape:'prism'});
  state.silent=true;
  points(x,[0,2]);
  await flush();
  points(y,[1]);
  await flush();
  assert.match(y.notice.innerHTML,/В другой вкладке/);
  assert.deepEqual(db.s1.prism.path,[0,2]);
  await y.click('reload');
  assert.ok(y.notice.hidden);
  assert.match(y.panel.innerHTML,/K → L/);
  const z=open('student',{shape:'cube'});
  await z.click('again');
  await flush();
  assert.deepEqual(db.s1.prism.path,[0,2]);
  assert.deepEqual(db.s1.cube.path,[]);
  points(y,[5,3]); await y.click('check'); await flush();
  y.input('15,6');
  await flush();
  state.failedWrites=1;
  await y.send();
  assert.equal(results.size,1);
  assert.match(y.notice.innerHTML,/Повторить сохранение/);
  await y.click('retry');
  assert.equal(results.size,2);
  for(const v of [x,y,z]) v.close();
  assert.equal(watchers.size,0);
  console.log('PASS recovery: concurrent tabs, failed writes, blocked transition, persisted outcome retry and stable event ID');
}


async function awards() {
  const {state,db,logs,results,open,watchers}=classroom();
  db.s1.cube={path:cube,checked:true,revision:4,tries:1};
  state.silent=true;
  const first=open(), second=open();
  first.input('6,0');
  second.input('6.0');
  await Promise.all([first.send(),first.send(),second.send(),second.send()]);
  await flush();
  assert.equal(results.size,1);
  assert.equal([...results.values()][0].points,1);
  assert.equal(logs.filter(r=>r[0]==='result').length,1);
  const loser=first.notice.hidden?second:first;
  assert.match(loser.notice.innerHTML,/В другой вкладке/);
  await loser.click('reload');
  assert.match(loser.panel.innerHTML,/Верно/);
  await loser.send();
  assert.equal(results.size,1);
  first.close(); second.close();

  db.s1.prism={path:prism,checked:true,revision:1,tries:1};
  const saved=open('student',{shape:'prism'}), stale=open('student',{shape:'prism'});
  stale.input('15,');
  await flush();
  const committed=db.s1.prism;
  assert.equal(committed.submitted,false);
  saved.input('15.6');
  await saved.send();
  assert.match(saved.notice.innerHTML,/В другой вкладке/);
  assert.equal(db.s1.prism.answer,'15,');
  assert.equal(results.size,1);
  await saved.click('reload');
  assert.equal(saved.field.value,'15,');
  stale.input('15,6');await stale.send();
  assert.equal(results.size,2);
  assert.equal(logs.filter(r=>r[0]==='result').length,2);
  saved.close();stale.close();
  assert.equal(watchers.size,0);
  console.log('PASS attempts: simultaneous correct submits, duplicate Enter, unsubmitted draft conflict and explicit reload');
}

(async()=>{
  geometry();
  pressureBoundaries();
  await teacherUpdates();
  await exercise();
  await recovery();
  await awards();
})().catch(error=>{console.error(error);process.exitCode=1;});
