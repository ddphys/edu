// Each activation is restricted to one teacher tab. Nothing persisted can re-authorize writes.
function folderWriter({pick,read,verify,active,interval=600000,onchange=()=>{},now=Date.now}){
 let directory=null,generation=0,timer=0,running=false,stamp='',last=null,message='',working=false
 const stop=(reason='')=>{
  generation++;clearInterval(timer);timer=0;directory=null;stamp='';working=false;running=false
  message=reason;onchange()
 }
 const state=()=>({running,working,folder:directory?.name||'',message,last})
 const save=async(force=false)=>{
  if(working||!running||!directory||!active())return
  working=true;const task=generation,target=directory
  const live=()=>task===generation&&active()
  let stream
  try{
   onchange()
   if(typeof target.queryPermission==='function'&&await target.queryPermission({mode:'readwrite'})!=='granted')throw Error('Нет доступа к папке. Выберите её заново.')
   const snap=await read()
   if(!live()||(!force&&snap.version===stamp))return
   const filename='ddphys-'+new Date(now()).toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,12)+'.json'
   const handle=await target.getFileHandle(filename,{create:true})
   if(!live())return
   if((await handle.getFile()).size>0)throw Error('Имя файла уже занято. Сохраните копию ещё раз.')
   if(!live())return
   stream=await handle.createWritable()
   if(!live()){await stream.abort();return}
   await stream.write(snap.raw)
   if(!live()){await stream.abort();return}
   await stream.close();stream=null
   const actual=await (await handle.getFile()).text()
   if(actual!==snap.raw)throw Error('Содержимое записанного файла не совпало с копией. Проверьте носитель.')
   await verify(actual)
   if(!live())return
   stamp=snap.version;last={name:filename,at:now(),bytes:new Blob([actual]).size};message=''
  }catch(e){
   if(stream)try{await stream.abort()}catch{}
   if(live())stop(e?.name==='Error'?e.message:'Запись не подтверждена. Проверьте доступ к папке и свободное место.')
  }finally{if(task===generation){working=false;onchange()}}
 }
 async function start(){
  if(!active()||running||working)return
  stop();const task=generation;working=true;onchange()
  try{
   const dir=await pick()
   if(task!==generation||!active())return
   directory=dir;running=true;working=false;last=null
   timer=setInterval(()=>save(false),interval)
   await save(true)
  }catch(e){if(task===generation)stop(e?.name==='AbortError'?'Выбор папки отменён.':'Браузер не дал доступ к папке. Можно скачать копию вручную.')}
 }
 return {start,save,stop,state}
}
function autoView(container,writer){
 if(!container)return
 const data=writer.state()
 const stamp=data.last?new Date(data.last.at).toLocaleString('ru-RU'):''
 container.innerHTML='<h3>Копии на другой носитель</h3>'+
  '<p>Выберите отдельную папку на другом диске. Первую копию браузер запишет сразу, следующие — при изменениях раз в 10 минут, пока открыта эта вкладка преподавателя. В спящем режиме возможна задержка. Переход в другой кабинет, перезагрузка или закрытие вкладки останавливает запись.</p>'+
  '<p class="muted">Каждая копия сохраняется отдельным незашифрованным файлом. Старые файлы не удаляются. Следите за местом на диске.</p>'+
  '<div class="row">'+(data.running?'<button id="folderSave" '+(data.working?'disabled':'')+'>Сохранить сейчас</button><button id="folderStop">Остановить</button>':'<button id="folderStart" '+(data.working?'disabled':'')+'>Выбрать папку и включить</button>')+'</div>'+
  '<div role="status" class="folderStatus">'+(data.folder?'Папка «'+esc(data.folder)+'» · ':'')+(data.working?'Проверяем доступ и запись…':data.running?'Автокопии включены':'Автокопии выключены')+
  (data.message?'<p class="loss">'+esc(data.message)+'</p>':'')+
  (data.last?'<p>Последняя проверенная запись · '+esc(stamp)+'<br><small>'+esc(data.last.name)+'</small></p>':'')+'</div>'
 const bind=(id,f)=>{const b=container.querySelector(id);if(b)b.onclick=f}
 bind('#folderStart',()=>writer.start());bind('#folderStop',()=>writer.stop());bind('#folderSave',()=>writer.save(true))
}
