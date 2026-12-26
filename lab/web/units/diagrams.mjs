const ink='var(--text)', blue='var(--accent)', soft='var(--accent-soft)'
const paper='var(--field)', edge='var(--text-2)', none='none'

export function draw(p, put) {
  function line(x1,y1,x2,y2,stroke=ink,width=2) {
    put('line',{x1,y1,x2,y2,stroke,'stroke-width':width})
  }
  function rect(x,y,width,height,fill,stroke=none,rx=0) {
    put('rect',{x,y,width,height,fill,stroke,rx,'stroke-width':2})
  }
  function path(d,stroke=ink,fill=none,width=2) {
    put('path',{d,fill,stroke,'stroke-width':width,'stroke-linejoin':'round'})
  }
  function label(x,y,text,fill=ink,size=18) {
    put('text',{x,y,fill,'font-size':size,'text-anchor':'middle','font-weight':700},String(text))
  }
  function coil(start,end,y) {
    let d='M'+start+' '+y
    for(let i=1;i<20;i++) d+=' L'+(start+(end-start)*i/20)+' '+(y+(i%2?10:-10))
    path(d+' L'+end+' '+y,edge,none,2.4)
  }
  if(p.kind==='force') {
    const x=42+p.pointer*9
    path('M23 125 H14 A10 10 0 1 1 14 105 H23 M321 125 H340 Q355 125 355 112 Q355 101 343 101',edge,none,3)
    rect(19,38,311,146,paper,edge,13)
    rect(31,130,287,40,soft,none,7)
    line(42,112,312,112)
    for(let i=0;i<=30;i++) {
      const t=42+i*9
      line(t,112,t,i%10===0?78:i%5===0?87:96,ink,i%10?1.4:2.5)
      if(i%10===0) label(t,68,p.labels[i/10])
    }
    label(177,26,'Сила, Н',edge,16)
    coil(40,x,150)
    line(x,150,318,150,edge,4)
    rect(x-4,128,8,43,blue)
    path('M'+x+' 112 l-10 18 h20 z',none,blue)
    line(x,171,x,196,blue)
    label(Math.min(296,x),218,'Указатель',blue,16)
  } else if(p.kind==='ruler') {
    rect(10,110,340,81,paper,edge,6)
    for(let i=0;i<=50;i++) {
      const x=30+i*6
      line(x,110,x,i%10===0?151:i%5===0?141:130,ink,i%10?1.2:2)
      if(i%10===0) label(x,177,i/10)
    }
    const a=30+p.left*6, b=30+p.right*6
    rect(a,65,b-a,25,blue)
    for(const x of [a,b]) {
      line(x,90,x,110,blue)
      label(x,54,x===a?'А':'Б',blue)
    }
    label(180,216,'см',edge)
  } else if(p.kind==='temp') {
    const y=188-p.pointer*10
    rect(115,12,30,198,paper,edge,15)
    put('circle',{cx:130,cy:205,r:19,fill:paper,stroke:edge,'stroke-width':2})
    rect(123,y,14,205-y,blue)
    put('circle',{cx:130,cy:205,r:13,fill:blue})
    for(let i=0;i<=16;i++) {
      const t=188-i*10
      line(150,t,i%4?165:181,t,ink,i%4?1.5:2.4)
      if(i%4===0) label(206,t+6,p.labels[i/4])
    }
    label(269,34,'°C',edge,20)
    line(79,y,121,y,blue)
    path('M120 '+y+' l-11 -6 v12 z',none,blue)
  } else if(p.kind==='spring') {
    line(32,34,32,200,ink,4)
    for(const [i,length] of [p.start,p.end].entries()) {
      const y=78+92*i, end=32+1.4*length
      coil(32,end,y)
      line(end,y-14,end,y+14,blue,3)
      label(88,y-29,i?'С нагрузкой':'Без нагрузки',edge,15)
      label(end-8,y+34,p.labels[i],blue)
    }
  } else {
    if(p.kind==='move') {
      path('M35 116 H327 l-12 -7 M327 116 l-12 7',edge)
      label(338,110,'x')
      const a=p.value<0?274:86, b=360-a
      line(a,106,a,126)
      line(a,90,b,90,blue,4)
      path('M'+b+' 90 l'+(p.value<0?'15':'-15')+' -9 v18 z',none,blue)
      label(a,148,'Старт',edge,16)
      label(b,148,'Финиш',edge,16)
    } else if(p.kind==='mass') {
      rect(78,103,204,71,paper,edge,9)
      rect(70,90,220,12,edge,none,5)
      rect(144,31,72,59,soft,blue,5)
      rect(92,115,176,46,soft,blue,5)
      label(180,147,p.given,blue,26)
      return
    } else {
      rect(99,64,126,87,soft,blue)
      if(p.kind==='volume') {
        path('M99 64 L143 34 H269 L225 64 Z',blue,paper)
        path('M225 64 L269 34 V121 L225 151 Z',blue,soft)
      } else {
        for(let i=1;i<6;i++) line(99+i*21,64,99+i*21,151,blue,1)
        for(let i=1;i<4;i++) line(99,64+i*21.75,225,64+i*21.75,blue,1)
      }
    }
    label(180,203,p.given,blue,26)
  }
}

export function diagram(item, id) {
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 360 236')
  svg.setAttribute('role','img')
  svg.setAttribute('aria-label',item.question)
  svg.setAttribute('aria-describedby',id)
  draw(item.picture,(name,attrs,text)=>{
    const part=document.createElementNS(ns,name)
    for(const [key,val] of Object.entries(attrs)) part.setAttribute(key,val)
    if(text!==undefined) part.textContent=text
    svg.append(part)
  })
  return svg
}
