
function room_field(c) {
  const {tasks,mem:m,esc:e,index}=c, n=tasks.length
  const nums=tasks.map((_,j)=>j)
  const active=index>=0
  m.shelved??=[]
  if(!active&&m.look!=null&&!tasks[m.look])delete m.look
  const pending=j=>tasks[j].status==='pending'
  const later=j=>m.shelved.includes(j)
  const todo=nums.filter(pending)
  const upcoming=j=>nums.map(k=>(j+1+k)%n).filter(k=>pending(k)&&k!==j)
  const first=todo.find(j=>!later(j))??todo[0]??0
  const i=active?index:m.look??first
  m.look=i
  const next=upcoming(i).find(j=>!later(j))??upcoming(i)[0]
  const t=tasks[i], two=j=>String(j+1).padStart(2,'0')
  const label=j=>pending(j)?later(j)?'Отложено':'Без ответа':tasks[j].status==='correct'?'Решено':'Ответ открыт'
  const route=nums.map(j=>`<button type="button" ${active?'data-room-pick':'data-field-pick'}="${j}" aria-label="${two(j)} · ${e(tasks[j].title)} · ${label(j)}" ${j===i?'aria-current="step"':''} class="${pending(j)?later(j)?'later':'':tasks[j].status}">${two(j)}<i></i></button>`).join('')
  c.click=b=>{
    if(b.hasAttribute('data-room-pick')) {
      m.list=false
      return false
    }
    if(b.dataset.fieldPick!==undefined)m.look=+b.dataset.fieldPick
    else if(b.hasAttribute('data-field-shelf')){
      if(later(i))m.shelved=m.shelved.filter(j=>j!==i)
      else {
        m.shelved.push(i)
        m.look=next??i
      }
    }else if(b.hasAttribute('data-field-all'))m.list=!m.list
    else return false
    c.update()
    return true
  }
  function paint(canvas) {
    const ctx=canvas.getContext('2d')
    const size=canvas.getBoundingClientRect()
    if(!size.width||!size.height)return
    const ratio=Math.min(window.devicePixelRatio||1,2)
    canvas.width=Math.round(size.width*ratio)
    canvas.height=Math.round(size.height*ratio)
    const w=size.width,h=size.height, night=document.documentElement.dataset.theme==='dark'
    ctx.scale(ratio,ratio)
    let seed=217
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const poly=(color,points)=>{
      ctx.fillStyle=color;ctx.beginPath()
      points.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y))
      ctx.closePath();ctx.fill()
    }
    const disk=(x,y,r,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    }
    const small=w<680
    const ground=night?'#101c2a':'#132c2b'
    const sunx=(small ? .78 : .73)*w, suny=h*(small ? .475 : .325)
    const sunr=Math.min(w*(small ? .18 : .125),h*.22)
    ctx.fillStyle=night?'#15273e':'#efe6c8'
    ctx.fillRect(0,0,w,h)
    if(night)for(let k=0;k<170;k++)disk(rand()*w,rand()*h*.63,rand()*.95,'#ffecbf')
    disk(sunx,suny,sunr,night?'#f0e5ca':'#ef502e')
    if(night){
      for(let j=0;j<120;j++){
        const q=rand()*Math.PI*2,r=rand()*sunr*.95
        disk(sunx+Math.sin(q)*r,suny+Math.cos(q)*r,rand()*sunr*.045,'#d5d2bb')
      }
    }
    for(let j=0;j<21;j++){
      let x=rand()*w,y=(rand()*.34+.1)*h,l=rand()*w*.14
      poly(night?'#17334b69':'#fff4d984',[[x,y],[x+l*.34,y-h*.004],[x+l,y],[x+l*.65,y+h*.002]])
    }
    const ridge=(dots,base,facet,cap,depth)=>{
      const points=dots.map(([x,y])=>[x*w,(small ? .25+.62*y : y)*h])
      const line=(a,b,amplitude,out)=>{
        const dx=b[0]-a[0]
        if(dx<3){out.push(b);return}
        const p=[(a[0]+b[0])/2,(a[1]+b[1])/2+amplitude*(rand()-.5)]
        line(a,p,amplitude*.57,out);line(p,b,amplitude*.57,out)
      }
      const outline=[points[0]], spans=[]
      for(let j=1;j<points.length;j++){
        const mark=outline.length-1
        line(points[j-1],points[j],h*depth,outline)
        spans.push(outline.slice(mark))
      }
      poly(base,[[0,h],...outline,[w,h]])
      for(const part of spans){
        const a=part[0],b=part.at(-1)
        if(a[1]<b[1])poly(facet,[...part,[a[0]+(b[0]-a[0])*.32,b[1]+.11*h],[a[0]+.009*w,a[1]+.08*h]])
        if(cap){
          for(let j=1;j<part.length;j++){
            const l=part[j-1],q=part[j],r=rand()
            const len=h*Math.max(.005,.62-l[1]/h)*(.03+r*.38)
            if(r>.11)poly(cap,[l,q,[q[0]-len*.48,q[1]+len],[l[0]-len*.22,l[1]+len*.35]])
          }
        }
      }
      return outline
    }
    ridge([[0,.55],[.13,.48],[.19,.57],[.37,.44],[.42,.47],[.56,.34],[.59,.38],[.66,.28],[.74,.455],[.89,.29],[1,.41]],night?'#375672':'#b5b596',night?'#304761':'#959e88',night?'#8e9fb4':'#fff6da',.048)
    ridge([[0,.53],[.18,.61],[.42,.51],[.50,.57],[.64,.415],[.692,.47],[.775,.33],[.815,.39],[.87,.305],[.91,.33],[.975,.207],[1,.24]],night?'#244461':'#587c73',night?'#1a3049':'#355e58',night?'#99b5c8':'#e5e7cc',.041)
    ridge([[0,.51],[.18,.62],[.36,.59],[.52,.68],[.67,.64],[.83,.49],[.86,.52],[1,.405]],night?'#1d344c':'#2e605c',night?'#182942':'#1c4847',null,.032)
    const trail=[[0,.62],[.13,.67],[.26,.725],[.44,.7],[.58,.77],[.67,.706],[.77,.69],[.84,.605],[.9,.63],[1,.55]]
    const trees=ridge(trail,ground,ground,null,.018)
    for(const [x,y] of trees){
      const len=(.007+rand()**2*.05)*h
      poly(ground,[[x-len/6,y+10],[x,y-len],[x+len/5,y+8]])
    }
    ctx.fillStyle=ground;ctx.fillRect(0,h*.76,w,h*.25)
    // The camp follows the selected task. Revisit any point without spending XP.
    const stop = j => {
      const f=j/Math.max(1,n-1)
      return [w*((small ? .63 : .7) + (small ? .225 : .242)*f),
        h*((small ? .645 : .65) - (small ? .067 : .11)*f + .016*Math.sin(f*8))]
    }
    const [cx,cy]=stop(i)
    if(n>1){
      ctx.save()
      ctx.lineWidth=1.3
      ctx.setLineDash([3,4])
      ctx.strokeStyle='#fff2be'
      ctx.beginPath()
      nums.forEach(j=>ctx.lineTo(...stop(j)))
      ctx.stroke()
      for(const j of nums)if(j!==i){
        const [x,y]=stop(j)
        disk(x,y,small?3.5:5,ground)
        disk(x,y,small?2.25:3.5,later(j)?'#e99a65':pending(j)?'#ffedb8':'#94ecaf')
      }
      ctx.restore()
    }
    const s=Math.max(.46,Math.min(1,w/1040))
    ctx.save();ctx.translate(cx,cy);ctx.scale(s,s)
    poly(ground,[[-180,125],[-22,10],[45,0],[180,130]])
    poly('#f7bf5c',[[-24,14],[-5,-21],[33,-16],[51,11],[16,15]])
    poly('#ea542e',[[-5,-21],[33,-16],[51,11],[16,15]])
    poly('#1a302d',[[-18,11],[-5,-16],[-1,12]])
    ctx.fillStyle='#c6b18c';ctx.fillRect(48,-57,2,73)
    poly('#fc5e37',[[50,-57],[80,-51],[50,-44]])
    ctx.restore()
    for(let k=0;k<Math.min(82000,w*h*.08);k++){
      ctx.fillStyle=k%2?'#112b3020':'#fff5da26'
      ctx.fillRect(rand()*w,rand()*h,rand()*1.5+.35,rand()*1.1+.5)
    }
    const birds=small?4:9
    for(let k=0;k<birds;k++){
      const x=w*(small ? .51 : .544)+k*12,y=h*(small ? .44 : .236)-12*Math.sin(k*.48)+rand()*5
      ctx.strokeStyle=night?'#efe7c8':'#122f2d';ctx.lineWidth=1.4
      ctx.beginPath();ctx.moveTo(x-4,y-2);ctx.lineTo(x,y);ctx.lineTo(x+5,y-3);ctx.stroke()
    }
  }
  c.after=root=>{
    const advance=root.querySelector('.fd-answer .verdict :is([data-h="next"],[data-next])')
    if(advance){
      if(next==null)advance.setAttribute('data-room-result','')
      else advance.dataset.roomPick=next
      advance.textContent=next==null?'Итоги работы ↗':(later(next)?'К отложенной · ':'Далее · ')+two(next)+' →'
    }
    const canvas=root.querySelector('.fd-scene')
    if(!canvas)return
    paint(canvas)
    const observe=new ResizeObserver(()=>{
      if(canvas.isConnected)paint(canvas)
      else observe.disconnect()
    })
    observe.observe(canvas)
    const follow=new MutationObserver(()=>{
      if(canvas.isConnected)paint(canvas)
      else follow.disconnect()
    })
    follow.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
    c.release=()=>{observe.disconnect();follow.disconnect()}
  }
  const alt=`<button class="fd-index" data-field-all>${m.list?'Закрыть список':'Все задачи'} ${m.list?'−':'+'}</button>`
  const list=m.list?`<div class="fd-manifest">${tasks.map((p,j)=>`<button data-room-pick="${j}"><b>${two(j)}</b><span>${e(p.title)}</span><small>${label(j)}</small></button>`).join('')}</div>`:''
  const progress=`<button data-room-result class="fd-result">${tasks.filter(x=>x.status==='correct').length} из ${n} решено · ${c.xp} XP ↗</button>`
  if(active)return `<section class="rm-field fd-solve">
    <header><button data-room-pick="-1">← К маршруту</button>${progress}</header>
    <div class="fd-log"><aside><div>Полевой журнал</div><b>${two(i)}</b><nav>${route}</nav>${alt}${list}</aside>
      <div class="fd-answer">${c.solve()}</div></div>
  </section>`
  return `<section class="rm-field fd-land"><canvas class="fd-scene" aria-hidden="true"></canvas>
    <div class="fd-copy"><div class="fd-meta"><i></i> Физика &nbsp; / &nbsp; Полевой практикум</div>
    <h1 class="${t.title.length>=19?'fd-long':t.title.length>13?'fd-medium':''}">${e(t.title)}<em>.</em></h1>
    <div class="fd-deadline">${e(c.due)} &nbsp; · &nbsp; ${label(i)} &nbsp; · &nbsp; ${pending(i)?'до '+t.max:t.xp} XP</div>
    <div class="fd-launch"><button data-room-pick="${i}">${pending(i)?'Решить задачу':'Открыть разбор'} <b>↗</b></button>
    ${pending(i)&&todo.length>1?`<button data-field-shelf>${later(i)?'Вернуть в план':'Отложить'}</button>`:''}</div></div>
    <div class="fd-path"><div class="fd-legend"><b>${e(c.title)}</b>${progress}</div>
    <div class="fd-controls"><nav aria-label="Задачи маршрута">${route}</nav>${alt}</div>${list}</div>
    </section>`
}
export { room_field }
