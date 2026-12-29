(() => {
  'use strict';

  const topics = [
    'Скорость', 'Ускорение', 'Второй закон Ньютона', 'Сила упругости', 'Импульс',
    'Работа', 'Энергия', 'Мощность', 'Плотность', 'Давление',
    'Сила Архимеда', 'Период', 'Волны', 'Нагревание', 'Плавление',
    'КПД', 'Заряд', 'Закон Ома', 'Соединение резисторов', 'Мощность тока',
    'Тепловое действие тока', 'Отражение', 'Линзы', 'Фотоны', 'Радиоактивность'
  ];
  const names = ['Нет попыток', 'Повторить', 'Закрепить', 'Уверенно'];
  const marks = ['·', '×', '~', '✓'];
  const hints = ['Решите первую задачу по теме.', 'Разберите ошибку и попробуйте ещё раз.',
    'Решите ещё одну задачу без ошибки.', 'Два последних ответа верны. Можно перейти к следующей теме.'];
  const sources = {
    exam:'Диагностика', study:'Повторение', skills:'Личный план', work:'Домашняя работа',
    sheets:'Листы класса', lab:'Тренажёр', steps:'По строкам', space:'Физика в 3D', club:'Клуб'
  };
  const valid = n => Number.isInteger(n) && n >= 1 && n <= topics.length;
  const list = a => Array.isArray(a) ? a : [];
  const cells = fn => topics.map((title, i) => fn(i + 1, title)).join('');
  const key = n => String(n).padStart(2, '0');
  const when = at => new Date(at).toLocaleString('ru-RU', {
    day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'
  });
  const asId = x => typeof x === 'string' && x.length && x.length <= 200 ? x : '';

  // Short, independent exercises. A target always reopens with its original values.
  const exercises = [
    x => [`Лыжник прошёл ${6*x} м за 6 с. Найдите среднюю путевую скорость.`, 'м/с', x, 'Разделите путь на время.'],
    x => [`За 3 с скорость машины выросла с 4 до ${4+3*x} м/с. Движение прямолинейное и равноускоренное. Найдите ускорение.`, 'м/с²', x, 'Разделите изменение скорости на время.'],
    x => [`Тележка массой ${x} кг движется с ускорением 3 м/с². Найдите равнодействующую сил по модулю.`, 'Н', x*3, 'Умножьте массу на ускорение.'],
    x => [`Линейную пружину жёсткостью 200 Н/м сжали на ${x} см. Найдите модуль силы упругости.`, 'Н', 2*x, 'Переведите сантиметры в метры и примените закон Гука.'],
    x => [`Мяч массой 500 г летит со скоростью ${2*x} м/с. Найдите модуль импульса мяча.`, 'кг·м/с', x, 'Выразите массу в килограммах и умножьте на скорость.'],
    x => [`Сила ${x} Н направлена вдоль перемещения 7 м. Какую работу она совершила?`, 'Дж', 7*x, 'Если направления совпадают, работа равна произведению силы на путь.'],
    x => [`На какую величину выросла потенциальная энергия груза массой ${x} кг при подъёме на 3 м? Примите g = 10 м/с².`, 'Дж', 30*x, 'Изменение энергии равно mgΔh.'],
    x => [`За 4 с насос совершил работу ${40*x} Дж. Найдите среднюю мощность.`, 'Вт', 10*x, 'Разделите работу на время.'],
    x => [`Образец объёмом 5 см³ имеет массу ${5*x} г. Найдите плотность.`, 'г/см³', x, 'Разделите массу на объём в указанных единицах.'],
    x => [`На площадь 0,5 м² равномерно действует перпендикулярная сила ${10*x} Н. Найдите давление.`, 'Па', 20*x, 'Разделите силу на площадь.'],
    x => [`При погружении тело вытеснило ${x} л воды. Найдите силу Архимеда при ρ = 1000 кг/м³ и g = 10 м/с².`, 'Н', 10*x, 'Переведите литры в м³ и найдите вес вытесненной воды.'],
    x => [`За ${8*x} с маятник совершил 8 полных колебаний. Чему равен период?`, 'с', x, 'Найдите время одного колебания.'],
    x => [`Частота волны 5 Гц, длина ${x} м. Найдите скорость волны.`, 'м/с', 5*x, 'Умножьте длину волны на частоту.'],
    x => [`Сколько теплоты нужно для нагрева 2 кг воды от 20 до ${20+x} °C? Удельная теплоёмкость 4200 Дж/(кг·°C). Потерь нет.`, 'Дж', 8400*x, 'Используйте Q = cmΔt.'],
    x => [`Сколько теплоты нужно для плавления ${x} кг льда при 0 °C? Удельная теплота плавления 330 кДж/кг.`, 'кДж', 330*x, 'Умножьте удельную теплоту плавления на массу.'],
    x => [`Установка получила 200 Дж и совершила полезную работу ${20*x} Дж. Найдите КПД в процентах.`, '%', 10*x, 'Разделите полезную работу на затраченную энергию и умножьте на 100.'],
    x => [`Какой заряд проходит через поперечное сечение проводника за ${x} с при постоянном токе 4 А?`, 'Кл', 4*x, 'Умножьте силу тока на время.'],
    x => [`Какое напряжение на резисторе сопротивлением ${x} Ом при токе 2 А?`, 'В', 2*x, 'По закону Ома напряжение равно произведению силы тока и сопротивления.'],
    x => [`Последовательно соединены резисторы на 8 Ом и ${x} Ом. Найдите общее сопротивление.`, 'Ом', 8+x, 'При последовательном соединении сопротивления складываются.'],
    x => [`Лампа работает при постоянном напряжении 12 В и токе ${x} А. Найдите мощность тока.`, 'Вт', 12*x, 'Для постоянного тока P = UI.'],
    x => [`Через резистор ${x} Ом проходит ток 2 А. Сколько теплоты выделится за 5 с?`, 'Дж', 20*x, 'По закону Джоуля — Ленца Q = I²Rt.'],
    x => [`Падающий луч образует с плоскостью зеркала угол ${x*5}°. Найдите угол отражения от нормали.`, '°', 90-x*5, 'Угол падения отсчитывают от нормали. Угол отражения ему равен.'],
    x => [`Оптическая сила собирающей линзы ${100/[20,25,50][x%3]} дптр. Найдите фокусное расстояние в сантиметрах.`, 'см', [20,25,50][x%3], 'Сначала найдите F = 1/D в метрах, затем переведите в сантиметры.'],
    x => [`При фотоэффекте энергия фотона ${x+3} эВ, работа выхода 3 эВ. Найдите наибольшую кинетическую энергию электрона.`, 'эВ', x, 'Из энергии фотона вычтите работу выхода.'],
    x => [`В образце ${400*x} радиоактивных ядер. Сколько в среднем останется нераспавшихся ядер через два периода полураспада?`, 'ядер', 100*x, 'За каждый период в среднем остаётся половина ядер.']
  ];
  const problem = t => exercises[t.skill-1](2 + Array.from(t.id).reduce((n,c) => n + c.charCodeAt(0), 0) % 8);
  const solvedId = t => 'target/' + t.id + '/ok';

  function analyse(events, people) {
    const rows = new Map(people.map(p => [p.id, topics.map(() => ({log: [], right: 0, level: 0}))]));
    for (const e of events) {
      if (!rows.has(e?.studentId) || !valid(e.skill) || typeof e.correct !== 'boolean' || !Number.isFinite(e.at)) continue;
      const cell = rows.get(e.studentId)[e.skill-1];
      cell.log.push(e);
      if (e.correct) cell.right++;
    }
    for (const row of rows.values()) for (const c of row) {
      // The API is chronological. Reverse first so the last arrival wins timestamp ties.
      c.log.reverse();
      if (c.log.some((e,i) => i && e.at > c.log[i-1].at)) c.log.sort((a,b) => b.at - a.at);
      if (c.log.length) c.level = !c.log[0].correct ? 1 : c.log[1]?.correct ? 3 : 2;
    }
    return rows;
  }

  function priorities(row) {
    return row.map((c,i) => ({...c,n:i+1})).filter(c => c.level === 1 || c.level === 2)
      .sort((a,b) => a.level - b.level || b.log[0].at - a.log[0].at);
  }

  const targetsOf = data => list(data?.targets).filter(t => valid(t?.skill) && asId(t.id) && Number.isFinite(t.at));
  const solved = (row,t) => row[t.skill-1].log.some(e =>
    e.correct && e.module === 'skills' && e.id === solvedId(t));
  const lessonAliases = new Map([['Сложение сил',3],['Закон Гука',4],['Давление жидкости',10]]);
  const lessonSkill = l => valid(l.skill) ? l.skill : topics.indexOf(l.title) + 1 || lessonAliases.get(l.title) || 0;

  function catchUp(api, person, targets, personal, row, focus) {
    const sid = person.id;
    const own = api.user.role === 'student';
    const attendance = api.read('office',(own ? 'private:' : 'home:')+sid,{})?.attendance || {};
    const lessons = list(api.read('office','public',{})?.lessons).filter(l => asId(l?.id) &&
      !l.cancelled && l.group === person.group && attendance[l.id] === 'absent');
    if (!lessons.length) return {items:[], tasks:[]};
    const tasks = list(api.read('work','public',{})?.tasks).filter(t =>
      asId(t?.id) && !t.cancelled && t.group === person.group);
    const needsPapers = lessons.some(l=>l.taskId) || tasks.some(t=>t.lessonId) || targets.some(t=>t.taskId);
    const papers = tasks.length && needsPapers ? api.read('work',sid,{})?.papers : null;
    const items = lessons.map(l => {
      const target = targets.findLast(t => t.lessonId === l.id);
      const topic = list(personal?.topics).find(x => x?.lessonId === l.id)?.skill;
      const n = target?.skill || lessonSkill(l) || (valid(topic) ? topic : 0);
      // A teacher can replace the original link in one plan. A new Office link
      // is independent of that choice and must remain reachable after practice.
      const added = target && asId(l.taskId) && l.taskId !== target.officeTaskId &&
        tasks.some(t=>t.id===l.taskId);
      const taskId = added || !target ? l.taskId : target.taskId;
      const work = tasks.find(t => taskId ? t.id === taskId : !target && t.lessonId === l.id);
      const paper = work && list(papers?.[work.id]).at(-1);
      const exercise = target && !target.taskId;
      const practice = exercise && !solved(row,target);
      const complete = !practice && (work ? paper?.review?.redo === false : exercise);
      const pending = !practice && !!paper && !paper.review;
      const workStatus = !paper ? 'Не сдано' : !paper.review ? 'На проверке' :
        paper.review.redo ? 'На доработке' : 'Домашняя работа проверена';
      return {l, target, n, work, complete, pending, practice, workStatus};
    }).sort((a,b) => Number(b.l.id === focus) - Number(a.l.id === focus) ||
      String(b.l.start).localeCompare(String(a.l.start)));
    return {items, tasks};
  }

  DD.register('skills', {mount(root,api) {
    const {esc,user,params={}} = api;
    const teacher = user.role === 'teacher', learner = user.role === 'student';
    const staff = teacher || user.role === 'assistant';
    const people = api.students.filter(p => teacher || (learner ? p.id === user.id :
      user.role === 'parent' ? p.id === user.child : user.role === 'assistant' && p.group === user.group));
    if (!people.length) {
      root.innerHTML = '<p>Нет доступных учеников.</p>';
      return () => {};
    }
    let person = people.find(p => p.id === params.studentId) || people[0];
    let skill = valid(params.skill) ? params.skill : 0;
    let disposed = false, busy = false, origin = 'map', previous = '', state;
    const drafts = new Map(), choices = new Map();
    const btn = (a, text, v = '', cls = '') =>
      `<button type="button" data-sk="${a}" data-v="${esc(v)}" class="${cls}">${text}</button>`;
    const option = (id,text,selected) => `<option value="${esc(id)}"${selected?' selected':''}>${esc(text)}</option>`;
    const jump = n => btn('pick',key(n) + ' · ' + topics[n-1],n,'quiet');
    const actions = n => learner ? btn('study','Конспект',n) + btn('exam','Решить задачу',n,'primary') : '';
    function snapshot() {
      const group = people.filter(p => p.group === person.group);
      const rows = analyse(api.results(),group);
      const row = rows.get(person.id);
      const todo = priorities(row);
      const personal = learner ? api.get('private:'+person.id,{}) : {};
      const assigned = staff && !teacher ? [] : targetsOf(api.get((learner?'':'home:')+person.id,{}));
      const goals = [...assigned,...targetsOf(personal)];
      const {items, tasks} = staff && !teacher ? {items:[], tasks:[]} :
        catchUp(api,person,assigned,personal,row,params.lessonId);
      const standalone = goals.filter(t => !t.lessonId);
      const open = standalone.filter(t => !solved(row,t));
      if (!skill) skill = items.find(x => x.l.id === params.lessonId)?.n || open[0]?.skill || todo[0]?.n || 1;
      return {rows,group,row,todo,assigned,items,tasks,open,standalone};
    }

    function cellButton(p,n,cell,surface) {
      const chosen = person === p && skill === n;
      const desc = esc(`${p.name} · ${n}. ${topics[n-1]} · ${names[cell.level]} · верно ${cell.right} из ${cell.log.length}`);
      return `<button type="button" data-sk="cell" data-v="${esc(p.id)}" data-n="${n}" data-surface="${surface}"
        data-level="${cell.level}" aria-pressed="${chosen}" tabindex="${chosen ? 0 : -1}" aria-label="${desc}" title="${desc}">${surface === 'map' ?
          `<b>${key(n)} ${marks[cell.level]}</b><span>${topics[n-1]}</span>` : marks[cell.level]}</button>`;
    }

    function heatMap({group,rows}) {
      if (!staff) return '';
      const columns = topics.map((_,i) => {
        const tried = group.filter(p => rows.get(p.id)[i].level);
        const errors = tried.filter(p => rows.get(p.id)[i].level === 1);
        return {n:i+1,errors,count:tried.length};
      });
      const focus = columns[skill-1];
      const priorities = columns.filter(x=>x.errors.length)
        .sort((a,b) => b.errors.length - a.errors.length || a.count - b.count).slice(0,3);
      return `<section class="sk-group">
        <div class="row">${api.groups.filter(g => people.some(p => p.group === g.id)).map(g =>
          btn('group',esc(g.name),g.id,g.id === person.group ? 'primary' : 'quiet')).join('')}
          ${priorities.length ? '<b>Повторить в группе</b>' + priorities.map(c =>
            btn('weak',topics[c.n-1] + ' · ' + c.errors.length + ' из ' + c.count,c.n,'quiet')).join('') :
            '<span class="muted">Нет тем с ошибкой в последней попытке.</span>'}</div>
        <div class="sk-scroll" tabindex="0" role="region" aria-label="Результаты группы">
        <table><caption>Стрелки перемещают фокус, Enter открывает разбор. Внизу — сколько учеников ошиблись в последней попытке из тех, кто пробовал.</caption>
        <thead><tr><th scope="col">Ученик</th>${cells((n,t)=>`<th scope="col" title="${t}">${n}</th>`)}</tr></thead>
        <tbody>${group.map(p => `<tr><th scope="row">${esc(p.name)}</th>${cells(n =>
          `<td>${cellButton(p,n,rows.get(p.id)[n-1],'group')}</td>`)}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Повторить</th>${columns.map(c=>`<td>${c.count ? c.errors.length+'/'+c.count : '—'}</td>`).join('')}</tr>
        <tr><th scope="row">Нет попыток</th>${columns.map(c=>`<td>${group.length-c.count}</td>`).join('')}</tr></tfoot></table></div>
        <div class="row sk-summary"><b>${topics[skill-1]}</b>
        <span>${focus.count ? 'Повторить · ' + focus.errors.length + ' из ' + focus.count + ' пробовавших' : 'Тему ещё не пробовали'}</span>
        <span>Нет попыток · ${group.length-focus.count}</span>
        ${focus.errors.map(p=>btn('person',esc(p.name),p.id,'quiet')).join('')}</div></section>`;
    }

    function targetView(t,source) {
      const [question,unit] = problem(t);
      const id = esc(t.id);
      const last = state.row[t.skill-1].log.find(e => e.module === 'skills' && e.targetId === t.id);
      return `<article class="sk-item"><div class="sk-summary">${source} · ${esc(when(t.at))}</div>
        ${jump(t.skill)}<p>${question}</p>
        ${last && !last.correct ? `<p class="sk-wrong">Пока неверно. ${esc(last.detail)}</p>` : ''}
        ${learner ? `<form class="row" data-target="${id}">
          <label>Ответ, ${unit} <input inputmode="decimal" autocomplete="off" name="answer" required maxlength="20"
            data-answer="${id}" value="${esc(drafts.get(t.id) || '')}"></label>
          <button type="submit" class="primary">Проверить</button>${btn('study','Конспект',t.skill,'quiet')}
        </form>` : '<p class="muted">Ждём верного ответа на эту задачу.</p>'}</article>`;
    }

    function plan({open,assigned,todo,standalone,row}) {
      const recommendations = todo.filter(c=>!open.some(t=>t.skill===c.n)).slice(0,3);
      const next = row.findIndex((c,i)=>!c.level && !open.some(t=>t.skill===i+1)) + 1;
      const completed = standalone.filter(t=>solved(row,t));
      return `<section class="sk-plan"><h3>Личный план</h3>
        ${learner && open.length ? '<p>Решите каждую задачу здесь. Верный ответ закроет только её.</p>' : ''}
        ${open.map(t=>targetView(t,assigned.includes(t)?'От учителя':'Моя тренировка')).join('')}
        ${recommendations.length ? '<h4>Что повторить дальше</h4>' + recommendations.map(c =>
          `<div class="sk-next"><span>${names[c.level]}</span>${jump(c.n)}</div>`).join('') :
          next ? `<div class="sk-next"><span>Новая тема</span>${jump(next)}</div>` :
          !open.length ? '<p>По всем темам есть два верных ответа подряд.</p>' : ''}
        ${completed.length ? `<details data-fold="done"><summary>Выполнено · ${completed.length}</summary>
          ${completed.map(t=>`<div>${jump(t.skill)} · ${esc(when(t.at))}</div>`).join('')}</details>` : ''}
        </section>`;
    }

    function catchBlock({items,tasks}) {
      if (!items.length) return '';
      const active = items.filter(x=>!x.complete && !x.pending);
      const waiting = items.filter(x=>x.pending);
      const finished = items.filter(x=>x.complete);
      function card(x) {
        const {l,work,workStatus,target} = x;
        const choice = choices.get(person.id+'/'+l.id) || {};
        const n = target ? x.n : choice.n || x.n;
        const id = esc(l.id);
        const selection = `<label>Тема урока <select data-field="n" data-lesson="${id}">
            ${option('','Выберите тему',!n)}${cells((i,t)=>option(i,i+'. '+t,n===i))}</select></label>`;
        const picker = teacher && !target ? `<div class="row">${selection}
          ${tasks.length ? `<label>Задание <select data-field="task" data-lesson="${id}">
            ${option('','Тренировка в плане',!(choice.task ?? work?.id))}
            ${tasks.map(t=>option(t.id,t.title,t.id===(choice.task ?? work?.id))).join('')}</select></label>` : ''}
          ${n && (!work || (choice.task ?? work.id) !== work.id || n !== x.n) ?
            btn('link', (choice.task ?? work?.id) ? 'Связать с уроком' : 'Назначить тренировку',l.id,'primary') : ''}
          </div>` : '';
        const ask = learner ? btn('ask','Уточнить задание',l.id) : '';
        const subject = n ? jump(n) : '<span class="muted">Тема пока не выбрана</span>';
        const instruction = learner && !lessonSkill(l) && !target ? selection : subject;
        return `<article class="sk-missed" data-missed="${id}">
          <div class="sk-summary">${typeof l.start==='string' ? esc(l.start.slice(0,10).split('-').reverse().join('.'))+' · ' : ''}${esc(person.name)}</div>
          <h3>${esc(l.title)}</h3>
          <div class="row">${btn('lesson','Открыть урок',l.id)}
          ${instruction}${learner && n ? btn('notes','Конспект',l.id) : ''}
          ${work ? btn('homework','Домашняя работа',l.id) : !target || target.taskId ? ask : ''}</div>
          ${work ? `<p class="sk-summary">${esc(work.title)} · ${workStatus}</p>` : ''}
          ${x.practice ? targetView(target,'После пропуска') : ''}
          ${target?.taskId && !work ? '<p>Задание недоступно для этой группы.</p>' : ''}
          ${picker && work && x.n ? `<details data-fold="link-${id}"><summary>Изменить задание в плане</summary>
            <p>Изменение касается только этого плана. Домашняя работа сохранится в разделе заданий.</p>${picker}</details>` : picker}</article>`;
      }
      return `<section class="sk-catch">
        ${active.length ? `<h2>Как наверстать пропущенное</h2>${card(active[0])}` : ''}
        ${active.length > 1 ? `<details data-fold="lessons"><summary>Другие пропуски · ${active.length-1}</summary>
          ${active.slice(1).map(card).join('')}</details>` : ''}
        ${waiting.map(x=>`<div class="row"><span>На проверке · ${esc(x.l.title)}</span>${btn('homework','Домашняя работа',x.l.id,'quiet')}</div>`).join('')}
        ${finished.length ? `<details data-fold="caught"><summary>Пропущенные темы пройдены · ${finished.length}</summary>
          ${finished.map(x=>`<p>${esc(x.l.title)} · ${x.work ? 'Домашняя работа проверена' : 'Тренировка выполнена'}</p>`).join('')}</details>` : ''}
      </section>`;
    }

    function detail({row,open}) {
      const cell = row[skill-1];
      const lastError = cell.log.find(e=>!e.correct);
      const pending = open.find(t=>t.skill === skill);
      const action = pending ? '<span>Задача уже в плане</span>' :
        teacher ? btn('assign','Назначить тренировку','','primary') :
        learner ? btn('personal','Добавить в план') : '';
      const attempts = cell.log.slice(0,3).map(e=>`<li>
        <div class="sk-summary">${esc(when(e.at))} · ${esc(Object.hasOwn(sources,e.module) ? sources[e.module] : 'Практика')}</div>
        <b class="${e.correct ? 'sk-right' : 'sk-wrong'}">${e.correct ? 'Верно' : 'Ошибка'}</b> · ${esc(e.label)}
        ${e.detail ? `<div>${esc(e.detail)}</div>` : ''}</li>`).join('');
      return `<section class="sk-detail">
        <div class="sk-summary">${esc(person.name)} · ${names[cell.level]}</div>
        <h2 tabindex="-1" data-heading>${key(skill)}. ${topics[skill-1]}</h2>
        <p>${hints[cell.level]}</p>
        <div class="row">${actions(skill)}${action}</div>
        <div class="sk-history"><b>Верно за всё время · ${cell.right} из ${cell.log.length}</b>
        ${attempts ? `<h4>Последние попытки</h4><ol>${attempts}</ol>` :
          '<p class="muted">Попыток пока нет. После первой задачи здесь появится разбор.</p>'}
        ${lastError && !cell.log.slice(0,3).includes(lastError) ?
          `<p>Последняя ошибка · ${esc(when(lastError.at))} · ${esc(lastError.label)}. ${esc(lastError.detail || '')}</p>` : ''}
        </div>${btn('back','Вернуться к ячейке','','quiet')}
      </section>`;
    }

    function view() {
      const {row} = state;
      const counts = names.map((_,i)=>row.filter(c=>c.level===i).length);
      return `<div class="stack sk-wrap">
        <div class="row sk-key">${names.map((x,i)=>`<span><b>${marks[i]}</b> ${x}</span>`).join('')}
          <details data-fold="rules"><summary>Как читать карту</summary>
          <p>Точка — ещё нет ответов. Крестик — последняя попытка с ошибкой. Волна — один верный ответ, галочка — два или больше подряд. В разборе учтены все попытки по теме.</p></details></div>
        ${heatMap(state)}
        ${catchBlock(state)}
        <div class="sk-board">
          <section>
            <div class="row sk-intro"><strong>${esc(person.name)}</strong><span>Тем с попытками · ${25-counts[0]} из 25</span></div>
            <div class="sk-counts">${[3,2,1,0].map(i=>`<div><b>${counts[i]}</b> ${names[i]}</div>`).join('')}</div>
            <div class="row sk-summary"><b>${key(skill)} · ${topics[skill-1]}</b>${btn('detail','К разбору','','quiet')}</div>
            <div class="sk-grid">${cells(n=>cellButton(person,n,row[n-1],'map'))}</div>
            <p class="muted">Номера тем условные. Стрелки перемещают фокус, Enter открывает разбор. Карта учитывает попытки в учебных разделах.</p>
          </section>
          <div class="sk-side">${detail(state)}${plan(state)}</div>
        </div>
      </div>`;
    }

    function focusCell() {
      const el = root.querySelector('[data-surface="'+origin+'"][aria-pressed="true"]');
      el?.focus();
    }
    function keydown(e) {
      const surface = e.target.dataset.surface;
      if (!surface || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || busy || disposed) return;
      const width = surface === 'group' ? topics.length : 5;
      const cells = Array.from(root.querySelectorAll('[data-surface="'+surface+'"]'));
      const index = cells.indexOf(e.target);
      if (index < 0) return;
      const col = index % width;
      const offsets = {ArrowLeft:col ? -1 : 0,ArrowRight:col===width-1 ? 0 : 1,
        ArrowUp:-width,ArrowDown:width,Home:-col,End:width-1-col};
      if (!Object.hasOwn(offsets,e.key)) return;
      e.preventDefault();
      cells[index+offsets[e.key]]?.focus();
    }
    const focusKey = el => el ? JSON.stringify([el.dataset.sk,el.dataset.v,el.dataset.n,el.dataset.surface,
      el.dataset.field,el.dataset.lesson,el.dataset.answer,el.closest('form')?.dataset.target]) : '';

    function draw() {
      if (disposed || busy) return;
      state = snapshot();
      const html = view();
      if (previous === html) return;
      previous = html;
      const focus = root.ownerDocument?.activeElement;
      const active = focus && root.contains(focus) ? focusKey(focus) : '';
      const cursor = active && focus.selectionStart;
      const scroll = root.querySelector('.sk-scroll')?.scrollLeft || 0;
      const folds = Array.from(root.querySelectorAll('details[open]'),d=>d.dataset.fold);
      if (!root.querySelector('[data-sk-content]')) {
        root.innerHTML = '<div class="sk-live" role="status" aria-live="polite"></div><div data-sk-content></div>';
      }
      const body = root.querySelector('[data-sk-content]') || root;
      body.innerHTML = html;
      const live = root.querySelector('.sk-live');
      if (live) live.textContent = person.name + ' · ' + topics[skill-1] + ' · ' + names[state.row[skill-1].level];
      for (const d of root.querySelectorAll('details')) d.open = folds.includes(d.dataset.fold);
      const table = root.querySelector('.sk-scroll');
      if (table) table.scrollLeft = scroll;
      if (active) {
        const replacement = Array.from(root.querySelectorAll('button, select, input')).find(el=>focusKey(el)===active);
        replacement?.focus({preventScroll:true});
        if (Number.isInteger(cursor)) replacement?.setSelectionRange?.(cursor,cursor);
      }
    }

    function item(id) {
      return state.items.find(x=>x.l.id===id);
    }
    function pendingForLearner(id) {
      return state.open.find(t=>t.id===id) ||
        state.items.find(x=>x.practice && x.target.id===id)?.target;
    }
    async function save(work, message) {
      if (busy || disposed) return;
      busy = true;
      root.setAttribute?.('aria-busy','true');
      try {
        await work();
        if (!disposed) api.toast(message);
      } catch (e) {
        if (!disposed) api.toast(e?.message === 'Уже назначено' ? 'Эта задача уже в плане.' :
          'Не удалось сохранить. Проверьте данные и повторите попытку.');
      } finally {
        busy = false;
        if (!disposed) {
          root.removeAttribute?.('aria-busy');
          draw();
        }
      }
    }

    async function assign(lesson) {
      const sid = person.id;
      const choice = lesson && choices.get(sid+'/'+lesson.l.id);
      const n = lesson ? choice?.n || lesson.n : skill;
      const taskId = lesson ? choice?.task ?? lesson.work?.id ?? '' : '';
      if (!valid(n) || taskId && !state.tasks.some(t=>t.id===taskId)) return;
      const target = {id:api.uid(),skill:n,at:Date.now(),lessonId:lesson?.l.id || '',taskId};
      if (lesson) target.officeTaskId = asId(lesson.l.taskId);
      const row = state.row;
      const append = (old,guard=true) => {
        const entries = targetsOf(old);
        const duplicate = entries.some(t => target.lessonId ? t.lessonId === target.lessonId :
          !t.lessonId && t.skill===n && !solved(row,t));
        if (guard && duplicate) throw Error('Уже назначено');
        return {...old,targets:[...entries,target]};
      };
      if (teacher) {
        return save(()=>api.batch([['home:'+sid,old=>append(old)],[sid,old=>append(old,false)]]),
          taskId ? 'Урок связан с домашней работой.' : 'Тренировка добавлена в план.');
      }
      if (learner && !lesson) {
        await save(()=>api.update('private:'+sid,old=>append(old)),'Задача добавлена в план.');
        if (!disposed) Array.from(root.querySelectorAll('[data-answer]')).find(el=>el.dataset.answer===target.id)?.focus();
      }
    }

    async function submit(e) {
      const form = e.target;
      e.preventDefault();
      if (busy || disposed || !learner) return;
      const t = pendingForLearner(form.dataset.target);
      if (!t) return;
      const input = form.elements.answer;
      const text = input.value.trim();
      if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text) || text.length>15) {
        api.toast('Введите число без единиц измерения, например 2,5.');
        input.focus();
        return;
      }
      const [,unit,answer,hint] = problem(t);
      const correct = Number(text.replace(',','.')) === answer;
      const id = correct ? solvedId(t) : 'target/'+t.id+'/'+api.uid();
      await save(async()=>{
        await api.result({id,targetId:t.id,studentId:person.id,skill:t.skill,correct,
          label:topics[t.skill-1],detail:correct ? hint + ' Ответ — ' + answer + ' ' + unit + '.' : hint,
          points:correct?1:0});
        drafts.delete(t.id);
        skill = t.skill;
      },correct ? 'Верно. Задача выполнена.' : 'Попробуйте ещё раз. Подсказка под задачей.');
      if (!disposed) {
        if (solved(state.row,t)) root.querySelector('[data-heading]')?.focus();
        else Array.from(root.querySelectorAll('[data-answer]')).find(el=>el.dataset.answer===t.id)?.focus();
      }
    }

    function input(e) {
      const id = e.target.dataset.answer;
      if (learner && id) drafts.set(id,e.target.value);
    }

    async function change(e) {
      if (disposed || busy) return;
      const {field,lesson} = e.target.dataset;
      const x = item(lesson);
      if (!x || x.target || !['n','task'].includes(field)) return;
      const value = e.target.value;
      const k = person.id+'/'+lesson;
      const choice = choices.get(k) || {};
      if (field==='task' && teacher && (!value || state.tasks.some(t=>t.id===value))) {
        choices.set(k,{...choice,task:value});
      }
      if (field==='n' && valid(+value)) {
        if (learner && !lessonSkill(x.l)) {
          return save(()=>api.update('private:'+person.id,old=>({...old,topics:[
            ...list(old?.topics).filter(t=>t?.lessonId!==lesson),{lessonId:lesson,skill:+value}
          ]})),'Тема выбрана.');
        }
        if (teacher) choices.set(k,{...choice,n:+value});
      }
      previous = '';
      draw();
    }
    async function click(e) {
      const b = e.target.closest('button[data-sk]');
      if (!b || busy || disposed) return;
      const {sk,v,n,surface} = b.dataset;
      const x = item(v);
      if (sk==='group' && staff) {
        person = people.find(p=>p.group===v) || person;
        skill = 0;
        origin = 'map';
      }
      if (sk==='cell' && valid(+n)) {
        person = state.group.find(p=>p.id===v) || person;
        skill = +n;
        origin = surface === 'group' ? 'group' : 'map';
      }
      if (sk==='person') person = state.group.find(p=>p.id===v) || person;
      if (sk==='weak' && valid(+v)) {
        skill = +v;
        person = state.group.find(p=>state.rows.get(p.id)[skill-1].level===1) || person;
        origin = 'group';
      }
      if (sk==='pick' && valid(+v)) skill = +v;
      if (sk==='detail') return root.querySelector('[data-heading]')?.focus();
      if (sk==='back') return focusCell();
      if (learner && ['exam','study'].includes(sk) && valid(+v)) return api.go(sk,{skill:+v});
      if (sk==='lesson' && x) return api.go('office',{lessonId:x.l.id});
      if (sk==='homework' && x?.work) return api.go('work',{taskId:x.work.id,studentId:person.id});
      if (sk==='ask' && learner && x) return api.go('inbox',{studentId:person.id,lessonId:x.l.id,topic:'Уточнить задание по теме «'+x.l.title+'»'});
      if (sk==='notes' && learner && x?.n) return api.go('study',{skill:x.n});
      if (sk==='link' && teacher && x && !x.target && !x.complete && !x.pending) return assign(x);
      if ((sk==='assign' && teacher || sk==='personal' && learner) && !state.open.some(t=>t.skill===skill)) return assign();
      draw();
      if (sk==='pick') root.querySelector('[data-heading]')?.focus();
    }

    const handlers = {click,submit,input,change,keydown};
    draw();
    for (const [type,fn] of Object.entries(handlers)) root.addEventListener(type,fn);
    const off = api.watch(draw);
    return () => {
      disposed = true;
      off();
      for (const [type,fn] of Object.entries(handlers)) root.removeEventListener(type,fn);
      drafts.clear();
      choices.clear();
    };
  }});
})();
