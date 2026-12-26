// Accessible line drawings. Coordinates are local to the 360 by 200 view box.
export function figure(item) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 360 200')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', item.diagram)
  svg.setAttribute('class', 'wr-figure')

  function put(tag, attributes, style) {
    const node = document.createElementNS(ns, tag)
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
    if (style) node.setAttribute('class', 'wr-' + style)
    svg.append(node)
    return node
  }
  const path = (d, style) => put('path', { d }, style)
  const box = (x, y, width, height, style, rx = 3) => put('rect', { x, y, width, height, rx }, style)
  const dot = (cx, cy, style) => put('circle', { cx, cy, r: 4 }, style)
  function label(x, y, value, style) {
    const node = put('text', { x, y, 'text-anchor': 'middle' }, style)
    node.textContent = value
  }
  function arrow(x1, y1, x2, y2, style = 'blue') {
    path(`M${x1} ${y1} L${x2} ${y2}`, style)
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
    const tip = path('M-8 -4 L0 0 L-8 4', style)
    tip.setAttribute('transform', `translate(${x2} ${y2}) rotate(${angle})`)
  }

  switch (item.id) {
    case 'impact':
      path('M20 154 H193 Q245 154 278 97 L320 24')
      path('M20 163 H196 M30 163 l-8 9 M54 163 l-8 9 M78 163 l-8 9 M102 163 l-8 9 M126 163 l-8 9 M150 163 l-8 9 M174 163 l-8 9', 'fine')
      box(34, 116, 48, 38, 'object', 5)
      box(145, 104, 62, 50, 'object', 5)
      label(58, 141, 'm₁', 'blue')
      label(176, 135, 'm₂', 'blue')
      arrow(58, 93, 127, 93)
      label(93, 78, '6 м/с', 'blue')
      label(176, 88, 'v₂ = 0')
      path('M205 154 H335 M301 56 H335', 'dash')
      arrow(320, 151, 320, 59)
      arrow(320, 59, 320, 151)
      label(338, 111, 'h', 'blue')
      break
    case 'gas':
      path('M60 100 H156 V155 M60 45 H300 V155', 'dash')
      arrow(60, 155, 341, 155, 'axis')
      arrow(60, 155, 60, 12, 'axis')
      label(107, 20, 'p, кПа')
      label(335, 182, 'V, л')
      label(32, 51, '200')
      label(32, 106, '100')
      label(46, 178, '0')
      label(156, 179, '2')
      label(300, 179, '5')
      path('M156 100 V45 H300', 'blue')
      arrow(156, 94, 156, 68)
      arrow(161, 45, 230, 45)
      for (const [x, y, name] of [[156, 100, '1'], [156, 45, '2'], [300, 45, '3']]) {
        dot(x, y, 'node')
        label(x + 17, y + (name === '1' ? 10 : -9), name, 'blue')
      }
      break
    case 'circuit':
      path('M109 43 H44 V162 H142 M218 162 H316 V43 H246 M178 43 H123 M44 102 H142 M218 102 H316 M109 24 V62 M123 33 V53')
      label(91, 32, '+')
      label(142, 32, '−')
      label(116, 79, 'ε')
      box(178, 32, 68, 22, 'component', 0)
      label(212, 24, 'r')
      dot(44, 102, 'axis')
      dot(316, 102, 'axis')
      box(142, 86, 76, 32, 'object', 0)
      box(142, 146, 76, 32, 'component', 0)
      label(180, 108, 'R₁', 'blue')
      label(180, 168, 'R₂')
      break
    case 'lens':
      path('M19 88 H342', 'dash')
      path('M298 22 V161 M304 22 V161 M50 91 V183 M112 150 V183 M298 168 V183', 'fine')
      arrow(112, 150, 112, 24, 'axis')
      arrow(112, 24, 112, 150, 'axis')
      arrow(50, 88, 50, 67)
      arrow(298, 88, 298, 151)
      label(50, 50, '2 см', 'blue')
      label(256, 135, '6 см', 'blue')
      label(281, 17, 'Экран')
      label(130, 109, 'O')
      path('M50 174 H298 M54 170 l-8 8 M116 170 l-8 8 M302 170 l-8 8', 'fine')
      label(81, 162, 'a')
      label(205, 162, 'b')
      break
    case 'light':
      box(80, 23, 233, 140, 'fine', 36)
      box(114, 50, 9, 87, 'component')
      box(272, 50, 9, 87, 'component')
      label(120, 186, 'Катод')
      label(276, 186, 'Анод')
      for (const y of [36, 57, 78]) arrow(30, y, 110, y + 48)
      label(48, 25, 'Свет', 'blue')
      dot(156, 92, 'node')
      label(159, 72, 'e⁻', 'blue')
      arrow(168, 92, 229, 92)
      label(146, 130, '+')
      label(250, 130, '−')
      label(198, 131, 'U')
      break
    case 'loop':
      box(129, 14, 178, 172, 'field', 0)
      for (let x = 146; x < 307; x += 36) {
        for (let y = 30; y < 186; y += 35) path(`M${x - 4} ${y - 4} l8 8 m-8 0 l8 -8`, 'cross')
      }
      path('M129 14 V186 M307 14 V186', 'dash')
      box(67, 52, 97, 97, 'coil', 1)
      label(47, 107, 'a')
      label(328, 40, 'B', 'blue')
      arrow(58, 32, 116, 32)
      label(39, 37, 'v', 'blue')
      break
  }
  return svg
}
