const tau = 2 * Math.PI
const near = (x, y) => Math.abs(x - y) < 1e-10
const fmt = x => Number(x.toFixed(4)).toString()
const silent = wave => near(wave.peak, 0)
const side = cm => cm === 0 ? 'По центру' : Math.abs(cm) + ' см ' + (cm < 0 ? 'влево' : 'вправо')

function combine(a, b, frequency, gain = 1) {
  // Times in ms. Use A's arrival as the local phase reference.
  const cycles = (b - a) * frequency / 1000
  const peak = Math.hypot(1 + gain * Math.cos(tau * cycles), gain * Math.sin(tau * cycles))
  return { a, b, cycles, gain, peak: near(peak, 0) ? 0 : peak }
}

export function seat(cm, hz, gain = 1) {
  if (!Number.isInteger(2 * cm) || typeof cm !== 'number' || Math.abs(cm) > 30 ||
      ![340, 680].includes(hz) || ![1, 0.6].includes(gain)) throw new RangeError('Параметры выходят за пределы модели слушателя')
  const a = 0.5 + cm / 100
  const b = 1 - a
  return { cm, hz, a, b, difference: Math.abs(b - a), wavelength: 340 / hz,
    wave: combine(a / 0.34, b / 0.34, hz, gain) }
}

export function delayValue(raw, max) {
  if (typeof raw !== 'string' || !/^(?:\d+(?:[.,]\d{1,3})?|[.,]\d{1,3})$/.test(raw.trim())) return null
  const ms = Number(raw.trim().replace(',', '.'))
  return ms <= max ? ms : null
}

export function tube(source, ms, hz = 250) {
  if (!['A', 'B'].includes(source) || ![250, 500].includes(hz) ||
      !Number.isFinite(ms) || ms < 0 || ms > 1000 / hz) throw new RangeError('Недопустимые параметры трубы')
  const gap = 340 / (4 * hz)
  const time = gap / 0.34
  const a = source === 'A' ? ms : 0
  const b = source === 'B' ? ms : 0
  const left = combine(a + time / 2, b + time * 1.5, hz)
  const right = combine(a + time * 1.5, b + time / 2, hz)
  const louder = near(left.peak, right.peak) ? 'equal' : left.peak > right.peak ? 'left' : 'right'
  return { left, right, gap, source, ms, louder, success: hz === 250 ? silent(left) : silent(right) }
}

export function water(w6, w9, counts) {
  if (!['add', 'cancel'].includes(w6) || !['add', 'cancel'].includes(w9) ||
      !['1.5/1', '0.5/0', '1/1.5'].includes(counts)) return 'missing'
  if (counts !== '1.5/1') return 'cycles'
  if (w6 !== 'cancel') return 'six'
  if (w9 !== 'add') return 'nine'
  return 'ok'
}

export function start() {
  return { step: 'first', cm: 0, predicted: '', gain: 1, trial: null }
}

export function advance(s, action, value) {
  if (action === 'reset') return start()
  if (action === 'lock' && !s.trial && value && ['A', 'B'].includes(value.source)) {
    const ms = delayValue(value.raw, 4)
    if (ms !== null) return { ...s, trial: tube(value.source, ms) }
  }
  if (action === 'retry') return { ...s, trial: null }
  if (action === 'observeTube' && s.trial && value === s.trial.louder)
    return { ...s, trial: { ...s.trial, observed: true } }
  if (['first', 'second'].includes(s.step) && action === 'move') {
    if (typeof value !== 'number' || !Number.isInteger(value * 2) || Math.abs(value) > 30) return s
    return { ...s, cm: value }
  }
  if (action === 'check' && ['first', 'second'].includes(s.step) &&
      silent(seat(s.cm, s.step === 'first' ? 340 : 680).wave))
    return { ...s, step: s.step === 'first' ? 'predict' : 'weaker' }
  if (s.step === 'predict' && action === 'predict' && ['cancel', 'add', 'partial'].includes(value))
    return { ...s, predicted: value, step: 'observe' }
  if (s.step === 'observe' && action === 'observe' && value === '2') return { ...s, step: 'second' }
  if (s.step === 'weaker' && action === 'weak' && ['yes', 'no'].includes(value))
    return { ...s, step: 'compare', gain: 0.6, weakChoice: value }
  if (s.step === 'compare' && action === 'toggle') return { ...s, gain: s.gain === 1 ? 0.6 : 1 }
  return s
}

function path(w, part) {
  return Array.from({ length: 97 }, (_, i) => {
    const phase = i / 96 * tau
    const a = Math.sin(phase)
    const b = w.gain * Math.sin(phase - tau * w.cycles)
    const y = part === 'sum' ? 112 - (a + b) * 18 : 37 - (part === 'a' ? a : b) * 18
    return (i ? 'L' : 'M') + (10 + i * 2.5) + ' ' + y.toFixed(2)
  }).join('')
}

function scope(w, title) {
  const peak = fmt(w.peak)
  const lag = near(w.a, w.b) ? 'Волны приходят одновременно' :
    (w.b > w.a ? 'B' : 'A') + ' отстаёт на ' + fmt(Math.abs(w.cycles)) + ' T'
  return '<div class="scope"><strong>' + title + ' · Амплитуда ' + peak + '</strong>' +
    '<svg viewBox="0 0 260 155" role="img" aria-label="Один период. Амплитуда A равна 1. Амплитуда B равна ' +
    w.gain + '. ' + lag + '. Амплитуда суммы ' + peak + '.">' +
    '<path class="grid" d="M10 19H250 M10 55H250 M10 76H250 M10 94H250 M10 130H250 M10 148H250 M10 9V148 M70 9V148 M130 9V148 M190 9V148 M250 9V148"/>' +
    '<path class="axis" d="M10 37H250 M10 112H250"/>' +
    ['a', 'b', 'sum'].map(part => '<path class="trace ' + part + '" d="' + path(w, part) + '"/>').join('') +
    '</svg><small>' + lag + '</small></div>'
}

function speaker(x, flip) {
  return '<g transform="translate(' + x + ' 81) scale(' + (flip ? -1 : 1) + ' 1)" class="' +
    (flip ? 'gold' : 'mint') + '"><path d="M-19 -9H-12L0 -19V19L-12 9H-19Z"/>' +
    '<path d="M6 -8Q12 0 6 8M12 -14Q23 0 12 14" fill="none" stroke="currentColor" stroke-width="3"/></g>'
}

function plan(m) {
  const x = 260 + m.cm * 4.2
  const a = fmt(m.a) + ' м'
  const b = fmt(m.b) + ' м'
  return '<svg viewBox="0 0 520 163" role="img" aria-label="Слушатель — ' + side(m.cm) +
    '. Путь от A ' + a + '. Путь от B ' + b + '.">' +
    '<path class="axis" d="M50 114H470 M260 12V143"/>' +
    '<path class="axis" d="' + Array.from({ length: 51 }, (_, i) =>
      'M' + (50 + i * 8.4) + ' 114v' + (i % 5 ? 5 : 11)).join('') + '"/>' +
    '<path class="trace a" d="M70 81H' + x + '"/><path class="trace b" d="M450 81H' + x + '"/>' +
    speaker(50, false) + speaker(470, true) +
    '<text x="39" y="40" class="mint">A</text><text x="481" y="40" class="gold">B</text>' +
    '<text x="' + ((50 + x) / 2) + '" y="61">' + a + '</text><text x="' + ((470 + x) / 2) + '" y="61">' + b + '</text>' +
    '<g transform="translate(' + x + ' 81)"><path class="pin" d="M0 32L-17 11A21 21 0 1 1 17 11Z"/>' +
    '<circle cy="-7" r="6" fill="#102235"/><path d="M-11 9Q-11 -7 0 0Q11 -7 11 9Z" fill="#102235"/></g>' +
    '<text x="50" y="151">0 м</text><text x="260" y="151">0.5 м</text><text x="470" y="151">1 м</text></svg>'
}

function tubePlan() {
  return '<svg viewBox="0 0 520 170" role="img" aria-label="От левого слушателя до A — 0,17 м, от A до B — 0,34 м, от B до правого слушателя — 0,17 м. Оба источника излучают в обе стороны.">' +
    '<path class="axis" d="M16 50H504 M16 112H504 M48 125V140 M154 125V140 M366 125V140 M472 125V140 M48 132H472"/>' +
    '<path class="trace a" d="M48 68H472 M59 61L48 68L59 75 M461 61L472 68L461 75"/>' +
    '<path class="trace b" d="M48 94H472 M59 87L48 94L59 101 M461 87L472 94L461 101"/>' +
    '<circle class="mint" cx="154" cy="68" r="9"/><circle class="gold" cx="366" cy="94" r="9"/>' +
    '<text x="48" y="34">Слева</text><text x="154" y="34" class="mint">A</text>' +
    '<text x="366" y="34" class="gold">B</text><text x="472" y="34">Справа</text>' +
    '<text x="101" y="162">0.17 м</text><text x="260" y="162">0.34 м</text><text x="419" y="162">0.17 м</text></svg>'
}

const legend = '<div class="legend"><span>A · сплошная</span><span>B · пунктир</span><span>Сумма внизу · белая</span><span>Один период →</span></div>'
const button = (action, label, value = '', primary = false) =>
  '<button type="button" data-do="' + action + '" value="' + value + '"' + (primary ? ' class="primary"' : '') + '>' + label + '</button>'
const group = (title, items) => '<fieldset><legend>' + title + '</legend><div class="row">' + items + '</div></fieldset>'
const status = '<p class="feedback" role="status"></p>'
const reset = button('reset', 'Начать заново')
const phases = {
  first: 'Найди точку тишины при 340 Гц',
  predict: 'Останься на месте. Удвоим частоту.',
  observe: 'Изучи график при 680 Гц',
  second: 'Снова найди точку тишины при 680 Гц',
  weaker: 'Сохранится ли тишина?',
  compare: 'Сравни две волны'
}

function seatDisplay(s) {
  const m = seat(s.cm, s.predicted ? 680 : 340, s.gain)
  return '<div class="bench"><div class="rig"><strong>' + m.hz + ' Гц · Длина волны ' + fmt(m.wavelength) +
    ' м</strong>' + plan(m) + '<span>Разность хода <b>' + fmt(m.difference) +
    ' м</b></span></div>' + scope(m.wave, 'Слушатель') + legend + '</div>'
}

function seatPage(s) {
  const hunt = ['first', 'second'].includes(s.step)
  let controls = ''
  if (hunt) {
    controls = '<div class="rail"><label>Смещение <strong data-offset>' + side(s.cm) +
      '</strong><input type="range" min="-30" max="30" step="0.5" value="' + s.cm +
      '" aria-label="Смещение слушателя от середины" aria-valuetext="' + side(s.cm) + '"></label>' +
      '<div class="row">' + button('nudge', '← 0,5 см', '-0.5') + button('nudge', '0,5 см →', '0.5') +
      button('check', 'Проверить точку', '', true) + '</div></div>'
  } else if (s.step === 'predict') {
    controls = group('Какой звук предсказывает модель здесь при 680 Гц?',
      button('predict', 'Тишина', 'cancel') + button('predict', 'Максимальная громкость', 'add') + button('predict', 'Промежуточная громкость', 'partial'))
  } else if (s.step === 'observe') {
    controls = group('Какова амплитуда белой кривой?', ['0', '1', '2'].map(n => button('observe', n, n)).join(''))
  } else if (s.step === 'weaker') {
    controls = group('Пути волн не меняются. Если амплитуда B снизится до 60% от A, останется ли сумма нулевой?',
      button('weak', 'Да', 'yes') + button('weak', 'Нет', 'no'))
  } else {
    controls = '<p>' + (s.weakChoice === 'no' ? 'Верно. ' : 'Сравни высоту пиков. ') +
      'При сдвиге на полпериода колебания давления противоположны. Если амплитуда B равна 60% от A, амплитуда суммы равна 1 − 0,6 = 0,4. В реальности из-за разных расстояний и отражений звук может не исчезнуть полностью.</p>' +
      '<div class="row">' + button('toggle', s.gain === 1 ? 'Уменьшить B до 60%' : 'Вернуть B к 100%') + button('page', 'К опыту с трубой →', 'tube', true) + '</div>'
  }
  const cue = {
    first: 'Перемещай слушателя, пока белая кривая не станет прямой. Нажми «Проверить точку», чтобы закрепить положение.',
    predict: 'Разность хода 0,5 м равна половине длины волны. Каждый гребень встречается со впадиной.',
    observe: 'Твой прогноз — ' + ({ add: 'максимальная громкость', partial: 'промежуточная громкость', cancel: 'тишина' }[s.predicted] || '') + '. Перед перемещением изучи график суммы.',
    second: (s.predicted === 'add' ? 'Твой прогноз о максимуме подтвердился. ' : 'На прежнем месте получился максимум. ') +
      'Теперь 0,5 м — целая длина волны. Найди точку, где разность хода равна половине новой длины волны.',
    weaker: 'Разность хода 0,25 м равна половине новой длины волны. При равных амплитудах волны гасят друг друга.',
    compare: 'Положение слушателя зафиксировано — ' + side(s.cm).toLowerCase() + '.'
  }
  return '<h3 tabindex="-1">' + phases[s.step] + '</h3><p>' + cue[s.step] +
    '</p><div data-seat-display>' + seatDisplay(s) + '</div>' + controls + status +
    '<p class="note">Источники колеблются в одной фазе на расстоянии 1 м друг от друга. Скорость звука 340 м/с. Отражений нет. Амплитуды давления у слушателя в относительных единицах A = 1 и B = ' + s.gain + '. Длина волны = скорость ÷ частота.</p>'
}


export async function mount(root,ctx){
 let s=start(),page='seat'
 const q=k=>root.querySelector(k)
 function draw(){
 const tabs=button('page','Слушатель','seat')+button('page','Труба','tube')+button('page','Вода','water')+reset,t=s.trial
 root.innerHTML=tabs+(page==='seat'?seatPage(s):page==='tube'?`<h3>Добейся тишины слева</h3><p>Амплитуды равны, частота 250 Гц. За 1 мс звук проходит 0,34 м. Задержи сигнал одного источника не более чем на 4 мс, чтобы слева волны погасили друг друга.</p>${tubePlan()}
 ${t?`<p>Задержка ${t.source} — ${t.ms} мс</p>${scope(t.left,'Слева')}${scope(t.right,'Справа')}${group('Где звук громче?', ['left','right','equal'].map(k=>button('observeTube',({left:'Слева',right:'Справа',equal:'Одинаково'})[k],k)).join(''))}${t.observed?(t.success?'Верно. Слева волны приходят со сдвигом на полпериода и гасят друг друга.':'График прочитан верно. Добейся, чтобы слева волны приходили с разницей в 2 мс.') :''}${button('retry','Новая задержка')}`:`<label>Задержка (мс) <input inputmode="decimal"></label>${button('run','Задержать A','A')}${button('run','Задержать B','B')}`}${status}`:`<h3>Волны на пруду</h3><p>Два источника волн колеблются синфазно. Амплитуды волн равны, разность хода 9 см. Выбери результат для каждой длины волны.</p>${[6,9].map(n=>`<label>${n} см <select><option value="">Выбери</option><option value="add">Усиление</option><option value="cancel">Гашение</option></select></label>`).join('')}<label>Разность хода в длинах волн для каждого случая <select><option>1/1.5</option><option>1.5/1</option><option>0.5/0</option></select></label>${button('water','Проверить')}${status}`)
 }
 root.addEventListener('input',e=>{
 if(e.target.type!=='range')return
 s=advance(s,'move',+e.target.value)
 q('[data-offset]').textContent=side(s.cm)
 e.target.setAttribute('aria-valuetext',side(s.cm))
 q('[data-seat-display]').innerHTML=seatDisplay(s)
 q('.feedback').textContent=''
 },{signal:ctx.signal})
 root.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 let a=b.dataset.do,v=b.value
 if(a==='page'){page=v;draw();return}
 if(a==='water'){q('.feedback').textContent=water(...Array.from(root.querySelectorAll('select'),x=>x.value))==='ok'?'Верно. При разности хода в полторы длины волны наступает гашение, в одну — усиление.':'Раздели 9 см на каждую длину волны. Проверь оба результата.';return}
 if(a==='reset')page='seat'
 if(a==='nudge'){a='move';v=s.cm+Number(v)}
 if(a==='run'){a='lock';v={source:v,raw:q('input').value}}
 const next=advance(s,a,v)
 if(next===s){q('.feedback').textContent=a==='lock'?'Введи задержку от 0 до 4 мс.':a==='check'?'Добейся нулевой амплитуды. Попробуй разность хода в половину длины волны.':'Ещё раз проверь график или диапазон.';return}
 s=next;draw()
 },{signal:ctx.signal})
 draw()
}
