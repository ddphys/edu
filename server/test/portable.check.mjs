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
    await writeArchive(root,pool)
  }
  const list=await copies(root)
  assert.equal(list.length,12)
  for(const file of list)await verifyArchive(root,file)
  assert((await readdir(folder)).includes('manual.txt'))
  assert((await readdir(folder)).includes('copy.part'))
  const damaged=join(folder,list[0])
  await writeFile(damaged,'truncated')
  await writeArchive(root,pool,{force:true})
  assert.equal((await copies(root)).length,13)
  await verifyArchive(root,list.at(-1))
  console.log('Concurrent snapshot stable, 12 authenticated copies kept, retention paused on damage, manual and partial files untouched')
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
