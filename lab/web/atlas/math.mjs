const namespace = 'http://www.w3.org/1998/Math/MathML'
function m(tag, ...children) {
  const el = document.createElementNS(namespace, tag)
  el.append(...children)
  return el
}

function number(value) {
  const scientific = Math.abs(value) >= 1e6 || (value !== 0 && Math.abs(value) < 0.0001)
  const [digits, power] = (scientific ? Math.abs(value).toExponential() : String(Math.abs(value))).split('e')
  const mantissa = m('mn', digits.replace('.', ','))
  const magnitude = power === undefined ? mantissa :
    m('mrow', mantissa, m('mo','·'), m('msup', m('mn','10'), number(Number(power))))
  return value < 0 ? m('mrow', m('mo','−'), magnitude) : magnitude
}

function symbol(name) {
  if (name === 'sin θ') return m('mrow', m('mi','sin'), m('mo','⁡'), m('mi','θ'))
  if (name.startsWith('Δ')) return m('mrow',m('mi','Δ'),symbol(name.slice(1)))
  const [base,index] = name.split('_')
  if (!index) return m('mi',base)
  const sub = /^\d+$/.test(index) ? m('mn',index) :
    index === '0x' ? m('mrow',m('mn','0'),m('mi','x')) : m('mi',index)
  return m('msub',m('mi',base),sub)
}

function expression(node, values, factor = false) {
  if (typeof node === 'string') return values ? expression(values.get(node), null, factor) : symbol(node)
  if (typeof node === 'number') {
    if (factor && node < 0) return m('mrow',m('mo','('),number(node),m('mo',')'))
    return number(node)
  }
  const [op, ...parts] = node
  const term = v => expression(v, values)
  if (op === '/') return m('mfrac', ...parts.map(term))
  if (op === '^') return m('msup', expression(parts[0],values,true), term(parts[1]))
  if (op === 'abs') return m('mrow',m('mo','|'),term(parts[0]),m('mo','|'))
  const row = m('mrow')
  if (op === '*' && parts[0] === -1) {
    row.append(m('mo','−'))
    parts.shift()
  }
  parts.forEach((val,i) => {
    if (i) row.append(m('mo', {'*':'·','+':'+','-':'−'}[op]))
    row.append(expression(val, values, op === '*' || i > 0))
  })
  return factor && op !== '*' ? m('mrow',m('mo','('),row,m('mo',')')) : row
}

export const variable = name => m('math',symbol(name))
export function equation(card, worked = false) {
  const values = worked ? new Map(card.inputs.map(([name,,,v]) => [name,v])) : null
  const math = m('math',symbol(card.output[0]),m('mo','='),expression(card.rhs,values))
  math.setAttribute('display','block')
  return math
}

export function quantity([name,,unit,v]) {
  const math = m('math',symbol(name),m('mo','='),number(v))
  if (unit !== '1') math.append(m('mtext',' '+unit))
  return math
}
