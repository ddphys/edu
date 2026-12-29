require('node:fs').mkdirSync('tmp',{recursive:true});
const fs=require('node:fs'),{spawnSync}=require('node:child_process')
const list=require('./departments.json').map(x=>x[0])
const out={}
for(const id of list){
 const files=fs.readdirSync(id).filter(x=>/^(qa|tests[\w.-]*)\.(js|cjs|mjs)$/.test(x)).map(x=>id+'/'+x)
 for(let f of files){
  let r=spawnSync(process.execPath,['--test','--test-reporter=tap',f],{timeout:60000,encoding:'utf8',maxBuffer:2000000})
  let str=(r.stdout||'')+(r.stderr||'')
  fs.writeFileSync('tmp/'+f.replace('/','-')+'.log',str)
  out[f]=[r.status,...['pass','fail','skipped','todo'].map(k=>Number(str.match(new RegExp('# '+k+' (\\d+)'))?.[1]||0))]
  if(r.status!==0)console.log(f,str.split('\n').filter(l=>l.includes('not ok')||l.match(/# Error/)).slice(0,3).join(' ').slice(0,240))
 }
}
fs.writeFileSync('tmp/suite.json',JSON.stringify(out,null,1))
console.log(Object.keys(out).length,'scripts',Object.values(out).reduce((a,v)=>v.map((x,i)=>x+a[i]),[0,0,0,0,0]))
if(Object.values(out).some(r=>r[0]!==0))process.exitCode=1
