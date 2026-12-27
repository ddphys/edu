function room_cut(c) {
  const {tasks, index, mem:m, esc:e} = c
  const count = tasks.length, size = 96, last = count * size - 1
  const pad = n => String(n).padStart(2,'0')
  const time = n => '00:' + pad(Math.floor(n/24)) + ':' + pad(n%24)
  const clip = () => Math.floor(m.frame / size)
  const working = index >= 0
  if (m.frame == null || (working && m.selected !== index && clip() !== index)) {
    m.frame = (working ? index : Math.max(0,tasks.findIndex(t=>t.status==='pending'))) * size + 36
  }
  m.selected = index
  m.ranges ||= {}
  const marks = () => m.ranges[clip()] ||= [0,size-1]
  const state = t => ({correct:'Решено',skipped:'Пропущено',pending:'К решению'})[t.status]
  const errors = tasks.map((t,i)=>t.errors>0 ? i : -1).filter(i=>i>=0)
  const palettes = [
    ['#586aa6','#f7b1a0','#ffebba','#916f91','#514976','#242645','#ff6248'],
    ['#16768a','#a6e5d8','#fff6c7','#5da6aa','#236479','#103044','#ff773f'],
    ['#975679','#ffbb7f','#fff4cc','#bd7064','#763955','#321e3b','#e2ff74'],
    ['#434b8f','#acbaff','#fdedd7','#797ac1','#464489','#17193d','#ffad42']
  ]
  const slope = i => /наклон|склон|incline|slope/i.test(c.title+' '+tasks[i].title+' '+tasks[i].id)
  function point(i,u) {
    const x = slope(i) ? u*u : u
    return [83+634*x,slope(i) ? 100+205*x : 303-(200+25*(i%3))*4*u*(1-u)]
  }
  function landscape(i,f,small=false) {
    const [sky,haze,sun,far,mid,near,accent] = palettes[i%4]
    const id = 'cutSky'+i+(small?'s':'m')
    const [x,y] = point(i,f/95)
    const ridge = (base,amp,seed,color) => {
      let d='M0 400'
      for(let j=0;j<=100;j++) d+=' L'+j*8+' '+Math.round(base+amp*(Math.sin(j*.112+seed)+.34*Math.cos(j*.28+seed)+.12*Math.sin(j*1.6)))
      return '<path fill="'+color+'" d="'+d+'V400Z"/>'
    }
    return `<svg viewBox="0 0 800 400" aria-hidden="true" width="100%" preserveAspectRatio="${small?'xMidYMid slice':'xMidYMid meet'}">
      <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".76" stop-color="${haze}"/></linearGradient></defs>
      <path fill="url(#${id})" d="M0 0H800V400H0z"/>
      <circle cx="${i%2?228:574}" cy="180" r="104" fill="${sun}"/>
      <path fill="#fff" opacity=".36" d="M0 125l205 5-205 4M800 159l-322 10 322-3M800 145l-202 5 202-1M0 190l352 9H0"/>
      ${ridge(225,48,i,far)}${ridge(265,42,i+2,mid)}
      <path fill="${near}" d="M0 400V${slope(i)?84:319}L800 ${slope(i)?343:319}V400"/>
      <path stroke="${haze}" opacity=".7" stroke-width="3" d="M0 ${slope(i)?84:319}L800 ${slope(i)?343:319}"/>
      <g fill="${haze}" opacity=".55">${Array.from({length:41},(_,k)=>`<rect x="${k*20}" y="${slope(i)?92+k*6.48:328}" width="2" height="${k%5?6:14}"/>`).join('')}</g>
      <g data-cut-ball transform="translate(${x} ${y})"><circle r="22" fill="#182238" opacity=".18"/><circle r="16" fill="${accent}" stroke="white" stroke-width="3"/><circle cx="-5" cy="-6" r="4" fill="white"/></g>
    </svg>`
  }
  const icons = {
    prev:'M5 5h2v14H5z M19 5v14L8 12z',next:'M17 5h2v14h-2z M5 5v14l11-7z',
    play:'M6 3v18l15-9z',pause:'M5 4h5v16H5z M14 4h5v16h-5z',
    back:'M12 5v14L2 12z M22 5v14l-10-7z'
  }
  const icon = key => `<svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="${icons[key]}"/></svg>`
  const control = (key,label,body=icon(key)) => `<button type="button" data-cut="${key}" aria-label="${label}" title="${label}">${body}</button>`
  let desk, frameId, playing=false, shown=-1
  const find = selector => desk.querySelector(selector)
  function stop() {
    if (!playing) return
    playing=false
    cancelAnimationFrame(frameId)
    transport()
  }
  function transport() {
    const b=find('[data-cut=play]')
    b.innerHTML=icon(playing?'pause':'play')
    b.setAttribute('aria-label',b.title=playing?'Пауза':'Воспроизвести фрагмент')
  }
  function paint(n) {
    m.frame = Math.max(0,Math.min(last,n))
    const i=clip(), f=m.frame%size, t=tasks[i], [a,b]=marks()
    if (shown!==i) {
      shown=i
      find('.ct-scene').innerHTML=landscape(i,f)
      find('.ct-title').textContent=t.title
      find('.ct-num').textContent='Клип '+pad(i+1)+' / '+pad(count)
      find('.ct-state').textContent=state(t)+(t.errors?' · Ошибок '+t.errors:'')
      const go=find('[data-cut=go]')
      go.textContent=go.title=(i===index?'К ответу':t.status==='pending'?'Решать задачу':'Открыть задачу')+' '+pad(i+1)+' →'
      go.setAttribute('aria-label',go.textContent)
      desk.querySelectorAll('.ct-shot').forEach((el,k)=>el.classList.toggle('ct-preview',k===i))
    }
    find('[data-cut-ball]').setAttribute('transform','translate('+point(i,f/95).join(' ')+')')
    const slider=find('.ct-range')
    slider.value=m.frame
    slider.setAttribute('aria-valuetext','Клип '+(i+1)+', кадр '+(f+1))
    find('.ct-code').textContent=time(m.frame)
    desk.style.setProperty('--head',100*m.frame/last+'%')
    desk.style.setProperty('--start',100*(i*size+a)/last+'%')
    desk.style.setProperty('--end',100*(i*size+b)/last+'%')
    find('[data-cut=in] span').textContent=pad(a+1)
    find('[data-cut=out] span').textContent=pad(b+1)
    find('[data-cut=in]').disabled=f>=b
    find('[data-cut=out]').disabled=f<=a
    find('[data-cut=prev]').disabled=i===0
    find('[data-cut=next]').disabled=i===count-1
  }
  c.after=root=>{
    desk=root.matches?.('.rm-cut')?root:root.querySelector('.rm-cut')
    paint(m.frame)
  }
  c.input=input=>{
    if (!input.matches('.ct-range')) return
    stop()
    paint(Number(input.value))
  }
  c.click=button=>{
    const key=button.dataset.cut
    if(!key) { if(button.hasAttribute('data-room-pick') && Number(button.dataset.roomPick)===index && working) { stop(); paint(index*size); return true } return false }
    const i=clip(), offset=i*size, f=m.frame-offset, r=marks(), was=playing
    stop()
    if(key==='play' && !was) {
      const start=f<r[0]||f>=r[1]?r[0]:f, now=performance.now()
      playing=true
      transport()
      const tick=stamp=>{
        if(!desk.isConnected || !playing) return
        const n=start+Math.floor(Math.max(0,stamp-now)*.024)
        paint(offset+Math.min(n,r[1]))
        if(n>=r[1]) stop()
        else frameId=requestAnimationFrame(tick)
      }
      frameId=requestAnimationFrame(tick)
    }
    if(key==='in') r[0]=f
    if(key==='out') r[1]=f
    if(key==='reset') m.ranges[i]=[0,95]
    if(['in','out','reset'].includes(key)) paint(m.frame)
    if(key==='prev'||key==='next') paint(offset+(key==='next'?size:-size))
    if(key==='back') {
      const target=errors.slice().reverse().find(k=>k<i) ?? errors[errors.length-1]
      m.frame=target*size
      if(target===index) paint(m.frame)
      else c.open(target)
    }
    if(key==='go') {
      if(i!==index) c.open(i)
      else (find('.response input:not(:disabled)')||find('.problem'))?.focus()
    }
    return true
  }
  return `<section class="rm-cut">
    <div class="ct-desk">
      <div class="ct-monitor">
        <div class="ct-screen"><div class="ct-scene"></div><span class="ct-num"></span><span class="ct-code"></span><span class="ct-note">Эскиз движения · без масштаба</span></div>
        <div class="ct-controls">
          ${control('in','Отметить начало на этом кадре','Начало <span></span>')}
          ${control('prev','Предыдущий клип')}${control('play','Воспроизвести фрагмент')}${control('next','Следующий клип')}
          ${control('out','Отметить конец на этом кадре','Конец <span></span>')}
          ${control('reset','Сбросить границы','↺')}
        </div>
      </div>
      <div class="ct-info">
        <div class="ct-meta">${e(c.title)} · ${e(c.due)}</div>
        <div class="ct-state"></div><h2 class="ct-title"></h2>
        ${!working?'<p>Проведи по шкале, чтобы выбрать кадр. Отметь начало и конец, чтобы проиграть часть движения.</p>':''}
        ${control('go','Открыть выбранную задачу','Открыть задачу')}
        ${working?'<button data-room-pick="-1">← К обзору</button>':''}
      </div>
    </div>
    <div class="ct-track">
      <div class="ct-tools"><strong>Монтаж</strong><span>Решено ${tasks.filter(t=>t.status==='correct').length} из ${count}</span>
      ${errors.length?control('back','Вернуться к задаче с ошибкой',icon('back')+' К ошибке'):''}
      <button data-room-result>Итоги ↗</button></div>
      <div class="ct-film">
        <div class="ct-scale">${tasks.map((_,i)=>`<span>00:${pad(i*4)}</span>`).join('')}</div>
        <div class="ct-span"></div>
        <input class="ct-range" type="range" min="0" max="${last}" value="${m.frame}" aria-label="Шкала времени, 24 кадра в секунду">
        <div class="ct-strip">${tasks.map((t,i)=>`<button class="ct-shot" data-room-pick="${i}" ${i===index?'aria-current="step"':''} aria-label="${i+1}. ${e(t.title)}. ${state(t)}${t.errors?', есть ошибки':''}" title="${e(t.title)}">
          ${landscape(i,42,true)}<b>${pad(i+1)} ${t.status==='correct'?'✓':t.status==='skipped'?'–':''}${t.errors?' !':''}</b><span>${e(t.title)}</span></button>`).join('')}</div>
        <i class="ct-head"></i>
      </div>
    </div>
    ${working?`<div class="ct-work"><div class="ct-label">Задача ${pad(index+1)} / ${pad(count)}</div>${c.solve()}</div>`:''}
  </section>`
}
export { room_cut }
