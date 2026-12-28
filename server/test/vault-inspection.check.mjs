import test from 'node:test'
import assert from 'node:assert/strict'
import {createCipheriv,createHash} from 'node:crypto'
import {mkdir,mkdtemp,readFile,readdir,rm,unlink,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {inspectVault,reportVault,chooseArchive} from '../src/vault-inspection.js'

const now=1800000000000
const key=Buffer.alloc(32,7)
const names=[1,2,1503,3000].map((minutes,i)=>
  'auto-'+(now-minutes*60000)+'-'+String(i).repeat(24)+'.ddphys')

async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'ddphys-inspect-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const archives=join(root,'archives')
  const keyPath=join(root,'keys','recovery.key')
  await mkdir(archives)
  await mkdir(join(root,'keys'))
  await writeFile(keyPath,key)
  await writeFile(join(root,'vault.json'),JSON.stringify({format:1,id:createHash('sha256').update(key).digest('hex')}))
  // Exercise the real authenticated envelope without a database or a disk reserve.
  async function put(index,damaged=false){
    const name=names[index]
    const iv=Buffer.alloc(12,index+1)
    const cipher=createCipheriv('aes-256-gcm',key,iv)
    cipher.setAAD(Buffer.from(name))
    const bytes=Buffer.concat([Buffer.from('DDPHYS01'),iv,cipher.update(gzipSync('{}\n')),cipher.final(),cipher.getAuthTag()])
    if(damaged)bytes[bytes.length-1]^=1
    await writeFile(join(archives,name),bytes)
  }
  return {root,archives,keyPath,put}
}

async function choose(root,result,...answers){
  const lines=[]
  const io={async question(prompt){
    lines.push(prompt)
    assert.ok(answers.length,'unexpected prompt')
    return answers.shift()
  }}
  const name=await chooseArchive(root,result,io,line=>lines.push(line))
  assert.equal(answers.length,0)
  const output=lines.join('\n')
  assert.doesNotMatch(output,/auto-|ddphys-inspect-|private|recovery\.key|DDPHYS01|Error|07070707/i)
  return {name,output}
}

test('foreign and partial names are ignored, even without a valid candidate',async t=>{
  const {root,archives,put}=await fixture(t)
  for(const file of ['private.ddphys',names[0]+'.part','auto-private.ddphys'])
    await writeFile(join(archives,file),'private')
  const empty=await inspectVault(root,now)
  assert.equal(empty.status,'empty')
  assert.equal((await choose(root,empty)).name,undefined)
  await put(1)
  const result=await inspectVault(root,now)
  assert.equal(result.status,'ok')
  assert.deepEqual(result.entries.map(e=>e.name),[names[1]])
  assert.equal((await choose(root,result,'1','1')).name,names[1])
})

test('two broken copies precede a verified fallback, with stable numbers and explicit consent',async t=>{
  const {root,archives,put}=await fixture(t)
  for(const i of [2,0,3,1])await put(i,i<2)
  const snapshot=async()=>Promise.all((await readdir(archives)).sort().map(async name=>[name,await readFile(join(archives,name))]))
  const before=await snapshot()
  const result=await inspectVault(root,now)
  assert.equal(result.status,'fallback')
  assert.deepEqual(result.entries.map(e=>e.name),names)
  const lines=[]
  assert.equal(reportVault(result,line=>lines.push(line)),true)
  assert.match(lines[0],/Последняя копия не прошла проверку/)
  assert.match(lines[1],/Проверенная резервная копия № 3 .*1 дн. 1 ч. 3 мин. назад/)
  for(const answer of ['','0','1','2','5','03','3.0','private'])
    assert.equal((await choose(root,result,answer)).name,undefined)
  for(const confirmation of ['','0','2'])
    assert.equal((await choose(root,result,'3',confirmation)).name,undefined)
  const fallback=await choose(root,result,'3','1')
  assert.ok(fallback.output.startsWith(lines.join('\n')))
  assert.equal(fallback.name,names[2])
  assert.equal((await choose(root,result,'4','1')).name,names[3])
  assert.deepEqual(await snapshot(),before)
})

test('a healthy latest copy must not mask a broken older generation',async t=>{
  const {root,put}=await fixture(t)
  await put(0)
  await put(1,true)
  await put(2)
  const result=await inspectVault(root,now)
  assert.equal(result.status,'degraded')
  assert.equal(result.best,0)
  const selected=await choose(root,result,'1','1')
  assert.equal(selected.name,names[0])
  assert.match(selected.output,/Не прошли проверку — 1 из 3/)
  assert.equal((await choose(root,result,'2')).name,undefined)
})

test('all damaged or renamed files prevent selection',async t=>{
  const {root,archives,put}=await fixture(t)
  await put(0)
  await writeFile(join(archives,names[1]),await readFile(join(archives,names[0])))
  await writeFile(join(archives,names[0]),'private')
  const result=await inspectVault(root,now)
  assert.equal(result.status,'failed')
  const {name,output}=await choose(root,result)
  assert.equal(name,undefined)
  assert.match(output,/Последняя копия не прошла проверку/)
  assert.match(output,/Ни одна копия/)
})

test('wrong, truncated and missing keys block every choice',async t=>{
  const {root,keyPath,put}=await fixture(t)
  await put(0)
  for(const replacement of [Buffer.alloc(32,8),'private',null]){
    if(replacement)await writeFile(keyPath,replacement)
    else await unlink(keyPath)
    const result=await inspectVault(root,now)
    assert.equal(result.status,'key')
    assert.match((await choose(root,result)).output,/Ключ восстановления/)
  }
})

test('a changed selection fails before confirmation without switching copies',async t=>{
  const {root,archives,put}=await fixture(t)
  await put(0)
  await put(1)
  const result=await inspectVault(root,now)
  await writeFile(join(archives,names[0]),'private')
  await assert.rejects(choose(root,result,'1'),/Invalid recovery data/)
})
