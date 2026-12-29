const test=require('node:test'),assert=require('node:assert/strict')
const {initialize,decode,vault}=require('./store.cjs')
const {createHash,randomUUID}=require('node:crypto'),fs=require('node:fs'),path=require('node:path')
const snapshot=(rows,day=1)=>{
 const data=JSON.stringify({date:new Date(Date.now()-86400000*day).toISOString(),format:1,rows})
 return Buffer.from(JSON.stringify({data,sha256:createHash('sha256').update(data).digest('hex')}))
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
