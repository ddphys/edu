// Windows drill. Only a new random fixture under backup-test can be removed.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {randomBytes,createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdir,readFile,writeFile,rm,realpath,lstat,readdir} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {startClassroom} from '../src/classroom.js'
import {makeCluster,startCluster} from '../src/rescue-postgres.js'
import {copies,verifyArchive,writeArchive} from '../src/portable-archive.js'
import {createDb} from '../src/db.js'
import {captureRows} from '../src/portable-rows.js'
import {client} from './helpers.mjs'
import {digest,snapshot} from './recovery-helper.mjs'
import {seedSchool,verifySchool,exerciseAfterRestore} from './loss-fixture.mjs'

const root=resolve(process.argv[2])
const runtime=resolve('D:/Codex-work/DDPHYS-Backend-Runtime')
const testDir=join(runtime,'backup-test')
const id=randomBytes(16).toString('hex')
const folder=join(testDir,'drive-'+id)
const profile=join(folder,'profile-old')
const target={bin:join(runtime,'node_modules','@embedded-postgres','windows-x64','native','bin'),
  state:join(folder,'data-old'),port:55471}
const identity=join(profile,'profile-marker')
const fresh=join(root,'profile-new')
const absent=async path=>assert.rejects(lstat(path),{code:'ENOENT'})
assert.match(root,/^C:\\ProgramData\\DDPHYS-Drill-[a-f0-9]{32}$/i)
assert.equal(await realpath(root),root)
assert.equal(await realpath(testDir),testDir)
assert.equal((await copies(root)).length,0)
await absent(fresh)
await mkdir(folder)
await mkdir(profile)
await writeFile(identity,id,{flag:'wx'})
for(const key of ['USERPROFILE','APPDATA','LOCALAPPDATA','HOME','TEMP','TMP'])process.env[key]=profile
await makeCluster(target)
const db=await startCluster(target)
let expected, before, oldPassword, oldSession, oldSite
const last=async()=>JSON.parse(await readFile(join(root,'last.json'),'utf8'))
async function until(test) {
  const end=Date.now()+45_000
  while(Date.now()<end){
    if(await test())return
    await delay(150)
  }
  throw Error('Automatic checkpoint timeout')
}
try{
  oldPassword=digest(new URL(db.url).password)
  const server=await startClassroom({databaseUrl:db.url,port:48134,backup:{root,delayMs:900,intervalMs:60_000}})
  try{
    // The archive is published before its receipt. A directory entry alone
    // does not establish that last.json is available to the next reader.
    let first
    await until(async()=>{
      try { first=await last() }
      catch (error) { if(error.code==='ENOENT')return false; throw error }
      const ready=await copies(root)
      return ready.length===1 && ready[0]===first.name
    })
    assert.equal((await client(server).get('api/classroom/backup')).status,403)
    expected=await seedSchool(server)
    await verifySchool(server,expected)
    const teacher=await expected.staff.login(server)
    assert.equal((await (await expected.students[0].login(server)).get('api/classroom/backup')).status,403)
    oldSession=teacher
    oldSite=server
    const invite=await teacher.post('api/teacher/invites',{group:expected.students[0].user.group,uses:2})
    assert.equal(invite.status,200)
    expected.openInvite=invite.body.code
    expected.counts.invites++
    expected.invites=(await teacher.get('api/teacher/invites')).body.invites
    const hash=createHash('sha256')
    for await(const row of captureRows(server.pool))hash.update(row)
    const fingerprint=hash.digest('hex')
    await until(async()=>(await last()).fingerprint===fingerprint)
    const current=await last()
    assert.notEqual(current.name,first.name)
    assert((await copies(root)).length>=2)
    await verifyArchive(root,current.name)
    await until(async()=>(await teacher.get('api/classroom/backup')).body.state==='ok')
    before=digest(await snapshot(server.pool))
    console.log('Automatic startup and write snapshots verified. Teacher-only status passed.',JSON.stringify(expected.counts))
  }finally{await server.close()}
  // Make the unattended generation distinguishable from the last in-app copy.
  // This cluster belongs exclusively to this drill.
  const detached=createDb(db.url)
  try{
    assert.equal(digest(await snapshot(detached)),before)
    const prior=await last()
    const seq=(await detached.query("SELECT sequencename AS name FROM pg_sequences WHERE schemaname='public' ORDER BY 1 LIMIT 1")).rows[0].name
    await detached.query('SELECT nextval($1::regclass)',[seq])
    before=digest(await snapshot(detached))
    const offline=await writeArchive(root,detached)
    assert.notEqual(offline.name,prior.name)
    assert.notEqual(offline.fingerprint,prior.fingerprint)
    await verifyArchive(root,offline.name)
    assert.equal((await writeArchive(root,detached)).name,offline.name)
    console.log('Independent checkpoint after HTTP shutdown verified. Repeated unchanged capture reused the same generation.')
  }finally{await detached.end()}
}finally{await db.stop()}
assert.equal(dirname(folder),testDir)
assert.equal(await realpath(folder),folder)
assert.match(folder,/\\backup-test\\drive-[0-9a-f]{32}$/)
assert.equal(await realpath(identity),identity)
assert.equal(await readFile(identity,'utf8'),id)
assert.equal(await realpath(target.state),target.state)
await absent(join(target.state,'data','postmaster.pid'))
assert.deepEqual((await readdir(folder)).sort(),['data-old','profile-old'])
await rm(folder,{recursive:true,maxRetries:4})
await absent(folder)
await absent(identity)
await absent(join(target.state,'password'))
console.log('Disposable D: source cluster, database password and simulated original profile removed.')
// A later, broken file must not make starting a fresh empty class possible.
// Simulate a truncated newer generation without mutating any published snapshot.
const torn='auto-'+(Date.now()+1000)+'-'+randomBytes(12).toString('hex')+'.ddphys'
await writeFile(join(root,'archives',torn),Buffer.from('DDPHYS01'),{flag:'wx'})
await mkdir(fresh)
for(const dir of ['Roaming','Local'])await mkdir(join(fresh,dir))
async function isolated(action,check){
  const system=process.env.SystemRoot
  const child=fork(join(root,'kit','app','server','test','rescue-child.mjs'),[action],{
    cwd:root,execPath:join(root,'kit','node.exe'),windowsHide:true,
    execArgv:['--permission','--allow-child-process','--allow-fs-read='+root,'--allow-fs-write='+root],
    env:{SystemRoot:system,WINDIR:system,PATH:join(system,'System32'),TEMP:join(root,'temp'),TMP:join(root,'temp'),
      USERPROFILE:fresh,HOME:fresh,APPDATA:join(fresh,'Roaming'),LOCALAPPDATA:join(fresh,'Local')},
  })
  const end=once(child,'exit')
  try{
    const [message]=await Promise.race([once(child,'message'),end.then(()=>{throw Error('Recovery process exited early')})])
    assert.equal(message.isolated,true)
    assert.equal(message.base,'http://127.0.0.1:48139/')
    await check(message)
  }finally{
    if(child.connected)child.send('stop')
    const [code]=await end
    assert.equal(code,0)
  }
}
await isolated('recover',async server=>{
  assert.equal(server.digest,before,'All 18 tables and six sequences must match before access reset')
  assert.notEqual(server.credential,oldPassword)
  console.log('Restricted C: process, different PostgreSQL password and full pre-login digest passed.')
  oldSite.base=server.base
  assert.equal((await oldSession.get('api/teacher/invites')).status,401)
  const signup=await client(server).post('api/register',{
    invite:expected.openInvite,login:'lost_link',password:randomBytes(16).toString('hex'),name:'Rejected',
  })
  assert.equal(signup.status,400)
  expected.invites=expected.invites.map(i=>i.uses<i.maxUses?{...i,disabled:true}:i)
  await verifySchool(server,expected)
  assert.equal((await (await expected.staff.login(server)).get('api/classroom/backup')).body.state,'recovered')
  console.log('Fresh logins, invitations, original photos, grades, marks, queue, XP and ranking verified.')
})
await isolated('restart',async server=>{
  const {newIds}=await exerciseAfterRestore(server,expected)
  console.log('Restarted, reviewed a pending photo and accepted %d new submissions.',newIds.length)
})
