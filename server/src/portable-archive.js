import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto'
import { open, lstat, readdir, readFile, writeFile, rename, unlink, statfs, realpath } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createGzip, createGunzip } from 'node:zlib'
import { StringDecoder } from 'node:string_decoder'
import { pipeline } from 'node:stream/promises'
import { captureRows, restoreRows } from './portable-rows.js'

const magic = Buffer.from('DDPHYS01')
const archivePattern = /^auto-(\d{13})-([a-f0-9]{24})\.ddphys$/
const sha = () => createHash('sha256')
const safety = 2 * 1024 ** 3
const limit = 512 * 1024 ** 2
function requireOk(value, reason) { if(!value) throw new Error(reason || 'Invalid recovery data') }

async function safe(path, dir = false) {
  const st = await lstat(path)
  requireOk(!st.isSymbolicLink() && (dir ? st.isDirectory() : st.isFile() && st.nlink === 1))
  requireOk((await realpath(path)).toLowerCase() === resolve(path).toLowerCase())
  return st
}

async function folder(root) {
  for(const path of [root,join(root,'keys'),join(root,'archives')]) await safe(path,true)
}
async function initVault(root) {
  await folder(root)
  requireOk(!(await readdir(join(root,'archives'))).length && !(await readdir(join(root,'keys'))).length,
    'Refusing to reinitialize a vault')
  const key = randomBytes(32)
  const id = sha().update(key).digest('hex')
  const options = {flag:'wx',mode:0o600}
  await writeFile(join(root,'keys','recovery.key'),key,options)
  await writeFile(join(root,'vault.json'),JSON.stringify({format:1,id})+'\n',options)
}
async function unlock(root) {
  await folder(root)
  const path = join(root,'keys','recovery.key'), meta = join(root,'vault.json')
  requireOk((await safe(path)).size === 32 && (await safe(meta)).size < 200)
  const key = await readFile(path)
  const descriptor = JSON.parse(await readFile(meta,'utf8'))
  requireOk(descriptor.format === 1 && descriptor.id === sha().update(key).digest('hex'),'Wrong recovery key')
  return key
}
async function copies(root) {
  await folder(root)
  return (await readdir(join(root,'archives'))).filter(name=>archivePattern.test(name)).sort().reverse()
}
function timeOf(name) {
  return new Date(Number(archivePattern.exec(name)[1])).toISOString()
}

async function* content(fd, key, name) {
  const {size}=await fd.stat()
  requireOk(size>36 && size<=limit)
  const prefix=Buffer.alloc(20),tag=Buffer.alloc(16)
  requireOk((await fd.read(prefix,0,20,0)).bytesRead===20 && prefix.subarray(0,8).equals(magic))
  requireOk((await fd.read(tag,0,16,size-16)).bytesRead===16)
  const decrypt=createDecipheriv('aes-256-gcm',key,prefix.subarray(8))
  decrypt.setAAD(Buffer.from(name))
  decrypt.setAuthTag(tag)
  const block=Buffer.alloc(128*1024)
  for(let cursor=20;cursor<size-16;){
    const read=await fd.read(block,0,Math.min(size-16-cursor,block.length),cursor)
    requireOk(read.bytesRead>0)
    cursor+=read.bytesRead
    yield decrypt.update(block.subarray(0,read.bytesRead))
  }
  yield decrypt.final()
}
async function authenticate(fd,key,name) {
  const hash=sha()
  for await(const chunk of content(fd,key,name))hash.update(chunk)
  return hash.digest('hex')
}
async function withArchive(root,name,fn) {
  requireOk(archivePattern.test(name))
  const key=await unlock(root)
  const file=join(root,'archives',name)
  await safe(file)
  const fd=await open(file,'r')
  try {
    await authenticate(fd,key,name)
    return await fn(fd,key)
  } finally {await fd.close()}
}

async function verifyArchive(root,name) {
  return withArchive(root,name,async()=>({name,created:timeOf(name)}))
}
async function readArchive(root,name,pool) {
  return withArchive(root,name,async(fd,key)=>{
    // No row goes to PostgreSQL until the complete file has authenticated.
    // Authenticate again while reading the same descriptor before committing.
    let report
    await pipeline(content(fd,key,name),createGunzip(),async function(source){
      async function* lines(){
        let line=''
        const decoder=new StringDecoder('utf8')
        for await(const block of source){
          line+=decoder.write(block)
          let pos
          while((pos=line.indexOf('\n'))>=0){
            yield line.slice(0,pos)
            line=line.slice(pos+1)
          }
          requireOk(line.length<=32*1024*1024)
        }
        requireOk(!line && !decoder.end())
      }
      report=await restoreRows(pool,lines())
    })
    return report
  })
}

async function persist(file,data) {
  const tmp=file+'.'+randomUUID()+'.part'
  await writeFile(tmp,JSON.stringify(data)+'\n',{flag:'wx',mode:0o600})
  await rename(tmp,file)
}
async function prune(root,retain) {
  if(retain===false)return
  // Only generated, authenticated snapshots are eligible. Leave foreign files alone.
  const list=await copies(root)
  if(list.length<=12)return
  // A broken recent generation must never displace a recoverable older copy.
  try {
    for (const name of list) await verifyArchive(root,name)
  } catch { return }
  const days=new Set()
  for(let i=0;i<list.length;i++){
    const name=list[i],day=timeOf(name).slice(0,10)
    const first=!days.has(day)
    days.add(day)
    if(i<12 || first && days.size<=7)continue
    const file=join(root,'archives',name)
    try {
      await verifyArchive(root,name)
      await safe(file)
      await unlink(file)
    } catch { /* Preserve unreadable evidence. */ }
  }
}
async function writeArchive(root,pool,{retain=true,force=false}={}) {
  const key=await unlock(root)
  const free=await statfs(root)
  requireOk(free.bavail*free.bsize>safety+limit,'Free space below reserve')
  const lock=await pool.connect()
  let owned=false
  try {
    owned=(await lock.query('SELECT pg_try_advisory_lock(727299) AS ok')).rows[0].ok
    requireOk(owned,'Backup already running')
    const name='auto-'+Date.now()+'-'+randomBytes(12).toString('hex')+'.ddphys'
    const file=join(root,'archives',name),temp=file+'.part'
    const iv=randomBytes(12)
    const cipher=createCipheriv('aes-256-gcm',key,iv)
    cipher.setAAD(Buffer.from(name))
    const raw=sha(),compressed=sha()
    const fd=await open(temp,'wx+',0o600)
    let complete=false
    try {
      let size=36
      await fd.writeFile(Buffer.concat([magic,iv]))
      async function* rows(){
        for await (const item of captureRows(pool)){
          raw.update(item)
          yield item
        }
      }
      await pipeline(rows(),createGzip({level:3}),async function(source){
        for await (const block of source){
          size+=block.length
          requireOk(size<=limit,'Classroom snapshot exceeds storage budget')
          compressed.update(block)
          await fd.writeFile(cipher.update(block))
        }
      })
      await fd.writeFile(Buffer.concat([cipher.final(),cipher.getAuthTag()]))
      await fd.sync()
      requireOk(await authenticate(fd,key,name)===compressed.digest('hex'))
      complete=true
    } finally {
      await fd.close()
      if(!complete)await unlink(temp).catch(()=>{})
    }
    const fingerprint=raw.digest('hex')
    const last=join(root,'last.json')
    let previous
    try{await safe(last);previous=JSON.parse(await readFile(last,'utf8'))}catch{}
    if(!force && previous?.fingerprint===fingerprint && archivePattern.test(previous.name) &&
        timeOf(previous.name).slice(0,10)===timeOf(name).slice(0,10)){
      const valid=await verifyArchive(root,previous.name).catch(()=>null)
      if(valid){
        await unlink(temp)
        const result={...valid,fingerprint,verified:new Date().toISOString()}
        await persist(last,result)
        return result
      }
    }
    await rename(temp,file)
    const result={name,created:timeOf(name),verified:new Date().toISOString(),fingerprint}
    await persist(last,result)
    await prune(root,retain)
    return result
  }finally{
    if(owned) await lock.query('SELECT pg_advisory_unlock(727299)').catch(()=>{})
    lock.release(true)
  }
}

export { initVault, verifyArchive, writeArchive, readArchive, copies, timeOf, safe }
