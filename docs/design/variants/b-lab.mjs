import { task, md, tex, answerForm, hints, theme } from '../lib.mjs'

const t = task('l1t1')

// The stage stays dark: colour tells position, velocity and acceleration apart.
const stage = `<div class="stage" data-sim>
  <svg viewBox="0 0 640 170" class="track" role="img" aria-label="Тележка на оси x">
    <line x1="20" y1="120" x2="620" y2="120" class="s-axis"/>
    <g class="s-ticks">${[-1, 0, 1, 2, 3, 4, 5, 6, 7].map((m) => `<line x1="${110 + m * 60}" y1="115" x2="${110 + m * 60}" y2="126"/><text x="${110 + m * 60}" y="146">${m < 0 ? '−1' : m}</text>`).join('')}</g>
    <g data-cart>
      <rect x="-26" y="84" width="52" height="26" rx="6" class="s-cart"/><circle cx="-13" cy="113" r="6" class="s-wheel"/><circle cx="13" cy="113" r="6" class="s-wheel"/>
      <g data-v><line x1="0" y1="64" x2="0" y2="64" class="s-v"/><path d="" class="s-vh"/><text y="50" class="s-vt">v</text></g>
    </g>
    <text x="620" y="146" class="s-unit">x, м</text>
  </svg>
  <svg viewBox="0 0 640 220" class="graph" role="img" aria-label="График координаты от времени">
    <g class="s-grid">${[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5].map((s) => `<line x1="${48 + s * 380}" y1="14" x2="${48 + s * 380}" y2="190"/>`).join('')}${[0, 2, 4].map((x) => `<line x1="48" y1="${180 - x * 30}" x2="620" y2="${180 - x * 30}"/>`).join('')}</g>
    <g class="s-labels">${[0, 0.5, 1, 1.5].map((s) => `<text x="${48 + s * 380}" y="208">${String(s).replace('.', ',')}</text>`).join('')}${[0, 2, 4].map((x) => `<text x="32" y="${185 - x * 30}">${x}</text>`).join('')}<text x="614" y="172">t, с</text><text x="30" y="16">x, м</text></g>
    <path class="s-curve" d="${Array.from({ length: 61 }, (_, i) => {
      const s = i * 0.025
      const x = 2 - 6 * s + 4 * s * s
      return `${i ? 'L' : 'M'}${(48 + s * 380).toFixed(1)} ${(180 - x * 30).toFixed(1)}`
    }).join('')}"/>
    <circle r="7" class="s-dot" data-dot/>
  </svg>
  <div class="controls">
    <button type="button" class="play" data-play aria-label="Запустить движение">▶</button>
    <input type="range" id="sim-t" min="0" max="1.5" step="0.01" value="0" aria-label="Время, секунды">
    <output data-out="t">t = 0,00 с</output>
  </div>
  <dl class="readout">
    <div class="c-x"><dt>координата</dt><dd data-out="x">2,00 м</dd></div>
    <div class="c-v"><dt>скорость vₓ</dt><dd data-out="v" data-locked>после ответа</dd></div>
    <div class="c-a"><dt>ускорение aₓ</dt><dd data-out="a" data-locked>после ответа</dd></div>
  </dl>
</div>`

const script = `
(() => {
  let open = false, raf = 0
  const f = (n, d = 2) => n.toFixed(d).replace('.', ',').replace('-', '−')
  const sims = () => document.querySelectorAll('[data-sim]')
  const draw = (box, t) => {
    const x = 2 - 6 * t + 4 * t * t, v = -6 + 8 * t
    box.querySelector('[data-cart]').setAttribute('transform', 'translate(' + (110 + x * 60) + ' 0)')
    const len = v * 14, g = box.querySelector('[data-v]')
    g.querySelector('line').setAttribute('x2', len)
    g.querySelector('path').setAttribute('d', Math.abs(len) < 4 ? '' : 'M' + len + ' 64l' + (v > 0 ? -10 : 10) + ' -6v12z')
    g.querySelector('text').setAttribute('x', len / 2)
    const dot = box.querySelector('[data-dot]')
    dot.setAttribute('cx', 48 + t * 380); dot.setAttribute('cy', 180 - x * 30)
    box.querySelector('[data-out=t]').textContent = 't = ' + f(t) + ' с'
    box.querySelector('[data-out=x]').textContent = f(x) + ' м'
    box.querySelector('[data-out=v]').textContent = open ? f(v, 1) + ' м/с' : 'после ответа'
    box.querySelector('[data-out=a]').textContent = open ? '8 м/с²' : 'после ответа'
  }
  sims().forEach((box) => {
    const range = box.querySelector('input[type=range]')
    draw(box, +range.value)
    range.addEventListener('input', () => { cancelAnimationFrame(raf); draw(box, +range.value) })
    box.querySelector('[data-play]').addEventListener('click', () => {
      cancelAnimationFrame(raf)
      const start = performance.now()
      const step = (now) => {
        const t = Math.min(1.5, (now - start) / 2400)
        range.value = t; draw(box, t)
        if (t < 1.5) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    })
  })
  document.addEventListener('answered', (e) => {
    if (!e.detail.ok) return
    open = true
    sims().forEach((box) => { draw(box, +box.querySelector('input[type=range]').value); box.querySelectorAll('[data-locked]').forEach((n) => n.removeAttribute('data-locked')) })
  })
  document.addEventListener('click', (e) => {
    const p = e.target.closest('[data-guess]')
    if (!p) return
    p.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === p))
    const out = p.closest('.predict').querySelector('.predict__out')
    out.hidden = false
    out.textContent = p.dataset.guess === 'back' ? 'Так и есть: вначале тележка едет против оси. Нажмите ▶ и посмотрите, где она развернётся.' : 'Нажмите ▶ и сравните с прогнозом. Знак слагаемого −6t задаёт, куда тележка едет вначале.'
  })
})()
`

const mini = (kind) =>
  ({
    motion: `<svg viewBox="0 0 320 150"><path d="M20 30Q110 190 300 20" class="m-path"/>${[[20, 30], [62, 82], [108, 106], [160, 106], [214, 88], [262, 55], [300, 20]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" class="m-dot" style="opacity:${0.3 + i * 0.11}"/>`).join('')}<path d="M160 106h70" class="m-v"/><path d="M236 106l-11-6v12z" class="m-vh"/></svg>`,
    newton: `<svg viewBox="0 0 320 150"><line x1="20" y1="112" x2="300" y2="112" class="m-axis"/><rect x="104" y="62" width="80" height="50" rx="6" class="m-box"/><path d="M186 87h84" class="m-a"/><path d="M278 87l-12-7v14z" class="m-ah"/><text x="252" y="72" class="m-t">F</text><text x="136" y="94" class="m-t">m</text></svg>`,
    energy: `<svg viewBox="0 0 320 150"><path d="M20 30C90 30 110 120 170 120S250 70 300 60" class="m-path"/><circle cx="52" cy="28" r="14" class="m-ball"/><line x1="52" y1="44" x2="52" y2="120" class="m-h"/><line x1="20" y1="134" x2="300" y2="134" class="m-axis"/><text x="60" y="92" class="m-t">h</text></svg>`,
  })[kind]

export default {
  id: 'b-lab',
  name: 'Б · Лаборатория',
  fonts: ['golos'],
  screens: [['home', 'Явления'], ['task', 'Задача с моделью']],
  script,
  css: `
${theme(
  '--bg:#e9edf4;--panel:#fff;--ink:#111a2e;--muted:#56607a;--line:#d3d9e6;--accent:#2b4ee0;--accent-ink:#fff;--ok:#0b7a5c;--warn:#9a4a00;--field:#fff',
  '--bg:#070b16;--panel:#121a2e;--ink:#e7ebf5;--muted:#9aa5c0;--line:#28324c;--accent:#8aa1ff;--accent-ink:#0a1030;--ok:#4fd6a6;--warn:#ffb265;--field:#0d1426',
)}
:root{--stage:#0f1830;--stage-ink:#dfe6fb;--stage-line:#2a3657;--x:#ffc247;--v:#3fd8b0;--a:#ff7a6b}
body{font-family:Golos,system-ui,sans-serif}
.bar{display:flex;align-items:center;gap:20px;padding:12px clamp(16px,3vw,32px)}
.brand{font-weight:800;font-size:20px;text-decoration:none}
.bar nav{margin-left:auto;display:flex;gap:4px;align-items:center}
.bar nav a{padding:10px 14px;text-decoration:none;border-radius:8px;color:var(--muted)}
.bar nav a.on{background:var(--panel);color:var(--ink)}
.home{max-width:1180px;margin:0 auto;padding:24px clamp(16px,3vw,32px) 80px}
h1{font-size:clamp(30px,5vw,56px);font-weight:850;letter-spacing:-.035em;max-width:14em}
.lead{font-size:18px;color:var(--muted);max-width:36em}
.scenes{display:grid;grid-template-columns:1.5fr 1fr;gap:16px;margin-top:28px}
.scene{display:flex;flex-direction:column;background:var(--stage);color:var(--stage-ink);border-radius:18px;padding:20px 24px;text-decoration:none;min-height:240px}
.scene--big{grid-row:span 2}
.scene svg{width:100%;margin:auto 0}
.scene h2{font-size:22px;font-weight:750}
.scene p{margin:4px 0 0;color:#9fabd0;font-size:15px}
.scene--big h2{font-size:30px}
.m-path,.m-axis{fill:none;stroke:#5c6a96;stroke-width:2}
.m-dot{fill:var(--x)}.m-ball{fill:var(--x)}.m-box{fill:none;stroke:var(--x);stroke-width:3}
.m-v{stroke:var(--v);stroke-width:4}.m-vh{fill:var(--v)}.m-a{stroke:var(--a);stroke-width:4}.m-ah{fill:var(--a)}
.m-h{stroke:var(--v);stroke-width:2;stroke-dasharray:5 5}.m-t{fill:var(--stage-ink);font-size:18px;font-style:italic}

.work{max-width:1280px;margin:0 auto;padding:4px clamp(16px,3vw,32px) 64px;display:grid;grid-template-columns:minmax(320px,460px) minmax(0,1fr);gap:20px;align-items:start}
.sheet{background:var(--panel);border-radius:18px;padding:24px 28px}
.crumb{color:var(--muted);font-size:14px}
.sheet h1{font-size:28px;margin:6px 0 14px}
.sheet{font-size:17px}
.stage{background:var(--stage);color:var(--stage-ink);border-radius:18px;padding:16px 20px 20px;position:sticky;top:12px}
.track,.graph{width:100%;display:block}
.graph{max-height:300px}
.s-axis{stroke:var(--stage-ink);stroke-width:2}
.s-ticks line{stroke:var(--stage-ink)}
.s-ticks text,.s-labels text,.s-unit{fill:#9fabd0;font-size:13px;text-anchor:middle}
.s-grid line{stroke:var(--stage-line)}
.s-cart{fill:var(--x)}.s-wheel{fill:var(--stage-ink)}
.s-v{stroke:var(--v);stroke-width:5}.s-vh{fill:var(--v)}.s-vt{fill:var(--v);font-size:18px;font-style:italic;text-anchor:middle}
.s-curve{fill:none;stroke:var(--x);stroke-width:3}.s-dot{fill:#fff;stroke:var(--x);stroke-width:4}
.controls{display:flex;align-items:center;gap:14px;margin:8px 0 14px}
.play{width:48px;height:48px;border-radius:50%;border:0;background:var(--stage-ink);color:var(--stage);flex:none}
.controls input{flex:1;accent-color:var(--x);height:32px}
.controls output{font-variant-numeric:tabular-nums;min-width:88px}
.readout{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0;border-top:1px solid var(--stage-line);padding-top:12px}
.readout dt{font-size:13px;color:#9fabd0}
.readout dd{margin:0;font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}
.readout dd[data-locked]{font-size:14px;font-weight:500;color:#7d89ad;padding-top:5px}
.c-x dd{color:var(--x)}.c-v dd{color:var(--v)}.c-a dd{color:var(--a)}
.predict{border:2px dashed var(--line);border-radius:14px;padding:12px 16px;margin:16px 0}
.predict p{margin:0 0 8px;font-weight:600}
.predict div{display:flex;gap:8px;flex-wrap:wrap}
.predict button{min-height:44px;padding:0 16px;border-radius:99px;border:1px solid var(--line);background:transparent}
.predict button[aria-pressed=true]{background:var(--ink);color:var(--panel);border-color:var(--ink)}
.predict__out{font-weight:400!important;font-size:15px;margin-top:10px!important;color:var(--muted)}
.btn--main{background:var(--accent);color:var(--accent-ink)}
[data-state=ok] .answer__fb{color:var(--ok)}[data-state=wrong] .answer__fb,[data-state=empty] .answer__fb{color:var(--warn)}
.hint,.solution{border-left:3px solid var(--accent);padding:2px 0 2px 14px;margin:14px 0;font-size:16px}
@media (max-width:820px){
  .scenes{grid-template-columns:1fr}.scene--big{grid-row:auto}
  .work{display:flex;flex-direction:column}
  .work>*{width:100%}
  .stage{position:static;order:-1;padding:10px 12px 14px}
  .graph{display:none}
  .readout dd{font-size:17px}
}
`,
  body: `
<header class="bar"><a href="#" class="brand" data-go="home">ddphys</a>
  <nav><a href="#" data-go="home">Явления</a><a href="#" data-go="task">Задача</a><button type="button" class="btn btn--quiet" data-theme-toggle>Тема</button></nav></header>

<section data-screen="home" class="home">
  <h1>Сначала увидеть, потом посчитать</h1>
  <p class="lead">Каждый урок начинается с движения, которое можно остановить, перемотать и проверить числом.</p>
  <div class="scenes">
    <a href="#" class="scene scene--big" data-go="task"><h2>Равноускоренное движение</h2><p>3 задачи · начата первая</p>${mini('motion')}</a>
    <a href="#" class="scene" data-go="task"><h2>Законы Ньютона</h2><p>2 задачи</p>${mini('newton')}</a>
    <a href="#" class="scene" data-go="task"><h2>Энергия</h2><p>2 задачи</p>${mini('energy')}</a>
  </div>
</section>

<section data-screen="task">
  <div class="work">
    <div class="sheet" data-problem>
      <span class="crumb">Равноускоренное движение · задача 1 из 3</span>
      <h1>${t.title}</h1>
      ${md(t.text)}
      <div class="predict">
        <p>Сначала прогноз. Куда тележка поедет в самом начале?</p>
        <div><button type="button" data-guess="fwd" aria-pressed="false">по оси x</button><button type="button" data-guess="back" aria-pressed="false">против оси</button><button type="button" data-guess="stay" aria-pressed="false">постоит</button></div>
        <p class="predict__out" hidden></p>
      </div>
      ${answerForm('l1t1', { unit: tex('\\text{м/с}^2') })}
      ${hints('l1t1')}
    </div>
    ${stage}
  </div>
</section>
`,
}
