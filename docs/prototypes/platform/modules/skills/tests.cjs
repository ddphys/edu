'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');

let mount;
globalThis.DD = {register(name, mod) {
  assert.equal(name, 'skills');
  mount = mod.mount;
}};
require('./app.js');
delete globalThis.DD;

const people = [
  {id:'s1',group:'g1',name:'Ира'}, {id:'s2',group:'g1',name:'Егор'},
  {id:'s3',group:'g1',name:'Лена'}, {id:'s4',group:'g2',name:'Глеб'}
];
const student = {role:'student',...people[0]};
const teacher = {id:'t1',role:'teacher'};
const event = (skill, correct, at, studentId='s1') =>
  ({id:'e'+at,module:'exam',skill,correct,at,studentId,label:'Ответ '+at,detail:'Решение'});
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

function fixture() {
  const data = {}, events = [], messages = [], routes = [], watchers = new Set();
  let uid = 0;
  function open(user, params={}) {
    const listeners = {};
    const root = {
      innerHTML:'',
      addEventListener(k,f) {listeners[k]=f;},
      removeEventListener(k,f) {assert.equal(listeners[k], f);delete listeners[k];},
      querySelector(){return null;}, querySelectorAll(){return [];}, contains(){return true;}
    };
    const api = {
      user, params, students:people, groups:[{id:'g1',name:'10 А'},{id:'g2',name:'10 Б'}],
      esc, uid:()=> 'id'+(++uid),studentId:'s1',today:()=> '2026-12-29',
      results:()=> structuredClone(events),
      async result(event){
        assert.equal(user.role,'student');
        assert.equal(user.id,event.studentId);
        const record = events.find(x=>x.id===event.id && x.studentId===user.id && x.module==='skills');
        if(record) return record;
        const next = {...event,module:'skills',at:Date.now()+events.length};
        events.push(next);
        return next;
      },
      go:(name,p)=>routes.push([name,p]),
      toast:s=>messages.push(s), watch(fn){watchers.add(fn);return ()=>watchers.delete(fn);},
      get:(k,f)=>structuredClone(data['skills/'+k] ?? f),
      read:(m,k,f)=>structuredClone(data[m+'/'+k] ?? f),
      async update(k,fn){return (await this.batch([[k,fn]]))[0];},
      async batch(pairs){
        const writes = pairs.map(([k,fn]) => {
          assert.ok(user===teacher || k==='private:'+user.id);
          return ['skills/'+k, fn(this.get(k))];
        });
        Object.assign(data,Object.fromEntries(writes));
        return writes.map(([,v])=>v);
      }
    };
    const close = mount(root,api);
    const click = (sk, v='', n='') => listeners.click({target:{closest:()=>({
      dataset:{sk,v:String(v),n:String(n)},focus(){}
    })}});
    const change = (lesson,field,value) => listeners.change({target:{dataset:{lesson,field},value:String(value)}});
    const draft = (id,value) => listeners.input({target:{dataset:{answer:id},value}});
    const submit = (target,value) => listeners.submit({preventDefault(){},target:{
      dataset:{target}, elements:{answer:{value:String(value),focus(){}}}
    }});
    return {html:()=>root.innerHTML,api,click,close,listeners,change,submit,draft,root};
  }
  return {open,events,data,routes,messages,refresh:()=>watchers.forEach(f=>f()),watchers};
}

test('25 cells, own results only, correct routing and cleanup', async()=>{
  const f = fixture();
  f.events.push(event(3,true,10),event(3,false,20),event(3,true,30,'s4'));
  const p = f.open(student,{studentId:'s4'});
  assert.equal((p.html().match(/data-level="/g)||[]).length,25);
  assert.match(p.html(), /Ответ 20/);
  assert.doesNotMatch(p.html(), /Ответ 30|Глеб|data-sk="assign"/);
  await p.click('exam',3);
  await p.click('study',25);
  assert.deepEqual(f.routes,[['exam',{skill:3}],['study',{skill:25}]]);
  p.close();
  assert.equal(f.watchers.size,0);
  assert.deepEqual(p.listeners,{});
});

test('group isolation, targeted assignment and later success', async()=>{
  const f = fixture();
  f.events.push(event(7,true,1,'s2'));
  const t = f.open(teacher);
  assert.doesNotMatch(t.html(),/Глеб/);
  await t.click('cell','s2',7);
  assert.match(t.html(),/Ответ 1/);
  await t.click('assign');
  const [task] = f.data['skills/home:s2'].targets;
  assert.equal(task.skill,7);
  assert.deepEqual(f.data['skills/s2'].targets,[task]);
  assert.equal(f.data['skills/s1'],undefined);
  const p = f.open({role:'student',...people[1]});
  assert.match(p.html(),/От учителя/);
  f.events.push(event(7,true,task.at+1,'s2'));
  f.refresh();
  assert.match(p.html(),/От учителя/);
  const x = 2 + [...task.id].reduce((s,c)=>s+c.charCodeAt(0),0)%8;
  await p.submit(task.id,30*x);
  assert.doesNotMatch(p.html(),/От учителя/);
  await t.click('group','g2');
  assert.match(t.html(),/Глеб/);
  assert.doesNotMatch(t.html(),/Ира|Егор|Лена/);
});

test('only own non-cancelled absences and escaped details', async()=>{
  const f = fixture();
  f.data['office/private:s1'] = {attendance:{x:'absent',y:'absent',z:'absent'}};
  f.data['office/public'] = {lessons:[
    {id:'x',group:'g1',title:'Урок <b>',skill:6},
    {id:'y',group:'g2',title:'Чужой'},
    {id:'z',group:'g1',title:'Отменён',cancelled:true}
  ]};
  f.events.push({...event(3,false,1),detail:'<svg onload="test()">'});
  const p = f.open(student);
  assert.match(p.html(),/Урок &lt;b&gt;/);
  assert.doesNotMatch(p.html(),/Отменён|Чужой|<svg/);
  await p.click('lesson','x');
  assert.deepEqual(f.routes,[['office',{lessonId:'x'}]]);
});

test('two lessons on one topic stay separate, with retry and completion by target',async()=>{
  const f = fixture();
  const attendance = {a:'absent',b:'absent'};
  f.data['office/private:s1'] = f.data['office/home:s1'] = {attendance};
  f.data['office/public'] = {lessons:['a','b'].map(id => ({id,group:'g1',title:'Закон Ома'}))};
  const t = f.open(teacher,{lessonId:'b'});
  assert.match(t.html(),/data-missed="b"[\s\S]*data-missed="a"/);
  await t.click('link','a');
  await t.click('link','b');
  const [a,b] = f.data['skills/home:s1'].targets;
  assert.equal(a.skill,18);
  assert.equal(b.skill,18);
  const p = f.open(student);
  f.events.push(event(18,true,Date.now()+100));
  f.refresh();
  assert.equal((p.html().match(/data-target=/g)||[]).length,2);
  await p.submit(a.id,'-1,5');
  assert.equal(f.events.at(-1).correct,false);
  assert.match(p.html(),/Пока неверно/);
  await p.submit(a.id,'');
  await p.submit(a.id,'2+2');
  await p.submit(a.id,'Infinity');
  assert.equal(f.events.length,2);
  const ohms = Number(p.html().match(/сопротивлением (\d+) Ом/)[1]);
  await p.submit(a.id,(ohms*2)+',0');
  assert.equal(f.events.at(-1).targetId,a.id);
  assert.equal(f.events.at(-1).correct,true);
  assert.doesNotMatch(p.html(),/data-missed="a"/);
  assert.match(p.html(),/data-missed="b"/);
  assert.deepEqual(attendance,{a:'absent',b:'absent'});
  await p.submit(a.id,ohms*2);
  assert.equal(f.events.length,3);
});

test('topic selection, teacher links only group homework, pending, redo and completion on latest submission',async()=>{
  const f=fixture();
  f.data['office/private:s1']=f.data['office/home:s1']={attendance:{a:'absent'}};
  f.data['office/public']={lessons:[{id:'a',group:'g1',title:'Опыт на уроке'}]};
  f.data['work/public']={tasks:[{id:'w1',group:'g1',title:'Бросок с башни'},{id:'w2',group:'g2',title:'Чужая задача'}]};
  const p=f.open(student,{lessonId:'a'});
  assert.match(p.html(),/Выберите тему/);
  assert.match(p.html(),/Уточнить задание/);
  assert.doesNotMatch(p.html(),/data-sk="notes"/);
  await p.change('a','n',4);
  await p.click('notes','a');
  assert.deepEqual(f.routes.at(-1),['study',{skill:4}]);
  const t=f.open(teacher);
  assert.doesNotMatch(t.html(),/Чужая задача/);
  await t.change('a','n',2);
  await t.change('a','task','w1');
  await t.click('link','a');
  f.refresh();
  await p.click('notes','a');
  assert.deepEqual(f.routes.at(-1),['study',{skill:2}]);
  await p.click('homework','a');
  assert.deepEqual(f.routes.at(-1),['work',{taskId:'w1',studentId:'s1'}]);
  const papers = {w2:[{review:{redo:false}}]};
  f.data['work/s1']={papers};
  f.events.push(event(2,true,123));
  f.refresh();
  assert.match(p.html(),/Не сдано/);
  papers.w1=[{at:1}];
  f.refresh();
  assert.match(p.html(),/На проверке/);
  assert.doesNotMatch(p.html(),/data-missed=/);
  papers.w1[0].review={redo:true};
  f.refresh();
  assert.match(p.html(),/На доработке/);
  papers.w1.push({at:2,review:{redo:false}});
  f.refresh();
  assert.doesNotMatch(p.html(),/На доработке|data-missed=|На проверке/);
  assert.match(p.html(),/Домашняя работа проверена/);
});

test('atomic assignment, stale tab and visible save failure',async()=>{
  const f=fixture();
  const a=f.open(teacher,{skill:10}), b=f.open(teacher,{skill:10});
  await a.click('assign');
  await b.click('assign');
  assert.equal(f.data['skills/home:s1'].targets.length,1);
  assert.equal(f.data['skills/s1'].targets.length,1);
  assert.match(f.messages.at(-1),/уже в плане/);
  await b.click('cell','s1',2);
  b.api.batch=async()=>{throw Error('fake error');};
  await b.click('assign');
  assert.match(f.messages.at(-1),/Не удалось сохранить/);
  assert.equal(f.data['skills/home:s1'].targets.length,1);
});

test('draft survives remote update, own practice survives remount, no writes to a teacher record',async()=>{
  const f=fixture();
  const p=f.open(student);
  await p.click('personal');
  const [task]=f.data['skills/private:s1'].targets;
  assert.equal(f.data['skills/home:s1'],undefined);
  p.draft(task.id,'"><img src=x>');
  f.events.push(event(1,false,1));
  f.refresh();
  assert.match(p.html(),/value="&quot;&gt;&lt;img src=x&gt;"/);
  assert.doesNotMatch(p.html(),/<img/);
  p.close();
  const again = f.open(student);
  assert.match(again.html(),/Моя тренировка/);
  const distance = Number(again.html().match(/Лыжник прошёл (\d+)/)[1]);
  await again.submit(task.id,distance/6);
  assert.match(again.html(),/Выполнено · 1/);
  assert.equal(f.events.at(-1).points,1);
});

test('keyboard movement respects map rows, heatmap columns and native Enter',()=>{
  const f=fixture();
  const p=f.open(teacher);
  assert.equal((p.html().match(/tabindex="0" aria-label=/g)||[]).length,2);
  for (const [surface,width,height] of [['map',5,5],['group',25,3]]) {
    let focus=0;
    const buttons=Array.from({length:width*height},(_,i)=>({dataset:{surface},focus(){focus=i;}}));
    p.root.querySelectorAll=selector=>selector==='[data-surface="'+surface+'"]' ? buttons : [];
    const press=key=>{
      let prevented=false;
      p.listeners.keydown({key,target:buttons[focus],preventDefault(){prevented=true;}});
      return prevented;
    };
    assert.equal(press('Enter'),false);
    assert.equal(press('Tab'),false);
    assert.equal(press('ArrowLeft'),true);
    assert.equal(focus,0);
    press('End');
    assert.equal(focus,width-1);
    press('ArrowRight');
    assert.equal(focus,width-1);
    press('ArrowDown');
    assert.equal(focus,2*width-1);
    press('Home');
    assert.equal(focus,width);
    press('ArrowUp');
    assert.equal(focus,0);
    press('ArrowUp');
    assert.equal(focus,0);
  }
  p.close();
});

test('submission failure preserves the task and typed answer, retries emit a single success',async()=>{
  const f=fixture(), p=f.open(student);
  await p.click('personal');
  const [task]=f.data['skills/private:s1'].targets;
  const answer = String(Number(p.html().match(/Лыжник прошёл (\d+)/)[1])/6);
  const emit = p.api.result;
  p.api.result=async()=>{throw Error('write failed');};
  p.draft(task.id,answer);
  await p.submit(task.id,answer);
  assert.match(f.messages.at(-1),/Не удалось сохранить/);
  assert.ok(p.html().includes('value="'+answer+'"'));
  assert.equal(f.events.length,0);
  p.api.result=emit;
  await Promise.all([p.submit(task.id,answer),p.submit(task.id,answer)]);
  assert.equal(f.events.length,1);
  assert.equal(f.events[0].id,'target/'+task.id+'/ok');
});

test('the newest event wins timestamp ties and other groups stay out of scope',()=>{
  const f=fixture();
  f.events.push(event(7,true,12),{...event(7,false,12),id:'other'},event(7,true,20,'s4'));
  const p=f.open(student,{skill:7});
  assert.match(p.html(),/7\. Энергия · Повторить · верно 1 из 2/);
  assert.doesNotMatch(p.html(),/Ответ 20/);
});

test('a later Office task and the original exercise close independently in either order',async()=>{
  for (const practiceFirst of [false,true]) {
    const f=fixture();
    const lesson={id:'a',group:'g1',skill:18,title:'Закон Ома'};
    f.data['office/public']={lessons:[lesson]};
    f.data['office/private:s1']=f.data['office/home:s1']={attendance:{a:'absent'}};
    f.data['work/public']={tasks:[{id:'t',group:'g1',title:'Ток в лампе'}]};
    await f.open(teacher).click('link','a');
    const p=f.open(student);
    const [task]=f.data['skills/s1'].targets;
    const answer=Number(p.html().match(/сопротивлением (\d+) Ом/)[1])*2;
    if(practiceFirst) await p.submit(task.id,answer);
    lesson.taskId='t';
    const paper={review:{redo:true}};
    f.data['work/s1']={papers:{t:[paper]}};
    f.refresh();
    assert.match(p.html(),/На доработке/);
    assert.equal(p.html().includes('data-target='),!practiceFirst);
    await p.click('homework','a');
    assert.deepEqual(f.routes.at(-1),['work',{studentId:'s1',taskId:'t'}]);
    paper.review.redo=false;
    f.refresh();
    if(!practiceFirst) {
      assert.match(p.html(),/data-target=/);
      await p.submit(task.id,answer);
    }
    assert.doesNotMatch(p.html(),/data-target=|data-missed=/);
    assert.match(p.html(),/Домашняя работа проверена/);
  }
});

test('late foreign and cancelled tasks cannot replace an exercise or expose another group',async()=>{
  const f=fixture();
  const lesson={id:'a',group:'g1',skill:18,title:'Закон Ома'};
  f.data['office/public']={lessons:[lesson]};
  f.data['office/private:s1']=f.data['office/home:s1']={attendance:{a:'absent'}};
  await f.open(teacher).click('link','a');
  const task={id:'t',group:'g2',title:'Чужая работа'};
  f.data['work/public']={tasks:[task]};
  lesson.taskId='t';
  const p=f.open(student);
  for (const changes of [{},{group:'g1',cancelled:true}]) {
    Object.assign(task,changes);
    f.refresh();
    assert.match(p.html(),/data-target=/);
    assert.doesNotMatch(p.html(),/Чужая работа|data-sk="homework"/);
    await p.click('homework','a');
    assert.deepEqual(f.routes,[]);
  }
});
