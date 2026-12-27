// The edition and item number travel together. Never reassign a printed code.
const items = [
  {
    code: 'F1-24', topic: 'Bench', title: 'The toolbox',
    scene: 'A 2.4 kg toolbox rests on a level bench.',
    task: 'Draw and label both forces on the box. How hard does the bench push up?',
    rule: 'The vertical forces balance because the box stays at rest.',
    setup: 'Upward push = weight = 2.4 × 10 N.',
    answer: 'Draw equal arrows from the box, 24 N down for weight and 24 N up for the bench force.',
    change: 'The bench drops away',
    question: 'The box loses contact with the bench. Which force on the box disappears immediately?',
    choices: [
      ['Its weight', 'Earth still attracts the box during the fall. Which force needs contact?'],
      ['The upward push', 'The bench can push only while touching the box. Gravity still acts downward.'],
      ['Both forces', 'Free fall still has a cause. Earth keeps pulling on the box.']
    ],
    right: 1,
    transfer: 'A 3 kg parcel sits on a scale. A cord pulls straight up on the parcel with 12 N. The parcel stays still. How hard does the scale push up?',
    label: 'Scale force', unit: 'N', value: 18,
    hint: 'The cord and scale together support the parcel. Subtract the cord force from the weight.',
    solution: 'The two upward forces balance the weight. The scale supplies 3 × 10 N − 12 N = 18 N.'
  },
  {
    code: 'F1-57', topic: 'Cart', title: 'The test track',
    scene: 'A 4 kg cart rolls right. A pull of 18 N acts right and friction of 6 N acts left.',
    task: 'Find the net horizontal force and acceleration. Give both directions.',
    rule: 'Opposing forces subtract. Divide the net force by mass to find acceleration.',
    setup: 'Take right as positive. Net force = (18 − 6) N. Divide by 4 kg.',
    answer: 'The net force is 12 N right. The acceleration is 12 N ÷ 4 kg = 3 m/s² right.',
    change: 'The tow line snaps',
    question: 'The pull vanishes while the cart is rolling right. Friction stays at 6 N left. What happens just after the break?',
    choices: [
      ['It moves left immediately.', 'A leftward acceleration takes time to reverse a rightward velocity.'],
      ['It keeps a constant speed.', 'Friction still acts. Is there a force to balance it?'],
      ['It moves right and slows down.', 'The net force points left. The velocity still points right, so the cart slows down.']
    ],
    right: 2,
    transfer: 'A 2.5 kg sled accelerates left at 3 m/s² against 4 N of friction. A horizontal rope provides the only other horizontal force. Find its tension.',
    label: 'Rope tension', unit: 'N', value: 11.5,
    hint: 'Mass times acceleration gives the net force. The rope must also overcome friction.',
    solution: 'The net force is 2.5 kg × 3 m/s² = 7.5 N left. The rope pulls with 7.5 N + 4 N = 11.5 N.'
  },
  {
    code: 'F1-83', topic: 'Pulley', title: 'The moving pulley',
    scene: 'A 6 kg load hangs at rest from a movable pulley. One rope runs under it with both sides vertical. The left end is fixed.',
    task: 'Draw the two rope forces on the pulley and load together. Find each tension.',
    rule: 'One ideal rope has equal tension throughout. Both sides support the load.',
    setup: 'Twice the tension = 6 × 10 N.',
    answer: 'Draw two upward arrows, one per strand. Each carries 60 N ÷ 2 = 30 N. Weight acts downward.',
    change: 'A shorter lift',
    question: 'Pull the free end up 20 cm. Both strands stay vertical and taut. How far does the load rise?',
    choices: [
      ['10 cm', 'The rise shortens two supporting lengths equally. Together they must offset the 20 cm pulled up.'],
      ['20 cm', 'A 20 cm rise would shorten two supporting lengths by 40 cm in total.'],
      ['40 cm', 'The pull is shared between two changes in rope length. Try dividing the distance.']
    ],
    right: 0,
    transfer: 'A 7 kg platform is rising. Two separate cables each pull straight up with 35 N. What is the magnitude of its acceleration?',
    label: 'Acceleration', unit: 'm/s²', value: 0,
    hint: 'Compare the sum of both cable forces with the weight. Motion alone does not imply acceleration.',
    solution: 'The upward force is 2 × 35 N = 70 N. Weight is 7 × 10 N = 70 N. Net force is zero, so acceleration is 0 m/s² even as the platform rises.'
  }
]

const assumptions = 'Use g = 10 m/s². Ignore air resistance. Ropes are massless and inextensible. The pulley is massless and frictionless.'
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
  if (!item || !['change', 'transfer'].includes(step)) return { ok: false, message: 'Open a valid exercise first.' }
  const input = String(raw ?? '').trim()
  if (step === 'change') {
    if (!/^[012]$/.test(input)) return { ok: false, message: 'Choose one prediction first.' }
    return { ok: Number(input) === item.right, message: item.choices[Number(input)][1] }
  }
  if (!input) return { ok: false, message: 'Enter a number. Use 0 if you mean zero.' }
  if (!/^(?:[0-9]{1,6}(?:[.,][0-9]{1,6})?|[.,][0-9]{1,6})$/.test(input)) {
    return { ok: false, message: 'Use a nonnegative number with up to six digits on each side of a decimal point or comma. Leave out units.' }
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
      <text x="100" y="59">2.4 kg</text>`,
    Cart: `<path d="M10 87H190M13 93H46M152 93H162"/>
      <rect x="63" y="35" width="64" height="35" rx="7" fill="#72dcd4"/>
      <path d="M56 70H134" stroke-width="4"/>
      <circle cx="76" cy="78" r="8" fill="white"/><circle cx="114" cy="78" r="8" fill="white"/>
      <path d="M129 51H190L182 45M190 51L182 57" stroke="#154acf" stroke-width="4"/>
      <path d="M55 71H19L27 65M19 71L27 77" stroke="#a43912" stroke-width="4"/>
      <text x="95" y="57">4 kg</text><text x="161" y="38">18 N</text><text x="36" y="56">6 N</text>`,
    Pulley: `<path d="M30 10H100" stroke-width="5"/><path d="M39 10L45 4M55 10L61 4M71 10L77 4M87 10L93 4"/>
      <circle cx="90" cy="46" r="20" fill="#ffbf5b"/><circle cx="90" cy="46" r="13" fill="#fff3d4"/>
      <path d="M67 11V46A23 23 0 0 0 113 46V14" stroke-width="3.5"/>
      <path d="M90 46V75" stroke-width="4"/><circle cx="90" cy="46" r="4" fill="white"/>
      <rect x="62" y="75" width="56" height="24" rx="4" fill="#72dcd4"/>
      <text x="90" y="92">6 kg</text><text x="155" y="24">Free end</text>`
  }
  return `<svg class="sketch" viewBox="0 0 200 108" role="img" aria-label="${item.scene}">
    <g fill="none" stroke="#18345b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${art[item.topic]}</g></svg>`
}


export async function mount(root,ctx){
 let s=newSheet(),current=null
 function show(){
 const pick=items.filter(i=>s.codes.includes(i.code))
 root.innerHTML=`<div class="controls"><label>Worksheet code <input placeholder="${items[0].code}"></label><button data-open>Open exercise</button><p role="status"></p></div>`+
 (current?`<h3>${current.title}</h3>${diagram(current)}<p>${current.scene} ${assumptions}</p><p>${current.question}</p>${current.choices.map(([v],i)=>`<button data-step="change" value="${i}">${v}</button>`).join('')}<p data-result="change" role="status"></p><h4>New case</h4><p>${current.transfer}</p><label>${current.label} (${current.unit}) <input inputmode="decimal"></label><button data-step="transfer">Check</button><p data-result="transfer" role="status"></p><button data-back>Back to worksheet</button>`:
 `<div class="controls">${items.map(i=>`<label><input type="checkbox" value="${i.code}" ${s.codes.includes(i.code)?'checked':''}> ${i.title}</label>`).join('')}<label>Guidance <select>${['none','rule','setup','answer'].map(v=>`<option ${s.guide===v?'selected':''}>${v}</option>`).join('')}</select></label><label><input type="checkbox" value="offline" ${s.offline?'checked':''}> Include paper follow-ups</label><button data-print ${pick.length?'':'disabled'}>Print selection</button></div><h3>Forces · ${s.guide==='answer'?'Worked sheet':'Practice sheet'}</h3><p>${assumptions}</p>`+pick.map(i=>`<article><h4>${i.code} · ${i.title}</h4>${diagram(i)}<p>${i.scene} ${i.task}</p>${s.guide==='none'?'':`<p>${i[s.guide]}</p>`}${s.offline?`<p>${i.question} ${i.transfer}</p>`:''}<p class="answerline">Working</p></article>`).join(''))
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
 if(!current){root.querySelector('[role=status]').textContent='Unknown code. Check the worksheet heading.';return}
 }else current=null
 show()
 }
 show();return ()=>{root.onclick=root.onchange=null}
}
