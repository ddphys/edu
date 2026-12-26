const ns = 'http://www.w3.org/2000/svg'
function element(tag, attributes, text) {
  const node = document.createElementNS(ns,tag)
  for (const [k,v] of Object.entries(attributes)) node.setAttribute(k,v)
  if (text) node.textContent = text
  return node
}

export function diagram(c, focus, description) {
  const svg = element('svg',{viewBox:'0 0 400 240',role:'img','aria-label':description})
  const path = (d,cls = 'wire') => svg.append(element('path',{d,class:cls}))
  const label = (x,y,text,cls = '') => svg.append(element('text',{x,y,class:cls},text))
  const dot = (cx,cy) => svg.append(element('circle',{cx,cy,r:4,class:'joint'}))
  function meter(cx,cy,symbol) {
    svg.append(element('circle',{cx,cy,r:18,class:'instrument'}))
    label(cx,cy+6,symbol,'ink')
  }
  function resistor(x,y,n) {
    const key = 'r'+n
    const selected = focus.includes('i'+n) || focus.includes('u'+n)
    svg.append(element('rect',{x:x-60,y:y-18,width:120,height:36,rx:4,
      class:selected ? 'part selected' : 'part'}))
    label(x,y+6,(n === 1 ? 'R₁' : 'R₂')+'  ·  '+(c[key] ?? '—')+' Ом',selected ? 'ink' : '')
  }
  const parallel = c.scheme === 'parallel'
  // Positive plate on the left. Conventional current runs clockwise.
  path('M191 194 H24 V47 H376 V194 H209 M191 173 V215 M209 183 V205')
  label(174,184,'+','ink')
  label(226,184,'−')
  label(200,234,'U = '+String(c.u ?? '—').replace('.',',')+' В')
  path('M16 102 L24 87 L32 102 Z','arrow')
  label(51,99,'I','ink')
  if (focus.includes('i')) meter(24,144,'A')
  if (parallel) {
    path('M76 47 V139 H324 V47')
    dot(76,47); dot(324,47)
    for (const n of [1,2]) {
      const y = n === 1 ? 47 : 139
      resistor(218,y,n)
      label(117,y-25,n === 1 ? 'I₁' : 'I₂')
      if (focus.includes('i'+n)) meter(117,y,'A')
      else path('M110 '+(y-8)+' l15 8 -15 8 Z','arrow')
    }
    if (focus.some(k => k.startsWith('u'))) {
      path('M76 93 H324','probe')
      dot(76,93); dot(324,93)
      meter(218,93,'V')
    }
  } else {
    resistor(110,47,1); resistor(290,47,2)
    if (focus.includes('i1') || focus.includes('i2')) {
      meter(200,47,'A')
      label(200,95,'I₁ = I₂')
    }
    for (const n of [1,2]) {
      if (!focus.includes('u'+n)) continue
      const x = n === 1 ? 110 : 290
      path('M'+(x-72)+' 47 V117 H'+(x+72)+' V47','probe')
      dot(x-72,47); dot(x+72,47)
      meter(x,117,'V')
      label(x,158,n === 1 ? 'U₁' : 'U₂','ink')
    }
    if (focus.length === 1 && focus[0] === 'i') {
      path('M192 39 l16 8 -16 8 Z','arrow')
      label(200,100,'I = I₁ = I₂','ink')
    }
  }
  return svg
}
