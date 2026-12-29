(() => {
  'use strict';

  // Only successful hits use deterministic IDs. An unsuccessful retry never blocks a hit.
  const locks = [
    [1,'Вокзал','Доставьте аккумулятор. Дрезина прошла 240 м за 30 с. Какова средняя путевая скорость?','м/с',8,'Разделите путь на время.','240 / 30 = 8 м/с.'],
    [3,'Депо','Сдвиньте вагонетку массой 50 кг. Равнодействующая сил равна 100 Н. Чему равно ускорение?','м/с²',2,'По второму закону Ньютона a = F / m.','100 / 50 = 2 м/с².'],
    [6,'Мост','Лебёдка тянет мост с постоянной силой 120 Н вдоль перемещения 3 м. Какую работу совершила сила?','Дж',360,'Умножьте силу на перемещение.','120 · 3 = 360 Дж.'],
    [8,'Станция','Генератор передал 900 Дж за 15 с. Найдите среднюю мощность.','Вт',60,'Мощность — энергия за единицу времени.','900 / 15 = 60 Вт.'],
    [12,'Маяк','Настройте сигнал. За 10 с маятник совершает 4 полных колебания. Чему равен период?','с',2.5,'Разделите время на число колебаний.','10 / 4 = 2,5 с.']
  ];
  const drills = [
    [1,'Скорость','За 20 с катер прошёл 140 м. Какова средняя путевая скорость?','м/с',7,'v = s / t','140 / 20 = 7 м/с.'],
    [2,'Разгон','При прямолинейном равноускоренном движении за 4 с скорость выросла с 3 до 15 м/с. Найдите ускорение.','м/с²',3,'a = (v − v₀) / t','(15 − 3) / 4 = 3 м/с².'],
    [3,'Тяга','На тележку массой 4 кг действует результирующая сила 10 Н. Найдите ускорение.','м/с²',2.5,'a = F / m','10 / 4 = 2,5 м/с².'],
    [4,'Пружина','Амортизатор жёсткостью 300 Н/м сжали на 4 см. Найдите модуль силы упругости.','Н',12,'Выразите сжатие в метрах. F = kx.','300 · 0,04 = 12 Н.'],
    [5,'Импульс','Шар массой 250 г летит со скоростью 8 м/с. Чему равен модуль его импульса?','кг·м/с',2,'Выразите массу в килограммах. p = mv.','0,25 · 8 = 2 кг·м/с.'],
    [6,'Работа','Груз тянут силой 35 Н вдоль перемещения 2 м. Какова работа этой силы?','Дж',70,'A = F · s','35 · 2 = 70 Дж.'],
    [7,'Энергия','Вагонетка массой 20 кг движется со скоростью 2 м/с. Чему равна её кинетическая энергия?','Дж',40,'E = mv² / 2','20 · 2² / 2 = 40 Дж.'],
    [8,'Мощность','Насос совершил работу 750 Дж за 25 с. Найдите среднюю мощность.','Вт',30,'P = A / t','750 / 25 = 30 Вт.'],
    [9,'Плотность','Деталь объёмом 20 см³ имеет массу 156 г. Какова средняя плотность детали?','г/см³',7.8,'ρ = m / V','156 / 20 = 7,8 г/см³.'],
    [10,'Давление','Ящик давит на настил с силой 300 Н. Площадь дна 0,5 м². Найдите среднее давление.','Па',600,'p = F / S','300 / 0,5 = 600 Па.'],
    [11,'Сила Архимеда','Поплавок вытесняет 3 л воды. Какова выталкивающая сила при плотности воды 1000 кг/м³ и g = 10 м/с²?','Н',30,'В кубометре 1000 л. F = ρgV.','1000 · 10 · 0,003 = 30 Н.'],
    [12,'Период','За 18 с пружина совершает 12 полных колебаний. Чему равен период?','с',1.5,'T = t / N','18 / 12 = 1,5 с.'],
    [13,'Волны','Длина волны на воде 4 м, частота 0,5 Гц. С какой скоростью идёт волна?','м/с',2,'v = λν','4 · 0,5 = 2 м/с.'],
    [14,'Нагревание','Сколько теплоты нужно для нагревания 2 кг воды от 15 до 20 °C? Удельная теплоёмкость воды 4200 Дж/(кг·°С).','кДж',42,'Q = cmΔt. В килоджоуле 1000 Дж.','4200 · 2 · 5 = 42 000 Дж = 42 кДж.'],
    [15,'Плавление','Плавят 0,3 кг льда при 0 °C. Сколько теплоты на это нужно, если удельная теплота плавления 330 кДж/кг?','кДж',99,'Q = λm','330 · 0,3 = 99 кДж.'],
    [16,'КПД','Лебёдка получила 800 Дж энергии и совершила 600 Дж полезной работы. Найдите КПД в процентах.','%',75,'Разделите полезную работу на затраченную энергию и умножьте на 100.','600 / 800 · 100 % = 75 %.'],
    [17,'Заряд','За какое время по проводу пройдёт заряд 12 Кл при постоянном токе 0,4 А?','с',30,'t = q / I','12 / 0,4 = 30 с.'],
    [18,'Закон Ома','Какое напряжение нужно для тока 0,5 А в резисторе сопротивлением 18 Ом?','В',9,'U = IR','0,5 · 18 = 9 В.'],
    [19,'Сопротивление','Два резистора сопротивлением 6 и 12 Ом соединены параллельно. Чему равно общее сопротивление?','Ом',4,'R = R₁R₂ / (R₁ + R₂)','6 · 12 / (6 + 12) = 4 Ом.'],
    [20,'Мощность тока','При напряжении 12 В сила постоянного тока в фонаре 1,5 А. Найдите мощность фонаря.','Вт',18,'P = UI','12 · 1,5 = 18 Вт.'],
    [21,'Нагреватель','По спирали сопротивлением 8 Ом течёт ток 3 А. Сколько теплоты выделяется за 5 с?','Дж',360,'Q = I²Rt','3² · 8 · 5 = 360 Дж.'],
    [22,'Отражение','Луч падает на плоское зеркало под углом 25° к нормали. Каков угол между падающим и отражённым лучами?','°',50,'Падающий и отражённый лучи образуют с нормалью одинаковые углы.','25° + 25° = 50°.'],
    [23,'Линзы','Оптическая сила собирающей линзы 5 дптр. Найдите её фокусное расстояние в сантиметрах.','см',20,'F = 1 / D. Результат получится в метрах.','1 / 5 = 0,2 м = 20 см.'],
    [24,'Фотоны','Фотон с энергией 5 эВ выбил электрон. Работа выхода равна 2,5 эВ. Какова максимальная кинетическая энергия электрона?','эВ',2.5,'Из энергии фотона вычтите работу выхода.','5 − 2,5 = 2,5 эВ.'],
    [25,'Распад','Период полураспада равен 2 ч. Какая доля исходных ядер в среднем останется через 6 ч? Ответ дайте в процентах.','%',12.5,'За каждый период число ядер в среднем уменьшается вдвое.','6 / 2 = 3 периода. 100 % / 8 = 12,5 %.']
  ];
  const views = {season:'Сезон',boss:'Босс недели',quest:'Пять замков',city:'Город',awards:'Награды'};
  function monday(day) {
    const d = new Date(day + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return d.toISOString().slice(0,10);
  }
  function unresolved(events) {
    const seen = new Set(), skills = [];
    for (const e of [...events].reverse()) {
      if (!seen.has(e.skill) && !e.correct && drills.some(d => d[0] === e.skill)) skills.push(e.skill);
      seen.add(e.skill);
    }
    return skills;
  }
  function pick(events, week) {
    const skills = unresolved(events);
    const offset = Math.floor(Date.parse(week) / 604800000) % drills.length;
    return [...new Set([...skills,...drills.slice(offset).concat(drills.slice(0,offset)).map(d => d[0])])].slice(0,3);
  }
  function validLineup(record, week) {
    const ids = record?.skills;
    return record?.week === week && Array.isArray(ids) && ids.length === 3
      && new Set(ids).size === 3 && ids.every(id=>drills.some(d=>d[0]===id));
  }

  function score(events, day, lifetime=false) {
    const week = monday(day);
    const successes = new Set(), practice = new Set(), misses = new Set(), learned = new Set();
    const bossWeeks = new Set();
    let hits = 0, fixed = 0, wins = 0;
    for (const e of events) {
      if (!Number.isInteger(e.skill) || e.skill<1 || e.skill>25 || typeof e.correct !== 'boolean') continue;
      if (e.module==='club' && typeof e.id!=='string') continue;
      if (!Number.isFinite(e.at)) continue;
      if (!e.correct) { misses.add(e.skill); continue; }
      if (misses.delete(e.skill)) fixed++;
      learned.add(e.skill);
      const t = new Date(e.at);
      const current = lifetime || (t.getFullYear() === +day.slice(0,4) && t.getMonth()+1 === +day.slice(5,7));
      if (e.module !== 'club') {
        if (current) practice.add([t.getFullYear(),t.getMonth(),e.skill].join('/'));
      } else if (!successes.has(e.id) && /^(?:lock-[0-4]|boss-\d{4}-\d{2}-\d{2}-[0-2])$/.test(e.id)) {
        successes.add(e.id);
        if (current) hits++;
        if (e.id.startsWith('boss-')) bossWeeks.add(e.id.slice(0,-1));
      }
    }
    function count(prefix,n) {
      let i = 0;
      while (i < n && successes.has(prefix + i)) ++i;
      return i;
    }
    // Imported histories can be partial or reordered. Require the whole set in one week.
    for (const prefix of bossWeeks) if (count(prefix,3)===3) wins++;
    return {points:hits*2+practice.size,hits,practice:practice.size,fixed,week,wins,learned:learned.size,
      quest:count('lock-',5),boss:count('boss-'+week+'-',3)};
  }
  function parseAnswer(text) {
    const str = text.trim().replace(',','.');
    return /^\d{1,9}(?:\.\d{1,6})?$/.test(str) ? Number(str) : null;
  }

  const story = [
    'Дрезина довезла аккумулятор до депо. На перроне зажглись часы.',
    'Вагонетка набрала скорость и доставила трос к мосту.',
    'Пролёт встал на место. Теперь можно попасть на станцию.',
    'Генератор запущен. По кабелю пошёл ток, а на берегу зажглись фонари.',
    'Маяк снова подаёт сигнал. Корабль вошёл в гавань.'
  ];

  // One continuous waterfront. The completed districts fill from west to east.
  function harbor(n,selected=-1) {
    const icons = [
      '<path d="M-40 0v-36h24v-22h32v22h24V0z"/><path d="M-44-36h88M-20-58l20-18 20 18"/><circle cx="0" cy="-47" r="7"/><path d="M0-52v5l4 2M-25-24v11m10-11v11m9 13v-23H6V0m9-24v11m10-11v11"/>',
      '<path d="M-43 0v-45l28 12v-12l28 12v-12l30 12V0z"/><path d="M-36 0v-22h18V0M-9 0v-22H9V0M18 0v-22h18V0M-45-30h90"/><path d="M-35-42v-29h9v33M-39-71h17"/>',
      '<path d="M-47-12h94v8h-94zM-30 5v-52h5V5zm55 0v-52h5V5z"/><path fill="none" d="M-50-13Q-38-21-28-46Q0 1 28-46Q38-22 50-13M-16-30v17M-6-23v10M6-23v10M16-30v17"/>',
      '<path d="M-42 0v-32h13v-31h10v31h15v-15h42V0z"/><path d="M-8-47h50M-4-32V0m-27-22v10m10-10v10m9-10v10M8-46l9-27 9 27M3-63h28M8-69h18"/><path d="M20-38l-11 16h8L14-9l12-17h-9z"/>',
      '<path d="M-21 0l10-72h22L21 0zM-15-72v-17h30v17zM-20-89l20-14 20 14zM-23-71h46M0-103v-8M-14-53h28M-16-35h32M-5 0v-17H5V0M-6-89v16M6-89v16"/>'
    ];
    return `<svg class="cl-port" viewBox="0 0 560 200" role="img" aria-label="Порт. Районов со светом — ${n} из пяти">
      <rect width="560" height="200" fill="var(--tint)"/>
      <g stroke="var(--accent)" fill="none"><circle cx="68" cy="40" r="17"/><path d="M28 45h66m-74 7h54M247 46q5-5 11 0q6-5 11 0m-3-12q5-5 11 0q6-5 11 0"/></g>
      ${n===5?'<path fill="#ffbb36" opacity=".55" d="M493 69L280 0H137L493 76Z"/>':''}
      <path fill="none" stroke="var(--accent)" opacity=".55" d="M0 156h560M24 167h65m10 0h28m18 8h57m38-7h120m23 7h64m14-7h75m-504 14h48m147 3h81m90-2h22"/>
      ${icons.map((shape,i)=>`<g transform="translate(${56+i*112} 150)" stroke="${i<n?'var(--accent)':'var(--muted)'}" fill="${i<n?'#ffca66':'var(--paper)'}" stroke-linejoin="round" stroke-width="2" opacity="${i<=n?1:0.58}">
          ${shape}${i===selected?'<path fill="var(--accent)" stroke="none" d="M-7 42L0 32l7 10z"/>':''}</g>`).join('')}
      <path stroke="var(--accent)" fill="none" stroke-dasharray="3 5" d="M56 156H504"/>
      ${n?`<path stroke="var(--accent)" stroke-width="3" d="M56 156H${56+112*(n-1)}"/>`:''}
      ${icons.map((_,i)=>`<circle cx="${56+112*i}" cy="156" r="5" stroke="var(--accent)" fill="${i<n?'var(--accent)':'var(--paper)'}"/>`).join('')}
      </svg>`;
  }


  function front(hits) {
    const done = hits===3;
    return `<svg class="cl-front" viewBox="0 0 420 172" aria-hidden="true">
      <rect width="420" height="172" fill="var(--tint)"/>
      <g fill="none" stroke="var(--accent)" stroke-linecap="round">
        <path d="M18 56h50a10 10 0 1 0-10-10M42 67h49m239 35h49a9 9 0 1 1-9 9m-17-18h48M43 132h44m-32 8h15m229-99h37"/>
        <path stroke-dasharray="2 6" d="M0 154h420"/></g>
      <circle cx="${260-hits*16}" cy="66" r="39" fill="#ffc457"/>
      <g transform="translate(${hits*18} ${hits*6})" fill="var(--paper)" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round">
        <path d="M146 106a31 31 0 1 1 10-61a48 48 0 0 1 88 12a25 25 0 1 1 8 49Z"/>
        <path fill="none" d="${done?'M168 73q7-13 14 0m27 0q7-13 14 0m-37 8q10 12 20 0':'M166 59l16 9m27 0l16-9m-39 28q10-12 20 0'}"/>
        ${done?'':'<circle cx="176" cy="71" r="3"/><circle cx="215" cy="71" r="3"/>'}
        ${[148,193,238].map((x,i)=>i<hits?'':`<path fill="#ffc457" transform="translate(${x} 106)" d="M0 0h14L2 15h11l-27 27 8-19h-9z"/>`).join('')}
      </g></svg>`;
  }

  function plural(value,one,few,many) {
    const units = value%10;
    return value%100>=11 && value%100<=14 ? many : units===1 ? one : units>=2 && units<=4 ? few : many;
  }
  const monthLabel = day => new Date(day+'T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  const shortDate = day => day.split('-').reverse().join('.');

  function mount(root,api) {
    const {user,students,esc} = api;
    const play = user.role === 'student', teacher = user.role === 'teacher';
    const pupils = students.filter(s => teacher || (play && s.id === user.id) || (user.role === 'parent' && s.id === user.child));
    let pupil = pupils.find(s=> s.id === api.params?.studentId) || pupils[0];
    let view = Object.hasOwn(views,api.params?.view) ? api.params.view : 'season';
    let active = true, busy = false, draft = '', promptKey = '', site = null;
    let lifetime = false;
    const btn = (key,label,css='') => `<button type="button" data-club="${key}" class="${css}">${label}</button>`;

    function context() {
      const day = api.today(), byStudent = new Map(pupils.map(p=>[p.id,[]]));
      if (pupil) for (const e of api.results()) byStudent.get(e.studentId)?.push(e);
      const events = byStudent.get(pupil?.id) || [];
      const allTime = view==='season' && lifetime;
      const state = score(events,day,allTime);
      const record = pupil ? api.get(pupil.id,{}) : {};
      const lineup = validLineup(record,state.week) ? record.skills : [];
      const quest = view==='quest', index = quest ? state.quest : state.boss;
      const task = quest ? locks[index] : drills.find(d=>d[0]===lineup[index]);
      const id = quest ? 'lock-'+index : 'boss-'+state.week+'-'+index;
      const review = Array.isArray(record?.review) && record.review.includes(task?.[0]);
      return {...state,day,events,byStudent,index,task,id,review};
    }
    function season(c) {
      const rows = teacher ? pupils.map(p=>({
        name:p.name,points:p===pupil ? c.points : score(c.byStudent.get(p.id),c.day,lifetime).points, own:p===pupil
      })) : [
        {name:'Фотон',points:lifetime?38:14},
        {name:'Кварк',points:lifetime?22:8},
        {name:'Нейтрон',points:lifetime?12:4}
      ];
      if (!teacher && pupil) rows.push({name:play?'Вы':'Ваш ребёнок',points:c.points,own:true});
      rows.sort((a,b)=>b.points-a.points);
      const next = new Date(c.day+'T12:00:00');
      next.setMonth(next.getMonth()+1,1);
      const place = rows.findIndex(r=>r.points===c.points)+1;
      const action = c.quest<5 ? btn('quest','К замку № '+(c.quest+1),'primary')
        : c.boss<3 ? btn('boss','К боссу недели','primary') : btn('awards','Забрать грамоту','primary');
      return `<div class="cl-grid">
        <div>
          <p class="eyebrow">${lifetime?'Все сезоны':esc(monthLabel(c.day))} · Пример</p>
          <div class="cl-baseline"><strong class="cl-total">${c.points}</strong>
            <span>${plural(c.points,'балл','балла','баллов')}${place?' · '+place+'-е место':''}</span></div>
          <p class="muted">Демонстрационные баллы · XP не меняется</p>
          <div class="row">${action} ${btn('city','Город · '+c.quest+'/5')}</div>
          <div class="cl-scenery">${harbor(c.quest)}</div>
          <p>Откройте пять замков и получите именную грамоту. За три удара по боссу недели — значок «Громоотвод».</p>
        </div>
        <div>
          <div class="cl-rank-title"><h2>${teacher?'Рейтинг учеников':'Рейтинг для примера'}</h2>
            <div role="group" aria-label="Период рейтинга"><button type="button" data-club="month" aria-pressed="${!lifetime}">Сезон</button><button type="button" data-club="all" aria-pressed="${lifetime}">Всё время</button></div>
          </div>
          <p class="muted">${teacher?'Имена в рейтинге доступны только преподавателю.':'Соперники вымышлены. Имена других учеников скрыты.'}</p>
          <table aria-label="Места по баллам"><thead><tr><th scope="col">Место</th><th scope="col">Участник</th><th scope="col">Баллы</th></tr></thead>
            <tbody>${rows.map(r=>`<tr class="${r.own?'cl-own':''}"><td>${1+rows.findIndex(x=>x.points===r.points)}</td><th scope="row">${esc(r.name)}</th><td>${r.points}</td></tr>`).join('')}</tbody></table>
          <h3>Как получился счёт</h3>
          <p>Замки и удары по боссу — <b>${c.hits} × 2</b>. Навыки в других разделах — <b>${c.practice} × 1</b>.</p>
          <p class="muted">За каждый навык засчитывается первый верный ответ за месяц. ${lifetime?'Здесь складываются баллы всех сезонов.':''}
          Новый сезон начнётся ${esc(next.toLocaleDateString('ru-RU',{day:'numeric',month:'long'}))}. Счёт за месяц обнулится, город и значки останутся.</p>
        </div></div>`;
    }
    function challenge(c) {
      const q = view==='quest', n = q ? 5 : 3;
      const intro = q ? (c.index ? story[c.index-1] : 'Доставьте аккумулятор к маяку. Решение каждого замка возвращает свет в один район.')
        : c.index===n ? 'Туча рассеялась. Следующий бой откроется в понедельник.'
        : 'Три верных ответа разгонят грозу. В бой попадут темы с недавними ошибками и задачи недели. За промахи баллы не снимаются.';
      const title = q ? 'Верните свет в порт' : 'Грозовой фронт';
      const question = c.task;
      const stage = q ? 'Замок' : 'Удар';
      const lead = q ? 'Квест · Пять замков' : 'Неделя с '+shortDate(c.week);
      let right;
      if (c.index===n) {
        right=`<h3 tabindex="-1">${q?'Маяк горит!':'Шторм позади!'}</h3>
          <p>${q?'Все пять районов открыты. Именная грамота готова к печати.':'Босс побеждён. Значок «Громоотвод» уже в коллекции.'}</p>
          <div class="row">${btn('awards','К наградам','primary')} ${btn('city','Карта города')}</div>`;
      } else if (!question) {
        right=`<h3 tabindex="-1">Босс недели</h3>
          <p>После начала боя набор из трёх задач сохранится до понедельника. К решению можно вернуться в любой момент.</p>
          ${play?btn('start','Начать бой','primary'):'Ученик ещё не начинал бой.'}`;
      } else {
        right=`<p class="eyebrow">${q?'Маршрут по гавани':c.review?'Повторим после ошибки':'Задача недели'}</p>
          <h3 tabindex="-1">${stage} ${c.index+1} · ${question[1]}</h3><p id="cl-prompt">${question[2]}</p>
          ${play?`<form class="row" aria-label="Решение">
            <label>Ответ, ${question[3]} <input name="answer" aria-describedby="cl-prompt cl-feedback" inputmode="decimal" maxlength="16" autocomplete="off" required value="${esc(draft)}"></label>
            <button class="primary" type="submit">Проверить</button></form>`:'Ответить может только ученик.'}
          <details><summary>Подсказка</summary><p>${question[5]}</p></details>
          ${play?btn('study','Повторить тему','quiet'):''}`;
      }
      return `<div class="cl-grid">
        <div><p class="eyebrow">${esc(lead)}</p><h2>${title}</h2>
          ${q?harbor(c.quest):front(c.boss)}
          <div class="cl-steps" aria-hidden="true">${Array.from({length:n},(_,i)=>`<span class="${i<c.index?'cl-hit':''}">${i<c.index?'✓':i+1}</span>`).join('')}</div>
          <p><strong>${q?'Открыто замков':'Точных ударов'} · ${c.index} из ${n}</strong></p>
          <p>${intro}</p>${q?btn('city','На карту города','quiet'):''}
        </div><div class="cl-problem">${right}</div></div>`;
    }
    function city(c) {
      const i = site ?? Math.max(0,c.quest-1);
      return `<h2>Гавань · открыто ${c.quest} из 5</h2>
        ${harbor(c.quest,i)}
        <div class="cl-sites">${locks.map((x,j)=>`<button type="button" data-club="site-${j}" aria-pressed="${i===j}">${x[1]}<small>${j<c.quest?'Свет есть':j===c.quest?'На очереди':'Замок '+(j+1)}</small></button>`).join('')}</div>
        <h3>${locks[i][1]}</h3>
        ${i<c.quest?`<p>${story[i]}</p><p class="muted">${locks[i][2]} ${locks[i][6]}</p>`:`<p>${i===c.quest?'Решите задачу, чтобы зажечь свет в районе.':'Сначала откройте район «'+locks[c.quest][1]+'».'}</p>`}
        <div>${btn(c.quest===5?'awards':'quest',c.quest===5?'К наградам':'К замку № '+(c.quest+1))}</div>`;
    }
    // The preview and download share this whitelist. No names, keys or raw attempts.
    function resultCard(c) {
      return `<svg xmlns="http://www.w3.org/2000/svg" class="cl-card" width="760" height="438" viewBox="0 0 760 438" role="img" aria-label="Сезон. Баллы — ${c.points}. Открыто замков — ${c.quest}. Ударов за неделю — ${c.boss}. Тем с верными ответами — ${c.learned}. Исправлено ошибок — ${c.fixed}.">
        <rect width="760" height="438" fill="#113d88"/>
        <g fill="none" stroke="#c2d9ff" stroke-width="2">
          <path d="M40 84H720M40 304H720M40 390H720M495 262h207m-193 11h95m38 5h50"/>
          <path d="M564 242l20-103h42l20 103zM581 138v-28h49v28zM573 110l32-21 32 21zM556 242h98M605 90V78M574 188h63M578 166h54"/>
          <path d="M584 124L432 100v48z" stroke="none" fill="#ffcf69"/><circle cx="605" cy="124" r="9" fill="#ffcf69"/>
        </g>
        <g font-family="Arial,sans-serif" fill="white">
          <text x="40" y="55" font-size="27" font-weight="bold">ФИЗИКА · МОЙ СЕЗОН</text>
          <text x="718" y="55" text-anchor="end" font-size="27">${esc(monthLabel(c.day))}</text>
          <text x="37" y="222" font-size="142" font-family="Georgia,serif">${c.points}</text>
          <text x="42" y="267" font-size="30">${plural(c.points,'балл','балла','баллов')} за месяц</text>
          <text x="40" y="341" font-size="25">Замки · ${c.quest}/5</text><text x="369" y="341" font-size="25">Босс недели · ${c.boss}/3</text>
          <text x="40" y="374" font-size="23">Тем с успехом · ${c.learned}/25</text><text x="369" y="374" font-size="23">Исправлено ошибок · ${c.fixed}</text>
          <text x="40" y="422" font-size="19" fill="#c2d9ff">DDPHYS · Демонстрационные баллы</text>
        </g></svg>`;
    }

    function awards(c) {
      const badges = [
        ['Первый свет',c.quest>0,'Открыть первый замок','quest','К замкам'],
        ['Хранитель маяка',c.quest===5,'Районы со светом · '+c.quest+'/5','city','На карту'],
        ['Громоотвод',c.wins>0,'Неделя с '+shortDate(c.week)+' · '+c.boss+'/3. Побед всего · '+c.wins,'boss','К боссу'],
        ['Работа над ошибками',c.fixed>0,c.fixed?'Исправлено · '+c.fixed:'Дать верный ответ по теме после ошибки','errors','Повторить'],
        ['Кругозор',c.learned>=6,'Тем с верным ответом · '+Math.min(6,c.learned)+'/6','skills','К навыкам']
      ];
      const left=5-c.quest;
      return `<div class="cl-grid"><div>
         <p class="eyebrow">Значки · ${badges.filter(b=>b[1]).length} из ${badges.length}</p>
         <h2>${esc(pupil.name)}</h2>
         <ul class="cl-badges">${badges.map(([title,ok,progress,target,caption],i)=>`
            <li class="${ok?'cl-earned':''}">
              <svg viewBox="0 0 40 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
                <path d="M11 29L7 46l13-7 13 7-4-17"/><circle cx="20" cy="19" r="17" fill="var(--paper)"/>
                ${ok?'<path stroke-width="3" d="M11 19l6 6 12-13"/>':`<text x="20" y="25" text-anchor="middle" stroke="none" fill="currentColor" font-size="17">${i+1}</text>`}
              </svg>
              <span><strong>${title}</strong><small>${ok?'Получен'+(i?' · '+progress:''):progress}</small></span>
              ${(play || Object.hasOwn(views,target)) && (!ok || target==='boss')?btn(target,caption,'quiet'):''}
            </li>`).join('')}</ul>
         <h3>Именные грамоты</h3>
         <p>${left?'Чтобы получить грамоту «Хранитель маяка», откройте ещё '+left+' '+plural(left,'замок','замка','замков')+'.':'Все пять замков открыты.'}</p>
         ${!c.wins?'<p class="muted">Вторая грамота — за победу над боссом.</p>':''}
         <div class="row">${left?'':btn('print','Печать грамоты «Хранитель маяка»')} ${c.wins?btn('print-boss','Печать грамоты «Громоотвод»'):''}</div>
       </div><div>
         <p class="eyebrow">Без имени и класса</p><h2>Карточка результата</h2>
         ${resultCard(c)}
         <p>Баллы относятся к текущему месяцу, удары — к этой неделе. Замки, темы и исправления считаются за всё время.</p>
         <p class="muted">Сохраните картинку SVG на устройстве, чтобы поделиться ею самостоятельно. Карточка никуда не отправляется.</p>
         ${btn('card','Сохранить карточку без имени','primary')}
       </div></div>`;
    }

    root.innerHTML=`${pupil?`<div class="cl-toolbar">
      <div class="cl-tools" role="group" aria-label="Сезон и игры">
        ${Object.entries(views).map(([id,title])=>`<button type="button" data-club="${id}" aria-pressed="${view===id}">${title}</button>`).join('')}
      </div>${teacher?`<label>Ученик <select>${pupils.map((p,i)=>`<option value="${i}" ${p===pupil?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`:''}
      </div>`:'<p>Нет доступных учеников.</p>'}
      <div role="status" aria-live="polite" id="cl-feedback"></div><div class="cl-body"></div>`;
    const panel=root.querySelector('.cl-body'), status=root.querySelector('#cl-feedback');
    const drafts = new Map();

    function tell(message,error=false) {
      if (!active) return;
      status.dataset.tone=error?'error':'normal';
      status.textContent=message;
    }
    const token = c => c.id+'-'+(c.task?.[0] || 0);

    function render(reason) {
      if (!active || !pupil) return;
      const c=context();
      const challengeView=view==='quest'||view==='boss';
      const unchanged=challengeView && promptKey===token(c);
      const remote=reason==='remote';
      // Leave a live form untouched on unrelated commits (selection, IME and hint).
      if (remote && unchanged) return;
      const previous=root.ownerDocument?.activeElement;
      const focused=panel.contains(previous);
      const previousKey=focused && previous.dataset?.club;
      const hintOpen=unchanged && panel.querySelector('details')?.open;
      if (remote && challengeView) {
        drafts.delete(promptKey);
        tell('Задание изменилось в другой вкладке. Показан текущий этап.');
      }
      promptKey=challengeView?token(c):'';
      draft=drafts.get(promptKey)||'';
      for (const b of root.querySelectorAll('.cl-tools button')) {
        b.setAttribute('aria-pressed',String(b.dataset.club===view));
      }
      panel.innerHTML=view==='season'?season(c):view==='city'?city(c):view==='awards'?awards(c):challenge(c);
      const hint=panel.querySelector('details');
      if (hint && hintOpen) hint.open=true;
      if (remote && challengeView && focused) panel.querySelector('h3')?.focus();
      else if (reason==='answer' || reason==='start') {
        const field=panel.querySelector('input');
        if (field) {
          field.focus({preventScroll:true});
          if (unchanged) field.select();
        } else panel.querySelector('h3')?.focus();
      } else if (focused) {
        const restore=Array.from(panel.querySelectorAll('[data-club]')).find(b=>b.dataset.club===previousKey);
        const fallback=panel.querySelector('h2,h3');
        if (fallback) fallback.tabIndex=-1;
        (restore||fallback)?.focus({preventScroll:true});
      }
    }

    async function act(key) {
      if (busy || !active || !pupil) return;
      busy=true;
      let repaint=true;
      tell('');
      try {
        if (Object.hasOwn(views,key)) { view=key; site=null; return; }
        if (view==='city' && /^site-[0-4]$/.test(key)) { site=+key.slice(-1); return; }
        if (key==='month' || key==='all') { lifetime=key==='all'; return; }
        const c=context();
        if (['card','print','print-boss'].includes(key)) {
          repaint=false;
          exportResult(c,key);
          return;
        }
        if (!play) return;
        if (key==='skills') { api.go('skills',{studentId:pupil.id}); return; }
        if (key==='errors') { api.go('study',{view:'errors'}); return; }
        if (key==='study' && c.task) { api.go('study',{skill:c.task[0]}); return; }
        if (view==='boss' && key==='start' && !c.task && c.boss<3) {
          const skills=pick(c.events,c.week), review=unresolved(c.events).slice(0,3);
          await api.update(pupil.id,old=>validLineup(old,c.week)?old:{...old,week:c.week,skills,review});
          return;
        }
        if (key!=='answer' || (view!=='quest' && view!=='boss')) return;
        if (!c.task || token(c)!==promptKey) {
          tell('Задание изменилось. Проверьте условие и введите ответ заново.');
          return;
        }
        const num=parseAnswer(draft);
        if (num===null) {
          tell('Введите число без единиц. Для дроби подойдёт запятая или точка.',true);
          return;
        }
        const correct=num===c.task[4];
        const field=panel.querySelector('input');
        if (field) field.readOnly=true;
        await api.result({studentId:pupil.id,id:correct?c.id:'try-'+api.uid(),correct,skill:c.task[0],
          points:correct?2:0,label:views[view]+' · '+c.task[1],detail:c.task[2]+' '+c.task[6]});
        if (correct) drafts.delete(promptKey);
        tell(correct?'Верно! '+c.task[6]:'Попробуйте ещё раз. '+c.task[5],!correct);
      } catch { tell('Действие не удалось. Попробуйте ещё раз.',true); }
      finally { busy=false; if (repaint) render(key); }
    }

    function exportResult(c,key) {
      if (!pupil || view!=='awards') return;
      if (key==='card') {
        const a=document.createElement('a');
        a.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(resultCard(c));
        a.download='physics-'+c.day.slice(0,7)+'.svg';
        a.click();
        return;
      }
      const boss = key==='print-boss';
      if (boss ? !c.wins : c.quest!==5) return;
      const award = boss ? 'Громоотвод' : 'Хранитель маяка';
      const why = boss ? 'За победу над боссом недели и решение трёх задач по физике' : 'За решение пяти задач по физике и запуск маяка в гавани';
      const frame = document.createElement('iframe');
      frame.className='cl-print';
      frame.title='Печать именной грамоты';
      frame.tabIndex=-1;
      frame.onload=()=>{
        if (!active || !frame.isConnected) return;
        frame.onload=null;
        try {
          frame.contentWindow.onafterprint=()=>frame.remove();
          frame.contentWindow.print();
        } catch {
          frame.remove();
          tell('Печать не удалась. Проверьте настройки печати в браузере.',true);
        }
      };
      frame.srcdoc=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Грамота</title>
        <style>
        [data-module="club"] {font:14pt Georgia,serif; text-align:center; color:#123762; margin:0}
        [data-module="club"] article {padding:20mm 9mm; border:5px double #123762; break-inside:avoid}
        [data-module="club"] h1 {font-size:40pt; font-weight:normal; margin:18mm 0 0}
        [data-module="club"] h2 {font-size:27pt; overflow-wrap:anywhere; border-block:1pt solid #123762; padding:8mm 0; margin:12mm 0}
        [data-module="club"] p {max-width:105mm; margin:6mm auto; line-height:1.45}
        [data-module="club"] svg {width:100%; height:auto; --tint:#fff; --paper:#fff; --accent:#164889; --muted:#535f77; max-height:43mm}
        </style></head><body data-module="club"><article>
          <small>DDPHYS · ФИЗИКА</small><h1>Грамота</h1><p>«${award}»</p>
          <h2>${esc(pupil.name)}</h2><p>${why}</p>
          ${boss?front(3):harbor(5)}
          <p><small>Учебный пример · Дата печати ${esc(shortDate(c.day))}</small></p>
        </article></body></html>`;
      root.querySelector('.cl-print')?.remove();
      root.append(frame);
    }
    function click(e) { const key=e.target.closest('[data-club]')?.dataset.club; if(key) act(key); }
    function change(e) {
      if (!busy && teacher && e.target.matches('select')) {
        const selection=pupils[+e.target.value];
        if (!selection) return;
        pupil=selection;
        site=null;
        root.querySelector('.cl-print')?.remove();
        tell('');
        render('student');
      }
    }
    function input(e) {
      if (e.target.name==='answer' && promptKey) {
        draft=e.target.value;
        drafts.set(promptKey,draft);
      }
    }
    function submit(e) { e.preventDefault(); act('answer'); }
    const listeners={click,change,input,submit};
    for (const [type,fn] of Object.entries(listeners)) root.addEventListener(type,fn);
    const stop=api.watch(()=>{ if(!busy) render('remote'); });
    render();
    return ()=>{
      active=false;
      stop();
      drafts.clear();
      root.querySelector('.cl-print')?.remove();
      for (const [type,fn] of Object.entries(listeners)) root.removeEventListener(type,fn);
    };
  }
  DD.register('club',{mount});
})();
