'use strict';
function databaseLayer(catalog,accounts,ready,report,afterWrite=()=>{},onFresh=()=>{}){
 const storeName='records', ids=catalog.map(c=>c[0]), dbid='ddphys.studio.2026.v1'
 let db,cache=new Map(),channel,recovery
 const epoch=()=>recovery?.token||''
 const version=()=>epoch()+':'+(cache.get('_history')?.version||cache.get('_history')?.at||0)
 const clone=x=>structuredClone(x),watchers=new Set()
 const keypath=(module,key)=>module+'/'+key
 const uid=()=>crypto.randomUUID()
 const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
 const students=accounts.filter(x=>x.role==='student')
 const validGrant=(sid,c)=>c?.granted===true&&typeof c.id==='string'&&c.id.trim().length>0&&accounts.some(a=>a.role==='parent'&&a.child===sid&&a.id===c.by)
 const hasConsent=u=>u.role!=='student'||validGrant(u.id,cache.get('family/family:'+u.id)?.data?.consent)
 const visible=(u,s)=>u.role==='teacher'||u.id===s.id||u.child===s.id||(u.role==='assistant'&&u.group===s.group)
 function allowed(u,m,k,write=false){
   if(!hasConsent(u))return false
   if(!ids.includes(m)||typeof k!=='string')return false
   let teacher=u.role==='teacher',assistant=u.role==='assistant'
   if(k==='public')return !write||teacher
   if(k==='staff')return teacher
   if(k==='team')return teacher||assistant
   if(k==='self:'+u.id)return true
   const s=students.find(x=>k===x.id||['home:','family:','private:'].some(p=>p+x.id===k))
   if(!s||!visible(u,s))return false
   if(teacher)return true
   if(k.startsWith('family:'))return u.role==='parent'
   if(k.startsWith('home:'))return !write&&u.role==='parent'
   if(k.startsWith('private:'))return u.id===s.id
   if(assistant)return ['work','inbox','sheets'].includes(m)
   return u.id===s.id||(u.role==='parent'&&!write)
 }
 function validate(x,depth=0){
   if(depth>50)throw Error('Слишком глубокая структура')
   if(x===null||typeof x==='string'||typeof x==='boolean'||Number.isFinite(x))return
   if(!x||typeof x!=='object'||(!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype))throw Error('Неподдерживаемый тип данных')
   for(const k of Object.keys(x)){
    if(['__proto__','prototype','constructor'].includes(k))throw Error('Недопустимое имя поля')
    validate(x[k],depth+1)
   }
 }
 function accept(x){
   if(!x||typeof x!=='object'||typeof x.then==='function')throw Error('Ожидалась запись')
   const value=JSON.parse(JSON.stringify(x));validate(value)
   if(JSON.stringify(value).length>30000000)throw Error('Запись больше 30 МБ')
   return value
 }
 function load(){
  return new Promise((ok,fail)=>{
   const tx=db.transaction(storeName,'readonly'),all=tx.objectStore(storeName).getAll()
   tx.oncomplete=()=>{
    cache=new Map(all.result.map(x=>[x.id,x]))
    recovery=cache.get('_recovery');cache.delete('_recovery')
    ok()
   }
   tx.onabort=()=>fail(tx.error)
  })
 }
 const changed=async info=>{const before=epoch();await load();for(const fn of [...watchers])try{if(watchers.has(fn))fn(before===epoch()?'update':'restore',info?.owner)}catch(e){report(e)}}
 async function start(){
  db=await new Promise((ok,fail)=>{
   const req=indexedDB.open(dbid,1)
   req.onupgradeneeded=()=>{
    onFresh()
    const os=req.result.createObjectStore(storeName,{keyPath:'id'})
    const date=(days,time='18:00')=>{const d=new Date();d.setDate(d.getDate()+days);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)+'T'+time}
    const seed=(id,data)=>os.add({id,data,actor:'t1',rev:1,at:Date.now()})
    for(const parent of accounts.filter(x=>x.role==='parent'&&x.child!=='s4')){
      const consent={granted:true,id:uid(),by:parent.id,at:Date.now(),sample:true}
      os.add({id:'family/family:'+parent.child,data:{consent,history:[consent],polls:[]},actor:parent.id,rev:1,at:Date.now()})
    }
    seed('work/public',{tasks:[{id:'work-tower',problemId:'tower',title:'Бросок с башни',group:'g1',due:date(2)},{id:'work-slope',problemId:'incline-acc',title:'Ускорение бруска',group:'g2',due:date(3)}]})
    seed('office/public',{lessons:[{id:'kin1',title:'Равномерное движение',group:'g1',start:date(-2),url:'',cancelled:false},{id:'kin2',title:'Бросок под углом',group:'g1',start:date(1),url:'',cancelled:false},{id:'dyn1',title:'Силы и ускорение',group:'g2',start:date(2),url:'',cancelled:false}],slots:[{id:'slot1',start:date(3,'16:30')}]})
   }
   req.onsuccess=()=>ok(req.result)
   req.onerror=()=>fail(req.error)
  })
  await load()
  if('BroadcastChannel' in window){channel=new BroadcastChannel(dbid);channel.onmessage=event=>changed(event?.data).catch(report)}
  else window.addEventListener('focus',()=>changed().catch(report))
  db.onversionchange=()=>{db.close();report(Error('Обновите страницу'))}
  ready()
 }
 function commit(user,pairs,checks=[],token=epoch()){
  if(!pairs.length)return Promise.resolve([])
  if(new Set(pairs.map(([id])=>id)).size!==pairs.length)return Promise.reject(Error('Запись повторяется в пакете'))
  return new Promise((ok,fail)=>{
    const tx=db.transaction(storeName,'readwrite',{durability:'strict'}),os=tx.objectStore(storeName)
    const changes=[],when=Date.now();let err
    const guard=os.get('_recovery')
    guard.onsuccess=()=>{
     if((guard.result?.token||'')!==token){err=Error('База заменена. Откройте раздел заново.');tx.abort()}
    }
    if(user.role==='student'){
      const grant=os.get('family/family:'+user.id)
      grant.onsuccess=()=>{if(!validGrant(user.id,grant.result?.data?.consent)){err=Error('Кабинет закрыт до согласия родителя');tx.abort()}}
    }
    for(const [id,check] of checks){
     const req=os.get(id)
     req.onsuccess=()=>{
      try{
       const ok=check(req.result?.data)
       if(ok===false||ok?.then)throw Error('Данные изменились. Проверьте их перед сохранением.')
      }catch(e){err=e;tx.abort()}
     }
    }
    for(const [id,fn] of pairs){
      const req=os.get(id)
      req.onsuccess=()=>{
       try{
        const old=req.result
        const raw=fn(clone(old?.data))
        if(raw===undefined&&old){changes.push(old);return}
        const record={id,rev:(old?.rev||0)+1,data:accept(raw),at:when,actor:user.id}
        if(id.startsWith('family/family:')){
         const sid=id.split(':')[1],c=record.data.consent
         if(c?.granted&&!validGrant(sid,c))throw Error('Проверьте привязку согласия')
         if(user.role!=='parent'&&JSON.stringify(c)!==JSON.stringify(old?.data?.consent))throw Error('Только родитель меняет согласие')
        }
        os.put(record);changes.push(record)
       }catch(e){err=e;tx.abort()}
      }
    }
    const history=os.get('_history')
    history.onsuccess=()=>{
     const data=(history.result?.data||[]).concat(pairs.map(([path])=>({module:path.split('/')[0],key:path.split('/').slice(1).join('/'),actor:user.id,at:when}))).slice(-700)
     const rec={id:'_history',data,actor:user.id,at:when,version:uid()};os.put(rec);changes.push(rec)
    }
    tx.onabort=()=>fail(err||tx.error||Error('Запись отменена'))
    tx.oncomplete=()=>{
     changes.forEach(r=>cache.set(r.id,r))
     const personal=pairs.every(([id])=>id.endsWith('/self:'+user.id))
     channel?.postMessage(personal?{owner:user.id}:'changed')
     ok(changes.slice(0,pairs.length).map(x=>clone(x.data)))
     afterWrite()
    }
  })
 }
 function api(user,module){
  const token=epoch()
  const key=k=>k==='self'?'self:'+user.id:k
  function read(m,k,fallback){
   const real=key(k)
   if(!allowed(user,m,real))return clone(fallback)
   const value=clone(cache.get(keypath(m,real))?.data??fallback)
   if(m==='sheets'&&k==='public'&&value?.board&&user.role!=='teacher'&&(user.role==='parent'||!user.group||user.group!==value.board.group))delete value.board
   return value
  }
  const batch=async (input,checks=[])=>{
    if(!Array.isArray(input))throw Error('Неверный пакет')
    const pairs=input.map(([k,f])=>{const real=key(k);if(!allowed(user,module,real,true))throw Error('Нет права на запись');return [keypath(module,real),typeof f==='function'?f:()=>f]})
    const guards=checks.map(([m,k,fn])=>{
     const real=key(k)
     if(!allowed(user,m,real)||typeof fn!=='function')throw Error('Нет права на чтение')
     return [keypath(m,real),data=>{
      if(m==='sheets'&&real==='public'&&data?.board&&user.role!=='teacher'&&(user.role==='parent'||!user.group||user.group!==data.board.group))delete data.board
      return fn(data)
     }]
    })
    guards.unshift(['_config/modules',config=>config?.[module]!==false])
    return commit(user,pairs,guards,token)
  }
  const subset=students.filter(s=>visible(user,s)).map(s=>({id:s.id,name:s.name,group:s.group}))
  const groups=[{id:'g1',name:'10 А'},{id:'g2',name:'10 Б'}].filter(g=>subset.some(s=>s.group===g.id))
  const handlers=new Set()
  return {user:clone(user),students:subset,groups,studentId:subset[0]?.id,today,uid,read,get:(k,f)=>read(module,k,f),batch,
   update:async(k,f)=>(await batch([[k,f]]))[0], set:async(k,v)=>(await batch([[k,()=>v]]))[0],
   watch(fn){
    const listener=(why,owner)=>{if(why==='restore'||!owner||owner===user.id)fn(why)}
    watchers.add(listener);handlers.add(listener)
    return ()=>{watchers.delete(listener);handlers.delete(listener)}
   },
   cleanup(){for(const fn of handlers)watchers.delete(fn);handlers.clear()},
   audit:()=>user.role==='teacher'?clone(cache.get('_history')?.data||[]):[],
   results:()=>hasConsent(user)?Array.from(cache.values()).filter(x=>x.id.startsWith('_events/')&&subset.some(s=>s.id===x.data.studentId)).map(x=>clone(x.data)).sort((a,b)=>a.at-b.at):[],
   result:async event=>{
     if(!event||!['student','teacher'].includes(user.role)||!subset.some(s=>s.id===event.studentId)||typeof event.id!=='string'||!event.id||typeof event.correct!=='boolean'||!Number.isInteger(event.skill)||event.skill<1||event.skill>25)throw Error('Проверьте данные попытки')
     const value={...event,module,at:Date.now(),points:Math.min(100,Math.max(0,Number(event.points)||0))}
     const path='_events/'+module+'/'+event.studentId+'/'+encodeURIComponent(event.id)
     return (await commit(user,[[path,old=>old||value]],[['_config/modules',config=>config?.[module]!==false]],token))[0]
   }}
 }
 async function digest(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('')}
 async function snapshot(){
  const all=await new Promise((ok,fail)=>{
   const tx=db.transaction(storeName,'readonly'),list=tx.objectStore(storeName).getAll()
   tx.oncomplete=()=>ok(list.result)
   tx.onabort=()=>fail(tx.error)
  })
  const rows=all.filter(r=>r.id!=='_recovery'),history=rows.find(r=>r.id==='_history')
  const stamp=(all.find(r=>r.id==='_recovery')?.token||'')+':'+(history?.version||history?.at||0)
  const data=JSON.stringify({format:1,date:new Date().toISOString(),rows})
  const raw=JSON.stringify({data,sha256:await digest(data)})
  if(new Blob([raw]).size>120000000)throw Error('Объём превышает лимит восстановления 120 МБ. Сохраните все исходные фотографии.')
  return {raw,version:stamp}
 }
 async function dump(){return (await snapshot()).raw}
 async function parse(file){
  const incoming=JSON.parse(file)
  if(typeof incoming.data!=='string'||await digest(incoming.data)!==incoming.sha256)throw Error('Копия повреждена')
  const parsed=JSON.parse(incoming.data)
  if(parsed.format!==1||!Array.isArray(parsed.rows)||!parsed.rows.length||!Number.isFinite(Date.parse(parsed.date)))throw Error('Копия пуста или её формат неизвестен')
  const seen=new Set()
  for(const r of parsed.rows){
   validate(r)
   if(typeof r.id!=='string'||seen.has(r.id)||!accounts.some(a=>r.actor===a.id)||!Number.isFinite(r.at))throw Error('Проверьте структуру копии')
   const [m,k,s]=r.id.split('/')
   if(m==='_events'){
    if(!ids.includes(k)||!students.some(x=>x.id===s)||s!==r.data.studentId||r.data.module!==k||typeof r.data.correct!=='boolean'||typeof r.data.id!=='string'||!r.data.id||r.id!=='_events/'+k+'/'+s+'/'+encodeURIComponent(r.data.id)||!Number.isInteger(r.data.skill)||r.data.skill<1||r.data.skill>25||!Number.isFinite(r.data.at))throw Error('Повреждена попытка')
   }else if(r.id==='_history'){if(!Array.isArray(r.data))throw Error('Повреждена история')}
   else if(r.id!=='_config/modules'&&(!accounts.some(u=>allowed(u,m,k,true)||(ids.includes(m)&&k==='self:'+u.id))||s||r.id.split('/').length!==2))throw Error('Неизвестный раздел')
   if(r.id.startsWith('family/family:')&&r.data.consent?.granted&&!validGrant(k.split(':')[1],r.data.consent))throw Error('Неверная запись согласия')
   if(r.id==='_config/modules'&&(Array.isArray(r.data)||Object.entries(r.data).some(([key,val])=>!ids.includes(key)||typeof val!=='boolean')))throw Error('Проверьте настройки разделов')
   if(r.id==='work/public'&&(!Array.isArray(r.data.tasks)||r.data.tasks.some(t=>!t||typeof t.id!=='string'||!t.id)))throw Error('Повреждён список заданий')
   if(r.id==='office/public'&&['lessons','slots'].some(f=>r.data[f]!=null&&!Array.isArray(r.data[f])))throw Error('Повреждено расписание')
   if(m==='work'&&k.startsWith('home:')&&r.data.grades!==undefined&&!Array.isArray(r.data.grades))throw Error('Повреждены оценки')
   if(m==='work'&&students.some(x=>x.id===k)&&r.data.papers!==undefined&&(!r.data.papers||Array.isArray(r.data.papers)||typeof r.data.papers!=='object'||Object.values(r.data.papers).some(list=>!Array.isArray(list)||list.some(p=>!p||typeof p.id!=='string'))))throw Error('Повреждена история работ')
   accept(r.data);seen.add(r.id)
  }
  if(!seen.has('work/public')||!seen.has('office/public'))throw Error('Копия неполная. Нужны разделы заданий и расписания.')
  return parsed
 }
 async function restore(file,expected=version()){
  const parsed=await parse(file)
  await new Promise((ok,fail)=>{
   const tx=db.transaction(storeName,'readwrite',{durability:'strict'}),os=tx.objectStore(storeName)
   let err
   tx.onabort=()=>fail(err||tx.error);tx.oncomplete=()=>ok()
   const snapshot=os.getAll()
   snapshot.onsuccess=()=>{
    try{
     const old=snapshot.result,meta=old.find(r=>r.id==='_history'),last=old.find(r=>r.id==='_recovery')
     if((last?.token||'')+':'+(meta?.version||meta?.at||0)!==expected)throw Error('После проверки появились новые записи. Выберите файл ещё раз.')
     const rows=old.filter(r=>r.id!=='_recovery')
     const saved=JSON.stringify({format:1,date:new Date().toISOString(),rows})
     const rescue={id:'_recovery',token:uid(),at:Date.now(),count:rows.length,content:new Blob([saved],{type:'application/json'})}
     os.clear()
     for(const r of parsed.rows)os.add(r)
     os.add(rescue)
    }catch(e){err=e;tx.abort()}
   }
  })
  await load();channel?.postMessage('restore');afterWrite()
 }
 async function previous(){
  if(!recovery)throw Error('Предыдущей версии нет')
  const data=await recovery.content.text()
  return JSON.stringify({data,sha256:await digest(data)})
 }
 return {start,api,dump,snapshot,parse,restore,previous,version,rows:()=>[...cache.values()],undoInfo:()=>recovery?{at:recovery.at,count:recovery.count}:null,hasConsent,config:()=>clone(cache.get('_config/modules')?.data||{}),configure:(user,patch)=>{if(user.role!=='teacher')throw Error('Только преподаватель');return commit(user,[['_config/modules',old=>({...old,...patch})]])},count:()=>cache.size}
}
