import { esc } from './utils.js'

const artDirections=[['studio','Студия'],['poster','Плакат'],['wave','Волна'],['scope','Резонанс']]
function artSelector(){
  return `<div class="style-dial" role="group" aria-label="Оформление">${artDirections.map(([v,label])=>`<button type="button" data-look-choice="${v}" aria-pressed="${(document.documentElement.dataset.look||'studio')===v}">${label}</button>`).join('')}</div>`
}

function exhibition(items){
  return `<div class="expo"><div class="expo-top"><span>Коллекция · 01 / Механика</span><span>ddphys &nbsp; × &nbsp; Физика</span></div>
  <h1>Бюро<br>экспериментов</h1>
  <p>Здесь можно менять условия и ошибаться. Баллы за домашнюю работу останутся прежними.</p>
  <div class="expo-grid">
    <button class="expo-lens" data-go="instrument"><strong>Баллистика</strong>
      <span>01 / Прибор</span><span>Управляй полётом</span>
      <svg viewBox="0 0 520 245" fill="none" aria-hidden="true">
        ${Array.from({length:12},(_,i)=>`<path d="M40 218Q${90+i*18} ${-320+i*42} 486 218" stroke="currentColor" stroke-width="1" opacity="${.19+i*.06}"/>`).join('')}
        ${Array.from({length:14},(_,i)=>`<circle fill="currentColor" cx="${40+i*34}" cy="${218-157*4*i/13*(1-i/13)}" r="${i===7?10:3}"/>`).join('')}
      </svg>
    </button>
    <button data-go="atlas" class="expo-atlas"><strong>Атлас</strong><span>02 / Архив</span><span>Открыть работы · ${items.length}</span>
      <svg viewBox="0 0 400 245" fill="none" aria-hidden="true">${Array.from({length:26},(_,i)=>`<ellipse cx="200" cy="120" rx="${110-i*1.5}" ry="55" transform="rotate(${i*7} 200 120)" stroke="currentColor"/>`).join('')}</svg>
    </button>
  </div></div>`
}

function trajectoryMap(entries){
  if(!entries.length) return ''
  const coords = entries.map((_,i)=>{
    const t=entries.length>1?i/(entries.length-1):.5
    return {x:62+876*t,y:321-938*t*(1-t)}
  })
  const nodes=entries.map(({name,done,key},i)=>{
    const {x,y}=coords[i]
    return `<button data-map-task="${esc(key)}" aria-label="${esc(String(i+1)+'. '+name)}" title="${esc(name)}" style="left:${x/10}%;top:${y/3.8}%" class="map-point ${done?'finished':''}"><span>${String(i+1).padStart(2,'0')}</span></button>`
  }).join('')
  return `<section class="t-map"><div class="map-head"><h2>Траектория</h2><span>Выбери точку или название задачи</span></div>
  <div class="map-plane">
    <svg viewBox="0 0 1000 380" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <g stroke="currentColor" opacity=".16">${Array.from({length:21},(_,i)=>`<path d="M${62+43.8*i} 30V340"/>`).join('')}${Array.from({length:8},(_,i)=>`<path d="M42 ${41+40*i}H960"/>`).join('')}</g>
    <path d="M62 21V321H969M54 31l8-10 8 10m889 282 10 8-10 8" stroke="currentColor" stroke-width="2"/>
    <path class="map-path" d="M62 321Q500 -148 938 321" stroke="currentColor" stroke-width="3" pathLength="100" stroke-dasharray="100 100"/>
    <path d="M500 86.5V321" stroke="currentColor" stroke-dasharray="5 7"/>
    </svg>${nodes}</div>
    <div class="map-index">${entries.map(({name,key,done},i)=>`<button data-map-task="${esc(key)}" class="${done?'finished':''}"><span>${String(i+1).padStart(2,'0')}</span>${esc(name)}</button>`).join('')}</div></section>`
}
function changeArt(value){
  if (!artDirections.some(([v])=>v===value)) return
  document.documentElement.dataset.look=value
  document.querySelectorAll('[data-look-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lookChoice===value)))
  try{localStorage.setItem('ddphys-art',value)}catch{}
}
try{changeArt(localStorage.getItem('ddphys-art'))}catch{}
document.addEventListener('click',event=>{
  const btn=event.target.closest('[data-look-choice]')
  if(btn)changeArt(btn.dataset.lookChoice)
})


export { exhibition, artSelector, trajectoryMap }
