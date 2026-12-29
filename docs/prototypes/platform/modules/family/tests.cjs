'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')

const student = {id:'s1', name:'Ученик <01>', group:'g1'}
const other = {id:'s2', name:'Посторонний', group:'g2'}
const record = {consent:{id:'start',granted:true,by:'p1',at:Date.now()}}
const at = day => +new Date(day + 'T12:00:00')
function setup(role='parent', initial=record, parent={id:'p1',child:'s1'}) {
  let module, watcher, active = true, counter = 0
  const apiCalls = [], handlers = {}, alert = {}, downloads = [], routes = []
  const state = {
    record:structuredClone(initial), today:'2026-12-29', events:[],nodes:{},
    'office/public':{lessons:[]}, 'work/public':{tasks:[]}
  }
  const context = {
    DD:{register(id,m){ assert.equal(id,'family'); module = m }},
    document:{createElement(tag) {assert.equal(tag,'a');return {click(){downloads.push(this.download)}}}},
    window:{print(){state.printed=true;state.printView=root.innerHTML}},Blob,
    URL:{createObjectURL(blob){state.file=blob;return 'blob:test'},revokeObjectURL(){}},
    setTimeout(fn){fn()}
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),context)
  const root = {
    innerHTML:'',
    addEventListener(name, fn){handlers[name]=fn},
    removeEventListener(name, fn){assert.equal(handlers[name],fn);delete handlers[name]},
    querySelector(sel){return sel === '[role="alert"]' ? alert : state.nodes[sel] || null}
  }
  const api = {
    user:role === 'parent' ? {role,...parent} : {role,id:'t1'},
    students:[student,other,{id:'s4',name:'Ученик 04',group:'g2'}],studentId:'s2',params:{studentId:'s2'},
    esc:v=>String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
    get(key, fallback){apiCalls.push(key);return structuredClone(state.record ?? fallback)},
    read(mod,key,fallback){apiCalls.push(mod+'/'+key);return structuredClone(state[mod+'/'+key] ?? fallback)},
    results(){apiCalls.push('results');return state.events},today:()=>state.today,
    watch(fn){watcher=fn;return ()=>{active=false}},toast(){},uid:()=>String(++counter),
    async update(key, reducer) {
      assert.equal(role,'parent')
      assert.equal(key,'family:' + parent.child)
      if (state.pending) await state.pending
      if (state.fail) throw Error('write')
      state.record = reducer(state.fresh ?? state.record)
      return structuredClone(state.record)
    },
    go(id,params){routes.push([id,params.studentId])}
  }
  const dispose = module.mount(root,api)
  const click = action => handlers.click({target:{closest:()=>({dataset:{family:action}})}})
  const survey = (note='Комментарий',rating='8',trend='1') => {
    const form = {dataset:{month:state.today.slice(0,7)}, elements:{rating:{value:rating},trend:{value:trend},note:{value:note}}}
    handlers.input({target:{form}})
    handlers.submit({target:form,preventDefault(){}})
    return new Promise(resolve=>setImmediate(resolve))
  }
  const refresh = () => { if (active) watcher?.() }
  return {state,api,apiCalls,click,handlers,alert,html:()=>root.innerHTML,refresh,dispose,survey,downloads,routes}
}

test('linked child only; absent consent, grant, withdrawal, remount', async () => {
  const x = setup('parent',{})
  assert.doesNotMatch(x.html(),/Посещено|Посторонний/)
  assert.deepEqual(x.apiCalls,['family:s1'])
  await x.click('grant')
  assert.match(x.html(),/Посещено/)
  assert.equal(x.state.record.consent.granted,true)
  x.click('ledger')
  assert.deepEqual(x.routes,[['ledger','s1']])
  x.click('confirm')
  x.click('cancel')
  assert.equal(x.state.record.history.length,1)
  x.click('confirm')
  await x.click('withdraw')
  assert.equal(x.state.record.history.length,2)
  assert.equal(x.state.record.consent.granted,false)
  assert.doesNotMatch(x.html(),/Посещено/)
  assert.ok(!x.apiCalls.some(k=>k.includes('s2')))
  assert.doesNotMatch(setup('parent',x.state.record).html(),/Посещено/)
  x.dispose()
  assert.deepEqual(x.handlers,{})
})

test('student and assistant never read a family record', () => {
  for (const role of ['student','assistant']) {
    const x = setup(role)
    assert.deepEqual(x.apiCalls,[])
    assert.deepEqual(x.handlers,{})
    x.dispose()
  }
})

test('HQ fourth family starts closed, grants access only for s4 and can withdraw', async () => {
  const x = setup('parent',{}, {id:'p4',child:'s4'})
  assert.deepEqual(x.apiCalls,['family:s4'])
  assert.doesNotMatch(x.html(),/fm-sheet/)
  await x.click('grant')
  assert.equal(x.state.record.consent.by,'p4')
  assert.ok(x.apiCalls.includes('work/home:s4'))
  assert.ok(!x.apiCalls.some(key => /:s[12]/.test(key)))
  assert.match(x.html(),/Ученик 04/)
  x.click('ledger')
  assert.deepEqual(x.routes,[['ledger','s4']])
  x.click('confirm')
  await x.click('withdraw')
  assert.equal(x.state.record.consent.granted,false)
  assert.doesNotMatch(x.html(),/fm-sheet/)
})

test('teacher selects one visible pupil and cannot act for parent', () => {
  const x = setup('teacher')
  assert.ok(x.apiCalls.includes('family:s2'))
  assert.doesNotMatch(x.html(),/<form|Отозвать|Дать согласие/)
  x.handlers.input({target:{name:'pupil',value:'s1'}})
  assert.ok(x.apiCalls.includes('family:s1'))
  assert.match(x.html(),/Ученик &lt;01&gt;/)
})

test('calendar boundaries, own results, cancellation, last grade, printable report',async () => {
  const x = setup()
  const lesson = {id:'l1',title:'Мощность',start:'2026-12-28T16:30',group:'g1'}
  x.state['office/public'].lessons = [lesson,{...lesson,id:'l2',title:'Отменено',cancelled:true},
    {...lesson,id:'l3',title:'Чужая группа',group:'g2'}, {...lesson,id:'l4',title:'Воскресенье',start:'2026-12-27T23:59'}]
  x.state['office/home:s1'] = {attendance:{l1:'present'}}
  x.state['work/public'].tasks = [{id:'a',group:'g1',title:'<img src=x>',due:'2027-01-03T23:59'}]
  x.state['work/home:s1'] = {grades:[{taskId:'a',score:1,max:3},{taskId:'a',score:3,max:3,comment:'Личный текст'}]}
  x.state.events = [{studentId:'s1',at:at('2026-12-29'),correct:true,detail:'Скрыть'},
    {studentId:'s2',at:at('2026-12-29'),correct:false},{studentId:'s1',at:at('2026-12-27'),correct:false}]
  x.state['ledger/home:s1'] = {balance:675}
  x.refresh()
  assert.match(x.html(),/Мощность/)
  assert.match(x.html(),/3 из 3/)
  assert.match(x.html(),/К оплате 675/)
  assert.doesNotMatch(x.html(),/Чужая группа|Отменено|Воскресенье|Личный текст|<img|Скрыть|1 из 2/)
  await x.click('download')
  assert.equal(x.downloads.length,1)
  const text = await x.state.file.text()
  assert.match(text,/&lt;img src=x&gt;/)
  assert.doesNotMatch(text,/Скрыть|Личный текст|675|<img|<script|Посторонний|Согласие/)
  await x.click('print')
  assert.ok(x.state.printed)
  x.click('month')
  assert.match(x.html(),/Воскресенье/)
  assert.doesNotMatch(x.html(),/3 из 3/)
  x.click('week')
  x.click('previous')
  assert.match(x.html(),/Воскресенье/)
  assert.doesNotMatch(x.html(),/Мощность/)
})

test('one poll per calendar month, escaped note, remote withdrawal', async () => {
  const x = setup()
  await x.survey('<script>текст</script>')
  assert.match(x.html(),/&lt;script&gt;/)
  assert.doesNotMatch(x.html(),/<form|<script>/)
  await x.survey()
  assert.equal(x.state.record.polls.length,1)
  x.state.today = '2027-01-01'
  x.refresh()
  assert.match(x.html(),/<form/)
  await x.survey('Следующий месяц','0','0')
  assert.equal(x.state.record.polls.length,2)
  x.state.record.consent = {granted:false,id:'remote'}
  x.refresh()
  assert.doesNotMatch(x.html(),/Следующий месяц|Посещено|<form/)
})

test('failed storage stays closed and exposes an error',async () => {
  const x = setup('parent',{})
  x.state.fail = true
  await x.click('grant')
  assert.match(x.alert.textContent,/Не удалось/)
  assert.doesNotMatch(x.html(),/Посещено/)
})

test('a delayed broadcast after withdrawal cannot authorize download, print or a new poll',async () => {
  for (const action of ['download','print','poll']) {
    const x = setup()
    x.state.fresh = {consent:{granted:false,id:'new-revision'}}
    if (action === 'poll') await x.survey()
    else await x.click(action)
    assert.equal(x.downloads.length,0)
    assert.ok(!x.state.printed)
    assert.ok(!x.state.record.polls)
    assert.doesNotMatch(x.html(),/Посещено|<form/)
    assert.match(x.html(),/Согласие изменилось/)
  }
})

test('weekly comparison uses equal elapsed days and matches physics skills',() => {
  const x = setup()
  const attempt = (day,correct,skill=18,studentId='s1') => ({at:at(day),studentId,correct,skill})
  x.state.events = [
    attempt('2026-12-21',false),attempt('2026-12-22',false),attempt('2026-12-23',true),
    attempt('2026-12-28',false),attempt('2026-12-29',true),attempt('2026-12-30',true),
    attempt('2026-12-28',true,2),attempt('2026-12-28',false,7,'s2')
  ]
  x.refresh()
  assert.match(x.html(),/Верных ответов — 67%/)
  assert.match(x.html(),/\+50 п\. п\. · было 0 из 2/)
  assert.match(x.html(),/Что получилось без ошибок<\/b> «Ускорение»/)
  assert.match(x.html(),/Что повторить<\/b> «Закон Ома»/)
  assert.doesNotMatch(x.html(),/Энергия/)
})

test('leap day, invalid dates, future and unmarked lessons',() => {
  const x = setup()
  x.state.today = '2024-03-01'
  const lesson = (id,day) => ({id,group:'g1',title:id,start:day+'T09:00'})
  x.state['office/public'].lessons = [
    lesson('Волны','2024-02-29'),lesson('Импульс','2024-02-30'),lesson('Нагревание','2024-03-01'),
    lesson('Заряд','2024-03-02'),lesson('Оптика','2024-02-28')
  ]
  x.state['office/home:s1'] = {attendance:{'Волны':'present','Оптика':'absent','Заряд':'present'}}
  x.refresh()
  assert.match(x.html(),/Посещено занятий<\/span><strong>1 из 2/)
  assert.match(x.html(),/Запланировано/)
  assert.doesNotMatch(x.html(),/Импульс/)
  x.click('month')
  assert.doesNotMatch(x.html(),/Волны/)
  x.click('previous')
  assert.match(x.html(),/Волны/)
  assert.doesNotMatch(x.html(),/Нагревание/)
  x.click('next')
  assert.match(x.html(),/Нагревание/)
})

test('latest valid publication only, redo remains open, no private content exported',async () => {
  const x = setup()
  const task = {group:'g1',title:'Сила упругости',due:'2026-12-29T17:05',id:'a'}
  x.state['work/public'].tasks = [task,{...task,id:'b',title:'Линзы'},{...task,id:'c',title:'Чужое',group:'g2'}]
  x.state['work/home:s1'] = {grades:[
    {taskId:'a',score:3,max:3},{taskId:'a',score:1,max:3,redo:true},{taskId:'a',score:90,max:3}
  ]}
  x.state['ledger/home:s1'] = {balance:-321}
  x.refresh()
  await x.survey('Секретный отзыв')
  assert.match(x.html(),/Аванс 321/)
  assert.match(x.html(),/Зачтено заданий<\/span><strong>0 из 2/)
  assert.match(x.html(),/Доработать · 1 из 3/)
  assert.match(x.html(),/Нет оценки/)
  assert.doesNotMatch(x.html(),/Чужое|90 из 3/)
  await x.click('download')
  const output = await x.state.file.text()
  assert.match(output,/17:05/)
  assert.doesNotMatch(output,/Секретный отзыв|Аванс|Согласие|data-family|<script|<button|<form/)
})

test('an unrelated remote change leaves the live form intact and preserves drafts across period switches',() => {
  const x = setup()
  const form = {dataset:{month:'2026-12'},elements:{rating:{value:'10'},trend:{value:'1'},note:{value:'<черновик>'}}}
  x.handlers.input({target:{form}})
  const before = x.html()
  x.state.nodes['.fm-sheet'] = {}
  x.state.nodes['.fm-payment'] = {}
  x.state['ledger/home:s1']={balance:37,dueDate:'2026-12-20'}
  x.refresh()
  assert.equal(x.html(),before)
  assert.match(x.state.nodes['.fm-payment'].outerHTML,/К оплате 37/)
  assert.match(x.state.nodes['.fm-payment'].outerHTML,/Срок оплаты истёк/)
  x.click('month')
  assert.match(x.html(),/&lt;черновик&gt;/)
  assert.match(x.html(),/selected value="10"/)
  x.state.record.consent={id:'withdrawn',by:'p1',granted:false}
  x.refresh()
  x.state.record.consent={id:'again',by:'p1',granted:true}
  x.refresh()
  assert.doesNotMatch(x.html(),/черновик/)
})

test('disposed pending exports have no side effects in a new mount',async () => {
  for (const action of ['print','download']) {
    const x = setup()
    let finish
    x.state.pending = new Promise(resolve=>{finish=resolve})
    const pending = x.click(action)
    x.dispose()
    finish()
    await pending
    assert.ok(!x.state.printed && !x.state.file)
  }
})

test('only the earliest unpaid amount is paired with the deadline in a multi-date balance', async () => {
  const x = setup()
  x.state.today = '2028-03-10'
  const projection = {balance:650,dueDate:'2028-03-09',nextAmount:350}
  const panel = () => x.html().match(/<section class="fm-payment">([\s\S]*?)<\/section>/)[1].replace(/<[^>]+>/g,'')
  x.state['ledger/home:s1'] = projection
  x.refresh()
  assert.match(panel(),/К оплате 650 ₽/)
  assert.match(panel(),/первый неоплаченный платёж — 350 ₽\. Срок оплаты истёк 9 мар/)
  assert.doesNotMatch(panel(),/Просрочено 650|Просрочено 350/)
  assert.ok(!x.apiCalls.includes('ledger/staff'))
  await x.click('download')
  assert.doesNotMatch(await x.state.file.text(),/650 ₽|350 ₽/)
  projection.dueDate = '2028-03-10'
  x.refresh()
  assert.match(panel(),/350 ₽\. Срок оплаты сегодня/)
  projection.dueDate = '2028-03-15'
  x.refresh()
  assert.match(panel(),/350 ₽\. Срок оплаты — 15 мар/)
  assert.doesNotMatch(panel(),/истёк/)
  projection.dueDate = '2028-03-09'
  for (const amount of [undefined,0,-1,700,350.5,'350']) {
    projection.nextAmount = amount
    x.refresh()
    assert.match(panel(),/К оплате 650 ₽/)
    assert.match(panel(),/уточните в расчётах/)
    assert.doesNotMatch(panel(),/9 мар|350 ₽|700 ₽/)
  }
  projection.balance = projection.nextAmount = 300
  projection.dueDate = '2028-03-15'
  x.refresh()
  assert.match(panel(),/К оплате 300 ₽Срок оплаты — 15 мар/)
  assert.doesNotMatch(panel(),/истёк|первый неоплаченный/)
})

test('poll rejects bad scores, oversized notes and a concurrent same-month response',async () => {
  const x = setup()
  await x.survey('bad','11')
  await x.survey('x'.repeat(401))
  await x.survey('bad','5','9')
  assert.equal(x.state.record.polls,undefined)
  x.state.fresh = {...x.state.record,polls:[{month:'2026-12',rating:6,trend:1,note:'Первый'}]}
  await x.survey('Второй')
  assert.equal(x.state.fresh.polls.length,1)
  assert.equal(x.state.record.polls,undefined)
  x.state.record = x.state.fresh
  x.refresh()
  assert.match(x.html(),/Первый/)
  assert.doesNotMatch(x.html(),/Второй/)
  x.click('draft')
  assert.match(x.html(),/Второй/)
  assert.equal(x.state.record.polls.length,1)
})

test('Sunday to Monday rollover retains the visible week for download and print until refresh', async () => {
  for (const role of ['parent','teacher']) {
    const x = setup(role)
    if (role === 'teacher') x.handlers.input({target:{name:'pupil',value:'s1'}})
    x.state.today = '2026-12-27'
    const task = (title,day) => ({id:title,title,group:'g1',due:'2026-12-'+day+'T12:00'})
    x.state['work/public'].tasks = [task('Волны','27'),task('Заряд','28')]
    x.refresh()
    const date = text => text.match(/<p role="status">([^<]+)<\/p>/)?.[1]
    const visible = date(x.html())
    assert.ok(visible)
    const classes = new Set()
    x.state.nodes['.fm-wrap'] = {classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}}
    x.state.today = '2026-12-28'
    await x.click('download')
    await x.click('print')
    assert.equal(classes.size,0)
    assert.match(x.downloads[0],/2026-12-21-2026-12-27\.html$/)
    for (const report of [await x.state.file.text(),x.state.printView]) {
      assert.equal(date(report),visible)
      assert.match(report,/Волны/)
      assert.doesNotMatch(report,/Заряд/)
    }
    x.refresh()
    assert.notEqual(date(x.html()),visible)
    assert.match(x.html(),/Заряд/)
    assert.doesNotMatch(x.html(),/Волны/)
  }
})
