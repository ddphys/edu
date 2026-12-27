const modes = ['Bounce reels', 'Moon drop', 'Field tests']
const heights = [6, 8, 2, 1]

export function decimal(value) {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw)) return null
  const number = Number(raw.replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

export function peaks(height, count) {
  if (!Number.isFinite(height) || height < 0 || !Number.isInteger(count) || count < 0)
    throw new RangeError('Use a nonnegative height and a whole bounce count.')
  return [height * 0.75 ** count, Math.max(0, height - count)]
}

export function times(distance) {
  if (!Number.isFinite(distance) || distance < 0) throw new RangeError('Invalid distance.')
  return [2 * Math.sqrt(distance / 5), 2 * distance / 5]
}

export function start(mode = 0) {
  if (![0, 1, 2].includes(mode)) throw new RangeError('Unknown case.')
  return {mode, stage: ['release', 'experiment', 'speed'][mode], height: 6, heavy: false, note: ''}
}

function numbers(input, expected, hints) {
  const values = expected.map((_, i) => decimal(input['n' + i]))
  if (values.includes(null)) return 'Fill every box with a nonnegative number. Use a point or comma for decimals.'
  const miss = expected.findIndex((value, i) => value !== values[i])
  return miss < 0 ? '' : hints[miss]
}

export function step(state, input = {}) {
  const {mode, stage, height} = state
  const {choice, action = 'check'} = input
  const fail = error => ({state, error})
  const next = (stage, note = '', extra = {}) => ({state: {...state, stage, note, ...extra}})
  const pick = () => fail('Select one option before checking.')
  if (action === 'reset') return {state: start(mode)}
  if (action === 'height' && ['predict','compare'].includes(stage) && heights.includes(input.height))
    return next('predict', '', {height: input.height})
  if (action === 'switch' && mode === 2) return next(['speed','quarter'].includes(stage) ? 'throw' : 'speed')
  if (action !== 'check') return fail('That action is unavailable here.')
  switch (stage) {
    case 'release':
      return next('tie')
    case 'tie':
      if (!choice) return pick()
      if (choice !== 'both') return fail('Both reels lost 1 m and kept 3/4 of the height. Does either observation exclude a rule?')
      return next('splice2', 'Both rules fit. A recovered label identifies A as the fixed speed fraction reel. B is the fictional floor.')
    case 'splice2':
    case 'splice3': {
      const second = stage === 'splice2'
      const [a] = peaks(4, second ? 2 : 3)
      if (!choice) return pick()
      if (choice !== String(a)) return fail(second
        ? 'That puts a second 1 m loss on A. A keeps the same fraction of height each time. What is 3/4 of 3 m?'
        : 'A keeps 3/4 of its own previous peak. B loses 1 m from its own 2 m peak.')
      return second
        ? next('splice3', 'A kept 3/4 of 3 m. B lost 1 m. The two peaks now differ by 0.25 m.')
        : next('predict', 'Reels restored. A kept 3/4 again. B went from 2 m to 1 m.')
    }
    case 'predict': {
      const error = numbers(input, peaks(height, 1), [
        'Check A. The speed ratio e is fixed. Height scales as speed squared, so the height ratio e² stays at 3/4.',
        'Check B. Subtract 1 m from the new release height. Zero means no rebound.'
      ])
      return error ? fail(error) : next('compare', 'Both predictions match the new footage.')
    }
    case 'experiment':
      if (choice === 'mass' && !state.heavy) return next('experiment', 'The heavier stone also took 2 s. Neither rule depends on mass, so this test leaves both in play.', {heavy:true})
      if (choice === 'distance') return next('clock', 'Four times the distance separates the predictions. The clock is covered.')
      return pick()
    case 'clock': {
      const error = numbers(input, times(20), [
        'Check uniform gravity. From rest, distance grows as time squared. What time factor gives four times the distance?',
        'Check the fictional rule. At constant speed each 5 m takes another 2 s.'
      ])
      return error ? fail(error) : next('verdict', 'Predictions recorded. The 20 m clock reads 8 s.')
    }
    case 'verdict':
      if (!choice) return pick()
      if (choice !== 'gravity') return fail('Compare 8 s with each prediction. Which predicted time disagrees with the clock?')
      return next('disprove', 'The fictional Moon matches constant speed. Real vacuum free fall from rest accelerates. Under the proposed gravity, 20 m takes 4 s.')
    case 'disprove':
      if (!choice) return pick()
      if (choice !== 'six') return fail(choice === 'eighteen'
        ? 'At the fictional speed, nine stretches of 5 m take 9 × 2 s. This supports that rule.'
        : 'Changing mass leaves both predictions unchanged. Look for a time that contradicts 2.5 m/s.')
      return next('solved', 'At 45 m the fictional rule needs 18 s. A 6 s reading contradicts it and matches uniform gravity.')
    case 'speed': {
      const error = numbers(input, [25], ['Compare the squares of the two speeds. Express the height fraction out of 100.'])
      if (error) return fail(error)
      if (!choice) return pick()
      if (choice !== 'square') return fail('Your percentage works. Which relation comes from equating kinetic energy and the change in gravitational potential energy during flight?')
      return next('quarter', 'Half the speed gives one quarter of the release height.')
    }
    case 'throw': {
      const error = numbers(input, [1, 2], [
        'Check the time. Both stones start with zero vertical speed and have the same vertical acceleration and drop.',
        'Check the range. Multiply the horizontal speed by the time aloft.'
      ])
      if (error) return fail(error)
      if (!choice) return pick()
      if (choice !== 'independent') return fail('Your factors work. Identify what determines vertical motion when gravity is the only force.')
      return next('landed', 'The fall time stays the same and the horizontal range doubles.')
    }
    default:
      return fail('This record is complete.')
  }
}


export async function mount(root,ctx){
 let s=start()
 function show(error=''){
 const btn=(k,text)=>`<button data-action="${k}">${text}</button>`
 const options=o=>Object.entries(o).map(([k,v])=>`<button data-choice="${k}">${v}</button>`).join('')
 const need=(...names)=>names.map((v,i)=>`<label>${v} <input name="n${i}" inputmode="decimal"></label>`).join('')
 const frames=({release:0,tie:1,splice2:1,splice3:2,predict:3,compare:3})[s.stage]
 const frame=n=>`<div><b>Frame ${n}</b>${peaks(4,n).map((v,i)=>`<p>${n<2?'Reel':'AB'[i]} · ${v} m <meter min="0" max="4" value="${v}"></meter></p>`).join('')}</div>`
 root.innerHTML=modes.map((m,i)=>btn(i,m)).join('')+`<h3>${modes[s.mode]}</h3><p>${s.note}</p>`+
 (s.mode===0?`<p>Compare a ball keeping √0.75 of impact speed with a fictional floor losing 1 m of height each bounce. Vertical motion, uniform gravity, no drag.</p><section>${Array.from({length:frames+1},(_,i)=>frame(i)).join('')}</section>`:'')+
 ({
 release:btn('check','Reveal first bounce'),
 tie:'Which model fits the first bounce?'+options({a:'Fixed speed ratio only',b:'Fixed loss only',both:'Both'}),
 splice2:'Which height belongs to A in frame 2?'+options({'2':'2 m','2.25':'2.25 m'}),
 splice3:'Which height belongs to A in frame 3?'+options({'1.6875':'1.6875 m','1':'1 m'}),
 predict:`<label>Release height <select>${heights.map(h=>`<option ${h===s.height?'selected':''}>${h}</option>`).join('')}</select> m</label>Predict the first rebound.`+need('A (m)','B (m)')+btn('check','Compare'),
 compare:frameNew()+btn('1','Try the Moon'),
 experiment:'On a fictional moon, a 5 m fall takes 2 s. Compare uniform gravity from rest and constant speed. What should change?'+options({mass:'Double mass',distance:'Try 20 m'}),
 clock:need('Gravity time at 20 m (s)','Constant speed time (s)')+btn('check','Uncover clock'),
 verdict:'Which rule fails?'+options({gravity:'Uniform gravity',speed:'Constant speed'}),
 disprove:'Which reading at 45 m refutes constant speed?'+options({six:'6 s',eighteen:'18 s'}),solved:btn('2','Try field tests'),
 speed:'Vertical rebound at half the impact speed. Ignore drag. How much release height is recovered?'+need('Percent')+options({linear:'Height scales with speed',square:'Height scales with speed squared'}),
 quarter:btn('switch','Try a horizontal launch'),
 throw:'Double the horizontal launch speed from a fixed height in vacuum. Enter new / old ratios.'+need('Time ratio','Range ratio')+options({independent:'Vertical motion is independent',coupled:'Vertical speed doubles'}),
 landed:btn('switch','Back to rebound')
 })[s.stage]+`<p role="status">${error}</p>`+btn('reset','Replay')
 function frameNew(){return `<p>From ${s.height} m the peaks are ${peaks(s.height,1).join(' m and ')} m.</p>`}
 }
 root.onchange=e=>{if(e.target.tagName==='SELECT'){s=step(s,{action:'height',height:+e.target.value}).state;show()}}
 root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const {action,choice}=b.dataset
 if(['0','1','2'].includes(action)){s=start(+action);show();return}
 const r=step(s,{action,choice,...Object.fromEntries(Array.from(root.querySelectorAll('input'),i=>[i.name,i.value]))})
 if(r.error){root.querySelector('[role=status]').textContent=r.error;return}
 s=r.state;show()
 }
 show();return ()=>{root.onclick=root.onchange=null}
}
