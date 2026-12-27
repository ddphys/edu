// All pressures are absolute kPa, volumes L and energies J.
export function initialState() {
  return { page: 0, p: 200, v: 2, pressureFirst: true, back: false,
    gap: false, compared: false, clockwise: true, cycled: false,
    measured: false, identified: false, solved: false }
}

export function rectangle({ p, v, pressureFirst, back, clockwise }) {
  if (![200, 250, 300].includes(p) || ![2, 2.5, 3].includes(v))
    throw new RangeError('Выбери конечное состояние из списка.')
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
      'Сравни высоту горизонтальных участков. При каком давлении меняется объём в каждом процессе?' :
      'Начальное и конечное состояния совпадают у обоих процессов. Какую величину можно найти, зная только значения pV в этих точках?' }
  }
  if (s.page === 2 && !s.measured) {
    return answers.choice === 'pressure' ? { ok: true, key: 'measured' } :
      { ok: false, hint: 'В обоих случаях конечный объём равен 2 л. Какая величина различается в конечных точках по вертикали?' }
  }
  const target = s.page === 1 ? { w: net, u: 0 } :
    s.page === 2 ? { u: 0 } : { p: 180, w: -180, u: -45 }
  const hints = s.page === 1 ? {
    w: `Сложи работы на горизонтальных участках. При расширении работа газа положительна, при сжатии отрицательна. Давление выше при ${upper > 0 ? 'расширении' : 'сжатии'}.`,
    u: 'За цикл газ возвращается в исходное состояние. Сравни конечное и начальное значения pV.'
  } : s.page === 2 ? { u: 'Сравни 100 × 2 и 200 × 1, затем умножь разность на 3/2.' } : {
    p: 'При постоянном объёме p/T не меняется. Используй отношение абсолютных температур.',
    w: 'Газ совершает работу только при движении поршня. Умножь новое давление на разность конечного и начального объёмов.',
    u: 'Учти оба этапа. Вычти начальное значение pV из конечного и умножь разность на 3/2.'
  }
  for (const [field, expected] of Object.entries(target)) {
    const value = readNumber(answers[field])
    if (value === null) return { ok: false, field, hint: 'Введи число без единиц измерения. Дробную часть отдели точкой или запятой. Для нуля введи 0.' }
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
    <text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="currentColor">${show ? signed(work) + ' Дж' : 'W = ?'}</text>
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
      ${label(left,top-14,'Начало')}${label(right-2,top-14,'p = const','end')}${label(right+1,bottom+26,'T = const','end')}`
    key = 'Сплошная кривая — постоянная температура. Пунктир — постоянное давление.'
    alt = 'Газ расширяется от 1 до 2 л. Начальное давление 200 кПа. На кривой давление падает, на прямой остаётся равным 200 кПа.'
  } else {
    if (cycle || (s.compared && s.gap)) {
      fill = shade(left,top,right-left,bottom-top,cycle ? r.net : r.difference,!cycle || s.cycled)
    } else if (s.compared) {
      const y = Y(r.main.pressure)
      fill = shade(left,y,right-left,Y(0)-y,r.main.work,true)
    }
    if (cycle) {
      paths = `<g class="gp-main">${trace(r.loop.map(xy))}</g>`
      if (s.cycled) paths += label((left+right)/2,top-14,signed(r.upper)+' Дж') +
        label((left+right)/2,bottom+26,signed(r.lower)+' Дж')
      key = `${s.clockwise ? 'По часовой стрелке' : 'Против часовой стрелки'}. Площадь штриховки равна модулю работы за цикл.`
      alt = `Из точки A. Расширение при ${s.clockwise ? p : 100} кПа, сжатие при ${s.clockwise ? 100 : p} кПа. Возврат в A.`
    } else {
      paths = `<g class="gp-other">${trace(r.other.points.map(xy),true)}</g>
        <g class="gp-main">${trace(r.main.points.map(xy))}</g>`
      key = 'Сплошная линия — выбранный порядок этапов. Пунктир — обратный порядок.' +
        (s.compared ? s.gap ? ' Штриховка показывает разность работ на сплошной и пунктирной линиях.' : ' Штриховка показывает работу газа на пути, отмеченном сплошной линией.' : '')
      alt = `${s.back ? 'Из B в A' : 'Из A в B'}. Объём меняется при ${r.main.pressure} кПа на сплошной линии и при ${r.other.pressure} кПа на пунктирной.`
    }
    paths += dot(left,bottom) + dot(right,top) + label(left-12,bottom+6,'A','end') + label(right+12,top+6,'B','start')
  }
  return `<figure><svg viewBox="0 0 400 286" role="img" aria-label="${alt}">
    <g class="gp-grid">${Array.from({ length: 5 }, (_,i) => `<path d="M52 ${64+34.8*i}H380 M${112+60*i} 35V238"/>`).join('')}</g>
    <path class="gp-guide" d="M52 ${top}H${right}V238 M52 ${bottom}H${right} M${left} 64V238"/>
    ${fill}
    <path class="gp-axis" d="M47 40L52 32L57 40 M52 32V238H384 M376 233L384 238L376 243"/>
    ${label(16,21,'p (абс.), кПа','start')}${label(383,281,'V, л','end')}
    ${label(42,244,'0','end')}${label(42,bottom+5,100,'end')}${label(42,top+5,p,'end')}
    ${label(left,260,1)}${label(right,260,v)}
    ${paths}
  </svg><figcaption>${key}</figcaption></figure>`
}


export async function mount(root,ctx){
 let s=initialState()
 function draw(note=''){
 const nums=(...keys)=>keys.map(k=>`<label>${{p:'Конечное давление (кПа)',w:'Работа газа (Дж)',u:'Изменение внутренней энергии (Дж)'}[k]} <input name="${k}" inputmode="decimal"></label>`).join('')
 const toggle=(key,name)=>`<button data-key="${key}">${name}</button>`
 const pick=(key,options)=>`<label>${key==='p'?'Давление в B (кПа)':'Объём в B (л)'} <select name="${key}">${options.map(n=>`<option ${n===s[key]?'selected':''}>${n}</option>`).join('')}</select></label>`
 const choose=(key,name)=>`<button data-answer="${key}">${name}</button>`
 const r=rectangle(s)
 root.innerHTML=`<h3>${['Два пути между одними и теми же состояниями','Один полный цикл','Какого измерения не хватает?','Новая задача на сжатие'][s.page]}</h3><p>Масса одноатомного идеального газа постоянна. Процессы квазистатические. Работа газа W = ∫p dV. 1 кПа·л = 1 Дж. ΔU = 1,5 Δ(pV).</p>`+
 (s.page<2?pick('p',[200,250,300])+pick('v',[2,2.5,3]):'')+
 (s.page===0?toggle('pressureFirst','Поменять этапы местами')+toggle('back','Обратить процесс')+toggle('gap','Показать или скрыть разность площадей'):s.page===1?toggle('clockwise','Обратить цикл'):'')+
 (s.page<3?diagram(s):'')+
 [s.compared?`<p>Работа газа по сплошной линии ${r.main.work} Дж, по пунктиру ${r.other.work} Дж. В обоих случаях ΔU = ${r.du} Дж</p>`:'<p>Что зависит от пути перехода?</p>'+choose('work','Работа газа')+choose('energy','Изменение внутренней энергии')+choose('same','Ни одна из величин'),
 nums('w','u'),s.measured?'<p>При объёме 2 л давление равно 100 кПа. Найди ΔU с начала процесса.</p>'+nums('u'):'<p>Что нужно измерить в конце, чтобы различить эти процессы?</p>'+choose('pressure','Давление')+choose('volume','Объём'),
 '<p>Вначале объём газа 2 л, давление 105 кПа, температура 350 К. Газ нагрели до 600 К при постоянном объёме, затем сжали до 1 л при постоянном давлении. Выполни расчёт для всего процесса.</p>'+nums('p','w','u')][s.page]+
 (s[['compared','cycled','identified','solved'][s.page]]?toggle('next',s.page===3?'Начать заново':'Далее'):s.page===0||s.page===2&&!s.measured?'':toggle('check','Проверить'))+`<p role="status">${note}</p>`
 }
 root.onchange=e=>{if(e.target.tagName==='SELECT'){s[e.target.name]=Number(e.target.value);s.cycled=false;draw()}}
 root.onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 let k=b.dataset.key
 if(k==='next'){s=s.page===3?initialState():{...s,page:s.page+1};draw();return}
 if(k&&k!=='check'){s[k]=!s[k];s.cycled=false;draw();return}
 let a=evaluate(s,{choice:b.dataset.answer,...Object.fromEntries(Array.from(root.querySelectorAll('input'),i=>[i.name,i.value]))})
 if(!a.ok){root.querySelector('[role=status]').textContent=a.hint;return}
 s[a.key]=true;draw(a.key==='measured'?'По давлению можно определить путь.':s.page===1?`Работа за цикл ${rectangle(s).net} Дж. ΔU = 0.`:s.page===3?'Верно. Работа газа равна −180 Дж, ΔU = −45 Дж.':'Верно.')
 }
 draw();return ()=>{root.onchange=root.onclick=null}
}
