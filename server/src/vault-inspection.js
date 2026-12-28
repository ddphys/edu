import {join} from 'node:path'
import {copies, safe, timeOf, verifyArchive} from './portable-archive.js'

function describe(name,now) {
  const date=new Date(timeOf(name))
  const minutes=Math.floor((now-date)/60000)
  const age=minutes<0 ? 'дата в будущем, проверьте часы' :
    minutes===0 ? 'меньше минуты назад' :
    [minutes>=1440 && Math.floor(minutes/1440)+' дн.',
     minutes%1440>=60 && Math.floor(minutes%1440/60)+' ч.',
     minutes%60>0 && minutes%60+' мин.'].filter(Boolean).join(' ')+' назад'
  return date.toLocaleString('ru-RU')+' ('+age+')'
}

export async function inspectVault(root,now=Date.now()) {
  // Check shared prerequisites separately. A missing key is not evidence of archive damage.
  try {
    await safe(root,true)
    await safe(join(root,'keys'),true)
    if((await safe(join(root,'keys','recovery.key'))).size!==32 ||
       (await safe(join(root,'vault.json'))).size>=200)return {status:'key'}
  } catch {return {status:'key'}}

  let names
  try {names=await copies(root)} catch {return {status:'unavailable'}}
  if(!names.length)return {status:'empty'}
  const entries=[]
  for(const name of names){
    let verified=false
    try {
      await verifyArchive(root,name)
      verified=true
    } catch(error) {
      if(error.message==='Wrong recovery key'||error instanceof SyntaxError)return {status:'key'}
    }
    entries.push({name,verified,label:describe(name,now)})
  }
  const best=entries.findIndex(entry=>entry.verified)
  const status=best<0?'failed':best>0?'fallback':entries.some(entry=>!entry.verified)?'degraded':'ok'
  return {status,entries,best}
}

const failures={
  key:'Ключ восстановления недоступен или не подходит. Сохраните все файлы. Проверьте доступ к исходному комплекту.',
  unavailable:'Не удалось прочитать папку копий. Проверьте права доступа.',
  empty:'Копии не найдены. Проверьте папку и исходные имена файлов.'
}

export function reportVault(result,log=console.log) {
  const {status,entries,best}=result
  if(!entries){
    log(failures[status])
    return false
  }
  if(best===0)log('Последняя копия проверена — '+entries[0].label)
  else {
    log('ВНИМАНИЕ! Последняя копия не прошла проверку — '+entries[0].label)
    if(best<0){
      log('Ни одна копия не прошла проверку. Проверьте ключ и целостность файлов. Восстановление невозможно.')
      return false
    }
    log('Проверенная резервная копия № '+(best+1)+' — '+entries[best].label)
  }
  const damaged=entries.filter(entry=>!entry.verified).length
  if(damaged)log('Не прошли проверку — '+damaged+' из '+entries.length+'. Сохраните все файлы для диагностики.')
  return true
}

export async function chooseArchive(root,result,io,log=console.log) {
  if(!reportVault(result,log))return
  log('Выберите проверенный снимок. Все изменения после его сохранения будут отсутствовать.')
  result.entries.forEach(({verified,label},i)=>{
    log((i+1)+'. '+label+' — '+(verified?'проверена':'не прошла проверку, недоступна'))
  })
  const answer=(await io.question('Номер копии или 0 для отмены > ')).trim()
  if(!/^[1-9]\d*$/.test(answer))return
  const selected=result.entries[Number(answer)-1]
  if(!selected?.verified){
    log('Копия недоступна. Восстановление отменено.')
    return
  }
  await verifyArchive(root,selected.name)
  log('Выбрана проверенная копия № '+answer+' — '+selected.label)
  log('Будет создан отдельный класс на диске C. Входы сбросятся, старые приглашения перестанут работать.')
  if((await io.question('Введите 1 для восстановления > ')).trim()==='1')return selected.name
}
