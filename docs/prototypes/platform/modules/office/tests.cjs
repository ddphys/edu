'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
let office;
const src = fs.readFileSync(path.join(__dirname, 'app.js'),'utf8');
const context = {
  DD:{register(name, spec) { assert.equal(name,'office'); office = spec; }},
  FormData:class { constructor(el) { this.get = key => el.fields[key]; } }, URL
};
vm.runInNewContext(src, context);
const tick = () => new Promise(resolve => setImmediate(resolve));
const groups = [{id:'g1',name:'Физика 8'},{id:'g2',name:'Физика 9'}];
const roster = [1,2,3,4].map(i=>({ id:'s'+i, name:'Ученик '+i, group:i===4?'g2':'g1' }));
const copy = x => JSON.parse(JSON.stringify(x));
function fixture() {
  let sequence=0;
  const db={}, tabs=new Set();
  function open(id='t1',params={}) {
    const teacher=id==='t1', parent=id==='p1', assistant=id==='a1';
    const sid=teacher||parent||assistant?'s1':id;
    const students=roster.filter(p=>teacher||(assistant?p.group==='g1':p.id===sid));
    const events={}, notice={}, calls=[], files=[], messages=[];
    const root={
      addEventListener:(k,fn)=>events[k]=fn,
      removeEventListener:(k,fn)=>{assert.equal(fn,events[k]);delete events[k];},
      querySelector:s=>s==='[data-notice]'?notice:null, contains:()=>true,
      ownerDocument:{createElement:()=>({click(){files.push(decodeURIComponent(this.href.split(',')[1]));}})}
    };
    const api={
      user:{id,role:teacher?'teacher':assistant?'assistant':parent?'parent':'student',child:parent?'s1':null},
      students, groups:groups.filter(g=>students.some(p=>p.group===g.id)), studentId:sid,params,
      today:()=> '2028-02-23', uid:()=>String(++sequence).padStart(9,'0')+'-a321',
      esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
      get(k,f) {
        assert.ok(teacher||k==='public'||(!assistant&&(k===sid||k===(parent?'home:':'private:')+sid)),id+' read '+k);
        return copy(db[k]??f);
      },
      read:(m,k,f)=>copy(db[m+'/'+k]??f),
      async update(k,fn){await api.batch([[k,fn]]);return copy(db[k]);},
      async batch(entries) {
        const stage=copy(db);
        for(const [k,fn] of entries) {
          assert.ok(teacher||(!parent&&!assistant&&(k===id||k==='private:'+id)),id+' write '+k);
          stage[k]=copy(fn(stage[k]));
        }
        Object.assign(db,stage);
        for(const tab of tabs) if(tab!==api) tab.callback();
      },
      watch(fn){api.callback=fn; tabs.add(api);return ()=>tabs.delete(api);},
      toast(s){messages.push(s);}, go(...args){calls.push(args);}
    };
    const dispose=office.mount(root,api);
    async function click(action,key='',fields={}) {
      const target={dataset:{do:action,key,...fields}, closest(){return this;}};
      events.click({target});await tick();
    }
    async function submit(kind,fields,key='') {
      events.submit({preventDefault(){},target:{fields,dataset:{kind,key}}});await tick();
    }
    return {root,click,submit,calls,files,api,messages,events,notice,dispose};
  }
  return {db,open,tabs};
}
test('calendar and attendance update only the right records',async()=>{
  const {db,open,tabs}=fixture();
  const t=open(), s=open('s1'), parent=open('p1'), assistant=open('a1');
  await t.click('examples');
  assert.equal(db.public.lessons.length,4);
  assert.match(s.root.innerHTML,/Сложение сил/);
  assert.doesNotMatch(assistant.root.innerHTML,/Закон Гука/);
  const lesson=db.public.lessons[0].id;
  await t.click('focus',lesson);
  await t.click('mark','s1',{lesson,mark:'absent'});
  assert.equal(db['home:s1'].attendance[lesson],'absent');
  for(const tab of [s,parent]) {
    await tab.click('section','missed');assert.match(tab.root.innerHTML,/Сложение сил/);
  }
  await t.click('cancel',lesson);
  assert.doesNotMatch(s.root.innerHTML,/Сложение сил/);
  for(const tab of [t,s,parent,assistant]) { tab.dispose(); assert.deepEqual(tab.events,{}); }
  assert.equal(tabs.size,0);
});
test('CSV quotes, duplicates and one-time invite',async()=>{
  const {db,open}=fixture(),t=open();
  await t.click('section','roster');
  await t.submit('import',{csv:'Имя;Группа\r\n"Аня ""М""";"Класс; 8"\r\n"Аня ""М""";"Класс; 8"'});
  assert.equal(db.staff,undefined);
  assert.match(t.root.innerHTML,/Повторов · 1/);
  await t.click('import-now');
  assert.equal(db.staff.pupils.length,1);
  const pupil=db.staff.pupils[0];
  assert.equal(pupil.name,'Аня "М"');
  await t.click('export');assert.match(t.files[0],/"Аня ""М""";"Класс; 8"/);
  await t.click('invite',pupil.id);
  const code=db.staff.codes[0].code;
  await t.submit('redeem',{code});
  assert.equal(db.staff.codes[0].used,true);
  await t.submit('redeem',{code});
  assert.match(t.notice.textContent,/использован/);
});
test('one winner per slot',async()=>{
  const {db,open}=fixture(), t=open(), a=open('s1'), b=open('s2');
  await t.submit('slot',{start:'2028-02-29T15:00'});
  const slot=db.public.slots[0].id;
  await a.click('request',slot);await a.click('request',slot);await b.click('request',slot);
  assert.equal(db.s1.requests.length,1);
  await t.click('confirm',slot,{pupil:'s2'});
  await t.click('confirm',slot,{pupil:'s1'});
  assert.equal(db.staff.bookings[slot],'s2');
  assert.equal(db.s1.confirmed,undefined);
  assert.deepEqual(db['home:s2'].confirmed,[slot]);
  assert.doesNotMatch(JSON.stringify(db.public),/s[12]/);
});

function version(x) {
  return encodeURIComponent(JSON.stringify([x.title,x.group,x.start,x.url,x.cancelled,x.skill,x.taskId,x.previous,x.rev])).replaceAll("'",'%27');
}
const lessonData = {group:'g1',start:'2028-02-29T15:45',title:'Сила упругости',url:'https://example.invalid/record',skill:'4',task:'spring'};
const seedTasks = db => { db['work/public']={ tasks:[{id:'spring',group:'g1',title:'Удлинение пружины'}] }; };
test('lesson edits preserve identity, reject stale overwrites, escape values and handle the full fortnight',async()=>{
  const {db,open}=fixture();seedTasks(db);
  const t=open();
  await t.submit('lesson',{...lessonData,title:'Пружина <svg onload="x">',start:'2028-03-07T23:59'});
  const old=db.public.lessons[0];
  assert.match(t.root.innerHTML,/Пружина &lt;svg/);
  assert.doesNotMatch(t.root.innerHTML,/<svg/);
  assert.equal(t.root.innerHTML.match(/data-do="day"/g).length,14);
  const s=open('s1',{lessonId:old.id});
  assert.match(s.root.innerHTML,/data-record/);
  const before=version(old);
  await t.submit('lesson',{...lessonData,before},old.id);
  assert.equal(db.public.lessons.length,1);
  const moved=db.public.lessons[0];
  assert.equal(moved.previous,old.start);
  assert.equal(moved.id,old.id);
  assert.equal(moved.skill,4);assert.equal(moved.taskId,'spring');
  await t.submit('lesson',{...lessonData,start:'2028-03-01T18:30',before},old.id);
  assert.deepEqual(db.public.lessons[0],moved);
  await t.click('cancel',old.id,{before});
  assert.equal(db.public.lessons[0].cancelled,false);
  await t.click('cancel',old.id,{before:version(moved)});
  assert.equal(db.public.lessons[0].cancelled,true);
  const reopened=open('s1',{lessonId:old.id});
  assert.match(reopened.root.innerHTML,/Отменён/);
  assert.doesNotMatch(reopened.root.innerHTML,/data-record/);
});
test('bound work, correct pupil and study deep links, submission, revision and history',async()=>{
  const {db,open}=fixture();seedTasks(db);
  const t=open(),p=open('s2'),other=open('s1');
  await t.submit('lesson',lessonData);
  const lesson=db.public.lessons[0].id;
  await t.click('mark','s2',{lesson,mark:'absent'});
  await t.click('section','missed');
  await t.click('work',lesson,{pupil:'s2'});
  assert.deepEqual(copy(t.calls.pop()),['work',{studentId:'s2',taskId:'spring'}]);
  await p.click('section','missed');
  assert.match(p.root.innerHTML,/Домашняя работа · Удлинение пружины/);
  await p.click('study',lesson);
  assert.deepEqual(copy(p.calls.pop()),['study',{skill:4}]);
  await p.click('absent',lesson);
  assert.deepEqual(copy(p.calls.pop()),['inbox',{studentId:'s2',lessonId:lesson,topic:'absence'}]);
  await other.click('section','missed');assert.match(other.root.innerHTML,/Пропусков нет/);
  db['work/s2']={papers:{spring:[{}]}};
  p.api.callback();
  assert.doesNotMatch(p.root.innerHTML,/data-do="work"/);
  assert.match(p.root.innerHTML,/Работа сдана/);
  db['work/s2'].papers.spring[0].review={redo:true};
  p.api.callback();assert.match(p.root.innerHTML,/data-do="work"/);
  assert.equal(db['home:s2'].attendance[lesson],'absent');
});
test('no partial writes on invalid dates, credentials, non-web recordings, wrong task or wrong group',async()=>{
  const {db,open}=fixture();seedTasks(db);
  const t=open();
  for(const overrides of [{url:'file:///a'}, {url:'https://user:pwd@host/'},{url:'javascript:alert(1)'},
      {url:'https:relative'}, {start:'2028-02-30T12:00'}, {start:'2028-02-29T25:00'}, {group:'g2'}, {skill:'26'}]) {
    await t.submit('lesson',{...lessonData,...overrides});
    assert.equal(db.public,undefined);
  }
  await t.submit('lesson',lessonData);
  await t.submit('slot',{start:lessonData.start});
  assert.equal(db.public.slots.length,0);
  await t.click('mark','s4',{lesson:db.public.lessons[0].id,mark:'present'});
  assert.equal(db['home:s4'],undefined);
});
test('past consultation times, missing requests and failed confirmations leave no winner',async()=>{
  const {db,open}=fixture(),t=open(),s=open('s1');
  await t.submit('slot',{start:'2028-02-22T17:00'});
  assert.equal(db.public,undefined);
  await t.submit('slot',{start:'2028-02-25T17:00'});
  const key=db.public.slots[0].id;
  await t.click('confirm',key,{pupil:'s2'});
  assert.equal(db.public.slots[0].booked,undefined);assert.equal(db.staff,undefined);
  await s.click('request',key);
  t.api.today=()=> '2028-03-01';
  await t.click('confirm',key,{pupil:'s1'});
  assert.equal(db.staff,undefined);assert.equal(db.s1.confirmed,undefined);
  s.api.today=t.api.today;
  await s.click('section','consultations');
  assert.doesNotMatch(s.root.innerHTML,/data-do="request"/);
});
test('invitations are scoped to the intended pupil, replaced, consumed once and revoked on archive',async()=>{
  const {db,open}=fixture(), t=open(), a=open('s1'), b=open('s2'), p=open('p1');
  await t.click('invite','s1');
  const revoked=db['private:s1'].invite.code;
  await t.click('invite','s1');
  const code=db['private:s1'].invite.code;
  assert.notEqual(revoked,code);
  await b.submit('redeem',{code});
  await p.submit('redeem',{code});
  await a.submit('redeem',{code:revoked});
  assert.equal(db['private:s1'].invite.used,false);
  await Promise.all([a.submit('redeem',{code:code.toLowerCase()}),t.submit('redeem',{code})]);
  assert.equal(db['private:s1'].invite.used,true);
  assert.equal([a,t].filter(x=>x.notice.textContent.includes('использован')).length,1);
  await t.click('invite','s1');
  const lost=db['private:s1'].invite.code;
  await t.click('archive','s1');await t.click('archive','s1');
  await a.submit('redeem',{code:lost});
  assert.equal(db['private:s1'].invite,null);assert.equal(db.public,undefined);
});
test('CSV file preview, self-contained active export, archived data, editing and malformed input',async()=>{
  const {db,open}=fixture(),t=open();
  await t.click('section','roster');
  const csv='\ufeffИмя,Группа\r\n"=2+3","Физика, 9"\r\nТимур,Физика 8';
  await t.submit('import',{file:{name:'ученики.csv',size:Buffer.byteLength(csv),text:async()=>csv}});
  assert.equal(db.staff,undefined);await t.click('import-now');
  const [first,second]=db.staff.pupils;
  const group=db.staff.groups[0];
  await t.submit('rename',{name:'Физика 9'},group.id);
  assert.match(t.notice.textContent,/уже существует/);
  await t.submit('rename',{name:'Физика 9А'},group.id);
  await t.submit('edit',{name:'Тимур М.',group:group.id},second.id);
  assert.equal(db.staff.pupils[1].group,group.id);
  await t.click('invite',first.id);await t.click('archive',second.id);
  await t.click('export');
  assert.match(t.files[0],/"'=2\+3";"Физика 9А"/);
  assert.doesNotMatch(t.files[0],/Тимур/);
  assert.ok(!t.files[0].includes(db.staff.codes[0].code));
  const saved=copy(db.staff);
  for(const bad of ['Имя;Группа\nМаша;Класс\nМихаил;', 'Имя;Группа\n"А;Г', 'Имя;Группа\nА;Г;Л','Имя;Группа\n'+'А;Г\n'.repeat(501)]) {
    await t.submit('import',{csv:bad});
    await t.click('import-now');assert.deepEqual(db.staff,saved);
  }
});
test('restricted views cannot escalate via actions, and writes surface failures without navigation',async()=>{
  const {db,open}=fixture(),s=open('s1'),t=open();
  await s.click('section','roster');
  assert.doesNotMatch(s.root.innerHTML,/data-kind="import"/);
  await s.click('examples');assert.equal(db.public,undefined);
  t.api.update=async()=>{throw new Error('Хранилище недоступно');};
  await t.click('examples');assert.match(t.notice.textContent,/Хранилище недоступно/);
  assert.equal(db.public,undefined);
});

test('stale roster edits, group changes and attendance cannot silently overwrite a newer value', async()=>{
  const {db,open}=fixture(), t=open();
  await t.click('section','roster');
  await t.submit('group',{name:'Механика'});
  const g=db.staff.groups[0];
  const rev=x=>encodeURIComponent(JSON.stringify([x.name,x.group,!!x.archived]));
  await t.submit('pupil',{name:'Таня',group:g.id});
  const p=db.staff.pupils[0];
  await t.submit('edit',{name:'Татьяна',group:g.id,before:rev(p)},p.id);
  await t.submit('edit',{name:'Таня И.',group:g.id,before:rev(p)},p.id);
  assert.equal(db.staff.pupils[0].name,'Татьяна');
  await t.submit('rename',{name:'Динамика',before:rev(g)},g.id);
  await t.submit('rename',{name:'Кинематика',before:rev(g)},g.id);
  assert.equal(db.staff.groups[0].name,'Динамика');
  await t.click('examples');
  const lesson=db.public.lessons[0].id;
  await t.click('mark','s1',{lesson,mark:'present',prior:'clear'});
  await t.click('mark','s1',{lesson,mark:'absent',prior:'clear'});
  assert.equal(db['home:s1'].attendance[lesson],'present');
  assert.equal(db['private:s1'].attendance[lesson],'present');
});
test('remote rendering keeps a blurred form node and an unrelated save preserves the draft',async()=>{
  const {open}=fixture(), t=open();
  const form={dataset:{kind:'lesson',key:''},title:'Мой черновик'};
  let restored=null;
  const pane={
    contains:()=>false,
    querySelectorAll:sel=>sel==='form'?[{dataset:form.dataset,replaceWith(other){restored=other;}}]:[]
  };
  t.root.querySelector=sel=>sel==='.of-pane'?pane:sel==='[data-notice]'?t.notice:null;
  t.root.querySelectorAll=()=>[];
  t.events.input({target:{form}});
  t.api.callback();assert.equal(restored,form);
  restored=null;
  await t.click('examples');assert.equal(restored,form);
  t.dispose();
});
test('multipart CSV respects UTF-8 byte and row limits, exports every active row once and reimports',async()=>{
  const {db,open}=fixture();
  const rows=Array.from({length:492},(_,i)=>({id:'local-'+i,name:'Ф'.repeat(97)+String(i),group:'g1'}));
  db.staff={pupils:rows};
  const t=open();await t.click('section','roster');
  assert.match(t.root.innerHTML,/Часть 2/);
  await t.click('export');await t.click('export','1');
  assert.equal(t.files.length,2);
  const target=fixture(), h=target.open();await h.click('section','roster');
  const names=[];
  for(const text of t.files) {
    const count=Buffer.byteLength(text);
    assert.ok(count<=100000);
    const batch=text.trim().split('\r\n').slice(1);
    assert.ok(batch.length<=500);
    names.push(...batch);
    await h.submit('import',{file:{name:'часть.csv',size:count,text:async()=>text}});
    if (h.root.innerHTML.includes('data-do="import-now"')) await h.click('import-now');
  }
  assert.equal(names.length,rows.length+4);
  assert.equal(new Set(names).size,names.length);
  assert.deepEqual(target.db.staff.pupils.map(p=>p.name),rows.map(p=>p.name));
});

test('a delayed public refresh cannot create a request for a confirmed slot',async()=>{
  const {db,open}=fixture();
  const teacher=open(), first=open('s1'), late=open('s2');
  await teacher.submit('slot',{start:'2028-02-25T17:00'});
  const cached=copy(db.public), key=cached.slots[0].id;
  const get=late.api.get;
  late.api.get=(record, fallback)=>record==='public'?copy(cached):record==='s2'?{}:get(record,fallback);
  await late.click('section','consultations');
  await first.click('request',key);
  await teacher.click('confirm',key,{pupil:'s1'});
  await late.click('request',key);
  assert.match(late.notice.textContent,/занято/);
  assert.doesNotMatch(late.root.innerHTML,/Ждём подтверждения|data-do="request"/);
  assert.equal(db.s2.requests,undefined);
  assert.deepEqual(db.s2.closedSlots,[key]);
  assert.equal(db.staff.bookings[key],'s1');
  assert.doesNotMatch(JSON.stringify(db.s2),/Ученик|s1/);
});

test('newer local closure and confirmation beat stale public availability and pending messages',async()=>{
  const {db,open}=fixture();
  const teacher=open(), winner=open('s1'), other=open('s2');
  await teacher.submit('slot',{start:'2028-02-24T16:30'});
  const cached=copy(db.public), key=cached.slots[0].id;
  for(const tab of [winner,other]) {
    const get=tab.api.get;
    tab.api.get=(record,fallback)=>record==='public'?copy(cached):get(record,fallback);
    await tab.click('section','consultations');
    await tab.click('request',key);
    assert.match(tab.root.innerHTML,/Ждём подтверждения/);
  }
  await teacher.click('confirm',key,{pupil:'s1'});
  assert.match(winner.root.innerHTML,/Вы записаны/);
  assert.match(other.root.innerHTML,/Занято/);
  for(const tab of [winner,other]){
    assert.doesNotMatch(tab.root.innerHTML,/Ждём подтверждения|data-do="request"/);
    assert.doesNotMatch(tab.notice.textContent,/Ждём подтверждения|Заявка отправлена/);
  }
});
