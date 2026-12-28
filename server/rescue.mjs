import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,lstat,unlink} from 'node:fs/promises'
import {createInterface} from 'node:readline/promises'
import {createDb} from './src/db.js'
import {startClassroom} from './src/classroom.js'
import {verifyArchive, initVault, safe, readArchive} from './src/portable-archive.js'
import {inspectVault, reportVault, chooseArchive} from './src/vault-inspection.js'
import {makeCluster,startCluster} from './src/rescue-postgres.js'

const folder=dirname(fileURLToPath(import.meta.url))
const root=resolve(folder,'../../..')
const state=join(root,'restored')
const ready=join(state,'complete.json')
const options={bin:join(root,'kit','postgres','bin'),state,port:55473}
const exists=async path=>lstat(path).then(()=>true,error=>{if(error.code==='ENOENT')return false;throw error})

async function recover(rootDir,name,target) {
  // A missing key or bad tag must fail before an empty database even exists.
  await verifyArchive(rootDir,name)
  await makeCluster(target)
  const cluster=await startCluster(target)
  const pool=createDb(cluster.url)
  let report
  try {
    report=await readArchive(rootDir,name,pool)
  } finally {
    try{await pool.end()}finally{await cluster.stop()}
  }
  await writeFile(join(target.state,'initial-access'),'1',{flag:'wx'})
  await writeFile(join(target.state,'complete.json'),JSON.stringify({name,...report}),{flag:'wx'})
  return report
}

async function serve(target,port){
  await safe(target.state,true)
  const marker=join(target.state,'complete.json')
  await safe(marker)
  const data=JSON.parse(await readFile(marker,'utf8'))
  if(data.tables!==18||data.sequences!==6)throw Error('Invalid restore')
  const flag=join(target.state,'initial-access')
  const first=await exists(flag)
  const cluster=await startCluster(target)
  let app
  try{
    app=await startClassroom({databaseUrl:cluster.url,port,afterRestore:first,rescue:true})
    if(first)await unlink(flag)
    return {app,cluster,async close(){try{await app.close()}finally{await cluster.stop()}}}
  }catch(error){
    try{await app?.close()}finally{await cluster.stop()}
    throw error
  }
}

async function menu() {
  if(!/^C:\\ProgramData\\DDPHYS-(Recovery|Drill-[a-f0-9]{32})$/i.test(root))
    throw Error('Run the installed kit')
  const io=createInterface({input:process.stdin,output:process.stdout})
  try {
    if(process.argv[2]==='init'){await initVault(root);return}
    if(process.argv[2]==='check'){
      const result=await inspectVault(root)
      reportVault(result)
      if(result.status!=='ok')process.exitCode=1
      return
    }
    if(process.argv.length!==2)throw Error('Unknown command')
    console.log('ddphys · Аварийное восстановление учебного класса')
    if(!await exists(state)){
      const inspection=await inspectVault(root)
      const name=await chooseArchive(root,inspection,io)
      if(!name){
        if(!inspection.entries||inspection.best<0)process.exitCode=1
        return
      }
      const result=await recover(root,name,options)
      console.log(`Восстановлены работы — ${result.counts.homework_submissions}, оценки — ${result.counts.homework_reviews}.`)
    }else{
      await safe(ready)
      console.log('Открываю уже восстановленный класс. Данные не будут заменены.')
    }
    const live=await serve(options,4318)
    try {
      console.log('Класс запущен на http://127.0.0.1:4318/')
      console.log('Перед допуском учеников проверьте права, смены паролей и состав групп после даты копии.')
      console.log('Это аварийный режим. Для новых независимых копий нужен второй диск.')
      await io.question('Чтобы сохранить данные и остановить класс, нажмите Enter. ')
    } finally {await live.close()}
  } finally {io.close()}
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  menu().catch(error=>{
    console.error('Не удалось завершить операцию. Проверьте права на папку, ключ, целостность копии, свободное место и порты 4318 и 55473. Сохраните все файлы.')
    if(error.code && /^[A-Z0-9_]{1,24}$/.test(error.code))console.error(error.code)
    process.exitCode=1
  })
}

export {recover,serve}
