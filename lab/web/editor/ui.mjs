export function el(tag, className = '', ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children.filter(child => child != null))
  return node
}

export function identify(node, label) {
  node.setAttribute('aria-label', label)
  return node
}

export function button(label, action, className = '', symbol) {
  const node = el('button', className, symbol ? icon(symbol) : null, label)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

export function iconButton(label, symbol, action) {
  const node = identify(button('', action, 'ed-icon', symbol), label)
  node.title = label
  return node
}

export function select(entries, value, onChange) {
  const node = el('select')
  for (const [id, label] of entries) {
    const option = el('option', '', label)
    option.value = id
    node.append(option)
  }
  node.value = value
  node.addEventListener('change', () => onChange(node.value))
  return node
}

export const field = (label, node, extra = '') => el('label', 'ed-field ' + extra, el('span', '', label), node)

export function liveNotice(role = 'alert') {
  const node = el('div', 'ed-notice')
  node.setAttribute('role', role)
  return node
}

const paths = {
  add: 'M12 5v14M5 12h14',
  remove: 'm6 6 12 12M18 6 6 18',
  reload: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  copy: 'M8 8h12v13H8zM4 16H3V3h12v1',
  import: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  split: 'M3 4h18v16H3zM13 4v16M6 8h4M6 12h4',
  form: 'M3 4h18v16H3zM7 9h10M7 14h7',
  bank: 'M4 6h16M4 12h16M4 18h16',
  check: 'm4 12 5 5L20 6',
  back: 'M20 12H4m7-7-7 7 7 7'
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  for (const [key, value] of Object.entries({
    viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.85',
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', width: 18, height: 18
  })) svg.setAttribute(key, value)
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', paths[name])
  svg.append(path)
  return svg
}
