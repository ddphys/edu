import { task, md, tex, answerForm, hints, theme, lessons } from '../lib.mjs'

const t = task('l1t1')

// Solution steps are scaffolds that fade later. The options are drafts for the teacher to check.
const choice = (step, options) =>
  `<div class="opts">${options.map(([html, ok, why]) => `<button type="button" class="opt" data-step="${step}" data-ok="${ok ? 1 : 0}" data-why="${why ?? ''}">${html}</button>`).join('')}</div><p class="why" role="status" hidden></p>`

const sheet = `<div class="stamp">
  <div><small>Курс</small>Механика</div><div><small>Урок</small>1</div><div><small>Задача</small>1 из 3</div><div><small>Уровень</small>2</div>
</div>`

export default {
  id: 'f-bench',
  name: 'Е · Чертёжный стол',
  fonts: ['golos', 'mono'],
  screens: [['home', 'Ведомость задач'], ['task', 'Разбор по шагам']],
  script: `
(() => {
  const done = new Set()
  const unlock = () => {
    document.querySelectorAll('[data-stepbox]').forEach((box) => {
      const n = +box.dataset.stepbox
      const bare = box.parentElement.classList.contains('bare')
      const open = n === 1 || done.has(n - 1) || (bare && n === 4)
      box.classList.toggle('locked', !open)
      box.classList.toggle('done', done.has(n))
      box.querySelectorAll('button,input').forEach((b) => (b.disabled = !open))
    })
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]')
    if (b) {
      const n = +b.dataset.step, box = b.closest('[data-stepbox]'), why = box.querySelector('.why')
      box.querySelectorAll('.opt').forEach((o) => o.classList.remove('yes', 'no'))
      b.classList.add(b.dataset.ok === '1' ? 'yes' : 'no')
      why.hidden = !b.dataset.why; why.textContent = b.dataset.why
      if (b.dataset.ok === '1') done.add(n)
      unlock()
    }
    const bare = e.target.closest('[data-bare]')
    if (bare) {
      const on = document.querySelector('.steps').classList.toggle('bare')
      bare.textContent = on ? 'Вернуть опоры' : 'Убрать опоры и сразу ответить'
      unlock()
    }
  })
  document.addEventListener('answered', (e) => { if (e.detail.ok) { done.add(4); unlock() } })
  unlock()
})()
`,
  css: `
${theme(
  '--bg:#f7f9fc;--paper:#fff;--ink:#0e1a2e;--muted:#55627a;--rule:#b9c5da;--grid:#e8edf6;--blue:#1d4ed8;--mark:#d9480f;--ok:#08704a;--field:#fff',
  '--bg:#0a1424;--paper:#0f1c31;--ink:#dbe6f8;--muted:#8fa1c0;--rule:#2f4568;--grid:#15243d;--blue:#7ea6ff;--mark:#ff9255;--ok:#5ad3a2;--field:#0b1628',
)}
body{font-family:Golos,system-ui,sans-serif;background-image:linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:24px 24px}
.mono,small,.bar,.stamp,.reg th,.step__n{font-family:JBMono,ui-monospace,monospace}
.bar{display:flex;gap:20px;align-items:center;padding:10px clamp(16px,3vw,32px);background:var(--paper);border-bottom:2px solid var(--ink);font-size:14px}
.brand{font-weight:800;text-decoration:none}
.bar nav{margin-left:auto;display:flex;gap:6px;align-items:center}
.bar nav a{padding:10px;text-decoration:none;color:var(--muted)}.bar nav a.on{color:var(--ink);box-shadow:inset 0 -2px var(--mark)}
.home{max-width:1040px;margin:0 auto;padding:40px 16px 80px}
h1{font-size:clamp(28px,5vw,52px);font-weight:800;letter-spacing:-.035em}
.reg{width:100%;border-collapse:collapse;margin-top:28px;background:var(--paper);border:2px solid var(--ink)}
.reg th{font-size:12px;font-weight:500;text-align:left;color:var(--muted)}
.reg th,.reg td{border:1px solid var(--rule);padding:12px 14px;vertical-align:middle}
.reg td a{font-weight:600;text-underline-offset:4px}
.reg .group td{font-weight:800;background:var(--grid)}
.status{font:600 12px JBMono,monospace;border:1.5px solid currentColor;padding:2px 8px;white-space:nowrap}
.status.ok{color:var(--ok)}.status.go{color:var(--mark)}.status.no{color:var(--muted)}
.table{max-width:1200px;margin:0 auto;padding:24px 16px 80px;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:20px;align-items:start}
.sheet{background:var(--paper);border:2px solid var(--ink);position:sticky;top:12px}
.sheet__body{padding:20px 24px;font-size:18px}
.sheet h1{font-size:26px;margin-bottom:10px}
.stamp{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;border-top:2px solid var(--ink);font-size:14px}
.stamp div{padding:8px 12px;border-right:1px solid var(--rule)}.stamp div:last-child{border:0}
.stamp small{display:block;color:var(--muted);font-size:11px}
.axis{width:100%;margin-top:8px}.axis line,.axis path{stroke:var(--ink);stroke-width:1.5;fill:none}.axis text{fill:var(--muted);font:12px JBMono,monospace}
.axis .dim{stroke:var(--mark)}.axis .dimt{fill:var(--mark)}
.tools{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;flex-wrap:wrap}
.tools .btn{border:1.5px solid var(--ink);--r:0;font-size:14px}
.step{background:var(--paper);border:1px solid var(--rule);padding:16px 20px;margin-bottom:10px}
.step.locked{opacity:.45}
.step.done{border-color:var(--ok);border-left-width:6px}
.step h2{font-size:17px;display:flex;gap:12px;align-items:baseline}
.step__n{color:var(--mark);font-size:13px}
.step.done .step__n{color:var(--ok)}
.opts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.opt{min-height:44px;padding:4px 16px;border:1.5px solid var(--rule);background:var(--field)}
.opt.yes{border-color:var(--ok);box-shadow:inset 0 0 0 1.5px var(--ok)}
.opt.no{border-color:var(--mark);box-shadow:inset 0 0 0 1.5px var(--mark)}
.why{color:var(--muted);font-size:15px}
.steps.bare [data-stepbox="1"],.steps.bare [data-stepbox="2"],.steps.bare [data-stepbox="3"]{display:none}
.btn--main{background:var(--ink);color:var(--paper);--r:0}
.answer input{--r:0}
.hint,.solution{border:1px dashed var(--rule);padding:6px 16px;margin:10px 0;font-size:16px}
[data-state=ok] .answer__fb{color:var(--ok)}[data-state=wrong] .answer__fb,[data-state=empty] .answer__fb{color:var(--mark)}
@media (max-width:860px){.table{grid-template-columns:minmax(0,1fr)}.sheet{position:static}.reg .hide{display:none}.stamp{grid-template-columns:1fr 1fr}}
`,
  body: `
<header class="bar"><a href="#" class="brand" data-go="home">ddphys</a>
  <nav><a href="#" data-go="home">Ведомость</a><a href="#" data-go="task">Стол</a><button type="button" class="btn btn--quiet" data-theme-toggle>Тема</button></nav></header>

<section data-screen="home" class="home">
  <h1>Все задачи на одном листе</h1>
  <p>Видно, что решено самостоятельно, что с подсказкой и куда идти дальше. Отметки приведены для примера.</p>
  <table class="reg">
    <thead><tr><th>№</th><th>Задача</th><th class="hide">Что проверяет</th><th>Отметка</th></tr></thead>
    <tbody>
      ${lessons
        .map(
          (l, i) => `<tr class="group"><td>${i + 1}</td><td colspan="3">${l.title.replace(': задачи', '')}</td></tr>${l.tasks
            .map((x, k) => {
              const [cls, label] = i === 0 ? [['go', 'сейчас'], ['ok', 'сам'], ['ok', 'сам']][k] : ['no', 'не начата']
              return `<tr><td class="mono">${i + 1}.${k + 1}</td><td><a href="#" data-go="task">${x.title}</a></td><td class="hide">${l.description[Math.min(k, l.description.length - 1)]}</td><td><span class="status ${cls}">${label}</span></td></tr>`
            })
            .join('')}`,
        )
        .join('')}
    </tbody>
  </table>
</section>

<section data-screen="task">
  <div class="table">
    <div class="sheet">
      <div class="sheet__body">
        <h1>${t.title}</h1>
        ${md(t.text)}
        <svg viewBox="0 0 420 90" class="axis" role="img" aria-label="Ось x с начальной точкой в 2 метрах"><line x1="10" y1="56" x2="410" y2="56"/><path d="M410 56l-10-5M410 56l-10 5"/>${[0, 1, 2, 3, 4].map((m) => `<line x1="${60 + m * 70}" y1="51" x2="${60 + m * 70}" y2="61"/><text x="${56 + m * 70}" y="80">${m}</text>`).join('')}<text x="384" y="42">x, м</text><line class="dim" x1="60" y1="26" x2="200" y2="26"/><line class="dim" x1="60" y1="18" x2="60" y2="50"/><line class="dim" x1="200" y1="18" x2="200" y2="50"/><text class="dimt" x="108" y="18">x₀ = 2</text><circle cx="200" cy="56" r="6" style="fill:var(--mark)"/></svg>
      </div>
      ${sheet}
    </div>
    <div class="steps">
      <div class="tools"><b>Решение по шагам</b><button type="button" class="btn" data-bare>Убрать опоры и сразу ответить</button></div>
      <div class="step" data-stepbox="1"><h2><span class="step__n">шаг 1</span>Какая это модель?</h2>
        ${choice(1, [['равномерное движение', false, 'При равномерном движении в законе не было бы слагаемого с t².'], ['постоянное ускорение', true], ['колебания', false, 'Колебания задаются синусом или косинусом.']])}</div>
      <div class="step" data-stepbox="2"><h2><span class="step__n">шаг 2</span>Какой закон движения подходит?</h2>
        ${choice(2, [[tex('x = x_0 + v_x t'), false, 'Здесь нет ускорения.'], [tex('x = x_0 + v_{0x}t + \\tfrac{a_x t^2}{2}'), true], [tex('x = x_0 + a_x t^2'), false, 'Перед t² пропущена половина.']])}</div>
      <div class="step" data-stepbox="3"><h2><span class="step__n">шаг 3</span>Что стоит на месте ${tex('\\tfrac{a_x}{2}')}?</h2>
        ${choice(3, [[tex('2'), false, 'Это начальная координата.'], [tex('-6'), false, 'Это начальная скорость.'], [tex('4'), true]])}</div>
      <div class="step" data-stepbox="4" data-problem><h2><span class="step__n">шаг 4</span>Чему равно ${tex('a_x')}?</h2>
        ${answerForm('l1t1', { unit: tex('\\text{м/с}^2') })}
        ${hints('l1t1')}</div>
    </div>
  </div>
</section>
`,
}
