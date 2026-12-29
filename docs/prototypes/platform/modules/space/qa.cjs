'use strict';

// From modules: node space/qa.cjs [--strict] [--bundle]. No packages or browser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const settle = () => new Promise(resolve => setImmediate(resolve));
const clone = structuredClone;
let mount;
let serial=0;
const document = { activeElement: null };
const DD = { register(id, mod) {
  assert.equal(id, 'space');
  assert.equal(mount, undefined, 'registered more than once');
  mount = mod.mount;
} };
const file = join(__dirname, 'app.js');
const source = readFileSync(file, 'utf8').replace(/^\uFEFF/,'');
new vm.Script(source, {filename: file}).runInNewContext({ DD, document });
assert.equal(typeof mount, 'function');

// Fixed by the problem geometry, independent of model(), inspect() and SVG coordinates.
const shapes = [
  { id: 'cube', ring: ['BC','CD','DD₁','D₁A₁','A₁B₁','BB₁'], edges: 12, area: 75*Math.sqrt(3) },
  { id: 'prism', ring: ['AB','CA','C₁A₁','A₁B₁'], edges: 9, area: 5*10 }
];
const pressure = shape => (78 / (shape.area / 10000) / 1000).toFixed(1);
const students = ['s1','s2','s3','s4'].map(id => ({id, group: id==='s4'?'g2':'g1', name:'Ученик '+id}));
const esc = value => String(value??'').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

// Only the selectors and listeners used by mount. No layout, focus or event bubbling.
function element() {
  const listeners = new Map();
  return {
    innerHTML:'', textContent:'', dataset:{}, attributes:{},
    setAttribute(k,v) { this.attributes[k] = v; },
    clientWidth:480,
    focus() { this.focused=true; },
    setPointerCapture(id) { this.captured = id; },
    hasPointerCapture(id) { return this.captured===id; },
    releasePointerCapture() { this.captured=null; },
    addEventListener(type, fn) { assert(!listeners.has(type)); listeners.set(type,fn); },
    removeEventListener(type, fn) { if (listeners.get(type)===fn) listeners.delete(type); },
    count: () => listeners.size,
    fire(type, args={}) {
      assert(listeners.has(type), 'missing handler for '+type);
      return listeners.get(type)({type, ...args});
    }
  };
}

function open(t, role='student', records={}, params={}, visible) {
  const root=element(), svg=element(), panel=element(), status=element(), picker=element(), input=element();
  const feedback=element(), notice=element(), announce=element();
  const parts = {svg, '.sp-panel':panel, '.sp-status':status, '.sp-notice':notice,
    '.sp-feedback':feedback, '.sp-announce':announce};
  const markup = () => root.innerHTML+panel.innerHTML+notice.innerHTML;
  const buttons = new Map();
  root.contains = () => false;
  root.querySelector = sel => {
    if (sel==='.sp-student') return root.innerHTML.includes('sp-student') ? picker : null;
    if (sel==='input') return panel.innerHTML.includes('<input') ? input : null;
    if (sel==='input:focus') return document.activeElement===input ? input : null;
    const action = sel.match(/^\[data-act="([^"]+)"\]$/)?.[1];
    if (action && markup().includes('data-act="'+action+'"')) {
      if (!buttons.has(action)) buttons.set(action,element());
      return buttons.get(action);
    }
    return parts[sel] ?? null;
  };

  notice.querySelector = sel => sel==='button' ? element() : null;
  const readers = visible ?? students.filter(s => role==='teacher' ||
    (role==='assistant' ? s.group==='g1' : s.id==='s1'));
  const log = {reads:[], writes:[], events:[], results:[], links:[], toasts:[]};
  const watches = new Set();
  const api = {
    user:{role, id:role==='student'?readers[0]?.id:role[0]+'1', child:role==='parent'?'s1':null}, params:Object.freeze(params),
    students:clone(readers), studentId:readers[0]?.id, esc, uid:()=> 'test-'+(++serial),
    watch(fn) { watches.add(fn); return () => watches.delete(fn); },
    get(key, fallback) {
      assert(role!=='assistant' && readers.some(s => s.id===key), 'out-of-scope read '+key);
      log.reads.push(key);
      return clone(records[key] ?? fallback);
    },
    async update(key, reduce) {
      log.writes.push(key);
      if (log.beforeWrite) await log.beforeWrite();
      const next = reduce(clone(records[key]));
      assert(next && typeof next==='object' && typeof next.then!=='function');
      records[key] = clone(next);
      return clone(next);
    },
    toast(text) { log.toasts.push(text); },
    go(id,args) { log.links.push([id,clone(args)]); },
    results() { return clone(log.results); },
    async result(event) {
      log.events.push(clone(event));
      if (log.beforeResult) await log.beforeResult();
      if (!log.results.some(r=>r.id===event.id)) log.results.push(clone(event));
      return clone(event);
    }
  };
  const dispose = mount(root,api);
  assert.equal(typeof dispose, 'function');
  t.after(() => {
    dispose();
    assert.equal(watches.size,0,'watch leaked');
    for (const el of [root,svg,picker,panel]) assert.equal(el.count(),0,'listener leaked');
    assert(log.writes.every(k => role==='student' && k===readers[0].id), 'out-of-scope write');
    if (role!=='student') assert.deepEqual(log.results,[]);
  });
  const click = act => {
    assert(markup().includes('data-act="'+act+'"'), 'missing button '+act);
    return root.fire('click',{target:{closest:sel => sel==='button'?{dataset:{act}}:null}});
  };
  function edge(name) {
    for (const [,id,label] of panel.innerHTML.matchAll(/data-act="edge-(\d+)"[^>]*>([^<]+)</g)) {
      if (label.split(' · ').at(-1)===name) return Number(id);
    }
    assert.fail('missing edge '+name);
  }
  function type(value) {
    assert.match(panel.innerHTML,/<form\b/);
    input.value=value;
    root.fire('input',{target:input});
  }
  async function answer(value) {
    if (value!==undefined) type(value);
    let prevented=false;
    await root.fire('submit',{preventDefault(){ prevented=true; }});
    assert(prevented);
    await settle();
  }
  const remote = () => { assert.equal(watches.size,1); for (const fn of watches) fn(); };
  return {root,svg,panel,status,picker,input,notice,announce,feedback,records,log,click,edge,type,answer,remote,
    async pick(...names) { for (const name of names) await click('edge-'+edge(name)); }};
}

// Infer scale from the first side, then check the other sides and shoelace area.
function checkNormalView(svg,shape) {
  const vertices = () => {
    const coords = svg.innerHTML.match(/<polygon class="sp-cut" points="([^"]+)"/)?.[1];
    assert(coords);
    return coords.split(' ').map(pair=>pair.split(',').map(Number));
  };
  const points = vertices();
  assert.equal(points.length,shape.ring.length);
  const side = points.map(([x,y],i)=>{
    const [u,v]=points[(i+1)%points.length];
    return Math.hypot(x-u,y-v);
  });
  const length = i => shape.id==='cube'?5*Math.SQRT2:(i%2?10:5);
  const scale=side[0]/length(0);
  const near = (x,y) => assert(Math.abs(x-y)<1e-7,x+' != '+y);
  side.forEach((s,i)=>near(s/scale,length(i)));
  const twiceArea=points.reduce((sum,[x,y],i)=>{
    const [u,v]=points.at(i-1);
    return sum+x*v-y*u;
  },0);
  near(Math.abs(twiceArea)/(2*scale**2),shape.area);
  const start={target:{closest:()=>null},button:0,pointerId:9,clientX:24,clientY:30,shiftKey:true};
  svg.fire('pointerdown',start);
  svg.fire('pointerup',{...start,clientX:44,clientY:18});
  vertices().forEach(([x,y],i)=>{
    near(x-points[i][0],20);
    near(y-points[i][1],-12);
  });
}

function* orders(items) {
  if (!items.length) yield [];
  for (const item of items) for (const rest of orders(items.filter(i => i!==item))) yield [item,...rest];
}

for (const shape of shapes) {
  test(shape.id+' | complete contours in both directions, all starts and off-plane edges', async t => {
    const v=open(t);
    await v.click(shape.id);
    const ring=shape.ring.map(v.edge);
    const all=[...v.panel.innerHTML.matchAll(/data-act="edge-(\d+)"/g)].map(m=>Number(m[1]));
    assert.equal(new Set(all).size,shape.edges);
    let n=0, accepted=0, rejected=0;
    const replay = path => {
      v.records.s1 = {[shape.id]:{path,checked:true,revision:n+rejected+1}};
      v.remote();
      const filled = v.svg.innerHTML.includes('class="sp-cut"');
      assert.equal(v.panel.innerHTML.includes('<form'),filled,'pressure gate');
      return filled;
    };
    for (const path of orders(ring)) {
      // Two vertices are neighbours iff their indices differ by 1 modulo the ring length.
      const valid=path.every((id,i) => [1,ring.length-1].includes(
        Math.abs(ring.indexOf(id)-ring.indexOf(path.at(i-1)))));
      assert.equal(replay(path),valid,'path '+path);
      n++;
      if (!valid) continue;
      accepted++;
      for (const id of all.filter(i => !ring.includes(i))) {
        for (let j=0;j<ring.length;j++) {
          assert(!replay(path.with(j,id)));
          assert(v.panel.innerHTML.includes('Шаг '+(j+1)+'.'),'first bad step');
          rejected++;
        }
      }
    }
    assert.equal(accepted,ring.length*2);
    assert.equal(n,shape.id==='cube'?720:24);
    assert.equal(rejected,shape.id==='cube'?432:160);
    assert.deepEqual(v.log.writes,[]);
    t.diagnostic(accepted+'/'+n+' valid, '+rejected+' off-plane substitutions rejected');
  });

  test(shape.id+' | drag, cancel, arrows, reset, tap, close, pressure, teacher replay', async t => {
    const v=open(t);
    await v.click(shape.id);
    const original=v.svg.innerHTML;
    assert.match(original,/sp-front/);
    assert.match(original,/sp-back/);
    const expected=shape.ring.map(v.edge);
    const edge=expected[0];
    const point={button:0,pointerId:2,clientX:10,clientY:10,
      target:{closest:sel=>sel==='[data-edge]'?{dataset:{edge:String(edge)}}:null}};
    const pointer=(kind,args={})=>v.svg.fire('pointer'+kind,{...point,...args});
    pointer('down');
    assert.equal(v.svg.captured,2);
    pointer('move',{clientX:62,clientY:43});
    pointer('up',{clientX:62,clientY:43});
    const rotated=v.svg.innerHTML;
    assert.notEqual(rotated,original);
    pointer('down');
    pointer('cancel');
    let stopped=false;
    v.svg.fire('keydown',{key:'ArrowRight',preventDefault(){stopped=true;}});
    assert(stopped);
    assert.notEqual(v.svg.innerHTML,rotated);
    await v.click('home');
    assert.equal(v.svg.innerHTML,original);
    await settle();
    assert.deepEqual(v.log.writes,[],'camera/cancel edited the path');
    pointer('down');
    pointer('up');
    await v.pick(...shape.ring.slice(1));
    assert.match(v.svg.innerHTML,/sp-close/);
    assert.doesNotMatch(v.panel.innerHTML,/<form/);
    await v.click('check');
    await settle();
    const saved=v.records.s1[shape.id];
    assert.deepEqual(saved.path,expected);
    assert.equal(saved.tries,1);
    assert(saved.checked);
    assert.match(v.svg.innerHTML,/sp-cut/);
    assert(v.panel.innerHTML.includes(shape.area.toLocaleString('ru-RU',{maximumFractionDigits:2})+' см²'));
    assert.match(v.panel.innerHTML,/78 Н/);
    assert(v.input.focused);
    if (shape.id==='prism') {
      // Both decimal endpoints are inclusive. The previous floating-point comparison lost 15,65.
      assert.match(v.panel.innerHTML,/±0,05 кПа[^<]*Обе границы включены/);
      const verdicts=[];
      for (const value of ['15,54','15,55','15,56','15,64','15,65','15,66']) {
        const probe=open(t,'student',clone(v.records));
        await probe.answer(value);
        assert.equal(probe.log.results.length,1);
        verdicts.push(probe.log.results[0].correct);
      }
      assert.deepEqual(verdicts,[false,true,true,true,true,false]);
      t.diagnostic('Exact tolerance endpoints: 15,55 → '+verdicts[1]+', 15,65 → '+verdicts[4]);
    }
    for (const bad of ['','-1','NaN','6кПа']) {
      await v.answer(bad);
      assert.match(v.feedback.textContent,/Введите число/);
    }
    assert.deepEqual(v.log.events,[],'non-numeric input counted as a result');
    await v.answer(String(Number(pressure(shape))*1000));
    assert.match(v.panel.innerHTML,/sp-physics[\s\S]*sp-bad/);
    await v.answer(); // Submit the unchanged wrong number again.
    assert.equal(v.log.events.length,1);
    const good=shape.id==='cube'?pressure(shape).replace('.',','):pressure(shape);
    await v.answer(' '+good+' ');
    assert.match(v.panel.innerHTML,/sp-physics[\s\S]*sp-good/);
    assert.equal(v.records.s1[shape.id].answer,good);
    assert.deepEqual(v.log.results.map(r=>[r.studentId,r.skill,r.correct,r.points]),
      [['s1',10,false,0],['s1',10,true,1]]);
    await v.click('study');
    assert.deepEqual(v.log.links,[['study',{skill:10}]]);
    const teacher=open(t,'teacher',v.records);
    await teacher.click(shape.id);
    assert.match(teacher.svg.innerHTML,/sp-cut/);
    assert(teacher.panel.innerHTML.includes(v.records.s1[shape.id].answer+' кПа'));
    assert.doesNotMatch(teacher.panel.innerHTML,/<form|data-act="(edge-|check|clear|undo)/);
    assert.doesNotMatch(teacher.svg.innerHTML,/data-edge=/);
    const before=teacher.svg.innerHTML;
    await teacher.click('in');
    assert.notEqual(teacher.svg.innerHTML,before);
    await teacher.click('normal');
    checkNormalView(teacher.svg,shape);
    await v.click('again');
    await settle();
    teacher.remote();
    assert.doesNotMatch(teacher.svg.innerHTML,/sp-cut/);
    assert.doesNotMatch(teacher.panel.innerHTML,/sp-physics/);
    const edited=v.records.s1[shape.id];
    assert(!edited.submitted && !edited.checked && !edited.answer);
  });
}

test('pressure | decimal neighbours, exact saved strings and unrounded cube reference', async t => {
  // 21 fractional digits fill the 24-character prism field. Number() would collapse each
  // pair of neighbours onto its boundary, so use fixed decimal cases as the oracle.
  for (const [shape,cases] of [
    ['prism', [
      ['15.55',true], ['15.65',true],
      ['15,54'+'9'.repeat(19),false], ['15.55'+'0'.repeat(18)+'1',true],
      ['15.64'+'9'.repeat(19),true], ['15,65'+'0'.repeat(18)+'1',false]
    ]],
    // The cube pressure is 780/(75√3) ≈ 6.0044428 kPa.
    ['cube', [['5,9544',false],['5.9545',true],['6,0544',true],['6.0545',false]]]
  ]) {
    const base=open(t,'student',{},{shape});
    await base.pick(...shapes.find(s=>s.id===shape).ring);
    await base.click('check');
    await settle();
    for (const [value,ok] of cases) {
      const v=open(t,'student',clone(base.records));
      await v.answer(value);
      assert.equal(v.records.s1[shape].answer,value);
      assert.deepEqual(v.log.events.map(e=>[e.studentId,e.skill,e.correct,e.points]),
        [['s1',10,ok,Number(ok)]],value);
      assert.match(v.panel.innerHTML,ok?/sp-physics[\s\S]*sp-good/:/sp-physics[\s\S]*sp-bad/,value);
    }
  }
});

test('cube | hint, K → L first error, fix, undo and closing by tapping K', async t => {
  const v=open(t);
  await v.click('hint');
  assert.match(v.announce.textContent,/Начните с точки K/);
  assert.match(v.svg.innerHTML,/sp-halo/);
  await v.pick('BC','DD₁','A₁B₁');
  await v.click('check');
  assert.match(v.panel.innerHTML,/Шаг 2\. Точки K и L не лежат на одной грани/);
  assert.match(v.svg.innerHTML,/sp-error/);
  assert.doesNotMatch(v.panel.innerHTML,/sp-physics/);
  await v.click('hint');
  assert.match(v.announce.textContent,/CD/);
  await v.click('fix');
  await settle();
  assert.deepEqual(v.records.s1.cube.path,[v.edge('BC')]);
  assert.match(v.panel.innerHTML,/sp-next[^>]*>CD</);
  assert.doesNotMatch(v.svg.innerHTML,/sp-error/);
  await v.pick('CD');
  await v.click('undo');
  await v.pick(...shapes[0].ring.slice(1));
  await v.pick('CD');
  assert.match(v.log.toasts.at(-1),/уже выбрана/);
  await v.pick('BC');
  await settle();
  assert.match(v.svg.innerHTML,/sp-cut/);
  assert.equal(v.records.s1.cube.tries,2);
  assert.deepEqual(v.log.events,[]);
});

test('storage | queue drains before switch, merge fresh record, remount last shape', async t => {
  const v=open(t);
  const gate=Promise.withResolvers();
  v.log.beforeWrite=()=>gate.promise;
  await v.pick('BC','CD');
  const switching=v.click('prism');
  await settle();
  assert.deepEqual(v.log.writes,['s1']);
  assert.match(v.panel.innerHTML,/Ребро куба/);
  v.records.s1={prism:{path:[0],revision:3},other:'untouched'};
  gate.resolve();
  await switching;
  assert.deepEqual(v.records.s1.cube.path,[1,2]);
  assert.equal(v.records.s1.other,'untouched');
  assert.deepEqual(v.records.s1.prism,{path:[0],revision:3});
  await v.pick('CA');
  await settle();
  assert.equal(v.records.s1.prism.revision,4);
  assert.deepEqual(v.records.s1.cube.path,[1,2]);
  const fresh=open(t,'student',v.records);
  assert.match(fresh.panel.innerHTML,/K → L/);
  await fresh.click('cube');
  assert.match(fresh.panel.innerHTML,/K → CD/);
});

test('storage | write rejection retains latest queued path and blocks switch until retry', async t => {
  const v=open(t);
  v.log.beforeWrite=()=>{ throw Error('simulated rejection'); };
  await v.pick('BC','CD');
  await v.click('prism');
  await settle();
  assert.match(v.notice.innerHTML,/Не удалось сохранить/);
  assert.match(v.panel.innerHTML,/K → CD/);
  assert.equal(v.records.s1,undefined);
  v.log.beforeWrite=null;
  await v.click('retry');
  assert(v.notice.hidden);
  assert.deepEqual(v.records.s1.cube.path,[1,2]);
  await v.click('prism');
  assert.match(v.panel.innerHTML,/призмы/);
});

test('storage | stale revision cannot overwrite a newer section, explicit reload', async t => {
  const a=open(t), b=open(t,'student',a.records);
  await a.pick('BC');
  await settle();
  await b.pick('DD₁');
  await settle();
  assert.match(b.notice.innerHTML,/другой вкладке/);
  assert.deepEqual(a.records.s1.cube.path,[1]);
  await b.click('reload');
  assert(b.notice.hidden);
  await b.pick('CD');
  await settle();
  assert.deepEqual(a.records.s1.cube.path,[1,2]);
  a.remote();
  assert.match(a.panel.innerHTML,/K → CD/);
});

test('pressure | persist before result, recover missing event on remount with same ID', async t => {
  const v=open(t);
  await v.pick(...shapes[0].ring);
  await v.click('check');
  await settle();
  let atPublish;
  v.log.beforeResult=()=>{
    atPublish=clone(v.records);
    throw Error('simulated result outage');
  };
  await v.answer('6.0');
  assert.match(v.notice.innerHTML,/карту навыков/);
  assert.equal(v.log.events.length,1);
  assert.equal(v.log.results.length,0);
  const saved=clone(v.records);
  assert.deepEqual(atPublish,saved,'result sent before the answer was saved');
  assert.equal(saved.s1.cube.answer,'6.0');
  assert(saved.s1.cube.submitted && saved.s1.cube.attempt);
  const reopened=open(t,'student',v.records);
  assert.match(reopened.notice.innerHTML,/Повторить запись результата/);
  await reopened.click('retry');
  assert(reopened.notice.hidden);
  assert.deepEqual(reopened.log.results,v.log.events);
  assert.deepEqual(reopened.log.writes,[]);
  assert.deepEqual(v.records,saved);
});

test('roles | teacher selection, parent scope, empty list, assistant exclusion, escaping', t => {
  const payload='"><b>test</b>';
  const records={
    s1:{cube:{path:[1,2,11,7,4,9],checked:true,answer:payload,submitted:true}},
    s4:{last:'prism',prism:{path:[0,2,5,3],checked:true,answer:'15,6',submitted:true}}
  };
  const teacher=open(t,'teacher',records,{studentId:'s4'});
  assert.match(teacher.panel.innerHTML,/15,6 кПа/);
  teacher.picker.fire('change',{target:{value:'s2'}});
  assert.match(teacher.panel.innerHTML,/ещё не начал/);
  assert.doesNotMatch(teacher.panel.innerHTML,/15,6/);
  assert.deepEqual(teacher.log.reads,['s4','s2']);
  const parent=open(t,'parent',records,{studentId:'s4'});
  assert.deepEqual(parent.log.reads,['s1']);
  assert.doesNotMatch(parent.panel.innerHTML,/<b>test|data-act="edge-|<form/);
  assert(parent.panel.innerHTML.includes(esc(payload)));
  const limited=open(t,'teacher',records,{studentId:'s4'},[students[0]]);
  limited.picker.fire('change',{target:{value:'s4'}});
  assert.deepEqual(limited.log.reads,['s1']);
  for (const blocked of [open(t,'assistant',records),open(t,'teacher',records,{},[])]) {
    assert(blocked.root.textContent);
    assert.deepEqual(blocked.log.reads,[]);
    assert.equal(blocked.root.innerHTML,'');
  }
});

test('selection | equal pupil revisions, late save across groups and retained solid', async t => {
  const records={};
  const a=open(t,'student',records,{shape:'prism'},[students[0]]);
  const b=open(t,'student',records,{shape:'prism'},[students[3]]);
  for (const [pupil,ring,value] of [[a,shapes[1].ring,'15,55'],[b,shapes[1].ring.toReversed(),'15.65']]) {
    await pupil.pick(...ring);
    await pupil.click('check');
    pupil.type(value);
  }
  await settle();
  assert.equal(records.s1.prism.revision,records.s4.prism.revision);
  const teacher=open(t,'teacher',records,{studentId:'s1'});
  const select=id=>teacher.picker.fire('change',{target:{value:id}});
  assert.match(teacher.panel.innerHTML,/K → L → C₁A₁ → M → K/);
  const gate=Promise.withResolvers();
  a.log.beforeWrite=()=>gate.promise;
  const saving=a.answer();
  await settle();
  assert.equal(records.s1.prism.submitted,false);
  select('s4');
  assert.match(teacher.panel.innerHTML,/M → C₁A₁ → L → K → M/);
  assert.match(teacher.panel.innerHTML,/Черновик ученика · «15\.65»/);
  const before=teacher.panel.innerHTML;
  gate.resolve();
  await saving;
  teacher.remote();
  assert.equal(teacher.log.reads.at(-1),'s4');
  assert.equal(teacher.panel.innerHTML,before,'late s1 commit changed s4 view');
  await b.answer();
  teacher.remote();
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15\.65 кПа/);
  assert.doesNotMatch(teacher.panel.innerHTML,/15,55|Черновик/);
  assert.deepEqual([...a.log.events,...b.log.events].map(e=>[e.studentId,e.skill,e.correct,e.points]),
    [['s1',10,true,1],['s4',10,true,1]]);
  await teacher.click('cube');
  await b.click('again');
  await settle();
  teacher.remote();
  assert.match(teacher.panel.innerHTML,/Ребро куба/);
  assert.match(teacher.status.textContent,/Призма/);
  select('s1');
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15,55 кПа/);
  assert.match(teacher.panel.innerHTML,/K → L → C₁A₁ → M → K/);
});

test('selection | repeated midpoint undoes one step, stale pointer cannot select on another solid', async t => {
  const v=open(t);
  await v.pick('BC','CD','CD');
  await settle();
  assert.deepEqual(v.records.s1.cube.path,[v.edge('BC')]);
  const point={button:0,pointerId:3,clientX:20,clientY:20,
    target:{closest:()=>({dataset:{edge:String(v.edge('CD'))}})}};
  v.svg.fire('pointerdown',point);
  await v.click('prism');
  v.svg.fire('pointerup',point);
  await settle();
  assert.equal(v.records.s1.prism,undefined);
  assert.doesNotMatch(v.svg.innerHTML,/sp-point picked/);
  await v.click('cube');
  assert.match(v.panel.innerHTML,/aria-label="K · BC, шаг 1"/);
});

test('pressure | distinguish saved draft from submitted answer in teacher view', async t => {
  const v=open(t);
  await v.click('prism');
  await v.pick(...shapes[1].ring);
  await v.click('check');
  v.type('15,');
  await settle();
  assert.equal(v.records.s1.prism.submitted,false);
  assert.deepEqual(v.log.events,[]);
  const teacher=open(t,'teacher',v.records);
  const draft=teacher.panel.innerHTML;
  assert.doesNotMatch(draft,/Ответ ученика · 15,/);
  assert.match(draft,/Черновик ученика/);
  assert.match(draft,/Ответ ещё не отправлен/);
  if (process.argv.includes('--strict')) {
    assert(draft.includes('Черновик ученика · «15,». Ответ ещё не отправлен.'));
    assert.match(teacher.status.textContent,/Призма/);
  }
  await v.answer('15,6');
  teacher.remote();
  assert.match(teacher.panel.innerHTML,/15,6 кПа/);
  assert.match(teacher.panel.innerHTML,/sp-physics[\s\S]*sp-good/);
  assert.doesNotMatch(teacher.panel.innerHTML,/Черновик ученика/);
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15,6 кПа/);
  await v.click('cube');
  await v.pick('BC');
  await settle();
  teacher.remote();
  assert.match(teacher.status.textContent,/Куб/);
  assert.match(teacher.panel.innerHTML,/Ответ ученика · 15,6 кПа/,'teacher lost selected solid');
});

if (process.argv.includes('--bundle')) {
  test('distribution | current space JS and CSS are embedded in modules/index.html', () => {
    const page=readFileSync(join(__dirname,'..','index.html'),'utf8');
    const css=readFileSync(join(__dirname,'style.css'),'utf8').replace(/^\uFEFF/,'');
    assert(page.includes(source.replaceAll('</script','<\\/script')),'space/app.js differs from index.html');
    assert(page.includes(css),'space/style.css differs from index.html');
  });
}
