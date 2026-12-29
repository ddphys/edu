'use strict';
// Offline API/DOM harness. Run with node --test exam/tests.cjs
const assert = require('node:assert/strict');
const test = require('node:test');
const crypto = require('node:crypto');
let mount;
global.DD = {register(id, module) { assert.equal(id,'exam'); mount=module.mount; }};
require('./app.js');
delete global.DD;
const clone = structuredClone;
const settle = () => new Promise(resolve=>setImmediate(resolve));
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
function fixture(t,session) {
  let now=1800000000000;
  const timers = new Set(), listeners = new Set(), db = {}, events=new Map(), routes=[];
  t.mock.method(Date,'now',()=>now);
  t.mock.method(global,'setInterval',fn=>{timers.add(fn); return fn;});
  t.mock.method(global,'clearInterval',fn=>timers.delete(fn));
  function open(role='student', params={}) {
    const nodes={}, handlers={};
    let markup='';
    const root={
      set innerHTML(html){markup=html; for (const key of Object.keys(nodes)) delete nodes[key];},
      get innerHTML(){return markup;},
      querySelector(s){
        if(!markup.includes(s.slice(1,-1)))return null;
        return nodes[s] ||= {
          textContent:'',innerHTML:'',value:'',focus(){},setAttribute(k,v){this[k]=v;},
          setRangeText(text,a,b){
            this.value=this.value.slice(0,a)+text+this.value.slice(b);
            this.selectionStart=this.selectionEnd=a+text.length;
          }
        };
      },
      addEventListener(n,f){handlers[n]=f;},
      removeEventListener(n,f){assert.equal(handlers[n],f);delete handlers[n];}
    };
    const api={
      user:{id:role==='student'?'s1':'t1',role},students:[{id:'s1',name:'Ученик <1>'}],studentId:'s1',params,
      esc, uid:crypto.randomUUID, toast:()=>{}, go:(...args)=>routes.push(args),
      results:()=>Array.from(events.values()),
      get(k,f){
        assert.notEqual(role,'assistant');
        if(role==='parent')assert(!k.startsWith('private:'));
        if(role==='student')assert(!k.startsWith('home:'));
        return clone(db[k]??f);
      },
      async batch(changes){
        const next=clone(db);
        for(const [k,fn] of changes){
          assert(k==='s1'||k==='private:s1'||k==='home:s1');
          assert(role==='teacher'||(role==='student'&&!k.startsWith('home:')));
          next[k]=clone(fn(next[k]));
        }
        Object.assign(db,next);
      },
      async update(k,fn){await api.batch([[k,fn]]);return clone(db[k]);},
      async result(e){
        assert.equal(e.studentId,'s1');
        assert(e.skill>=1&&e.skill<=25);
        if(!events.has(e.id))events.set(e.id,clone(e));
      },
      watch(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
    };
    if(session)Object.assign(api,session(role));
    const dispose=mount(root,api);
    return {
      root,api,el:s=>root.querySelector(s),
      close(){dispose();assert.deepEqual(Object.keys(handlers),[]);},
      async click(ex,val=''){
        const rendered=markup+Object.values(nodes).map(n=>n.innerHTML).join('');
        assert(rendered.includes('data-ex="'+ex+'"'),ex);
        handlers.click({target:{closest:()=>({dataset:{ex,val:String(val)}})}});
        await settle();
      },
      type(v,i=0){
        const field=i===null?'[data-text]':'[data-answer]';
        const target=root.querySelector(field);
        assert(target,field);
        Object.assign(target,{value:v,selectionStart:v.length,selectionEnd:v.length,
          dataset:i===null?{}:{answer:String(i)},matches:s=>s.split(',').includes(field)});
        handlers.input({target});
      },
      async attach(file) {
        const field=root.querySelector('[data-file]');assert(field);
        Object.assign(field,{files:[file],matches:s=>s==='[data-file]'});
        handlers.change({target:field});await settle();
      },
      async submit(){await this.click('finishAsk');await this.click('finish');}
    };
  }
  return {open,db,events,routes,listeners,timers,async tick(ms){now+=ms;for(const fn of timers)fn();await settle();}};
}
test('diagnostics, partial answers, unsafe text, feedback and plan',async t=>{
  const f=fixture(t), u=f.open();
  await u.click('test');
  u.type('18');await u.click('jump',1);
  u.type('<script>',1);await u.submit();
  assert.equal(f.events.size,5);
  assert.equal([...f.events.values()].filter(e=>e.correct).length,1);
  assert(!u.root.innerHTML.includes('<script>'));
  assert.match(u.root.innerHTML,/Личный план/);
  await u.click('study',7);
  assert.deepEqual(f.routes,[['study',{skill:7}]]);
  u.close();assert.equal(f.listeners.size+f.timers.size,0);
});
test('numbered drill accepts decimal comma and links the correct skill',async t=>{
  const f=fixture(t), u=f.open('student',{skill:18});
  await u.click('drill');u.type('1,50');await u.submit();
  assert.equal(f.events.size,1);
  const [e]=f.events.values();assert.equal(e.skill,18);assert.equal(e.correct,true);
  u.close();
});
test('exam reload preserves deadline, private work, auto-submit and teacher-only grade',async t=>{
  const f=fixture(t), first=f.open();
  await first.click('exam');first.type('2,5');await first.click('jump',10);first.type('<img onerror=bad>',null);await settle();
  const end=f.db.s1.runs[0].end;
  first.close();await f.tick(60000);
  const u=f.open();assert.equal(end,f.db.s1.runs[0].end);
  assert.match(u.root.innerHTML,/19:00/);assert(!u.root.innerHTML.includes('<img onerror'));
  await f.tick(19*60000+10);
  const r=f.db.s1.runs[0];
  assert.equal(r.done,end);assert.equal(f.events.size,10);assert.equal(r.answers[0],'2,5');
  u.close();
  const teacher=f.open('teacher');
  await teacher.click('open',r.id);
  teacher.el('[data-score]').value='2';teacher.el('[data-comment]').value='Проверьте путь';
  await teacher.click('score');
  assert.equal(f.db['home:s1'].grades[r.id].score,2);assert.equal(f.events.size,11);
  teacher.close();
  const family=f.open('parent');await family.click('open',r.id);
  assert(!family.root.innerHTML.includes('onerror'));assert.match(family.root.innerHTML,/Проверьте путь/);
  family.close();
  const assistant=f.open('assistant');assert(!assistant.root.innerHTML.includes('data-ex'));assistant.close();
});

test('map, guidance, answer pad, alternation, and old mistakes after a successful retry',async t=>{
  const f=fixture(t), u=f.open('student',{skill:18});
  assert.equal((u.root.innerHTML.match(/data-ex="pick"/g)||[]).length,25);
  assert.match(u.root.innerHTML,/Разобрать по шагам/);
  await u.click('drill');
  assert.match(u.root.innerHTML,/№ 18 · Закон Ома/);
  u.type('1');
  await u.click('key',',');
  assert.equal(f.db.s1.runs[0].answers[0],'1,');
  await u.click('key','⌫');
  await u.submit();
  const old=f.db.s1.runs[0].id;
  assert.equal([...f.events.values()][0].correct,false);
  await f.tick(500);
  await u.click('again',18);assert.match(u.root.innerHTML,/9 В через резистор 12 Ом/);
  u.type('3');await u.click('key','/');u.type('3/4');await u.submit();
  assert.equal([...f.events.values()][1].correct,true);
  await u.click('back');await u.click('open',old);
  assert.match(u.root.innerHTML,/Исправлено/);assert.match(u.root.innerHTML,/12\/8 = 1,5/);
  assert.equal(f.events.size,2);u.close();
});

test('invalid numeric syntax cannot score and a square root can',async t=>{
  const f=fixture(t), u=f.open();
  await u.click('test');
  for(const [i,text] of ['√324','09e0','2/0','-1,5','4 дптр'].entries()){
    if(i)await u.click('jump',i);
    u.type(text,i);
  }
  await u.click('finishAsk');
  assert.match(u.root.innerHTML,/формат/);
  await u.click('cancel');assert.equal(f.db.s1.runs[0].done,0);
  await u.submit();assert.deepEqual([...f.events.values()].map(x=>x.correct),[true,false,false,false,false]);
  u.close();
});

test('expired while closed, rejected batch locks UI, retries only the original run',async t=>{
  const f=fixture(t), first=f.open();
  await first.click('exam');first.type('2,5');await settle();first.close();
  const end=f.db.s1.runs[0].end;
  await f.tick(20*60000+2000);
  const later=f.open(), batch=later.api.batch;
  later.api.batch=async()=>{throw Error('disk');};
  assert(!later.el('[data-answer]'));
  await settle();assert.equal(f.events.size,0);
  assert.match(later.el('[data-error]').innerHTML,/Повторить сдачу/);
  assert(!later.el('[data-text]'));assert(!later.el('[data-answer]'));
  later.api.batch=batch;await later.click('expire');
  assert.equal(f.db.s1.runs.length,1);
  assert.equal(f.db.s1.runs[0].done,end);assert.equal(f.events.size,10);
  assert.equal(f.db['private:s1'].replies[f.db.s1.runs[0].id].locked,true);
  later.close();
});

test('failed edits remain in place and only the newest value is retried',async t=>{
  const f=fixture(t), u=f.open();
  await u.click('test');u.type('1');await settle();
  const update=u.api.update;
  u.api.update=async()=>{throw Error('io');};
  u.type('15');u.type('18');await u.click('finishAsk');
  assert.equal(u.el('[data-answer]').value,'18');
  assert.match(u.el('[data-save]').innerHTML,/Повторить сохранение/);
  assert(!u.root.innerHTML.includes('data-ex="finish"'));
  u.api.update=update;await u.click('retry');
  assert.equal(f.db.s1.runs[0].answers[0],'18');
  await u.submit();assert.equal([...f.events.values()][0].correct,true);
  u.close();
});

test('partial result delivery repairs on next mount, without duplicate events',async t=>{
  const f=fixture(t), u=f.open();
  const send=u.api.result;
  u.api.result=e=>f.events.size===2?Promise.reject(Error('io')):send(e);
  await u.click('test');await u.submit();
  assert.equal(f.events.size,2);assert.match(u.el('[data-error]').textContent,/карту навыков/);
  u.close();const restored=f.open();await settle();
  assert.equal(f.events.size,5);
  restored.close();const again=f.open();await settle();assert.equal(f.events.size,5);again.close();
});

test('two markers, teacher grade conflict and an incomplete written score',async t=>{
  const f=fixture(t), u=f.open();
  await u.click('exam');u.type('2,5');await u.click('jump',1);u.type('6',1);await u.submit();
  const id=f.db.s1.runs[0].id;
  const a=f.open('teacher'), b=f.open('teacher');
  await a.click('open',id);await b.click('open',id);
  await a.click('score');assert.match(a.el('[data-error]').textContent,/от 0 до 3/);
  a.el('[data-score]').value='1';a.el('[data-comment]').value='<i>Проверьте путь</i>';
  b.el('[data-score]').value='3';
  await a.click('score');await b.click('score');
  assert.equal(f.db['home:s1'].grades[id].score,1);
  assert.equal(f.db.s1.grades[id].score,1);
  assert.equal(f.events.size,11);assert.equal([...f.events.values()].at(-1).correct,false);
  for(const notify of f.listeners)notify();
  assert.match(u.root.innerHTML,/&lt;i&gt;Проверьте путь/);
  assert.match(u.root.innerHTML,/Всего · 3 из 13/);
  assert.equal((u.root.innerHTML.match(/data-ex="again" data-val="3"/g)||[]).length,1);
  a.close();b.close();u.close();
});

test('private photo validation, replacement, removal and restricted viewers',async t=>{
  const f=fixture(t), u=f.open();
  global.FileReader=class {readAsDataURL(file){this.result=file.url;this.onload();}};
  global.Image=class {async decode(){if(this.src.endsWith('ZmFpbA=='))throw Error('corrupt');}};
  t.after(()=>{delete global.FileReader;delete global.Image;});
  await u.click('exam');await u.click('jump',10);
  const id=f.db.s1.runs[0].id;
  const file={size:8,type:'image/png',url:'data:image/png;base64,YWJj'};
  for(const bad of [{...file,type:'image/svg+xml'},{...file,size:1100001},{...file,url:'javascript:alert(1)'},{...file,url:'data:image/png;base64,ZmFpbA=='}]){
    await u.attach(bad);
    assert.match(u.el('[data-error]').textContent,/Не удалось открыть фото/);
    assert(!f.db['private:s1']?.replies?.[id]?.photo);
  }
  await u.attach(file);assert.equal(f.db['private:s1'].replies[id].photo,file.url);
  await u.click('clear');assert(!f.db['private:s1'].replies[id].photo);
  await u.attach(file);
  await u.attach({...file,url:'data:image/png;base64,ZGVm'});
  await u.submit();
  const teacher=f.open('teacher');await teacher.click('open',id);assert.match(teacher.root.innerHTML,/base64,ZGVm/);
  const parent=f.open('parent');await parent.click('open',id);assert(!parent.root.innerHTML.includes('base64'));
  assert(!JSON.stringify([f.db.s1,...f.events.values()]).includes('base64'));
  parent.close();teacher.close();u.close();
});

test('two editors of one answer retain both drafts until a deliberate choice',async t=>{
  const f=fixture(t), a=f.open();
  await a.click('test');
  const b=f.open();
  a.type('18');await settle();
  b.type('15');await settle();
  assert.equal(f.db.s1.runs[0].answers[0],'18');
  assert.equal(b.el('[data-answer]').value,'15');
  assert.match(b.el('[data-save]').innerHTML,/другой вкладке/);
  await b.click('jump',1);
  assert.equal(f.db.s1.runs[0].position,0);
  await b.click('acceptRemote');
  assert.match(b.root.innerHTML,/value="18"/);
  b.type('1');await settle();a.type('17');await settle();
  assert.equal(f.db.s1.runs[0].answers[0],'1');
  await a.click('keepLocal');
  assert.equal(f.db.s1.runs[0].answers[0],'17');
  a.close();b.close();
});

test('changes after confirmation require a fresh review, repeated submit emits one event per answer',async t=>{
  const f=fixture(t), a=f.open();
  await a.click('test');
  const b=f.open();
  await a.click('finishAsk');
  b.type('18');await settle();
  await a.click('finish');
  assert.equal(f.db.s1.runs[0].done,0);assert.equal(f.events.size,0);
  assert.match(a.el('[data-error]').textContent,/другой вкладке/);
  await a.click('finishAsk');await b.click('finishAsk');
  await Promise.all([a.click('finish'),b.click('finish')]);
  assert.equal(f.events.size,5);
  assert.equal([...f.events.values()].filter(e=>e.correct).length,1);
  a.close();b.close();
});

// Run the actual module and database API with the built-in demo seed in disposable memory.
async function classroom() {
  const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
  const users=[
    {role:'student',group:'g1',id:'s1',name:'Ира'},{role:'student',group:'g2',id:'s4',name:'Олег'},
    {role:'parent',child:'s1',id:'p1'},{role:'teacher',id:'t1'}
  ];
  const rows=new Map();
  const database={
    createObjectStore(){return {add(row){rows.set(row.id,clone(row));}};},
    transaction(){
      const requests=[], writes=new Map();
      let aborted=false;
      function request(fn){
        const req={};
        requests.push(()=>{req.result=clone(fn());req.onsuccess?.();});
        return req;
      }
      const store={
        get:key=>request(()=>rows.get(key)),
        getAll:()=>request(()=>[...rows.values()]),
        put:row=>writes.set(row.id,clone(row))
      };
      const tx={objectStore:()=>store,abort(){aborted=true;}};
      queueMicrotask(()=>{
        for(const next of requests){if(aborted)break;next();}
        if(aborted)return tx.onabort();
        for(const [key,row] of writes)rows.set(key,row);
        tx.oncomplete();
      });
      return tx;
    }
  };
  const context=vm.createContext({
    crypto,structuredClone,window:{addEventListener(){}},
    indexedDB:{open(){
      const req={result:database};
      queueMicrotask(()=>{
        if(!rows.size)req.onupgradeneeded?.();
        req.onsuccess();
      });
      return req;
    }}
  });
  const source=readFileSync(join(__dirname,'..','database.js'),'utf8');
  new vm.Script(source,{filename:'database.js'}).runInContext(context);
  const catalog=JSON.parse(readFileSync(join(__dirname,'..','departments.json'),'utf8').replace(/^\uFEFF/,''));
  async function open(){
    const layer=context.databaseLayer(catalog,users,()=>{},e=>assert.fail(e));
    await layer.start();
    return role=>layer.api(users.find(u=>u.role===role||u.id===role),'exam');
  }
  return {open};
}

test('actual storage API, default consent seed, atomic grade and student/parent projections',async t=>{
  const demo=await classroom(), session=await demo.open();
  const blocked=session('s4');
  await assert.rejects(blocked.update('s4',()=>({runs:[]})));
  assert.equal(blocked.get('s4'),undefined);
  const f=fixture(t,session), u=f.open();
  await u.click('exam');u.type('5/2');
  await u.click('jump',10);u.type('Работа ученика',null);
  await u.submit();
  const r=u.api.get('s1').runs[0];assert.equal(u.api.results().length,10);
  const a=f.open('teacher');await a.click('open',r.id);
  a.el('[data-score]').value='3';a.el('[data-comment]').value='Зачтено';await a.click('score');
  const p=f.open('parent');await p.click('open',r.id);
  assert.match(p.root.innerHTML,/Зачтено/);assert(!p.root.innerHTML.includes('Работа ученика'));
  assert.equal(p.api.get('private:s1'),undefined);
  assert.equal(a.api.get('home:s1').grades[r.id].score,3);
  assert.equal(u.api.get('home:s1'),undefined);
  assert.equal(u.api.get('s1').grades[r.id].score,3);
  assert.equal(u.api.results().length,11);
  u.close();p.close();a.close();
});

test('two independent caches race on the same draft and on the same submission',async t=>{
  const demo=await classroom();
  let source=await demo.open();const f=fixture(t,role=>source(role)), a=f.open();
  await a.click('test');source=await demo.open();const b=f.open();
  a.type('18');await settle();b.type('16');await settle();
  assert.equal(b.api.get('s1').runs[0].answers[0],'18');
  assert.match(b.el('[data-save]').innerHTML,/другой вкладке/);
  await b.click('acceptRemote');
  await Promise.all([a.submit(),b.submit()]);
  const inspect=await demo.open();
  assert.equal(inspect('s1').results().length,5);
  assert.equal(inspect('s1').results().filter(e=>e.correct).length,1);
  assert.equal(inspect('s1').get('s1').runs.length,1);
  a.close();b.close();
});

test('deadline during a grid navigation commit cannot strand a locked attempt',async t=>{
  const f=fixture(t), u=f.open();
  await u.click('exam');
  const update=u.api.update;
  u.api.update=async(...args)=>{
    const value=await update(...args);
    await f.tick(1200001);
    return value;
  };
  await u.click('jump',1);await settle();await settle();
  assert(!u.el('[data-answer]'));
  assert.equal(f.db.s1.runs[0].done,f.db.s1.runs[0].end);
  assert.equal(f.events.size,10);
  u.close();
});
