// The edition and item number travel together. Never reassign a printed code.
const items = [
  {
    code: 'F1-24', topic: 'Bench', title: 'Ящик с инструментами',
    scene: 'Ящик с инструментами массой 2,4 кг покоится на горизонтальном столе.',
    task: 'Нарисуй и подпиши обе силы, действующие на ящик. С какой силой стол давит на ящик снизу?',
    rule: 'Ящик покоится, поэтому вертикальные силы уравновешивают друг друга.',
    setup: 'Сила реакции опоры = сила тяжести = 2,4 × 10 Н.',
    answer: 'Нарисуй две равные по длине стрелки от ящика. Сила тяжести 24 Н направлена вниз, сила реакции опоры 24 Н — вверх.',
    change: 'Стол убрали',
    question: 'Ящик теряет контакт со столом. Какая сила сразу перестаёт действовать на ящик?',
    choices: [
      ['Сила тяжести', 'Земля притягивает ящик и во время падения. Для какой силы нужен контакт?'],
      ['Сила реакции опоры', 'Стол давит на ящик лишь при контакте. Сила тяжести по-прежнему направлена вниз.'],
      ['Обе силы', 'У свободного падения есть причина. Земля по-прежнему притягивает ящик.']
    ],
    right: 1,
    transfer: 'На весах лежит посылка массой 3 кг. Шнур тянет её вертикально вверх с силой 12 Н. Посылка неподвижна. С какой силой весы давят на неё снизу?',
    label: 'Сила реакции опоры', unit: 'Н', value: 18,
    hint: 'Посылку поддерживают шнур и весы. Вычти из силы тяжести силу натяжения шнура.',
    solution: 'Две силы, направленные вверх, уравновешивают силу тяжести. Сила реакции опоры равна 3 × 10 Н − 12 Н = 18 Н.'
  },
  {
    code: 'F1-57', topic: 'Cart', title: 'Испытательная трасса',
    scene: 'Тележка массой 4 кг катится вправо. Сила тяги 18 Н направлена вправо, а сила трения 6 Н — влево.',
    task: 'Найди равнодействующую горизонтальных сил и ускорение. Укажи направление каждой величины.',
    rule: 'Силы направлены противоположно. Из большего модуля вычти меньший. Чтобы найти ускорение, раздели равнодействующую на массу.',
    setup: 'Считай направление вправо положительным. Равнодействующая равна (18 − 6) Н. Раздели её на 4 кг.',
    answer: 'Равнодействующая 12 Н направлена вправо. Ускорение 12 Н ÷ 4 кг = 3 м/с² тоже направлено вправо.',
    change: 'Трос оборвался',
    question: 'Тележка катится вправо. Трос обрывается, и тяга исчезает. Сила трения 6 Н по-прежнему направлена влево. Что произойдёт сразу после обрыва?',
    choices: [
      ['Тележка сразу поедет влево.', 'Даже при ускорении влево тележке нужно время, чтобы остановиться и поехать обратно.'],
      ['Скорость останется постоянной.', 'Трение по-прежнему действует. Какая сила его уравновешивает?'],
      ['Тележка продолжит ехать вправо и замедлится.', 'Равнодействующая направлена влево, а скорость пока направлена вправо. Тележка замедляется.']
    ],
    right: 2,
    transfer: 'Санки массой 2,5 кг движутся влево с ускорением 3 м/с² против силы трения 4 Н. По горизонтали действуют только сила трения и сила натяжения горизонтальной верёвки. Найди силу натяжения.',
    label: 'Сила натяжения', unit: 'Н', value: 11.5,
    hint: 'Произведение массы и ускорения даёт равнодействующую. Верёвка должна ещё и преодолеть трение.',
    solution: 'Равнодействующая 2,5 кг × 3 м/с² = 7,5 Н направлена влево. Сила натяжения равна 7,5 Н + 4 Н = 11,5 Н.'
  },
  {
    code: 'F1-83', topic: 'Pulley', title: 'Подвижный блок',
    scene: 'На подвижном блоке неподвижно висит груз массой 6 кг. Блок снизу огибает одна верёвка. Обе её ветви вертикальны. Левый конец закреплён.',
    task: 'Рассмотри блок с грузом как одно тело. Нарисуй две силы, с которыми на него действует верёвка. Найди натяжение каждой ветви.',
    rule: 'У идеальной верёвки натяжение везде одинаково. Груз поддерживают обе ветви.',
    setup: 'Удвоенная сила натяжения = 6 × 10 Н.',
    answer: 'Нарисуй по стрелке вверх для каждой ветви. Натяжение каждой равно 60 Н ÷ 2 = 30 Н. Сила тяжести направлена вниз.',
    change: 'Высота подъёма',
    question: 'Потяни свободный конец вверх на 20 см. Обе ветви остаются натянутыми и вертикальными. На сколько поднимется груз?',
    choices: [
      ['10 см', 'При подъёме груза обе опорные части верёвки укорачиваются поровну. Вместе они должны компенсировать вытянутые 20 см.'],
      ['20 см', 'Если бы груз поднялся на 20 см, обе опорные части верёвки суммарно укоротились бы на 40 см.'],
      ['40 см', 'Перемещение конца распределяется между двумя ветвями. Попробуй разделить расстояние.']
    ],
    right: 0,
    transfer: 'Платформа массой 7 кг поднимается. Два отдельных троса тянут её вертикально вверх с силой 35 Н каждый. Чему равен модуль ускорения платформы?',
    label: 'Ускорение', unit: 'м/с²', value: 0,
    hint: 'Сравни сумму сил натяжения с силой тяжести. Движение возможно и без ускорения.',
    solution: 'Вверх действует сила 2 × 35 Н = 70 Н. Сила тяжести равна 7 × 10 Н = 70 Н. Равнодействующая равна нулю, поэтому платформа поднимается с ускорением 0 м/с².'
  }
]

const assumptions = 'Прими g = 10 м/с². Пренебреги сопротивлением воздуха. Верёвки невесомы и нерастяжимы. Блок невесом, трения в нём нет.'
const byCode = code => items.find(item => item.code === code)

export function lookup(raw) {
  const match = /^f1[- ]?([0-9]{2})$/i.exec(String(raw ?? '').trim())
  return match && byCode('F1-' + match[1])?.code || null
}

export function newSheet() {
  return { codes: items.map(item => item.code), guide: 'none', offline: false, key: false }
}

export function checkAnswer(code, step, raw) {
  const item = byCode(code)
  if (!item || !['change', 'transfer'].includes(step)) return { ok: false, message: 'Сначала открой задачу по верному коду.' }
  const input = String(raw ?? '').trim()
  if (step === 'change') {
    if (!/^[012]$/.test(input)) return { ok: false, message: 'Сначала выбери один прогноз.' }
    return { ok: Number(input) === item.right, message: item.choices[Number(input)][1] }
  }
  if (!input) return { ok: false, message: 'Введи число. Если ответ нулевой, введи 0.' }
  if (!/^(?:[0-9]{1,6}(?:[.,][0-9]{1,6})?|[.,][0-9]{1,6})$/.test(input)) {
    return { ok: false, message: 'Введи неотрицательное число без единиц измерения. До и после точки или запятой допускается не более шести цифр.' }
  }
  const ok = Number(input.replace(',', '.')) === item.value
  return { ok, message: ok ? item.solution : item.hint }
}

function diagram(item) {
  const art = {
    Bench: `<path d="M37 94V75H163V94M23 75H177" stroke-width="5"/>
      <path d="M82 34V24Q82 20 86 20H114Q118 20 118 24V34" stroke-width="5"/>
      <rect x="54" y="33" width="92" height="40" rx="6" fill="#4985f5"/>
      <path d="M54 46H146M65 47V72M135 47V72"/>
      <rect x="74" y="43" width="52" height="23" rx="4" fill="white"/>
      <text x="100" y="59">2,4 кг</text>`,
    Cart: `<path d="M10 87H190M13 93H46M152 93H162"/>
      <rect x="63" y="35" width="64" height="35" rx="7" fill="#72dcd4"/>
      <path d="M56 70H134" stroke-width="4"/>
      <circle cx="76" cy="78" r="8" fill="white"/><circle cx="114" cy="78" r="8" fill="white"/>
      <path d="M129 51H190L182 45M190 51L182 57" stroke="#154acf" stroke-width="4"/>
      <path d="M55 71H19L27 65M19 71L27 77" stroke="#a43912" stroke-width="4"/>
      <text x="95" y="57">4 кг</text><text x="161" y="38">18 Н</text><text x="36" y="56">6 Н</text>`,
    Pulley: `<path d="M30 10H100" stroke-width="5"/><path d="M39 10L45 4M55 10L61 4M71 10L77 4M87 10L93 4"/>
      <circle cx="90" cy="46" r="20" fill="#ffbf5b"/><circle cx="90" cy="46" r="13" fill="#fff3d4"/>
      <path d="M67 11V46A23 23 0 0 0 113 46V14" stroke-width="3.5"/>
      <path d="M90 46V75" stroke-width="4"/><circle cx="90" cy="46" r="4" fill="white"/>
      <rect x="62" y="75" width="56" height="24" rx="4" fill="#72dcd4"/>
      <text x="90" y="92">6 кг</text><text x="155" y="24">Свободный</text><text x="155" y="38">конец</text>`
  }
  return `<svg class="sketch" viewBox="0 0 200 108" role="img" aria-label="${item.scene}">
    <g fill="none" stroke="#18345b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${art[item.topic]}</g></svg>`
}


export async function mount(root,ctx){
 let s=newSheet(),current=null
 function show(){
 const pick=items.filter(i=>s.codes.includes(i.code))
 root.innerHTML=`<div class="controls"><label>Код задания <input placeholder="${items[0].code}"></label><button data-open>Открыть задачу</button><p role="status"></p></div>`+
 (current?`<h3>${current.title}</h3>${diagram(current)}<p>${current.scene} ${assumptions}</p><p>${current.question}</p>${current.choices.map(([v],i)=>`<button data-step="change" value="${i}">${v}</button>`).join('')}<p data-result="change" role="status"></p><h4>Новая задача</h4><p>${current.transfer}</p><label>${current.label} (${current.unit}) <input inputmode="decimal"></label><button data-step="transfer">Проверить</button><p data-result="transfer" role="status"></p><button data-back>Вернуться к листу</button>`:
 `<div class="controls">${items.map(i=>`<label><input type="checkbox" value="${i.code}" ${s.codes.includes(i.code)?'checked':''}> ${i.title}</label>`).join('')}<label>Подсказки <select>${['none','rule','setup','answer'].map(v=>`<option value="${v}" ${s.guide===v?'selected':''}>${({none:'Без подсказок',rule:'Правило',setup:'Начало решения',answer:'Полное решение'})[v]}</option>`).join('')}</select></label><label><input type="checkbox" value="offline" ${s.offline?'checked':''}> Добавить задания для работы на бумаге</label><button data-print ${pick.length?'':'disabled'}>Распечатать выбранное</button></div><h3>Силы · ${s.guide==='answer'?'Лист с решениями':'Лист для практики'}</h3><p>${assumptions}</p>`+pick.map(i=>`<article><h4>${i.code} · ${i.title}</h4>${diagram(i)}<p>${i.scene} ${i.task}</p>${s.guide==='none'?'':`<p>${i[s.guide]}</p>`}${s.offline?`<p>${i.question} ${i.transfer}</p>`:''}<p class="answerline">Решение</p></article>`).join(''))
 }
 root.onchange=e=>{
 const v=e.target.value
 if(e.target.tagName==='SELECT')s.guide=v
 else if(e.target.type==='checkbox'){
 if(v==='offline')s.offline=e.target.checked
 else s.codes=e.target.checked?[...s.codes,v]:s.codes.filter(c=>c!==v)
 }else return
 show()
 }
 root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const k=b.dataset.step
 if(k){root.querySelector(`[data-result="${k}"]`).textContent=checkAnswer(current.code,k,k==='change'?b.value:root.querySelector('[inputmode]').value).message;return}
 if(b.hasAttribute('data-print')){window.print();return}
 if(b.hasAttribute('data-open')){
 current=byCode(lookup(root.querySelector('input').value))
 if(!current){root.querySelector('[role=status]').textContent='Код не найден. Сверь его с заголовком задания на листе.';return}
 }else current=null
 show()
 }
 show();return ()=>{root.onclick=root.onchange=null}
}
