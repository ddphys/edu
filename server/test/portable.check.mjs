import {createDb} from '../src/db.js'
import {startClassroom} from '../src/classroom.js'
import {randomUUID,randomBytes} from 'node:crypto'
import {mkdtemp, mkdir, readFile, writeFile, readdir, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {automaticBackup} from '../src/classroom-backup.js'
import {setTimeout as delay} from 'node:timers/promises'
import {captureRows} from '../src/portable-rows.js'
import {initVault,writeArchive,readArchive,copies,verifyArchive} from '../src/portable-archive.js'
import {snapshot,digest} from './recovery-helper.mjs'
import {seedSchool, verifySchool, exerciseAfterRestore} from './loss-fixture.mjs'
import {fixturePort} from './helpers.mjs'

const adminUrl=new URL(process.env.TEST_DATABASE_URL)
assert.ok(adminUrl.hostname==='127.0.0.1'&&!adminUrl.search&&!adminUrl.hash)
const databases=[]
const admin=createDb(adminUrl.href)
const root=await mkdtemp(join(tmpdir(),'portable-test-'))
const folder=join(root,'archives')
const key=join(root,'keys','recovery.key')
const create=async()=>{
  const name='rescue_'+randomUUID().replaceAll('-','')
  await admin.query('CREATE DATABASE '+name+' TEMPLATE template0')
  databases.push(name)
  return new URL('/'+name,adminUrl).href
}
let server,restore
try {
  await mkdir(folder)
  await mkdir(join(root,'keys'))
  await initVault(root)
  await assert.rejects(initVault(root))
  server=await startClassroom({databaseUrl:await create(),port:fixturePort()})
  const expected=await seedSchool(server)
  const pool=server.pool
  console.log('portable fixture ready')
  const original=await writeArchive(root,pool)
  const saved=await readFile(join(folder,original.name))
  assert(!saved.includes(Buffer.from('school_teacher')))
  assert.equal((await writeArchive(root,pool)).name,original.name)
  await assert.rejects(verifyArchive(root,'../vault.json'))
  const backupKey=await readFile(key)
  await writeFile(key,randomBytes(32))
  await assert.rejects(verifyArchive(root,original.name))
  await assert.rejects(writeArchive(root,pool))
  await writeFile(key,backupKey)
  const waitFor=async success=>{
    const until=Date.now()+15000
    while(!success()){
      if(Date.now()>until)throw Error('Automatic backup failed to settle')
      await delay(30)
    }
  }
  const runner=automaticBackup(pool,{root,delayMs:10000,intervalMs:1200})
  await writeFile(key,randomBytes(32))
  runner.start()
  try{
    await waitFor(()=>runner.data().state==='failed')
    assert.equal((await copies(root)).length,1)
    await writeFile(key,backupKey)
    await waitFor(()=>runner.data().state==='ok')
    const first=runner.data().verified
    await waitFor(()=>runner.data().verified!==first)
    assert.equal((await copies(root)).length,1)
    runner.changed()
  }finally{await runner.stop()}
  await verifyArchive(root,original.name)
  console.log('Expected missing-key alarm cleared on timer retry. Duplicate suppressed and shutdown completed.')
  const dest=await create()
  restore=createDb(dest)
  for(const damaged of [saved.subarray(0,-1),Buffer.alloc(0),...[0,9,450,saved.length-1].map(i=>{
    const b=Buffer.from(saved)
    b[i]^=1
    return b
  })]){
    await writeFile(join(folder,original.name),damaged)
    await assert.rejects(readArchive(root,original.name,restore))
    assert.equal((await restore.query("SELECT 1 FROM pg_tables WHERE schemaname='public'")).rowCount,0)
  }
  await writeFile(join(folder,original.name),saved)
  console.log('Wrong key, reinitialization, traversal and 6 damaged archives rejected before target writes')
  const hash=digest(await snapshot(pool))
  const report=await readArchive(root,original.name,restore)
  assert.equal(report.counts.attachments,5)
  assert.equal(hash,digest(await snapshot(restore)))
  await assert.rejects(readArchive(root,original.name,restore),/new database/)
  assert.equal(hash,digest(await snapshot(restore)))
  await restore.end()
  restore=null
  console.log('Portable database matched all tables and counters. Occupied target was preserved.')
  // A writer commits after the reader has established a consistent snapshot.
  const stream=captureRows(pool)
  await stream.next()
  await pool.query("UPDATE users SET name='After checkpoint' WHERE login='school_teacher'")
  let seen=false
  for await(const row of stream){
    if(row.includes('"login": "school_teacher"')){
      seen=true;assert(!row.includes('After checkpoint'))
    }
  }
  assert(seen)
  await writeFile(join(folder,'manual.txt'),'keep')
  await writeFile(join(folder,'copy.part'),'keep')
  for(let i=0;i<14;i++){
    await pool.query("UPDATE users SET name=$1 WHERE login='school_teacher'",['Teacher '+i])
    await pool.query('UPDATE task_state SET updated_at=now()')
    await writeArchive(root,pool)
  }
  const list=await copies(root)
  assert.equal(list.length,12)
  for(const file of list)await verifyArchive(root,file)
  assert((await readdir(folder)).includes('manual.txt'))
  assert((await readdir(folder)).includes('copy.part'))
  console.log('Concurrent snapshot stable, 12 authenticated copies kept, manual and partial files untouched')

  // A clock rollback sorts this new, otherwise redundant file behind all 12.
  const now=Date.now
  try{
    Date.now=()=>Number(list.at(-1).split('-')[1])-1
    const published=await writeArchive(root,pool,{force:true})
    assert.equal(JSON.parse(await readFile(join(root,'last.json'),'utf8')).name,published.name)
    assert.equal((await copies(root)).at(-1),published.name)
    await verifyArchive(root,published.name)
  }finally{Date.now=now}
  console.log('Clock rollback kept the just-published archive available through last.json')

  // Keep row counts, photo sizes, total grades, mark counts and total XP unchanged.
  // Each generation loses exactly one kind of evidence from its predecessor.
  const before=digest(await snapshot(pool))
  const {work}=expected
  const protectedCopies=[list[0]]
  async function replace(sql,params,rows=1){
    assert.equal((await pool.query(sql,params)).rowCount,rows)
    protectedCopies.unshift((await writeArchive(root,pool,{retain:false})).name)
  }
  await replace('UPDATE homework_submissions SET id=DEFAULT WHERE id=$1',[work[2].id])
  assert.equal(work[0].bytes.length,work[2].bytes.length)
  await replace('UPDATE attachments SET data=$1 WHERE id=$2',[work[2].bytes,work[0].attachmentId])
  await replace('UPDATE homework_reviews SET score=max_score-score WHERE submission_id IN ($1,$2)',
    [work[1].id,work[4].id],2)
  await replace("UPDATE homework_reviews SET marks=jsonb_set(marks,'{0,x}','0.5') WHERE submission_id=$1",
    [work[0].id])
  const swap=await pool.query(`UPDATE task_state SET state=jsonb_set(state,'{xp}',to_jsonb(31-xp))
    WHERE course_id='demo' AND task_id='tower' AND user_id IN ($1,$2) RETURNING xp`,
    [work[0].studentId,work[2].studentId])
  assert.deepEqual(swap.rows.map(r=>r.xp).sort(),[11,20])
  // Alternate two incomparable distributions. Both have 31 XP, neither restores
  // the original [11,20]. Only the first two A/B duplicates age past the 12.
  for(let i=0;i<14;i++){
    if(i>0)await pool.query(`UPDATE task_state SET state=jsonb_set(state,'{xp}',to_jsonb(
      CASE WHEN user_id=$1 THEN $3::int ELSE $4::int END))
      WHERE course_id='demo' AND task_id='tower' AND user_id IN ($1,$2)`,
      [work[0].studentId,work[2].studentId,...(i%2?[19,12]:[20,11])])
    await writeArchive(root,pool,{retain:i===13})
  }
  const retained=await copies(root)
  assert.deepEqual(retained.slice(12),protectedCopies)
  assert.equal((await writeArchive(root,pool)).name,retained[0])
  restore=createDb(await create())
  await readArchive(root,protectedCopies.at(-1),restore)
  assert.equal(digest(await snapshot(restore)),before)
  await restore.end()
  restore=null
  console.log('Restored same-count submission, photo, score, mark and XP history without extra alternating XP copies')
  const damaged=join(folder,retained[0])
  await writeFile(damaged,'truncated')
  const prior=await writeArchive(root,pool,{force:true})
  assert.equal((await copies(root)).length,retained.length+1)
  await verifyArchive(root,retained.at(-1))
  console.log('Retention paused on damage')

  // A partially restored last.json can name a valid older copy while keeping
  // the latest fingerprint. Losing the new archive must not suppress a retry.
  const update=await pool.query(`UPDATE task_state SET state=jsonb_set(state,'{xp}',to_jsonb(xp+1))
    WHERE course_id='demo' AND task_id='tower' AND user_id=$1`,[work[0].studentId])
  assert.equal(update.rowCount,1)
  const latest=await writeArchive(root,pool,{retain:false})
  assert.notEqual(latest.fingerprint,prior.fingerprint)
  const index=join(root,'last.json')
  await rm(join(folder,latest.name))
  await writeFile(index,JSON.stringify({...latest,name:prior.name}))
  const replacement=await writeArchive(root,pool,{retain:false})
  assert.notEqual(replacement.name,prior.name)
  assert.equal(replacement.fingerprint,latest.fingerprint)
  assert.equal(JSON.parse(await readFile(index,'utf8')).name,replacement.name)
  assert.equal((await writeArchive(root,pool)).name,replacement.name)
  restore=createDb(await create())
  await readArchive(root,replacement.name,restore)
  assert.equal(digest(await snapshot(restore)),digest(await snapshot(pool)))
  await restore.end()
  restore=null
  console.log('Mismatched last.json repaired, new XP restored and true duplicate reused')
  await server.close()
  server=await startClassroom({databaseUrl:dest,port:fixturePort(),afterRestore:true})
  await verifySchool(server,expected)
  await exerciseAfterRestore(server,expected)
  console.log('Fresh accounts, permissions, grades, photos, XP and subsequent writes passed')
}finally{
  if(restore)await restore.end()
  if(server)await server.close()
  for(const name of databases)await admin.query('DROP DATABASE '+name)
  await admin.end()
  assert.equal(root.slice(0,-6),join(tmpdir(),'portable-test-'))
  await rm(root,{force:true,recursive:true})
}
