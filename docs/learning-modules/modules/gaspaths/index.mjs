// All pressures are absolute kPa, volumes L and energies J.
export function initialState() {
  return { page: 0, p: 200, v: 2, pressureFirst: true, back: false,
    gap: false, compared: false, clockwise: true, cycled: false,
    measured: false, identified: false, solved: false }
}

export function rectangle({ p, v, pressureFirst, back, clockwise }) {
  if (![200, 250, 300].includes(p) || ![2, 2.5, 3].includes(v))
    throw new RangeError('Choose a listed endpoint.')
  const start = [1, 100], end = [v, p], high = [1, p], low = [v, 100]
  const [a, b] = back ? [end, start] : [start, end]
  const route = first => {
    const middle = first ? [a[0], b[1]] : [b[0], a[1]]
    const dv = b[0] - a[0]
    return { points: [a, middle, b], dv, pressure: middle[1], work: middle[1] * dv }
  }
  const main = route(pressureFirst), other = route(!pressureFirst)
  const loop = [start, high, end, low, start]
  if (!clockwise) loop.reverse()
  const width = (clockwise ? 1 : -1) * (v - 1)
  return { main, other, difference: main.work - other.work,
    du: 1.5 * (b[0] * b[1] - a[0] * a[1]),
    loop, upper: p * width, lower: -100 * width, net: (p - 100) * width }
}

export function readNumber(raw) {
  if (typeof raw !== 'string') return null
  const s = raw.trim().replace('−', '-')
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s) || s.length > 16) return null
  return Number(s.replace(',', '.'))
}

export function evaluate(s, answers) {
  const { main, net, upper, lower } = rectangle(s)
  if (s.page === 0) {
    if (answers.choice === 'work') return { ok: true, key: 'compared' }
    return { ok: false, hint: answers.choice === 'same' ?
      'Compare the heights of the horizontal legs. At which pressure does the volume change on each route?' :
      'Both routes begin and end at the same two states. Which quantity can you find using only the two endpoint values of pV?' }
  }
  if (s.page === 2 && !s.measured) {
    return answers.choice === 'pressure' ? { ok: true, key: 'measured' } :
      { ok: false, hint: 'Both pistons stop at 2 L. Which reading separates the two endpoints vertically?' }
  }
  const target = s.page === 1 ? { w: net, u: 0 } :
    s.page === 2 ? { u: 0 } : { p: 180, w: -180, u: -45 }
  const hints = s.page === 1 ? {
    w: `Combine both horizontal legs. Expansion contributes positive work, compression negative work. The larger pressure is on the ${upper > 0 ? 'expansion' : 'compression'} leg.`,
    u: 'One lap ends at the starting state. Compare final pV with initial pV.'
  } : s.page === 2 ? { u: 'Compare 100 × 2 with 200 × 1 before multiplying the difference by 3/2.' } : {
    p: 'At fixed volume, p/T stays constant. Use the ratio of absolute temperatures.',
    w: 'Only the piston stroke does work. Use the new pressure and final volume minus initial volume.',
    u: 'Use both stages together. Subtract the starting pV from the final pV, then multiply by 3/2.'
  }
  for (const [field, expected] of Object.entries(target)) {
    const value = readNumber(answers[field])
    if (value === null) return { ok: false, field, hint: 'Enter a number without units. Use a point or comma for decimals and type 0 for zero.' }
    if (value !== expected) return { ok: false, field, hint: hints[field] }
  }
  return { ok: true, key: ['compared', 'cycled', 'identified', 'solved'][s.page] }
}

function signed(n) {
  return (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n)
}

function shade(x, top, width, height, work, show) {
  // Clip diagonal strokes analytically to the exact integration limits.
  let strokes = ''
  for (let d = 10; d < width + height; d += 10) {
    const x1 = Math.max(0, d - height), x2 = Math.min(d, width)
    const y = t => work > 0 ? d - t : height - d + t
    strokes += `M${x1} ${y(x1)} L${x2} ${y(x2)} `
  }
  const cx = width / 2, cy = height / 2
  return `<g transform="translate(${x} ${top})" class="gp-fill ${work < 0 ? 'gp-minus' : 'gp-plus'}">
    <rect width="${width}" height="${height}" fill="currentColor" opacity=".19"/>
    <path d="${strokes}" stroke="currentColor" opacity=".38"/>
    <rect x="${cx - 46}" y="${cy - 14}" width="92" height="28" rx="8" fill="#102337"/>
    <text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="currentColor">${show ? signed(work) + ' J' : 'W = ?'}</text>
  </g>`
}

function trace(points, dashed = false) {
  const line = `<polyline points="${points.map(pair => pair.join(',')).join(' ')}" fill="none"
    stroke="currentColor" stroke-width="${dashed ? 3 : 4}" ${dashed ? 'stroke-dasharray="7 6"' : ''}/>`
  return line + points.slice(1).map(([x, y], i) => {
    const [u, v] = points[i]
    const angle = Math.atan2(y - v, x - u) * 180 / Math.PI
    return `<path transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${angle})" d="M-7 -7 L8 0 L-7 7 Z" fill="currentColor"/>`
  }).join('')
}

export function diagram(s) {
  const mystery = s.page === 2, cycle = s.page === 1
  const r = rectangle(s)
  const p = mystery ? 200 : s.p, v = mystery ? 2 : s.v
  const X = n => 52 + 300 * n / v, Y = n => 238 - 174 * n / p
  const xy = ([vol, pressure]) => [X(vol), Y(pressure)]
  const left = X(1), right = X(v), top = Y(p), bottom = Y(100)
  const label = (x,y,t,align='middle') => `<text x="${x}" y="${y}" text-anchor="${align}">${t}</text>`
  const dot = (x,y) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="#102337" stroke-width="2"/>`
  let fill = '', paths = '', key = '', alt = ''
  if (mystery) {
    const curve = Array.from({length: 81}, (_,i) => xy([1+i/80, 200/(1+i/80)]))
    paths = `<g class="gp-other">${trace([[left,top],[right,top]], true)}</g>
      <polyline class="gp-main" points="${curve.map(pair => pair.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="4"/>
      ${dot(left,top)}${dot(right,top)}${dot(right,bottom)}
      ${label(left,top-14,'Start')}${label(right-2,top-14,'Fixed p','end')}${label(right+1,bottom+26,'Fixed T','end')}`
    key = 'Solid curve · fixed temperature. Dashed line · fixed pressure.'
    alt = 'Both expand from 1 L at 200 kPa to 2 L. Pressure falls on the curve and stays at 200 kPa on the straight path.'
  } else {
    if (cycle || (s.compared && s.gap)) {
      fill = shade(left,top,right-left,bottom-top,cycle ? r.net : r.difference,!cycle || s.cycled)
    } else if (s.compared) {
      const y = Y(r.main.pressure)
      fill = shade(left,y,right-left,Y(0)-y,r.main.work,true)
    }
    if (cycle) {
      paths = `<g class="gp-main">${trace(r.loop.map(xy))}</g>`
      if (s.cycled) paths += label((left+right)/2,top-14,signed(r.upper)+' J') +
        label((left+right)/2,bottom+26,signed(r.lower)+' J')
      key = `${s.clockwise ? 'Clockwise' : 'Counterclockwise'} · hatched area gives net work per lap.`
      alt = `Start at A. Expand at ${s.clockwise ? p : 100} kPa and compress at ${s.clockwise ? 100 : p} kPa. Return to A.`
    } else {
      paths = `<g class="gp-other">${trace(r.other.points.map(xy),true)}</g>
        <g class="gp-main">${trace(r.main.points.map(xy))}</g>`
      key = 'Solid · chosen order. Dashed · swapped order.' +
        (s.compared ? s.gap ? ' Shading shows solid minus dashed work.' : ' Shading shows work on the solid route.' : '')
      alt = `${s.back ? 'B to A' : 'A to B'}. Volume changes at ${r.main.pressure} kPa on the solid path and ${r.other.pressure} kPa on the dashed path.`
    }
    paths += dot(left,bottom) + dot(right,top) + label(left-12,bottom+6,'A','end') + label(right+12,top+6,'B','start')
  }
  return `<figure><svg viewBox="0 0 400 286" role="img" aria-label="${alt}">
    <g class="gp-grid">${Array.from({ length: 5 }, (_,i) => `<path d="M52 ${64+34.8*i}H380 M${112+60*i} 35V238"/>`).join('')}</g>
    <path class="gp-guide" d="M52 ${top}H${right}V238 M52 ${bottom}H${right} M${left} 64V238"/>
    ${fill}
    <path class="gp-axis" d="M47 40L52 32L57 40 M52 32V238H384 M376 233L384 238L376 243"/>
    ${label(16,21,'p (kPa absolute)','start')}${label(383,281,'V (L)','end')}
    ${label(42,244,'0','end')}${label(42,bottom+5,100,'end')}${label(42,top+5,p,'end')}
    ${label(left,260,1)}${label(right,260,v)}
    ${paths}
  </svg><figcaption>${key}</figcaption></figure>`
}


export async function mount(root,ctx){
 let s=initialState()
 function draw(note=''){
 const nums=(...keys)=>keys.map(k=>`<label>${{p:'Final pressure (kPa)',w:'Work by gas (J)',u:'Change in internal energy (J)'}[k]} <input name="${k}" inputmode="decimal"></label>`).join('')
 const toggle=(key,name)=>`<button data-key="${key}">${name}</button>`
 const pick=(key,options)=>`<label>${key==='p'?'End pressure (kPa)':'End volume (L)'} <select name="${key}">${options.map(n=>`<option ${n===s[key]?'selected':''}>${n}</option>`).join('')}</select></label>`
 const choose=(key,name)=>`<button data-answer="${key}">${name}</button>`
 const r=rectangle(s)
 root.innerHTML=`<h3>${['Same endpoints','One complete cycle','One missing measurement','A new compression'][s.page]}</h3><p>Fixed monatomic ideal gas. Quasistatic steps. Work by gas = ∫p dV. 1 kPa·L = 1 J. ΔU = 1.5 Δ(pV).</p>`+
 (s.page<2?pick('p',[200,250,300])+pick('v',[2,2.5,3]):'')+
 (s.page===0?toggle('pressureFirst','Swap step order')+toggle('back','Reverse journey')+toggle('gap','Toggle area difference'):s.page===1?toggle('clockwise','Reverse cycle'):'')+
 (s.page<3?diagram(s):'')+
 [s.compared?`<p>Solid ${r.main.work} J · dashed ${r.other.work} J · both have ΔU = ${r.du} J</p>`:'<p>Which depends on the route?</p>'+choose('work','Work')+choose('energy','Internal energy change')+choose('same','Neither'),
 nums('w','u'),s.measured?'<p>The reading is 100 kPa at 2 L. Find ΔU from the start.</p>'+nums('u'):'<p>Which endpoint measurement distinguishes these routes?</p>'+choose('pressure','Pressure')+choose('volume','Volume'),
 '<p>Start at 2 L, 105 kPa and 350 K. Heat at constant volume to 600 K. Then compress at constant pressure to 1 L. Calculate totals.</p>'+nums('p','w','u')][s.page]+
 (s[['compared','cycled','identified','solved'][s.page]]?toggle('next',s.page===3?'Restart':'Continue'):s.page===0||s.page===2&&!s.measured?'':toggle('check','Check'))+`<p role="status">${note}</p>`
 }
 root.onchange=e=>{if(e.target.tagName==='SELECT'){s[e.target.name]=Number(e.target.value);s.cycled=false;draw()}}
 root.onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 let k=b.dataset.key
 if(k==='next'){s=s.page===3?initialState():{...s,page:s.page+1};draw();return}
 if(k&&k!=='check'){s[k]=!s[k];s.cycled=false;draw();return}
 let a=evaluate(s,{choice:b.dataset.answer,...Object.fromEntries(Array.from(root.querySelectorAll('input'),i=>[i.name,i.value]))})
 if(!a.ok){root.querySelector('[role=status]').textContent=a.hint;return}
 s[a.key]=true;draw(a.key==='measured'?'Pressure reveals the route.':s.page===1?`Net work ${rectangle(s).net} J. ΔU = 0.`:s.page===3?'Correct. Work is −180 J and ΔU is −45 J.':'Correct.')
 }
 draw();return ()=>{root.onchange=root.onclick=null}
}
