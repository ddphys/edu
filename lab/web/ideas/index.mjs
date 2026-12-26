function el(tag,text,cls){
  const n=document.createElement(tag)
  if(text)n.textContent=text
  if(cls)n.className=cls
  return n
}
function button(text,fn,cls){
  const b=el('button',text,cls)
  b.onclick=async()=>{b.disabled=true;try{await fn()}finally{b.disabled=false}}
  return b
}
export function mount(root,ctx){
  const ideas=ctx.sections.filter(s=>s.slug!=='ideas')
  let only=false,index=Math.max(0,ideas.findIndex(s=>s.slug===ctx.previous))
  async function mark(s,value){
    try{
      await ctx.mark(s.slug,value)
      render()
      const selected=root.querySelector('.ideas-controls button[aria-pressed=true]')
      const fallback=root.querySelector('.ideas-controls button[aria-pressed],.ideas-head button')
      const target=selected??fallback
      target?.focus({preventScroll:true})
    }catch(e){ctx.toast(e.message)}
  }
  function download(){
    const data=ideas.filter(s=>ctx.picks[s.slug]).map(({slug,name})=>({slug,name,preference:ctx.picks[slug]}))
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
    const link=el('a');link.href=URL.createObjectURL(blob);link.download='DDFizz-selection.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  function render(){
    const shortlist=ideas.filter(s=>ctx.picks[s.slug])
    const list=only?shortlist:ideas
    if(index>=list.length)index=0
    root.replaceChildren()
    const header=el('div',null,'ideas-head')
    header.append(el('strong','В подборке '+shortlist.length+' из '+ideas.length),
      button(only?'Все модули':'Только выбранные',()=>{only=!only;index=0;render()}))
    if(shortlist.length)header.append(button('Скачать выбор',download))
    root.append(header)
    if(!list.length){root.append(el('p','В подборке пока пусто. Вернитесь ко всем модулям, чтобы отметить понравившиеся.'));return}
    const s=list[index],choice=ctx.picks[s.slug]
    function moveTo(i,selector){
      index=i
      render()
      root.querySelector(selector)?.focus({preventScroll:true})
      root.scrollIntoView({block:'start'})
    }
    const hero=el('article',null,'pitch')
    hero.append(el('small',s.group+'   /   '+(index+1)+' из '+list.length),el('h2',s.name),el('p',s.detail))
    const nav=el('div',null,'ideas-controls')
    nav.append(button('Открыть модуль',async()=>{try{await ctx.visit(s.slug)}catch(e){ctx.toast(e.message)}}),
      button('Назад',()=>moveTo((index+list.length-1)%list.length,'.pitch button:nth-child(2)')),
      button('Дальше',()=>moveTo((index+1)%list.length,'.pitch button:nth-child(3)')))
    hero.append(nav);root.append(hero)
    const choices=el('div',null,'ideas-controls')
    choices.append(el('strong','Оставить'))
    for(const v of ['Весь модуль',...s.variants]){
      const value=v==='Весь модуль'?'main':v
      const b=button(v,()=>mark(s,choice===value?'':value),choice===value?'primary':'')
      b.setAttribute('aria-pressed',String(choice===value));choices.append(b)
    }
    if(choice)choices.append(button('Убрать из подборки',()=>mark(s,'')))
    root.append(choices)
    const grid=el('div',null,'idea-index')
    for(const [i,t] of list.entries()){
      const b=button(null,()=>moveTo(i,'.pitch button'))
      b.append(el('small',String(i+1).padStart(2,'0')),el('span',t.name),el('span',ctx.picks[t.slug]?'★':'↗'))
      if(i===index)b.setAttribute('aria-current','true')
      grid.append(b)
    }
    root.append(grid)
  }
  render()
}
