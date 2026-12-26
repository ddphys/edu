export const limits = {
  u: [1, 12, 0.1],
  r1: [1, 200, 1],
  r2: [1, 200, 1]
}
export const meters = {
  i: 'I · Общий ток', i1: 'I₁ · Ток через R₁', i2: 'I₂ · Ток через R₂',
  u1: 'U₁ · Напряжение на R₁', u2: 'U₂ · Напряжение на R₂'
}
export const goals = [
  { title: 'Ток и напряжение', fixed: 6, targets: { i: 0.1, u1: 2 } },
  { title: 'Два тока', targets: { i: 0.3, i1: 0.1 } }
]
export const questions = [
  {
    text: 'В параллельной цепи U = 6 В, R₁ = 12 Ом. R₂ выросло с 12 до 24 Ом. Что стало с током через R₁ и общим током?',
    options: ['Оба уменьшились', 'Оба остались прежними', 'Первый не изменился, общий уменьшился'],
    correct: 2, why: 'На R₁ те же 6 В, поэтому I₁ = 0,5 А. Во второй ветви вместо 0,5 А теперь 0,25 А. Общий ток снизился с 1 до 0,75 А.'
  },
  {
    text: 'В двух моделях U = 6 В. В первой два резистора по 3 Ом соединены последовательно, во второй два по 12 Ом — параллельно. Общий ток в обеих равен 1 А. Где через R₁ идёт больший ток?',
    options: ['В первой модели', 'Во второй модели', 'Токи одинаковы'],
    correct: 0, why: 'В первой модели через оба резистора проходит весь ток 1 А. Во второй он делится поровну, по 0,5 А в каждой ветви.'
  },
  {
    text: 'Два резистора соединены последовательно. Напряжение источника и R₁ остались прежними, а R₂ удвоилось. Как изменились ток через R₁ и напряжение на нём?',
    options: ['Ток уменьшился, напряжение выросло', 'Оба уменьшились', 'Оба остались прежними'],
    correct: 1, why: 'Общее сопротивление выросло. Ток в единственном контуре уменьшился, поэтому при прежнем R₁ уменьшилось и U₁ = I · R₁.'
  }
]

export function decimal(raw) {
  if (typeof raw !== 'string' || raw.length > 18 || !/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw.trim())) return null
  return Number(raw.trim().replace(',', '.'))
}

export function allowed(key, value) {
  const [min, max, step] = limits[key]
  return Number.isFinite(value) && value >= min && value <= max &&
    Number.isInteger(step === 1 ? value : value * 10)
}

function validCircuit(c) {
  return ['series','parallel'].includes(c?.scheme) && Object.keys(limits).every(k => allowed(k,c[k]))
}

export function solve(c) {
  if (!validCircuit(c)) throw new RangeError('Outside model limits')
  const {scheme, u, r1, r2} = c
  if (scheme === 'series') {
    const r = r1 + r2, i = u / r
    return {r, i, i1:i, i2:i, u1:i*r1, u2:i*r2}
  }
  const i1 = u/r1, i2 = u/r2
  return {r:r1*r2/(r1+r2), i:i1+i2, i1, i2, u1:u, u2:u}
}

export const units = key => key.startsWith('u') ? ['В','мВ'] : ['А','мА']
export const within = (value, target) => Math.abs(value-target) <= target*(0.01 + 1e-14)
export function grade(p) {
  const number = decimal(p.answer)
  if (!(number > 0) || !Object.hasOwn(meters,p.meter) || ![0,1].includes(p.scale)) return null
  const actual = solve(p)[p.meter] * (p.scale ? 1000 : 1)
  return {actual, ok:within(number,actual)}
}

export function initial() {
  const start = {scheme:'series', u:6, r1:30, r2:30}
  return {
    version:1, mode:'predict',
    predict:{...start,r1:20,r2:40,meter:'i',scale:1,answer:'',checked:false},
    goal:0, designs:[{...start},{...start,scheme:'parallel'}],
    question:0, choices:questions.map(() => null)
  }
}

// Only restore known fields. Incompatible snapshots must not be overwritten silently.
export function restore(raw) {
  const state = initial()
  if (raw && raw.constructor === Object && !Object.keys(raw).length) return state
  const p = raw?.predict
  if (raw?.version !== 1 || !['predict','design'].includes(raw.mode) ||
      !validCircuit(p) || !Object.keys(meters).includes(p.meter) ||
      ![0,1].includes(p.scale) || typeof p.checked !== 'boolean' ||
      (p.answer !== '' && !grade(p)) || (p.checked && !p.answer) ||
      ![0,1].includes(raw.goal) || !Array.isArray(raw.designs) ||
      !goals.every((g,i) => validCircuit(raw.designs[i]) && (!g.fixed || raw.designs[i].u === g.fixed)) ||
      !questions.some((_,i) => i === raw.question) || !Array.isArray(raw.choices) ||
      !questions.every((q,i) => raw.choices[i] === null || q.options.some((_,j) => j === raw.choices[i]))) {
    throw new Error('Unsupported snapshot')
  }
  const copy = (dest,src) => {
    for (const k of Object.keys(dest)) dest[k] = src[k]
  }
  copy(state.predict,p)
  state.designs.forEach((d,i) => copy(d,raw.designs[i]))
  state.choices = raw.choices.slice(0,questions.length)
  return {...state, mode:raw.mode, goal:raw.goal, question:raw.question}
}

// Keep at most one pending snapshot and stop the queue on any failed write.
export function writer(save, status) {
  let active = false, pending, stopped = false
  return {
    async push(state) {
      if (stopped) return
      pending = structuredClone(state)
      if (active) return
      active = true
      status('saving')
      try {
        while (pending && !stopped) {
          const snapshot = pending
          pending = null
          await save(snapshot)
        }
        if (!stopped) status('saved')
      } catch (error) {
        if (!stopped) status(error?.status === 409 ? 'conflict' : 'error')
        stopped = true
      } finally {
        active = false
      }
    },
    stop() { stopped = true; pending = null }
  }
}
