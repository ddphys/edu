
// Each trace joins samples of two orthogonal oscillations. Previous phases leave a fading path.
;(()=>{
  const root=document.documentElement
  const frequencies=[[2,3],[3,4],[4,5],[5,6]]
  const rad = Math.PI/180
  const html = `<section class="scope-art" aria-label="Осциллограф. Фигуры Лиссажу">
    <div class="scope-top"><span>Фигуры Лиссажу</span><span>01   /   04</span></div>
    <canvas width="800" height="640" role="img" aria-label="След двух взаимно перпендикулярных колебаний"></canvas>
    <div class="scope-desk">
      <button class="scope-rate" type="button" aria-label="Изменить отношение частот" title="Изменить отношение частот">2 ∶ 3</button>
      <label>Фаза <input class="scope-phase" type="range" min="0" max="360" step="1" value="37" aria-label="Сдвиг фаз"><output>37°</output></label>
      <button class="scope-play" type="button" title="Изменять фазу" aria-label="Изменять фазу" aria-pressed="false">▶</button>
    </div></section>`
  function mount(el) {
    el.insertAdjacentHTML('beforeend',html)
    const section=el.lastElementChild
    const canvas=section.querySelector('canvas')
    const ctx=canvas.getContext('2d')
    const phase=section.querySelector('input')
    const toggle=section.querySelector('.scope-play')
    const rate=section.querySelector('.scope-rate')
    let current=0, frame=0, start=0, initial=0
    function draw(){
      const [x,y]=frequencies[current]
      const phi=Number(phase.value)*rad
      section.querySelector('output').textContent=phase.value+'°'
      section.querySelector('.scope-top span:last-child').textContent=`0${current+1}   /   04`
      const w=canvas.width,h=canvas.height
      ctx.clearRect(0,0,w,h)
      ctx.strokeStyle='#838998'
      ctx.lineWidth=1
      for(let i=0;i<2;i++){
        for(let a=-6;a<=6;a++){
          ctx.globalAlpha=a===0?.6:.2
          ctx.beginPath()
          if (i===0){ctx.moveTo(w/2+a*60,14);ctx.lineTo(w/2+a*60,h-14)}
          else{ctx.moveTo(24,h/2+a*49);ctx.lineTo(w-24,h/2+a*49)}
          ctx.stroke()
        }
      }
      ctx.save()
      ctx.translate(w/2,h/2)
      ctx.globalCompositeOperation='lighter'
      for(let j=40;j>=0;j--){
        const offset = j/40
        ctx.globalAlpha = j===0?1:.13+.33*Math.pow(1-offset,2)
        ctx.strokeStyle = j===0?'#f3ffbd':j%4===0?'#a9df58':'#758b41'
        ctx.lineWidth=j===0?3.5:1.45
        ctx.beginPath()
        for(let k=0;k<=740;k++){
          const t=Math.PI*2*k/740
          ctx.lineTo(355*Math.sin(x*t+phi-offset*.84),276*Math.sin(y*t))
        }
        ctx.stroke()
      }
      ctx.restore()
      ctx.globalAlpha=1
      ctx.fillStyle='#ff7251'
      ctx.beginPath()
      ctx.arc(w/2+355*Math.sin(phi),h/2,10,0,2*Math.PI)
      ctx.fill()
    }
    function pause(){
      cancelAnimationFrame(frame)
      frame=0
      toggle.innerText='▶'
      toggle.setAttribute('aria-pressed','false')
      toggle.setAttribute('aria-label','Изменять фазу')
      toggle.title='Изменять фазу'
    }
    function animate(now){
      if(!section.isConnected || !section.offsetWidth || document.hidden)return pause()
      const next = Math.round(initial+(now-start)/38)%360
      if(next!==Number(phase.value)){phase.value=next;draw()}
      frame=requestAnimationFrame(animate)
    }
    toggle.onclick=()=>{
      if(frame)return pause()
      start=performance.now()
      initial=Number(phase.value)
      toggle.innerText='Ⅱ'
      toggle.setAttribute('aria-pressed','true')
      toggle.setAttribute('aria-label','Пауза')
      toggle.title='Пауза'
      frame=requestAnimationFrame(animate)
    }
    rate.onclick=()=>{
      current=(current+1)%frequencies.length
      rate.textContent=frequencies[current].join(' ∶ ')
      draw()
    }
    phase.oninput=()=>{pause();draw()}
    draw()
  }
  function update(){
    for(const el of document.querySelectorAll('.gate-poster,html[data-look="scope"] .studenthome .heroart')){
      if(!el.querySelector('.scope-art'))mount(el)
    }
  }
  const observer = new MutationObserver(mutations=>{
    if(mutations.some(m=>m.target===root || m.target.id==='app'))update()
  })
  observer.observe(root,{attributes:true,attributeFilter:['data-look']})
  observer.observe(document.getElementById('app'),{childList:true})
  update()
})()
