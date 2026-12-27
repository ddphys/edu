import { task, md, tex, answerForm, hints, theme } from '../lib.mjs'

const t = task('l1t1')

// A node is a skill, not a lesson. States are made up to show how the map would look.
const NODES = [
  { id: 'x0', x: 110, y: 150, s: 'own', title: 'Где тело было', what: 'Читать начальную координату из x(t)', f: 'x(0) = x_0' },
  { id: 'v0', x: 300, y: 90, s: 'help', title: 'Начальная скорость', what: 'Читать v₀ₓ из x(t) вместе со знаком', f: 'v_{0x}' },
  { id: 'ax', x: 300, y: 250, s: 'now', title: 'Ускорение', what: 'Читать aₓ из x(t)', f: 'x = \\dots + \\dfrac{a_x}{2}\\,t^2' },
  { id: 'path', x: 500, y: 170, s: 'own', title: 'Путь разгона', what: 'Находить путь при старте из покоя', f: 's = \\dfrac{at^2}{2}' },
  { id: 'fma', x: 680, y: 90, s: 'new', title: 'F = ma', what: 'Связывать силу и ускорение', f: 'a = \\dfrac{F}{m}' },
  { id: 'mg', x: 680, y: 270, s: 'new', title: 'Сила тяжести', what: 'Отличать силу тяжести от веса', f: 'F = mg' },
  { id: 'ek', x: 870, y: 110, s: 'new', title: 'Кинетическая энергия', what: 'Считать энергию движения', f: 'E_k = \\dfrac{mv^2}{2}' },
  { id: 'ep', x: 870, y: 250, s: 'new', title: 'Потенциальная энергия', what: 'Выбирать нулевой уровень', f: 'E_p = mgh' },
  { id: 'cons', x: 1060, y: 180, s: 'soon', title: 'Сохранение энергии', what: 'Урок ещё не написан', f: 'E = \\mathrm{const}' },
]
const EDGES = [['x0', 'v0'], ['x0', 'ax'], ['v0', 'path'], ['ax', 'path'], ['ax', 'fma'], ['path', 'fma'], ['fma', 'ek'], ['mg', 'fma'], ['mg', 'ep'], ['ek', 'cons'], ['ep', 'cons']]
const STATE = { own: 'получается сам', help: 'с подсказкой', now: 'сейчас', new: 'не начато', soon: 'будет позже' }
const at = (id) => NODES.find((n) => n.id === id)

const map = `<div class="mapbox"><svg viewBox="0 0 1160 360" class="map" role="group" aria-label="Карта умений по механике">
  <g class="zones"><text x="40" y="34">Кинематика</text><text x="640" y="34">Динамика</text><text x="830" y="34">Энергия</text></g>
  ${EDGES.map(([a, b]) => `<path class="edge ${at(a).s === 'own' && at(b).s !== 'soon' ? 'lit' : ''}" d="M${at(a).x} ${at(a).y}C${(at(a).x + at(b).x) / 2} ${at(a).y} ${(at(a).x + at(b).x) / 2} ${at(b).y} ${at(b).x} ${at(b).y}"/>`).join('')}
  ${NODES.map((n) => `<g class="node s-${n.s}" data-node="${n.id}" tabindex="0" role="button" aria-label="${n.title}: ${STATE[n.s]}" transform="translate(${n.x} ${n.y})"><circle r="34" class="halo"/><circle r="17" class="core"/><text y="54">${n.title}</text></g>`).join('')}
</svg></div>`

const panels = NODES.map(
  (n) => `<div class="info" data-info="${n.id}" ${n.id === 'ax' ? '' : 'hidden'}>
  <span class="tag s-${n.s}">${STATE[n.s]}</span>
  <h2>${n.title}</h2>
  <p>${n.what}.</p>
  <div class="info__f">${tex(n.f, true)}</div>
  ${n.s === 'soon' ? '<p class="muted">Здесь появится задача, когда преподаватель напишет урок.</p>' : `<a href="#" class="btn btn--main" data-go="task">${n.s === 'own' ? 'Проверить себя ещё раз' : 'Решить задачу'}</a>`}
</div>`,
).join('')

export default {
  id: 'd-map',
  name: 'Г · Карта умений',
  fonts: ['onest', 'mono'],
  screens: [['home', 'Карта'], ['task', 'Задача']],
  script: `
(() => {
  const pick = (id) => {
    document.querySelectorAll('[data-info]').forEach((p) => (p.hidden = p.dataset.info !== id))
    document.querySelectorAll('[data-node]').forEach((n) => n.classList.toggle('sel', n.dataset.node === id))
  }
  document.querySelectorAll('[data-node]').forEach((n) => {
    n.addEventListener('click', () => pick(n.dataset.node))
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(n.dataset.node) } })
  })
  pick('ax')
  document.addEventListener('answered', (e) => {
    if (!e.detail.ok || e.detail.id !== 'l1t1') return
    const n = document.querySelector('[data-node=ax]')
    n.classList.remove('s-now'); n.classList.add('s-own')
    const tag = document.querySelector('[data-info=ax] .tag')
    tag.textContent = 'получается сам'; tag.className = 'tag s-own'
    document.querySelector('.unlock').hidden = false
  })
})()
`,
  css: `
${theme(
  '--bg:#0d1020;--panel:#161a2e;--ink:#e8eaf6;--muted:#969dbd;--line:#2a3050;--own:#62dcab;--help:#f0c36b;--now:#8ea6ff;--idle:#4a5378;--main:#8ea6ff;--main-ink:#0b1030;--field:#0f1326',
  '--bg:#f3f4f9;--panel:#fff;--ink:#14172a;--muted:#5a607a;--line:#d9dcea;--own:#0e8a62;--help:#a26b00;--now:#3450d8;--idle:#a7adc6;--main:#3450d8;--main-ink:#fff;--field:#fff',
  'dark',
)}
body{font-family:Onest,system-ui,sans-serif}
.bar{display:flex;align-items:center;gap:18px;padding:12px clamp(16px,3vw,32px);border-bottom:1px solid var(--line)}
.brand{font-weight:800;text-decoration:none;font-size:19px}
.bar nav{margin-left:auto;display:flex;gap:6px;align-items:center}
.bar nav a{padding:10px 12px;text-decoration:none;color:var(--muted)}.bar nav a.on{color:var(--ink)}
.home{padding:28px clamp(16px,3vw,32px) 64px;max-width:1280px;margin:0 auto}
.head{display:flex;gap:24px;align-items:end;justify-content:space-between;flex-wrap:wrap}
h1{font-size:clamp(26px,3.6vw,38px);font-weight:750;letter-spacing:-.02em}
.muted{color:var(--muted)}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-family:JBMono,monospace;font-size:12px;color:var(--muted)}
.legend span::before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:var(--c)}
.mapbox{overflow-x:auto;margin:18px -4px}
.map{width:100%;min-width:900px;display:block}
.zones text{fill:var(--muted);font:600 13px JBMono,monospace}
.edge{fill:none;stroke:var(--line);stroke-width:2}
.edge.lit{stroke:var(--own);opacity:.55}
.node{cursor:pointer;--c:var(--idle)}
.node text{fill:var(--ink);font:500 14px Onest,sans-serif;text-anchor:middle}
.node .core{fill:var(--c)}
.node .halo{fill:var(--c);opacity:.12}
.node.sel .halo,.node:hover .halo{opacity:.34}
.node.sel .core{stroke:var(--ink);stroke-width:3}
.s-own{--c:var(--own)}.s-help{--c:var(--help)}.s-now{--c:var(--now)}.s-new{--c:var(--idle)}.s-soon{--c:var(--idle)}
.s-soon .core{fill:none;stroke:var(--idle);stroke-width:2;stroke-dasharray:4 4}
.s-new .core,.s-new .halo{opacity:.8}.s-new .halo{opacity:.12}
.info{background:var(--panel);border-radius:18px;padding:22px 26px;display:grid;grid-template-columns:1fr auto;gap:4px 32px;align-items:center}
.info>*{grid-column:1;margin:0}
.info .info__f{grid-column:2;grid-row:1/4}
.info .btn{justify-self:start;margin-top:10px}
.info h2{font-size:24px}
.tag{font:600 12px JBMono,monospace;color:var(--c);justify-self:start}
.btn--main{background:var(--main);color:var(--main-ink)}
.work{max-width:720px;margin:0 auto;padding:28px 16px 80px}
.crumb{font:500 13px JBMono,monospace;color:var(--muted)}
.crumb a{color:var(--now)}
.card{background:var(--panel);border-radius:18px;padding:26px clamp(18px,4vw,32px);margin-top:14px;font-size:18px}
.card h1{font-size:28px;margin-bottom:10px}
.hint,.solution{border-top:1px solid var(--line);padding:10px 0;font-size:16px}
[data-state=ok] .answer__fb{color:var(--own)}[data-state=wrong] .answer__fb,[data-state=empty] .answer__fb{color:var(--help)}
.unlock{margin-top:18px;border:1px solid var(--own);border-radius:14px;padding:14px 18px}
@media (max-width:700px){.info{grid-template-columns:1fr}.info .info__f{grid-column:1;grid-row:auto}.bar nav a{padding:10px 6px}}
`,
  body: `
<header class="bar"><a href="#" class="brand" data-go="home">ddphys</a>
  <nav><a href="#" data-go="home">Карта</a><a href="#" data-go="task">Задача</a><button type="button" class="btn btn--quiet" data-theme-toggle>Тема</button></nav></header>

<section data-screen="home" class="home">
  <div class="head">
    <div><h1>Что вы уже умеете в механике</h1><p class="muted">Нажмите на точку, чтобы увидеть умение и задачу к нему. Состояния на карте приведены для примера.</p></div>
    <div class="legend"><span style="--c:var(--own)">сам</span><span style="--c:var(--help)">с подсказкой</span><span style="--c:var(--now)">сейчас</span><span style="--c:var(--idle)">не начато</span></div>
  </div>
  ${map}
  ${panels}
</section>

<section data-screen="task">
  <div class="work">
    <div class="crumb"><a href="#" data-go="home">Карта</a> / Кинематика / Ускорение</div>
    <div class="card" data-problem>
      <h1>${t.title}</h1>
      ${md(t.text)}
      ${answerForm('l1t1', { unit: tex('\\text{м/с}^2') })}
      ${hints('l1t1')}
      <div class="unlock" hidden><b>Открылось на карте:</b> связь с F = ma. <br><a href="#" class="btn btn--quiet" data-go="home" style="padding:0">Посмотреть карту</a></div>
    </div>
  </div>
</section>
`,
}
