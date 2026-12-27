function room_school(c) {
  const {esc:e, mem:m, tasks, sessions, index:i} = c
  const pos = sessions.findIndex(s => String(s.id) === String(c.assignment))
  const session = sessions[pos] || {}
  const n = tasks.length, solving = i >= 0
  const next = tasks.findIndex(t => t.status === 'pending')
  const correct = tasks.filter(t => t.status === 'correct').length
  const skipped = tasks.filter(t => t.status === 'skipped').length
  const done = correct + skipped
  const resume = solving && tasks[i].status === 'pending' ? i : next
  const tab = m.tab || 'homework'
  const paths = {
    back:'M20 12H4m7-7-7 7 7 7', forward:'M4 12h16m-7-7 7 7-7 7',
    result:'M4 19v-6m7 6V5m7 14V9', list:'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
    check:'m4 12 5 5L20 6', right:'m9 5 7 7-7 7', calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 14h2m4 0h2m-8 3h2',
    read:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
  }
  const icon = name => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
  const pick = (k,label,cls='') => `<button type="button" class="${cls}" data-room-pick="${k}">${label}</button>`
  const status = t => t.status === 'correct' ? 'Решено' : t.status === 'skipped' ? 'Ответ открыт' : t.errors ? 'Попробуй ещё' : t.hints ? 'В процессе' : 'Не решено'
  const action = resume < 0 ? `<button data-room-result class="sc-primary">Посмотреть итоги ${icon('forward')}</button>` :
    pick(resume, (done || tasks.some(t=>t.hints || t.errors) || solving ? 'Продолжить решение' : 'Перейти к задачам') + icon('forward'),'sc-primary')
  const lesson = sessions.map((s,k)=>`<button class="sc-topic" data-sc-session="${e(s.id)}" ${pos===k?'aria-current="true"':''}>
    <span class="sc-dot">${s.solved===s.count && s.count ? icon('check') : k+1}</span>
    <span><strong>${e(s.title)}</strong><small>${e(s.due)}</small><small>Решено ${s.solved} из ${s.count}</small></span></button>`).join('')
  const tabs = [['homework','Домашнее задание'],['theory','Теория'],['lesson','Занятие']].map(([key,label]) =>
    `<button data-sc-tab="${key}" aria-pressed="${key===tab}">${label}</button>`).join('')
  const photoLink = (t,k) => {
    const p=t.photo
    if (!p) return ''
    const graded=p.score!=null && p.maxScore!=null
    const grade=graded ? e(p.score)+' из '+e(p.maxScore) : ''
    const state=p.pending ? 'pending' : p.draft ? 'draft' : graded ? 'reviewed' : 'empty'
    const label=p.pending ? (graded?'Исправление на проверке · ранее '+grade:'Фото на проверке') :
      p.draft ? (graded?'Отправить исправление · ранее '+grade:'Фото не отправлено') :
      graded ? 'Фото проверено · '+grade+(p.score<p.maxScore?' · К исправлению':' · Отзыв') : 'Приложить фото решения'
    return `<button class="sc-photo" data-sc-photo="${k}" data-photo-state="${state}" aria-label="Задача ${k+1}. ${label}">${label} ${icon('right')}</button>`
  }
  const rows = tasks.map((t,k)=>'<div class="sc-task">'+pick(k,`<span class="sc-num">${k+1}</span><span class="sc-name">${e(t.title)}<small>${status(t)}</small></span><span class="sc-score">${t.status==='pending'?'до '+t.max:t.xp} XP</span>${icon('right')}`,'sc-row sc-'+t.status)+photoLink(t,k)+'</div>').join('')

  const topic = String(c.assignment)
  const flight = session.lessonId==='throw' || (!session.lessonId && topic==='flight')
  const slope = session.lessonId==='incline' || (!session.lessonId && topic==='slope')
  const hasModel = flight || slope
  const moment = m.moment ?? 1
  const choice = m.choice
  const correctOption = flight ? moment : 0
  const arrow = (x,y,angle,length,color)=>`<g transform="translate(${x} ${y}) rotate(${angle})" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5" fill="none"><path d="M0 0 H${length}m-9 -6 9 6-9 6"/></g>`
  function diagram(preview){
    const frame = preview ? 1 : moment
    const u = (frame+1)/4
    const x = 30+280*u, y = 130-368*u*(1-u)
    const k = 368*(2*u-1)/280
    const a = Math.atan(k)*180/Math.PI
    const show = !preview && choice!=null
    const speed = arrow(x,y,a,58*Math.hypot(1,k),'#ffc442')
    const dots=Array.from({length:17},(_,j)=>{
      const f=j/16
      return `<circle cx="${30+280*f}" cy="${130-368*f*(1-f)}" r="${j%4===0?4.2:2.3}" fill="#fff" opacity="${f>u ? .44 : 1}"/>`
    }).join('')
    const ball=`<circle cx="${x}" cy="${y}" r="17" stroke="#ffcf56" fill="#ffcf56" fill-opacity=".13"/><circle cx="${x}" cy="${y}" r="8" fill="#ffcf56" stroke="#fff4cc" stroke-width="2.5"/>`
    const arc=`<path d="M30 130 Q170 -54 310 130" stroke="#fff" stroke-width="1.7" stroke-opacity=".48" fill="none"/>
      <path d="M${x} ${y} V130" stroke="white" stroke-dasharray="4 4" opacity=".67"/>
      ${dots}${show?speed:preview?`<g stroke-dasharray="5 4">${[-30,0,30].map(deg=>arrow(x,y,deg,54,"#ffcf56")).join("")}</g>`:""}${ball}
      <path d="M12 130H329" stroke="#cee4ff" stroke-width="1.45"/>
      ${show?`<text x="${x+33}" y="${y+k*33-8}" fill="#ffdc7d" font-family="Georgia,serif" font-size="20" font-style="italic">v</text>`:''}`
    const block=`<path d="M42 17L282 137H42Z" fill="#aacfff" fill-opacity=".23" stroke="#cbeaff" stroke-width="1.7"/>
      <path d="M46 19L282 137" stroke="white" stroke-width="3"/>
      <g transform="translate(160 54) rotate(26.565)">
        <rect x="-30" y="-18" width="60" height="36" rx="3" fill="#ffcd4f" stroke="white" stroke-width="2"/>
        ${arrow(41,0,0,55,'#fff')}
        ${show?arrow(-12,18,180,69,'#ffcd4f'):''}
      </g>`
    return `<svg viewBox="0 0 340 154" role="img" aria-label="${flight?['Подъём тела','Верхняя точка траектории','Падение тела'][frame]:'Брусок скользит вниз по склону'}">
      <defs><pattern id="sc-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#d7ecff" stroke-width=".85" stroke-opacity=".32"/></pattern></defs>
      <path fill="url(#sc-grid)" d="M0 0H340V154H0Z"/>
      ${flight?arc:block}</svg>`
  }
  const preview = !hasModel?'':`<button class="sc-demo" type="button" data-sc-tab="lesson">${diagram(true)}
    <span>${flight?'Куда направлена скорость?':'Куда направлено трение?'}${icon('forward')}</span></button>`
  function model() {
    if(!hasModel)return ''
    const opts=flight?['Вправо и вверх','Вправо','Вправо и вниз','Скорость равна нулю']:['Вверх по склону','Вниз по склону','Вертикально вниз']
    const reason=flight?['При подъёме обе проекции скорости положительны.','В вершине равна нулю только вертикальная проекция. Горизонтальная скорость сохраняется.','При падении тело продолжает двигаться вправо, а вертикальная проекция скорости уже отрицательна.'][moment]:'Брусок скользит вниз. Трение скольжения направлено против движения вдоль поверхности.'
    return `<section class="sc-model">
      <div class="sc-exhibit">${diagram(false)}${flight?`<div class="sc-frames" role="group" aria-label="Момент полёта">${['Подъём','Вершина','Падение'].map((s,k)=>`<button data-sc-frame="${k}" aria-pressed="${k===moment}">${s}</button>`).join('')}</div>`:''}</div>
      <div class="sc-predict"><small>Опыт без оценки · XP сохраняются</small>
      <h3>${flight?'Куда направлена скорость в этой точке?':'Брусок скользит вниз. Куда направлена сила трения?'}</h3>
      <div class="sc-options">${opts.map((s,k)=>`<button data-sc-guess="${k}" aria-pressed="${choice===k}">${s}</button>`).join('')}</div>
      ${choice==null?'':`<p role="status"><b>${choice===correctOption?'Верно.':'Посмотри на жёлтую стрелку.'}</b> ${reason}</p><button class="sc-link" data-sc-again>Повторить опыт</button>`}</div>
    </section>`
  }
  const overview = `<div class="sc-summary ${hasModel?'sc-with-demo':''}"><div class="sc-overview">
    <div class="sc-time">${icon('calendar')} ${e(c.due)}</div>
    <div class="sc-pair"><h2>Решено ${correct} из ${n}</h2><b>${c.xp} из ${c.max} XP</b></div>
    <div class="sc-meter" aria-hidden="true">${tasks.map(t=>`<i class="sc-${t.status}"></i>`).join('')}</div>
    ${skipped?`<p>С открытым ответом · ${skipped}</p>`:''}
    ${action}</div>${preview}</div><div class="sc-list"><h2>Задачи</h2>${rows}</div>`
  const taskView = () => {
    const problem=c.solve()
    return `<div class="sc-solve">
    <div class="sc-pair">${pick(-1,icon('list')+'Все задачи','sc-link')}<span>Решено ${correct} из ${n}</span></div>
    <nav class="sc-steps" aria-label="Номера задач">${tasks.map((t,k)=>`<button data-room-pick="${k}" class="sc-${t.status}" aria-label="${k+1}. ${e(t.title)}. ${status(t)}" ${i===k?'aria-current="step"':''}>${k+1}</button>`).join('')}</nav>
    ${tasks[i].photo && /id="photo"|data-photo-panel/.test(problem) ? '<div class="sc-photo-jump">'+photoLink(tasks[i],i)+'</div>' : ''}
    ${problem}
    <div class="sc-pair sc-foot">${i ? pick(i-1,icon('back')+'Назад','sc-link') : '<span></span>'}
    ${i+1<n ? pick(i+1,'Дальше'+icon('forward'),'sc-link') : next>=0 && next!==i ? pick(next,'К нерешённой'+icon('forward'),'sc-link') : '<button data-room-result class="sc-link">Итоги</button>'}</div></div>`
  }
  const theory = flight ? `<h3>Разложи скорость по осям</h3>
    <p>Направь ось x горизонтально, а ось y вверх. Если угол α отсчитывают от горизонта, начальные скорости равны v₀ₓ = v₀ cos α и v₀ᵧ = v₀ sin α.</p>
    <div class="sc-equation">x = v₀ₓ t<br>y = y₀ + v₀ᵧ t − gt²/2</div>
    <p>Здесь x₀ = 0. Без сопротивления воздуха горизонтальная скорость постоянна. В верхней точке только вертикальная скорость обращается в ноль.</p>
    <h3>Пример</h3><p>При v₀ᵧ = 15 м/с и g = 10 м/с² подъём длится 15 / 10 = 1,5 с.</p>` :
    slope ? `<h3>Выбери оси вдоль и поперёк склона</h3><p>Пусть α — угол склона с горизонтом. Если кроме тяжести, реакции опоры и трения других сил нет, опора давит на брусок с силой N = mg cos α.</p>
    <div class="sc-equation">ma = mg sin α − μN</div><p>Так записывают второй закон Ньютона вдоль склона при скольжении вниз. Трение направлено вверх.</p>
    <h3>Пример</h3><p>На гладком склоне при α = 30° и g = 10 м/с² ускорение равно 10 · sin 30° = 5 м/с².</p>` :
    session.notes ? '' : '<h3>Как начать решение</h3><p>Выпиши данные, переведи единицы в СИ и обозначь неизвестное. Запиши закон в общем виде, вырази искомую величину и проверь размерность.</p>'
  let recording = ''
  if (session.recording) {
    try {
      const url = new URL(session.recording)
      if (url.protocol==='https:' && !url.username && !url.password && (!url.port) &&
          (typeof editorVideo==='function' ? editorVideo(session.recording) : /^(?:www\.)?(?:youtube\.com|youtu\.be|rutube\.ru|vkvideo\.ru)$/.test(url.hostname)))
        recording = `<a class="sc-link" href="${e(url.href)}" target="_blank" rel="noopener noreferrer">Открыть запись ↗</a>`
    } catch {}
  }
  const material = tab==='theory' ? `<h2>Теория</h2>${session.notes?`<p class="sc-notes">${e(session.notes)}</p>`:''}${theory}` :
    `<h2>Занятие ${pos+1}</h2><p>${recording || (session.recording?'Ссылка на запись недоступна.':'Записи занятия пока нет.')}</p>
    ${model()}<h3>План работы</h3><button class="sc-link" data-sc-tab="theory">${icon('read')} Изучить теорию</button>
    <button class="sc-link" data-sc-tab="homework">${icon('list')} Домашнее задание · ${done} из ${n} завершено</button>
    <button class="sc-link" data-room-result>${icon('result')} Итоги · ${c.xp} из ${c.max} XP</button>`
  c.click = b => {
    const d=b.dataset
    if ('scFrame' in d || 'scGuess' in d || 'scAgain' in d) {
      if ('scFrame' in d) m.moment=Number(d.scFrame)
      m.choice='scGuess' in d ? Number(d.scGuess) : null
      c.update()
      requestAnimationFrame(()=>{
        const target='scGuess' in d ? '.sc-predict [role=status]' : 'scFrame' in d ? '.sc-frames [aria-pressed=true]' : '.sc-options button'
        const el=document.querySelector('.rm-school '+target)
        if(el){
          if(el.matches('p')) el.tabIndex=-1
          el.focus({preventScroll:true})
          el.scrollIntoView({block:'nearest'})
        }
      })
    } else if ('scPhoto' in d) {
      const k=Number(d.scPhoto)
      if (k!==i || !b.closest('.sc-solve')?.querySelector('#photo,[data-photo-panel]')) c.open(k)
      requestAnimationFrame(()=>{
        const heading=document.querySelector('.rm-school .sc-solve :is(#photo,[data-photo-panel]) h3')
        if (!heading) return
        heading.tabIndex=-1
        heading.focus({preventScroll:true})
        heading.scrollIntoView({block:'start'})
      })
    } else if ('schoolMore' in d) {
      const panel=b.closest('.rm-school').querySelector('.sc-variants')
      panel.hidden=!panel.hidden
      b.setAttribute('aria-expanded',String(!panel.hidden))
      if (!panel.hidden) panel.querySelector('button')?.focus()
    } else if ('scDismiss' in d) {
      const toggle=b.closest('.rm-school').querySelector('[data-school-more]')
      toggle.click()
      toggle.focus()
    } else if ('scSession' in d) {
      m.tab='homework'
      m.menu=false
      if (String(c.assignment)===d.scSession) c.open(-1)
      else c.choose(d.scSession)
    } else if ('scMenu' in d) {
      m.menu=!m.menu
      c.update()
    } else if ('scTab' in d) {
      m.tab=d.scTab
      m.menu=false
      c.update()
    } else if ('roomPick' in d) {
      m.tab='homework'
      m.menu=false
      c.open(Number(d.roomPick))
    } else return false
    return true
  }
  return `<section class="rm-school" lang="ru">
    <header class="sc-header"><nav class="sc-inner" aria-label="Навигация">
      <button data-room-close class="sc-logo">${icon('back')}<b>ddphys</b><span>${e(c.back)}</span></button>
      <button data-room-result>${icon('result')}Итоги</button><button data-school-more aria-expanded="false" aria-controls="sc-variants">${icon('grid')}Все варианты</button>${c.theme||''}
    </nav></header>
    <div id="sc-variants" class="sc-variants sc-inner" hidden>${c.shelf(false)}<button data-sc-dismiss class="sc-link">${icon('back')}Вернуться к занятию</button></div>
    <div class="sc-grid sc-inner">
      <button data-sc-menu aria-expanded="${!!m.menu}">${icon('list')} Физика · Все занятия ${icon('right')}</button>
      <aside class="sc-side ${m.menu?'sc-open':''}"><div class="sc-course"><h2>Физика</h2><span>${e(c.group)}</span></div>
      <h3>Занятия и сроки сдачи</h3><nav aria-label="Занятия">${lesson}</nav></aside>
      <div class="sc-main">
        <div class="sc-meta">Занятие ${pos+1} из ${sessions.length}${session.example?' · Пример':''}</div>
        <h1>${e(c.title)}</h1><nav class="sc-tabs" aria-label="Материалы занятия">${tabs}</nav>
        ${tab==='homework' ? solving ? taskView() : overview : `<div class="sc-material">${material}${action}</div>`}
      </div>
    </div>
  </section>`
}
export { room_school }
