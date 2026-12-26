import { axes, buildRange, fmt, valueAt } from './motion.mjs'

export function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function svg(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  if (text !== undefined) node.textContent = text
  return node
}

export function description(key, points) {
  const { name, unit } = axes[key]
  const values = points.map(([t, y]) => `при t = ${fmt(t)} с — ${fmt(y)} ${unit}`)
  return `${name}. ${values.join('. ')}. Точки соединены отрезками.`
}

export function table(key, points, title) {
  const { symbol, unit } = axes[key]
  const details = el('details', 'g-table')
  const grid = el('table')
  grid.append(el('caption', '', `${title}. Точки соединены отрезками.`))
  for (const [index, heading] of ['t, с', `${symbol}, ${unit}`].entries()) {
    const tr = el('tr')
    const th = el('th', '', heading)
    th.scope = 'row'
    tr.append(th, ...points.map(p => el('td', '', fmt(p[index]))))
    grid.append(tr)
  }
  details.append(el('summary', '', 'Таблица точек'), grid)
  return details
}

// Use the same scale on every choice, plot the time axis at zero and
// place tick labels in the margin to keep them clear of the curve.
export function ticks(values) {
  const levels = [...new Set([0, ...values])].sort((a, b) => a - b)
  const min = levels[0], max = levels.at(-1)
  if (min === max) return [-1, 0, 1]
  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b)
  const step = levels.reduce((g, y) => gcd(g, Math.abs(y)), 0)
  if ((max - min) / step > 6) return levels
  return Array.from({ length: 1 + (max - min)/step }, (_, i) => min + i*step)
}

export function plot(key, points, { levels, solution, probe = false, build = false } = {}) {
  const { symbol, unit } = axes[key]
  const times = points.at(-1)[0]
  const ys = build
    ? Array.from({ length: 8 }, (_, i) => buildRange[0] + 2*i)
    : ticks(levels || points.map(p => p[1]))
  const x = t => 43 + t * 213 / times
  const y = v => 165 - (v - ys[0]) * 127 / (ys.at(-1) - ys[0])
  const path = vertices => vertices.map(([t, v]) => `${x(t)},${y(v)}`).join(' ')
  const title = description(key, points)
  const chart = svg('svg', { viewBox: '0 0 300 200', class: 'g-plot', role: 'img', 'aria-label': title })
  chart.append(svg('title', {}, title))
  const line = (x1, y1, x2, y2, style) => svg('line', { x1, y1, x2, y2, class: style })
  const label = (px, py, text, anchor = 'middle', style = 'g-tick') =>
    svg('text', { x: px, y: py, class: style, 'text-anchor': anchor }, text)

  for (const value of ys) {
    chart.append(line(39, y(value), x(times), y(value), 'g-gridline'),
      label(33, y(value) + 5, fmt(value), 'end'))
  }
  for (let t = 0; t <= times; t++) {
    chart.append(line(x(t), 38, x(t), 169, 'g-gridline'), label(x(t), 188, fmt(t)))
  }
  if (solution?.parts) {
    for (const { a, b, area } of solution.parts) {
      const vertices = [[a[0], 0], a, b, [b[0], 0]]
      const positive = area > 0
      chart.append(svg('polygon', { points: path(vertices), class: positive ? 'g-positive' : 'g-negative' }))
      const middle = a[1] === b[1] ? (a[0]+b[0])/2
        : a[0] + (b[0]-a[0]) * (a[1] ? 1/3 : 2/3)
      const level = a[1] === b[1] ? a[1]/2 : (a[1] + b[1])/3
      chart.append(label(x(middle), y(level)+5, positive ? '+' : '−', 'middle', 'g-sign'))
    }
  }
  if (solution?.triangle) {
    const [a, b] = solution.triangle
    chart.append(svg('polygon', { points: path([a, [b[0], a[1]], b]), class: 'g-triangle' }))
  }

  const base = y(0)
  chart.append(
    svg('path', { class: 'g-axis', d: `M43 171V24m-4 7 4-7 4 7M39 ${base}H289m-7 -4 7 4-7 4` }),
    label(8, 16, `${symbol}, ${unit}`, 'start', 'g-unit'),
    label(295, 188, 't, с', 'end', 'g-unit'),
    svg('polyline', { points: path(points), class: 'g-curve' })
  )
  for (const [t, value] of points) {
    chart.append(svg('circle', { cx: x(t), cy: y(value), r: 3.7, class: 'g-dot' }))
  }

  if (!probe) return { chart }
  const guide = line(0, 38, 0, 165, 'g-guide')
  const marker = svg('circle', { r: 5.3, class: 'g-cursor' })
  chart.append(guide, marker)
  function move(time) {
    const value = valueAt(points, time)
    guide.setAttribute('x1', x(time))
    guide.setAttribute('x2', x(time))
    marker.setAttribute('cx', x(time))
    marker.setAttribute('cy', y(value))
    return `t = ${fmt(time)} с  ·  ${symbol} = ${fmt(value)} ${unit}`
  }
  return { chart, move }
}
