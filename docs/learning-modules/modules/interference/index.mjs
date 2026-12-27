const tau = 2 * Math.PI
const near = (x, y) => Math.abs(x - y) < 1e-10
const fmt = x => Number(x.toFixed(4)).toString()
const silent = wave => near(wave.peak, 0)
const side = cm => cm === 0 ? 'Midpoint' : Math.abs(cm) + ' cm ' + (cm < 0 ? 'left' : 'right')

function combine(a, b, frequency, gain = 1) {
  // Times in ms. Use A's arrival as the local phase reference.
  const cycles = (b - a) * frequency / 1000
  const peak = Math.hypot(1 + gain * Math.cos(tau * cycles), gain * Math.sin(tau * cycles))
  return { a, b, cycles, gain, peak: near(peak, 0) ? 0 : peak }
}

export function seat(cm, hz, gain = 1) {
  if (!Number.isInteger(2 * cm) || typeof cm !== 'number' || Math.abs(cm) > 30 ||
      ![340, 680].includes(hz) || ![1, 0.6].includes(gain)) throw new RangeError('Outside the seat model')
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
      !Number.isFinite(ms) || ms < 0 || ms > 1000 / hz) throw new RangeError('Invalid tube setting')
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
  const lag = near(w.a, w.b) ? 'Simultaneous arrivals' :
    (w.b > w.a ? 'B' : 'A') + ' trails by ' + fmt(Math.abs(w.cycles)) + ' cycles'
  return '<div class="scope"><strong>' + title + ' · Peak ' + peak + '</strong>' +
    '<svg viewBox="0 0 260 155" role="img" aria-label="One period. A has amplitude 1. B has amplitude ' +
    w.gain + '. ' + lag + '. Sum amplitude ' + peak + '.">' +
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
  const a = fmt(m.a) + ' m'
  const b = fmt(m.b) + ' m'
  return '<svg viewBox="0 0 520 163" role="img" aria-label="Seat ' + side(m.cm) +
    '. Path A ' + a + '. Path B ' + b + '.">' +
    '<path class="axis" d="M50 114H470 M260 12V143"/>' +
    '<path class="axis" d="' + Array.from({ length: 51 }, (_, i) =>
      'M' + (50 + i * 8.4) + ' 114v' + (i % 5 ? 5 : 11)).join('') + '"/>' +
    '<path class="trace a" d="M70 81H' + x + '"/><path class="trace b" d="M450 81H' + x + '"/>' +
    speaker(50, false) + speaker(470, true) +
    '<text x="39" y="40" class="mint">A</text><text x="481" y="40" class="gold">B</text>' +
    '<text x="' + ((50 + x) / 2) + '" y="61">' + a + '</text><text x="' + ((470 + x) / 2) + '" y="61">' + b + '</text>' +
    '<g transform="translate(' + x + ' 81)"><path class="pin" d="M0 32L-17 11A21 21 0 1 1 17 11Z"/>' +
    '<circle cy="-7" r="6" fill="#102235"/><path d="M-11 9Q-11 -7 0 0Q11 -7 11 9Z" fill="#102235"/></g>' +
    '<text x="50" y="151">0 m</text><text x="260" y="151">0.5 m</text><text x="470" y="151">1 m</text></svg>'
}

function tubePlan() {
  return '<svg viewBox="0 0 520 170" role="img" aria-label="Left listener, 0.17 m to A, 0.34 m to B, then 0.17 m to right listener. Both sources emit both ways.">' +
    '<path class="axis" d="M16 50H504 M16 112H504 M48 125V140 M154 125V140 M366 125V140 M472 125V140 M48 132H472"/>' +
    '<path class="trace a" d="M48 68H472 M59 61L48 68L59 75 M461 61L472 68L461 75"/>' +
    '<path class="trace b" d="M48 94H472 M59 87L48 94L59 101 M461 87L472 94L461 101"/>' +
    '<circle class="mint" cx="154" cy="68" r="9"/><circle class="gold" cx="366" cy="94" r="9"/>' +
    '<text x="48" y="34">Left</text><text x="154" y="34" class="mint">A</text>' +
    '<text x="366" y="34" class="gold">B</text><text x="472" y="34">Right</text>' +
    '<text x="101" y="162">0.17 m</text><text x="260" y="162">0.34 m</text><text x="419" y="162">0.17 m</text></svg>'
}

const legend = '<div class="legend"><span>A · solid</span><span>B · dashed</span><span>Sum below · white</span><span>One period →</span></div>'
const button = (action, label, value = '', primary = false) =>
  '<button type="button" data-do="' + action + '" value="' + value + '"' + (primary ? ' class="primary"' : '') + '>' + label + '</button>'
const group = (title, items) => '<fieldset><legend>' + title + '</legend><div class="row">' + items + '</div></fieldset>'
const status = '<p class="feedback" role="status"></p>'
const reset = button('reset', 'Restart lab')
const phases = {
  first: 'Find a silent seat at 340 Hz',
  predict: 'Keep your seat. Double the frequency.',
  observe: 'Read the new trace at 680 Hz',
  second: 'Find silence again at 680 Hz',
  weaker: 'Will the seat stay silent?',
  compare: 'Compare the two arrivals'
}

function seatDisplay(s) {
  const m = seat(s.cm, s.predicted ? 680 : 340, s.gain)
  return '<div class="bench"><div class="rig"><strong>' + m.hz + ' Hz · Wavelength ' + fmt(m.wavelength) +
    ' m</strong>' + plan(m) + '<span>Path difference <b>' + fmt(m.difference) +
    ' m</b></span></div>' + scope(m.wave, 'Seat') + legend + '</div>'
}

function seatPage(s) {
  const hunt = ['first', 'second'].includes(s.step)
  let controls = ''
  if (hunt) {
    controls = '<div class="rail"><label>Seat offset <strong data-offset>' + side(s.cm) +
      '</strong><input type="range" min="-30" max="30" step="0.5" value="' + s.cm +
      '" aria-label="Seat offset from midpoint" aria-valuetext="' + side(s.cm) + '"></label>' +
      '<div class="row">' + button('nudge', '← 0.5 cm', '-0.5') + button('nudge', '0.5 cm →', '0.5') +
      button('check', 'Check seat', '', true) + '</div></div>'
  } else if (s.step === 'predict') {
    controls = group('At 680 Hz, what will you hear here in the model?',
      button('predict', 'Silence', 'cancel') + button('predict', 'Maximum', 'add') + button('predict', 'In between', 'partial'))
  } else if (s.step === 'observe') {
    controls = group('What peak does the white trace reach?', ['0', '1', '2'].map(n => button('observe', n, n)).join(''))
  } else if (s.step === 'weaker') {
    controls = group('Keep both paths fixed. If B falls to 60% of A, will the sum still be zero?',
      button('weak', 'Yes', 'yes') + button('weak', 'No', 'no'))
  } else {
    controls = '<p>' + (s.weakChoice === 'no' ? 'Correct. ' : 'Look at the unequal heights. ') +
      'At half a cycle, opposite pressures subtract. With B at 60%, the peak is 1 − 0.6 = 0.4. Distance and reflections can spoil a real null.</p>' +
      '<div class="row">' + button('toggle', s.gain === 1 ? 'Reduce B to 60%' : 'Restore B to 100%') + button('page', 'Try the tube →', 'tube', true) + '</div>'
  }
  const cue = {
    first: 'Move the listener until the white sum goes flat. Check your seat to lock it.',
    predict: 'Your 0.5 m difference is half a wavelength. Each crest meets a trough.',
    observe: 'Your prediction was ' + ({ add: 'maximum', partial: 'in between', cancel: 'silence' }[s.predicted] || '') + '. Read the sum before moving.',
    second: (s.predicted === 'add' ? 'You predicted the maximum. ' : 'The old seat gave a maximum. ') +
      'The same 0.5 m now spans one whole wave. Find the new half-wave gap.',
    weaker: 'A 0.25 m difference is half the new wavelength. The arrivals cancel at equal strength.',
    compare: 'The seat stays fixed at ' + side(s.cm).toLowerCase() + '.'
  }
  return '<h3 tabindex="-1">' + phases[s.step] + '</h3><p>' + cue[s.step] +
    '</p><div data-seat-display>' + seatDisplay(s) + '</div>' + controls + status +
    '<p class="note">Two in-phase sources, 1 m apart. Speed 340 m/s. No reflections. Received pressure peaks in relative units are A = 1 and B = ' + s.gain + '. Wavelength = speed ÷ frequency.</p>'
}


export async function mount(root,ctx){
 let s=start(),page='seat'
 const q=k=>root.querySelector(k)
 function draw(){
 const tabs=button('page','Seat','seat')+button('page','Tube','tube')+button('page','Water','water')+reset,t=s.trial
 root.innerHTML=tabs+(page==='seat'?seatPage(s):page==='tube'?`<h3>Silence the left end</h3><p>Equal amplitudes at 250 Hz. Sound travels 0.34 m in 1 ms. Delay one source by up to 4 ms to produce cancellation on the left.</p>${tubePlan()}
 ${t?`<p>Delayed ${t.source} by ${t.ms} ms</p>${scope(t.left,'Left')}${scope(t.right,'Right')}${group('Which end is louder?', ['left','right','equal'].map(k=>button('observeTube',k,k)).join(''))}${t.observed?(t.success?'Correct. A half-cycle difference cancels the left signal.':'Correct reading. Aim for a 2 ms arrival difference on the left.') :''}${button('retry','New delay')}`:`<label>Delay (ms) <input inputmode="decimal"></label>${button('run','Delay A','A')}${button('run','Delay B','B')}`}${status}`:`<h3>Ripples on a pond</h3><p>Two in-phase ripples have a path difference of 9 cm and equal amplitudes. Choose the result for each wavelength.</p>${[6,9].map(n=>`<label>${n} cm <select><option value="">Choose</option><option>add</option><option>cancel</option></select></label>`).join('')}<label>Extra cycles in each case <select><option>1/1.5</option><option>1.5/1</option><option>0.5/0</option></select></label>${button('water','Check')}${status}`)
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
 if(a==='water'){q('.feedback').textContent=water(...Array.from(root.querySelectorAll('select'),x=>x.value))==='ok'?'Correct. Half cycles cancel and whole cycles reinforce.':'Divide 9 cm by each wavelength. Check both outcomes.';return}
 if(a==='reset')page='seat'
 if(a==='nudge'){a='move';v=s.cm+Number(v)}
 if(a==='run'){a='lock';v={source:v,raw:q('input').value}}
 const next=advance(s,a,v)
 if(next===s){q('.feedback').textContent=a==='lock'?'Enter 0 to 4 ms.':a==='check'?'Aim for zero peak. Try half a wavelength of path difference.':'Check the trace or the range again.';return}
 s=next;draw()
 },{signal:ctx.signal})
 draw()
}
