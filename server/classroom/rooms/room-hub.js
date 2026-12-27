import {room_school} from './room-school.js'
import './room-school.css'
import {room_field} from './room-field.js'
import './room-field.css'
import {room_optic} from './room-optic.js'
import './room-optic.css'
import {room_press} from './room-press.js'
import './room-press.css'
import {room_bench} from './room-bench.js'
import './room-bench.css'
import {room_cut} from './room-cut.js'
import './room-cut.css'
import {room_wall} from './room-wall.js'
import './room-wall.css'
import {room_case} from './room-case.js'
import './room-case.css'
import {room_dispatch} from './room-dispatch.js'
import './room-dispatch.css'
import {room_air} from './room-air.js'
import './room-air.css'
import './room-hub.css'

const editions=['field','press','optic']
const roomRegistry = {
  school:['Школа','Занятия, домашнее задание и теория','M2 12l20-9 20 9-20 9z M9 16v10q13 8 26 0V16',room_school],
  field:['Экспедиция','Выбрать маршрут','M1 30l12-19 6 9L30 4l13 26z M26 10l5 4 3-4',room_field],
  press:['Самиздат','Читать и делать пометки','M3 5h38v25H3z M22 6v24 M7 11h11 M7 16h11 M26 11h11 M26 16h11',room_press],
  optic:['Оптика','Повернуть шкалу','M22 2a15 15 0 1 0 .1 0 M22 9a8 8 0 1 0 .1 0 M22 2v7',room_optic],
  bench:['Верстак','Собери решение по строкам','M4 5h30v24H4z M10 5v24 M16 12h11 M16 17h6 M16 22h9 M37 28l6-21-4-1-6 21 1 5z',room_bench],
  cut:['Монтажная','Поймай момент движения','M2 5h40v24H2z M2 10h40 M2 24h40 M10 5v5m8-5v5m8-5v5m8-5v5 M10 24v5m8-5v5m8-5v5m8-5v5 M19 13l6 4-6 4z',room_cut],
  wall:['Скалодром','Проложи путь по зацепам','M5 27l13-15 4 10L37 5 M3 28l4-5 3 5z M15 10l4-3 4 4-5 3z M20 23l4-5 4 5z M33 7l3-5 5 1-1 5z',room_wall],
  case:['Бюро','Свяжи данные и гипотезу','M2 3h13v11H2z M29 20h13v11H29z M30 4h11v8H30z M15 8h15 M35 12v8 M8 14l7 11h14 M7 22a5 5 0 1 0 .1 0',room_case],
  dispatch:['Диспетчерская','Выбери время и силы','M1 4h42v26H1z M1 13h42 M1 21h42 M12 4v26 M6 8h2 M6 17h2 M6 25h2 M17 8h10 M17 17h17 M17 25h6',room_dispatch],
  air:['Эфир','Найди слабый сигнал','M1 17h6l3-7 4 14 4-22 5 30 5-24 4 17 4-10 2 2h5',room_air]
}
const roomMemory = new Map()
let roomCurrent
function roomShelf(showSchool=true) {
  return `<section class="rm-shelf">${showSchool?'<button type="button" class="primary rm-school-start" data-scenario="school">Открыть занятия и домашние задания →</button>':''}<h2>Как решать домашнюю работу?</h2><div class="editions-row">${editions.map(id=>`<button data-scenario="${id}"><strong>${roomRegistry[id][0]} <span>↗</span></strong><small>${roomRegistry[id][1]}</small></button>`).join('')}</div><nav aria-label="Сценарии решения">${
    Object.entries(roomRegistry).filter(([id])=>id!=='school'&&!editions.includes(id)).map(([id,[label,desc,line]])=>`<button type="button" data-scenario="${id}"><svg aria-hidden="true" viewBox="0 0 44 34" width="44" height="34"><path d="${line}"/></svg><span><strong>${label}</strong><small>${desc}</small></span></button>`).join('')
  }</nav></section>`
}
function roomHtml(key,c) {
  const storeKey=JSON.stringify([c.owner,c.assignment,key,c.tasks.map(t=>t.id)])
  if(!roomMemory.has(storeKey))roomMemory.set(storeKey,{})
  c.mem=roomMemory.get(storeKey)
  c.shelf=roomShelf
  roomCurrent?.release?.()
  roomCurrent=c
  const section=roomRegistry[key][3](c)
  if(key==='school')return `<div class="room-live hwpage rm-edition" data-room-host="school"><div class="rm-stage">${section}</div></div>`
  if(editions.includes(key))return `<div class="room-live hwpage rm-edition" data-room-host="${key}">
    <nav class="edition-bar" aria-label="Способ решения">
      <button data-room-close><b>ddphys</b><span>← ${c.back}</span></button>
      <div>${editions.map(id=>`<button data-edition="${id}" aria-pressed="${key===id}">${roomRegistry[id][0]}</button>`).join('')}</div>
      ${c.theme||''}
    </nav><div class="rm-stage">${section}</div></div>`
  return `<div class="room-live hwpage" data-room-host="${key}">
    <nav class="rm-bar" aria-label="Переходы между сценариями">
      <button class="link" data-room-close>← ${c.back}</button>
      <select data-room-switch aria-label="Сценарий решения">${Object.entries(roomRegistry).map(([k,[label]])=>`<option value="${k}" ${key===k?'selected':''}>${label}</option>`).join('')}</select>
      <select data-room-jump aria-label="Открыть задачу"><option value="-1">Обзор</option>${c.tasks.map((t,i)=>`<option value="${i}" ${i===c.index?'selected':''}>${i+1} · ${c.esc(t.title)}</option>`).join('')}</select>
      <button class="link" data-room-result>${c.xp} / ${c.max} XP ↗</button>${c.theme||''}
    </nav>
    <div class="rm-stage">${section}</div>
    <div class="rm-caption">Ход решения и XP общие для всех сценариев. Черновики, рисунки и маршрут остаются до обновления страницы.</div>
  </div>`
}
function finishRoom(root) {
  const stage=root.querySelector('.rm-stage')
  if(!stage){roomCurrent?.release?.();roomCurrent=null;return}
  const primary=stage.querySelector('.verdict :is([data-h="next"],[data-next])')
  const route=stage.querySelector('.rm-wall .w-forward,.rm-dispatch .rd-work .rd-go')
  if(primary && route) {
    if(route.hasAttribute('data-room-result'))primary.setAttribute('data-room-result','')
    else primary.dataset.roomPick=route.dataset.roomPick
    primary.textContent=route.textContent
    if(route.classList.contains('w-forward'))route.remove()
  }
  roomCurrent?.after?.(stage)
}
function roomEvents(event) {
  const c=roomCurrent,el=event.target
  if(!c||!el.closest('[data-room-host]'))return
  if(event.type==='click'){
    const b=el.closest('button')
    if(!b || b.disabled)return
    const d=b.dataset
    if('roomClose' in d)c.close()
    else if(d.scenario && Object.hasOwn(roomRegistry,d.scenario))c.switch(d.scenario)
    else if(editions.includes(d.edition))c.switch(d.edition)
    else if('roomResult' in d)c.summary()
    else if(!b.closest('.problem,.rm-bar') && c.click?.(b,event)){}
    else if('roomPick' in d)c.open(Number(d.roomPick))
    else return
    event.preventDefault()
    event.stopImmediatePropagation()
  }else if(event.type==='change' && el.matches('[data-room-switch],[data-room-jump]')){
    event.stopImmediatePropagation()
    if(el.hasAttribute('data-room-switch'))c.switch(el.value)
    else c.open(Number(el.value))
  }else if(!el.closest('.problem,.rm-bar'))c.input?.(el,event)
}
for (const kind of ['click','input','change']) document.addEventListener(kind,roomEvents,true)
export { roomHtml, roomShelf, roomRegistry, finishRoom, editions }
