'use strict'
const {createHash}=require('node:crypto')

// Fixed drill scope. Never use a snapshot's own keys as the list of expected modules.
const namespaces='sheets steps space study exam skills club family ledger office inbox desk lab work'.split(' ')

function workTotals(rows){
 const totals={xp:0,photos:0,grades:0,reviews:0}
 for(const {id,data} of rows){
  if(/^work\/home:s\d+$/.test(id)){
   if(data.grades!==undefined&&!Array.isArray(data.grades))throw Error('Invalid work grades')
   totals.grades+=data.grades?.length??0
  }
  // Count submitted versions, including returns for revision, but never personal or team drafts.
  if(!/^work\/s\d+$/.test(id))continue
  for(const progress of Object.values(data.progress??{})){
   if(Number.isFinite(progress?.xp))totals.xp+=progress.xp
  }
  for(const papers of Object.values(data.papers??{})){
   if(!Array.isArray(papers))throw Error('Invalid work submissions')
   for(const paper of papers){
    if(paper.photo)totals.photos++
    if(paper.review)totals.reviews++
   }
  }
 }
 return totals
}

function assertCoverage(rows){
 if(!Array.isArray(rows))throw Error('Expected snapshot rows')
 const seen=new Set(),groups=new Map(namespaces.map(name=>[name,[]])),direct=new Set(),experiments=new Set()
 for(const row of rows){
  const id=row?.id
  if(typeof id!=='string'||!id)throw Error('Invalid snapshot ID')
  if(seen.has(id))throw Error('Duplicate snapshot ID')
  seen.add(id)
  if(id==='_history'||id==='_config/modules')continue
  // Lab progress is entirely event-sourced. Check both actual experiments.
  // Other modules must still have their own records, even if they emit events.
  if(id.startsWith('_events/')){
   const v=row.data
   if(!groups.has(v?.module)||!v.id||id!=='_events/'+v.module+'/'+v.studentId+'/'+encodeURIComponent(v.id))throw Error('Invalid result event')
   groups.get(v.module).push(row)
   const match=/^lab1-p-(32|40)-[a-zA-Z0-9_-]+$/.exec(v.id)
   if(match&&v.module==='lab'&&v.studentId==='s1'&&v.correct===true&&v.points===1)experiments.add(match[1])
   continue
  }
  const [name,key,...rest]=id.split('/')
  const group=groups.get(name)
  if(!group||!key||rest.length||!row.data||typeof row.data!=='object')throw Error('Invalid module row')
  group.push(row);direct.add(name)
 }
 const missing=namespaces.filter(name=>name==='lab'?experiments.size!==2:!direct.has(name))
 if(missing.length)throw Error('Missing modules: '+missing.join(', '))

 const modules={}
 for(const [name,group] of groups){
  // Sort the private buckets in IndexedDB key order, leaving the caller's rows untouched.
  group.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
  const digest=createHash('sha256').update(JSON.stringify(group)).digest('hex')
  modules[name]={count:group.length,digest}
 }
 return {rows:rows.length,modules,work:workTotals(groups.get('work'))}
}

module.exports={assertCoverage}
