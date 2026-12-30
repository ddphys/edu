'use strict'
const {vault,durable,safe}=require('./store.cjs')
const path=require('node:path')
const fs=require('node:fs')

function collect(source,dir){
 let result
 try{
  const {status,source:date,archiveDate,counts,good,bad}=vault(dir).capture(source,{report:true})
  result=status==='waiting'?{state:'waiting'}:{state:status,date,archiveDate,counts,good,bad}
 }catch(error){
  const reason=['space','ENOSPC'].includes(error?.code||error?.message)?'space':
    ['missing','missing-writer','writer','changed-writer','channel'].includes(error?.message)?'source':'check'
  result={state:'failed',reason}
 }
 try{
  const {bavail,bsize}=fs.statfsSync(dir)
  result.freeBytes=bavail*bsize
 }catch{}
 result.checked=new Date().toISOString()
 // Report publication failures must reach the Windows worker. An old receipt
 // can otherwise look like a successful run.
 safe(source,true)
 durable(path.join(source,'status.json'),JSON.stringify(result),true)
 return result
}

module.exports={collect}
if(require.main===module){
 try{console.log(JSON.stringify(collect('D:\\DDPHYS-Modules','C:\\ProgramData\\DDPHYS-Modules-Recovery')))}
 catch{process.exitCode=1}
}
