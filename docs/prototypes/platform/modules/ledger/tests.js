'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const script = fs.readFileSync(path.join(import.meta.dirname,'app.js'),'utf8');
const box = {DD:{register(id,m) { assert.equal(id,'ledger'); this.module = m; }}};
vm.runInNewContext(script.replace("DD.register('ledger', {mount});",
  "DD.register('ledger', {mount,summary,change,home,recurring,save,monthly,statement,spreadsheet,correction});"),box);
const {mount,summary,change,home,recurring,save,monthly,statement,spreadsheet,correction} = box.DD.module;
const today = '2026-02-10';
const blank = () => ({entries:[],changes:[],checks:[],revision:null});
function fixture() {
  let i = 0, data = {};
  return {
    today:()=>today,uid:()=>`id-${++i}`, user:{id:'t1',role:'teacher'},
    students:[{id:'s1',name:'Ученик 01'},{id:'s2',name:'Ученик 02'}],
    get:(k,d)=>structuredClone(data[k] ?? d),
    batch: async pairs => {
      const draft = structuredClone(data);
      for (const [k,fn] of pairs) draft[k] = fn(draft[k]);
      data = draft;
    }
  };
}
const add = (api,b,kind,amount,date=today,due=today,through=due) =>
  change(b,kind,{date,amount,due,through},null,'2026-02',api);

test('Earliest due first, partial payment, prepaid service and overdue cut-off',()=>{
  const api = fixture();
  let book = add(api,blank(),'charge',1200);
  book = add(api,book,'charge',500,today,'2026-02-02');
  book = add(api,book,'payment',350);
  const view = home(book,today);
  assert.equal(view.balance,1350);
  assert.equal(view.dueDate,'2026-02-02');
  assert.equal(view.nextAmount,150);
  assert.equal(view.paidThrough,null);
  assert.equal(summary(book.entries,today).overdue,150);
  book = add(api,book,'payment',150);
  assert.equal(home(book,today).paidThrough,'2026-02-02');
  assert.equal(summary(book.entries,today).overdue,0);
  book = add(api,book,'payment',1300);
  assert.equal(home(book,today).balance,-100);
  assert.equal(home(book,today).paidThrough,today);
  assert.equal(home(book,today).dueDate,null);
});

test('Month check and correction keep private history and invalidate the match',()=>{
  const api = fixture();
  const month = '2026-02';
  let book = add(api,blank(),'payment',850);
  const id = book.entries[0].id;
  assert.throws(()=>change(book,'check',{amount:100},null,month,api),/не совпали/);
  book = change(book,'check',{amount:850},null,month,api);
  assert.equal(book.checks.length,1);
  book = change(book,'correct',{amount:550,date:today,reason:'private'},id,month,api);
  assert.equal(book.checks.length,0);
  assert.equal(book.changes[0].before.amount,850);
  assert.equal(monthly(book.entries,month).payment,550);
  assert.doesNotMatch(JSON.stringify(home(book,today)),/private|checks|changes/);
  book = change(book,'correct',{void:'yes',reason:'duplicate'},id,month,api);
  assert.equal(home(book,today).balance,0);
  assert.equal(book.changes.length,2);
});

test('Month-end preview uses original day including leap years and validates input',()=>{
  assert.equal(recurring('2028-01-31',800).map(r=>r.date).join(), '2028-01-31,2028-02-29,2028-03-31');
  assert.throws(()=>recurring('2026-02-29',12));
  for (const bad of ['','0','-1','1e3','1.5','<svg>',Infinity,'1000000000']) assert.throws(()=>recurring(today,bad));
  assert.throws(()=>add(fixture(),blank(),'payment',10,'2026-02-11'));
});

test('Stale tabs cannot overwrite fresh records and independent books survive',async()=>{
  const api = fixture();
  const a = add(api,blank(),'charge',640);
  const b = add(api,blank(),'payment',150);
  await save(api,'s1',blank(),a);
  await assert.rejects(save(api,'s1',blank(),b), /вкладке/);
  await save(api,'s2',blank(),b);
  assert.equal(api.get('home:s1').balance,640);
  assert.equal(api.get('home:s2').balance,-150);
  assert.equal(api.get('staff').books.s1.entries.length,1);
  for (const user of [{role:'teacher',id:'t2'},{role:'assistant'},{role:'parent'},{role:'student'}]) {
    await assert.rejects(save({...api,user},'s1',a,b));
  }
});

test('Month statements and dated CSV include only whitelisted, formula-safe cells',()=>{
  const api = fixture();
  const month = '2026-02';
  let b = add(api,blank(),'payment',450,'2026-01-31');
  b = add(api,b,'charge',900);
  b = add(api,b,'payment',200);
  b = change(b,'check',{amount:200},null,month,api);
  b.notes = 'private-note';
  api.students[0].name = '\t=cmd;"example"\nline';
  const lines = statement(api.students,{s1:b},month,today);
  assert.equal(lines[0].opening,-450);
  assert.equal(lines[0].closing,250);
  assert.equal(lines[0].checked,today);
  const csv = spreadsheet(api.user,lines);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.equal(csv.split('\r\n').length,4);
  assert.ok(csv.includes(`"'=cmd;""example"" line";"2026-02";"2026-02-10";-450;900;200;250;250;0;0;`));
  assert.doesNotMatch(csv,/private-note|s1|revision|id-/);
  for (const name of ['+123','@test','-42','\r =1','＝1']) {
    lines[0].person.name = name;
    assert.ok(spreadsheet(api.user,lines).split('\r\n')[1].startsWith(`"'`));
  }
  for (const user of [{id:'t2',role:'teacher'},{id:'p1',role:'parent'},{id:'t1',role:'assistant'}]) {
    assert.throws(()=>spreadsheet(user,lines));
  }
  assert.throws(()=>statement(api.students,{},'',today));
});

test('Moving a receipt reopens both months, leaving other months unchanged',()=>{
  const api = fixture();
  let b = add(api,blank(),'payment',950);
  for (const [month,amount] of [['2025-12',0],['2026-01',0],['2026-02',950]]) {
    b = change(b,'check',{amount},null,month,api);
  }
  const id = b.entries[0].id;
  const fields = {amount:950,date:'2026-01-31',reason:'date'};
  assert.equal(correction(b,id,fields,today).recheck.join(','),'2026-01,2026-02');
  assert.throws(()=>change(b,'correct',{...fields,reason:' '},id,'2026-02',api));
  b = change(b,'correct',fields,id,'2026-02',api);
  assert.equal(b.checks.length,1);
  assert.equal(b.checks[0].month,'2025-12');
  assert.equal(monthly(b.entries,'2026-01').payment,950);
  assert.equal(monthly(b.entries,'2026-02').payment,0);
  b = change(b,'correct',{void:'yes',reason:'cancel'},id,'2026-01',api);
  assert.throws(()=>change(b,'correct',{void:'yes',reason:'cancel'},id,'2026-01',api));
});

test('A shared service date is covered only after all charges for it are paid',()=>{
  const api = fixture();
  let b = add(api,blank(),'charge',600);
  b = add(api,b,'charge',600);
  b = add(api,b,'payment',900);
  assert.equal(home(b,today).paidThrough,null);
  assert.equal(home(b,today).nextAmount,300);
  assert.equal(home(b,today).history.length,1);
  assert.equal(home(add(api,b,'payment',300),today).paidThrough,today);
});

test('A conflict on home rolls back the entire write',async()=>{
  const api = fixture();
  await api.batch([['home:s1',()=>({balance:800,revision:'new'})]]);
  await assert.rejects(save(api,'s1',blank(),add(api,blank(),'charge',500)),/вкладке/);
  assert.equal(api.get('staff'),undefined);
  assert.equal(api.get('home:s1').balance,800);
});

const esc = s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function surface(api) {
  const listeners = new Map(), nodes = new Map(), reads = [];
  let watch;
  const querySelector = key=>{
    if (!nodes.has(key)) nodes.set(key,{value:key==='[data-month]'?'2026-02':'',focus(){}});
    return nodes.get(key);
  };
  const root = {
    querySelector,querySelectorAll:()=>[],
    addEventListener:(name,fn)=>listeners.set(name,fn),
    removeEventListener:(name,fn)=>{ assert.equal(listeners.get(name),fn); listeners.delete(name); }
  };
  const get = (k,d)=>{reads.push(k);return api.get(k,d);};
  const dispose = mount(root,{...api,esc,get,toast(){},watch:fn=>{watch=fn;return ()=>{watch=null;};}});
  const click = (action,id)=>listeners.get('click')({target:{closest:()=>({dataset:{action,id}})}});
  const submit = fields=>listeners.get('submit')({target:{fields},preventDefault(){}});
  return {root,reads,click,submit,q:querySelector,refresh:()=>watch?.(),close:()=>{
    dispose();
    assert.ok(!watch);
    assert.equal(listeners.size,0);
  }};
}

test('Parent ignores forged pupil selection, staff-only records and actions',async()=>{
  const api = fixture();
  let b = add(api,blank(),'charge',700);
  b = add(api,b,'payment',300);
  b = change(b,'correct',{amount:400,date:today,reason:'<img>private'},b.entries[1].id,'2026-02',api);
  await save(api,'s1',blank(),b);
  const parent = surface({...api,user:{role:'parent',child:'s1'},params:{studentId:'s2'}});
  assert.deepEqual(parent.reads,['home:s1']);
  assert.match(parent.root.innerHTML,/Ученик 01/);
  assert.match(parent.root.innerHTML,/К оплате 300/);
  assert.match(parent.root.innerHTML,/400/);
  assert.doesNotMatch(parent.root.innerHTML,/Ученик 02|private|data-action|CSV|700|<img>/);
  parent.refresh();
  assert.deepEqual(parent.reads,['home:s1','home:s1']);
  parent.close();
  const teacher = surface({...api,params:{studentId:'s1'}});
  assert.match(teacher.root.innerHTML,/&lt;img&gt;private/);
  assert.doesNotMatch(teacher.root.innerHTML,/<img>/);
  assert.match(teacher.root.innerHTML,/Скачать CSV/);
  teacher.close();
  for (const user of [{role:'assistant'},{role:'teacher',id:'t2'},{role:'student'},{role:'parent',child:'s9'}]) {
    const denied = surface({...api,user});
    assert.deepEqual(denied.reads,[]);
    assert.match(denied.root.textContent,/Нет доступных/);
    denied.close();
  }
});

box.FormData = class {constructor(target){return Object.entries(target.fields);}};
test('Preview has no writes, pending save is deduplicated and survives remount',async()=>{
  const api = fixture();
  const ui = surface(api);
  ui.click('preview');
  await ui.submit({amount:'400',date:'2028-01-31'});
  assert.match(ui.q('output').innerHTML,/29\.02\.2028/);
  assert.equal(api.get('staff'),undefined);
  ui.click('close');
  ui.click('payment');
  const first = ui.submit({amount:200,date:today});
  await ui.submit({amount:200,date:today});
  await first;
  ui.close();
  assert.equal(api.get('home:s1').balance,-200);
  const again = surface(api);
  assert.match(again.root.innerHTML,/Аванс 200/);
  again.close();
});

test('Remote commit leaves the draft open, rejects stale save and refreshes on close',async()=>{
  const api = fixture(), ui = surface(api);
  ui.click('payment');
  const draft = ui.q('[data-form]').innerHTML;
  await save(api,'s1',blank(),add(api,blank(),'charge',640));
  ui.refresh();
  assert.equal(ui.q('[data-form]').innerHTML,draft);
  assert.match(ui.q('[data-remote]').textContent,/вкладке/);
  await ui.submit({date:today,amount:250});
  assert.match(ui.q('[data-error]').textContent,/Закройте форму/);
  assert.equal(api.get('home:s1').balance,640);
  ui.click('close');
  assert.match(ui.root.innerHTML,/К оплате 640/);
  ui.close();
});

test('Statement above a single posting limit can still be reconciled',()=>{
  const api = fixture();
  let book = add(api,blank(),'payment',999999999);
  book = add(api,book,'payment',12);
  const next = change(book,'check',{amount:'1000000011'},null,'2026-02',api);
  assert.equal(next.checks[0].amount,1000000011);
  assert.throws(()=>add(api,book,'payment',1000000000));
  assert.throws(()=>change(book,'check',{amount:'9007199254740992'},null,'2026-02',api));
});

test('Charge, reconciliation, correction and void run through the registered module',async()=>{
  const api = fixture();
  const ui = surface(api);
  ui.click('charge');
  await ui.submit({amount:1200,date:today,through:'2026-02-24',due:'2026-02-09'});
  ui.click('payment');
  await ui.submit({amount:700,date:today});
  ui.click('check');
  await ui.submit({amount:800});
  assert.match(ui.q('[data-error]').textContent,/В выписке на 100/);
  await ui.submit({amount:700});
  const payment = api.get('staff').books.s1.entries[1];
  assert.match(ui.root.innerHTML,/Поступления сверены/);
  ui.q('form').fields = {date:today,amount:900};
  ui.click('correct',payment.id);
  assert.match(ui.q('[data-delta]').textContent,/К оплате 500.*К оплате 300.*сверку/);
  await ui.submit({amount:900,date:today,reason:'amount'});
  assert.equal(api.get('home:s1').balance,300);
  assert.doesNotMatch(ui.root.innerHTML,/Поступления сверены/);
  ui.q('form').fields = {void:'yes'};
  ui.click('correct',payment.id);
  await ui.submit({void:'yes',reason:'refund recorded in error'});
  assert.equal(api.get('home:s1').balance,1200);
  assert.equal(api.get('home:s1').history.length,0);
  assert.equal(api.get('staff').books.s1.changes.length,2);
  ui.close();
});

test('Invalid or malicious backup fields do not become markup',()=>{
  const api = fixture();
  for (const record of [{balance:'<img>'},{balance:500,history:[{date:today,kind:'payment',amount:'<img>'}]}]) {
    const ui = surface({...api,user:{role:'parent',child:'s1'},get:()=>record});
    assert.match(ui.root.innerHTML,/role="alert"/);
    assert.doesNotMatch(ui.root.innerHTML,/<img>/);
    ui.close();
  }
  const absent = surface({...api,user:{role:'parent',child:'s1'}});
  assert.match(absent.root.innerHTML,/Расчётов пока нет/);
  absent.close();
});
