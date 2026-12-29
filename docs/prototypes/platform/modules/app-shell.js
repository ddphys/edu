const accounts=[
 {id:'s1',name:'Ученик 01',role:'student',group:'g1'},
 {id:'t1',name:'Преподаватель',role:'teacher'},
 {id:'p1',name:'Родитель 01',role:'parent',child:'s1',group:'g1'},
 ...[2,3,4].map(n=>({id:'p'+n,name:'Родитель 0'+n,role:'parent',child:'s'+n,group:n===4?'g2':'g1'})),
 {id:'a1',name:'Помощник',role:'assistant',group:'g1'},
 {id:'s2',name:'Ученик 02',role:'student',group:'g1'},
 {id:'s3',name:'Ученик 03',role:'student',group:'g1'},
 {id:'s4',name:'Ученик 04',role:'student',group:'g2'}
].map(u=>Object.freeze({group:null,child:null,...u}))
const main=document.querySelector('#workspace'),menu=document.querySelector('#menu'),rolePicker=document.querySelector('#role')
const el=id=>document.getElementById(id)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let timer,current='home',params={},dispose=null,user=accounts.find(a=>a.id===sessionStorage.getItem('studio.user'))||accounts[0]
const toast=msg=>{clearTimeout(timer);el('message').textContent=msg;el('message').hidden=false;timer=setTimeout(()=>el('message').hidden=true,3800)}
const report=e=>{console.error(e);toast('Не удалось выполнить действие. '+(e?.message||'Проверьте данные.'))}
const roles={teacher:catalog.map(x=>x[0]),student:['sheets','steps','space','study','exam','skills','club','office','inbox','lab','work'],parent:['family','ledger','inbox'],assistant:['sheets','work','inbox','desk']}
const sections=[['Занятия','office','sheets','steps','space'],['Подготовка','work','study','exam','skills','lab','club'],['Команда','inbox','family','desk','ledger']]
const titleOf=id=>catalog.find(x=>x[0]===id)?.[1]||({home:'Сегодня',config:'Состав платформы'}[id]||'Раздел')
const allowed=id=>id==='home'||id==='config'&&user.role==='teacher'||roles[user.role].includes(id)&&db.hasConsent(user)&&db.config()[id]!==false&&modules.has(id)
const nav=(id,txt=titleOf(id))=>'<button class="navitem" data-open="'+id+'" '+(id===current?'aria-current="page"':'')+'>'+esc(txt)+'</button>'
const leaveChecks=new Set()
function pendingMessage(){
 for(const check of leaveChecks){
  try{const message=check();if(message)return String(message)}
  catch{return 'Не удалось проверить, сохранились ли изменения.'}
 }
 return ''
}
function canLeave(){
 const message=pendingMessage()
 return !message||confirm(message+'\nПоследние правки могут потеряться. Всё равно выйти?')
}
addEventListener('beforeunload',event=>{
 if(pendingMessage()){event.preventDefault();event.returnValue=''}
})
const historyPoint=(id,p)=>({section:id,role:user.id,p})
function openHistory(){
 const requested=location.hash.slice(1)||'home'
 const state=history.state
 const target=allowed(requested)?requested:'home'
 const targetParams=state?.section===target&&state?.role===user.id?state.p||{}:{}
 if(target===current&&JSON.stringify(targetParams)===JSON.stringify(params))return
 if(!canLeave()){history.pushState(historyPoint(current,params),'','#'+current);return}
 render(target,targetParams)
}
const db=databaseLayer(catalog,accounts,()=>{
 desktop.start()
 rolePicker.disabled=false
 rolePicker.onchange=()=>{
  if(!canLeave()){rolePicker.value=user.id;return}
  folder.stop()
  user=accounts.find(a=>a.id===rolePicker.value);sessionStorage.setItem('studio.user',user.id)
  history.replaceState(historyPoint('home',{}),'','#home');render('home')
 }
 addEventListener('popstate',openHistory)
 addEventListener('hashchange',openHistory)
 // A desktop shortcut to the demo role selector. The real folder grant
 // always needs a separate click and the native browser confirmation.
 if(location.hash==='#windows-backup'){
  user=accounts.find(a=>a.id==='t1')
  sessionStorage.setItem('studio.user',user.id)
  const options={backup:true,windows:true}
  history.replaceState(historyPoint('config',options),'','#config')
  render('config',options)
  return
 }
 const start=location.hash.slice(1)||'home'
 const old=history.state
 render(start,old?.role===user.id&&old.section===start&&allowed(start)?old.p||{}:{})
 if(current!==start&&db.hasConsent(user))toast('Этот раздел недоступен. Проверьте выбранный кабинет и настройки преподавателя.')
},report,()=>desktop.changed(),()=>desktop.fresh())
const deskLabel=document.createElement('div')
deskLabel.id='desktopBadge';deskLabel.hidden=true
el('banner').after(deskLabel)
const desktop=desktopCopies(db,()=>user.role==='teacher',toast)
const folder=folderWriter({
 pick:()=>window.showDirectoryPicker({id:'ddphys-backup',mode:'readwrite'}),
 active:()=>user.role==='teacher',read:db.snapshot,verify:db.parse,
 onchange:()=>{
  if(user.role!=='teacher')return
  const state=folder.state()
  el('badge').textContent=state.running?'Копии включены':state.message?'Проверьте копии':'Учебные данные'
  if(current==='config')autoView(el('folderBox'),folder)
  if(state.message)toast(state.message)
 }
})
addEventListener('pagehide',()=>folder.stop())
function navigate(id,p={}){
 if(!allowed(id)){toast('Раздел отключён или недоступен для этой роли.');return}
 if(!canLeave())return false
 history.pushState(historyPoint(id,p),'','#'+id);render(id,p);return true
}
function refreshMenu(){
 menu.innerHTML=nav('home')+sections.map(([head,...keys])=>{const links=keys.filter(allowed).map(k=>nav(k)).join('');return links?'<h3>'+head+'</h3>'+links:''}).join('')+(allowed('config')?'<hr>'+nav('config'):'')
}
function render(id,p={}){
 if(dispose){try{dispose()}catch(e){report(e)}dispose=null}
 current=allowed(id)?id:'home';params=p
 rolePicker.value=user.id
 refreshMenu()
 el('where').textContent=titleOf(current)
 document.title=titleOf(current)+' · DDPHYS'
 document.body.classList.remove('expanded');el('expand').setAttribute('aria-expanded','false')
 main.innerHTML='';window.scrollTo(0,0)
 const root=document.createElement('div')
 root.dataset.module=current
 if(!['home','config'].includes(current)){const h=document.createElement('h1');h.textContent=titleOf(current);main.append(h)}
 main.append(root)
 const api={...db.api(user,current),go:(id,input)=>root.isConnected&&navigate(id,input),params:p,toast,esc,
  beforeLeave(check){
   if(!root.isConnected||typeof check!=='function')return ()=>{}
   leaveChecks.add(check);return ()=>leaveChecks.delete(check)
  }}
 const off=api.watch(reason=>{
  if(reason==='restore'){
   history.replaceState(historyPoint('home',{}),'','#home')
   render('home');toast('В другой вкладке восстановлена копия. Данные обновлены.');return
  }
  if(catalog.some(([id])=>allowed(id)!==!!menu.querySelector('[data-open="'+id+'"]')))refreshMenu()
  // Keep the requested URL so reloading after access returns reopens the same assignment.
  if(!allowed(current)){render('home')}
  else if(current==='home'){
   const pos=window.scrollY,focus=document.activeElement?.dataset?.focusKey
   render('home',params)
   if(focus)Array.from(main.querySelectorAll('[data-focus-key]')).find(b=>b.dataset.focusKey===focus)?.focus({preventScroll:true})
   window.scrollTo(0,pos)
  }else if(current==='config'){
   refreshMenu()
   el('localCount').textContent=db.count()
   root.querySelectorAll('.switches input').forEach(b=>{b.checked=db.config()[b.value]!==false})
  }
 })
 let release
 dispose=()=>{off();api.cleanup();leaveChecks.clear();if(typeof release==='function')release();root.remove()}
 try{
  if(!db.hasConsent(user)){
   root.innerHTML='<h1>Кабинет пока закрыт</h1><p>Нужно согласие родителя. Для проверки переключитесь на «Родитель 0'+esc(user.id.slice(1))+'» и откройте «Кабинет семьи». Уже сохранённые работы останутся на месте.</p>'
  }else if(current==='home')todayScreen(root,api)
  else if(current==='config')controls(root)
  else {
   if(current==='family'&&user.role==='parent'&&api.get('family:'+user.child,{})?.consent?.sample){
     const note=document.createElement('p');note.className='muted';note.textContent='Учебный пример. У вымышленной семьи заранее отмечено согласие. Можно отозвать его и проверить, как закроется кабинет ребёнка.'
     note.classList.add('sampleNote')
     root.before(note)
     const observe=new MutationObserver(()=>{if(!api.get('family:'+user.child,{})?.consent?.sample){note.remove();observe.disconnect()}})
     observe.observe(root,{subtree:true,childList:true})
     const cleanup=dispose;dispose=()=>{observe.disconnect();cleanup()}
   }
   release=modules.get(current).mount(root,api)
  }
 }catch(e){root.textContent='Не удалось открыть раздел.';report(e)}
}
rolePicker.innerHTML=accounts.map(a=>'<option value="'+a.id+'">'+a.name+(a.role==='student'?' · '+(a.group==='g1'?'10 А':'10 Б'):'')+'</option>').join('')
document.addEventListener('click',event=>{const b=event.target.closest('[data-open]');if(b&&(menu.contains(b)||b.closest('[data-module=home]')||b===el('brand')))navigate(b.dataset.open)})
el('expand').onclick=()=>el('expand').setAttribute('aria-expanded',document.body.classList.toggle('expanded'))
document.addEventListener('keydown',event=>{if(event.key==='Escape'){document.body.classList.remove('expanded');el('expand').setAttribute('aria-expanded','false')}})
function theme(value){document.documentElement.dataset.theme=value;el('theme').textContent=value==='dark'?'Светлая тема':'Тёмная тема'}
theme(localStorage.getItem('studio.theme')||'light')
el('theme').onclick=()=>{theme(document.documentElement.dataset.theme==='dark'?'light':'dark');localStorage.setItem('studio.theme',document.documentElement.dataset.theme)}
db.start().catch(e=>{main.textContent='Не удалось открыть локальную базу. Разрешите хранение данных в браузере и откройте файл заново.';report(e)})
