function room_bench(c) {
  const {tasks,mem,esc} = c
  const live = c.index >= 0
  const i = live ? c.index : Math.max(0,tasks.findIndex(t=>t.status==='pending'))
  const t = tasks[i], num = n=>String(n+1).padStart(2,'0')
  const types = ['Дано','Найти','Формула','Расчёт']
  const s = mem['bench:'+t.id] ||= {
    rows:[0,1,2].map(type=>({type,value:''})), ink:[], tool:'pen',
    ruler:true, a:15, b:70, y:72, answer:false
  }
  const rows = ()=>s.rows.map(({type,value},j)=>`
    <div class="bn-row" data-row="${j}">
      <button type="button" data-bn="move" aria-label="Переместить строку ${j+1} стрелками вверх и вниз" title="Перетащите или используйте ↑ ↓">⠿</button>
      <select aria-label="Тип записи ${j+1}" data-kind="${j}">${types.map((k,n)=>`<option value="${n}" ${type===n?'selected':''}>${esc(k)}</option>`).join('')}</select>
      <input data-note="${j}" aria-label="Запись ${j+1}" placeholder="${esc(['Что дано','Что найти','Связь величин','Подстановка'][type])}" value="${esc(value)}">
      <button type="button" data-bn="remove" aria-label="Удалить строку ${j+1}">×</button>
    </div>`).join('')
  const tools = [['pen','✎ Перо'],['erase','Ластик'],['undo','↶ Отменить'],['rule','Линейка']]
  const status = {pending:'В работе',skipped:'Пропущено',correct:'Решено'}
  let host, draw, scale, refresh
  c.input = el=>{
    if(el.dataset.note!=null) s.rows[+el.dataset.note].value=el.value
    if(el.dataset.kind!=null) {
      s.rows[+el.dataset.kind].type=+el.value
      el.nextElementSibling.placeholder=['Что дано','Что найти','Связь величин','Подстановка'][+el.value]
    }
  }
  c.click = b=>{
    const k=b.dataset.bn
    if(!k) return false
    if(k==='answer'){
      s.answer=!host.classList.contains('bn-open')
      if(!live){s.answer=true;c.open(i);return true}
      host.classList.toggle('bn-open',s.answer)
      b.setAttribute('aria-expanded',s.answer)
      b.textContent=s.answer?'Скрыть ответ ↑':'Ввести ответ ↓'
      if(s.answer) host.querySelector('.response')?.scrollIntoView({block:'nearest'})
    } else if(k==='add'){
      s.rows.push({type:3,value:''})
      refresh(s.rows.length-1,'input')
    } else if(k==='remove'){
      const j=+b.parentElement.dataset.row
      s.rows.splice(j,1)
      refresh(Math.min(j,s.rows.length-1),'input')
    } else if(k==='move'){
      b.focus()
    } else {
      if(k==='undo') s.ink.pop()
      else if(k==='rule') s.ruler=!s.ruler
      else s.tool=k
      scale()
      draw()
    }
    return true
  }
  c.after = root=>{
    host=root.matches('.rm-bench')?root:root.querySelector('.rm-bench')
    if(!host)return
    const q=sel=>host.querySelector(sel)
    const list=q('.bn-list'), pad=q('canvas.bn-pad'), ruler=q('.bn-rule')
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
    const drag=(el,start,move,end)=>{
      el.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return
        el.setPointerCapture(e.pointerId)
        start(e)
        el.onpointermove=p=>{if(p.pointerId===e.pointerId)move(p)}
        el.onlostpointercapture=p=>{
          if(p.pointerId!==e.pointerId)return
          el.onpointermove=el.onlostpointercapture=null
          end?.()
        }
      }
    }
    function bindRows(){
      list.querySelectorAll('[data-bn=move]').forEach((handle,j)=>{
        const reorder=n=>{
          if(n<0||n>=s.rows.length||n===j)return
          s.rows.splice(n,0,s.rows.splice(j,1)[0])
          refresh(n,'button')
        }
        handle.onkeydown=e=>{
          if(['ArrowUp','ArrowDown'].includes(e.key)){
            e.preventDefault()
            reorder(j+(e.key==='ArrowUp'?-1:1))
          }
        }
        let dest=j
        drag(handle,()=>{dest=j},e=>{
          const box=list.getBoundingClientRect()
          dest=clamp(Math.floor((e.clientY-box.top)*s.rows.length/box.height),0,s.rows.length-1)
          Array.from(list.children).forEach((row,n)=>row.classList.toggle('bn-target',n===dest))
        },()=>{list.children[dest]?.classList.remove('bn-target');reorder(dest)})
      })
    }
    refresh=(j,sel)=>{
      list.innerHTML=rows()
      bindRows()
      ;(list.children[j]?.querySelector(sel)||q('[data-bn=add]')).focus()
    }
    bindRows()
    const ctx=pad.getContext('2d')
    function stroke(line,from=0){
      ctx.globalCompositeOperation=line.erase?'destination-out':'source-over'
      ctx.strokeStyle='#f6fcff'
      ctx.lineWidth=line.erase?32:3
      ctx.lineJoin=ctx.lineCap='round'
      ctx.beginPath()
      ctx.moveTo(...line.points[from])
      for(let n=from;n<line.points.length;n++)ctx.lineTo(...line.points[n])
      ctx.stroke()
    }
    draw=()=>{
      ctx.clearRect(0,0,pad.width,pad.height)
      s.ink.forEach(line=>stroke(line))
    }
    const point=e=>{
      const r=pad.getBoundingClientRect()
      return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]
    }
    let current, cursor=[500,250]
    const begin=p=>{
      current={erase:s.tool==='erase',points:[p]}
      s.ink.push(current)
      stroke(current)
      q('[data-bn=undo]').disabled=false
    }
    const extend=p=>{
      if(!current)return
      current.points.push(p)
      stroke(current,current.points.length-2)
    }
    drag(pad,e=>begin(point(e)),e=>extend(point(e)),()=>{current=null})
    const marker=q('.bn-marker')
    pad.onkeydown=e=>{
      if(e.key===' '||e.key==='Enter'){
        e.preventDefault()
        if(!e.repeat) {if(current)current=null;else begin(cursor)}
      } else if(e.key.startsWith('Arrow')){
        e.preventDefault()
        const d=e.shiftKey?25:5
        cursor=[clamp(cursor[0]+d*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),0,1000),
                clamp(cursor[1]+d*((e.key==='ArrowDown')-(e.key==='ArrowUp')),0,500)]
        extend(cursor)
      } else return
      marker.style.left=cursor[0]/10+'%'
      marker.style.top=cursor[1]/5+'%'
      marker.classList.toggle('bn-down',!!current)
    }
    pad.onblur=()=>{current=null;marker.classList.remove('bn-down')}
    scale=()=>{
      ruler.hidden=!s.ruler
      ruler.style.left=s.a+'%'
      ruler.style.width=(s.b-s.a)+'%'
      ruler.style.setProperty('--tick',500/(s.b-s.a)+'%')
      ruler.style.top=s.y+'%'
      ruler.children[1].textContent=(s.b-s.a)+' дел.'
      ruler.children[1].setAttribute('aria-label',`Диапазон от ${s.a} до ${s.b}. Перемещение стрелками`)
      for(const k of ['pen','erase','rule'])q('[data-bn='+k+']').setAttribute('aria-pressed',k==='rule'?s.ruler:s.tool===k)
      q('[data-bn=undo]').disabled=!s.ink.length
      pad.style.cursor=s.tool==='erase'?'cell':'crosshair'
    }
    Array.from(ruler.children).forEach((el,n)=>{
      let base
      const shift=(o,x,y)=>{
        if(n===0)s.a=clamp(o.a+x,5,s.b-30)
        if(n===2)s.b=clamp(o.b+x,s.a+30,95)
        if(n===1){
          s.a=clamp(o.a+x,5,95-o.b+o.a)
          s.b=s.a+o.b-o.a
          s.y=clamp(o.y+y,14,86)
        }
        scale()
      }
      drag(el,e=>{base={a:s.a,b:s.b,y:s.y,x0:e.clientX,y0:e.clientY}},e=>{
        shift(base,Math.round(100*(e.clientX-base.x0)/pad.clientWidth),Math.round(100*(e.clientY-base.y0)/pad.clientHeight))
      })
      el.onkeydown=e=>{
        if(!e.key.startsWith('Arrow'))return
        e.preventDefault()
        shift({...s},(e.key==='ArrowRight')-(e.key==='ArrowLeft'),(e.key==='ArrowDown')-(e.key==='ArrowUp'))
      }
    })
    draw()
    scale()
  }
  const show=live&&(s.answer||t.status!=='pending'||t.errors>0||t.hints>0||t.attach)
  if(show)s.answer=true
  return `<section class="rm-bench ${show?'bn-open':''}" lang="ru">
    <div class="bn-index">
      <div><small>ЧЕРТЁЖНЫЙ СТОЛ · ${esc(c.due)}</small><h1>${esc(c.title)}</h1></div>
      <nav aria-label="Листы задания">${tasks.map((item,j)=>`<button type="button" data-room-pick="${j}" aria-label="${esc(item.title)} · ${esc(status[item.status])}" ${i===j?'aria-current="step"':''}>${num(j)}${item.status==='correct'?' ✓':item.status==='skipped'?' –':''}</button>`).join('')}</nav>
      <button type="button" data-room-result>Итоги ↗</button>
    </div>
    <div class="bn-desk">
      <div class="bn-source">
        <div class="bn-strip"><b>ЛИСТ ${num(i)} / ${num(tasks.length-1)}</b><span>${esc(status[t.status])}</span></div>
        ${live?c.solve():`<h2>${esc(t.title)}</h2><div class="rich prompt">${t.text}</div>`}
        <button class="bn-answer" type="button" data-bn="answer" aria-expanded="${!!show}">${show?'Скрыть ответ ↑':t.status==='pending'?'Ввести ответ ↓':'Открыть решение →'}</button>
      </div>
      <div class="bn-book">
        <div class="bn-strip"><b>ЭСКИЗ / ${num(i)}</b><span>100 × 50 делений</span></div>
        <div class="bn-tools">${tools.map(([k,v])=>`<button type="button" data-bn="${k}">${esc(v)}</button>`).join('')}</div>
        <div class="bn-grid">
          <canvas class="bn-pad" tabindex="0" width="1000" height="500" aria-label="Эскиз. Стрелки двигают перо, пробел начинает и завершает штрих."></canvas><span class="bn-marker"></span>
          <div class="bn-rule"><button type="button" aria-label="Начало диапазона, стрелки влево и вправо">Ⅰ</button><button type="button"></button><button type="button" aria-label="Конец диапазона, стрелки влево и вправо">Ⅰ</button></div>
        </div>
        <div class="bn-guide">Тяните линейку за середину, меняйте длину за края.</div>
        <div class="bn-notes">
          <div class="bn-strip"><b>ВЫЧИСЛЕНИЯ</b><button type="button" data-bn="add">＋ Строка</button></div>
          <div class="bn-list">${rows()}</div>
          <small>Порядок строк можно менять за ⠿ или стрелками ↑ ↓. Записи остаются на этом листе до конца сеанса.</small>
        </div>
      </div>
    </div>
  </section>`
}
export { room_bench }
