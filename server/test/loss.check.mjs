import { fixturePort } from './helpers.mjs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { createDb } from '../src/db.js'
import { startClassroom } from '../src/classroom.js'
import { client } from './helpers.mjs'
import { digest, restore, snapshot } from './recovery-helper.mjs'
import { seedSchool, verifySchool, exerciseAfterRestore } from './loss-fixture.mjs'

const physical = process.env.DDPHYS_LOSS_DIR
const raw = physical ? process.env.DATABASE_URL : process.env.TEST_DATABASE_URL
assert.ok(URL.canParse(raw), 'Use a disposable local PostgreSQL cluster')
const target = new URL(raw)
assert.ok(['postgresql:', 'postgres:'].includes(target.protocol) && target.hostname === '127.0.0.1' &&
  !target.hash && !target.search && /^\/[a-zA-Z0-9_]+$/.test(target.pathname))
const name = 'loss_' + randomBytes(16).toString('hex')
const url = physical ? target.href : new URL('/'+name,target).href
const port = Number(process.env.LOSS_HTTP_PORT || fixturePort())
let own = false
async function school(options, fn) {
  const server = await startClassroom({databaseUrl:url,port,...options})
  try { return await fn(server) } finally { await server.close() }
}
async function pooled(connection, fn) {
  const pool = createDb(connection)
  try { return await fn(pool) } finally { await pool.end() }
}
async function createFresh() {
  assert.ok(!physical && !own)
  await pooled(target.href, pool=>pool.query('CREATE DATABASE '+name+' TEMPLATE template0'))
  own = true
}
async function dropDisposable() {
  assert.ok(!physical && own && /^loss_[0-9a-f]{32}$/.test(name))
  await pooled(target.href,async pool=>{
    await pool.query('DROP DATABASE '+name)
    own = false
    assert.equal((await pool.query('SELECT 1 FROM pg_database WHERE datname=$1',[name])).rowCount,0)
  })
}
async function coldRestore() {
  assert.deepEqual(await readdir(physical), [])
  await writeFile(join(physical,'ready'), 'closed', {flag:'wx'})
  console.log('COLD_RESTORE_READY')
  const until = Date.now()+600000
  while (!(await readdir(physical)).includes('restored')) {
    assert.ok(Date.now()<until, 'Cold restore checkpoint timed out')
    await wait(500)
  }
  assert.equal((await readFile(join(physical,'restored'),'utf8')).trim(),'source removed, backup restored')
}
async function logicalRestore(hash, file) {
  const validate = data=>{
    if (digest(data)!==hash) throw new Error('Backup contents changed')
    return data
  }
  const body=validate(await readFile(file,'utf8'))
  const example=JSON.parse(body)
  const damaged = [body.slice(0,-1), body.replace('school_teacher','000000_teacher')]
  for (const table of ['homework_reviews','events','attachments','task_state','homework_submissions','users','quiz_state','invites','classroom_groups','homework_assignments','requests']){
    const data={...example.data,[table]:'[]'}
    damaged.push(JSON.stringify({...example,data}))
  }
  damaged.push(JSON.stringify({...example,counters:{}}))
  for(const sample of damaged)assert.throws(()=>validate(sample),/contents changed/)
  console.log('Rejected %d incomplete or altered snapshots before import', damaged.length)
  const identifier = async()=>pooled(url,async pool=>(await pool.query(
    'SELECT oid FROM pg_database WHERE datname = current_database()')).rows[0].oid)
  const sourceId=await identifier()
  await dropDisposable()
  console.log('Disposable source database absent from pg_database')
  await createFresh()
  assert.notEqual(await identifier(),sourceId)
  await pooled(url,async pool=>{
    const check=await pool.query("SELECT 1 FROM pg_tables WHERE schemaname = 'public'")
    assert.equal(check.rowCount,0)
    await restore(pool,validate(await readFile(file,'utf8')))
  })
}
async function run() {
  if (physical) {
    assert.equal(target.port,'55461')
    assert.equal(target.pathname,'/ddphys_classroom')
    assert.equal(target.username,'ddphys_classroom')
    assert.ok(/[/\\]backup-test[/\\]loss-[a-f0-9]{32}[/\\]signals$/i.test(physical))
    await pooled(url,async pool=>assert.equal((await pool.query(
      "SELECT 1 FROM pg_tables WHERE schemaname='public'")).rowCount,0))
  } else await createFresh()

  const expected = await school({},async server=>{
    const expected=await seedSchool(server)
    await verifySchool(server,expected)
    const teacher=await expected.staff.login(server)
    const invite=await teacher.post('api/teacher/invites',{group:expected.students[0].user.group,uses:2})
    assert.equal(invite.status,200)
    expected.openInvite=invite.body.code
    expected.counts.invites++
    expected.invites=(await teacher.get('api/teacher/invites')).body.invites
    return expected
  })
  console.log('Seed verified',JSON.stringify(expected.counts))
  const dir = physical ? null : await mkdtemp(join(tmpdir(),'ddphys-loss-'))
  try {
    const hash = await pooled(url,async pool=>{
      const data=await snapshot(pool)
      const {counters,data:tables}=JSON.parse(data)
      assert.ok(JSON.parse(tables.sessions).length>0)
      console.log('Captured %d tables and %d sequences',Object.keys(tables).length,Object.keys(counters).length)
      if(dir)await writeFile(join(dir,'backup.json'),data,{flag:'wx',mode:0o600})
      return digest(data)
    })
    if (physical) await coldRestore()
    else await logicalRestore(hash,join(dir,'backup.json'))
    await pooled(url,async pool=>assert.equal(digest(await snapshot(pool)),hash,'Mismatch before re-opening the restored class'))
    console.log('Every table and sequence matched the pre-loss digest')
  } finally {
    if (dir) await rm(dir,{recursive:true,force:true})
  }
  await school({afterRestore:true}, async server=>{
    const {rows:[access]}=await server.pool.query(`SELECT (SELECT count(*) FROM sessions) AS active,
      (SELECT count(*) FROM invites WHERE NOT disabled AND uses < max_uses) AS usable`)
    assert.deepEqual(access,{active:0,usable:0})
    const signup=await client(server).post('api/register',{
      invite:expected.openInvite,login:'lost_link',password:randomBytes(16).toString('hex'),name:'Rejected',
    })
    assert.equal(signup.status,400)
    expected.invites=expected.invites.map(i=>i.uses<i.maxUses?{...i,disabled:true}:i)
    await verifySchool(server,expected)
    console.log('Fresh logins and every work item, mark, comment, XP balance, attempt, rank and photo passed')
    console.log('Old sessions removed and unused invitation rejected')
  })
  await school({},async server=>{
    const {newIds}=await exerciseAfterRestore(server,expected)
    console.log('Second start passed, one pending work reviewed and %d new submissions verified',newIds.length)
  })
}
try { await run() } finally { if(own)await dropDisposable() }
