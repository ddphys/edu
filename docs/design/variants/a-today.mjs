import { task, md, tex, answerForm, hints, theme, lessons } from '../lib.mjs'

const t = task('l1t1')
const t2 = task('l1t2')

const cart = `<svg viewBox="0 0 340 96" class="fig" role="img" aria-label="Тележка на оси x, начальная скорость направлена влево">
  <line x1="12" y1="70" x2="328" y2="70" class="fig__axis"/><path d="M328 70l-9-5v10z" class="fig__ink"/>
  <text x="322" y="90" class="fig__label">x</text>
  <line x1="170" y1="66" x2="170" y2="75" class="fig__axis"/><text x="166" y="90" class="fig__label">0</text>
  <line x1="214" y1="66" x2="214" y2="75" class="fig__axis"/><text x="208" y="90" class="fig__label">2</text>
  <rect x="192" y="36" width="44" height="24" rx="5" class="fig__body"/><circle cx="202" cy="63" r="6" class="fig__ink"/><circle cx="226" cy="63" r="6" class="fig__ink"/>
  <path d="M190 24H118" class="fig__v"/><path d="M112 24l12-6v12z" class="fig__vhead"/><text x="118" y="14" class="fig__label">v₀</text>
</svg>`

const bar = `<header class="bar">
  <a href="#" data-go="home" class="brand">ddphys</a>
  <nav><a href="#" data-go="home">Сегодня</a><a href="#" data-go="done">Мой прогресс</a><a href="#" data-go="teacher">Преподавателю</a></nav>
  <button type="button" class="btn btn--quiet" data-theme-toggle>Тема</button>
</header>`

export default {
  id: 'a-today',
  name: 'А · Сегодня',
  fonts: ['onest'],
  screens: [['home', 'Главная'], ['task', 'Задача'], ['done', 'Итог'], ['teacher', 'Преподавателю']],
  css: `
${theme(
  '--bg:#fff;--soft:#f2f4f1;--ink:#15181d;--muted:#5d6470;--line:#dfe3df;--go:#0e7a55;--go-ink:#fff;--go-soft:#e2f4ec;--warn:#8a5a00;--warn-soft:#fff1cf;--blue:#2f54eb;--field:#fff',
  '--bg:#101214;--soft:#1a1d20;--ink:#eceeed;--muted:#a0a7b1;--line:#2e3338;--go:#38c793;--go-ink:#06231a;--go-soft:#10342a;--warn:#f2c35b;--warn-soft:#342a10;--blue:#93a8ff;--field:#15181b',
)}
body{font-family:Onest,system-ui,sans-serif}
.bar{display:flex;align-items:center;gap:24px;padding:14px clamp(16px,4vw,40px);border-bottom:1px solid var(--line)}
.brand{font-weight:800;font-size:19px;letter-spacing:-.02em;text-decoration:none}
.bar nav{display:flex;gap:20px;margin-left:auto;font-size:15px}
.bar nav a{text-decoration:none;color:var(--muted);padding:8px 0}
.bar nav a.on{color:var(--ink);box-shadow:inset 0 -2px 0 var(--ink)}
.wrap{max-width:1040px;margin:0 auto;padding:36px clamp(16px,4vw,40px) 80px;display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:56px}
.when{color:var(--muted);margin:0 0 6px;font-size:15px}
h1{font-size:clamp(28px,4.2vw,40px);font-weight:750;letter-spacing:-.025em}
.next{margin-top:28px;background:var(--soft);border-radius:20px;padding:clamp(20px,3vw,32px)}
.next__cond{font-size:18px;margin:0 0 12px}
.next__go{display:flex;gap:8px;flex-wrap:wrap;margin-top:20px}
.btn--main{background:var(--go);color:var(--go-ink);min-height:52px;padding:0 28px;font-size:17px}
.later{margin-top:40px}
.later h2,.rail h2{font-size:15px;font-weight:600;color:var(--muted);margin-bottom:6px}
.row{display:flex;gap:16px;align-items:center;justify-content:space-between;padding:16px 0;border-bottom:1px solid var(--line);text-decoration:none}
.row small{display:block;color:var(--muted);font-size:14px}
.row i{font-style:normal;color:var(--blue);font-weight:600;white-space:nowrap}
.rail ul{list-style:none;margin:0;padding:0}
.rail li{padding:12px 0;border-bottom:1px solid var(--line)}
.state{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted)}
.dots{display:inline-flex;gap:3px}
.dots b{width:16px;height:6px;border-radius:3px;background:var(--line)}
.dots b.f{background:var(--go)}
.fig{width:100%;max-width:400px;display:block;margin:8px 0}
.fig__axis{stroke:var(--ink);stroke-width:1.6;fill:none}
.fig__ink{fill:var(--ink)}
.fig__body{fill:var(--bg);stroke:var(--ink);stroke-width:2}
.fig__label{fill:var(--ink);font-size:14px}
.fig__v{stroke:var(--blue);stroke-width:3.5}.fig__vhead{fill:var(--blue)}

/* Problem: one screen, one button at the bottom */
.focus{min-height:100vh;display:flex;flex-direction:column}
.focus__top{display:flex;align-items:center;gap:16px;padding:14px clamp(16px,4vw,32px)}
.focus__top a{text-decoration:none;font-size:28px;line-height:1;min-width:44px;min-height:44px;display:grid;place-items:center;color:var(--muted)}
.segs{display:flex;gap:6px;flex:1;max-width:520px;margin:0 auto}
.segs b{flex:1;height:8px;border-radius:4px;background:var(--line)}
.segs b.cur{background:var(--ink)}
.segs b.done{background:var(--go)}
.focus__body{flex:1;width:100%;max-width:620px;margin:0 auto;padding:24px 16px 40px;font-size:19px}
.focus__body h1{font-size:24px;margin-bottom:12px}
.focus__body .answer input{font-size:22px;min-height:56px}
.focus__body .answer .btn--main{min-width:150px}
.hint,.solution{background:var(--soft);border-radius:14px;padding:12px 18px;margin:12px 0;font-size:16px}
[data-state=wrong] .answer__fb,[data-state=empty] .answer__fb{background:var(--warn-soft);color:var(--warn);padding:14px 18px;border-radius:14px}
[data-state=ok] .answer__fb{background:var(--go-soft);color:var(--go);padding:14px 18px;border-radius:14px}
[data-state=ok] .answer input{border-color:var(--go)}
.after{display:none}
[data-state=ok] ~ .after,[data-state=ok] .after{display:block;margin-top:16px}

.sum{max-width:720px;margin:0 auto;padding:48px 16px 80px}
.sum h1{margin-bottom:8px}
.facts{display:grid;gap:0;margin:28px 0}
.facts div{display:grid;grid-template-columns:150px 1fr;gap:16px;padding:16px 0;border-bottom:1px solid var(--line)}
.facts b{font-weight:650}
.chip{display:inline-block;padding:2px 10px;border-radius:99px;font-size:13px;background:var(--go-soft);color:var(--go);font-weight:600}
.chip--w{background:var(--warn-soft);color:var(--warn)}
.note{color:var(--muted);font-size:14px}

@media (max-width:760px){
  .bar{flex-wrap:wrap;gap:4px 16px}
  .bar nav{order:3;width:100%;margin:0;gap:18px;font-size:14px}
  .bar>button{margin-left:auto}
  .wrap{grid-template-columns:1fr;gap:36px;padding-top:24px}
  .next__go .btn{flex:1 1 100%}
  .focus__body .answer .btn--main{position:sticky;bottom:12px;flex:1 1 100%}
  .focus__body .answer__field{max-width:none}
  .facts div{grid-template-columns:1fr;gap:4px}
}
`,
  body: `
<section data-screen="home">
${bar}
<div class="wrap">
  <main>
    <p class="when">Занятие в четверг, 18:00 · пример расписания</p>
    <h1>Осталась одна задача про ускорение</h1>
    <div class="next">
      <p class="next__cond">${md(t.text.split('\n\n')[0]).replace(/^<p>|<\/p>$/g, '')}</p>
      ${cart}
      <div class="next__go">
        <a href="#" class="btn btn--main" data-go="task">Решить сейчас</a>
        <button type="button" class="btn btn--quiet">Уже решил в тетради</button>
      </div>
    </div>
    <div class="later">
      <h2>Потом, если останутся силы</h2>
      <a href="#" class="row" data-go="task"><div>Вернуться к начальной скорости<small>Вчера получилось со второй попытки</small></div><i>2 мин</i></a>
      <a href="#" class="row" data-go="home"><div>Повторить закон движения ${tex('x(t)')}<small>Карточка из «Формул»</small></div><i>1 мин</i></a>
      <a href="#" class="row" data-go="home"><div>Все уроки курса<small>${lessons.map((l) => l.title.replace(': задачи', '')).join(' · ')}</small></div><i>Открыть</i></a>
    </div>
  </main>
  <aside class="rail">
    <h2>Что уже получается · пример</h2>
    <ul>
      <li>Читать начальную скорость из ${tex('x(t)')}<div class="state"><span class="dots"><b class="f"></b><b class="f"></b><b></b></span>с подсказкой</div></li>
      <li>Считать путь при разгоне из покоя<div class="state"><span class="dots"><b class="f"></b><b class="f"></b><b class="f"></b></span>сам</div></li>
      <li>Читать ускорение из ${tex('x(t)')}<div class="state"><span class="dots"><b></b><b></b><b></b></span>ещё не проверяли</div></li>
    </ul>
  </aside>
</div>
</section>

<section data-screen="task" class="focus">
  <div class="focus__top"><a href="#" data-go="home" aria-label="Закрыть и вернуться">×</a><div class="segs" aria-label="Задача 1 из 3"><b class="cur"></b><b></b><b></b></div><span class="note">1 из 3</span></div>
  <div class="focus__body" data-problem>
    <h1>${t.title}</h1>
    ${md(t.text)}
    ${cart}
    ${answerForm('l1t1', { unit: tex('\\text{м/с}^2') })}
    <div class="after"><a href="#" class="btn btn--main" data-go="done">Дальше</a></div>
    ${hints('l1t1')}
  </div>
</section>

<section data-screen="done">
${bar}
<div class="sum">
  <p class="when">Пример итога урока</p>
  <h1>Урок разобран. Две задачи из трёх вы решили без помощи</h1>
  <div class="facts">
    <div><b>${t.title}</b><span><span class="chip">сам</span> Ускорение вдвое больше коэффициента при ${tex('t^2')}.</span></div>
    <div><b>${t2.title}</b><span><span class="chip chip--w">с подсказкой</span> Вернёмся через два дня на другом уравнении.</span></div>
    <div><b>Путь из покоя</b><span><span class="chip">сам</span></span></div>
  </div>
  <a href="#" class="btn btn--main" data-go="home">На главную</a>
  <p class="note">Очки можно оставить в настройках, но итог начинается с того, что получилось, а не с числа XP.</p>
</div>
</section>

<section data-screen="teacher">
${bar}
<div class="sum">
  <p class="when">Экран преподавателя. Заработает вместе с сервером. Данные вымышленные.</p>
  <h1>К занятию в четверг</h1>
  <div class="facts">
    <div><b>2 из 5 учеников</b><span>Путают начальную скорость и ускорение в ${tex('x(t)')}. <br><button type="button" class="btn btn--quiet">Выдать пару задач</button><button type="button" class="btn btn--quiet">Обсудить на занятии</button></span></div>
    <div><b>Ученик Г</b><span>Не начинал ДЗ. <br><button type="button" class="btn btn--quiet">Напомнить</button></span></div>
    <div><b>Задача про путь</b><span>Решили все пятеро без подсказок. Можно не разбирать.</span></div>
  </div>
</div>
</section>
`,
}
