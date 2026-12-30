// This test helper runs only in a fresh C: drill kit under Node's file allowlist.
import {readFile,realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createDb} from '../src/db.js'
import {startCluster} from '../src/rescue-postgres.js'
import {recover,serve} from '../rescue.mjs'
import {snapshot,digest} from './recovery-helper.mjs'
import {inspectVault,chooseArchive} from '../src/vault-inspection.js'
import {once} from 'node:events'

const root=process.cwd()
assert.match(root,/^C:\\ProgramData\\DDPHYS-Drill-[a-f0-9]{32}$/i)
assert.equal(await realpath(root),root)
assert.equal(process.env.DATABASE_URL,undefined)
assert.equal(process.env.TEST_DATABASE_URL,undefined)
assert.equal(process.env.USERPROFILE,join(root,'profile-new'))
for(const path of ['D:\\Codex-work\\DDPHYS-Backend\\package.json','C:\\Users\\Default\\NTUSER.DAT']){
  assert.equal(process.permission.has('fs.read',path),false)
  assert.equal(process.permission.has('fs.write',path),false)
  await assert.rejects(readFile(path),{code:'ERR_ACCESS_DENIED'})
}
const state=join(root,'restored')
const target={state,bin:join(root,'kit','postgres','bin'),port:55472}
const initial=process.argv[2]==='recover'
const report={isolated:true}
if(initial){
  const inspection=await inspectVault(root)
  assert.equal(inspection.status,'fallback')
  assert.equal(inspection.best,1)
  const broken=inspection.entries[0].name
  const confirm=(...answers)=>chooseArchive(root,inspection,{async question(){return answers.shift()}},()=>{})
  assert.equal(await confirm('1'),undefined)
  assert.equal(await confirm('2','0'),undefined)
  const name=await confirm('2','1')
  assert.equal(name,inspection.entries[1].name)
  await assert.rejects(recover(root,broken,target))
  await assert.rejects(realpath(state),{code:'ENOENT'})
  console.log('Newest truncated archive rejected before database creation. Retrying previous generation.')
  const result=await recover(root,name,target)
  assert.equal(result.counts.homework_submissions,5)
  assert.equal(result.counts.homework_reviews,3)
  assert.equal(result.counts.attachments,5)
  assert.equal(result.tables,18)
  assert.equal(result.sequences,6)
  const cluster=await startCluster(target)
  const pool=createDb(cluster.url)
  try{
    report.digest=digest(await snapshot(pool))
    report.credential=createHash('sha256').update(new URL(cluster.url).password).digest('hex')
    await assert.rejects(recover(root,name,target),{code:'EEXIST'})
  }finally{try{await pool.end()}finally{await cluster.stop()}}
}
const live=await serve(target,48139)
try{
  if(initial){
    const {rows:[record]}=await live.app.pool.query(`SELECT (SELECT count(*) FROM sessions) AS active,
      (SELECT count(*) FROM invites WHERE NOT disabled AND uses < max_uses) AS usable`)
    assert.deepEqual(record,{active:0,usable:0})
  }
  assert.equal((await fetch(live.app.base)).status,200)
  process.send({...report,base:live.app.base})
  await Promise.race([once(process,'message'),once(process,'disconnect')])
}finally{
  await live.close()
  if(process.connected)process.disconnect()
}
