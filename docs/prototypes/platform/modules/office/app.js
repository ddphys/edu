(() => {
  'use strict';

  const dateAt = (date, offset) => {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const ordered = (a, b) => a.start.localeCompare(b.start);
  const dayName = date => new Date(date.slice(0, 10) + 'T12:00:00Z')
    .toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const when = date => dayName(date) + ' · ' + date.slice(11, 16);
  const must = (ok, text = 'Данные изменились. Обновите список и повторите действие.') => {
    if (!ok) throw new Error(text);
  };
  const pack = old => ({ lessons: [], slots: [], ...old });
  const registry = old => ({ pupils: [], groups: [], codes: [], bookings: {}, marks: {}, ...old });
  const merge = (base, edits) => [...new Map([...base, ...edits].map(item => [item.id, item])).values()];
  const field = (data, key) => String(data.get(key) || '').trim();
  const normalized = s => s.trim().replace(/\s+/gu, ' ').normalize('NFC').toLocaleLowerCase('ru');
  const same = (a, b) => normalized(a) === normalized(b);
  function nameOf(value) {
    const name = value.trim();
    must(name.length > 0 && name.length <= 100 && !/[\u0000-\u001f\u007f]/.test(name),
      'Укажите имя и группу. В каждом поле допустимо до 100 знаков в одну строку.');
    return name;
  }
  const byteSize = text => encodeURIComponent(text).replace(/%[0-9A-F]{2}/g,'.').length;
  function parseCSV(source) {
    must(source && source.length <= 100000 && byteSize(source) <= 100000, 'Выберите непустой CSV до 100 КБ.');
    const lines = source.replace(/^\ufeff/, '').split(/\r\n?|\n/).filter(s => s.trim());
    must(lines.length >= 2 && lines.length <= 501, 'Нужна строка «Имя;Группа» и от 1 до 500 учеников.');
    const delimiter = lines[0].includes(';') ? ';' : ',';
    const rows = lines.map((line, i) => {
      let value = '', quoted = false, closed = false;
      const parts = [];
      for (let j = 0; j < line.length; j++) {
        const c = line[j];
        if (quoted) {
          if (c !== '"') value += c;
          else if (line[j + 1] === '"') { value += c; j++; }
          else { quoted = false; closed = true; }
        } else if (c === delimiter) {
          parts.push(value); value = ''; closed = false;
        } else if (c === '"' && !value && !closed) quoted = true;
        else {
          must(!closed && c !== '"', 'Лишний символ в строке ' + (i+1) + '.');
          value += c;
        }
      }
      must(!quoted && parts.length === 1, 'Проверьте кавычки и два столбца в строке ' + (i+1) + '.');
      must([...parts,value].every(x => x.trim() && x.trim().length <= 100),'Проверьте имя и группу в строке ' + (i+1) + '.');
      return [...parts,value].map(nameOf);
    });
    const header = rows.shift().map(normalized).join(',');
    must(['имя,группа','ученик,группа','name,group'].includes(header), 'Первая строка должна быть «Имя;Группа».');
    return rows;
  }
  function splitCSV(rows) {
    const cell = s => '"' + s.replace(/^[=+@\-＝＋＠－]/u, "'$&").replaceAll('"','""') + '"';
    const header = '\ufeffИмя;Группа';
    const batches = [];
    let csv = header, count = 0, bytes = byteSize(header);
    for (const row of rows) {
      const line = '\r\n' + row.map(cell).join(';');
      const size = byteSize(line);
      if (count >= 500 || bytes + size > 100000) {
        batches.push({csv,count});
        csv = header; count = 0; bytes = byteSize(header);
      }
      csv += line; bytes += size; count++;
    }
    if (count) batches.push({csv,count});
    return batches;
  }
  function prepareRows(old, rows, api) {
    const store = registry(old);
    const groups = merge(api.groups, store.groups), pupils = merge(api.students, store.pupils);
    const byName = new Map(groups.map(g => [normalized(g.name),g]));
    const keyOf = (group,name) => JSON.stringify([group,normalized(name)]);
    const names = new Set(pupils.map(p => keyOf(p.group,p.name)));
    const additions = [], classes = [];
    for (const [name, label] of rows) {
      const key = normalized(label);
      let group = byName.get(key);
      if (!group) {
        group = {id:api.uid(), name:label};
        classes.push(group);
        byName.set(key,group);
      }
      const identity = keyOf(group.id,name);
      if (names.has(identity)) continue;
      names.add(identity);
      additions.push({id:api.uid(),name,group:group.id});
    }
    return {
      next: { ...store, pupils:[...store.pupils,...additions], groups:[...store.groups,...classes] },
      additions, classes, skipped:rows.length - additions.length
    };
  }
  const skillLabels = ['Скорость','Ускорение','Второй закон Ньютона','Сила упругости','Импульс',
    'Работа','Энергия','Мощность','Плотность','Давление','Сила Архимеда','Период','Волны','Нагревание',
    'Плавление','КПД','Заряд','Закон Ома','Соединение резисторов','Мощность тока','Тепловое действие тока',
    'Отражение','Линзы','Фотоны','Радиоактивность'];
  const skills = skillLabels.map((name,i) => ({id:String(i+1),name}));
  const isSkill = v => Number.isInteger(v) && v >= 1 && v <= 25;
  const completed = (papers, taskId) => {
    const attempts = papers?.[taskId];
    const last = Array.isArray(attempts) && attempts.at(-1);
    return !!last && !last.review?.redo;
  };
  const sections = {
    teacher:['calendar','consultations','missed','roster'],student:['calendar','consultations','missed','invite'],
    assistant:['calendar','consultations'],parent:['calendar','consultations','missed']
  };
  const labels = {calendar:'Две недели',consultations:'Консультации',missed:'Пропуски',roster:'Ученики и группы',invite:'Приглашение'};
  const stamp = x => encodeURIComponent(JSON.stringify([x.title,x.group,x.start,x.url,x.cancelled,x.skill,x.taskId,x.previous,x.rev])).replaceAll("'",'%27');
  const hhmm = d => String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
  const iso = date => date.slice(0,10);
  const shortDate = date => dayName(date) + ' ' + date.slice(0,4);
  function checkStart(start) {
    must(+start.slice(0,4) > 0 && +start.slice(0,4) < 9999 && /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(start)
      && Number.isFinite(Date.parse(start + 'Z')) && dateAt(start.slice(0, 10), 0) === start.slice(0, 10), 'Проверьте дату и время.');
    return start;
  }
  function recording(value) {
    if (!value) return '';
    try {
      const u = new URL(value);
      if (/^https:\/\//i.test(value) && u.protocol === 'https:' && !u.username && !u.password && value.length <= 1500 && u.href.length <= 1500) return u.href;
    } catch {}
    throw new Error('Для записи нужна ссылка https:// без логина и пароля.');
  }
  function insert(old, kind, item, replace) {
    const data = pack(old);
    must(![...data.lessons, ...data.slots].some(x => x.id !== item.id && !x.cancelled && x.start === item.start),
      'В это время уже есть занятие или консультация.');
    if (!replace) return { ...data, [kind]: [...data[kind], item] };
    must(data[kind].some(x => x.id === item.id && !x.cancelled && stamp(x) === replace));
    const next = data[kind].map(x => {
      if (x.id !== item.id) return x;
      const updated = { ...x, ...item };
      if (!item.cancelled) {
        if (!item.skill) delete updated.skill;
        if (!item.taskId) delete updated.taskId;
      }
      return updated;
    });
    return { ...data,[kind]:next };
  }

  DD.register('office', { mount(root, api) {
    const { role, id } = api.user;
    const teacher = role === 'teacher' && id === 't1';
    const student = role === 'student';
    const personal = student || role === 'parent';
    const sid = student ? id : role === 'parent' ? api.user.child : api.studentId;
    const canView = sections[role] || [];
    const isFuture = start => start > api.today() + 'T' + hhmm(new Date());
    const tasks = () => api.read('work', 'public', {}).tasks || [];
    const assignment = x => x.taskId && tasks().find(t => t.id === x.taskId && t.group === x.group);
    let viewStaff, viewPublic;
    let preview = null, rosterGroup = '', chosenDay = '', expanded = '';
    const drafts = new Map();
    const unavailable = new Set();
    const esc = value => api.esc(String(value ?? ''));
    const groupOf = key => api.students.find(s => s.id === key)?.group;
    const known = key => api.students.some(s => s.id === key);
    const shared = () => viewPublic || pack(api.get('public', {}));
    const staff = () => viewStaff || registry(teacher ? api.get('staff', {}) : {});
    const pupils = () => merge(api.students, staff().pupils);
    const groups = () => merge(api.groups, staff().groups);
    const groupName = key => groups().find(x => x.id === key)?.name || 'Группа';
    const active = () => pupils().filter(x => !x.archived);
    const marks = key => known(key)
      ? api.get((student ? 'private:' : 'home:') + key, {}).attendance || {}
      : staff().marks[key] || {};
    const visible = group => teacher || (personal ? groupOf(sid) === group : api.groups.some(x => x.id === group && group === 'g1'));
    const lessons = () => shared().lessons.filter(x => visible(x.group)).sort(ordered);
    const first = lessons().find(x => x.id === api.params?.lessonId);
    let from = first?.start.slice(0, 10) || api.today();
    let focus = first?.id || '', filter = '', section = 'calendar', busy = false, gone = false;
    const btn = (action, label, key = '', cls = '', extra = '') =>
      `<button type="button" data-do="${action}" data-key="${esc(key)}" class="${cls}" ${extra}>${esc(label)}</button>`;
    const input = (name, title, value = '', type = 'text', attrs = 'required maxlength="100"') =>
      `<label>${title}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`;
    const select = (items, value, name = 'group', label = 'Группа') =>
      `<label>${label}<select name="${name}">${items.map(x =>
        `<option value="${esc(x.id)}"${x.id === value ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`;
    const form = (kind, contents, submit, key = '') =>
      `<form data-kind="${kind}" data-key="${esc(key)}" class="row">${contents}<button type="submit" class="primary">${submit}</button></form>`;
    const empty = str => `<p class="muted">${str}</p>`;
    const rowStamp = x => encodeURIComponent(JSON.stringify([x.name,x.group,!!x.archived])).replaceAll("'",'%27');
    const versionField = x => `<input type="hidden" name="before" value="${esc(rowStamp(x))}">`;
    const showRecord = item => {
      try {
        const url = recording(item.url);
        if (url) return `<details class="of-url"><summary>Запись урока · показать ссылку</summary>
          <label>Адрес записи<input type="text" value="${esc(url)}" readonly data-record></label>
          <small>Скопируйте адрес. Для просмотра может понадобиться интернет.</small></details>`;
      } catch {}
      return empty('Записи пока нет.');
    };
    const editor = item => {
      const links = tasks().filter(t => api.groups.some(g => g.id === t.group))
        .map(t => ({id:t.id, name:groupName(t.group) + ' · ' + t.title}));
      return form('lesson',
        input('title', 'Тема урока', item?.title) + select(groups(), item?.group || filter)
        + input('start', 'Дата и время', item?.start || (chosenDay || from) + 'T17:00', 'datetime-local')
        + input('url', 'Ссылка на запись', item?.url, 'url', 'placeholder="https://…" maxlength="1500"')
        + select([{id:'',name:'Без привязки'},...skills],String(item?.skill || ''),'skill','Конспект по теме')
        + select([{id:'',name:'Без привязки'},...links],item?.taskId,'task','Домашняя работа')
        + (item ? `<input type="hidden" name="before" value="${esc(stamp(item))}">${btn('reset-edit','Сбросить правки',item.id)}` : ''),
        item ? 'Сохранить изменения' : 'Добавить урок', item?.id);
    };
    function summary(x, date = true) {
      const sign = x.cancelled ? 'Отменён' : x.previous ? 'Перенесён' : x.url ? 'Есть запись' : 'Урок';
      const moved = x.previous && !x.cancelled
        ? `<small>Было ${esc(when(x.previous))} → ${esc(when(x.start))}</small>` : '';
      return `<article class="of-entry"><button class="of-event" type="button" data-do="focus" data-key="${esc(x.id)}" aria-expanded="${focus === x.id}">
          <time datetime="${esc(x.start)}">${esc(date ? when(x.start) : x.start.slice(11,16))}</time>
          <span><b>${esc(x.title)}</b><small>${esc(groupName(x.group))}</small>${moved}</span>
          <span>${sign} ${focus === x.id ? '−' : '+'}</span>
        </button>${focus === x.id ? detail(x) : ''}</article>`;
    }
    function detail(x) {
      if (x.cancelled) return empty('Урок отменён.');
      if (!teacher) {
        const status = personal && marks(sid)[x.id];
        return `<div class="of-detail row">${showRecord(x)}
          ${status === 'present' ? 'На уроке' : status === 'absent' ? btn('section','Как догнать','missed') : ''}
          ${personal ? btn('help', 'Задать вопрос', x.id) : ''}
          ${student && isFuture(x.start) ? btn('absent','Сообщить о пропуске',x.id) : ''}</div>`;
      }
      const list = active().filter(p => p.group === x.group);
      const rows = list.map(p => {
        const mark = marks(p.id)[x.id];
        const choices = [['present','На уроке'], ['absent','Пропуск'], ['clear','Без отметки']];
        return `<fieldset><legend>${esc(p.name)}</legend><div class="row">${choices.map(([v,label]) =>
          btn('mark', label, p.id, '', `data-lesson="${esc(x.id)}" data-mark="${v}" data-prior="${esc(mark || 'clear')}" aria-pressed="${(mark || 'clear') === v}"`)).join('')}</div></fieldset>`;
      });
      return `<section class="of-detail"><h4>Посещаемость</h4>
        <div class="of-attendance">${rows.join('') || empty('В группе пока нет учеников.')}</div>
        <details data-panel="change-${esc(x.id)}"><summary>Перенести урок, изменить тему или добавить запись</summary>${editor(x)}</details>
        <div class="of-line">${showRecord(x)}
          <details><summary>Отменить урок</summary><p>Отменить «${esc(x.title)}» для группы ${esc(groupName(x.group))} · ${esc(when(x.start))}?</p>
          ${btn('cancel','Подтвердить отмену',x.id,'danger',`data-before="${esc(stamp(x))}"`)}</details>
        </div></section>`;
    }
    function mySlots() {
      if (!personal) return [];
      return api.get((student ? '' : 'home:') + sid, {}).confirmed || [];
    }
    function calendar() {
      const last = dateAt(from,13), mine = mySlots();
      const all = lessons().filter(x => !filter || x.group === filter);
      const events = all.concat(shared().slots.filter(x => x.booked && (teacher || mine.includes(x.id)))
        .map(x => ({...x,consultation:true}))).sort(ordered);
      const inRange = events.filter(x => iso(x.start) >= from && iso(x.start) <= last);
      const currentRange = from <= api.today() && api.today() <= last && !chosenDay;
      const nearest = currentRange && all.find(x => !x.cancelled && isFuture(x.start));
      const catchUp = student && currentRange && absences().find(row => !row.done);
      let lead = '';
      if (catchUp) {
        lead = `<div class="of-line of-next"><div><div class="eyebrow">Как догнать</div><h3>${esc(catchUp.x.title)}</h3></div>
          <div class="row">${btn('section','План разбора','missed','primary')}${btn('help','Задать вопрос',catchUp.x.id)}</div></div>`;
      } else if (nearest && personal) {
        lead = `<div class="of-line of-next"><div><div class="eyebrow">Ближайший урок · ${esc(when(nearest.start))}</div>
          <h3>${esc(nearest.title)}</h3></div><div class="row">${btn('open','К уроку',nearest.id,'primary')}${btn('help','Задать вопрос',nearest.id)}</div></div>`;
      }
      const days = Array.from({length:14},(_,i) => dateAt(from,i));
      const strip = days.map(day => {
        const entries = inRange.filter(x => iso(x.start) === day);
        const n = entries.filter(x => !x.cancelled).length;
        const weekday = dayName(day).split(',')[0];
        return `<button type="button" data-do="day" data-key="${day}" aria-pressed="${chosenDay === day}"
          aria-label="${esc(dayName(day))}, занятий ${n}" ${day === api.today() ? 'aria-current="date"' : ''}>
          <small>${esc(weekday)}</small><b>${Number(day.slice(8))}</b><span>${n || (entries.length ? '×' : '·')}</span></button>`;
      }).join('');
      const lines = days.filter(day => !chosenDay || day === chosenDay).map(day => {
        const entries = inRange.filter(x => iso(x.start) === day);
        if (!entries.length) return '';
        return `<section class="of-day"><h4>${esc(dayName(day))}</h4><div>${entries.map(x => x.consultation
          ? `<div class="of-event"><time>${esc(x.start.slice(11))}</time><b>Консультация</b>${btn('section','К записи','consultations','quiet')}</div>`
          : summary(x,false)).join('')}</div></section>`;
      }).join('');
      return `${lead}<div class="of-line"><h3>${esc(dayName(from))} — ${esc(shortDate(last))}</h3>
          <div class="row">${btn('prev','← 14 дней')}${btn('today','Сегодня')}${btn('next','14 дней →')}</div></div>
        <div class="of-days">${strip}</div>
        <div class="of-line">
          ${chosenDay ? btn('day','Показать две недели','') : empty('Под датой указано число занятий. Нажмите дату, чтобы выбрать день.')}
          ${teacher ? select([{id:'',name:'Все группы'}, ...groups()],filter,'filter') : ''}
        </div>
        ${teacher ? `<details data-panel="lesson"><summary>Добавить урок</summary>${editor()}</details>` : ''}
        ${lines || empty(chosenDay ? 'На этот день занятий нет.' : 'В эти две недели занятий нет.')}
        ${teacher && !shared().lessons.length ? btn('examples','Добавить пример расписания') : ''}`;
    }
    function absences() {
      const list = teacher ? active() : api.students.filter(p => p.id === sid);
      const all = lessons().filter(x => !x.cancelled);
      return list.flatMap(p => {
        const attendance = marks(p.id);
        const missing = all.filter(x => x.group === p.group && attendance[x.id] === 'absent');
        if (!missing.length) return [];
        const papers = known(p.id) ? api.read('work',p.id,{}).papers : null;
        return missing.map(x => ({p,x,done:!!assignment(x) && completed(papers,x.taskId)}));
      }).sort((a,b) => ordered(b.x,a.x));
    }
    function missed() {
      const rows = absences(), closed = rows.filter(row => row.done);
      const activeRows = rows.filter(row => !row.done).map(({p,x}) => {
        const pupil = `data-pupil="${esc(p.id)}"`;
        return `<article class="of-entry of-plan"><p class="muted">${teacher ? esc(p.name) + ' · ' : ''}${esc(when(x.start))}</p>
          <h3>${esc(x.title)}</h3>
          <ol><li>${x.url ? showRecord(x) : btn('study','Разобрать примеры',x.id,'',pupil)}</li>
          <li>${btn('study',isSkill(x.skill) ? 'Конспект · ' + skillLabels[x.skill-1] : 'Выбрать конспект',x.id,'',pupil)}</li>
          <li>${known(p.id) ? btn('work',assignment(x) ? 'Домашняя работа · ' + assignment(x).title : 'К списку заданий',x.id,'',pupil)
            : 'Задания доступны ученикам с кабинетом.'}</li></ol>
          <div class="row">${btn('open','К уроку',x.id)}
          ${known(p.id) ? btn('help',teacher ? 'Написать ученику' : 'Задать вопрос',x.id,'',pupil) : ''}</div>
        </article>`;
      }).join('');
      const history = closed.length ? `<details><summary>Работа сдана · ${closed.length}</summary>
        ${closed.map(({p,x}) => `<p>${teacher ? esc(p.name) + ' · ' : ''}${esc(when(x.start))} · ${esc(x.title)}</p>`).join('')}</details>` : '';
      return (activeRows || empty(rows.length ? 'Все задания по пропущенным урокам сданы.' : 'Пропусков нет.')) + history;
    }
    function consultations() {
      const pupil = student ? api.get(id,{}) : {};
      const requests = pupil.requests || [];
      const mine = mySlots(), bookings = staff().bookings;
      const list = teacher ? active().filter(p => known(p.id)) : [];
      const applications = list.map(p => ({...p,requests:api.get(p.id,{}).requests || []}));
      const slots = shared().slots.slice().sort(ordered).filter(x => isFuture(x.start) || x.booked && (teacher || mine.includes(x.id)));
      const rows = slots.map(x => {
        const future = isFuture(x.start);
        const winner = teacher && pupils().find(p => p.id === bookings[x.id]);
        const candidates = applications.filter(p => p.requests.includes(x.id));
        let state = '';
        if (x.booked || winner || mine.includes(x.id) || pupil.closedSlots?.includes(x.id) || unavailable.has(x.id)) {
          state = winner ? 'Записан · ' + esc(winner.name) : mine.includes(x.id) ? 'Вы записаны' : 'Занято';
        } else if (student) {
          state = requests.includes(x.id) ? 'Ждём подтверждения' : btn('request','Подать заявку',x.id);
        } else if (candidates.length) {
          state = candidates.map(p => btn('confirm','Подтвердить · ' + p.name,x.id,'',`data-pupil="${esc(p.id)}"`)).join('');
        } else state = 'Свободно';
        return `<div class="of-line"><strong>${esc(when(x.start))}${future ? '' : ' · в прошлом'}</strong><div class="row">${state}</div></div>`;
      });
      return `${teacher ? form('slot',input('start','Начало консультации', dateAt(api.today(),1)+'T15:00','datetime-local'),'Открыть время') : ''}
        ${student ? empty('Выберите удобное время. Преподаватель подтвердит одну заявку на каждую консультацию.') : ''}
        ${rows.join('') || empty('Для консультаций пока нет свободного времени.')}`;
    }
    function codeFor(key) {
      return known(key) ? api.get('private:' + key, {}).invite : staff().codes.find(c => c.id === key);
    }
    function redeem() {
      return `<p>Код действует один раз в этом браузере. Вход и создание учётной записи здесь не выполняются.</p>
        ${form('redeem', input('code','Код приглашения','','text','required maxlength="24" autocomplete="off"'), 'Проверить код в деморежиме')}`;
    }
    function invite() {
      return (codeFor(id)?.used ? '<p>Приглашение принято.</p>' : '') + redeem();
    }
    function exportsForRoster() {
      const names = new Map(groups().map(g => [g.id,g.name]));
      const records = active().sort((a,b) => Number(known(a.id)) - Number(known(b.id)));
      return splitCSV(records.map(p => [p.name,names.get(p.group) || 'Группа']));
    }
    function csvPanel() {
      const chunks = exportsForRoster();
      const exports = chunks.map(({count},i) =>
        btn('export',chunks.length === 1 ? 'Скачать CSV · все группы без архива' : 'Часть ' + (i+1) + ' · строк ' + count, i || '')).join('');
      const pending = preview ? prepareRows(staff(),preview,api) : null;
      const classes = pending ? merge(api.groups,pending.next.groups) : [];
      return `<details data-panel="csv" ${preview ? 'open' : ''}><summary>Импорт и экспорт CSV</summary>
        <p>Только вымышленные данные. Первая строка «Имя;Группа». До 500 учеников в кодировке UTF-8. Совпадения имени в одной группе пропускаются, включая архив.</p>
        ${form('import','<label>Файл CSV · до 100 КБ<input type="file" name="file" accept=".csv,text/csv"></label><label>Или вставьте строки<textarea name="csv" rows="3" maxlength="100000" placeholder="Имя;Группа&#10;Анна;Физика 8"></textarea></label>', 'Проверить CSV')}
        ${pending ? `<div class="of-preview"><h4>Новых учеников · ${pending.additions.length} &nbsp; Новых групп · ${pending.classes.length} &nbsp; Повторов · ${pending.skipped}</h4>
          <ul>${pending.additions.slice(0,10).map(p => `<li>${esc(p.name)} · ${esc(classes.find(g => g.id === p.group).name)}</li>`).join('')}</ul>
          ${pending.additions.length > 10 ? empty('Показаны первые 10 строк.') : ''}
          <div class="row">${pending.additions.length ? btn('import-now','Импортировать','', 'primary') : ''}${btn('discard','Отменить импорт')}</div></div>` : ''}
        ${chunks.length > 1 ? empty('Список разбит на части по 500 строк и до 100 КБ. Скачайте каждую часть отдельно.') : ''}
        <div class="row">${exports || empty('Активных учеников для выгрузки нет.')}</div></details>`;
    }
    function roster() {
      const classes = groups();
      const filtered = pupils().filter(p => !rosterGroup || p.group === rosterGroup);
      const rows = filtered.map(p => {
        const code = codeFor(p.id);
        const label = !code ? '' : code.used ? '<small>Приглашение принято</small>' :
          `<span>Код · <code>${esc(code.code)}</code></span>`;
        return `<article class="of-entry"><div class="of-line">
          <div><b>${esc(p.name)}</b><small>${esc(groupName(p.group))}${p.archived ? ' · в архиве' : ''}</small>${label}</div>
          <div class="row">${p.archived ? '' : btn('edit','Изменить',p.id) + btn('invite',code ? 'Новый код' : 'Выдать код',p.id)}
          ${btn('archive',p.archived ? 'Вернуть' : 'В архив',p.id)}</div></div>
          ${expanded === p.id && !p.archived ? form('edit',versionField(p) + input('name','Имя ученика',p.name)
            + (known(p.id) ? '<small>Группа закреплена за учебным кабинетом.</small>' : select(classes,p.group))
            + btn('reset-person','Сбросить правки',p.id),'Сохранить',p.id) : ''}
        </article>`;
      });
      return `<p class="muted">Список действует в этом журнале. Добавленные ученики и группы не меняют кабинеты платформы.</p>
        ${form('pupil',input('name','Имя ученика') + select(classes,rosterGroup),'Добавить ученика')}
        <details data-panel="groups"><summary>Группы · ${classes.length}</summary>
          ${form('group', input('name','Название группы'), 'Создать группу')}
          ${classes.map(g => `<div class="of-line"><b>${esc(g.name)}</b>${api.groups.some(x => x.id === g.id)
            ? empty('Группа платформы') : form('rename',versionField(g) + input('name','Новое название',g.name) + btn('reset-group','Сбросить',g.id),'Переименовать',g.id)}</div>`).join('')}
        </details>${csvPanel()}
        <details data-panel="redeem"><summary>Проверить приглашение</summary>${redeem()}</details>
        <div class="of-line">${select([{id:'',name:'Все группы'}, ...classes],rosterGroup,'rosterGroup')}
          <span>В списке · ${filtered.length}</span></div>${rows.join('') || empty('В группе пока нет учеников.')}`;
    }
    const formKey = form => form.dataset.kind + ':' + form.dataset.key;
    const views = { calendar, missed, consultations, roster, invite };
    const frame = html => `<div class="of-wrap stack"><div class="of-tabs row" role="group" aria-label="Разделы расписания">
      ${canView.map(k => btn('section', labels[k], k, k === section ? 'primary' : 'quiet',
        k === section ? 'aria-current="page"' : '')).join('')}</div>
      <div data-notice role="status" aria-live="polite"></div><div class="of-pane stack">${html}</div></div>`;
    function render() {
      if (gone) return;
      const pane = root.querySelector('.of-pane');
      const focused = root.ownerDocument.activeElement;
      const current = focused && pane?.contains(focused) ? focused : null;
      viewStaff = staff();
      viewPublic = shared();
      try {
        const html = views[section]();
        if (!pane) { root.innerHTML = frame(html); return; }
        const opened = new Set([...pane.querySelectorAll('[data-panel][open]')].map(el => el.dataset.panel));
        for (const button of root.querySelectorAll('.of-tabs button')) {
          const selected = button.dataset.key === section;
          button.className = selected ? 'primary' : 'quiet';
          button.setAttribute('aria-current',selected ? 'page' : 'false');
        }
        pane.innerHTML = html;
        for (const panel of pane.querySelectorAll('[data-panel]')) {
          if (opened.has(panel.dataset.panel)) panel.open = true;
        }
        for (const form of pane.querySelectorAll('form')) {
          const draft = drafts.get(formKey(form));
          if (draft) form.replaceWith(draft);
        }
        if (current) {
          const replacement = pane.contains(current) ? current :
            [...pane.querySelectorAll('button,select')].find(el =>
              el.name ? el.name === current.name : el.dataset.do && el.dataset.do === current.dataset.do &&
              el.dataset.key === current.dataset.key && el.dataset.mark === current.dataset.mark &&
              el.dataset.pupil === current.dataset.pupil);
          replacement?.focus({preventScroll:true});
        }
      } finally { viewStaff = viewPublic = null; }
    }
    async function redeemCode(code) {
      const message = 'Код неверен, отозван или уже использован.';
      const p = teacher ? active().find(p => codeFor(p.id)?.code === code) : {id};
      must(p && (teacher || student),message);
      if (known(p.id)) {
        await api.update('private:' + p.id, old => {
          must(old?.invite?.code === code && !old.invite.used,message);
          return {...old, invite:{...old.invite,used:true}};
        });
      } else {
        await api.update('staff', old => {
          const codes = registry(old).codes, entry = codes.find(c => c.code === code && c.id === p.id && !c.used);
          must(entry,message);
          return {...old, codes:codes.map(c => c === entry ? {...c,used:true} : c)};
        });
      }
      return 'Приглашение принято в деморежиме.';
    }
    async function act(action, key, el, data) {
      const item = lessons().find(x => x.id === key);
      if (action === 'section') {
        must(canView.includes(key),'Этот раздел недоступен.');
        section = key; return;
      }
      if (action === 'focus') { focus = key === focus ? '' : key; return; }
      if (action === 'day') {
        must(!key || Array.from({length:14},(_,i)=>dateAt(from,i)).includes(key));
        chosenDay = chosenDay === key ? '' : key; return;
      }
      if (action === 'open') {
        must(item); section = 'calendar'; focus = key; filter = chosenDay = ''; from = iso(item.start); return;
      }
      if (action === 'prev' || action === 'next' || action === 'today') {
        const next = action === 'today' ? api.today() : dateAt(from, action === 'prev' ? -14 : 14);
        must(/^\d{4}-/.test(next) && +next.slice(0,4)>0 && +next.slice(0,4)<9999,'Достигнута граница календаря.');
        from = next; focus = chosenDay = ''; return;
      }
      if (['study','work','help','absent'].includes(action)) {
        must(item && !item.cancelled && (teacher || personal));
        const studentId = teacher ? el.dataset.pupil : sid;
        if (action === 'study') return api.go('study',isSkill(item.skill) ? {skill:item.skill} : {});
        must(known(studentId) && groupOf(studentId) === item.group);
        if (action === 'work') return api.go('work', assignment(item) ? {studentId,taskId:item.taskId} : {studentId});
        if (action === 'absent') {
          must(student && isFuture(item.start),'О пропуске можно сообщить до начала урока.');
          return api.go('inbox',{studentId,lessonId:key,topic:'absence'});
        }
        return api.go('inbox',{studentId,topic:item.title});
      }
      if (action === 'redeem') return redeemCode(field(data,'code').toUpperCase());
      if (action === 'request' && student) {
        const slot = shared().slots.find(x => x.id === key);
        if (!slot || slot.booked || !isFuture(slot.start)) {
          render();
          throw new Error('Это время уже недоступно.');
        }
        const taken = new Error('Это время уже занято. Выберите другое.');
        try {
          await api.update(id, old => {
            if (old?.closedSlots?.includes(key) || old?.confirmed?.includes(key)) throw taken;
            const requests = old?.requests || [];
            must(!requests.includes(key), 'Вы уже отправили заявку.');
            must(isFuture(slot.start),'Время консультации прошло.');
            return { ...old, requests: [...requests, key] };
          });
        } catch (error) {
          if (error === taken) { unavailable.add(key); render(); }
          throw error;
        }
        // Pending status is derived by the row and never copied to a persistent notice.
        return 'Заявка отправлена.';
      }
      must(teacher, 'Действие доступно преподавателю.');
      if (action === 'reset-person' || action === 'reset-group') {
        drafts.delete((action === 'reset-person' ? 'edit:' : 'rename:') + key);
        return 'Загружены сохранённые данные.';
      }
      if (action === 'reset-edit') {
        drafts.delete('lesson:' + key); return 'Загружены сохранённые данные.';
      }
      if (action === 'lesson' || action === 'slot') {
        const start = checkStart(field(data, 'start')), title = field(data, 'title'), group = field(data, 'group');
        const lesson = action === 'lesson';
        must(!lesson || (title && groups().some(g => g.id === group)), 'Укажите тему и группу.');
        const entry = { id: key || api.uid(), start };
        const before = field(data,'before');
        if (lesson) {
          must(!key || (item && before === stamp(item)), 'Урок изменён в другой вкладке. Сбросьте правки и проверьте данные.');
          const skill = Number(field(data,'skill')), taskId = field(data,'task');
          must(!skill || isSkill(skill),'Выберите тему из списка.');
          must(!taskId || assignment({taskId,group}),'Проверьте, что задание назначено этой группе.');
          Object.assign(entry,{title:nameOf(title),group,url:recording(field(data,'url')),cancelled:false});
          if (skill) entry.skill = skill;
          if (taskId) entry.taskId = taskId;
          if (item && item.start !== start) entry.previous = item.start;
        }
        await api.update('public', old => {
          must(lesson || isFuture(start),'Выберите будущее время консультации.');
          return insert(old,lesson ? 'lessons' : 'slots',entry,key && before);
        });
        if (lesson) {
          focus = entry.id; filter = chosenDay = '';
          if (iso(start) < from || iso(start) > dateAt(from,13)) from = iso(start);
        }
        return lesson ? 'Урок сохранён.' : 'Время открыто для записи.';
      } else if (action === 'cancel') {
        must(item && !item.cancelled);
        await api.update('public',old => insert(old,'lessons',{id:key,start:item.start,cancelled:true},el.dataset.before || stamp(item)));
        drafts.delete('lesson:' + key);
        return 'Урок отменён.';
      } else if (action === 'mark') {
        const { lesson, mark } = el.dataset;
        const row = lessons().find(x => x.id === lesson && !x.cancelled);
        must(row && ['present','absent','clear'].includes(mark) && active().some(p => p.id === key && p.group === row.group));
        const change = old => {
          const attendance = { ...old?.attendance };
          if (mark === 'clear') delete attendance[lesson]; else attendance[lesson] = mark;
          return { ...old, attendance };
        };
        const expected = el.dataset.prior || marks(key)[lesson] || 'clear';
        const current = attendance => must((attendance?.[lesson] || 'clear') === expected,
          'Отметка уже изменилась в другой вкладке. Проверьте журнал перед сохранением.');
        // Guard the lesson and roster in the same transaction as both attendance copies.
        const batch = [['public', old => {
          const fresh = old?.lessons?.find(x => x.id === lesson);
          must(fresh && !fresh.cancelled && stamp(fresh) === stamp(row));
          return old;
        }],['staff',old => {
          const pupil = merge(api.students,old?.pupils || []).find(x => x.id === key);
          must(pupil && !pupil.archived && pupil.group === row.group);
          if (known(key)) return old || {};
          current(old?.marks?.[key]);
          return { ...old, marks:{...old?.marks,[key]:change({attendance:old?.marks?.[key]}).attendance} };
        }]];
        if (known(key)) batch.push(['home:'+key,old => {
          current(old?.attendance);
          return change(old);
        }],['private:'+key,change]);
        await api.batch(batch);
        return 'Посещаемость сохранена.';
      } else if (action === 'group' || action === 'rename') {
        const name = nameOf(field(data,'name')), expected = field(data,'before');
        await api.update('staff', old => {
          const local = registry(old).groups;
          must(!merge(api.groups, local).some(g => g.id !== key && same(g.name,name)), 'Группа уже существует.');
          const group = local.find(g => g.id === key);
          must(action === 'group' || (group && (!expected || expected === rowStamp(group))),
            'Группа изменена в другой вкладке. Сбросьте правки и проверьте название.');
          return { ...old, groups:merge(local,[{id:key || api.uid(),name}]) };
        });
        return 'Группа сохранена.';
      } else if (action === 'edit' && !data) {
        expanded = expanded === key ? '' : key;
      } else if (action === 'edit' || action === 'pupil') {
        const name = nameOf(field(data,'name')), group = groupOf(key) || field(data,'group');
        const expected = field(data,'before');
        await api.update('staff', old => {
          const store = registry(old);
          must(merge(api.groups,store.groups).some(x => x.id === group));
          const roster = merge(api.students,store.pupils), person = roster.find(p => p.id === key);
          must(action === 'pupil' || (person && !person.archived && (!expected || expected === rowStamp(person))),
            'Карточка изменена в другой вкладке. Сбросьте правки и проверьте данные.');
          must(!roster.some(p => p.id !== key && p.group === group && same(p.name,name)),
            'Такое имя уже есть в группе или архиве. Для тёзки добавьте фамилию.');
          return {...store,pupils:merge(store.pupils,[{...person,id:key || api.uid(),name,group}])};
        });
        expanded = '';
        if (rosterGroup) rosterGroup = group;
        return 'Карточка ученика сохранена.';
      } else if (action === 'import') {
        preview = null;
        const file = data.get('file');
        must(!file?.name || file.size <= 100000,'Файл больше 100 КБ.');
        must(!file?.name || !field(data,'csv'),'Выберите файл или вставьте строки.');
        const source = file?.name ? await file.text() : field(data,'csv');
        if (gone) return;
        must(!source.includes('\ufffd'),'Сохраните CSV в кодировке UTF-8.');
        preview = parseCSV(source);
        return 'Проверьте список перед импортом.';
      } else if (action === 'discard') {
        preview = null;
      } else if (action === 'import-now') {
        must(preview,'Сначала проверьте CSV.');
        let added;
        await api.update('staff',old => {
          const result = prepareRows(old,preview,api);
          added = result.additions.length;
          must(added,'Все ученики уже есть в списке или архиве.');
          return result.next;
        });
        preview = null;
        rosterGroup = '';
        return 'Добавлено учеников · ' + added;
      } else if (action === 'export') {
        const chunks = exportsForRoster(), number = Number(key || 0);
        must(chunks[number],'Обновите список перед выгрузкой.');
        const a = root.ownerDocument.createElement('a');
        a.download = chunks.length === 1 ? 'Ученики.csv' : 'Ученики-' + (number+1) + '.csv';
        a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(chunks[number].csv);
        a.click();
      } else if (action === 'invite') {
        const code = api.uid().replace(/-/g,'').slice(0,10).toUpperCase();
        must(active().some(p => p.id === key));
        must(!active().some(p => codeFor(p.id)?.code === code),'Повторите выдачу кода.');
        const invite = {id:key,code,used:false};
        if (known(key)) {
          await api.batch([['staff',old => {
            must(!old?.pupils?.some(p => p.id === key && p.archived),'Ученик в архиве. Выдача кода недоступна.');
            return old || {};
          }],['private:' + key,old => ({...old,invite})]]);
        } else {
          await api.update('staff',old => {
            const store = registry(old);
            must(store.pupils.some(p => p.id === key && !p.archived));
            return {...store, codes:[...store.codes.filter(c => c.id !== key),invite]};
          });
        }
        return 'Код приглашения · ' + code;
      } else if (action === 'archive') {
        const person = pupils().find(p => p.id === key);
        must(person);
        const batch = [['staff',old => {
          const store = registry(old);
          const p = merge(api.students,store.pupils).find(x => x.id === key);
          must(p && !!p.archived === !!person.archived);
          return {...old,pupils:merge(store.pupils,[{...p,archived:!p.archived}]),codes:store.codes.filter(c => c.id !== key)};
        }]];
        if (known(key)) batch.push(['private:' + key,old => ({...old,invite:null})]);
        await api.batch(batch);
        expanded = '';
        drafts.delete('edit:' + key);
        return person.archived ? 'Ученик возвращён в список.' : 'Ученик в архиве. Приглашение отозвано.';
      } else if (action === 'confirm') {
        const pupil = el.dataset.pupil;
        must(known(pupil));
        const confirm = old => ({ ...old, confirmed: [...(old?.confirmed || []), key] });
        // The four fixed pupil records share only the closed slot ID. A request
        // can check its own fresh record before public cache invalidation arrives.
        const close = api.students.filter(p => p.id !== pupil).map(p => [p.id, old => ({
          ...old, closedSlots:[...new Set([...(old?.closedSlots || []),key])]
        })]);
        await api.batch([['public', old => {
          const slot = old?.slots?.find(x => x.id === key);
          must(slot && !slot.booked,'Время уже занято.');
          must(isFuture(slot.start),'Время консультации прошло.');
          return { ...old, slots: old.slots.map(x => x.id === key ? { ...x, booked:true } : x) };
        }], ['staff', old => {
          must(!old?.bookings?.[key] && !old?.pupils?.find(p => p.id === pupil)?.archived);
          return { ...old, bookings:{ ...old?.bookings,[key]:pupil } };
        }],
        [pupil, old => { must(old?.requests?.includes(key)); return confirm(old); }], ['home:'+pupil, confirm], ...close]);
        return 'Запись на консультацию подтверждена.';
      } else if (action === 'examples') {
        const demo = ['Сложение сил','Закон Гука','Давление жидкости','Сила Архимеда'].map((title,i) => ({
          id:api.uid(),title,group:i % 2 ? 'g2' : 'g1',start:dateAt(api.today(), i * 3)+'T17:00',url:'',cancelled:false,skill:[3,4,10,11][i]
        }));
        await api.update('public', old => {
          must(!old?.lessons?.length);
          return demo.reduce((data,item) => insert(data,'lessons',item),pack(old));
        });
        filter = chosenDay = ''; from = api.today();
        return 'Пример расписания добавлен.';
      }
    }
    function notice(text) {
      const target = root.querySelector('[data-notice]');
      if (target && !gone) target.textContent = text;
    }
    async function run(el, action, data) {
      if (busy || gone) return;
      busy = true;
      if (data) el.inert = true;
      try {
        const message = await act(action,el.dataset.key,el,data);
        if (gone) return;
        if (data) drafts.delete(formKey(el));
        render();
        notice(typeof message === 'string' ? message : '');
      } catch (e) {
        if (gone) return;
        const message = e.message || 'Не удалось сохранить изменения.';
        notice(message);
        api.toast(message);
      } finally {
        if (data) el.inert = false;
        busy = false;
      }
    }
    const click = e => {
      if (e.target.hasAttribute?.('data-record')) { e.target.select(); return; }
      const el = e.target.closest('[data-do]');
      if (el && root.contains(el)) run(el,el.dataset.do);
    };
    const submit = e => {
      e.preventDefault();
      run(e.target,e.target.dataset.kind,new FormData(e.target));
    };
    const remember = e => {
      const form = e.target.form;
      if (!form) return;
      drafts.set(formKey(form),form);
      if (form.dataset.kind === 'import' && preview) {
        preview = null;
        root.querySelector('.of-preview')?.remove();
      }
    };
    const change = e => {
      if (e.target.name === 'filter') { filter = e.target.value; chosenDay = ''; render(); }
      else if (e.target.name === 'rosterGroup') { rosterGroup = e.target.value; render(); }
      else remember(e);
    };
    render();
    root.addEventListener('click',click);
    root.addEventListener('submit',submit);
    root.addEventListener('change',change);
    root.addEventListener('input',remember);
    const unwatch = api.watch(() => {
      if (gone) return;
      if (busy || root.querySelector('form:focus-within')) notice('Данные обновились в другой вкладке. Черновики сохранены до выхода из раздела.');
      else {
        if (student && section === 'consultations') notice('');
        render();
      }
    });
    return () => {
      gone = true;
      unwatch();
      root.removeEventListener('click',click);
      root.removeEventListener('submit',submit);
      root.removeEventListener('change',change);
      root.removeEventListener('input',remember);
      drafts.clear();
      preview = null;
    };
  }});
})();
