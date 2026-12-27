import { task, md, tex, answerForm, hints, theme, lessons } from '../lib.mjs'

const t1 = task('l1t1'), t2 = task('l1t2'), t3 = task('l1t3')

// Stroboscope: cart position every 0.25 s from the same equation as the problem.
const strobe = (() => {
  const pts = Array.from({ length: 8 }, (_, i) => ({ t: i * 0.25, x: 2 - 6 * i * 0.25 + 4 * (i * 0.25) ** 2 }))
  const X = (x) => 80 + x * 130
  const f = (n) => String(Math.round(n * 100) / 100).replace('.', ',').replace('-', '−')
  return `<svg viewBox="0 0 720 370" class="strobe" role="img" aria-label="Положения тела каждые 0,25 секунды: сначала против оси x, затем по оси x">
  <line x1="24" y1="340" x2="700" y2="340" class="ax"/><path d="M706 340l-10-5v10z" class="ink"/>
  ${[0, 1, 2, 3, 4].map((m) => `<line x1="${X(m)}" y1="334" x2="${X(m)}" y2="346" class="ax"/><text x="${X(m)}" y="364">${m}</text>`).join('')}
  <text x="696" y="364">x, м</text>
  ${pts.map((p, i) => `<g><line x1="${X(p.x)}" y1="${30 + i * 40}" x2="${X(p.x)}" y2="336" class="drop"/><circle cx="${X(p.x)}" cy="${30 + i * 40}" r="11" class="${p.t <= 0.75 ? 'back' : 'fwd'}"/><text x="${X(p.x) + 24}" y="${35 + i * 40}" class="tl">t = ${f(p.t)} с</text></g>`).join('')}
</svg>`
})()

const problem = (t, n, unit) => `<div class="task" data-problem id="p${n}">
  <h3><span>Задача ${n}</span>${t.title}</h3>
  ${md(t.text)}
  ${answerForm(t.id, { unit })}
  ${hints(t.id)}
</div>`

export default {
  id: 'c-longread',
  name: 'В · Лонгрид',
  fonts: ['literata', 'golos'],
  screens: [['home', 'Оглавление'], ['task', 'Урок']],
  script: `
(() => {
  document.addEventListener('answered', (e) => {
    if (!e.detail.ok) return
    const mark = document.querySelector('[data-mark="' + e.detail.id + '"]')
    if (mark) mark.classList.add('on')
  })
})()
`,
  css: `
${theme(
  '--bg:#fcfcfb;--ink:#1a1b1e;--muted:#61646d;--line:#dcdcd6;--soft:#f1f1ec;--blue:#1f35b5;--red:#c02f1d;--ok:#1d6b45;--field:#fff',
  '--bg:#131416;--ink:#e6e5e1;--muted:#9c9fa8;--line:#303237;--soft:#1c1e21;--blue:#9fadff;--red:#ff8b79;--ok:#6fd3a1;--field:#191b1e',
)}
body{font-family:Literata,Georgia,serif;font-size:18px;line-height:1.65}
.ui,.bar,.answer,.help-row,.fig figcaption,.side,.toc small,.task h3 span{font-family:Golos,system-ui,sans-serif}
.bar{display:flex;gap:20px;align-items:center;padding:12px clamp(16px,4vw,48px);font-size:15px;border-bottom:1px solid var(--ink)}
.brand{font-weight:800;text-decoration:none;font-size:18px}
.bar a.r{margin-left:auto;text-decoration:none}
.toc{max-width:900px;margin:0 auto;padding:64px 20px 96px}
.toc h1{font-size:clamp(34px,6vw,68px);font-weight:400;letter-spacing:-.03em}
.toc h1 em{color:var(--blue)}
.toc ol{list-style:none;margin:48px 0 0;padding:0;border-top:1px solid var(--ink)}
.toc li a{display:grid;grid-template-columns:80px 1fr auto;gap:20px;align-items:baseline;padding:28px 0;border-bottom:1px solid var(--line);text-decoration:none}
.toc .n{font-size:44px;font-style:italic;color:var(--blue);line-height:1}
.toc h2{font-size:28px;font-weight:500}
.toc p{margin:6px 0 0;color:var(--muted);font-size:16px}
.toc small{color:var(--muted);font-size:14px;white-space:nowrap}

.read{display:grid;grid-template-columns:1fr minmax(0,680px) 1fr;column-gap:40px;padding:56px 20px 120px}
.read>*{grid-column:2}
.read h1{font-size:clamp(30px,5vw,52px);font-weight:500;letter-spacing:-.025em;margin-bottom:8px}
.read h2{font-size:28px;font-weight:500;margin:48px 0 8px}
.sub{color:var(--muted);font-style:italic;font-size:20px;margin:0 0 24px}
.read>.side{grid-column:3;grid-row:1/span 40;align-self:start;position:sticky;top:24px;font-size:14px;max-width:220px}
.side a{display:flex;gap:10px;align-items:center;padding:8px 0;text-decoration:none;color:var(--muted)}
.side i{width:12px;height:12px;border-radius:50%;border:1.5px solid var(--muted);flex:none}
.side i.on{background:var(--ok);border-color:var(--ok)}
.margin{font-size:14px;line-height:1.5;color:var(--muted);border-left:2px solid var(--line);padding-left:12px}
.fig{margin:28px 0}
.fig figcaption{font-size:14px;color:var(--muted);line-height:1.5}
.strobe{width:100%}
.strobe .ax{stroke:var(--ink);stroke-width:1.5}.strobe .ink{fill:var(--ink)}
.strobe text{fill:var(--muted);font:14px Golos,sans-serif;text-anchor:middle}
.strobe .tl{text-anchor:start;fill:var(--ink)}
.strobe .drop{stroke:var(--line);stroke-width:1;stroke-dasharray:3 4}
.strobe .back{fill:var(--red)}.strobe .fwd{fill:var(--blue)}
.r-back{color:var(--red);font-weight:600}.r-fwd{color:var(--blue);font-weight:600}
.task{border-top:2px solid var(--ink);border-bottom:1px solid var(--line);padding:18px 0 12px;margin:36px 0}
.task h3{font-size:22px;font-weight:600}
.task h3 span{display:block;font-size:13px;font-weight:600;color:var(--blue)}
.btn--main{background:var(--ink);color:var(--bg);--r:4px}
.answer input{--r:4px;border-width:1.5px}
.btn--quiet{font-size:15px}
.hint,.solution{background:var(--soft);padding:10px 18px;margin:10px 0;font-size:17px}
[data-state=ok] .answer__fb{color:var(--ok)}[data-state=wrong] .answer__fb,[data-state=empty] .answer__fb{color:var(--red)}
@media (max-width:1100px){.read{grid-template-columns:minmax(0,1fr);max-width:720px;margin:0 auto}.read>*{grid-column:1}.read>.side{display:none}}
@media (max-width:640px){.toc li a{grid-template-columns:48px 1fr}.toc small{grid-column:2}.toc .n{font-size:32px}.strobe text{font-size:22px}body{font-size:17px}}
`,
  body: `
<header class="bar"><a href="#" class="brand" data-go="home">ddphys</a><a href="#" data-go="home" style="text-decoration:none">Оглавление</a><a href="#" class="r" data-theme-toggle>Тема</a></header>

<section data-screen="home" class="toc">
  <h1>Механика, которую <em>читают</em> с карандашом</h1>
  <p class="sub">Три коротких главы. Задачи стоят там, где возникает вопрос.</p>
  <ol>
    ${lessons
      .map(
        (l, i) => `<li><a href="#" data-go="task"><span class="n">${i + 1}</span><div><h2>${l.title.replace(': задачи', '')}</h2><p>${l.description.join('. ')}</p></div><small>${l.tasks.length} задачи · ${i ? 'не начата' : 'вы на задаче 1'}</small></a></li>`,
      )
      .join('')}
  </ol>
</section>

<section data-screen="task">
  <article class="read">
    <h1>Что рассказывает одна формула</h1>
    <p class="sub">Из закона движения видно, где тело было, куда ехало и что с ним станет дальше.</p>
    <p>Пусть координата тела меняется по закону ${tex('x = 2 - 6t + 4t^2')}. Здесь три числа, и у каждого своя работа. Прежде чем читать дальше, прикиньте: куда тело движется в первый момент?</p>
    <figure class="fig">${strobe}
      <figcaption>Рис. 1. Положения тела через каждые 0,25 с. <span class="r-back">Красные</span> точки: тело едет против оси и тормозит. <span class="r-fwd">Синие</span>: развернулось и разгоняется по оси.</figcaption></figure>
    <p>При ${tex('t = 0{,}75')} с тело на мгновение останавливается в точке ${tex('x = -0{,}25')} м и едет обратно. Ускорение всё это время одно и то же.</p>
    <p class="margin">Черновик объяснения. Перед публикацией его должен прочитать и одобрить преподаватель.</p>
    <h2>Сопоставляем два уравнения</h2>
    <p>Общий вид закона движения при постоянном ускорении такой:</p>
    ${tex('x(t) = x_0 + v_{0x}t + \\dfrac{a_x t^2}{2}', true)}
    <p>Осталось поставить рядом числа из условия и буквы из этой записи.</p>
    ${problem(t1, 1, tex('\\text{м/с}^2'))}
    ${problem(t2, 2, tex('\\text{м/с}'))}
    <h2>А если старт из покоя?</h2>
    <p>Тогда слагаемого с начальной скоростью нет, и остаётся только разгон.</p>
    ${problem(t3, 3, tex('\\text{м}'))}
    <nav class="side" aria-label="Задачи урока"><b>В этой главе</b>
      ${[t1, t2, t3].map((t, i) => `<a href="#p${i + 1}" data-jump="p${i + 1}"><i data-mark="${t.id}"></i>${t.title}</a>`).join('')}
    </nav>
  </article>
</section>
`,
}
