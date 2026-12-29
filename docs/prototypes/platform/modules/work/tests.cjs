'use strict'
// Exercise the registered module against in-memory contract doubles. No browser, disk writes or packages.
const test = require('node:test')
const assert = require('node:assert/strict')
const clone=structuredClone
let work
global.DD={register(name,module) {assert.equal(name,'work');work=module}}
require('./app.js')
delete global.DD
const students=['s1','s2','s3','s4'].map((id,i)=>({id,name:'Ученик '+id,group:i===3?'g2':'g1'}))
const tower={id:'work-tower',group:'g1',problemId:'tower',title:'Бросок с башни',due:'2099-05-01T18:00'}
const slope={id:'work-slope',group:'g2',problemId:'incline-acc',title:'Ускорение бруска',due:'2099-05-02T18:00'}
const example=(problemId,id=problemId)=>({...tower,problemId,id,title:problemId})
const photo='data:image/jpeg;base64,/9j/AA=='
const sleepGate=()=>{let resume;const wait=new Promise(ok=>{resume=ok});return {wait,resume}}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const attr=(s,k)=>s.match(new RegExp(k+'="([^"]*)"'))?.[1]||''
const decode=s=>s.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&')

// Only the selectors consumed by app.js are simulated. Rendering and native pointer capture remain host QA.
function surface() {
  const events={},fields={},nodes={},values=[]
  let markup='',picked=[]
  const basic=()=>({focus(){},select(){},scrollIntoView(){},setAttribute(){},textContent:'',value:''})
  const draw={...basic(),matches:q=>q==='[data-draw]',closest:q=>q==='[data-draw]'?draw:null,
    setPointerCapture(){},getBoundingClientRect:()=>({width:500,height:300,left:0,top:0})}
  const body={set innerHTML(html) {
    markup=html
    values.length=0
    picked=[]
    for (const key in fields) delete fields[key]
    for (const [,tag] of html.matchAll(/<input\b([^>]+)>/g)) {
      const name=attr(tag,'name')
      const obj={...basic(),name,value:decode(attr(tag,'value')),readOnly:/\breadonly\b/.test(tag)}
      if (name==='value') values.push(obj)
      if (name==='pick' && /\bchecked\b/.test(tag)) picked.push(obj)
      if (name==='score'&&!/\bchecked\b/.test(tag)) continue
      fields[name]=obj
    }
    for (const [,kind,name,inner] of html.matchAll(/<(select|textarea)\b[^>]*name="([^"]+)"[^>]*>([^]*?)<\/\1>/g)) {
      const options=[...inner.matchAll(/<option\b([^>]+)>/g)].map(m=>m[1])
      const option=options.find(s=>s.includes('selected'))||options[0]||''
      fields[name]={...basic(),name,value:decode(kind==='select'?attr(option,'value'):inner)}
    }
    for (const [,tag] of html.matchAll(/<button\b([^>]+)>/g)) {
      const key=attr(tag,'data-do')
      nodes['[data-do="'+key+'"]']={...basic(),disabled:/\bdisabled\b/.test(tag)}
    }
    nodes['[data-preview]']={...basic(),innerHTML:html.match(/<div data-preview[^>]*>(.*?)<\/div>/s)?.[1]||''}
  }}
  const root={
    querySelector(q) {
      if(q==='[data-body]')return body
      if(q==='[data-draw]')return markup.includes('data-draw')?draw:null
      if(q.includes(':not([readonly])'))return values.find(x=>!x.readOnly)
      if(q.startsWith('[name='))return fields[attr(q,'name')]||null
      if(q.startsWith('[data-do=')&&!markup.includes(q.slice(1,-1)))return null
      return nodes[q]??=basic()
    },
    querySelectorAll(q) {return q.includes('pick')?picked:q.includes('value')?values:[]},
    addEventListener(k,f){events[k]=f},removeEventListener(k,f){if(events[k]===f)delete events[k]},
    setAttribute(){},removeAttribute(){}
  }
  return {
    root,fields,draw,events,values,nodes,
    get html(){return markup},get message(){return nodes['[data-live]']?.textContent},
    set(name,value){fields[name]??={...basic(),name};fields[name].value=value},
    input(name){return events.input({target:{name}})},
    choose(...items){picked=items.map(value=>({value:String(value)}))},
    change(name,value){return events.change({target:{name,value}})},
    file(file){return events.change({target:{name:'photo',files:[file]}})},
    click(action,extra={}){const button={dataset:{do:action,...extra},setAttribute(){}};return events.click({target:{closest:()=>button}})},
    key(key){return events.keydown({target:draw,key,preventDefault(){}})},
    point(type,x,y) {events[type]({type,button:0,pointerId:1,target:draw,clientX:x,clientY:y,preventDefault(){}})}
  }
}
function fixture(ctx,tasks=[tower,slope]) {
  let n=0
  const db={public:{tasks}},results=[],routes=[],messages=[],reads=[],hooks=new Set(),transactions=[]
  const f={db,results,routes,messages,reads,hooks,transactions,open(role='student',params={},userId) {
    const id=userId||({teacher:'t1',assistant:'a1',student:'s1',parent:'p1'})[role]
    const group=id==='s4'?'g2':'g1'
    const visible=students.filter(s=>role==='teacher'||(role==='assistant'?s.group===group:s.id===(role==='parent'?'s1':id)))
    const ui=surface()
    const key=k=>k==='self'?'self:'+id:k
    const batch=async pairs=>{
      if (f.gate) await f.gate.wait
      const next=clone(db)
      for (const [k,fn] of pairs) {
        assert.ok(role==='teacher'||(role==='assistant'&&k==='team')||(role==='student'&&(k===id||k==='self')),'unauthorized write '+role+' '+k)
        next[key(k)]=clone(fn(next[key(k)]))
      }
      if (f.failCommit) throw Error('Не удалось сохранить')
      Object.assign(db,next)
      transactions.push(pairs.map(([k])=>key(k)))
      return pairs.map(([k])=>clone(next[key(k)]))
    }
    const api={user:{id,role,group},studentId:visible[0].id,students:visible,groups:[{id:'g1',name:'10 А'},{id:'g2',name:'10 Б'}].filter(g=>visible.some(x=>x.group===g.id)),
      params,esc,uid:()=>String(++n),today:()=>'2098-12-31',toast:m=>messages.push(m),
      go:(name,p)=>routes.push([name,p]),get:(k,d)=>{reads.push([role,k]);return clone(db[key(k)]??d)},
      beforeLeave:fn=>{ui.warning=fn;return ()=>{delete ui.warning}},
      batch,update:async(k,fn)=>(await batch([[k,fn]]))[0],
      watch:fn=>{hooks.add(fn);return ()=>hooks.delete(fn)},results:()=>clone(results),
      result:async event=>{
        if (f.failResult) throw Error('Журнал недоступен')
        assert.equal(event.studentId,id)
        assert.equal(typeof event.correct,'boolean')
        assert.ok(event.skill>=1&&event.skill<=25)
        assert.ok([0,1].includes(event.points))
        if (!results.some(r=>r.id===event.id&&r.studentId===id)) results.push({...event,module:'work'})
      }}
    ui.close=work.mount(ui.root,api)
    ctx.after(()=>ui.close())
    return ui
  }}
  return f
}
function fakePhoto(ctx) {
  const state={wait:null}
  global.Image=class {
    constructor(){this.naturalWidth=860;this.naturalHeight=570}
    async decode(){if (state.wait)await state.wait}
  }
  global.document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(){}}),toDataURL:()=>photo})}
  ctx.after(()=>{delete global.Image;delete global.document})
  return state
}
const pending=()=>({papers:{[tower.id]:[{id:'first',at:Date.now(),photo,ratio:.6,written:'<script>alert(1)</script>'}]}})

test('local deadline, selected group, scope, empty state, teardown',async ctx=>{
  const f=fixture(ctx,[]),empty=f.open()
  assert.match(empty.html,/пока нет заданий/)
  const teacher=f.open('teacher')
  teacher.set('due','2020-01-01T12:00')
  await teacher.click('assign')
  assert.equal(f.db.public.tasks.length,0)
  teacher.set('due','2099-02-29T12:00')
  await teacher.click('assign')
  assert.equal(f.db.public.tasks.length,0)
  teacher.set('due','2099-02-28T12:00')
  teacher.set('group','g2')
  await teacher.click('assign')
  assert.equal(f.db.public.tasks[0].group,'g2')
  assert.equal(f.db.public.tasks[0].problemId,'tower')
  for(const fn of f.hooks) fn()
  await empty.click('refresh')
  assert.doesNotMatch(empty.html,/Бросок с башни/)
  assert.match(f.open('student',{},'s4').html,/Бросок с башни/)
  empty.close()
  assert.equal(Object.keys(empty.events).length,0)
  assert.equal(f.hooks.size,2)
})

test('answer, hint and cooldown match the source; interrupted outcomes replay without XP duplication',async ctx=>{
  const f=fixture(ctx),s=f.open()
  s.values[0].value='2,3 с'
  await s.click('check')
  assert.equal(f.db.s1,undefined)
  assert.equal(f.results.length,0)
  s.values[0].value='9'
  await s.click('hint')
  assert.equal(s.values[0].value,'9')
  for (let i=0;i<3;i++) await s.click('check')
  assert.equal(f.db.s1.progress.tower.errors,3)
  assert.equal(f.results.length,3)
  assert.ok(f.db.s1.progress.tower.until>Date.now()+18000)
  await s.click('check')
  assert.equal(f.results.length,3)
  f.db.s1.progress.tower.until=0
  await s.click('refresh')
  s.values[0].value='2,3'
  f.failResult=true
  await s.click('check')
  assert.equal(f.db.s1.progress.tower.xp,5)
  assert.match(s.html,/Обновить журнал попыток/)
  f.failResult=false
  const reopened=f.open()
  await reopened.click('sync')
  assert.equal(f.results.length,4)
  assert.equal(f.results.at(-1).correct,true)
  await reopened.click('practice')
  reopened.values[0].value='2.3'
  await reopened.click('check')
  assert.equal(f.db.s1.progress.tower.practiced,true)
  assert.equal(f.db.s1.progress.tower.xp,5)
  assert.equal(f.results.length,5)
  await reopened.click('study')
  assert.deepEqual(f.routes.at(-1),['study',{skill:2,view:'errors'}])
  f.db.public.tasks.push(example('tower','again'))
  const duplicate=f.open('student',{taskId:'again'})
  assert.match(duplicate.html,/Верно · 5 XP/)
  await duplicate.click('check')
  assert.equal(f.results.length,5)
})

test('partial lock, multi-choice, skipped solution and retry with zero XP',async ctx=>{
  const f=fixture(ctx,['throw-height-range','throw-statements','throw-time'].map(x=>example(x)))
  const s=f.open()
  s.values[0].value='5'
  s.values[1].value='30'
  await s.click('check')
  assert.equal(s.values[0].readOnly,true)
  s.values[1].value='34,5'
  await s.click('check')
  assert.equal(f.db.s1.progress['throw-height-range'].xp,16)
  s.change('task','throw-statements')
  s.choose(3,2,0)
  await s.click('check')
  assert.equal(f.db.s1.progress['throw-statements'].xp,10)
  s.change('task','throw-time')
  await s.click('show')
  assert.equal(f.db.s1.progress['throw-time'].xp,0)
  await s.click('practice')
  s.values[0].value='2'
  await s.click('check')
  assert.equal(f.db.s1.progress['throw-time'].xp,0)
  assert.equal(f.results.length,4)
})

test('a replaced, unreadable, removed or superseded file cannot be submitted; hint keeps preview',async ctx=>{
  const state=fakePhoto(ctx), f=fixture(ctx,[tower,example('throw-time')]), s=f.open()
  const slow=sleepGate()
  state.wait=slow.wait
  const pending=s.click('sample')
  assert.ok(s.nodes['[data-do="send"]'].disabled)
  await s.click('send')
  assert.equal(f.db.s1,undefined)
  const bad=new Blob(['<svg>bad</svg>'],{type:'image/png'})
  await s.file(bad)
  slow.resume()
  await pending
  assert.equal(s.nodes['[data-preview]'].innerHTML,'')
  await s.click('send')
  assert.equal(f.db.s1,undefined)
  state.wait=null
  await s.click('sample')
  assert.match(s.nodes['[data-preview]'].innerHTML,/<img/)
  await s.file(bad)
  await s.click('send')
  assert.equal(f.db.s1,undefined)
  await s.file(new Blob([new Uint8Array([255,216,255,0,1])],{type:'image/jpeg'}))
  await s.click('hint')
  assert.match(s.nodes['[data-preview]'].innerHTML,/<img/)
  await s.click('remove')
  assert.equal(s.nodes['[data-preview]'].innerHTML,'')
  const gate=sleepGate()
  state.wait=gate.wait
  const old=s.click('sample')
  s.change('task','throw-time')
  gate.resume()
  await old
  assert.equal(s.nodes['[data-preview]'].innerHTML,'')
  s.change('task',tower.id)
  assert.equal(s.nodes['[data-preview]'].innerHTML,'')
  await s.click('sample')
  f.gate=sleepGate()
  const send=s.click('send')
  s.change('task','throw-time')
  f.gate.resume()
  await send
  assert.equal(f.db.s1.papers[tower.id].length,1)
  assert.equal(f.db.s1.papers['throw-time'],undefined)
})

test('assistant draft stays in g1, marks and comments are escaped, atomic publication and stale-tab protection',async ctx=>{
  const f=fixture(ctx)
  f.db.s1=pending()
  const helper=f.open('assistant',{studentId:'s4',taskId:slope.id})
  assert.doesNotMatch(helper.html,/Ускорение бруска|name="score"|data-do="grade"/)
  assert.ok(!f.reads.some(([r,k])=>r==='assistant' && (k==='s4'||k.startsWith('home:'))))
  helper.set('comment','<b>текст</b>')
  await helper.click('phrase',{n:'0'})
  assert.equal(helper.fields.comment.value,'<b>текст</b> Ход решения понятен.')
  for (const kind of ['pen','frame','arrow']) {
    await helper.click('tool',{tool:kind})
    helper.point('pointerdown',20,30)
    helper.point('pointermove',25,50)
    helper.point('pointerup',250,240)
  }
  await helper.click('tool',{tool:'text'})
  helper.set('label','<img onerror=alert(1)>')
  helper.key('ArrowLeft')
  helper.key('Enter')
  helper.key('ArrowDown')
  helper.key('Enter')
  await helper.click('undo')
  await helper.click('draft')
  const draft=f.db.team.drafts.first
  assert.deepEqual(draft.marks.map(m=>m.kind),['pen','frame','arrow','text'])
  assert.deepEqual(draft.marks[2].points,[[40,60],[500,480]])
  assert.equal(f.db.s1.papers[tower.id][0].review,undefined)
  assert.equal(f.db['home:s1'],undefined)
  const teacher=f.open('teacher'), stale=f.open('teacher')
  assert.match(teacher.html,/Помощник подготовил черновик/)
  assert.doesNotMatch(teacher.html,/<img onerror|<script>|<b>текст/)
  assert.match(teacher.html,/&lt;img onerror/)
  teacher.set('score','4')
  await teacher.click('grade')
  assert.equal(f.db['home:s1'],undefined)
  teacher.set('score','2')
  f.failCommit=true
  await teacher.click('return')
  assert.equal(f.db['home:s1'],undefined)
  assert.equal(f.db.s1.papers[tower.id][0].review,undefined)
  f.failCommit=false
  f.gate=sleepGate()
  const publish=teacher.click('return')
  teacher.change('student','s2')
  teacher.change('task',slope.id)
  f.gate.resume()
  await publish
  assert.equal(f.db.s2,undefined)
  assert.equal(f.db['home:s4'],undefined)
  assert.equal(f.db['home:s1'].grades[0].paperId,'first')
  assert.equal(f.db.s1.papers[tower.id][0].review.marks.length,4)
  stale.set('score','0')
  await stale.click('grade')
  assert.equal(f.db['home:s1'].grades.length,1)
  assert.match(stale.message,/Обновите данные/)
})

test('late return, resubmission, older appeal and back-link preserve both grade versions',async ctx=>{
  fakePhoto(ctx)
  const f=fixture(ctx,[{...tower,due:'2020-01-01T12:00'}])
  const s=f.open()
  assert.match(s.html,/Срок прошёл/)
  await s.click('sample')
  await s.click('send')
  assert.equal(f.db.s1.papers[tower.id][0].late,true)
  const teacher=f.open('teacher')
  teacher.set('score','0')
  teacher.set('comment','Исправьте запись.')
  await teacher.click('return')
  await s.click('refresh')
  assert.match(s.html,/Сдать повторно/)
  assert.match(s.html,/Исправьте запись/)
  await s.click('sample')
  s.set('written','С учётом знака ускорения')
  await s.click('send')
  await teacher.click('refresh')
  teacher.set('score','3')
  await teacher.click('grade')
  await s.click('refresh')
  const history=f.db['home:s1'].grades
  assert.deepEqual(history.map(g=>g.score),[0,3])
  assert.deepEqual(history.map(g=>g.redo),[true,false])
  assert.ok(history.every(g=>g.taskId===tower.id&&g.max===3))
  assert.equal(f.db.s1.progress,undefined)
  assert.equal(f.results.length,0)
  assert.match(s.html,/История проверок/)
  assert.doesNotMatch(s.html,/data-do="send"/)
  const paper=history[0].paperId
  await s.click('appeal',{paper})
  assert.deepEqual(f.routes.at(-1),['inbox',{taskId:tower.id,studentId:'s1',topic:'appeal',paperId:paper}])
  const back=f.open('student',f.routes.at(-1)[1])
  assert.match(back.html,/data-focused open/)
  await back.click('ask')
  assert.deepEqual(f.routes.at(-1),['inbox',{taskId:tower.id,studentId:'s1',topic:'question'}])
})

test('auto-only correct answer clears overdue state, target keeps the original wrong result ID',async ctx=>{
  const f=fixture(ctx,[{...example('throw-time'),due:'2020-01-01T12:00'}]),s=f.open()
  assert.match(s.html,/Срок прошёл/)
  s.values[0].value='3'
  await s.click('check')
  const wrong=f.results[0]
  assert.equal(wrong.correct,false)
  await s.click('retry',{source:wrong.id})
  assert.deepEqual(f.routes.at(-1),['study',{skill:2,view:'errors',sourceModule:'work',sourceId:wrong.id}])
  s.values[0].value='2'
  await s.click('check')
  assert.match(s.html,/Ответ принят/)
  assert.doesNotMatch(s.html,/data-do="retry"/)
  assert.doesNotMatch(s.html,/Срок прошёл/)
  assert.equal(f.db.s1.papers,undefined)
  assert.equal(f.db['home:s1'],undefined)
  assert.equal(f.results.length,2)
  const t=f.open('teacher')
  assert.match(t.html,/Решено/)
  assert.doesNotMatch(t.html,/Срок прошёл/)
})

test('Study selects the second of two Work errors with skill 2 and retries that exact result',async ctx=>{
  const f=fixture(ctx,[example('throw-time'),tower]),s=f.open()
  s.values[0].value='9'
  await s.click('check')
  s.change('task',tower.id)
  s.values[0].value='9'
  await s.click('check')
  assert.deepEqual(f.results.map(x=>x.skill),[2,2])
  const target=f.results[1]
  const source=attr(s.html,'data-source')
  assert.equal(source,target.id)
  await s.click('retry',{source})
  const [module,params]=f.routes.at(-1)
  assert.equal(module,'study')
  const before=clone(f.db)
  let study
  global.DD={register(name,m){assert.equal(name,'study');study=m}}
  try {require('../study/app.js')} finally {delete global.DD}
  const ui=surface(),host={},events=[]
  ui.root.contains=()=>true
  ui.root.querySelector=q=>q==='.st-host'?host:null
  const studyApi={
    user:{id:'s1',role:'student'},params,esc,studentId:'s1',students:students.slice(0,1),
    results:()=>clone(f.results),get:(_,d)=>d,today:()=>'2099-04-01',watch:()=>()=>{},
    result:async event=>{events.push(event);return event}
  }
  const close=study.mount(ui.root,studyApi)
  ctx.after(close)
  assert.ok(host.innerHTML.includes(target.label))
  assert.ok(!host.innerHTML.includes(f.results[0].label))
  assert.equal((host.innerHTML.match(/data-act="retry"/g)||[]).length,1)
  ui.events.click({target:{closest:()=>({dataset:{act:'retry',val:'0'}})}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.match(host.innerHTML,/data-form="solve"/)
  ui.events.submit({preventDefault(){},target:{dataset:{form:'solve'},elements:{answer:{value:'0'}}}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(events.length,1)
  assert.equal(events[0].id,'repeat:'+JSON.stringify(['work',target.id,1]))
  assert.deepEqual(f.db,before)
  s.values[0].value='2,3'
  await s.click('check')
  assert.equal(f.results.at(-1).id,'tower-2')
  assert.equal(f.results.at(-1).correct,true)
  for (const order of [f.results,[...f.results].reverse()]) {
    const list=surface(),panel={}
    list.root.querySelector=q=>q==='.st-host'?panel:null
    const dispose=study.mount(list.root,{...studyApi,params:{view:'errors',skill:2},results:()=>clone(order)})
    ctx.after(dispose)
    assert.ok(panel.innerHTML.includes(f.results[0].label))
    assert.ok(!panel.innerHTML.includes(target.label))
    assert.equal((panel.innerHTML.match(/data-act="retry"/g)||[]).length,1)
  }
})

test('private draft restores text, unverified answers and photo after closing, switching roles and tasks',async ctx=>{
  fakePhoto(ctx)
  const f=fixture(ctx,[tower,example('throw-statements'),example('throw-graph'),example('throw-height-range')])
  const ui=f.open()
  assert.equal(ui.warning(),'')
  ui.set('written','Этап 1 <img src=x>\nВертикальная ось')
  await ui.input('written')
  ui.values[0].value='2,'
  await ui.input('value')
  await ui.click('sample')
  const first=clone(f.db['self:s1'].drafts[tower.id])
  assert.equal(first.target,null)
  assert.equal(first.answerRev,0)
  assert.ok(first.updatedAt>0)
  assert.deepEqual(first.values,['2,'])
  assert.equal(first.photo,photo)
  assert.equal(first.written,'Этап 1 <img src=x>\nВертикальная ось')
  assert.match(ui.nodes['[data-save]'].innerHTML,/сохранён/)
  ui.change('task','throw-statements')
  ui.choose(0,2)
  await ui.input('pick')
  ui.change('task','throw-graph')
  ui.choose(1)
  await ui.change('pick','1')
  ui.change('task','throw-height-range')
  ui.values[0].value='5'
  ui.values[1].value='34,'
  await ui.input('value')
  ui.change('task',tower.id)
  assert.equal(ui.values[0].value,'2,')
  assert.equal(ui.fields.written.value,first.written)
  assert.equal(ui.warning(),'')
  ui.close()
  assert.equal(ui.warning,undefined)
  assert.equal(f.db.s1,undefined)
  assert.equal(f.results.length,0)
  for(const r of ['teacher','assistant','parent']) {
    assert.doesNotMatch(f.open(r).html,/Вертикальная ось|data:image\/jpeg;base64/)
  }
  assert.ok(!f.reads.some(([r,k])=>r!=='student'&&k==='self'))
  const other=f.open('student',{},'s2')
  assert.equal(other.fields.written.value,'')
  other.set('written','Другая работа')
  await other.input('written')
  assert.equal(f.db['self:s2'].drafts[tower.id].written,'Другая работа')
  const restored=f.open('student',{taskId:tower.id})
  assert.match(restored.nodes['[data-save]'].innerHTML,/восстановлен/)
  assert.equal(restored.fields.written.value,first.written)
  assert.ok(restored.html.includes(photo))
  assert.doesNotMatch(restored.html,/<img src=x>/)
  assert.equal(restored.values[0].value,'2,')
  restored.change('task','throw-statements')
  assert.deepEqual(restored.root.querySelectorAll('[name="pick"]:checked').map(i=>i.value),['0','2'])
  restored.change('task','throw-graph')
  assert.deepEqual(restored.root.querySelectorAll('[name="pick"]:checked').map(i=>i.value),['1'])
  restored.change('task','throw-height-range')
  assert.deepEqual(restored.values.map(x=>x.value),['5','34,'])
  assert.deepEqual(f.db['self:s1'].drafts[tower.id],first)
})

test('saving, coalescing, retry after failure and private invalid input do not modify grades or XP',async ctx=>{
  const f=fixture(ctx),s=f.open()
  f.gate=sleepGate()
  s.set('written','Первый вариант')
  const write=s.input('written')
  assert.match(s.warning(),/сохраняется/)
  s.set('written','Второй вариант')
  s.input('written')
  s.values[0].value='пока не число'
  s.input('value')
  f.gate.resume()
  await write
  assert.equal(s.warning(),'')
  assert.equal(f.db['self:s1'].drafts[tower.id].written,'Второй вариант')
  assert.deepEqual(f.db['self:s1'].drafts[tower.id].values,['пока не число'])
  await s.click('check')
  assert.match(s.message,/Введите число/)
  assert.equal(f.db.s1,undefined)
  await s.click('hint')
  assert.equal(f.db.s1.progress.tower.hints,1)
  assert.ok(!JSON.stringify(f.db.s1).includes('пока не число'))
  assert.equal(f.open().values[0].value,'пока не число')
  f.failCommit=true
  s.set('written','После сбоя')
  await s.input('written')
  assert.match(s.warning(),/несохранённый/)
  assert.match(s.nodes['[data-save]'].innerHTML,/retrySave/)
  assert.equal(f.db['self:s1'].drafts[tower.id].written,'Второй вариант')
  f.failCommit=false
  await s.click('retrySave')
  assert.equal(s.warning(),'')
  assert.equal(f.open().fields.written.value,'После сбоя')
  assert.equal(f.db['home:s1'],undefined)
  assert.equal(f.results.length,0)
})

test('stale editor cannot overwrite newer work or resurrect an atomically cleared draft',async ctx=>{
  fakePhoto(ctx)
  const f=fixture(ctx),a=f.open(),b=f.open()
  a.set('written','Из первой вкладки')
  await a.input('written')
  b.set('written','Из второй вкладки')
  await b.input('written')
  assert.match(b.warning(),/конфликт/)
  assert.equal(b.fields.written.value,'Из второй вкладки')
  assert.equal(f.db['self:s1'].drafts[tower.id].written,'Из первой вкладки')
  await b.click('loadSaved')
  assert.equal(b.fields.written.value,'Из первой вкладки')
  assert.equal(b.warning(),'')
  await a.click('sample')
  const stale=f.open()
  const saved=clone(f.db['self:s1'])
  f.failCommit=true
  await a.click('send')
  assert.equal(f.db.s1,undefined)
  assert.deepEqual(f.db['self:s1'],saved)
  f.failCommit=false
  await a.click('send')
  assert.deepEqual(f.transactions.at(-1),['s1','self:s1'])
  assert.ok(!Object.hasOwn(f.db['self:s1'].drafts,tower.id))
  const paper=f.db.s1.papers[tower.id][0]
  assert.equal(paper.written,'Из первой вкладки')
  assert.equal(paper.photo,photo)
  stale.set('written','Просроченная запись')
  await stale.input('written')
  assert.match(stale.warning(),/конфликт/)
  assert.equal(f.db['self:s1'].drafts[tower.id],undefined)
  const teacher=f.open('teacher')
  teacher.set('score','1')
  teacher.set('comment','Нужна доработка')
  await teacher.click('return')
  const revised=f.open()
  assert.equal(revised.fields.written.value,'')
  revised.set('written','Вторая попытка')
  await revised.input('written')
  assert.equal(f.db['self:s1'].drafts[tower.id].target,paper.id)
  assert.ok(!JSON.stringify(f.db['home:s1']).includes('Вторая попытка'))
  await revised.click('sample')
  const reload=f.open()
  assert.equal(reload.fields.written.value,'Вторая попытка')
  await reload.click('send')
  assert.equal(f.db.s1.papers[tower.id].length,2)
  assert.equal(f.db['self:s1'].drafts[tower.id],undefined)
  assert.equal(f.db['home:s1'].grades.length,1)
})

test('a write delayed past disposal and submission cannot recreate an empty-version draft',async ctx=>{
  const f=fixture(ctx,[example('throw-time')])
  const first=f.open(),second=f.open()
  const blocked=f.gate=sleepGate()
  first.set('written','Старая вкладка')
  const pending=first.input('written')
  assert.match(first.warning(),/сохраняется/)
  first.close()
  f.gate=null
  second.set('written','Версия для проверки')
  second.values[0].value='непроверенное значение'
  await second.click('send')
  const committed=clone(f.db)
  blocked.resume()
  await pending
  assert.deepEqual(f.db,committed)
  assert.equal(f.db.s1.papers['throw-time'][0].written,'Версия для проверки')
  assert.equal(f.db['self:s1'].drafts['throw-time'],undefined)
  assert.ok(f.db['self:s1'].draftVersions['throw-time']>0)
  assert.ok(!JSON.stringify(f.db).includes('непроверенное значение'))
  assert.equal(f.open().values[0].value,'')
})

test('switch waits for the write and the last edited assignment reopens without crossing a deep link',async ctx=>{
  const f=fixture(ctx,[tower,example('throw-time')])
  f.db['self:s1']={otherPreference:17}
  const s=f.open()
  await s.change('task','throw-time')
  const writing=f.gate=sleepGate()
  s.values[0].value='2,0'
  const write=s.input('value')
  const switching=s.change('task',tower.id)
  assert.match(s.warning(),/сохраняется/)
  assert.match(s.html,/<h2>Время полёта/)
  writing.resume()
  await Promise.all([write,switching])
  assert.match(s.html,/<h2>Бросок с башни/)
  assert.equal(s.warning(),'')
  s.close()
  assert.equal(f.open().values[0].value,'2,0')
  assert.equal(f.open('student',{taskId:tower.id}).values[0].value,'')
  assert.equal(f.db['self:s1'].otherPreference,17)
  const otherTask=f.open('student',{taskId:tower.id})
  otherTask.set('written','Фото приложу позже')
  await otherTask.input('written')
  assert.equal(f.db['self:s1'].drafts['throw-time'].values[0],'2,0')
  assert.equal(f.db['self:s1'].drafts[tower.id].written,'Фото приложу позже')
})

test('a prior target is ignored on return and an interrupted upload never restores a stale image',async ctx=>{
  const image=fakePhoto(ctx),f=fixture(ctx)
  f.db.s1=pending()
  f.db.s1.papers[tower.id][0].review={redo:true,score:0,max:3,comment:'Исправьте решение',at:Date.now()}
  f.db['self:s1']={drafts:{[tower.id]:{target:null,answerRev:0,values:['7'],written:'Устарело',photo,ratio:1,updatedAt:Date.now()}}}
  const s=f.open()
  assert.equal(s.fields.written.value,'')
  assert.equal(s.values[0].value,'')
  assert.equal(s.nodes['[data-preview]'].innerHTML,'')
  s.set('written','Новый расчёт')
  await s.input('written')
  const gate=sleepGate()
  image.wait=gate.wait
  const upload=s.click('sample')
  assert.match(s.warning(),/Фото/)
  await s.click('remove')
  gate.resume()
  await upload
  assert.equal(s.warning(),'')
  assert.equal(f.open().fields.written.value,'Новый расчёт')
  assert.equal(f.db['self:s1'].drafts[tower.id].photo,'')
  assert.equal(f.db['self:s1'].drafts[tower.id].target,'first')
})
