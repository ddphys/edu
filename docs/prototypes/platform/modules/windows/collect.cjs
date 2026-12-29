'use strict'
const {vault,durable,safe}=require('./store.cjs')
const path=require('node:path')
const source='D:\\DDPHYS-Modules',dir='C:\\ProgramData\\DDPHYS-Modules-Recovery'
let result={state:'failed'}
try{
 const {status,name,source:date}=vault(dir).capture(source)
 result={state:status,name,date}
}catch{}
try{
 safe(source,true)
 const file=path.join(source,'status.json')
 durable(file,JSON.stringify({...result,checked:new Date().toISOString()}),true)
}catch{process.exitCode=1}
console.log(JSON.stringify(result))
