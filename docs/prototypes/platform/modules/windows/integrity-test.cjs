const test=require('node:test'),assert=require('node:assert/strict')
const {initialize,decode,vault}=require('./store.cjs')
const {createHash,randomUUID}=require('node:crypto'),fs=require('node:fs'),path=require('node:path')
const envelope=data=>{
 return Buffer.from(JSON.stringify({data,sha256:createHash('sha256').update(data).digest('hex')}))
}
const snapshot=(rows,day=1)=>envelope(JSON.stringify({date:new Date(Date.now()-86400000*day).toISOString(),format:1,rows}))
function importer(){
 // Load the actual browser parser, with the app's account list but without starting IndexedDB or the UI.
 const text=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8')
 const accounts=text('app-shell.js').split('const main=')[0]
 return require('node:vm').runInNewContext(text('database.js')+'\n'+accounts+'\ndatabaseLayer(catalog,accounts).parse',
  {catalog:JSON.parse(text('departments.json')),crypto:globalThis.crypto,TextEncoder})
}
const row=(id,data)=>({id,actor:'t1',at:123,data})
const base=[row('office/public',{lessons:[]}),row('work/public',{tasks:[{id:'x'}]})]
const full=[...base,row('work/s1',{papers:{x:[{id:'v',photo:'synthetic',written:'test'}]},progress:{x:{xp:10}}}),row('work/home:s1',{grades:[{score:3}]})]
function create(t){
 const tmp=path.resolve(__dirname,'../tmp')
 fs.mkdirSync(tmp,{recursive:true})
 const dir=fs.mkdtempSync(path.join(tmp,'integrity-')),source=path.join(dir,'source'),dest=path.join(dir,'dest')
 fs.mkdirSync(source);fs.mkdirSync(dest);initialize(dest,source)
 t.after(()=>{assert.equal(fs.realpathSync.native(dir),dir);assert.equal(path.dirname(dir),tmp);fs.rmSync(dir,{recursive:true,maxRetries:3})})
 return {source,v:vault(dest)}
}
test('reject unsupported records even when checksum is valid',()=>{
 const cases=[[base[0],row('work/public',{tasks:[{}]})],[base[1],row('office/public',{lessons:'x'})],...[
  row('work/home:s1',{grades:null}),row('work/s1',{papers:null}),row('work/public',{}),
  row('work/self:unknown',{}),row('space/s99',{}),row('module/public',{}),row('_events/work/s1/x',{}),
  row('family/family:s1',{consent:{granted:true,by:'p2',id:'x'}}),row('_config/modules',{bad:1})
 ].map(r=>[...base,r])]
 for(const rows of cases)assert.throws(()=>decode(snapshot(rows)))
 assert.equal(decode(snapshot(full)).rows,4)
})
test('a checksum-valid actor array cannot age out the last importable generation',async t=>{
 const {source,v}=create(t),file=path.join(source,'current.json'),parse=importer()
 let now=Date.UTC(2026,0,2,12)
 t.mock.method(Date,'now',()=>++now)
 const good=snapshot(full)
 fs.writeFileSync(file,good)
 const saved=v.capture(source)
 for(let i=0;i<13;i++){
  const bad=snapshot([{...full[0],actor:['t1'],rev:i},...full.slice(1)])
  await assert.rejects(parse(bad.toString()))
  fs.writeFileSync(file,bad)
  assert.throws(()=>v.capture(source),/invalid/)
 }
 assert.deepEqual(v.inspect().map(a=>a.name),[saved.name])
 const restored=v.restore(saved.name).raw
 assert.deepEqual(restored,good)
 assert.equal((await parse(restored.toString())).rows.length,full.length)
})
test('non-finite JSON numbers in nested data fail both vault verification and import',async()=>{
 const parse=importer(),data=JSON.parse(snapshot(full)).data
 for(const number of ['1e350','-1e350']){
  const raw=envelope(data.replace('"xp":10','"xp":'+number))
  await assert.rejects(parse(raw.toString()))
  assert.throws(()=>decode(raw),/invalid/)
 }
})
test('12+ later partial but well-formed versions cannot prune the last complete work',t=>{
 const {v,source}=create(t)
 const f=path.join(source,'current.json')
 const first=snapshot(full)
 fs.writeFileSync(f,first)
 const n=v.capture(source).name
 for(let i=0;i<17;i++){fs.writeFileSync(f,snapshot([...base,row('study/s1',{i})]));v.capture(source)}
 assert.deepEqual(v.restore(n).raw,first)
})
test('delayed write to a retired profile cannot change the active source',t=>{
 const {source,v}=create(t),a=randomUUID(),b=randomUUID()
 const file=id=>path.join(source,'current-'+id+'.json')
 const owner=path.join(source,'writer.txt')
 fs.writeFileSync(file(a),snapshot(base))
 assert.throws(()=>v.capture(source))
 fs.writeFileSync(owner,a)
 const old=v.capture(source).name
 const newer=snapshot(full)
 fs.writeFileSync(file(b),newer)
 fs.writeFileSync(owner,b)
 const current=v.capture(source)
 assert.notEqual(current.name,old)
 fs.writeFileSync(file(a),snapshot([...base,row('study/s1',{late:true})]))
 assert.equal(v.capture(source).name,current.name)
 assert.deepEqual(v.restore(current.name).raw,newer)
 fs.writeFileSync(owner,'')
 assert.throws(()=>v.capture(source))
})
test('rotation preserves the only copy of a lost module, even with other modules still active',t=>{
 const {v,source}=create(t),f=path.join(source,'current.json')
 const first=snapshot([...base,row('sheets/s1',{work:'first'}),row('desk/staff',{item:'previous'})])
 fs.writeFileSync(f,first)
 const n=v.capture(source).name
 for(let i=0;i<18;i++){
  fs.writeFileSync(f,snapshot([...base,row('sheets/s1',{i})]))
  v.capture(source)
 }
 assert.deepEqual(v.restore(n).raw,first)
 assert.equal(v.inspect().length,13)
})
test('audit checks both event-only and direct modules without exposing rows or writing an export',t=>{
 const {source,v}=create(t),f=path.join(source,'current.json'),dir=path.join(source,'../dest')
 const lab=row('_events/lab/s1/experiment',{module:'lab',studentId:'s1',id:'experiment',skill:1,at:8,correct:true})
 assert.equal(v.audit().state,'waiting')
 fs.writeFileSync(f,snapshot([...full,lab]));v.capture(source)
 const files=fs.readdirSync(dir)
 const a=v.audit()
 assert.equal(a.state,'verified')
 assert.deepEqual([a.good,a.bad,a.covered,a.counts.work,a.counts.lab,a.counts.office,a.counts.desk],[1,0,3,3,1,1,0])
 assert.equal(Object.keys(a.counts).length,14)
 assert.doesNotMatch(JSON.stringify(a),/synthetic|experiment|DDMODULE|s1|\.ddm/)
 assert.deepEqual(fs.readdirSync(dir),files)
 const torn=path.join(dir,'archives','modules-9999999999999-123456789012345678901234.ddm')
 fs.writeFileSync(torn,'DDMODULE')
 const degraded=v.audit()
 assert.equal(degraded.state,'degraded')
 assert.equal(degraded.bad,1)
 assert.deepEqual(degraded.counts,a.counts)
})
