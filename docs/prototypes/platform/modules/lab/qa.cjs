'use strict';
// Run from modules with node --test lab/qa.cjs. Node built-ins only.
// Drive the registered module through rendered commands, without exposing its private bank.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');

let mount;
global.DD = { register(name, mod) {
  assert.equal(name, 'lab');
  assert.equal(mount, undefined);
  mount = mod.mount;
} };
try { require('./app.js'); } finally { delete global.DD; }
assert.equal(typeof mount, 'function');

// Each tab reads a snapshot. Writes see the shared ledger first, as in database.js.
// The DOM double records fragment replacements. It cannot simulate layout or focus.
const people = [{ id:'s1', name:'<Ира & "А">', group:'g1' }, { id:'s4', name:'Илья', group:'g2' }];
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1],m[2]]));
const buttons = html => [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(([,tag,label]) =>
  ({ label, dataset:Object.fromEntries(Object.entries(attrs(tag)).filter(([k])=>k.startsWith('data-'))
      .map(([k,v])=>[k.slice(5),v])) }));
const ids = html => buttons(html).filter(b=>b.dataset.act==='open').map(b=>Number(b.dataset.id));
const range = (n,start=1) => Array.from({length:n},(_,j)=>j+start);

function tab({params={}, role='student', id='s1', ledger=[], beforeWrite}={}) {
  const handlers = new Map(), fragments = new Map(), writes = [];
  const students = people.filter(p=>role==='teacher'||p.id===id);
  const visible = () => ledger.filter(e=>students.some(s=>s.id===e.studentId));
  let cache = visible(), html = '', notify, reads = 0;
  const root = {
    set innerHTML(v) { fragments.clear(); html=v; },
    get innerHTML() { return html; },
    addEventListener(k,f) { assert.ok(!handlers.has(k)); handlers.set(k,f); },
    removeEventListener(k,f) { assert.equal(handlers.get(k),f); handlers.delete(k); },
    querySelector(sel) {
      if (sel==='[data-list]' && !html.includes('data-list')) return null;
      if (!fragments.has(sel)) fragments.set(sel,{focus(){},select(){},setAttribute(k,v){this[k]=v;},scrollTop:0, value:'', inert:false});
      return fragments.get(sel);
    }
  };
  const api = {
    students, studentId:students[0]?.id, params:Object.freeze(params), esc, uid:randomUUID,
    user:{role, id:role==='student'?id:({teacher:'t1',parent:'p1',assistant:'a1'})[role],
      child:role==='parent'?'s1':null},
    results() { reads++; return structuredClone(cache); },
    watch(f) { assert.equal(notify,undefined); notify=f; return ()=>{ notify=undefined; }; },
    async result(e) {
      writes.push({...e});
      if (beforeWrite) await beforeWrite(e);
      const sameKey = r=>r.module==='lab' && r.studentId===e.studentId && r.id===e.id;
      let row = ledger.find(sameKey);
      if (!row) { row={...e,module:'lab',at:Date.now()}; ledger.push(row); }
      if (!cache.some(sameKey)) cache.push(row);
      return structuredClone(row);
    }
  };
  const dispose = mount(root,api);
  assert.equal(typeof dispose,'function');
  const select = s=>root.querySelector(s);
  const region = s=>fragments.get(s)?.innerHTML ?? html;
  function input(lb,value,checked=true) {
    const target=select('[data-lb="'+lb+'"]');
    Object.assign(target,{dataset:{lb},value:String(value),checked});
    handlers.get('input')({target});
  }
  function act(action, match={}) {
    const source = ['open','reset'].includes(action) ? region('[data-list]') : ['next','list'].includes(action) ? region('.lb-feedback') : html;
    const btn=buttons(source).find(b=>b.dataset.act===action &&
      Object.entries(match).every(([k,v])=>b.dataset[k]===String(v)));
    assert.ok(btn, 'missing command '+action+' '+JSON.stringify(match));
    return handlers.get('click')({target:{closest:()=>btn}});
  }
  return {
    root, select, region, input, act, ledger, writes,
    get html(){ return html; }, get reads(){ return reads; },
    submit(value) {
      if (value!==undefined) input('answer',value);
      return handlers.get('submit')({preventDefault(){},target:{matches:s=>s==='.lb-guess'}});
    },
    refresh() { cache=visible(); notify(); },
    close() { dispose(); assert.equal(notify,undefined); assert.equal(handlers.size,0); }
  };
}

// Independent predictions in slider order and in the requested output units.
// Include conversions, fixed initial conditions and dimensionless ratios explicitly.
const product = (x,y)=>x*y, ratio = (x,y)=>x/y;
const cases = [
  ['м',product], ['м/с',ratio], ['м',(t,a)=>.5*a*t**2], ['м/с',(t,a)=>a*t+4],
  ['м',(v,a)=>.5*v**2/a], ['м/с²',(v,r)=>v**2/r], ['м/с',(r,T)=>Math.PI*(2*r)/T],
  ['с',(v,w)=>300/(v+w)],
  ['м/с²',ratio], ['г/см³',ratio], ['Н',(cm,k)=>k*(cm/100)], ['Н',(m,mu)=>mu*(10*m)],
  ['Па',ratio], ['кПа',(h,rho)=>rho*10*h/1000], ['Н',(liters,rho)=>rho*10*(liters/1000)],
  ['Дж',product], ['Вт',ratio], ['Дж',(v,m)=>.5*m*v**2], ['Дж',(h,m)=>m*10*h],
  ['Дж',(x,k)=>.5*k*x**2], ['кг·м/с',(v,g)=>g/1000*v], ['м/с',(v,m)=>v/(1+m/2)],
  ['кДж',(d,m)=>4200*m*d/1000], ['с',(m,P)=>330000*m/(1000*P)],
  ['°C',(hot,cold)=>20+60*hot/(hot+cold)], ['Дж',(l,p)=>(l/1000)*(1000*p)],
  ['кПа',(V,p)=>p*(12/V)], ['кДж',(eta,q)=>eta/100*q],
  ['А',ratio], ['Ом',(l,S)=>11*l/(10*S)], ['Ом',(a,b)=>a+b], ['Ом',(a,b)=>1/(1/a+1/b)],
  ['Вт',product], ['Дж',(I,R)=>10*R*I**2], ['Кл',product], ['мкКл',product],
  ['м/с',product], ['ядер',(n,N)=>N*.5**n], ['с',(l,g)=>Math.sqrt(4*Math.PI**2*l/g)],
  ['м',(t,v)=>v*(t/2)], ['м',(t,v)=>40-2*v*t], ['см',(a,F)=>1/(1/F-1/a)],
  ['эВ',(lambda,N)=>N*(1240/lambda)]
];
const firstBySkill = [1,3,9,11,21,16,18,17,10,13,15,7,37,23,24,28,35,29,31,33,34,41,42,43,38];
const current = html => Number(html.match(/Опыт (\d+) \/ 43/)?.[1]);
function controls(html) {
  const sliders = [...html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)].map(m=>attrs(m[0]));
  assert.deepEqual(sliders.map(p=>p['data-lb']),['x','y']);
  return sliders.map(p=>{
    const [lo,hi,step,initial]=[p.min,p.max,p.step,p.value].map(Number);
    assert.ok(lo<hi && step>0 && (hi-lo)/step<=1000 && p['aria-label']);
    const values=range(Math.round((hi-lo)/step)+1,0).map(j=>+(lo+j*step).toFixed(8));
    assert.ok(values.includes(initial));
    assert.equal(values.at(-1),hi);
    return {values,lo,hi,initial};
  });
}

function checkEvent(e,ok,id='s1') {
  assert.equal(e.studentId,id);
  assert.equal(e.correct,ok,e.label+' '+e.detail);
  assert.equal(e.points,Number(ok));
  assert.ok(Number.isInteger(e.skill) && e.skill>=1 && e.skill<=25);
  assert.ok(e.id && e.label && e.detail && !('xp' in e) && !('grade' in e));
}
const near = (a,b,msg,eps=.012)=>assert.ok(Math.abs(a-b)<eps,msg+' '+a+' ≠ '+b);
function plot(ui) {
  const svg=ui.region('[data-plot]').match(/<svg\b[^>]*class="lb-plot"[\s\S]*?<\/svg>/)?.[0];
  assert.ok(svg && svg.includes('role="img"') && svg.includes('aria-label='));
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
  return svg;
}

// The lower axis is at SVG y=166. Recover the scale from the larger endpoint
// and verify every sample on both curves and the current marker independently.
function inspectCurve(svg,X,Y,y,predict,context) {
  const paths=[...svg.matchAll(/<path\b[^>]* d="(M[\d.]+,[^"]+)"/g)].map(m=>m[1]);
  assert.equal(paths.length,y===Y.initial?1:2,context);
  const peak=Math.max(...[y,Y.initial].flatMap(v=>[predict(X.lo,v),predict(X.hi,v)]));
  const endpoints=paths.flatMap(d=>[d.split(' ')[0],d.split(' ').at(-1)]);
  const scale=(166-Math.min(...endpoints.map(s=>Number(s.split(',')[1]))))/peak;
  assert.ok(scale>0);
  for (const [index,d] of paths.reverse().entries()) {
    const second=index===0 ? y : Y.initial;
    const points=[...d.matchAll(/[ML]([\d.]+),([\d.]+)/g)].map(m=>[+m[1],+m[2]]);
    assert.equal(points.length,101,context);
    for (const [i,[cx,cy]] of points.entries()) {
      near(cx,57+340*i/100,context);
      near(cy,166-predict(X.lo+(X.hi-X.lo)*i/100,second)*scale,context);
    }
  }
  return {scale,geometry:paths.join('|')};
}

test('43 physics models across the slider grid, marker positions and both SVG curves',async t=>{
  const names=new Set(),skills=new Set();
  let pairs=0, transitions=0, roundingDifferences=0, firstDifference;
  const affected=new Set();
  assert.equal(cases.length,43);
  for (const [j,[unit,predict]] of cases.entries()) {
    const scenario=j+1, page=tab({params:{scenario}});
    assert.equal(current(page.html),scenario);
    const [X,Y]=controls(page.html);
    const name=page.html.match(/<h2[^>]*>([^<]+)<\/h2>/)[1];
    names.add(name);
    assert.ok(page.html.includes(', '+unit+'\n'),name+' unit');
    page.close();
    let last='';
    for (const y of Y.values) {
      const ui=tab({params:{scenario}});
      let count=0;
      ui.input('y',y);
      const context=name+' y='+y;
      const {scale,geometry}=inspectCurve(plot(ui),X,Y,y,predict,context);
      if (last) {
        assert.ok(geometry!==last,context+' identical curves');
        transitions++;
      }
      last=geometry;
      for (const x of X.values) {
        ui.input('x',x);
        const svg=plot(ui);
        assert.ok(svg.includes('>?</text>'),context+' scale leaked');
        const point=attrs(svg.match(/<circle\b[^>]*>/)[0]);
        const expected=predict(x,y);
        near(+point.cx,57+340*(x-X.lo)/(X.hi-X.lo),context);
        near(+point.cy,166-expected*scale,context);
        const scene=ui.region('[data-scene]');
        assert.ok(scene.includes('lb-apparatus') && scene.includes('aria-label='));
        assert.doesNotMatch(scene,/NaN|undefined|Infinity/);
        const response=(Math.round(expected*100+1e-9)/100).toFixed(2);
        await ui.submit(pairs%2?response:response.replace('.',','));
        assert.equal(ui.writes.length,++count,context+' x='+x);
        const e=ui.writes.at(-1);
        checkEvent(e,true);
        skills.add(e.skill);
        assert.equal(e.label,name);
        assert.ok(e.detail.endsWith(' '+unit) && ui.region('.lb-feedback').includes(e.detail),e.detail);
        const shown=Number(e.detail.split(/ [=≈] /).at(-1).slice(0,-unit.length).replace(/\s/g,'').replace(',','.'));
        near(shown,expected,e.detail,.005000001);
        if (shown!==Number(response)) {
          roundingDifferences++;
          affected.add(scenario);
          firstDifference ??= e.detail+' vs '+response;
        }
        assert.ok(!plot(ui).includes('>?</text>'));
        pairs++;
      }
      assert.match(ui.region('[data-progress]'),/Решено 1 из 43/);
      ui.close();
    }
  }
  assert.equal(names.size,43);
  assert.equal(skills.size,25);
  assert.equal(pairs,18594);
  assert.equal(transitions,685);
  t.diagnostic(pairs+' predictions, '+transitions+' adjacent y steps, 43 distinct titles');
  if (roundingDifferences) t.diagnostic(roundingDifferences+' rounding ties within tolerance in #'+[...affected].join(', #')+'. First example '+firstDifference);
});

test('25 skill routes, all topic slices, formula lookups, escaped searches and filtered next',async()=>{
  for(const [i,scenario] of firstBySkill.entries()) {
    const s=tab({params:{skill:i+1}});
    assert.equal(current(s.html),scenario);
    s.close();
  }
  const ui=tab({params:{skill:25,scenario:7}});
  assert.equal(current(ui.html),7);
  for(const [topic,[start,count]] of [[1,8],[9,7],[16,7],[23,6],[29,8],[37,7]].entries()) {
    ui.input('topic',topic);
    assert.deepEqual(ids(ui.region('[data-list]')),range(count,start));
  }
  ui.input('topic',-1);
  ui.act('ref');
  assert.deepEqual(ids(ui.html),range(43));
  const rows=[...ui.html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)];
  assert.equal(rows.length,43);
  const formulae=new Set();
  for (const [i,row] of rows.entries()) {
    const formula=row[1].match(/<strong>([^<]+)<\/strong>/)[1];
    assert.ok(formula.includes(' = ') && row[1].includes(', '+cases[i][0]+' · '));
    formulae.add(formula);
    ui.input('search',formula);
    assert.ok(ids(ui.region('[data-list]')).includes(i+1),formula);
    ui.act('open',{id:i+1});
    assert.equal(current(ui.html),i+1);
    ui.act('back');
  }
  assert.equal(formulae.size,43);
  ui.input('search','  МОЩНОСТЬ ЛЕБЕДКИ  ');
  assert.deepEqual(ids(ui.region('[data-list]')),[17]);
  ui.input('search','"><img src=x onerror="invalid">');
  assert.match(ui.region('[data-list]'),/Найдено 0 из 43/);
  ui.act('lab');
  assert.doesNotMatch(ui.html,/<img|<script/);
  assert.match(ui.html,/&lt;img/);
  ui.act('reset');
  ui.input('topic',0);
  ui.input('search','велосипед');
  ui.act('open',{id:8});
  await ui.submit('42,86');
  assert.doesNotMatch(ui.region('.lb-feedback'),/data-act="next"/);
  ui.act('list');
  assert.equal(current(ui.html),8);
  ui.input('search','');
  ui.act('open',{id:7});
  await ui.submit('6,28');
  ui.act('next');
  assert.equal(current(ui.html),8);
  assert.deepEqual(ids(ui.html),range(8));
  ui.close();
});

test('fixed clock, rejected practice write, stable retry, old IDs and stale inputs',async t=>{
  t.mock.method(Date,'now',()=>1777777777777);
  const ledger=[{studentId:'s1',module:'lab',id:'lab1-p-4-1700000000000',correct:true}];
  let fail=false;
  const ui=tab({params:{scenario:3},ledger,beforeWrite(){ if(fail) throw Error('offline'); }});
  assert.match(ui.html,/Решено 1 из 43/);
  for (const bad of ['  ','9 Дж','NaN','1e1','9,0.0','<svg onload="invalid">']) {
    await ui.submit(bad);
    assert.match(ui.select('[data-error]').textContent,/Введите число/);
    assert.ok(plot(ui).includes('>?</text>'));
  }
  assert.equal(ui.writes.length,0);
  ui.act('calc');
  ui.act('lab');
  assert.doesNotMatch(ui.html,/<svg onload/);
  await ui.submit('8,99');
  checkEvent(ui.writes[0],false);
  assert.match(ui.region('.lb-feedback'),/Пока неверно[\s\S]*9 м/);
  ui.input('x',6);
  assert.equal(ui.select('[data-lb="answer"]').value,'');
  assert.equal(ui.select('.lb-feedback').textContent,'');
  fail=true;
  await ui.submit('36');
  assert.match(ui.select('[data-error]').textContent,/Не удалось/);
  assert.equal(ui.select('.lb-wrap').inert,false);
  assert.equal(ledger.length,2);
  assert.ok(plot(ui).includes('>?</text>'));
  fail=false;
  await ui.submit('36,00');
  await ui.submit('36.0');
  assert.equal(ui.writes.length,3);
  assert.notEqual(ui.writes[0].id,ui.writes[1].id);
  assert.equal(ui.writes[1].id,ui.writes[2].id);
  assert.deepEqual(ledger.map(e=>e.correct),[true,false,true]);
  assert.match(ui.region('[data-progress]'),/Решено 2 из 43/);
  ui.input('x',3);
  ui.input('y',4);
  assert.ok(plot(ui).includes('>?</text>'));
  assert.doesNotMatch(ui.region('[data-plot]'),/9 м(?!\/)|18 м/);
  await ui.submit('18');
  assert.match(ui.region('.lb-feedback'),/18 м[\s\S]*9 м/);
  ui.close();
  const again=tab({ledger});
  assert.match(again.html,/Решено 2 из 43/);
  again.close();
});

test('absolute tolerance around a rounded decimal, units and preserved remote draft',async()=>{
  const ui=tab();
  for(const [raw,ok] of [['17,9949',false],['17.995',true],['18,005',true],['18.0051',false]]) {
    ui.input('answer',raw);
    const field=ui.select('[data-lb="answer"]');
    ui.refresh();
    assert.equal(ui.select('[data-lb="answer"]'),field);
    assert.equal(field.value,raw);
    await ui.submit();
    checkEvent(ui.writes.at(-1),ok);
  }
  assert.equal(ui.ledger.length,4);
  assert.match(ui.region('[data-progress]'),/Решено 1 из 43/);
  ui.close();
});

const keys=['48 м','9 м','5 м/с²','Удвоилось','В 9 раз','42 кДж','1,5 А','4 Ом','12 м/с','Одна восьмая'];
const reviewed=[1,3,9,13,18,23,29,32,37,38];
function answer(ui,index,ok=true,run=1) {
  const choices=buttons(ui.html).filter(b=>b.dataset.act==='choice');
  assert.equal(choices.length,3);
  assert.equal(new Set(choices.map(b=>b.label)).size,3);
  assert.equal(choices.filter(b=>b.label===keys[index]).length,1);
  const chosen=choices.find(b=>(b.label===keys[index])===ok);
  return ui.act('choice',{run,n:index+1,option:chosen.dataset.option});
}

test('quiz answer labels, remount, error review with return, best completed score and repeat',async()=>{
  const ledger=[];
  let ui=tab({ledger});
  ui.act('quiz');
  for(const run of [1,2]) {
    const score=run===1?8:0;
    if (run===2) ui.act('retry');
    for (let i=0;i<keys.length;i++) {
      const ok=run===1 && ![2,7].includes(i);
      if (i===5) {
        ui.close();
        ui=tab({ledger});
        assert.match(ui.html,/дано ответов 5 из 10/);
        if (run===1) assert.doesNotMatch(ui.html,/Лучший результат/);
        ui.act('quiz');
      }
      await answer(ui,i,ok,run);
      const row=ledger.at(-1);
      checkEvent(row,ok);
      assert.equal(row.id,'lab1-q-'+run+'-'+(i+1));
      assert.ok(ui.html.includes(row.detail));
      ui.act('continue');
    }
    assert.match(ui.html,new RegExp('Верных ответов '+score+' из 10'));
    assert.match(ui.html,/Лучший результат 8 из 10/);
    assert.deepEqual(ids(ui.html),reviewed);
    if (run===1) {
      ui.act('errors');
      assert.deepEqual(ids(ui.html),[9,32]);
      ui.act('open',{id:32});
      assert.equal(current(ui.html),32);
      ui.act('back');
      assert.deepEqual(ids(ui.html),[9,32]);
    }
  }
  assert.equal(ledger.length,20);
  ui.close();
});

test('two cached tabs choose opposite answers, one durable result, independent pupil and late disposal',async()=>{
  const ledger=[];
  let release;
  const gate=new Promise(resolve=>{ release=resolve; });
  const a=tab({ledger}), b=tab({ledger,beforeWrite:()=>gate}), c=tab({ledger,id:'s4'});
  for (const ui of [a,b,c]) ui.act('quiz');
  const pending=answer(b,0,false);
  assert.equal(b.select('.lb-wrap').inert,true);
  await answer(b,0,true);
  assert.equal(b.writes.length,1);
  await answer(a,0,true);
  await answer(c,0,false);
  release();
  await pending;
  assert.deepEqual(ledger.map(e=>[e.studentId,e.correct]),[['s1',true],['s4',false]]);
  assert.match(b.html,/>Верно<\/h2>/);
  assert.match(c.html,/>Пока неверно<\/h2>/);
  a.act('continue');
  await answer(a,1);
  b.refresh();
  b.act('continue');
  assert.match(b.html,/Вопрос 3 из 10 · Верно 2/);
  for (const ui of [a,b,c]) ui.close();
  let unblock;
  const late=tab({beforeWrite:()=>new Promise(resolve=>{unblock=resolve;})});
  const write=late.submit('18');
  late.close();
  unblock();
  await write;
  assert.equal(late.select('.lb-feedback').innerHTML,undefined);
});

test('linked and teacher progress, assistant isolation, no preview writes or foreign records',async()=>{
  const ledger=[
    {module:'lab',studentId:'s1',correct:true,id:'lab1-p-1-1'},
    {module:'lab',studentId:'s1',correct:true,id:'lab1-p-1-2'},
    {module:'lab',studentId:'s1',correct:true,id:'lab1-p-44-1'},
    {module:'lab',studentId:'s1',correct:false,id:'lab1-p-2-1'},
    {module:'exam',studentId:'s1',correct:true,id:'lab1-p-2-1'},
    {module:'lab',studentId:'s4',correct:true,id:'lab1-p-3-1'},
    {module:'lab',studentId:'s4',correct:true,id:'lab1-p-4-2'}
  ];
  for (const role of ['teacher','parent','assistant']) {
    const ui=tab({role,ledger});
    assert.match(ui.html,/Без сохранения/);
    if (role==='assistant') assert.doesNotMatch(ui.html,/Решено \d+ из 43/);
    else {
      assert.match(ui.html,/Решено 1 из 43/);
      assert.match(ui.html,/&lt;Ира &amp; &quot;А&quot;&gt;/);
    }
    if (role==='teacher') {
      ui.input('student','s4');
      ui.input('student','s999');
      assert.match(ui.html,/Решено 2 из 43/);
    } else assert.doesNotMatch(ui.html,/data-lb="student"/);
    await ui.submit('18');
    ui.act('quiz');
    for(let i=0;i<10;i++) {
      await answer(ui,i);
      ui.act('continue');
    }
    assert.match(ui.html,/Верных ответов 10 из 10/);
    ui.refresh();
    assert.doesNotMatch(ui.html,/Лучший результат 10/);
    assert.equal(ui.writes.length,0);
    if(role==='assistant') assert.equal(ui.reads,0);
    ui.close();
  }
  assert.equal(ledger.length,7);
});

test('all 1,024 self-assessments from 0 to 12, no saved score, no XP or official scale',()=>{
  const ui=tab();
  ui.act('calc');
  assert.match(ui.html,/Учебный пример/);
  assert.match(ui.html,/не влияет на оценки/);
  assert.match(ui.html,/0 из 12 баллов · 0 %/);
  const boxes=[...ui.html.matchAll(/<input\b[^>]*type="checkbox"[^>]*>/g)].map(m=>attrs(m[0]));
  assert.deepEqual(boxes.map(b=>Number(b.value)),range(10,0));
  let prev=0;
  for(let n=1;n<1024;n++) {
    const mask=n^(n>>1); // Gray code changes exactly one checkbox at a time.
    const i=Math.log2(mask^prev);
    ui.input('mark',i,Boolean(mask&(1<<i)));
    const sum=boxes.reduce((s,b,j)=>s+((mask>>j)&1)*(j<8?1:2),0);
    assert.equal(ui.select('[data-total]').textContent,sum+' из 12 баллов · '+Math.round(sum*100/12)+' %');
    prev=mask;
  }
  ui.act('clear');
  assert.match(ui.html,/0 из 12 баллов · 0 %/);
  ui.input('mark',9);
  assert.equal(ui.writes.length,0);
  ui.close();
  const fresh=tab({ledger:ui.ledger});
  fresh.act('calc');
  assert.match(fresh.html,/0 из 12 баллов · 0 %/);
  assert.equal(fresh.ledger.length,0);
  fresh.close();
});

test('local-only source scan, scoped registration and distinct series/parallel circuit drawings',()=>{
  const source=['app.js','style.css'].map(file=>readFileSync(join(__dirname,file),'utf8')).join('\n');
  assert.doesNotMatch(source,/(?:https?:|\/\/www\.|@import\b|\b(?:href|src)\s*=|\burl\s*\(|\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|indexedDB|localStorage|sessionStorage|eval)\b)/i);
  assert.doesNotMatch(source,/официальн|ЕГЭ|ОГЭ|\bXP\b|api\.(?:set|update|batch)\s*\(/i);
  const series=tab({params:{scenario:31}}), parallel=tab({params:{scenario:32}});
  for(const ui of [series,parallel]) {
    ui.input('y',8);
    const scene=ui.region('[data-scene]');
    assert.match(scene,/>R₁<[\s\S]*>R₂</);
    const heights=[...scene.matchAll(/<text\b[^>]* y="([^"]+)"[^>]*>R[₁₂]</g)].map(m=>+m[1]);
    assert.equal(heights.length,2);
    assert.equal(heights[0]===heights[1],ui===series);
    ui.close();
  }
});
