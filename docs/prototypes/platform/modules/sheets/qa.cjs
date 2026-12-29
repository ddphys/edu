'use strict';

// Run the real classic script in a separate realm per mount. Only the host is simulated.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const script = new Script(readFileSync(join(__dirname, 'app.js'), 'utf8'), { filename: 'sheets/app.js' });
const turn = () => new Promise(resolve => setImmediate(resolve));
const pupils = ['s1','s2','s3','s4'].map((id,i) => ({ id, name:'Ученик 0'+(i+1), group:i<3?'g1':'g2' }));
const groups = [{id:'g1',name:'10 А'},{id:'g2',name:'10 Б'}];
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);

// Small probe for the module's own templates and selectors. No layout or event engine.
function surface() {
  const handlers = new Map();
  const document = { activeElement:null, createElement:tag=>new Element(tag) };
  class Element {
    constructor(tag,attrs='') {
      this.tag=tag;
      this.children=[];
      this.dataset={};
      this.attrs={};
      for (const [,name,value] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) this.setAttribute(name,value??'');
      this.value=this.attrs.value??'';
      this.classList={
        contains:key=>this.className.split(' ').includes(key),
        toggle:(key,on)=>{ const names=new Set(this.className.split(' ')); on?names.add(key):names.delete(key); this.className=[...names].join(' '); }
      };
    }
    setAttribute(name,value) {
      if (name.startsWith('data-')) this.dataset[name.slice(5)]=value;
      else this.attrs[name]=value;
    }
    get className() { return this.attrs.class||''; }
    set className(v) { this.attrs.class=v; }
    get title() { return this.attrs.title; }
    set title(v) { this.attrs.title=v; }
    get id() { return this.attrs.id; }
    get hidden() { return 'hidden' in this.attrs; }
    set hidden(v) { if (v) this.attrs.hidden=''; else delete this.attrs.hidden; }
    get disabled() { return 'disabled' in this.attrs; }
    set disabled(v) { if (v) this.attrs.disabled=''; else delete this.attrs.disabled; }
    get content() { return this; }
    focus() { document.activeElement=this; }
    replaceChildren() { this.children=[]; }
    get textContent() { return this.children.map(c=>typeof c==='string'?c:c.textContent).join(''); }
    set textContent(v) { this.children=[esc(v)]; }
    get outerHTML() {
      const attrs=Object.entries(this.attrs).map(([k,v])=>' '+k+'="'+v+'"');
      for (const [k,v] of Object.entries(this.dataset)) attrs.push(' data-'+k+'="'+v+'"');
      return '<'+this.tag+attrs.join('')+'>'+this.innerHTML+'</'+this.tag+'>';
    }
    get innerHTML() { return this.children.map(c=>typeof c==='string'?c:c.outerHTML).join(''); }
    set innerHTML(html) {
      if (this.querySelectorAll('*').includes(document.activeElement)) document.activeElement=null;
      this.replaceChildren();
      const stack=[this];
      for (const token of html.match(/<[^>]*>|[^<]+/g)||[]) {
        const parent=stack.at(-1);
        if (token.startsWith('</')) { assert.equal(stack.pop().tag,token.slice(2,-1)); continue; }
        if (!token.startsWith('<')) { parent.children.push(token); continue; }
        const [,tag,attrs]=token.match(/^<([\w-]+)([^>]*)>$/);
        const node=new Element(tag,attrs);
        parent.children.push(node);
        if (tag!=='input' && !token.endsWith('/>')) stack.push(node);
      }
      assert.equal(stack.length,1);
    }
    matches(q) {
      if (q[0]==='.') return this.classList.contains(q.slice(1));
      if (q[0]==='#') return this.id===q.slice(1);
      if (q[0]==='[') {
        const [,name,value]=q.match(/^\[data-([\w-]+)(?:="([^"]*)")?\]$/);
        return name in this.dataset && (value===undefined || value===this.dataset[name]);
      }
      return q==='*'||this.tag===q;
    }
    querySelectorAll(q) {
      const [head,...tail]=q.split(' '), found=[];
      for (const c of this.children) if (c instanceof Element) {
        if (c.matches(head)) found.push(...(tail.length ? c.querySelectorAll(tail.join(' ')) : [c]));
        found.push(...c.querySelectorAll(q));
      }
      return found;
    }
    querySelector(q) { return this.querySelectorAll(q)[0]||null; }
  }
  const root=new Element('div');
  root.addEventListener=(name,fn)=>handlers.set(name,fn);
  root.removeEventListener=(name,fn)=>{ assert.equal(handlers.get(name),fn); handlers.delete(name); };
  async function press(action,open) {
    const button=root.querySelectorAll('button').find(b=>!b.hidden && !b.disabled && (typeof action==='number'
      ? b.dataset.i===String(action) && b.dataset.open===open && !b.classList.contains('sh-thumb')
      : b.dataset.act===action));
    assert.ok(button,'Missing enabled control '+[action,open].join(' '));
    button.focus();
    await handlers.get('click')({target:{closest:()=>button}});
    await turn();
  }
  return {root,document,handlers,press};
}

function room(t) {
  const records = {}, watchers = new Set(), events = new Map(), errors = [];
  let seq=0, now=1800000000000;
  t.after(() => assert.deepEqual(errors,[]));
  function tab(id, studentId, page) {
    const {root,document,handlers,press} = surface();
    const role = ({t1:'teacher',a1:'assistant',p1:'parent'})[id] || 'student';
    const students = pupils.filter(s => id==='t1' || (id==='a1' ? s.group==='g1' : s.id===(id==='p1'?'s1':id)));
    const timers = new Map(), notices = [], fault = {};
    let listener, module, closed=false;
    function permit(k, write) {
      const ok = k==='public' ? !write || id==='t1'
        : students.some(s=>s.id===k) && (!write || id!=='p1');
      if (!ok) { errors.push([id,k,write]); throw Error('Out of scope'); }
    }
    function remote() {
      for (const fn of watchers) if (fn!==listener) {
        try { fn(); } catch (e) { errors.push(e.message); }
      }
    }
    const api = {
      user:{id,role,name:id,group:id==='t1'?null:students[0]?.group,child:id==='p1'?'s1':null},
      studentId:students[0]?.id, students, groups:groups.filter(g=>students.some(s=>s.group===g.id)),
      params:{studentId,page}, esc,
      uid:()=> 'event-'+(++seq), toast:m=>notices.push(m),
      // Leave public reads unfiltered here so the module must enforce its own audience checks.
      get(k,fallback) { permit(k,false); return structuredClone(records[k]??fallback); },
      watch(fn) { listener=fn; watchers.add(fn); return ()=>watchers.delete(fn); },
      async update(k,reduce) {
        await Promise.resolve();
        permit(k,true);
        if (fault.write) throw Error('Simulated write rejection');
        const value = reduce(structuredClone(records[k]));
        if (!value || typeof value!=='object' || value.then) errors.push('Invalid reducer');
        records[k]=JSON.parse(JSON.stringify(value));
        remote();
        return structuredClone(records[k]);
      },
      results:()=>structuredClone([...events.values()].filter(r=>students.some(s=>s.id===r.studentId))),
      async result(event) {
        if (fault.result) throw Error('Simulated result rejection');
        if (role!=='student' || id!==event.studentId || !event.id) errors.push('Invalid student result');
        if (!events.has(event.id)) events.set(event.id,structuredClone({...event,module:'sheets',at:now}));
        remote();
        return structuredClone(events.get(event.id));
      }
    };
    const window = {confirm:()=>true};
    script.runInNewContext({
      DD:{register(name,value) { assert.equal(name,'sheets'); module=value; }},
      document,window,Date:class extends Date { static now() { return now; } },
      setInterval(fn,ms) { timers.set(fn,ms); return fn; }, clearInterval:fn=>timers.delete(fn)
    });
    const dispose=module.mount(root,api);
    function close() {
      if (closed) return;
      closed=true;
      dispose();
      assert.equal(handlers.size+timers.size,0);
      assert.ok(!watchers.has(listener));
    }
    t.after(close);
    function type(value) {
      const field=root.querySelector('#sh-value');
      assert.ok(field);
      document.activeElement=field;
      field.value=value;
      handlers.get('input')({target:field});
      return turn();
    }
    function stroke(y, x=60, end=300) {
      assert.match(root.innerHTML,/data-draw/);
      const svg={setPointerCapture(){},getBoundingClientRect:()=>({left:15,top:20,width:360,height:260})};
      const e={target:{closest:()=>svg},preventDefault(){},button:0,pointerId:8,clientX:15+x/2,clientY:20+y/2};
      handlers.get('pointerdown')(e);
      const last={...e,clientX:15+end/2};
      handlers.get('pointermove')(last);
      handlers.get('pointerup')({...last,type:'pointerup'});
      handlers.get('lostpointercapture')(last);
      return turn();
    }
    return { press,type,stroke,close,window,notices,fault,document,html:()=>root.innerHTML,
      enabled(action) {
        const b=root.querySelector('[data-act="'+action+'"]');
        return !!b && !b.hidden && !b.disabled;
      },
      tick() { for (const fn of timers.keys()) fn(); },
      async submit() { await handlers.get('submit')({preventDefault(){}}); await turn(); } };
  }
  return {tab,records,events,advance:ms=>now+=ms,page:(i=0,id='s1')=>records[id].pages[i]};
}

test('Grid opens all 12 sheets. Assistant stays in g1. Direct parent mount is read only',async t=>{
  const {tab,records}=room(t);
  const teacher=tab('t1'), helper=tab('a1','s4'), parent=tab('p1','s4');
  assert.equal((teacher.html().match(/class="sh-thumb"/g)||[]).length,4);
  assert.equal((helper.html().match(/class="sh-thumb"/g)||[]).length,3);
  assert.doesNotMatch(helper.html(),/data-open="s4"|Ученик 04/);
  assert.match(parent.html(),/Ученик 01/);
  assert.doesNotMatch(parent.html(),/Ученик 04|data-draw|data-answer|data-act="(?:preview|help|clear)"/);
  for (const s of pupils) for (const [i,title] of ['Скорость тележки','Разгон тележки','Путь при разгоне'].entries()) {
    await teacher.press(i,s.id);
    assert.ok(teacher.html().includes(s.name) && teacher.html().includes('<b>'+title+'</b>'));
    await teacher.press('grid');
    assert.equal(teacher.document.activeElement?.dataset.open,s.id);
    assert.equal(teacher.document.activeElement?.dataset.i,String(i));
  }
  assert.deepEqual(records,{});
});

test('SVG grid, simultaneous pen strokes, input focus, red eraser, clear and remount',async t=>{
  const {tab,page}=room(t);
  const s=tab('s1'), teacher=tab('t1','s1');
  await s.type('2,');
  const field=s.document.activeElement;
  assert.match(s.html(),/viewBox="0 0 720 520"[^]*M20 0v520[^]*M0 20h720/);
  await Promise.all([s.stroke(200),teacher.stroke(200)]);
  assert.equal(page().ink.length,1);
  assert.deepEqual(page().ink[0].p,[[60,200],[300,200]]);
  assert.equal(page().red.length,1);
  assert.match(s.html(),/stroke="#c72135"/);
  assert.match(teacher.html(),/stroke="#154cac"/);
  assert.equal(s.document.activeElement,field);
  assert.equal(field.value,'2,');
  await teacher.press('erase');
  await teacher.stroke(200,180,180);
  assert.deepEqual(page().red,[]);
  assert.equal(page().ink.length,1);
  await teacher.press('pen');
  await teacher.stroke(220);
  s.close();
  const again=tab('s1');
  assert.match(again.html(),/stroke="#154cac"[^]*stroke="#c72135"[^]*value="2,"/);
  again.window.confirm=()=>false;
  await again.press('clear');
  assert.equal(page().ink.length,1);
  again.window.confirm=()=>true;
  await again.press('clear');
  assert.deepEqual(page().ink,[]);
  assert.equal(page().red.length,1);
});

test('Help survives a task switch. Teacher opens and resolves the inactive request',async t=>{
  const {tab,page,advance}=room(t);
  const s=tab('s1'), teacher=tab('t1');
  await turn(); advance(12000);
  await s.press('help');
  const requested=page().help;
  assert.ok(requested);
  await s.press(1);
  const link=tab('a1','s1',0);
  assert.match(link.html(),/<b>Скорость тележки<\/b>/);
  assert.match(link.html(),/Ждёт помощи/);
  advance(65000); teacher.tick();
  assert.match(teacher.html(),/Просят помощи · 1[^]*Разгон тележки[^]*№1 · <strong[^>]*>Ждёт помощи [^]*>01:05</);
  await teacher.press(0,'s1');
  assert.match(teacher.html(),/>01:17<[^]*Ждёт помощи [^]*>01:05</);
  assert.equal(page().help,requested);
  await teacher.press('help');
  assert.equal(page().help,null);
  await teacher.press('grid');
  assert.match(teacher.html(),/Просят помощи · 0/);
});

test('Wall time includes absence and stops at first success. All physics answers emit stable events',async t=>{
  const {tab,page,events,advance}=room(t);
  let s=tab('s1');
  await s.type('3 м/с'); await s.submit();
  assert.match(s.html(),/Введите число/);
  assert.equal(events.size,0);
  advance(7000); s.tick();
  assert.match(s.html(),/>00:07</);
  await s.type('2'); await s.submit();
  s.close(); advance(60000);
  s=tab('s1');
  await s.type('3'); await Promise.all([s.submit(),s.submit()]);
  advance(90000); s.tick();
  assert.match(s.html(),/Решено[^]*>01:07<[^]*Попыток 2/);
  assert.equal(page().done-page().started,67000);
  assert.deepEqual(page().tries.map(a=>a.at-page().started),[7000,67000]);
  for (const [i,value] of [[1,'1,5'],[2,'25']]) {
    await s.press(i); await s.type(value); await s.submit();
    assert.ok(page(i).done);
  }
  assert.deepEqual([...events.keys()],[0,1,2].flatMap(i=>page(i).tries.map(a=>a.id)));
  assert.deepEqual([...events.values()].map(e=>[e.studentId,e.skill,e.correct,e.points]),
    [['s1',1,false,0],['s1',1,true,1],['s1',2,true,1],['s1',1,true,1]]);
});

function assertNoBoard(viewer) {
  assert.doesNotMatch(viewer.html(),/data-act="(?:board|stop|publish)"|Разбор для класса/);
}

function assertProjectionEnded(viewer) {
  assertNoBoard(viewer);
  assert.match(viewer.html(),/Показ завершён/);
  assert.doesNotMatch(viewer.html(),/Ученик 0|<svg|data-answer|data-review|data-open=/);
  assert.ok(viewer.enabled('back'));
}

test('Frozen g1 board exposes only group, task and geometry to g1. No g2 control or strokes',async t=>{
  const {tab,records}=room(t);
  const s=tab('s1'), teacher=tab('t1','s1'), peer=tab('s2'), other=tab('s4');
  const assertExcluded=viewer=>{
    assertNoBoard(viewer);
    assert.doesNotMatch(viewer.html(),/M60 (?:180|220|260|300)L|Ученик 01|пример/);
    assert.match(viewer.html(),/Ученик 04[^]*data-answer/);
  };
  await s.type('2'); await s.submit();
  await s.type('ответ <м> "пример"');
  assert.match(teacher.html(),/ответ &lt;м&gt; &quot;пример&quot;/);
  await s.press('help'); await s.stroke(180); await teacher.stroke(220);
  const snapshot={group:'g1',i:0,ink:[{p:[[60,180],[300,180]]}],red:[{p:[[60,220],[300,220]]}]};
  await teacher.press('preview');
  assert.match(teacher.html(),/Предпросмотр[^]*10 А/);
  assert.doesNotMatch(teacher.html(),/Ученик 01|пример|data-draw/);
  assert.equal(records.public,undefined);
  assertNoBoard(peer);
  assertExcluded(other);
  await s.stroke(260); await teacher.press('publish');
  assert.deepEqual(records.public.board,snapshot);
  assertExcluded(other);
  const late=tab('s4','s1');
  assertExcluded(late);
  await s.stroke(300);
  assert.deepEqual(records.public.board,snapshot);
  await peer.press('board');
  for (const viewer of [teacher,peer]) {
    assert.match(viewer.html(),/Разбор для класса/);
    assert.match(viewer.html(),/M60 180L300 180[^]*M60 220L300 220/);
    assert.doesNotMatch(viewer.html(),/Ученик 0|пример|data-draw|data-answer|data-review|M60 (260|300)/);
  }
  assert.doesNotMatch(peer.html(),/data-act="(?:stop|publish|preview)"/);
  for (const viewer of [other,late]) assertExcluded(viewer);
  await teacher.press('stop');
  assert.equal(records.public.board,null);
  for (const viewer of [other,late]) assertExcluded(viewer);
  assertNoBoard(peer);
  assert.doesNotMatch(peer.html(),/M60 (?:180|220|260|300)L/);
  assert.match(peer.html(),/Ученик 02[^]*data-answer/);
  assertProjectionEnded(teacher);
  await teacher.press('back');
  assert.match(teacher.html(),/Ученик 01[^]*пример/);
});

test('Replacing g1 with g2 retracts g1 without switching projectors or exposing g2 to parents',async t=>{
  const {tab,records}=room(t);
  const first=tab('t1','s2',1), next=tab('t1','s4',2);
  const peer=tab('s1'), helper=tab('a1'), parent=tab('p1'), other=tab('s4');
  await first.stroke(320); await first.press('preview'); await first.press('publish');
  for (const viewer of [peer,helper]) {
    await viewer.press('board');
    assert.match(viewer.html(),/M60 320L300 320/);
    assert.doesNotMatch(viewer.html(),/data-act="(?:stop|publish|preview)"/);
  }
  for (const viewer of [parent,other]) {
    assertNoBoard(viewer);
    assert.doesNotMatch(viewer.html(),/M60 320L/);
  }
  await next.stroke(360); await next.press('preview');
  assert.match(next.html(),/Предпросмотр[^]*10 Б/);
  await next.press('publish');
  assert.deepEqual(records.public.board,{group:'g2',i:2,ink:[],red:[{p:[[60,360],[300,360]]}]});
  for (const viewer of [first,helper]) assertProjectionEnded(viewer);
  for (const viewer of [peer,parent,tab('s3'),tab('a1')]) {
    assertNoBoard(viewer);
    assert.doesNotMatch(viewer.html(),/M60 360L/);
  }
  assert.match(peer.html(),/Ученик 01[^]*data-answer/);
  assert.doesNotMatch(peer.html(),/M60 320L/);
  await other.press('board');
  assert.match(other.html(),/Разбор для класса[^]*M60 360L300 360/);
  assert.doesNotMatch(other.html(),/M60 320L|Ученик 0|data-answer/);
  await next.press('stop');
  assert.equal(records.public.board,null);
  for (const viewer of [first,helper,next]) assertProjectionEnded(viewer);
  assertNoBoard(other);
  assert.match(other.html(),/Ученик 04[^]*data-answer/);
  assert.doesNotMatch(other.html(),/M60 (?:320|360)L/);
  await other.press(2);
  assert.match(other.html(),/M60 360L300 360/);
});

test('Undo reverses erasure without deleting the surviving stroke',async t=>{
  const {tab,page}=room(t);
  const s=tab('s1');
  await s.stroke(200); await s.stroke(260);
  const both=page().ink;
  await s.press('erase'); await s.stroke(260,180,180);
  assert.deepEqual(page().ink,[both[0]]);
  await s.press('undo');
  assert.deepEqual(page().ink,both);
});

test('Teacher undo preserves the later assistant annotation',async t=>{
  const {tab,page}=room(t);
  const teacher=tab('t1','s1'), helper=tab('a1','s1');
  await teacher.stroke(200); await helper.stroke(260);
  assert.equal(page().red.length,2);
  const second=page().red[1].id;
  await teacher.press('undo');
  assert.deepEqual(page().red.map(s=>s.id),[second]);
});

test('Failed ink commit keeps the unsaved stroke available for recovery',async t=>{
  const {tab,page}=room(t);
  const s=tab('s1');
  await turn();
  s.fault.write=true;
  await s.stroke(240);
  assert.equal(page().ink?.length??0,0);
  assert.ok(s.notices.length || /Не удалось/.test(s.html()));
  assert.match(s.html(),/M60 240L300 240/);
  assert.match(s.html(),/несохранённые изменения/);
  await s.press(1);
  assert.match(s.html(),/<b>Скорость тележки<\/b>/);
  s.fault.write=false;
  await s.press('retry');
  assert.equal(page().ink.length,1);
  assert.deepEqual(page().ink[0].p,[[60,240],[300,240]]);
  s.fault.write=true; await s.stroke(280);
  assert.match(s.html(),/M60 280L300 280/);
  s.close();
  const reopened=tab('s1'); await turn();
  assert.match(reopened.html(),/M60 240L300 240/);
  if (!reopened.html().includes('M60 280L300 280')) {
    t.diagnostic('Disposal before retry lost the second rejected stroke. The previously retried stroke survived.');
  }
});

test('A rejected result can be recovered after a solved sheet is reopened',async t=>{
  const {tab,page,events,advance}=room(t);
  const s=tab('s1');
  await s.type('3'); s.fault.result=true; await s.submit();
  assert.equal(events.size,0);
  assert.ok(s.notices.length);
  const attempt=page().tries[0];
  await s.press(2);
  s.close(); advance(45000);
  const again=tab('s1'); await turn();
  assert.match(again.html(),/<b>Путь при разгоне<\/b>/);
  assert.ok(page().done);
  assert.deepEqual(page().tries,[attempt]);
  assert.deepEqual([...events.keys()],[attempt.id]);
  assert.equal(events.get(attempt.id).skill,1);
  assert.equal(again.enabled('retry'),false);
  assert.equal(events.get(attempt.id).at-attempt.at,45000); // The host stamps delivery time.
  again.close();
  tab('s1'); await turn();
  assert.deepEqual([...events.keys()],[attempt.id]);
  assert.deepEqual(page().tries,[attempt]);
});

test('Staff resolution updates the help action while the answer field has focus',async t=>{
  const {tab,page}=room(t);
  const s=tab('s1'), teacher=tab('t1','s1');
  await s.press('help'); await s.type('2,');
  assert.match(s.html(),/Отменить просьбу/);
  await teacher.press('help');
  assert.equal(page().help,null);
  assert.equal(s.document.activeElement?.value,'2,');
  assert.doesNotMatch(s.html(),/Отменить просьбу/);
});

test('Simultaneous correct submissions from two mounts result in one credited attempt',async t=>{
  const {tab,page,events}=room(t);
  const first=tab('s1'), second=tab('s1');
  await Promise.all([first.type('3'),second.type('3')]);
  await Promise.all([first.submit(),second.submit()]);
  assert.equal(page().tries.length,1);
  assert.deepEqual([...events.keys()],[page().tries[0].id]);
  assert.equal(events.get(page().tries[0].id).points,1);
});

test('Retry in the same mount delivers the original event exactly once',async t=>{
  const {tab,page,events}=room(t);
  const s=tab('s1');
  await s.type('3'); s.fault.result=true; await s.submit();
  assert.ok(page().done && s.enabled('retry'));
  assert.equal(events.size,0);
  const attempt=page().tries[0];
  s.fault.result=false;
  await s.press('retry');
  assert.deepEqual(page().tries,[attempt]);
  assert.deepEqual([...events.keys()],[attempt.id]);
  assert.equal(s.enabled('retry'),false);
});

test('An undelivered result does not block a later stroke from surviving remount',async t=>{
  const {tab,page}=room(t);
  const s=tab('s1');
  await s.type('3'); s.fault.result=true; await s.submit();
  assert.ok(s.enabled('retry'));
  await s.stroke(240);
  assert.match(s.html(),/M60 240L300 240/);
  assert.equal(page().ink.length,1);
  s.close();
  const again=tab('s1'); await turn();
  assert.equal(page().ink.length,1);
  assert.match(again.html(),/M60 240L300 240/);
});

test('Failed publication preserves preview. Failed withdrawal leaves the snapshot live and retryable',async t=>{
  const {tab,records}=room(t);
  const teacher=tab('t1','s1'), viewer=tab('s2');
  await teacher.stroke(280); await teacher.press('preview');
  teacher.fault.write=true; await teacher.press('publish');
  assert.equal(records.public,undefined);
  assert.match(teacher.html(),/Предпросмотр/);
  assert.equal(viewer.enabled('board'),false);
  teacher.fault.write=false; await teacher.press('publish');
  await viewer.press('board');
  teacher.fault.write=true; await teacher.press('stop');
  assert.ok(records.public.board);
  assert.match(viewer.html(),/M60 280L300 280/);
  assert.equal(teacher.notices.length,2);
  teacher.fault.write=false; await teacher.press('stop');
  assert.equal(records.public.board,null);
  assert.doesNotMatch(viewer.html(),/M60 280L300 280/);
});
