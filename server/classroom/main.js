import '@fontsource-variable/unbounded'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/800.css'
import '@fontsource/manrope/600.css'
import 'katex/dist/katex.min.css'
import './base.css'
import './homework.css'
import './creative.css'
import './atlas.css'
import './instrument.css'
import './directions.css'
import './teacher.css'
import './classroom.css'
import './oscilloscope.css'
import './oscilloscope.js'
import './payment.css'
import { paymentPreview, paymentSample } from './payment.js'
import { finishRoom, editions } from './rooms/room-hub.js'
import { $, esc, api, popup, toast, dateLabel } from './utils.js'
import { ico, artFlight } from './art.js'
import { allTasks } from '../../src/lib.js'
import { teacherPage, teacherClick, teacherChange, teacherSubmit } from './teacher.js'
import { studentPage, studentClick, studentSubmit, studentChange, loadStudent } from './student.js'

const ui = { user:null, view:'', id:'', assignments:[], history:[], queue:[], course:null, loading:false,
  render, go, refresh, themeButton, esc, dateLabel, toast, popup, api, ico, allTasks }
const teacher = () => ['teacher','admin'].includes(ui.user?.role)
const landing = () => teacher() ? 'groups' : 'home'
const invite = () => location.hash.match(/^#invite\/([\w-]+)$/)?.[1]
const html = document.documentElement
try { html.dataset.theme = localStorage.getItem('ddphys-class-theme') || 'light' } catch {}
function themeButton() {
  return `<button type="button" class="tool" data-theme-toggle title="Сменить тему" aria-label="Сменить тему">${ico(html.dataset.theme==='dark'?'sun':'moon')}</button>`
}

function gate() {
  const setup = ui.setup, signup = !!invite(), register = signup || setup
  return `<header class="wrap gate-head"><b class="wordmark">ddphys</b>${themeButton()}</header>
    <main class="wrap gate"><section class="gate-poster" aria-label="Физика">
      <div class="eyebrow">Физика &nbsp; / &nbsp; Механика</div>
      <h1>Закон<br>движения<span>.</span></h1>${artFlight()}
      <div class="gate-legend"><span>01   /   Полёт тела</span><span>v₀ &nbsp; · &nbsp; α &nbsp; · &nbsp; g</span></div>
    </section><section class="login">
      <div class="eyebrow">Локальный класс</div>
      <h2>${setup?'Создайте кабинет учителя':signup?'Приглашение в группу':'Вход в класс'}</h2>
      <p>${setup?'Для первого запуска придумайте логин и пароль. Учеников можно пригласить из раздела «Группы».':signup?'Выберите логин и пароль для входа. Учитель увидит имя на вашей работе.':'Введите свой логин и пароль. Для первой регистрации ученика нужна ссылка от учителя.'}</p>
      <form id="access">
        ${register?'<label>Как вас называть<input name="name" autocomplete="off" maxlength="80" placeholder="Псевдоним" required></label>':''}
        <label>Логин<input name="login" minlength="3" maxlength="32" autocomplete="username" required></label>
        <label>Пароль<input type="password" name="password" minlength="8" maxlength="200" placeholder="Не менее 8 символов" autocomplete="${register?'new-password':'current-password'}" required></label>
        <div role="alert"></div>
        <button type="submit" class="primary">${setup?'Создать кабинет':signup?'Вступить в группу':'Войти'}${ico('next')}</button>
      </form>
      ${signup?'<a class="link" href="/">Уже есть аккаунт</a>':''}
      <p class="disclaimer">Учебная версия на этом компьютере. Используйте вымышленные данные и отдельный пароль.</p>
    </section></main>`
}

function shell() {
  const staff = teacher()
  if (!staff && ui.view === 'hw' && ui.task !== 'summary' && (editions.includes(ui.mode) || ui.mode==='school') &&
      ui.assignments.some(a => a.id === ui.id)) {
    return `<main id="main">${studentPage(ui)}</main>
      <footer class="wrap foot">
        <span><bdi>${esc(ui.user.name)}</bdi> · Группа ${esc(ui.user.group)} · Локальный класс</span>
        <button data-logout class="link">Выйти</button>
      </footer>`
  }
  const links = staff ? [['groups','Группы'],['queue','Проверка'],['editor','Новое задание']] :
    [['home','Главная'],['course','Курс'],['classes','Занятия'],['progress','Прогресс'],['lab','Опыты']]
  const current = ['hw','atlas','map'].includes(ui.view)?'course':ui.view==='instrument'?'lab':ui.view
  return `<header class="mast"><div class="wrap mastinner">
    <button class="wordmark" data-go="${landing()}">ddphys</button>
    <nav class="globalnav" aria-label="Разделы">${links.map(([key,title])=>`<button data-go="${key}" ${current===key?'aria-current="page"':''}>${title}${key==='queue' && ui.queue.length?' <b>'+ui.queue.length+'</b>':''}</button>`).join('')}</nav>
    <div class="account">${themeButton()}<button data-logout class="link">Выйти</button></div>
  </div></header>
  <main id="main" class="wrap canvas">
    <div class="identity"><span><bdi>${esc(ui.user.name)}</bdi> &nbsp; / &nbsp; ${staff?'Учитель':'Группа '+esc(ui.user.group)}</span>
    <button class="link" data-sync>${ico('reset',15)} Обновить</button></div>
    ${staff?teacherPage(ui):studentPage(ui)}
  </main>
  <footer class="wrap foot"><span>Локальный класс · Учебные данные остаются на этом компьютере</span><span>ddphys</span></footer>`
}

function render() {
  $('#app').innerHTML = ui.user ? shell() : gate()
  finishRoom($('#app'))
}
function go(view,id='') {
  $('#dialog').close()
  if (ui.draft?.url) URL.revokeObjectURL(ui.draft.url)
  Object.assign(ui,{view,mode:null,id:String(id),task:null,practice:false,feedback:'',draft:null,confirm:false,openReview:null})
  render()
  window.scrollTo(0,0)
}

async function refresh() {
  if(!ui.user) return render()
  const {assignments} = await api('assignments')
  ui.assignments = assignments
  if(teacher()) {
    const [students,invites,history,course,backup] = await Promise.all([
      api('teacher/students'),api('teacher/invites'),api('teacher/submissions'),
      fetch('/content/courses/demo/course.json').then(r=>r.json()),api('classroom/backup')])
    Object.assign(ui,{backup,students:students.students,invites:invites.invites,history:history.submissions,
      queue:history.submissions.filter(x=>!x.review).reverse(),course})
  } else await loadStudent(ui)
  render()
}
async function start() {
  if(location.hash.startsWith('#sample-pay/')) {
    $('#app').innerHTML=paymentSample(location.hash)+'<div class="wrap"><a class="link" href="/">← К занятиям</a></div>'
    return
  }
  const {user,setup} = await api('classroom/status')
  Object.assign(ui,{user,setup})
  ui.view = landing()
  await refresh()
  if (user && invite()) popup('Ссылка для нового ученика', '<p>Эта вкладка уже открыта под другим аккаунтом. Скопируйте ссылку в приватное окно или другой профиль браузера, чтобы зарегистрировать ученика.</p><button class="primary" data-close>Понятно</button>')
}

async function enter(form) {
  const fields = Object.fromEntries(new FormData(form))
  const code = invite()
  const result = await api(ui.setup?'classroom/setup':code?'register':'login',{...fields,invite:code})
  history.replaceState(null,'','/')
  ui.user = result.user
  ui.setup = false
  ui.view = landing()
  await refresh()
}

function handleError(error) {
  if(error.status===401 && ui.user) return location.replace('/')
  const alert = $('#access [role=alert]')
  const message=error.status ? error.message : 'Связь с классом прервалась. Обновите страницу и проверьте результат.'
  if (alert) alert.textContent = message
  else toast(message)
  if(!error.status) console.error(error)
}
async function interact(event) {
  const el=event.target
  if(event.type==='submit') {
    event.preventDefault()
    if (el.dataset.active) return
    el.dataset.active='1'
    try {
      if (el.id==='access') await enter(el)
      else if(teacher()) await teacherSubmit(ui,el,event)
      else await studentSubmit(ui,el,event)
    } finally { delete el.dataset.active }
    return
  }
  if(event.type==='change') {
    if (!ui.user) return
    if (teacher()) await teacherChange(ui,el)
    else await studentChange(ui,el)
    return
  }
  const b=el.closest('button')
  if(!b||b.disabled)return
  const d=b.dataset
  if('themeToggle' in d) {
    html.dataset.theme=html.dataset.theme==='light'?'dark':'light'
    try { localStorage.setItem('ddphys-class-theme',html.dataset.theme) } catch {}
    b.outerHTML=themeButton()
    return
  }
  if('close' in d || d.act==='close') return $('#dialog').close()
  if(!ui.user)return
  if(teacher() && 'paymentExample' in d){
    $('#dialog').innerHTML=paymentPreview()
    $('#dialog').showModal()
    return
  }
  if('logout' in d){await api('logout',{});location.replace('/');return}
  if('sync' in d){await refresh();toast('Данные обновлены');return}
  if(d.go) {
    if(teacher() && ['groups','queue'].includes(d.go) || !teacher() && ['home','course','progress'].includes(d.go)) await refresh()
    go(d.go,d.id)
    return
  }
  if (teacher()) await teacherClick(ui,b,event)
  else await studentClick(ui,b,event)
}
for (const name of ['click','change','submit']) document.addEventListener(name,event=>interact(event).catch(handleError))
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('hashchange',()=>location.reload())
start().catch(err=>{
  $('#app').innerHTML='<main class="wrap canvas"><h1>Класс пока недоступен</h1><p>Проверьте, запущена ли локальная база данных.</p><a class="link" href="/">Попробовать снова</a></main>'
  handleError(err)
})
