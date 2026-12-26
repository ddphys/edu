import {sections} from './sections.mjs'
import {renderLogin,renderProfile} from './access.mjs'
const el=id=>document.getElementById(id)
let user,controller,cleanup,current,toastTimer,picks={},revision=0,needsSetup=false
const defaultPage=()=>sections.find(s=>s.slug===(user.role==='teacher'?'teacher':'student'))?.slug??sections.find(canOpen)?.slug
const canOpen=s=>s.role==='all'||s.role===user.role||(s.role==='owner'&&user.canPreview)
function toast(message){
  clearTimeout(toastTimer);el('notice').textContent=message;el('notice').hidden=false
  toastTimer=setTimeout(()=>el('notice').hidden=true,4700)
}
function reset(message){
  controller?.abort();cleanup?.();cleanup=null
  user=null;picks={};revision=0;needsSetup=false
  closeMenu()
  document.title='Вход · DDFizz'
  el('account-box').close()
  el('frame').hidden=true;el('gate').hidden=false;el('message').textContent=message
  el('content').replaceChildren()
  history.replaceState(null,'','/')
  renderLogin(el('login-form'),{login:async credentials=>{
    const signed=await request('/login',credentials)
    await signedIn(signed)
  }})
}
async function request(path,body,viewer=user?.id){
  let r
  try{r=await fetch('/api'+path,{method:body?'POST':'GET',headers:{'X-DDFizz':'1','Content-Type':'application/json',...(viewer?{'X-Viewer':String(viewer)}:{})},
    body:body?JSON.stringify({...body,_viewer:viewer}):undefined,cache:'no-store'})}
  catch{throw Object.assign(new Error('Нет связи с локальным сервером. Проверьте, открыто ли окно DDFizz.'),{status:0})}
  const value=await r.json()
  if(!r.ok){
    if(r.status===401&&path!=='/login')reset(path==='/me'?'':'Сессия завершена. Войдите снова.')
    throw Object.assign(new Error(value.message),{status:r.status})
  }
  return value
}
function context(slug,signal){
  let version=null,pending=Promise.resolve()
  const viewer=user.id
  const api=(path,body)=>request(path,body,viewer)
  async function load(){
    const v=await api('/notes/'+slug)
    version=v.version;return v.data
  }
  function save(data){
    const copy=structuredClone(data)
    const operation=pending.then(async()=>{
      if(version===null)await load()
      const result=await api('/notes/'+slug,{data:copy,version})
      version=result.version
      return result
    })
    pending=operation.catch(()=>{})
    return operation
  }
  return {api,go,load,save,user,toast,signal,sections,picks,mark,visit}
}
function theme(mode){
  document.documentElement.dataset.theme=mode
  el('theme').textContent=mode==='dark'?'☼':'◐'
  try{localStorage.setItem('ddfizz.lab.theme',mode)}catch{}
}
function drawNav(){
  const target=el('navigation');target.replaceChildren()
  let group
  for(const s of sections.filter(canOpen)){
    if(group!==s.group){
      group=s.group
      const cap=document.createElement('p');cap.textContent=group;target.append(cap)
    }
    const a=document.createElement('a');a.href='#'+s.slug;a.dataset.page=s.slug
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true')
    const path=document.createElementNS(icon.namespaceURI,'path');path.setAttribute('d',s.icon)
    icon.append(path);a.append(icon,s.name);target.append(a)
  }
  const preview=user.canPreview&&user.role==='student'
  el('role').textContent=preview?'Просмотр ученика':needsSetup?'Создать логин':user.name+'  ›'
  el('role').classList.toggle('setup',!preview&&needsSetup)
  el('role').disabled=preview
  el('switcher').hidden=!user.canPreview
  el('switcher').textContent=user.role==='student'?'К учителю':'К ученику'
  el('gate').hidden=true;el('frame').hidden=false
}
function showPick(){
  el('pick').hidden=!user.canPreview||current==='ideas'
  el('pick').textContent=picks[current]?'★ В подборке':'☆ В подборку'
  el('pick').setAttribute('aria-pressed',String(Boolean(picks[current])))
}
async function mark(slug,value){
  const next={...picks}
  if(value)next[slug]=value;else delete next[slug]
  const result=await request('/picks',{version:revision,data:next})
  revision=result.version
  for(const k of Object.keys(picks))delete picks[k]
  Object.assign(picks,next);showPick()
}
function closeMenu(){
  el('frame').classList.remove('menu-open');el('menu').setAttribute('aria-expanded','false')
}
function go(slug){
  if(!sections.some(s=>s.slug===slug&&canOpen(s))){toast('Раздел недоступен в этом профиле.');return}
  if(location.hash==='#'+slug)show(slug);else location.hash=slug
}
async function visit(slug){
  const item=sections.find(x=>x.slug===slug)
  if(!item)return
  if(!canOpen(item)&&user.canPreview){
    user=await request('/preview',{id:item.role==='teacher'?1:2})
    if(user.role==='teacher')needsSetup=(await request('/account')).needsSetup
    drawNav()
  }
  go(slug)
}
async function show(slug){
  if(!user)return
  if(slug==='workspace'){el('workspace').focus();return}
  const section=sections.find(s=>s.slug===slug&&canOpen(s))
  if(!section){location.replace('#'+defaultPage());return}
  const fromMenu=el('frame').classList.contains('menu-open')
  closeMenu()
  if(fromMenu)el('workspace').focus({preventScroll:true})
  controller?.abort();cleanup?.();cleanup=null
  controller=new AbortController()
  const {signal}=controller
  const previous=current
  current=slug
  for(const a of el('navigation').querySelectorAll('a')){
    if(a.dataset.page===slug)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
  }
  el('section-name').textContent=section.name
  document.title=section.name+' · DDFizz'
  showPick()
  const node=document.createElement('div');node.className=slug;node.setAttribute('aria-busy','true')
  el('content').replaceChildren(node);window.scrollTo(0,0)
  try{
    if(!document.getElementById('css-'+slug)){
      const style=document.createElement('link')
      style.rel='stylesheet';style.href='/'+slug+'/style.css';style.id='css-'+slug
      document.head.append(style)
    }
    const mod=await import('./'+slug+'/index.mjs')
    if(signal.aborted)return
    const result=await mod.mount(node,{...context(slug,signal),previous})
    if(typeof result==='function'){
      if(signal.aborted)result();else cleanup=result
    }
  }catch(error){
    if(!signal.aborted){
      console.error(error)
      node.textContent=error.status!==undefined?error.message:'Раздел не загрузился. '
      const button=document.createElement('button');button.textContent='Повторить';button.onclick=()=>show(slug);node.append(button)
    }
  }finally{node.removeAttribute('aria-busy')}
}
el('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark')
el('menu').onclick=()=>{
  const opened=el('frame').classList.toggle('menu-open')
  el('menu').setAttribute('aria-expanded',String(opened))
  if(opened)el('navigation').querySelector('a')?.focus()
}
el('navigation').addEventListener('click',e=>{
  if(e.target.closest('a')?.hash===location.hash){
    closeMenu()
    el('workspace').focus()
  }
})
document.querySelector('.skip-link').onclick=e=>{
  e.preventDefault()
  if(user)el('workspace').focus()
  else el('login-form').querySelector('input')?.focus()
}
el('role').onclick=async()=>{
  const box=el('account-box')
  try{
    const account=await request('/account')
    const remove=renderProfile(box,{account,onClose:()=>box.close(),save:async credentials=>{
      user=await request('/account',credentials)
      needsSetup=false
      drawNav()
    }})
    box.addEventListener('close',remove,{once:true})
    box.showModal()
  }catch(e){toast(e.message)}
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&el('frame').classList.contains('menu-open')){
    closeMenu()
    el('menu').focus()
  }
})
el('exit').onclick=async()=>{
  try{await request('/exit',{});reset('Вы вышли из кабинета.')}
  catch(e){toast(e.message)}
}
el('switcher').onclick=async()=>{
  try{await visit(user.role==='teacher'?'student':'teacher')}catch(e){toast(e.message)}
}
el('pick').onclick=async()=>{
  try{await mark(current,picks[current]?'':'main')}catch(e){toast(e.message)}
}
addEventListener('hashchange',()=>{
  if(location.hash.startsWith('#login=')){location.reload();return}
  show(location.hash.slice(1))
})
async function signedIn(profile){
  user=profile
  if(!user)return reset('')
  if(user.canPreview){
    const state=await request('/picks');picks=state.data;revision=state.version
  }
  if(!user.canPreview||user.role==='teacher')needsSetup=(await request('/account')).needsSetup
  drawNav()
  const slug=location.hash.slice(1)||defaultPage()
  history.replaceState(null,'','#'+slug)
  await show(slug)
}
try{
  let mode
  try{mode=localStorage.getItem('ddfizz.lab.theme')}catch{}
  theme(mode||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))
  const ticket=location.hash.match(/^#login=([a-f0-9]{64})$/)
  if(ticket)history.replaceState(null,'','/')
  await signedIn(ticket?await request('/enter',{code:ticket[1]}):await request('/session'))
}catch(error){if(!el('login-form').children.length)reset(error.message)}
