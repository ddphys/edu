function countSnapshot(rows){
 const metrics={'Задания':0,'Версии решений':0,'Фото в работах':0,'Опубликованные оценки':0,'Всего XP за ДЗ':0,'Попытки':0,'Записи в базе':rows.length}
 const versions=new Set()
 for(const {id,data:d} of rows){
  if(id==='work/public')metrics['Задания']=d.tasks?.length||0
  if(/^work\/s[0-9]+$/.test(id)){
   for(const [task,list] of Object.entries(d.papers||{})){
    metrics['Версии решений']+=list.length
    for(const p of list){
     versions.add(JSON.stringify([id,task,p.id]))
     if(p.photo)metrics['Фото в работах']++
    }
   }
   for(const progress of Object.values(d.progress||{})){
    if(Number.isFinite(progress?.xp))metrics['Всего XP за ДЗ']+=progress.xp
   }
  }
  if(id.startsWith('work/home:'))metrics['Опубликованные оценки']+=d.grades?.length||0
  if(id.startsWith('_events/'))metrics['Попытки']++
 }
 return {metrics,versions}
}
function controls(root){
 const recovery=db.undoInfo()
 const pretty=ms=>new Date(ms).toLocaleString('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
 root.innerHTML='<div class="eyebrow">Только преподаватель</div><h1>Состав платформы</h1>'+
  '<nav class="cfg-tabs"><a href="#moduleList" data-jump="moduleList">Разделы</a><a href="#storagePanel" data-jump="storagePanel">Резервные копии</a></nav>'+
  '<section id="moduleList" tabindex="-1"><p>Уберите отметку, чтобы скрыть раздел у всех участников. Работы и оценки сохранятся.</p>'+
  '<div class="switches">'+catalog.map(([id,title,pages])=>'<label><input type="checkbox" value="'+id+'" '+(db.config()[id]!==false?'checked ':'')+(modules.has(id)?'':'disabled')+'><b>'+esc(title)+'</b><small>с. '+esc(pages)+'</small></label>').join('')+'</div></section>'+
  '<section id="storagePanel" tabindex="-1"><div class="eyebrow">Записей в браузере · <span id="localCount">'+db.count()+'</span></div><h2>Резервные копии</h2>'+
  '<p>Файл содержит данные всех кабинетов, включая фотографии, оценки и XP. Скачайте его на другой носитель. Без этого при потере профиля браузера данные могут исчезнуть.</p>'+
  '<div class="row"><button class="primary" id="backup">Скачать копию</button><button id="restore">Проверить файл копии</button><input hidden id="choose" type="file" accept=".json,application/json"></div>'+
  (recovery?'<div class="cfg-undo"><p>Перед последней заменой сохранена локальная версия от '+esc(pretty(recovery.at))+'. Она хранится в этом профиле до следующей замены.</p><button id="undoPreview">Сравнить с предыдущей версией</button></div>':'')+
  '<div id="preview" aria-live="polite" tabindex="-1"></div><p class="muted">Копия не зашифрована. Проверка контрольной суммы обнаруживает повреждение, но не подтверждает автора файла. Восстанавливайте только свои копии. Для демонстрации используйте вымышленные данные.</p></section>'
 const find=s=>root.querySelector(s),preview=find('#preview')
 preview.insertAdjacentHTML('afterend','<div id="folderBox" class="cfg-undo"></div>')
 if(typeof window.showDirectoryPicker==='function'&&navigator.locks){
  preview.insertAdjacentHTML('afterend','<div id="desktopBox" class="cfg-undo"></div>')
  desktop.mount(find('#desktopBox'))
 }
 if(typeof window.showDirectoryPicker==='function')autoView(find('#folderBox'),folder)
 else find('#folderBox').textContent='Этот браузер не поддерживает выбор папки для автокопий. Скачайте резервную копию вручную.'
 const active=()=>root.isConnected&&user.role==='teacher'
 let busy=false,operation=0
 const lock=state=>{
  busy=state
  for(const b of root.querySelectorAll('button:not(#folderBox button),input[type=checkbox]'))b.disabled=state
 }
 const error=e=>{if(active()){preview.textContent='База не заменена. '+e.message;preview.focus()}}
 for(const link of root.querySelectorAll('[data-jump]'))link.onclick=e=>{
  e.preventDefault();const block=find('#'+link.dataset.jump);block.focus();block.scrollIntoView()
 }
 for(const b of root.querySelectorAll('.switches input'))b.onchange=async()=>{
  lock(true)
  try{await db.configure(user,{[b.value]:b.checked});preview.replaceChildren();toast(b.checked?'Раздел включён':'Раздел скрыт. Записи сохранены.')}
  catch(e){b.checked=!b.checked;toast(e.message)}
  finally{
   if(active()){
    find('#localCount').textContent=db.count()
    refreshMenu();lock(false);b.focus({preventScroll:true})
   }
  }
 }
 const download=raw=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
  a.download='ddphys-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 find('#backup').onclick=async()=>{
  lock(true)
  try{const raw=await db.dump();await db.parse(raw);if(active()){download(raw);toast('Проверьте файл в загрузках браузера.')}}
  catch(e){error(e)}finally{lock(false)}
 }
 const compare=async(fromPrevious,file)=>{
  el('message').hidden=true
  const check=++operation
  lock(true);preview.textContent='Проверяем файл…'
  try{
   if(file?.size>120000000)throw Error('Файл больше 120 МБ.')
   const raw=fromPrevious?await db.previous():await file.text()
   const parsed=await db.parse(raw)
   if(!active()||operation!==check)return
   const stamp=db.version(),current=countSnapshot(db.rows()),incoming=countSnapshot(parsed.rows)
   const lost=[...current.versions].filter(x=>!incoming.versions.has(x)).length
   preview.innerHTML='<h3>'+(fromPrevious?'Предыдущая версия':'Копия')+' · '+esc(pretty(parsed.date))+'</h3>'+
    '<p>Структура и контрольная сумма проверены. Сравнение показывает только основные данные. Замена затронет все разделы.</p>'+
    '<table><thead><tr><th>Показатель</th><th>Сейчас</th><th>После замены</th></tr></thead><tbody>'+
    Object.entries(current.metrics).map(([key,num])=>'<tr><th scope="row">'+esc(key)+'</th><td>'+num+'</td><td class="'+(num>incoming.metrics[key]?'smaller':'')+'">'+incoming.metrics[key]+'</td></tr>').join('')+'</tbody></table>'+
    (lost?'<p class="loss">В копии нет версий решений из текущей базы · '+lost+'. Они перестанут отображаться после замены.</p>':'')+
    '<p>Сначала браузер скачает текущую копию. Локально останется один шаг для возврата. Участники в других вкладках вернутся на главную. Убедитесь, что все закончили ввод.</p>'+
    '<div class="row"><button id="applyCopy" class="danger">Скачать текущую базу и заменить её</button><button id="cancelCopy">Отмена</button></div>'
   find('#cancelCopy').onclick=()=>{preview.replaceChildren();find('#restore').focus()}
   find('#applyCopy').onclick=async()=>{
    if(busy||!active())return
    lock(true)
    try{
     const old=await db.snapshot()
     await db.parse(old.raw)
     if(!active())return
     if(stamp!==db.version()||stamp!==old.version)throw Error('Записи уже изменились. Сравните версии заново.')
     download(old.raw)
     await db.restore(raw,stamp)
     if(active()){render('config');el('storagePanel').focus();toast('Готово. Данные восстановлены.')}
    }catch(e){error(e)}finally{lock(false)}
   }
   preview.focus();preview.scrollIntoView({block:'nearest'})
  }catch(e){error(e)}finally{if(check===operation)lock(false)}
 }
 const choose=find('#choose')
 find('#restore').onclick=()=>{choose.value='';choose.click()}
 choose.onchange=()=>{if(choose.files[0])compare(false,choose.files[0])}
 if(recovery)find('#undoPreview').onclick=()=>compare(true)
 if(params?.windows&&find('#desktopConnect')){
  const panel=find('#desktopBox')
  panel.setAttribute('data-setup','true')
  find('#desktopConnect').focus({preventScroll:true})
  panel.scrollIntoView({block:'center'})
 }else if(params?.backup){find('#storagePanel').focus();find('#storagePanel').scrollIntoView()}
}
