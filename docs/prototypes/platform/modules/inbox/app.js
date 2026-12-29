(() => {
  'use strict';

  const list = value => Array.isArray(value) ? value : [];
  const str = value => typeof value === 'string' ? value : '';
  const labels = { open: 'Ждёт ответа', answered: 'Есть ответ', closed: 'Решено' };
  const topics = { question: 'Вопрос по заданию', appeal: 'Пересмотр балла', absence: 'Не приду на урок' };
  const roles = { teacher: 'Преподаватель', assistant: 'Помощник', parent: 'Родитель', student: 'Ученик' };
  function statusLabel(thread) {
    if (thread.status !== 'answered') return labels[thread.status];
    const last = thread.messages.at(-1);
    const author = last?.actor === 't1' ? 'преподавателя' : last?.actor === 'a1' ? 'помощника' : '';
    if (!author) return labels.answered;
    return (thread.messages.length > 1 ? 'Ответ ' : 'Сообщение ') + author;
  }
  function topicCode(topic, taskId) {
    if (['appeal', 'Апелляция', topics.appeal].includes(topic)) return 'appeal';
    if (['absence', topics.absence].includes(topic)) return 'absence';
    return taskId || topic === 'question' ? 'question' : 'general';
  }
  function activeMatch(t, code, taskId, lessonId, paperId = '') {
    return t && t.status !== 'closed' && (t.code || topicCode(t.topic, t.taskId)) === code
      && (t.paperId || '') === paperId
      && ((taskId && t.taskId === taskId) || (lessonId && t.lessonId === lessonId));
  }
  function waitingSince(at) {
    const min = Math.floor((Date.now() - at) / 60000);
    if (min < 1) return 'только что';
    if (min < 60) return `${min} мин назад`;
    if (min < 1440) return `${Math.floor(min / 60)} ч назад`;
    return dateTime(at);
  }
  const defaultQuiet = { from: '22:00', to: '08:00', enabled: true };
  const validTime = time => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const localTime = date => [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
  function isQuiet({ from, to, enabled }, now) {
    const time = localTime(now);
    return enabled && (from < to ? from <= time && time < to : from <= time || time < to);
  }

  function schedule(tasks, lessons, papers, now, progress = {}) {
    const items = [];
    for (const t of tasks) {
      const last = list(papers?.[t.id]).at(-1);
      if (last && !last.review?.redo) continue;
      // Work requires a photo for tower. A returned paper always needs a new submission.
      if (!last && t.problemId && t.problemId !== 'tower' && progress[t.problemId]?.status === 'correct') continue;
      const at = Date.parse(t.due);
      if (!Number.isFinite(at)) continue;
      const overdue = at < now;
      items.push({ type: 'task', id: t.id, title: t.title, at, due: at - now <= 86400000,
        prefix: overdue ? 'Срок прошёл' : last ? 'Нужна доработка' : 'Сдать задание',
        text: `«${t.title}» · ${overdue ? 'срок был' : 'срок сдачи'} ${dateTime(at)}. ${last ? 'Исправьте решение и сдайте его ещё раз.' : 'Работа пока не сдана.'}` });
    }
    for (const l of lessons) {
      const at = Date.parse(l.start);
      if (l.cancelled || !Number.isFinite(at) || at <= now) continue;
      const due = at - now <= 600000;
      items.push({ type: 'lesson', id: l.id, title: l.title, at, due,
        prefix: due ? 'Скоро урок' : 'Занятие',
        text: `«${l.title}» · ${dateTime(at)}.${due ? ' До начала ' + Math.ceil((at - now) / 60000) + ' мин.' : ''}` });
    }
    return items.sort((a, b) => a.at - b.at);
  }
  const dateFormat = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
  function dateTime(value) {
    const date = new Date(value);
    return Number.isFinite(+date) ? dateFormat.format(date) : 'Дата не указана';
  }

  function mount(root, api) {
    const { user, esc, params = {} } = api;
    const teacher = user.role === 'teacher', helper = user.role === 'assistant';
    const staff = teacher || helper, family = user.role === 'parent';
    const pupils = api.students.filter(p => teacher || (helper && p.group === 'g1' && user.group === 'g1')
      || (family && user.child === p.id) || (user.role === 'student' && user.id === p.id));
    const pupil = id => pupils.find(p => p.id === id);
    const sources = pupils.flatMap(p => {
      const result = [];
      if (!family) result.push({ p, key: p.id, family: false });
      if (family || teacher) result.push({ p, key: 'family:' + p.id, family: true });
      return result;
    });
    const tasks = id => list(api.read('work', 'public', {}).tasks).filter(t => t && t.group === pupil(id)?.group && str(t.id));
    let checkedSchedule;
    const lessons = id => list(checkedSchedule ?? api.read('office', 'public', {}).lessons)
      .filter(l => l && l.group === pupil(id)?.group && str(l.id) && !l.cancelled);
    const groups = api.groups.filter(g => pupils.some(p => p.group === g.id));
    const posts = () => list(api.get('public', {}).announcements)
      .filter(a => a && groups.some(g => g.id === a.group)).sort((a, b) => b.at - a.at);
    const settings = () => api.get('self', {});
    const familyConsent = id => {
      const consent = api.read('family', 'family:' + id, {}).consent;
      return consent?.granted === true && (teacher || !consent.by || consent.by === user.id);
    };
    function papers(id, taskId) {
      if (!taskId || !pupil(id) || (family && !familyConsent(id))) return [];
      return list(api.read('work', id, {}).papers?.[taskId]).filter(p => p && str(p.id));
    }
    function validPaper(id, taskId, paperId, code) {
      const paper = papers(id, taskId).find(p => p.id === paperId);
      return !!paper && (code !== 'appeal' || !!paper.review);
    }
    const priority = t => staff ? t.status === 'open' && !(helper && t.teacherOnly) : t.status === 'answered';
    const threads = () => sources.flatMap(source =>
      list(api.get(source.key, {}).threads).filter(t => t && str(t.id) && Array.isArray(t.messages) && Object.hasOwn(labels, t.status))
        .map(t => ({ ...t, ...source }))
    ).sort((a, b) => Number(priority(b)) - Number(priority(a)) || b.updatedAt - a.updatedAt);
    const drafts = new Map(), composers = new Map();
    let busy = false, saving = false, disposed = false, error = '', selected = '', page = 'chat';
    let compose = null, lastKey = '', queueOnly = false, pendingRemoval = '', duplicateId = '', badLink = false;
    // Identical IDs in different channels must never redirect a reply or reuse a draft.
    const ref = t => JSON.stringify([t.key, t.id]);
    function selectedThread(all = threads()) {
      const matches = all.filter(t => ref(t) === selected);
      return matches.length === 1 ? matches[0] : null;
    }
    const canViewOffice = !family && !helper;
    let notice = { group: groups[0]?.id || '', title: '', body: '' }, quietDraft = null;
    function pendingChanges() {
      if (saving) return 'Изменения ещё сохраняются.';
      if ([...composers.values()].some(d => d.message.trim() || d.editedTopic))
        return 'В новом диалоге остался неотправленный черновик.';
      if ([...drafts.values()].some(d => d.message?.trim())) return 'В переписке остался неотправленный ответ.';
      if (notice.title.trim() || notice.body.trim()) return 'Объявление ещё не опубликовано.';
      const q = { ...defaultQuiet, ...settings().quiet };
      if (quietDraft && Object.keys(defaultQuiet).some(k => quietDraft[k] !== q[k]))
        return 'Настройки тихих часов ещё не сохранены.';
      return '';
    }
    const openForm = (source, taskId = '', topic = '', message = '', lessonId = '', paperId = '') => {
      if (!source) throw Error('Нет доступного адресата.');
      lastKey = source.key;
      const code = topicCode(topic, taskId);
      const title = ['question', 'appeal', 'absence', 'Апелляция', 'Вопрос по задаче'].includes(topic) ? topics[code] : topic;
      compose = { key: lastKey, taskId, paperId, lessonId, code, topic: title || topics[code] || 'Вопрос об учёбе', message };
      compose.initialTopic = compose.topic;
      composers.set(lastKey, compose);
      selected = '';
      page = 'chat';
      queueOnly = false;
    };
    function resume(source) {
      if (!source || !composers.has(source.key)) return openForm(source);
      lastKey = source.key;
      compose = composers.get(lastKey);
      selected = '';
      page = 'chat';
      queueOnly = false;
    }
    const first = sources.find(s => s.p.id === (params.studentId || api.studentId));
    let target = first?.p.id || pupils[0]?.id;
    const absenceText = (source, lesson) => {
      const intro = family ? `${source.p.name} пропустит урок` : 'Я пропущу урок';
      return `${intro} «${lesson.title}» (${dateTime(lesson.start)}). Подскажите, как его отработать?`;
    };
    // An aborted check can precede the Office cache update. Keep its scoped schedule
    // only until the next peer refresh, so the draft can be corrected immediately.
    const unavailable = 'Урок уже начался, отменён или недоступен вашей группе. Черновик остался здесь. Проверьте расписание.';
    const rescheduled = 'Расписание изменилось. Обновите дату в черновике и проверьте текст перед отправкой.';
    function upcoming(rows, group, lessonId) {
      if (!str(lessonId) || !group) return null;
      const matches = list(rows).filter(l => l?.id === lessonId);
      const lesson = matches[0];
      return matches.length === 1 && lesson.group === group && !lesson.cancelled &&
        Date.parse(lesson.start) > Date.now() ? lesson : null;
    }
    function currentLesson(source, draft) {
      return upcoming(checkedSchedule ?? api.read('office', 'public', {}).lessons, source.p.group, draft.lessonId);
    }
    function moved(lesson, draft) {
      return lesson && (lesson.start !== draft.lessonStart || lesson.title !== draft.lessonTitle);
    }
    function lessonContext(source, draft) {
      const lesson = currentLesson(source, draft);
      if (!lesson) {
        const next = !compose ? [] : lessons(source.p.id)
          .filter(l => l.id !== draft.lessonId && Date.parse(l.start) > Date.now());
        return `<p class="ib-error">${esc(unavailable)}</p>
          ${next.length ? `<p>Перенести черновик на другой урок</p><div class="row">${next.map(l =>
            button('retarget', l.title + ' · ' + dateTime(l.start), l.id)).join('')}</div>` :
            button('alerts', 'К напоминаниям')}`;
      }
      return `<p>${esc(lesson.title)} · ${esc(dateTime(lesson.start))}. Посещаемость отмечает преподаватель.</p>
        ${moved(lesson, draft) ? `<p class="ib-error">${esc(rescheduled)}</p>
          ${button('reschedule', 'Обновить дату в черновике')}` : ''}`;
    }
    function reviseDraft(id) {
      const draft = compose || drafts.get(selected);
      const source = compose ? sources.find(s => s.key === compose.key) : selectedThread();
      if (!draft?.lessonId || !source || (id && !compose)) throw Error('Черновик о пропуске недоступен.');
      const lesson = currentLesson(source, { lessonId: id || draft.lessonId });
      if (!lesson) throw Error(unavailable);
      const oldTime = localTime(new Date(draft.lessonStart));
      const newTime = localTime(new Date(lesson.start));
      const nextMessage = draft.message.replaceAll(dateTime(draft.lessonStart), () => dateTime(lesson.start))
        .replaceAll(`«${draft.lessonTitle}»`, () => `«${lesson.title}»`);
      if (oldTime !== newTime && nextMessage.includes(oldTime) && !nextMessage.includes(newTime))
        throw Error(`В тексте осталось прежнее время ${oldTime}. Исправьте его на ${newTime} и снова обновите дату.`);
      draft.message = nextMessage;
      draft.lessonId = lesson.id;
      draft.lessonStart = lesson.start;
      draft.lessonTitle = lesson.title;
    }

    async function commitMessage(source, draft, reduce) {
      if (!draft?.lessonId) return api.update(source.key, reduce);
      const unsupported = 'Не удалось сверить расписание. Обновите версию класса. Черновик остался здесь.';
      if (typeof api.batch !== 'function') throw Error(unsupported);
      const expected = { lessonId: draft.lessonId, lessonStart: draft.lessonStart, lessonTitle: draft.lessonTitle };
      const cached = currentLesson(source, expected);
      if (!cached) throw Error(unavailable);
      if (moved(cached, expected)) throw Error(rescheduled);
      const group = source.p.group;
      let verified = false;
      const assertFresh = record => {
        const lesson = upcoming(record?.lessons, group, expected.lessonId);
        if (!lesson || moved(lesson, expected)) {
          checkedSchedule = list(record?.lessons).filter(l => l?.group === group);
          throw Error(lesson ? rescheduled : unavailable);
        }
        verified = true;
        return true;
      };
      await api.batch([[source.key, old => {
        if (!verified) throw Error(unsupported);
        if (!(Date.parse(expected.lessonStart) > Date.now())) throw Error(unavailable);
        return reduce(old);
      }]], [['office', 'public', assertFresh]]);
    }
    function absence(source, lessonId) {
      if (!source) throw Error('Ученик недоступен.');
      const lesson = currentLesson(source, { lessonId });
      if (!lesson || staff) throw Error('Этот урок недоступен для сообщения о пропуске.');
      const match = threads().find(t => t.key === source.key && activeMatch(t, 'absence', '', lessonId));
      if (match) { selected = ref(match); compose = null; queueOnly = false; page = 'chat'; return; }
      const unfinished = composers.get(source.key);
      if (unfinished && (unfinished.message.trim() || unfinished.editedTopic)) {
        resume(source);
        if (unfinished.lessonId === lessonId) return;
        throw Error('Сначала завершите текущий черновик или отмените его.');
      }
      openForm(source, '', topics.absence, absenceText(source, lesson), lessonId);
      compose.lessonStart = lesson.start;
      compose.lessonTitle = lesson.title;
    }
    if (Object.hasOwn(params, 'threadId')) {
      const matches = threads().filter(t => (t.status === 'open' || (!staff && t.status === 'answered')) && t.id === params.threadId
        && t.p.id === params.studentId && t.family === params.family);
      if (matches.length === 1) selected = ref(matches[0]);
      else error = 'Открытый диалог недоступен. Выберите нужную переписку в списке.';
    } else if (params.topic === 'absence' || params.topic === topics.absence) {
      try { absence(first, params.lessonId); } catch (e) { error = e.message; }
    } else if (params.taskId || params.topic || params.studentId || params.paperId) {
      const taskId = str(params.taskId), paperId = str(params.paperId);
      const code = topicCode(params.topic, taskId);
      if (!first || (params.taskId && !tasks(first.p.id).some(t => t.id === taskId))) {
        error = 'Ученик или задание недоступны. Откройте нужный диалог из списка.';
      } else if (params.paperId && !validPaper(first.p.id, taskId, paperId, code)) {
        error = 'Попытка недоступна или ещё не проверена. Проверьте задание и номер попытки.';
      } else {
        const match = taskId && threads().find(t => t.key === first.key && t.taskId === taskId && t.status !== 'closed'
          && ((!params.topic && (!paperId || paperId === t.paperId)) || activeMatch(t, code, taskId, '', paperId)));
        if (match) selected = ref(match);
        else openForm(first, taskId, str(params.topic).slice(0, 100), '', '', paperId);
      }
    }
    badLink = !!error;
    if (!threads().length && !compose && !staff && first && !error) openForm(first);

    const button = (action, label, value = '', cls = 'quiet', current = false) =>
      `<button type="button" class="${cls}" data-do="${action}" data-value="${esc(value)}"${current ? ' aria-current="true"' : ''}>${esc(label)}</button>`;
    const option = (id, title, current) => `<option value="${esc(id)}"${current === id ? ' selected' : ''}>${esc(title)}</option>`;
    const identity = s => s.family ? 'Семья · ' + s.p.name : s.p.name;
    const field = (name, value, label, example = '') => `<label>${esc(label)}
      <textarea name="${name}" required rows="3" maxlength="2000" placeholder="${esc(example)}">${esc(value)}</textarea></label>`;
    const submit = title => `<button type="submit" class="primary">${esc(title)}</button>`;

    function assignmentOptions() {
      const items = tasks(sources.find(s => s.key === compose.key).p.id);
      return option('', 'Общий вопрос', compose.taskId) +
        (compose.taskId && !items.some(t => t.id === compose.taskId) ? option(compose.taskId, 'Задание недоступно', compose.taskId) : '') +
        items.map(t => option(t.id, t.title, compose.taskId)).join('');
    }

    function reviewFor(id, taskId, paperId, items = papers(id, taskId)) {
      if (!taskId || (family && !familyConsent(id))) return '';
      const index = paperId ? items.findIndex(p => p.id === paperId) : items.findLastIndex(p => p.review);
      if (paperId && index < 0) return '<p>Эта попытка больше недоступна.</p>';
      const item = items[index];
      const published = family || teacher
        ? list(api.read('work', 'home:' + id, {}).grades).findLast(g => g?.taskId === taskId && (!paperId || g.paperId === paperId))
        : null;
      const review = published || (!family && item?.review);
      const caption = paperId ? `Попытка ${index + 1} · ${dateTime(item.at)}` : 'Последняя проверка';
      if (!review || (paperId && review.paperId && review.paperId !== paperId))
        return paperId ? `<small>${esc(caption)} · На проверке</small>` : '';
      return `<div class="ib-review"><strong>${esc(caption)} · ${esc(review.score)} из ${esc(review.max)}</strong>
        ${review.comment ? `<p>${esc(review.comment)}</p>` : ''}</div>`;
    }

    function composeContext(source) {
      if (!compose.taskId || !tasks(source.p.id).some(t => t.id === compose.taskId)) return '';
      const attempts = papers(source.p.id, compose.taskId);
      const missing = compose.paperId && !attempts.some(p => p.id === compose.paperId);
      return `${attempts.length || missing ? `<label>Попытка<select name="paperId">${option('', 'Всё задание', compose.paperId)}
          ${missing ? option(compose.paperId, 'Попытка недоступна', compose.paperId) : ''}
          ${attempts.map((p, i) => option(p.id, `№ ${i + 1} · ${dateTime(p.at)}${p.review ? '' : ' · На проверке'}`, compose.paperId)).join('')}</select></label>` : ''}
        ${reviewFor(source.p.id, compose.taskId, compose.paperId, attempts)}`.trim();
    }

    function newThread() {
      const source = sources.find(s => s.key === compose.key);
      const appeal = compose.code === 'appeal';
      return `<form class="stack" data-form="new">
        <h3>${compose.lessonId ? topics.absence : 'Новый диалог'}</h3>
        ${staff ? `<label>С кем<select name="key">${sources.map(s => option(s.key, identity(s), compose.key)).join('')}</select></label>` : ''}
        ${compose.lessonId ? `<div class="ib-lesson">${lessonContext(source, compose)}</div>` :
          `<label>Задание<select name="taskId">${assignmentOptions()}</select></label>`}
        <div class="ib-context stack">${composeContext(source)}</div>
        ${compose.taskId ? `<div class="row">${button('topic', topics.question, 'question', appeal ? 'quiet' : 'ib-active')}
          ${button('topic', topics.appeal, 'appeal', appeal ? 'ib-active' : 'quiet')}</div>` : ''}
        <label>Тема<input name="topic" maxlength="100" required value="${esc(compose.topic)}"></label>
        ${field('message', compose.message, 'Сообщение', appeal ? 'Какой шаг стоит проверить и почему?' : 'Что именно нужно уточнить?')}
        <small class="muted">${source.family ? 'Диалог родителя с преподавателем.' :
          source.p.group === 'g1' ? 'Ответить могут преподаватель и помощник группы.' : 'Ответит преподаватель.'} Только в этом классе на устройстве.</small>
        <div class="row">${submit(compose.lessonId ? 'Сообщить о пропуске' : 'Начать диалог')} ${button('cancel', 'Отмена')}</div>
      </form>`;
    }

    function threadContext(t) {
      const task = tasks(t.p.id).find(a => a.id === t.taskId);
      const lesson = lessons(t.p.id).find(l => l.id === t.lessonId);
      return `<div class="muted">${esc(identity(t))} · ${esc(statusLabel(t))}${t.teacherOnly && t.status === 'open' ? ' · У преподавателя' : ''}</div>
        <h3>${esc(t.topic)}</h3>
        ${t.taskId ? `<div class="row">${task ? family ? esc(task.title) : button('task', task.title, task.id) : 'Задание больше недоступно'}</div>${task ? reviewFor(t.p.id, t.taskId, t.paperId) : ''}` : ''}
        ${t.lessonId ? `<div class="row">${lesson ? canViewOffice ? button('lesson', lesson.title, lesson.id) : esc(lesson.title) : 'Урок больше недоступен'}</div>` : ''}`;
    }

    const bubble = m => `<article class="${m.actor === user.id ? 'ib-own' : ''}">
      <small>${esc(roles[m.role] && roles[m.role] !== m.name ? roles[m.role] + ' · ' : '')}${esc(m.name)} · ${esc(dateTime(m.at))}</small><p>${esc(m.body)}</p></article>`;
    function conversation(t) {
      const locked = helper && t.teacherOnly;
      const reply = drafts.get(ref(t));
      const keepText = (locked || t.status === 'closed') && reply?.message?.trim();
      return `<section class="stack">
        <div class="ib-context stack">${threadContext(t)}</div>
        <div class="ib-log" tabindex="0" role="log" aria-label="Переписка" aria-relevant="additions">${t.messages.map(bubble).join('')}</div>
        ${keepText ? `<label>Неотправленный текст<textarea readonly rows="3">${esc(reply.message)}</textarea></label>
          <div>${button('discardReply', 'Удалить черновик')}</div>` : ''}
        ${locked ? '<p>Диалог передан преподавателю. Теперь отвечает он.</p>' :
          t.status === 'closed' ? button('reopen', 'Открыть снова', t.id) :
          `<form data-form="reply" class="stack">
          ${reply?.lessonId ? `<div class="ib-lesson">${lessonContext(t, reply)}</div>` : ''}
          ${field('reply', reply?.message || '', 'Ответ', 'Напишите ответ')}
          <div class="row">${submit('Ответить')}${helper ? button('handoff', 'Передать преподавателю', t.id) : ''}
          ${reply?.lessonId ? button('discardReply', 'Убрать черновик о пропуске') : ''}
          ${button('close', 'Вопрос решён', t.id)}</div></form>`}
      </section>`;
    }

    const find = selector => root.querySelector(selector);
    let rendered = null;
    function tabs(all) {
      const seen = list(settings().seen);
      const unread = teacher ? 0 : posts().filter(a => !seen.includes(a.id)).length;
      const attention = all.filter(priority).length;
      const names = { chat: 'Диалоги' + (attention ? ' · ' + attention : ''), board: 'Объявления' + (unread ? ' · ' + unread : ''),
        alerts: 'Напоминания', faq: 'Частые вопросы' };
      return Object.entries(names).map(([k, title]) => button(k, title, '', 'quiet', k === page)).join('');
    }

    function queue(all) {
      const assignments = new Map(list(api.read('work', 'public', {}).tasks).filter(Boolean).map(t => [t.id, t]));
      return all.map(t => {
        const task = assignments.get(t.taskId);
        const subject = task && task.group === t.p.group ? task.title : '';
        const title = staff ? identity(t) : subject || t.topic;
        return `<button type="button" class="ib-thread" data-do="select" data-value="${esc(t.id)}"${ref(t) === selected ? ' aria-current="true"' : ''} data-source="${esc(t.key)}">
          <span class="${priority(t) ? 'ib-priority' : ''}">${esc(statusLabel(t))}${t.teacherOnly && t.status === 'open' ? ' · У преподавателя' : ''}</span>
          <strong>${esc(title)}</strong>
          ${staff || subject ? `<span>${esc(staff && subject ? subject + ' · ' : '')}${esc(t.topic)}</span>` : ''}
          <small>${esc(waitingSince(t.updatedAt))}</small></button>`;
      }).join('') || '<p class="muted">Пока нет диалогов.</p>';
    }

    function chat(all) {
      rendered = compose || badLink ? null : selected ? selectedThread(all) : all[0];
      if (!rendered && selected && !compose) badLink = true;
      selected = rendered ? ref(rendered) : '';
      const action = composers.size && !compose ? 'Продолжить черновик' : 'Новый диалог';
      return `<div class="ib-grid ib-chat ${queueOnly || (!compose && !rendered) ? 'ib-list' : ''}">
        <aside class="ib-queue stack">
          ${sources.length ? button('new', action, '', 'ib-start') : ''}
          <div class="ib-rows">${queue(all)}</div>
        </aside>
        <div class="ib-thread-pane">
          ${button('queue', 'К диалогам', '', 'quiet ib-back')}
          ${compose ? newThread() : rendered ? conversation(rendered) : badLink ? '<p>Выберите диалог из списка.</p>' :
            '<p>Здесь появятся вопросы и ответы. Чтобы написать первым, начните диалог.</p>'}
        </div></div>`;
    }

    function render() {
      if (disposed) return;
      const all = threads();
      const previousScroll = find('.ib-rows')?.scrollTop || 0;
      root.innerHTML = `<div class="ib">
        <div class="ib-tabs row" role="group" aria-label="Разделы сообщений">${tabs(all)}</div>
        <p role="alert" tabindex="-1" class="ib-error">${esc(error)}</p>
        ${duplicateId && compose ? button('continue', 'Открыть обсуждение с черновиком') : ''}
        ${page === 'board' ? board() : page === 'alerts' ? alerts() : page === 'faq' ? faq() : chat(all)}
      </div>`;
      const log = find('.ib-log'), rows = find('.ib-rows');
      if (log) log.scrollTop = log.scrollHeight;
      if (rows) rows.scrollTop = previousScroll;
    }

    // Preserve the editable controls, caret and any message history being read in another tab.
    const fragments = new WeakMap();
    function replacePart(selector, html) {
      const node = find(selector);
      if (!node || fragments.get(node) === html) return;
      const top = node.scrollTop;
      const active = root.ownerDocument.activeElement;
      const keep = active && node.contains(active);
      node.innerHTML = html;
      fragments.set(node, html);
      if (keep && active.name) Array.from(node.querySelectorAll('[name]')).find(b => b.name === active.name)?.focus({ preventScroll: true });
      else if (keep) Array.from(node.querySelectorAll('[data-do]')).find(b =>
        b.dataset.do === active.dataset.do && b.dataset.value === active.dataset.value)?.focus({ preventScroll: true });
      node.scrollTop = top;
    }

    function refresh(tick = false) {
      if (!tick) checkedSchedule = undefined;
      if (disposed || busy || (tick && !['alerts', 'chat'].includes(page))) return;
      if (!find('.ib')) return render();
      const all = threads();
      if (!tick) replacePart('.ib-tabs', tabs(all));
      if (page === 'board') replacePart('.ib-posts', feed());
      if (page === 'alerts') {
        replacePart('.ib-reminders', reminders());
        if (!tick && !quietDraft && !find('[data-form="saveQuiet"]')?.contains(root.ownerDocument.activeElement))
          replacePart('[data-form="saveQuiet"]', quietFields());
      }
      if (page !== 'chat') return;
      replacePart('.ib-rows', queue(all));
      if (tick && !compose?.lessonId && !drafts.get(selected)?.lessonId) return;
      if (compose) {
        const source = sources.find(s => s.key === compose.key);
        if (compose.lessonId) { replacePart('.ib-lesson', lessonContext(source, compose)); return; }
        replacePart('[name="taskId"]', assignmentOptions());
        replacePart('.ib-context', composeContext(source));
        return;
      }
      const current = selectedThread(all);
      if (!current || !rendered || (current.status === 'closed') !== (rendered.status === 'closed')
        || (helper && current.teacherOnly !== rendered.teacherOnly)) return render();
      replacePart('.ib-context', threadContext(current));
      const reply = drafts.get(selected);
      if (reply?.lessonId) replacePart('.ib-lesson', lessonContext(current, reply));
      const log = find('.ib-log');
      const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 35;
      const length = rendered.messages.length;
      if (JSON.stringify(current.messages.slice(0, length)) === JSON.stringify(rendered.messages)) {
        if (current.messages.length > length)
          log.insertAdjacentHTML('beforeend', current.messages.slice(length).map(bubble).join(''));
      } else log.innerHTML = current.messages.map(bubble).join('');
      if (follow) log.scrollTop = log.scrollHeight;
      rendered = current;
    }

    function board() {
      const form = teacher && groups.length ? `<form data-form="publish" class="stack">
        <h3>Для группы</h3>
        <label>Группа<select name="group">${groups.map(g => option(g.id, g.name, notice.group)).join('')}</select></label>
        <label>Заголовок<input name="title" value="${esc(notice.title)}" required maxlength="100"></label>
        ${field('body', notice.body, 'Объявление', 'Что нужно знать перед уроком?')}
        <small>Только общая информация для класса. Не указывайте личные данные.</small>
        <div class="row">${submit('Опубликовать в классе')} <strong class="ib-group">${esc(groups.find(g => g.id === notice.group)?.name)}</strong></div></form>` : '';
      return `<div class="${form ? 'ib-grid' : 'ib-wide'}">${form}<section class="stack"><h3>Объявления для группы</h3>
        <div class="ib-posts stack">${feed()}</div></section></div>`;
    }

    function feed() {
      const seen = list(settings().seen);
      const withdraw = id => pendingRemoval === id ?
        `<div class="row">${button('confirmRemove', 'Снять объявление', id, 'danger')}${button('keep', 'Оставить')}</div>` :
        button('remove', 'Снять с публикации', id);
      return posts().map(a => `<article class="ib-post">
          <small>${esc(groups.find(g => g.id === a.group)?.name)} · ${esc(dateTime(a.at))}</small>
          <h4>${esc(a.title)}</h4><p>${esc(a.body)}</p>
          ${teacher ? withdraw(a.id) : seen.includes(a.id) ? '<small>Прочитано</small>' :
            button('seen', 'Отметить прочитанным', a.id)}</article>`).join('') || '<p>Объявлений пока нет.</p>';
    }

    function quietFields() {
      const draft = quietDraft || { ...defaultQuiet, ...settings().quiet };
      return `<h3>Тихие часы</h3>
        <label class="ib-checkbox"><input name="enabled" type="checkbox" ${draft.enabled ? 'checked' : ''}>Приостанавливать напоминания</label>
        <div class="ib-times"><label>С<input type="time" required name="from" value="${esc(draft.from)}"></label>
        <label>До<input type="time" required name="to" value="${esc(draft.to)}"></label></div>
        ${submit('Сохранить часы')}<small>Личная настройка по времени устройства.</small>`;
    }

    function weekly(id) {
      if (!(family || teacher)) return '';
      const go = button('family', 'Кабинет семьи');
      if (!familyConsent(id)) return `<p>Для итогов недели нужно согласие родителя в кабинете семьи.</p>${go}`;
      const end = new Date(api.today() + 'T00:00');
      const monday = new Date(end);
      monday.setDate(end.getDate() - (end.getDay() + 6) % 7);
      const grades = list(api.read('work', 'home:' + id, {}).grades);
      const scope = new Set(tasks(id).map(t => t.id));
      const reviewed = new Map();
      for (const g of grades) if (g && scope.has(g.taskId) && g.at >= +monday && g.at <= Date.now()) reviewed.set(g.taskId, g);
      const redo = Array.from(reviewed.values()).filter(g => g.redo).length;
      const summary = reviewed.size ? `Проверено работ с начала недели — ${reviewed.size}. Из них на доработку возвращено — ${redo}.` :
        'На этой неделе проверенных работ пока нет.';
      return `<article class="ib-preview"><small>Родителю · Итоги недели</small>
        <p>${esc(pupil(id).name)}. ${esc(summary)}</p>${go}</article>`;
    }

    function reminderLinks(item) {
      if (item.type === 'lesson') return (canViewOffice ? button('lesson', 'Открыть урок', item.id) : '') +
        (!staff ? button('absence', 'Не приду на урок', item.id) : '');
      if (item.type === 'study') return button('study', 'Повторить карточки');
      return family ? button('family', 'Открыть отчёт') : button('task', 'Открыть задание', item.id);
    }

    let previewOpen = false;
    function reminders() {
      if (!target) return '<p>Нет доступных учеников.</p>';
      const q = { ...defaultQuiet, ...settings().quiet };
      const now = new Date();
      const quiet = isQuiet(q, now);
      const showWork = !family || familyConsent(target);
      const course = showWork ? api.read('work', target, {}) : {};
      const items = schedule(showWork ? tasks(target) : [], lessons(target), course.papers, +now, course.progress);
      if (user.role === 'student') {
        const reviews = Object.values(api.read('study', target, {}).reviews || {});
        const count = reviews.filter(r => r?.due && r.due <= api.today()).length;
        if (count) items.push({ type: 'study', prefix: 'Время повторить', text: `Карточек на сегодня — ${count}.`, due: true });
      }
      const due = items.filter(i => i.due);
      const timeline = quiet ? `<p class="ib-sleep">Тихие часы до ${esc(q.to)}. Напоминания приостановлены.</p>` :
        due.map(i => `<div class="ib-post"><strong>${esc(i.prefix)}</strong><p>${esc(i.text)}</p>
          <div class="row">${reminderLinks(i)}</div></div>`).join('') || '<p>Срочных напоминаний нет.</p>';
      const previews = ['lesson', 'task', 'study'].map(type => items.find(i => i.type === type)).filter(Boolean);
      const available = items.filter(i => i.type === 'lesson');
      return `<h3>Ближайшие сроки</h3><small>Урок — за 10 минут. Задание — за сутки и после срока до сдачи.</small>
        ${timeline}
        ${!staff && available.length ? `<details class="ib-absence"${find('.ib-absence')?.open ? ' open' : ''}><summary>Сообщить о пропуске</summary>
          ${available.map(i => `<div class="ib-post"><p>${esc(i.title)} · ${esc(dateTime(i.at))}</p>${button('absence', 'Не приду на урок', i.id)}</div>`).join('')}
        </details>` : ''}
        <div>${button('previews', previewOpen ? 'Скрыть шаблоны' : 'Предпросмотр Telegram · без отправки', '', 'ib-start', previewOpen)}</div>
        ${previewOpen ? `<section class="ib-examples stack"><small>Так выглядели бы сообщения. Всё остаётся на этом устройстве.</small>
          ${previews.map(i => `<article class="ib-preview">
            <small>${family ? 'Родителю' : 'Ученику'} · ${esc(i.prefix)}</small><p>${esc(i.text)}</p>
            ${reminderLinks(i)}</article>`).join('') || '<p>Нет предстоящих уроков или заданий для примера.</p>'}
          ${weekly(target)}</section>` : ''}`;
    }

    function alerts() {
      return `<div class="ib-grid"><aside class="stack">
          ${staff ? `<label>Ученик<select name="target">${pupils.map(p => option(p.id, p.name, target)).join('')}</select></label>` : ''}
          <form data-form="saveQuiet" class="stack">${quietFields()}</form></aside>
        <section class="ib-reminders stack">${reminders()}</section></div>`;
    }

    function faq() {
      const hasHelper = user.role === 'student' && user.group === 'g1';
      return `<section class="ib-wide stack"><h3>Частые вопросы</h3>
        <details><summary>Как попросить пересмотреть балл?</summary><p>Выберите задание и тему «Пересмотр балла». Укажите, какой шаг стоит проверить и почему. Балл меняет только преподаватель при проверке работы.</p>
        ${sources.length ? button('appeal', 'Выбрать задание') : ''}</details>
        ${canViewOffice ? `<details><summary>Как найти урок?</summary><p>В расписании выберите дату занятия. Если урок перенесли, проверьте новое время.</p>${button('office', 'Расписание')}</details>` : ''}
        ${staff ? '' : `<details><summary>Что делать, если пропущу занятие?</summary>
          <p>В напоминаниях раскройте «Сообщить о пропуске», выберите урок, проверьте текст и подтвердите. Посещаемость отмечает преподаватель.</p>
          ${button('alerts', 'К напоминаниям')}</details>`}
        <details><summary>Кто отвечает на вопросы?</summary><p>${family ? 'Семейный диалог видят родитель и преподаватель.' :
          hasHelper || staff ? 'За группой 10 А закреплён помощник. Сложный вопрос он может передать преподавателю вместе с перепиской.' :
          'На вопросы вашей группы отвечает преподаватель.'}</p></details>
        <details><summary>Почему нет напоминания?</summary><p>Проверьте тихие часы. После сдачи работы напоминание исчезает. Если преподаватель вернёт решение на доработку, напоминание появится снова.</p>${button('alerts', 'Проверить тихие часы')}</details>
        <div>${sources.length ? button('new', hasHelper ? 'Спросить помощника' : 'Задать вопрос', '', 'primary') : ''}</div></section>`;
    }

    function input(event) {
      const { name, value } = event.target;
      if (['key', 'taskId', 'paperId'].includes(name)) { duplicateId = ''; error = ''; }
      if (['group', 'title', 'body'].includes(name)) notice[name] = value;
      if (name === 'group' && find('.ib-group')) find('.ib-group').textContent = groups.find(g => g.id === value)?.name || '';
      if (name === 'target' && pupil(value)) { target = value; render(); find('[name="target"]')?.focus(); }
      if (['enabled', 'from', 'to'].includes(name)) {
        quietDraft ??= { ...defaultQuiet, ...settings().quiet };
        quietDraft[name] = name === 'enabled' ? event.target.checked : value;
      }
      if (name === 'reply') drafts.set(selected, { ...drafts.get(selected), message: value });
      if (compose && name === 'key') {
        const source = sources.find(s => s.key === value);
        if (source) { resume(source); render(); find('[name="key"]')?.focus(); }
      } else if (compose && ['topic', 'message', 'taskId', 'paperId'].includes(name)) {
        compose[name] = value;
        if (name === 'topic') compose.editedTopic = value.trim() && value !== compose.initialTopic;
        if (name === 'paperId') { render(); find('[name="paperId"]')?.focus(); }
        if (name === 'taskId') {
          compose.paperId = '';
          compose.code = value ? compose.code === 'appeal' ? 'appeal' : 'question' : 'general';
          if (['Вопрос об учёбе', topics.appeal, topics.question].includes(compose.topic))
            compose.topic = topics[compose.code] || 'Вопрос об учёбе';
          render();
          find('[name="taskId"]')?.focus();
        }
      }
    }

    const message = body => ({ actor: user.id, name: user.name, role: user.role, body, at: Date.now() });

    async function create() {
      const { key, topic, code, taskId, paperId, lessonId, message: body } = compose;
      const source = sources.find(s => s.key === key);
      if (!source || (taskId && !tasks(source.p.id).some(t => t.id === taskId))) throw Error('Выберите доступное задание.');
      if (paperId && !validPaper(source.p.id, taskId, paperId, code)) throw Error('Попытка недоступна или ещё не проверена.');
      if (!topic.trim() || !body.trim() || topic.length > 100 || body.length > 2000) throw Error('Заполните тему и сообщение.');
      if ((code === 'appeal' || topic.trim() === topics.appeal) && !taskId) throw Error('Выберите задание для пересмотра балла.');
      if (code === 'absence' && !lessonId) throw Error('Выберите предстоящий урок в напоминаниях.');
      const id = api.uid(), msg = message(body.trim());
      const thread = { id, taskId, paperId, lessonId, code, topic: topic.trim(), status: staff ? 'answered' : 'open',
        teacherOnly: source.family || source.p.group !== 'g1', updatedAt: msg.at, messages: [msg] };
      await commitMessage(source, compose, old => {
        const all = list(old?.threads);
        const match = all.find(t => activeMatch(t, code, taskId, lessonId, paperId));
        if (match) {
          duplicateId = match.id;
          throw Error('Обсуждение уже началось. Черновик сохранён в этой вкладке.');
        }
        return { ...old, threads: [...all, thread] };
      });
      selected = ref({ key, id });
      composers.delete(key);
      compose = null;
    }

    async function change(action) {
      const current = selectedThread();
      if (!current) throw Error('Диалог недоступен.');
      const draft = drafts.get(selected);
      const body = (draft?.message || '').trim();
      if (action === 'reply' && (!body || body.length > 2000)) throw Error('Напишите ответ.');
      await commitMessage(current, action === 'reply' ? draft : null, old => {
        const all = list(old?.threads);
        const matching = all.filter(x => x?.id === current.id);
        const t = matching.length === 1 && matching[0];
        if (!t || (helper && t.teacherOnly) || (t.status === 'closed') !== (action === 'reopen')
          || (action === 'reply' && draft.lessonId && t.lessonId !== draft.lessonId))
          throw Error('Статус диалога изменился. Проверьте переписку.');
        const next = { ...t, updatedAt: Date.now() };
        if (action === 'handoff' && helper) {
          next.teacherOnly = true;
          next.status = 'open';
          next.messages = [...t.messages, message('Передаю вопрос преподавателю.')];
        } else if (action === 'reply') {
          next.status = staff ? 'answered' : 'open';
          next.messages = [...t.messages, message(body)];
        } else if (action === 'close' || action === 'reopen') {
          if (action === 'reopen' && all.some(other => other.id !== t.id && activeMatch(other,
            t.code || topicCode(t.topic, t.taskId), t.taskId, t.lessonId, t.paperId)))
            throw Error('Уже есть открытое обсуждение. Выберите его в списке диалогов.');
          next.status = action === 'close' ? 'closed' : 'open';
        } else throw Error('Действие недоступно.');
        return { ...old, threads: all.map(x => x === t ? next : x) };
      });
      if (action === 'reply') drafts.delete(ref(current));
    }

    async function act(event) {
      const form = event.type === 'submit';
      const el = form ? event.target : event.target.closest('[data-do]');
      if (!el) return;
      event.preventDefault();
      if (busy) return;
      const action = form ? el.dataset.form : el.dataset.do;
      const value = el.dataset.value;
      error = '';
      if (['new', 'select', 'appeal', 'absence'].includes(action)) badLink = false;
      busy = true;
      saving = form || ['handoff', 'close', 'reopen', 'confirmRemove', 'seen'].includes(action);
      root.inert = true;
      try {
        if (action === 'task' && !family) {
          const thread = page === 'chat' && selectedThread();
          const studentId = page === 'alerts' ? target : thread?.p.id;
          if (studentId && tasks(studentId).some(t => t.id === value))
            return api.go('work', { taskId: value, studentId, ...(thread?.paperId && thread.taskId === value ? { paperId: thread.paperId } : {}) });
          throw Error('Задание уже недоступно.');
        }
        if (action === 'lesson' && canViewOffice) {
          const id = page === 'alerts' ? target : selectedThread()?.p.id;
          if (id && lessons(id).some(l => l.id === value)) return api.go('office', { lessonId: value });
          throw Error('Урок уже недоступен.');
        }
        if (action === 'absence' && !staff) absence(sources.find(s => s.p.id === target), value);
        if (action === 'reschedule' || action === 'retarget') reviseDraft(action === 'retarget' ? value : '');
        if (action === 'office' && canViewOffice) return api.go('office');
        if (action === 'family' && (teacher || family)) return api.go('family', { studentId: target, period: 'week' });
        if (action === 'study' && user.role === 'student') return api.go('study', { view: 'cards' });
        if (action === 'continue' && duplicateId && compose) {
          const existing = threads().find(t => t.key === compose.key && t.id === duplicateId);
          if (!existing) throw Error('Диалог ещё не появился в этой вкладке. Черновик сохранён. Повторите после обновления списка.');
          if (existing.status === 'closed') throw Error('Обсуждение уже закрыто. Начните новый диалог.');
          if (!activeMatch(existing, compose.code, compose.taskId, compose.lessonId, compose.paperId))
            throw Error('Тема или задание изменились. Проверьте черновик.');
          selected = ref(existing);
          if (!drafts.get(selected)?.message) {
            drafts.set(selected, { ...compose });
            composers.delete(compose.key);
          }
          compose = null;
          queueOnly = false;
        }
        duplicateId = '';
        if (['chat','faq','board','alerts'].includes(action)) page = action;
        if (action === 'previews') previewOpen = !previewOpen;
        if (action === 'appeal') {
          resume(sources.find(s => s.key === lastKey) || first || sources[0]);
          if (compose.lessonId || compose.message.trim()) throw Error('Завершите текущий черновик или отмените его перед пересмотром.');
          compose.code = 'appeal';
          compose.topic = topics.appeal;
        }
        if (action === 'saveQuiet') {
          const q = quietDraft || { ...defaultQuiet, ...settings().quiet };
          if (!validTime(q.from) || !validTime(q.to) || (q.enabled && q.from === q.to))
            throw Error('Укажите разное время начала и конца.');
          await api.update('self', old => ({ ...old, quiet: q }));
          quietDraft = null;
          if (!disposed) api.toast('Тихие часы сохранены');
        }
        if (action === 'publish' && teacher) {
          if (!groups.some(g => g.id === notice.group) || !notice.title.trim() || !notice.body.trim()
            || notice.title.length > 100 || notice.body.length > 2000) throw Error('Выберите группу и заполните объявление.');
          const post = { ...notice, id: api.uid(), at: Date.now() };
          await api.update('public', old => ({ ...old, announcements: [...list(old?.announcements), post] }));
          notice = { group: notice.group, title: '', body: '' };
        }
        if (action === 'remove' && teacher && posts().some(a => a.id === value)) pendingRemoval = value;
        if (action === 'keep') pendingRemoval = '';
        if (action === 'confirmRemove' && teacher && pendingRemoval === value && posts().some(a => a.id === value)) {
          await api.update('public', old => ({ ...old, announcements: list(old?.announcements).filter(a => a.id !== value) }));
          pendingRemoval = '';
        }
        if (action === 'seen' && posts().some(a => a.id === value)) {
          await api.update('self', old => ({ ...old, seen: [...new Set([...list(old?.seen), value])] }));
        }
        if (action === 'select') {
          const matches = threads().filter(t => t.id === value && (!el.dataset.source || t.key === el.dataset.source));
          if (matches.length !== 1) {
            badLink = true;
            throw Error('Не удалось однозначно определить диалог. Проверьте список.');
          }
          selected = ref(matches[0]);
          compose = null;
          queueOnly = false;
        }
        if (action === 'queue') queueOnly = true;
        if (action === 'discardReply') drafts.delete(selected);
        if (action === 'new') {
          if (form) await create();
          else resume(sources.find(s => s.key === lastKey && composers.has(s.key))
            || sources.find(s => composers.has(s.key)) || first || sources[0]);
        }
        if (action === 'cancel') { composers.delete(compose.key); compose = null; }
        if (action === 'topic' && ['question', 'appeal'].includes(value)) {
          compose.code = value;
          compose.topic = topics[value];
        }
        if (['reply', 'handoff', 'close', 'reopen'].includes(action)) await change(action);
      } catch (e) { error = e.message || 'Не удалось сохранить изменения.'; }
      finally {
        busy = false;
        saving = false;
        if (!disposed) {
          root.inert = false;
          render();
          const invalid = error && Array.from(root.querySelectorAll?.('[required]') || []).find(n => !n.value.trim());
          const next = invalid || (error ? find('.ib-error') :
            action === 'appeal' ? find('[name="taskId"]') :
            ['select', 'continue', 'reply'].includes(action) ? find('[name="reply"]') :
            action === 'new' || action === 'absence' || action === 'topic' ? find('[name="message"],[name="reply"]') :
            action === 'queue' ? find('.ib-thread[aria-current],.ib-start') :
            Array.from(root.querySelectorAll?.('[data-do]') || []).find(b => b.dataset.do === action && b.dataset.value === value));
          next?.focus({ preventScroll: false });
        }
      }
    }

    root.addEventListener('input', input);
    root.addEventListener('click', act);
    root.addEventListener('submit', act);
    const unwatch = api.watch(() => refresh());
    const removeLeaveCheck = api.beforeLeave?.(pendingChanges);
    render();
    const view = root.ownerDocument?.defaultView;
    let timer;
    function nextMinute() {
      if (!view || disposed) return;
      timer = view.setTimeout(() => {
        refresh(true);
        nextMinute();
      }, 60000 - Date.now() % 60000);
    }
    nextMinute();
    return () => {
      disposed = true;
      view?.clearTimeout(timer);
      root.inert = false;
      unwatch();
      removeLeaveCheck?.();
      root.removeEventListener('input', input);
      root.removeEventListener('click', act);
      root.removeEventListener('submit', act);
    };
  }
  DD.register('inbox', { mount });
})();
