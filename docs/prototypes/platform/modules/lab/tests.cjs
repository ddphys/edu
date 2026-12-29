'use strict';
// Run from modules with node --test lab/tests.cjs. No browser or storage access.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

let mount;
global.DD = { register(id, module) {
  assert.equal(id, 'lab');
  mount = module.mount;
} };
require('./app.js');
delete global.DD;

function session({role='student', studentId='s1', params={}, store=[], reject=false}={}) {
  const listeners = new Map(), elements = new Map();
  const element = () => ({innerHTML:'', textContent:'', inert:false, focus(){}, value:'', scrollTop:0,
    setAttribute(key,value){ this[key]=value; }});
  const root = {
    addEventListener(k,v) { assert.ok(!listeners.has(k)); listeners.set(k,v); },
    removeEventListener(k,v) { assert.equal(listeners.get(k),v); listeners.delete(k); },
    set innerHTML(markup) { elements.clear(); this.html = markup; },
    get innerHTML() { return this.html; },
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector,element());
      return elements.get(selector);
    }
  };
  let subscriber, writes=0, reads=0;
  const api = {
    students: [{id:'s1',name:'<b>Тест</b>'},{id:'s2',name:'Второй'}],
    user:{id:role==='student'?studentId:'other',role}, studentId, params, uid:randomUUID,
    results() { reads++; return structuredClone(store); },
    watch(fn) { subscriber=fn; return () => { subscriber=null; }; },
    async result(event) {
      writes++;
      assert.equal(role,'student');
      assert.equal(event.studentId,studentId);
      assert.equal(typeof event.correct,'boolean');
      assert.ok(Number.isInteger(event.skill) && event.skill>=1 && event.skill<=25);
      if (reject) throw Error('disk');
      const prev = store.find(e=>e.id===event.id && e.studentId===event.studentId);
      if (prev) return prev;
      const saved = {...event,module:'lab'};
      store.push(saved);
      return saved;
    },
    esc(str) { return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'); }
  };
  const dispose = mount(root,api);
  const input=(lb,value,checked=true)=>listeners.get('input')({target:{dataset:{lb},value:String(value),checked}});
  const act=(act,attrs={})=>listeners.get('click')({target:{closest:()=>({dataset:{act,...attrs}})}});
  const submit=value=>{
    if (value!==undefined) input('answer',value);
    return listeners.get('submit')({preventDefault(){},target:{matches:()=>true}});
  };
  return {
    root,api,act,input,submit,store,notify:()=>subscriber(),
    select:q=>root.querySelector(q),
    get html(){ return root.innerHTML; }, get writes(){return writes;}, get reads(){return reads;},
    close(){ dispose(); assert.equal(subscriber,null); assert.equal(listeners.size,0); }
  };
}

const defaults = [
  18,6,9,10,24,18,6.28,42.86,
  6,3,10,4,24,40,24,
  216,40,36,100,4,0.96,2,
  84,220,44,300,200,30,
  2,11,9,2,24,240,6,240,
  10,128,1.99,170,32,15,4
];
const skills = [1,1,2,2,2,2,12,1,3,9,4,3,10,10,11,6,8,7,7,7,5,5,14,15,14,6,10,16,18,18,19,19,20,21,17,17,13,25,12,13,22,23,24];
const correct = [1,2,0,2,1,0,1,2,0,1];
const choose=(ui,index,option=correct[index],run=1) =>
  ui.act('choice',{n:String(index+1),option:String(option),run:String(run)});

test('43 distinct trainers, 25 skills, both controls change graphics, exact defaults and progress',async()=>{
  const ui=session(), names=new Set();
  assert.equal(defaults.length,43);
  for (const [index,expected] of defaults.entries()) {
    const id=index+1;
    ui.act('open',{id});
    assert.match(ui.html,/<svg/);
    assert.match(ui.html,/lb-apparatus/);
    assert.doesNotMatch(ui.html,/NaN|Infinity|undefined/);
    assert.equal([...ui.html.matchAll(/type="range"/g)].length,2);
    assert.doesNotMatch(ui.html,/lb-miss|>Верно</);
    const sliders=[...ui.html.matchAll(/data-lb="([xy])" type="range" min="([^"]+)" max="([^"]+)"/g)];
    assert.equal(sliders.length,2);
    for(const [,key,low,high] of sliders) {
      ui.input(key,low);
      const before=ui.select('[data-plot]').innerHTML;
      ui.input(key,high);
      const after=ui.select('[data-plot]').innerHTML;
      assert.notEqual(before,after,'slider '+key+' in '+id);
      assert.doesNotMatch(before+after+ui.select('[data-scene]').innerHTML,/NaN|Infinity|undefined/);
      if (key==='y') assert.match(before+after,/stroke-dasharray="6 4"/);
    }
    ui.act('restore');
    await ui.submit(String(expected).replace('.',','));
    const event=ui.store.at(-1);
    assert.equal(event.correct,true,'scenario '+id+' '+event.detail);
    assert.equal(event.skill,skills[index]);
    names.add(event.label);
    assert.match(ui.select('[data-progress]').innerHTML,new RegExp('Решено '+id+' из 43'));
  }
  assert.equal(names.size,43);
  assert.equal(new Set(ui.store.map(e=>e.skill)).size,25);
  const reload=session({store:ui.store});
  assert.match(reload.html,/Решено 43 из 43/);
  reload.close(); ui.close();
});

test('input validation, no early reveal, decimal parsing, nonlinear response and reset',async()=>{
  const ui=session({params:{scenario:3}});
  assert.match(ui.html,/<h2[^>]*>Разгон тележки/);
  for(const value of ['','  ','0x9','9abc','9,1,1','1e99','NaN','Infinity','<img src=x>']) {
    await ui.submit(value);
    assert.match(ui.select('[data-error]').textContent,/Введите число/);
    assert.equal(ui.writes,0);
  }
  await ui.submit('8,99');
  assert.equal(ui.store[0].correct,false);
  assert.match(ui.select('.lb-feedback').innerHTML,/Пока неверно/);
  ui.input('x','6');
  assert.equal(ui.select('.lb-feedback').textContent,'');
  assert.equal(ui.select('[data-lb="answer"]').value,'');
  await ui.submit('36.00');
  assert.equal(ui.store.at(-1).correct,true);
  assert.match(ui.select('[data-progress]').innerHTML,/Решено 1 из 43/);
  ui.close();
});

test('spring solution, inclusive tolerance and saved explanation share the unrounded value',async()=>{
  const ui=session({params:{scenario:20}});
  ui.input('x','0.15');
  ui.input('y','20');
  for (const [raw,ok] of [['0,23',true],['0.22',true],['0,225',true],['0.2199',false],['0.2301',false]]) {
    await ui.submit(raw);
    const e=ui.store.at(-1);
    assert.equal(e.correct,ok,raw);
    assert.match(e.detail,/20 · 0,15² \/ 2 = 0,225 ≈ 0,23 Дж$/);
    const feedback=ui.select('.lb-feedback').innerHTML;
    assert.ok(feedback.includes(e.detail));
    assert.match(feedback,/от 0,22 до 0,23 Дж включительно/);
    assert.match(feedback,/получилось бы 2,25 Дж/);
  }
  assert.match(ui.html,/±0,005 Дж/);
  ui.close();
});

test('all 250 discrete spring predictions round half up at exactly 65 midpoints',async()=>{
  const ui=session({params:{scenario:20}});
  let ties=0;
  for (let step=1;step<=10;step++){
    ui.input('x',step/20);
    for (let k=20;k<=500;k+=20) {
      ui.input('y',k);
      // One step is 1/20 m. Store the reference in integer millijoules.
      const mJ=25*(k/20)*step**2;
      const rounded=Math.floor((mJ+5)/10)/100;
      await ui.submit(String(rounded));
      const e=ui.store.at(-1);
      assert.equal(e.correct,true,e.detail);
      assert.equal(Number(e.detail.split(/ [=≈] /).at(-1).replace(' Дж','').replace(',','.')),rounded,e.detail);
      if (mJ%10===5) ties++;
    }
  }
  assert.equal(ui.store.length,250);
  assert.equal(ties,65);
  ui.close();
});

test('same clock tick, idempotent retry, duplicate submit, numeric legacy progress',async t=>{
  t.mock.method(Date,'now',()=>1777777777777);
  const ui=session({params:{scenario:3},store:[{module:'lab',studentId:'s1',id:'lab1-p-2-1777777777777',correct:true}]});
  const write=ui.api.result, ids=[];
  ui.api.result=event=>{
    ids.push(event.id);
    if (ids.length===1) throw Error('unknown status');
    return write(event);
  };
  await ui.submit('8,99');
  await ui.submit('8,99');
  assert.equal(ids[0],ids[1]);
  ui.input('x',6); await ui.submit('36');
  assert.notEqual(ids[1],ids[2]);
  await ui.submit('36.00');
  assert.equal(ids.length,3);
  assert.match(ui.select('[data-progress]').innerHTML,/Решено 2 из 43/);
  ui.close();
});

test('filtered navigation, end of topic, empty and single matches',async()=>{
  const ui=session();
  ui.input('topic',0); ui.act('open',{id:'7'});
  await ui.submit('6.28');
  assert.match(ui.select('.lb-feedback').innerHTML,/Следующий опыт/);
  ui.act('next'); assert.match(ui.html,/<h2[^>]*>Два велосипедиста/);
  await ui.submit('42.86');
  assert.match(ui.select('.lb-feedback').innerHTML,/К списку/);
  ui.act('next'); assert.match(ui.html,/<h2[^>]*>Два велосипедиста/);
  ui.act('list'); assert.equal(ui.select('.lb-toggle')['aria-expanded'],'true');
  ui.input('search','велосипед');
  assert.match(ui.select('.lb-feedback').innerHTML,/К списку/);
  ui.input('search','пустой фильтр'); ui.act('next');
  assert.match(ui.html,/<h2[^>]*>Два велосипедиста/);
  ui.close();
});

test('topic filtering, search, formula links, no markup injection and calculator isolation',()=>{
  const ui=session({params:{skill:19}});
  assert.match(ui.html,/<h2[^>]*>Цепочка резисторов/);
  ui.input('topic',4);
  assert.match(ui.select('[data-list]').innerHTML,/Найдено 8 из 43/);
  ui.input('search','ветви');
  assert.match(ui.select('[data-list]').innerHTML,/Найдено 1 из 43/);
  ui.act('ref');
  assert.match(ui.html,/R₁R₂/);
  assert.match(ui.html,/data-id="32"/);
  ui.input('search','"><img src=x onerror="x">');
  assert.match(ui.select('[data-list]').innerHTML,/Найдено 0 из 43/);
  ui.act('ref');
  assert.doesNotMatch(ui.html,/<img/);
  ui.act('reset'); assert.match(ui.html,/Найдено 43 из 43/);
  ui.act('calc');
  for(let j=0;j<10;j++) ui.input('mark',j);
  assert.match(ui.select('[data-total]').textContent,/12 из 12 баллов · 100 %/);
  ui.input('mark',9,false);
  assert.match(ui.select('[data-total]').textContent,/10 из 12 баллов · 83 %/);
  ui.act('clear'); assert.match(ui.html,/0 из 12 баллов/);
  assert.equal(ui.writes,0); ui.close();
});

test('assessment, interrupted run, review, retry, best score and per-student isolation',async()=>{
  const store=[];
  let ui=session({store}); ui.act('quiz');
  for(let j=0;j<10;j++){
    if(j===4) {ui.close(); ui=session({store}); ui.act('quiz');}
    assert.match(ui.html,new RegExp('Вопрос '+(j+1)+' из 10'));
    await choose(ui,j,j===0 ? 0 : correct[j]);
    ui.act('continue');
  }
  assert.equal(store.length,10);
  assert.match(ui.html,/Верных ответов 9 из 10/);
  assert.match(ui.html,/повторить/);
  ui.act('errors');
  assert.equal((ui.html.match(/data-act="open"/g)||[]).length,1);
  ui.act('open',{id:'1'}); ui.act('back');
  assert.match(ui.html,/Верных ответов 9 из 10/);
  ui.act('retry'); assert.match(ui.html,/Вопрос 1 из 10/);
  for(let j=0;j<10;j++){
    await choose(ui,j,correct[j],2);
    ui.act('continue');
  }
  assert.equal(store.length,20); assert.match(ui.html,/Лучший результат 10 из 10/);
  const other=session({studentId:'s2',store}); other.act('quiz');
  assert.match(other.html,/Вопрос 1 из 10/);
  assert.doesNotMatch(other.html,/Лучший результат/);
  ui.close();other.close();
});

test('conflicting quiz choices report which tab supplied the recorded outcome',async()=>{
  for (const [first,second] of [[1,0],[0,1],[1,1]]) {
    const store=[];
    const a=session({store}), b=session({store});
    a.act('quiz'); b.act('quiz');
    const save=b.api.result;
    let release;
    b.api.result=event=>new Promise(resolve=>{ release=()=>resolve(save(event)); });
    const delayed=choose(b,0,second);
    await choose(a,0,first);
    release(); await delayed;
    assert.equal(store.length,1);
    assert.equal(store[0].correct,first===1);
    assert.doesNotMatch(a.html,/из другой вкладки/);
    assert.equal(b.html.includes('Уже учтён ответ из другой вкладки'),first!==second);
    b.act('continue');
    assert.doesNotMatch(b.html,/из другой вкладки/);
    a.close(); b.close();
  }
});

test('remote updates, concurrent submissions, denied writes and disposed mount',async()=>{
  const store=[];
  const a=session({store}), b=session({store});
  a.act('quiz');b.act('quiz');
  await Promise.all([choose(a,0),choose(b,0,0)]);
  assert.equal(store.length,1);
  b.notify(); assert.match(b.html,/Вопрос [12] из 10/);
  b.act('lab'); b.input('answer','2,5'); b.notify(); b.act('ref'); b.act('lab');
  assert.match(b.html,/value="2,5"/);
  const bad=session({reject:true});
  await bad.submit('18'); assert.match(bad.select('[data-error]').textContent,/Не удалось/);
  assert.equal(bad.store.length,0);
  bad.close(); b.close(); a.close();
  const late=session(), html=late.html;
  const pending=late.submit('18'); late.close(); await pending;
  assert.equal(late.html,html);
});

test('non-student practice cannot modify a learner, assistant cannot read lab events',async()=>{
  for (const role of ['teacher','parent','assistant']){
    const ui=session({role});
    if(role==='teacher') assert.match(ui.html,/&lt;b&gt;Тест/);
    await ui.submit('18');
    ui.act('quiz'); await choose(ui,0);
    assert.match(ui.html,/Верно/);
    assert.equal(ui.writes,0);
    if(role==='assistant') assert.equal(ui.reads,0);
    ui.close();
  }
});
