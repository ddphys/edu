// file:// stays offline. Only an explicitly selected directory can receive a copy.
// Store the handle separately so it never enters exports or portable restores.
function desktopCopies(db,teacher,notify){
 const linkKey='ddphys.windows.link.1',lockKey=linkKey+'.writer'
 let settings,pending=0,queued=false,issue='',message='',recent='',timer
 const available=typeof window.showDirectoryPicker==='function'&&!!navigator.locks
 const enabled=()=>localStorage.getItem(linkKey)==='1'
 function link(value){
  if(!settings)settings=new Promise((ok,fail)=>{
   const req=indexedDB.open(linkKey,1)
   req.onupgradeneeded=()=>req.result.createObjectStore('links')
   req.onsuccess=()=>ok(req.result)
   req.onerror=()=>fail(req.error)
  })
  return settings.then(conn=>new Promise((ok,fail)=>{
   const tx=conn.transaction('links',value===undefined?'readonly':'readwrite')
   const store=tx.objectStore('links')
   const r=value===undefined?store.get('primary'):value===null?store.delete('primary'):store.put(value,'primary')
   tx.oncomplete=()=>ok(r.result)
   tx.onabort=()=>fail(tx.error)
  }))
 }
 async function read(handle,name,optional=false){
  try{
   const file=await (await handle.getFileHandle(name)).getFile()
   if(file.size>(name.startsWith('current')?120000000:2048))throw Error('size')
   return await file.text()
  }catch(e){if(optional&&e.name==='NotFoundError')return null;throw e}
 }
 async function write(handle,name,value){
  const f=await handle.getFileHandle(name,{create:true})
  const stream=await f.createWritable()
  try{await stream.write(value);await stream.close()}
  catch(e){try{await stream.abort()}catch{}throw e}
  if((await (await f.getFile()).text())!==value)throw Error('readback')
 }
 async function marker(handle){
  const m=JSON.parse(await read(handle,'channel.json'))
  if(m.format!=='DDPHYS-Windows-1'||!/^[a-f0-9-]{36}$/.test(m.channel))throw Error('channel')
  return m.channel
 }
 const fileName=id=>{
  if(!/^[a-f0-9-]{36}$/.test(id))throw Error('identity')
  return 'current-'+id+'.json'
 }
 async function send(){
  if(!enabled())return
  const current=await link()
  if(!current||await current.handle.queryPermission({mode:'readwrite'})!=='granted')throw Error('permission')
  const h=current.handle
  if(await marker(h)!==current.channel||await read(h,'writer.txt')!==current.id)throw Error('identity')
  const snap=await db.snapshot()
  await db.parse(snap.raw)
  // A successful commit is already durable in IndexedDB. Only mark the staged
  // version complete after file close and a separate read-back.
  await write(h,fileName(current.id),snap.raw)
  if(await read(h,'writer.txt')!==current.id)throw Error('identity')
  recent=new Date().toLocaleTimeString('ru-RU')
  issue='';message='Данные переданы на диск D в '+recent+'.'
 }
 const human=e=>e?.message==='identity'?'Эта папка связана с другой базой. Сначала восстановите её копию.':
    e?.message==='permission'?'Браузер не дал доступ к папке. Подключите её повторно.':
    e?.name==='AbortError'?'Выбор папки отменён.':
    'Не удалось передать изменения на диск D. Проверьте папку, разрешение браузера и свободное место. Скачайте копию вручную.'
 function refresh(){
  const status=document.getElementById('desktopState')
  const b=document.getElementById('desktopOff')
  const badge=document.getElementById('desktopBadge')
  if(b)b.hidden=!enabled()
  if(badge){
   badge.hidden=!enabled()
   badge.textContent=pending?'Запись на диск…':issue?'Копирование приостановлено':recent?'Записано на D · '+recent:'Связь с диском'
   badge.classList.toggle('copy-alert',!!issue)
  }
  if(!status)return
  status.textContent=issue||(pending?'Сохраняем на диске D. Дождитесь подтверждения.':message||(enabled()?'Папка подключена.':'Папка не подключена.'))
  status.classList.toggle('copy-alert',!!issue)
 }
 const fail=e=>{issue=human(e);if(teacher())notify(issue)}
 function changed(){
  if(!enabled()||!available)return
  if(pending){queued=true;return}
  pending++;refresh()
  navigator.locks.request(lockKey,send).catch(fail).finally(()=>{
   pending--;refresh()
   if(queued){queued=false;changed()}
  })
 }
 async function connect(){
  if(!teacher()||pending)return
  pending++;refresh()
  try{
   const h=await window.showDirectoryPicker({id:'ddphys-windows',mode:'readwrite'})
   if(!teacher())return
   await navigator.locks.request(lockKey,async()=>{
    const channel=await marker(h)
    const old=await link(),existing=await read(h,'writer.txt',true)
    if(!existing){
     for await(const name of h.keys())if(/^current(?:-.*)?\.json$/.test(name))throw Error('identity')
    }
    if(existing&&(old?.id!==existing||!enabled()||old.channel!==channel)){
     const previous=await db.parse(await read(h,fileName(existing)))
     const here=await db.parse((await db.snapshot()).raw)
     if(JSON.stringify(previous.rows)!==JSON.stringify(here.rows))throw Error('identity')
    }
    if(!teacher())return
    const id=existing&&existing===old?.id&&old.channel===channel?existing:crypto.randomUUID()
    const snap=await db.snapshot()
    await db.parse(snap.raw)
    if(!teacher())return
    if(!existing||id!==existing)await write(h,fileName(id),snap.raw)
    if(await read(h,'writer.txt',true)!==existing)throw Error('identity')
    await write(h,'writer.txt',id)
    await link({handle:h,id,channel})
    localStorage.setItem(linkKey,'1')
    await send()
   })
  }catch(e){fail(e)}
  finally{pending--;refresh();if(queued){queued=false;changed()}inspect()}
 }
 async function disconnect(){
  if(!teacher()||!confirm('Отключить передачу новых данных на диск D для этого профиля? Сохранённые файлы останутся на диске.'))return
  await navigator.locks.request(lockKey,async()=>{
   localStorage.removeItem(linkKey)
   const old=await link()
   if(old)await link({id:old.id})
   recent=issue=message=''
  })
  refresh();inspect()
 }
 async function inspect(){
  clearTimeout(timer)
  const target=document.getElementById('desktopCheck')
  if(!target||!teacher())return
  target.textContent=''
  if(!enabled())return
  try{
   const {handle,id}=await link()
   if(await read(handle,'writer.txt')!==id)throw Error('identity')
   const s=JSON.parse(await read(handle,'status.json'))
   const dt=Date.parse(s.checked)
   if(!Number.isFinite(dt)||Date.now()-dt>25*60000||dt>Date.now()+300000)throw Error()
   const time=new Date(dt).toLocaleString('ru-RU')
   if(['created','verified'].includes(s.state)){
    const current=JSON.parse(await read(handle,fileName(id)))
    const at=JSON.parse(current.data).date
    target.textContent='Последняя проверка на C · '+time+(at===s.date?'. Копия подтверждена.':'. Новые изменения ожидают копирования.')
   }else if(s.state==='waiting')target.textContent='Windows ожидает первую передачу. Следующая проверка в течение 10 минут.'
   else target.textContent='Проверьте хранилище на C. Есть ошибка копирования.'
  }catch{target.textContent='Нет свежего подтверждения с диска C. Проверьте расписание и доступ к папке.'}
  if(target.isConnected)timer=setTimeout(inspect,30000)
 }
 function mount(box){
  if(!available||!teacher())return
  box.innerHTML='<h3>Копирование при закрытом браузере</h3>'+
   '<p>На компьютере с установленным заданием DDPHYS один раз выберите папку <code>D:\\DDPHYS-Modules</code>. Если браузер запросит разрешение при следующем входе, подтвердите его повторно.</p>'+
   '<p>После каждого изменения этот профиль передаёт базу всех кабинетов в незашифрованный файл на D. Дождитесь сообщения о записи на D перед закрытием. Windows сохраняет зашифрованные копии на отдельном диске C каждые 10 минут, пока вы вошли в систему.</p>'+
   '<div class="row"><button id="desktopConnect">Подключить папку на D</button><button id="desktopOff" hidden>Отключить передачу</button></div>'+
   '<p id="desktopState" role="status"></p><p class="muted" id="desktopCheck"></p>'
  box.querySelector('#desktopConnect').onclick=connect
  box.querySelector('#desktopOff').onclick=()=>disconnect().catch(fail)
  refresh();inspect()
 }
 addEventListener('storage',e=>{if(e.key===linkKey){issue=message=recent='';refresh();inspect()}})
 addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}})
 return {mount,changed,fresh(){if(enabled()){localStorage.removeItem(linkKey);issue='База создана заново. Передача отключена до восстановления копии.'}},start(){refresh();if(enabled())changed()}}
}
