import { task, md, tex, answerForm, hints, theme, lessons, course } from '../lib.mjs'

const t = task('l1t1')
const short = (l) => l.title.replace(': задачи', '')

const bar = `<header class="bar">
  <a href="#" class="brand" data-go="home">ddphys</a>
  <nav><a href="#" data-go="home">Главная</a><a href="#" data-go="course">Курс</a><a>Тренажёры</a><a>Формулы</a></nav>
  <button type="button" class="btn btn--quiet" data-theme-toggle>Тема</button>
</header>`

const traj = `<svg viewBox="0 0 320 170" class="traj" aria-hidden="true"><path d="M20 150Q150 -50 300 150" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="7 9"/><path d="M20 150l52-74" stroke="#ffe27a" stroke-width="5"/><path d="M80 64l-18 6 12 9z" fill="#ffe27a"/><circle cx="20" cy="150" r="8" fill="currentColor"/><circle cx="160" cy="50" r="11" fill="#ffe27a"/><circle cx="300" cy="150" r="8" fill="currentColor"/></svg>`

export default {
  id: 'e-poster',
  name: 'Д · Плакат 2.0',
  fonts: ['unbounded', 'golos'],
  screens: [['home', 'Главная'], ['course', 'Курс'], ['task', 'Задача']],
  css: `
${theme(
  '--bg:#fff;--card:#f1f4fb;--ink:#12141d;--muted:#596078;--line:#dbe0ee;--blue:#2f54eb;--blue-ink:#fff;--sun:#ffe27a;--ok:#08754a;--warn:#8f4a00;--field:#fff',
  '--bg:#0f1117;--card:#191c26;--ink:#eceef5;--muted:#a1a8bf;--line:#2c3142;--blue:#3d5ff0;--blue-ink:#fff;--sun:#ffe27a;--ok:#53d39b;--warn:#f4bd62;--field:#12141c',
)}
body{font-family:Golos,system-ui,sans-serif}
h1,h2,.brand,.num{font-family:Unbounded,system-ui,sans-serif}
.bar{display:flex;align-items:center;gap:22px;padding:0 clamp(16px,4vw,48px);height:60px;background:var(--blue);color:#fff}
.brand{font-weight:800;font-size:17px;text-decoration:none}
.bar nav{display:flex;gap:4px;margin-left:12px}
.bar nav a{text-decoration:none;padding:8px 12px;border-radius:99px;font-size:15px}
.bar nav a.on{background:#fff;color:#2f54eb}
.bar>button{margin-left:auto;color:#fff}
.hero{background:var(--blue);color:#fff;padding:20px clamp(16px,4vw,48px) 36px}
.hero__in{max-width:1080px;margin:0 auto;display:grid;grid-template-columns:1fr 320px;gap:32px;align-items:center}
.hero h1{font-size:clamp(24px,3.4vw,40px);font-weight:750;letter-spacing:-.025em}
.hero p{margin:10px 0 20px;font-size:17px;opacity:.92;max-width:34em}
.traj{width:100%}
.btn--main{background:var(--blue);color:var(--blue-ink);border-radius:99px;font-family:Unbounded,sans-serif;font-size:14px;min-height:52px;padding:0 28px}
.hero .btn--main{background:var(--sun);color:#1a1a1a}
.wrap{max-width:1080px;margin:0 auto;padding:36px clamp(16px,4vw,48px) 80px}
.wrap h2{font-size:22px;margin-bottom:12px}
.lessons{list-style:none;margin:0;padding:0}
.lessons a{display:grid;grid-template-columns:92px 1fr auto;gap:12px;align-items:center;padding:22px 0;border-bottom:1px solid var(--line);text-decoration:none}
.num{font-size:52px;font-weight:800;color:var(--blue);line-height:1;letter-spacing:-.04em}
.lessons h3{margin:0;font-size:20px}
.lessons p{margin:4px 0 0;color:var(--muted);font-size:15px}
.marks{display:flex;gap:6px}
.marks i{width:30px;height:30px;border-radius:8px;border:2px solid var(--line);display:grid;place-items:center;font-style:normal;font-size:13px;color:var(--muted)}
.marks i.cur{border-color:var(--blue);color:var(--blue)}
.cols{display:grid;grid-template-columns:300px 1fr;min-height:calc(100vh - 60px)}
.list{background:var(--blue);color:#fff;padding:20px 20px 40px}
.list a.back{font-size:14px;text-decoration:none;opacity:.85}
.list h2{font-size:18px;margin:14px 0 18px;line-height:1.3}
.list ol{list-style:none;padding:0;margin:0}
.list li{display:flex;gap:12px;align-items:center;padding:12px;border-radius:12px;font-size:15px}
.list li b{font-family:Unbounded,sans-serif;width:22px}
.list li.cur{background:#fff;color:#1b2a7a}
.stage{padding:40px clamp(16px,5vw,64px) 80px;font-size:19px;max-width:820px}
.stage h1{font-size:28px;margin-bottom:14px}
.kicker{color:var(--muted);font-size:14px;margin:0 0 6px}
.answer .btn--main{font-size:14px}
.answer input{--r:99px;padding:0 22px}
.hint,.solution{background:var(--card);border-radius:14px;padding:12px 18px;margin:12px 0;font-size:16px}
[data-state=ok] .answer__fb,[data-state=wrong] .answer__fb,[data-state=empty] .answer__fb{padding:14px 18px;border-radius:14px;background:var(--card);color:var(--warn)}
[data-state=ok] .answer__fb{color:var(--ok)}
@media (max-width:760px){
  .bar{gap:8px;flex-wrap:wrap;height:auto;padding-top:10px;padding-bottom:8px}
  .bar nav{order:3;width:100%;margin:0;justify-content:space-between}
  .hero__in{grid-template-columns:1fr}.traj{display:none}
  .hero .btn--main{width:100%}
  .lessons a{grid-template-columns:56px 1fr}.marks{grid-column:2}.num{font-size:36px}
  .cols{grid-template-columns:1fr}
  .list{padding:12px 16px}
  .list h2{margin:6px 0 10px;font-size:15px}
  .list ol{display:flex;gap:6px}
  .list li{flex:1;justify-content:center;padding:8px}.list li span{display:none}
  .stage{padding-top:24px}
}
`,
  body: `
<section data-screen="home">
${bar}
<div class="hero"><div class="hero__in">
  <div>
    <h1>Следующая задача уже открыта</h1>
    <p>«${t.title}», урок «${short(lessons[0])}». В уроке три задачи.</p>
    <a href="#" class="btn btn--main" data-go="task">Решать</a>
  </div>
  ${traj}
</div></div>
<div class="wrap">
  <h2>${course.title.replace(': пробные задачи', '')}</h2>
  <ol class="lessons">
    ${lessons.map((l, i) => `<li><a href="#" data-go="${i ? 'course' : 'task'}"><span class="num">${i + 1}</span><div><h3>${short(l)}</h3><p>${l.description.join('. ')}</p></div><span class="marks">${l.tasks.map((_, k) => `<i class="${!i && !k ? 'cur' : ''}">${k + 1}</i>`).join('')}</span></a></li>`).join('')}
  </ol>
</div>
</section>

<section data-screen="course">
${bar}
<div class="hero"><div class="hero__in"><div><h1>${course.title}</h1><p>${course.about}</p><a href="#" class="btn btn--main" data-go="task">Продолжить с задачи 1</a></div>${traj}</div></div>
<div class="wrap">
  <ol class="lessons">
    ${lessons.map((l, i) => `<li><a href="#" data-go="task"><span class="num">${i + 1}</span><div><h3>${short(l)}</h3><p>${l.description.join('. ')}</p></div><span class="marks">${l.tasks.map((_, k) => `<i>${k + 1}</i>`).join('')}</span></a></li>`).join('')}
  </ol>
</div>
</section>

<section data-screen="task">
${bar}
<div class="cols">
  <aside class="list">
    <a href="#" class="back" data-go="course">← Все уроки</a>
    <h2>${short(lessons[0])}</h2>
    <ol>${lessons[0].tasks.map((x, i) => `<li class="${i ? '' : 'cur'}"><b>${i + 1}</b><span>${x.title}</span></li>`).join('')}</ol>
  </aside>
  <main class="stage" data-problem>
    <p class="kicker">Задача 1 из 3</p>
    <h1>${t.title}</h1>
    ${md(t.text)}
    ${answerForm('l1t1', { button: 'Ответить', unit: tex('\\text{м/с}^2') })}
    ${hints('l1t1')}
  </main>
</div>
</section>
`,
}
