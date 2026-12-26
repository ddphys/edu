// Original diagrams use only local SVG geometry. Reading order and controls live in HTML.
function svg(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
function canvas(box, className, ...children) {
  return svg('svg', {
    viewBox: box, class: className, fill: 'none', 'aria-hidden': 'true',
    'stroke-linejoin': 'round', 'stroke-linecap': 'round', focusable: 'false'
  }, ...children)
}
const p = (d, fill = 'none', stroke = 'none', width = 2) =>
  svg('path', { d, fill, stroke, 'stroke-width': width })
const c = (cx, cy, r, fill, stroke = 'none', width = 2) =>
  svg('circle', { cx, cy, r, fill, stroke, 'stroke-width': width })
const paths = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  route: 'M8 5h11M8 12h8M8 19h11M3 5h.1M3 12h.1M3 19h.1',
  focus: 'M3 4h18v16H3zM15 4v16M15 10h6M15 15h6',
  lift: 'm6 12 6-6 6 6M6 18l6-6 6 6',
  glow: 'M12 2q0 10 10 10-10 0-10 10 0-10-10-10Q12 12 12 2z',
  sweep: 'M3 18h18M3 12h12M3 6h6',
  heart: 'M12 20.6 4.2 13C-2.1 6.8 6.1-.6 12 5.9 17.9-.6 26.1 6.8 19.8 13z',
  back: 'M4 5v6h6M4 11l3-4a8 8 0 1 1-1 10',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6',
  play: 'm7 4 12 8-12 8z'
}
export function icon(name, solid = false) {
  return canvas('0 0 24 24', 'ds-icon', p(paths[name], solid ? 'currentColor' : 'none', 'currentColor', 1.9))
}

const white = '#fff', lime = '#cefa83', blue = '#2f54eb', ink = '#162858', lilac = '#b2bdff'
const line = (d, color = ink, width = 2) => p(d, 'none', color, width)

export function trajectory() {
  const arc = 'M14 163Q103 -109 192 163Q248 4 304 163Q341 82 378 163'
  return canvas('0 0 400 198', 'ds-trajectory',
    line('M6 164h389M103 15v157M41 98h214M248 76v96M341 119v53', '#ffffff36', 1),
    line('M14 159v10m89-10v10m89-10v10m56-10v10m56-10v10m37-10v10m37-10v10', '#ffffff90', 1.5),
    svg('path', { d: arc, stroke: white, 'stroke-width': 2, 'stroke-dasharray': '4 7' }),
    c(14,163,5,white), c(192,163,5,white), c(304,163,5,white), c(378,163,4,white),
    c(48,79,9,blue,'#ffffff8a'), c(69,47,12,blue,white), c(103,27,15,blue,white),
    line('M148 58l49 76m-17-5 17 5 2-18',lime,3),
    c(148,62,24,lime), p('M129 76q32 2 35-32a24 24 0 0 1-35 32','#96df62'),
    line('M134 58q2-7 10-9',white,4), c(248,83,11,blue,white), c(341,122,7,blue,white)
  )
}

function train() {
  return [
    line('M18 92h206M51 99h62m18 0h54',ink),
    p('M45 36h91c21 0 40 14 62 34q10 10-6 13H45',white,ink,2.5),
    p('M45 70h153q9 9-6 13H45',blue),
    p('M148 44q16 3 37 19h-25l-14-14q-4-5 2-5M60 48h23v13H60zM91 48h24v13H91z',ink),
    p('M124 46h13v36h-13z',lilac,ink), line('M45 83h146',ink,2.5),
    line('M15 49h32M4 59h28M25 71h33',blue,3),
    c(84,86,6,ink),c(84,86,2,white),c(158,86,6,ink),c(158,86,2,white)
  ]
}
function rocket() {
  return [
    line('M78 64l26-26M145 80l-18 18M52 78l14-14M157 29h12m-6-6v12M78 30h8m-4-4v8',ink,1.7),
    svg('g',{transform:'rotate(39 118 60)'},
      p('M105 53 88 68v20l19-10h22l19 10V68l-17-15','#ff855a',ink,2.5),
      p('M104 78Q96 36 118 6q22 30 14 72z',white,ink,2.5),
      p('M107 28q4-14 11-22 7 8 11 22z','#ff855a',ink),
      c(118,48,9,'#aed7ff',ink,2.5),line('M115 47l3-3',white,2),
      p('M108 78h20l-2 7h-16z',ink),
      p('M112 90q-3 8 6 24 9-16 6-24','#ff855a',ink),
      line('M118 90v11','#ffd148',4))
  ]
}
function crate() {
  return [
    line('M33 91h174M53 97h39m42 0h35'),p('M92 36h51v53H92z','#ffcf83',ink,2.5),
    p('m92 36 14-9h50l-13 9z',white,ink),p('m143 36 13-9v53l-13 9z','#ef9b55',ink),
    line('M99 43h37v39H99zm0 0 37 39m0-39L99 82','#a35927',3),
    line('M79 60H40m10-10L40 60l10 10',ink,4),
    line('M167 60h54l-10-10m10 10-10 10',blue,4)
  ]
}
function cart() {
  return [
    line('M22 93h195M60 100h73M35 63h34m-24-9h14M164 48h42m-10-9 10 9-10 9'),
    p('M69 67h101v10H69z',blue,ink),
    ...[88,150].flatMap(x=>[c(x,84,9,ink),c(x,84,4,white)]),
    p('M80 65l8-27h24l8 27z',white,ink,2.5),c(100,33,5,'none',ink,3),
    p('M119 65l8-27h24l8 27z','#ffbb49',ink,2.5),c(139,33,5,'none',ink,3)
  ]
}
function ball() {
  return [
    line('M23 37h45M54 48h35M37 68h43M56 81h14',ink,2.5),
    line('M171 58h39l-10-10m10 10-10 10',blue,3.5),
    c(124,58,36,'#ff945d',ink,2.5),
    p('M98 83q44 8 51-50a36 36 0 0 1-51 50','#e5673a'),
    line('M91 45q35 20 66 26M112 25q32 30 25 66M89 63q25 1 32 30M129 23q-1 32 31 32',ink,2.4),
    line('M105 36q4-4 9-5',white,3)
  ]
}
function sled() {
  return [
    line('M29 95h188m-177 7h76m39 0h29M26 67h42m-23-9h14M64 31h14m-7-7v14m117 9h10m-5-5v10'),
    p('M74 57h93v10H74z','#ff956d',ink,2.5),
    line('M91 68v18m61-18v18M71 88h99q18 0 16-18-2-8-10-5',ink,4),
    line('m96 67 20 19m31-19-20 19',ink,2.5),
    p('M100 31h41v25h-41z',white,ink,2.5),p('M97 26h47v10H97z',blue,ink),line('M120 27v28',blue,5)
  ]
}

export function drawing(index) {
  const shapes = [train, rocket, crate, cart, ball, sled][index]()
  return canvas('0 0 240 116', 'ds-sketch', ...shapes)
}
