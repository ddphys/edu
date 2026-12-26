import test from 'node:test'
import assert from 'node:assert/strict'
import { dashboard, directory, resolvePair, activity, answerText, loadDashboard } from './model.mjs'
import { mount } from './index.mjs'

const students = [{id:2,name:'Orbit',hideXp:true},{id:3,name:'Wave',hideXp:false}]
const task = {title:'Speed',topic:'Motion',level:2,type:'number',text:'Question',answer:4,solution:'Private'}
const bank = {items:[
  {id:7,version:2,published:2,task},
  {id:8,version:2,published:1,task},
  {id:9,version:1,published:null,task}
]}
const older = {id:11,studentId:2,taskId:7,version:1,title:'Early',topic:'Motion',updatedAt:10,
  status:'correct',errors:2,hintsUsed:1,xp:17}
const latest = {...older,id:12,version:2,title:'Speed',updatedAt:11,status:'pending',errors:0,hintsUsed:0,xp:0}
const event = {id:1,studentId:2,assignmentId:11,kind:'correct',input:['1.5'],createdAt:10}
const roster = {students,assignments:[older,latest],attempts:[event]}
const model = dashboard(roster,bank)
const chosen = {pupil:'3',task:'7:2'}

test('the two views resolve the same exact, published, unassigned version', () => {
  for (const mode of ['pupil','task']) {
    assert.deepEqual(resolvePair(model,chosen,mode).payload,{studentId:3,taskId:7,version:2})
    assert.equal(resolvePair(model,{...chosen,pupil:'2'},mode).payload,null)
    assert.equal(resolvePair(model,{...chosen,task:'8:2'},mode).payload,undefined)
  }
  assert.equal(model.unpublished,2)
  assert.equal(model.task.length,1)
  assert.equal('answer' in model.task[0],false)
  assert.equal('solution' in model.task[0],false)
})

test('filters and a new revision never silently retarget a selection', () => {
  const visible = directory(model,'pupil','Orbit','all')
  assert.deepEqual(resolvePair(model,chosen,'pupil',visible),{})
  const revised = dashboard(roster,{items:[{id:7,version:3,published:3,task}]})
  for (const mode of ['task','pupil']) assert.equal(resolvePair(revised,chosen,mode).payload,undefined)
  assert.deepEqual(resolvePair(model,chosen,'task',[]),{})
})

test('older versions retain their own activity and do not block later assignments', () => {
  const data = dashboard({...roster,assignments:[older]},bank)
  const {payload} = resolvePair(data,{pupil:'2',task:'7:2'},'task')
  assert.equal(payload.version,2)
  assert.equal(model.task[0].stats.total,1)
  const [current,old] = model.pupil[0].work
  assert.equal(current.events.length,0)
  assert.equal(old.title,'Early')
  assert.deepEqual(old.events,[event])
  assert.equal(model.pupil[0].hideXp,true)
  assert.equal(model.pupil[0].stats.xp,17)
})

test('group totals use assignments even when recent events are incomplete or mismatched', () => {
  const skipped = {...latest,id:13,taskId:8,status:'skipped'}
  const attempts = [{...event,studentId:3},...Array(199).fill({...event,assignmentId:12,kind:'hint'}),event]
  const data = dashboard({...roster,assignments:[older,latest,skipped],attempts},bank)
  assert.deepEqual(data.stats,{total:3,correct:1,pending:1,skipped:1,errors:2,hints:1,xp:17})
  assert.equal(data.pupil[0].work.find(row => row.id === 11).events.length,0)
  assert.equal(data.pupil[0].work.find(row => row.id === 12).events.length,199)
})

test('directory and activity filters separate work, errors, visibility and missing assignments', () => {
  assert.deepEqual(directory(model,'pupil','  ORb ','hidden'),[model.pupil[0]])
  assert.deepEqual(directory(model,'pupil','','unused'),[model.pupil[1]])
  assert.deepEqual(directory(model,'task','motion 7 SPEED','available'),model.task)
  assert.equal(activity(model,'task',model.task[0],'unassigned')[0].pupil.id,3)
  assert.equal(activity(model,'pupil',model.pupil[0],'errors')[0].work.id,11)
  assert.equal(activity(model,'task',model.task[0],'pending')[0].work.id,12)
  assert.equal(activity(model,'pupil',model.pupil[1],'all').length,0)
})

test('responses use decimal commas and one-based choices without interpreting markup', () => {
  assert.equal(answerText([0,2]),'№ 1, № 3')
  assert.equal(answerText(['1.25','-3,5','']), '1,25 · -3,5 · —')
  assert.equal(answerText(['<b>']),'<b>')
  assert.equal(answerText(null),'')
})

test('loading uses both teacher GET routes and propagates an incomplete read', async () => {
  const calls = []
  const data = await loadDashboard(async (...args) => {
    calls.push(args)
    return args[0] === '/bank' ? bank : roster
  })
  assert.deepEqual(calls,[['/roster'],['/bank']])
  assert.equal(data.stats.total,2)
  await assert.rejects(loadDashboard(async path => {
    if (path === '/bank') throw new Error('offline')
    return roster
  }), /offline/)
})

test('student and aborted mounts issue no teacher requests', async () => {
  const ctx = {user:{role:'student'},signal:new AbortController().signal,api:assert.fail}
  const root = {}
  await mount(root,ctx)
  assert.ok(root.textContent)
  await mount({}, {...ctx,user:{role:'teacher'},signal:AbortSignal.abort()})
})
