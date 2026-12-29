(function () {
  'use strict'

  const stages = ['Первое обращение', 'Пробное назначено', 'После пробного', 'Ждём решения', 'Занимаемся', 'Пауза', 'Завершили']
  const autoOnly = new Set(['throw-time', 'throw-height-range', 'throw-double-speed', 'throw-graph',
    'throw-statements', 'incline-acc', 'incline-mass'])
  const status = { open: 'В работе', review: 'На проверке', redo: 'На доработке', done: 'Принято' }
  const arr = x => Array.isArray(x) ? x : []
  const requireThat = (ok, message = 'Запись изменилась. Обновите данные и повторите действие.') => {
    if (!ok) throw Error(message)
  }
  function clean(v, max, required = false) {
    const s = String(v ?? '').trim()
    requireThat(s.length <= max && (!required || s), 'Проверьте текст и заполните обязательные поля.')
    return s
  }
  const validDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s
  const validTime = s => typeof s === 'string' && validDay(s.slice(0, 10)) && /^T([01]\d|2[0-3]):[0-5]\d$/.test(s.slice(10))
  const nowLocal = day => day + 'T' + new Date().toTimeString().slice(0, 5)
  const dayText = day => validDay(day) ? day.split('-').reverse().join('.') : 'Без даты'
  const timeText = date => validTime(date) ? dayText(date.slice(0, 10)) + ' · ' + date.slice(11) : 'Без срока'
  const stamp = at => Number.isFinite(at) ? new Date(at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : ''
  const contactFor = (db, id) => arr(db?.contacts).find(c => c?.studentId === id)
  const tasksOf = db => arr(db?.tasks).filter(t => t && typeof t.id === 'string' && typeof t.title === 'string' &&
    t.assignee === 'a1' && Number.isInteger(t.rev) && validTime(t.due) && Object.hasOwn(status, t.state))
  const actionable = t => t.state === 'open' || t.state === 'redo'
  const sameAssignment = (t, copy) => copy && ['id', 'title', 'studentId', 'due', 'assignee'].every(k => t[k] === copy[k])
  const isReport = (t, copy) => sameAssignment(t, copy) && actionable(t) && copy.rev === t.rev + 1 &&
    copy.state === 'review' && (copy.submitted === undefined || Number.isFinite(copy.submitted)) &&
    typeof copy.report === 'string' && copy.report.trim() && copy.report.length <= 500
  // Only a matching submission can advance the teacher's view of a staff assignment.
  function teacherQueue(staff, team) {
    const shared = new Map(tasksOf(team).map(t => [t.id, t]))
    return tasksOf(staff).map(t => {
      const copy = shared.get(t.id)
      return isReport(t, copy) ? { ...t, state: 'review', report: copy.report, submitted: copy.submitted, rev: copy.rev } : t
    })
  }
  const reportEntry = t => ({
    actor: 'a1', at: t.submitted, action: 'Отчёт передан на проверку', detail: t.report,
    taskId: t.id, rev: t.rev, studentId: t.studentId, title: t.title, due: t.due
  })
  const changed = (db, task, event) => ({
    ...db,
    tasks: [task, ...arr(db?.tasks).filter(t => t?.id !== task.id)],
    history: [...arr(db?.history), { ...event, taskId: task.id, rev: task.rev, studentId: task.studentId, title: task.title, due: task.due }]
  })
  function changeContact(db, contact, rev, event) {
    const last = contactFor(db, contact.studentId)
    requireThat((last?.rev || 0) === rev)
    const next = { ...contact, rev: rev + 1 }
    return {
      ...db,
      contacts: [next, ...arr(db?.contacts).filter(c => c?.studentId !== contact.studentId)],
      history: [...arr(db?.history), { ...event, studentId: contact.studentId, rev: next.rev }]
    }
  }
  function proposal(kind, plan) {
    if (kind === 'trial') {
      requireThat(plan, 'Сначала запишите план после пробного занятия.')
      return 'Здравствуйте! После пробного занятия по физике предлагаю такой план.\n' + plan + '\nПодходит ли вам такой порядок занятий?'
    }
    return kind === 'meet' ?
      'Здравствуйте! Давайте согласуем время пробного занятия по физике. Какая тема сейчас вызывает больше всего вопросов?' :
      'Здравствуйте! Удалось обсудить план занятий по физике? Если остались вопросы, давайте разберём их вместе.'
  }

  // A fast remount may precede the old mount's last transaction. Never share form values across mounts.
  const pendingDrafts = new Map()

  function mount(root, api) {
    const { user, students, esc: e } = api
    const teacher = user.role === 'teacher' && user.id === 't1'
    if (!teacher && !(user.role === 'assistant' && user.id === 'a1' && user.group === 'g1')) {
      root.textContent = 'Раздел доступен преподавателю и помощнику.'
      return () => {}
    }
    const pupils = students.filter(s => teacher || s.group === 'g1')
    const group = pupils.filter(s => s.group === 'g1')
    const person = id => pupils.find(s => s.id === id)
    const name = id => person(id)?.name || 'Ученик'
    const inGroup = id => group.some(s => s.id === id)
    const groupName = id => api.groups.find(g => g.id === id)?.name || 'Группа'
    const options = (list, selected) => list.map(s => '<option value="' + e(s.id) + '"' +
      (s.id === selected ? ' selected' : '') + '>' + e(s.name) + '</option>').join('')
    const button = (action, text, id = '', cls = '') => '<button type="button" class="' + cls +
      '" data-act="' + action + '" data-id="' + e(id) + '">' + e(text) + '</button>'
    const event = (action, detail = '') => ({ action, actor: user.id, at: Date.now(), detail })
    const student = person(api.params?.studentId)
    let selected = student?.id || pupils[0]?.id
    let view = teacher ? (student ? 'contacts' : 'day') : 'tasks'
    let currentTask, busy = false, dirty = false, disposed = false, navigated = false
    let staff, team, tasks, today, now, links
    const link = (module, label, params = {}) => button('go', label, links.push({ module, params }) - 1, 'quiet')
    const due = value => '<strong class="dk-late" data-until="' + e(value) + '">' + (value < now ? 'Просрочено ' : '') + '</strong>'
    const pendingContact = c => validTime(c?.follow) && !c.closed
    const field = (key, label, value, max = 600, extra = '') =>
      '<label>' + label + '<textarea name="' + key + '" maxlength="' + max + '" ' + extra + '>' + e(value || '') + '</textarea></label>'
    const empty = text => '<p class="muted">' + e(text) + '</p>'
    const line = (content, cls = '') => '<div class="dk-line ' + cls + '">' + content + '</div>'
    const count = n => '<span class="dk-count">' + e(n) + '</span>'
    const shortDate = value => value.startsWith(today) ? 'Сегодня · ' + value.slice(11) : timeText(value)
    const time = value => '<time datetime="' + e(value) + '">' + e(shortDate(value)) + '</time>'
    const taskTime = t => (actionable(t) ? due(t.due) : '') + time(t.due)
    const sorted = items => items.sort((a, b) => Number(a.state === 'done') - Number(b.state === 'done') || a.due.localeCompare(b.due))

    // One private draft per contact, assignment or report. Only store editable deltas.
    const host = root.ownerDocument?.defaultView
    const clock = host?.setTimeout ? host : globalThis
    let drafts, editor
    function scope(kind, id) {
      if (teacher && kind === 'contact' && person(id)) {
        const c = contactFor(staff, id) || {}
        return { rev: c.rev || 0, base: { stage: c.stage || stages[0], note: c.note || '', plan: c.plan || '',
          next: c.next || '', follow: c.follow || '', draft: c.draft || '',
          ...(pendingContact(c) ? { closed: '' } : c.closed ? { reopen: '' } : {}) } }
      }
      if (teacher && kind === 'new' && id === '' && group.length) {
        return { rev: 0, base: { studentId: inGroup(selected) ? selected : group[0].id, title: '', due: '' } }
      }
      const t = kind === 'step' && tasks.find(task => task.id === id)
      if (t && (teacher ? t.state === 'review' : actionable(t))) {
        return { rev: t.rev, pupil: t.studentId, state: t.state, base: teacher ? { text: '', revised: '' } : { text: '' } }
      }
    }
    const sameSlot = (d, slot) => d?.owner === user.id && d.kind === slot.kind && d.id === slot.id
    function usable(d) {
      if (d?.owner !== user.id || !d.token || !d.fields) return false
      const s = scope(d.kind, d.id)
      return s && d.rev === s.rev && d.pupil === s.pupil && d.state === s.state &&
        (d.kind !== 'new' || inGroup(d.fields.studentId)) &&
        Object.entries(d.fields).every(([key, value]) => Object.hasOwn(s.base, key) && typeof value === 'string')
    }
    function edit(kind, id = '') {
      const { base, ...version } = scope(kind, id)
      const slot = { owner: user.id, kind, id, ...version }
      const existing = drafts.find(d => sameSlot(d, slot))
      const restored = usable(existing)
      const fields = restored ? existing.fields : {}
      editor = { slot, base, fields, stored: fields, token: existing?.token, stale: !!existing && !restored }
      return { ...base, ...fields }
    }
    const hasFields = fields => Object.keys(fields).length > 0
    const changedDraft = ed => JSON.stringify(ed.fields) !== JSON.stringify(ed.stored)
    function draftMessage(ed) {
      if (ed.error) return ed.error
      if (ed.pending || changedDraft(ed)) return 'Сохраняем черновик…'
      if (ed.stale) return 'Запись обновилась. Старый черновик не подставлен.'
      if (!hasFields(ed.fields)) return ''
      return ed.touched ? 'Личный черновик сохранён' : 'Восстановлен личный черновик'
    }
    function draftNotice() {
      const msg = draftMessage(editor)
      return '<div class="dk-draft" data-draft' + (msg ? '' : ' hidden') +
        '><span role="status">' + e(msg) + '</span>' + button('discard', 'Удалить черновик', '', 'quiet') + '</div>'
    }
    function announce(ed) {
      if (disposed || ed !== editor) return
      const bar = root.querySelector('[data-draft]')
      if (!bar) return
      const msg = draftMessage(ed)
      bar.hidden = !msg
      bar.querySelector('span').textContent = msg
      bar.classList.toggle('dk-late', !!ed.error)
    }
    function writeDraft(ed, replacement) {
      const { slot, token } = ed
      return db => {
        const list = arr(db?.drafts)
        const previous = list.find(d => sameSlot(d, slot))
        requireThat(previous?.token === token, 'Черновик изменился в другой вкладке. Обновите данные.')
        const rest = list.filter(d => !sameSlot(d, slot))
        return { ...db, drafts: replacement ? [replacement, ...rest] : rest }
      }
    }
    function cancelTimer(ed) {
      if (ed?.timer != null) { clock.clearTimeout(ed.timer); ed.timer = null }
    }
    function flush(ed) {
      cancelTimer(ed)
      if (ed.pending) return ed.pending
      if (!changedDraft(ed)) return
      const persist = async () => {
        while (changedDraft(ed)) {
          const fields = ed.fields
          const entry = hasFields(fields) ? { ...ed.slot, token: api.uid(), fields } : null
          await api.update('self', writeDraft(ed, entry))
          ed.token = entry?.token
          ed.stored = fields
          ed.stale = false
          ed.error = ''
        }
      }
      ed.pending = persist().catch(err => {
        ed.error = 'Черновик не сохранён. ' + (err.message || 'Повторите попытку.')
      }).finally(() => {
        ed.pending = null
        if (pendingDrafts.get(user.id) === done) pendingDrafts.delete(user.id)
        announce(ed)
      })
      const done = ed.pending
      pendingDrafts.set(user.id, done)
      return done
    }
    function capture(form) {
      const ed = editor
      if (!ed || form?.dataset?.form !== ed.slot.kind || (ed.slot.kind === 'step' && form.dataset.id !== ed.slot.id)) return
      const data = new FormData(form), fields = {}
      for (const [key, initial] of Object.entries(ed.base)) {
        const value = data.get(key) ?? ''
        if (value !== initial) fields[key] = value
      }
      if (ed.slot.kind === 'new' && hasFields(fields)) fields.studentId = data.get('studentId')
      ed.touched = true
      ed.fields = fields
      ed.error = ''
      schedule(ed)
      announce(ed)
    }
    function schedule(ed) {
      cancelTimer(ed)
      if (changedDraft(ed) && !ed.pending) ed.timer = clock.setTimeout(() => flush(ed), 250)
    }
    function beforeLeave() {
      if (busy) return 'Сохранение ещё не завершено.'
      if (!dirty) return ''
      if (!editor?.touched || editor.error) return 'Последние правки не сохранены.'
      if (editor.pending || changedDraft(editor)) {
        flush(editor)
        return 'Черновик ещё сохраняется.'
      }
      return ''
    }
    // Commit the action and consume precisely the revision that supplied this form.
    async function commit(pairs) {
      if (editor?.token) pairs.push(['self', writeDraft(editor, null)])
      if (pairs.length === 1) await api.update(...pairs[0])
      else await api.batch(pairs)
    }
    const draftMark = (kind, id) => drafts.some(d => d?.kind === kind && d.id === id && usable(d))
      ? '<small class="dk-good">Личный черновик</small>' : ''
    function recovery() {
      const choices = drafts.filter(usable).map(d => {
        if (d.kind === 'new') return button('create', 'Новое поручение')
        if (d.kind === 'contact') return button('contact', 'Семья · ' + name(d.id), d.id)
        const task = tasks.find(t => t.id === d.id)
        return button('tasks', name(d.pupil) + ' · ' + task.title, d.id)
      })
      return choices.length ? '<div class="dk-draft row"><b>Мои черновики</b>' + choices.join('') + '</div>' : ''
    }

    function openThreads(studentId, family) {
      if (!teacher || !person(studentId)) return []
      const key = family ? 'family:' + studentId : studentId
      return arr(api.read('inbox', key, {})?.threads)
        .filter(t => t?.status === 'open' && typeof t.id === 'string' && t.id && Array.isArray(t.messages))
        .sort((a, b) => b.updatedAt - a.updatedAt)
    }

    function dayView() {
      const lessons = arr(api.read('office', 'public', {})?.lessons)
        .filter(l => l?.id && !l.cancelled && validTime(l.start) && api.groups.some(g => g.id === l.group))
        .sort((a, b) => a.start.localeCompare(b.start))
      const schedule = lessons.filter(l => l.start.startsWith(today))
      const reminders = arr(staff.contacts).filter(c => pendingContact(c) && person(c.studentId))
        .sort((a, b) => a.follow.localeCompare(b.follow))
      const active = tasks.filter(t => t.state !== 'done')
      const homework = arr(api.read('work', 'public', {})?.tasks).filter(t => t?.id)
      const results = arr(api.results())
      const attention = [], preparation = [], absences = []
      function flag(priority, caption, studentId, text, action) {
        attention.push({ priority, html: line('<div><small class="' + (priority === 0 ? 'dk-late' : '') + '">' + e(caption) + '</small><b>' + e(name(studentId)) +
          '</b> · ' + e(text) + '</div>' + action, 'dk-flag') })
      }
      for (const { id: studentId, group } of pupils) {
        const home = 'home:' + studentId
        const ledger = api.read('ledger', home, null)
        if (Number.isInteger(ledger?.balance) && ledger.balance > 0) {
          const date = ledger.dueDate
          const late = validDay(date) && date < today
          const amount = Number.isInteger(ledger.nextAmount) && ledger.nextAmount > 0 && ledger.nextAmount <= ledger.balance ?
            ledger.nextAmount.toLocaleString('ru-RU') + ' ₽ ' : ''
          const text = 'остаток ' + ledger.balance.toLocaleString('ru-RU') + ' ₽' +
            (validDay(date) ? ' · ближайший платёж ' + amount + 'до ' + dayText(date) : '')
          flag(late ? 0 : 3, late ? 'Оплата просрочена' : 'К оплате', studentId, text, link('ledger', 'Открыть счёт', { studentId }))
        }

        const attendance = api.read('office', home, {})?.attendance
        for (const l of lessons.filter(l => l.group === group && l.start <= now && attendance?.[l.id] === 'absent')) {
          absences.push({ start: l.start, html: line('<div><small>' + e(dayText(l.start.slice(0, 10))) + '</small><b>' +
            e(name(studentId)) + '</b> · ' + e(l.title) + '</div>' +
            link('skills', 'К отработке', { studentId, lessonId: l.id }), 'dk-flag') })
        }

        const work = api.read('work', studentId, {})
        for (const t of homework.filter(t => t.group === group)) {
          const last = arr(work?.papers?.[t.id]).at(-1)
          if (!last && autoOnly.has(t.problemId) && work?.progress?.[t.problemId]?.status === 'correct') continue
          const late = validTime(t.due) && t.due < now
          const caption = last && !last.review ? 'Ждёт проверки' : last?.review?.redo === true ?
            (late ? 'Доработка просрочена' : 'На доработке') : !last && late ? 'Не сдано в срок' : ''
          if (caption) flag(last && !last.review ? 1 : 2, caption, studentId, t.title, link('work', 'К заданию', { studentId, taskId: t.id }))
        }

        for (const family of [false, true]) {
          const open = openThreads(studentId, family)
          if (open.length) flag(1, family ? 'Вопросы семьи' : 'Вопросы ученика', studentId,
            'без ответа — ' + open.length, link('inbox', 'К переписке', { studentId, threadId: open[0].id, family }))
        }

        if (!schedule.some(l => l.group === group)) continue
        const latest = new Map()
        for (const r of results) {
          if (r?.studentId === studentId && Number.isInteger(r.skill) && r.skill >= 1 && r.skill <= 25 &&
              typeof r.correct === 'boolean' && Number.isFinite(r.at) && (!latest.has(r.skill) || latest.get(r.skill).at <= r.at)) latest.set(r.skill, r)
        }
        const recent = [...latest.values()].sort((a, b) => b.at - a.at)
        const cues = [true, false].map(ok => {
          const r = recent.find(x => x.correct === ok)
          return r ? '<div class="dk-cue"><span>' + (ok ? 'Похвалить' : 'Повторить') + '</span>' +
            link('skills', r.label || 'Навык ' + r.skill, { studentId, skill: r.skill }) + '</div>' : ''
        }).join('')
        if (cues) preparation.push('<div class="dk-prep"><b>' + e(name(studentId)) + ' · ' + e(groupName(group)) + '</b>' + cues + '</div>')
      }
      const agenda = schedule.map(l => '<li><time>' + e(l.start.slice(11)) + '</time><div>' +
        link('office', l.title, { lessonId: l.id }) + '<small>' + e(groupName(l.group)) + '</small></div></li>').join('')
      const queue = [
        ...reminders.map(c => ({ due: c.follow, studentId: c.studentId, label: 'Связаться с семьёй', title: c.next,
          control: button('contact', 'К записи', c.studentId, 'quiet'), when: due(c.follow) + time(c.follow) })),
        ...active.map(t => ({ due: t.due, studentId: t.studentId, label: 'Поручение · ' + status[t.state], title: t.title,
          control: button('tasks', t.state === 'review' ? 'Проверить' : 'Открыть', t.id, 'quiet'), when: taskTime(t) }))
      ].sort((a, b) => a.due.localeCompare(b.due))
      const actions = queue.map(item => line('<div><small>' + item.when + '</small><b>' + e(name(item.studentId)) +
        '</b> · ' + e(item.label) + '<div>' + e(item.title) + '</div></div>' + item.control, 'dk-flag')).join('')
      return '<div class="dk-split dk-day"><section><div class="eyebrow">' + e(dayText(today)) + '</div>' +
        '<h2>Уроки сегодня ' + count(schedule.length) + '</h2>' +
        (agenda ? '<ol class="dk-agenda">' + agenda + '</ol>' : empty('На сегодня уроков нет.')) +
        link('office', 'Расписание') +
        '<h2>Пропуски ' + count(absences.length) + '</h2>' +
        (absences.sort((a, b) => b.start.localeCompare(a.start)).map(item => item.html).join('') ||
          empty('Пропусков в журнале нет.')) +
        '<h2>Перед занятием</h2>' + (preparation.join('') || empty('Здесь появятся результаты тренировки тех, у кого сегодня урок.')) +
        '</section><section><h2>Ближайшие дела ' + count(queue.length) + '</h2>' +
        (actions || empty('Звонков и открытых поручений пока нет.')) +
        '<div class="row">' + button('create', 'Дать поручение', '', 'primary') + button('contacts', 'Запланировать звонок') + '</div>' +
        '<h2>Требует внимания ' + count(attention.length) + '</h2>' +
        (attention.sort((a, b) => a.priority - b.priority).map(item => item.html).join('') ||
          empty('Нет работ на проверку, открытых вопросов и задолженностей.')) +
        '</section></div>'
    }

    function contactView() {
      if (!person(selected)) return empty('В списке пока нет учеников.')
      const c = contactFor(staff, selected) || {}
      const values = edit('contact', selected)
      const roster = pupils.map(s => {
        const item = contactFor(staff, s.id)
        return '<button type="button" class="dk-choice" data-act="contact" data-id="' + e(s.id) + '"' +
          (s.id === selected ? ' aria-current="true"' : '') + '><b>' + e(s.name) + ' · ' + e(groupName(s.group)) +
          '</b><span>' + e(item?.stage || 'Нет записи') + '</span>' + draftMark('contact', s.id) +
          (pendingContact(item) ? '<span>' + due(item.follow) + time(item.follow) + '</span>' : '') + '</button>'
      }).join('')
      return '<div class="dk-split"><section><h2>Семьи</h2>' + roster + '</section>' +
        '<form data-form="contact" class="stack" autocomplete="off"><h2 tabindex="-1" data-focus>' + e(name(selected)) + '</h2>' +
        empty('Запись и черновик видны только преподавателю.') + draftNotice() + '<label>Этап<select name="stage">' +
        options(stages.map(id => ({ id, name: id })), values.stage) + '</select></label>' +
        field('note', 'Итог разговора', values.note) + field('plan', 'План после пробного занятия', values.plan, 1200) +
        '<div class="dk-pair"><label>Следующий шаг<input name="next" maxlength="140" value="' + e(values.next) + '"></label>' +
        '<label>Когда связаться<input type="datetime-local" name="follow" value="' + e(values.follow) + '"></label></div>' +
        (pendingContact(c) ? '<label class="row"><input type="checkbox" name="closed"' + (values.closed ? ' checked' : '') + '> Связались, снять напоминание</label>' :
          c.closed ? '<label class="row"><input type="checkbox" name="reopen"' + (values.reopen ? ' checked' : '') + '> Назначить снова</label>' +
            empty('Напоминание закрыто. Чтобы вернуть его в список, выберите «Назначить снова» и проверьте время.') : '') +
        '<div class="row dk-templates">' + button('template', 'Приглашение', 'meet') + button('template', 'План семье', 'trial') +
        button('template', 'Уточнить решение', 'check') + '</div>' +
        field('draft', 'Черновик сообщения · без отправки', values.draft, 2000) +
        '<button class="primary">Сохранить запись</button></form></div>'
    }

    function assignmentForm() {
      if (!group.length) return empty('В группе помощника пока нет учеников.')
      const values = edit('new')
      return '<form data-form="new" class="stack" autocomplete="off"><h2 tabindex="-1" data-focus>Дать поручение</h2>' +
        empty('Помощник · ' + groupName('g1') + '. Включайте в поручение только сведения о работе этой группы.') +
        draftNotice() + '<label>Ученик<select name="studentId">' + options(group, values.studentId) + '</select></label>' +
        field('title', 'Что сделать', values.title, 240, 'required placeholder="Проверить построение графика скорости"') +
        '<label>Срок<input type="datetime-local" name="due" required value="' + e(values.due) + '"></label><button class="primary">Назначить</button></form>'
    }

    function taskPanel(t) {
      const canAct = teacher ? t.state === 'review' : actionable(t)
      const values = canAct && edit('step', t.id)
      const report = t.report ? '<p><b>Отчёт помощника</b>' + (t.submitted ? ' · ' + e(stamp(t.submitted)) : '') +
        '</p><p>' + e(t.report) + '</p>' : ''
      const feedback = t.feedback ? '<p><b>Комментарий преподавателя</b></p><p>' + e(t.feedback) + '</p>' : ''
      return '<section><article class="dk-task" data-task="' + e(t.id) + '">' +
        '<div class="eyebrow">' + e(status[t.state]) + ' · ' + e(groupName('g1')) + '</div>' +
        '<h2 tabindex="-1" data-focus>' + e(name(t.studentId)) + '</h2><p>' + e(t.title) + '</p>' +
        '<div class="row"><b>Срок</b>' + taskTime(t) + '</div>' +
        (t.state === 'review' ? feedback + report : report + feedback) +
        (t.state === 'done' ? '<p class="dk-good">Принято преподавателем · ' + e(stamp(t.checked)) + '</p>' : '') +
        (t.state === 'review' && !teacher ? empty('Отчёт передан. Решение примет преподаватель.') : '') +
        (actionable(t) && teacher ? empty('Ждём отчёт помощника. После сдачи вы сможете принять работу или вернуть её на доработку.') : '') +
        (canAct ? '<form class="stack" autocomplete="off" data-form="step" data-id="' + e(t.id) + '">' +
          draftNotice() + field('text', teacher ? 'Комментарий · обязателен при возврате' : 'Что сделано', values.text, 500, teacher ? '' : 'required') +
          (teacher ? '<label>Новый срок при возврате · по желанию<input type="datetime-local" name="revised" value="' + e(values.revised) + '"></label>' : '') +
          '<div class="row">' + (teacher ? '<button type="submit" value="done" name="accept" class="primary">Принять</button>' +
            '<button type="submit" value="redo" name="return">Вернуть</button>' :
            '<button type="submit" value="review" class="primary">Передать на проверку</button>') + '</div></form>' : '') +
        '</article></section>'
    }

    function tasksView() {
      if (!teacher && !tasks.length) return '<h2>Поручения · ' + e(groupName('g1')) + '</h2>' +
        empty('Пока нет поручений. Здесь появятся задачи от преподавателя.')
      const chosen = tasks.find(t => t.id === currentTask) ||
        (teacher && currentTask === null ? null : tasks.find(t => teacher ? t.state === 'review' : actionable(t)) || tasks[0])
      currentTask = chosen?.id || null
      const roster = tasks.map(t => '<button type="button" class="dk-choice" data-act="tasks" data-id="' + e(t.id) + '"' +
        (t.id === currentTask ? ' aria-current="true"' : '') + '><b>' + e(name(t.studentId)) + ' · ' + e(status[t.state]) +
        '</b><span>' + e(t.title) + '</span><span>' + taskTime(t) + '</span>' + draftMark('step', t.id) + '</button>').join('')
      return '<div class="dk-split"><section><h2>Поручения ' + count(tasks.length) + '</h2>' +
        (teacher ? button('create', 'Дать поручение', '', chosen ? '' : 'primary') + draftMark('new', '') : '') +
        (roster || empty('Пока нет поручений. Выберите ученика и задайте срок.')) +
        '</section>' + (chosen ? taskPanel(chosen) : assignmentForm()) + '</div>'
    }

    function journal() {
      const records = arr(staff.history).filter(h => h && person(h.studentId))
      const archived = records.filter(h => h.evidence && h.evidence.taskId === h.taskId &&
        h.evidence.studentId === h.studentId && h.evidence.rev === h.rev - 1).map(h => h.evidence)
      const submissions = tasks.filter(t => t.state === 'review').map(reportEntry)
      const history = [...records, ...archived, ...submissions].sort((a, b) => b.at - a.at || b.rev - a.rev)
      const commits = arr(api.audit()).filter(h => h?.module === 'desk' && ['staff', 'team'].includes(h.key)).slice(-20).reverse()
      return '<h2>Журнал действий</h2>' + (history.map(h => {
        const assistant = h.actor === 'a1'
        return '<div class="dk-audit"><div><time>' + e(stamp(h.at)) + '</time><small>' +
          (assistant ? 'Помощник' : 'Преподаватель') + '</small></div><div><b>' + e(name(h.studentId)) + ' · ' +
          e(h.action) + '</b>' + (h.title ? '<p>' + e(h.title) + '</p>' : '') +
          (h.detail ? '<p>' + e(h.detail) + '</p>' : '') +
          (h.due ? '<small>Срок · ' + e(timeText(h.due)) + '</small>' : '') + '</div></div>'
      }).join('') || empty('Пока нет записей.')) +
        (commits.length ? '<details><summary>Последние записи в базе</summary>' + commits.map(h =>
          line('<time>' + e(stamp(h.at)) + '</time>' + (h.actor === 't1' ? 'Преподаватель' : 'Помощник') +
            ' · ' + (h.key === 'staff' ? 'Записи преподавателя' : 'Общие поручения'))).join('') + '</details>' : '')
    }

    function render(resume = false) {
      if (disposed) return
      today = api.today()
      now = nowLocal(today)
      links = []
      staff = teacher ? api.get('staff', {}) : {}
      team = api.get('team', {})
      tasks = sorted((teacher ? teacherQueue(staff, team) : tasksOf(team)).filter(t => inGroup(t.studentId)))
      editor = null
      drafts = teacher || tasks.length ? arr(api.get('self', {})?.drafts) : []
      const last = resume && !student && drafts.find(usable)
      if (last?.kind === 'contact') { selected = last.id; view = 'contacts' }
      if (last?.kind === 'new' || last?.kind === 'step') { currentTask = last.id || null; view = 'tasks' }
      const views = { day: 'Сегодня', contacts: 'Семьи', tasks: 'Поручения', log: 'Журнал' }
      const controls = Object.entries(views).map(([id, title]) => '<button type="button" data-act="' + id +
        '" class="' + (id === view ? 'primary' : 'quiet') + '"' + (id === view ? ' aria-current="true"' : '') + '>' + title + '</button>').join('')
      root.innerHTML = (teacher ? '<div class="row dk-tools">' + controls + '</div>' : '') +
        '<div data-update role="status" hidden>Есть изменения. ' + button('refresh', 'Обновить') + '</div>' +
        '<div role="alert" id="desk-error" tabindex="-1" class="dk-error"></div>' +
        (view === 'day' ? recovery() : '') +
        ({ day: dayView, contacts: contactView, tasks: tasksView, log: journal })[view]()
      dirty = false
    }

    function issue(ok, field, message) {
      if (!ok) throw Object.assign(Error(message), { field })
    }
    async function saveContact(data) {
      requireThat(teacher && person(selected))
      const old = contactFor(staff, selected)
      const follow = data.get('follow'), next = clean(data.get('next'), 140), stage = data.get('stage')
      requireThat(stages.includes(stage), 'Выберите этап.')
      const reopen = old?.closed && data.has('reopen')
      issue((!follow && !next && !reopen) || (validTime(follow) && next), next ? 'follow' : 'next',
        'Для напоминания укажите следующий шаг и время.')
      const closed = !!(follow && (old?.closed ? !reopen : pendingContact(old) && data.has('closed')))
      const c = { studentId: selected, stage, next, follow, closed, note: clean(data.get('note'), 600),
        plan: clean(data.get('plan'), 1200), draft: clean(data.get('draft'), 2000) }
      let action = 'Запись о семье · ' + stage
      if (closed && !old?.closed) action = 'Связались с семьёй · ' + stage
      if (reopen) action = 'Назначили повторно · ' + stage
      const detail = [c.note, follow ? (closed ? 'Закрыто · ' : '') + next + ' · ' + timeText(follow) : ''].filter(Boolean).join('\n')
      const log = event(action, detail)
      await commit([['staff', db => changeContact(db, c, old?.rev || 0, log)]])
    }

    async function assign(data) {
      const studentId = data.get('studentId'), deadline = data.get('due')
      requireThat(teacher && inGroup(studentId) && validTime(deadline), 'Выберите ученика группы помощника и укажите срок.')
      const title = clean(data.get('title'), 240)
      issue(title, 'title', 'Опишите, что нужно сделать.')
      const t = { id: api.uid(), studentId, title, due: deadline, assignee: 'a1', state: 'open', rev: 1 }
      const log = event('Поручение назначено')
      await commit(['staff', 'team'].map(key => [key, db => {
        requireThat(!arr(db?.tasks).some(x => x?.id === t.id))
        return changed(db, t, log)
      }]))
      currentTask = t.id
    }

    async function advance(data, action, id) {
      const task = tasks.find(t => t.id === id)
      requireThat(task && (teacher ? task.state === 'review' && ['done', 'redo'].includes(action) :
        actionable(task) && action === 'review'))
      const text = clean(data.get('text'), 500)
      issue(text || action === 'done', 'text', teacher ? 'Укажите, что нужно доработать.' : 'Опишите результат работы.')
      const revised = data.get('revised')
      issue(!revised || (action === 'redo' && validTime(revised)), 'revised', 'Новый срок можно указать только при возврате на доработку.')
      const log = event(action === 'redo' ? 'Поручение возвращено на доработку' : status[action], text)
      const next = { ...task, state: action, rev: task.rev + 1 }
      if (teacher) {
        next.feedback = text
        next.checked = log.at
        if (revised) next.due = revised
      } else {
        next.report = text
        next.submitted = log.at
      }
      function step(db) {
        const fresh = tasksOf(db).find(x => x.id === task.id)
        requireThat(sameAssignment(task, fresh) && inGroup(fresh.studentId) && fresh.rev === task.rev &&
          fresh.state === task.state && fresh.report === task.report && fresh.submitted === task.submitted)
        return changed(db, next, log)
      }
      if (!teacher) await commit([['team', step]])
      else await commit([['team', step], ['staff', db => {
        const own = tasksOf(db).find(x => x.id === task.id)
        requireThat(own && isReport(own, task))
        // Archive the exact evidence the teacher reviewed, independently of later team edits.
        return changed(db, next, { ...log, evidence: reportEntry(task) })
      }]])
    }

    function showError(err, form) {
      const message = root.querySelector('[role=alert]')
      message.textContent = err.message || 'Проверьте данные.'
      const field = form?.elements?.[err.field]
      if (field) {
        field.setAttribute('aria-invalid', 'true')
        field.setAttribute('aria-describedby', 'desk-error')
        field.focus()
      } else message.focus?.()
    }
    async function click(ev) {
      const b = ev.target.closest('[data-act]')
      if (!b || busy || disposed) return
      const { act, id } = b.dataset
      if (act === 'template' && teacher) {
        const f = b.form.elements
        try {
          const draft = proposal(id, f.plan.value.trim())
          if (f.draft.value && !confirm('Заменить текст черновика?')) return
          f.draft.value = draft
          f.draft.focus()
          input({ target: f.draft }, b.form)
        } catch (err) { showError(Object.assign(err, { field: 'plan' }), b.form) }
        return
      }
      if (act === 'discard' && editor) {
        if (!confirm('Удалить личный черновик? Сохранённая запись останется без изменений.')) return
        busy = true
        const form = b.form
        if (form) form.inert = true
        const ed = editor
        cancelTimer(ed)
        try {
          if (ed.pending) await ed.pending
          if (ed.token) await api.update('self', writeDraft(ed, null))
          render()
        } catch (err) {
          if (!disposed) { showError(err); root.querySelector('[data-update]').hidden = false }
        } finally {
          if (form) form.inert = false
          busy = false
        }
        return
      }
      if (dirty && editor?.touched && (editor.pending || changedDraft(editor))) {
        const form = root.querySelector('form[data-form]')
        busy = true
        if (form) form.inert = true
        try { await flush(editor) }
        finally { busy = false; if (form) form.inert = false }
        if (disposed) return
      }
      if (dirty && (!editor?.touched || editor.error) &&
          !confirm('Последние изменения не сохранены. Перейти без них?')) return
      if (act === 'go' && Object.hasOwn(links, id)) {
        const { module, params } = links[id]
        if (module === 'inbox') {
          const { studentId, threadId, family } = params
          const matches = openThreads(studentId, family).filter(t => t.id === threadId)
          if (matches.length !== 1) {
            render()
            showError({ message: 'Переписка изменилась. Выберите открытый вопрос из обновлённого списка.' })
            return
          }
        }
        return api.go(module, params)
      }
      navigated = true
      if (teacher && act === 'contact' && person(id)) { selected = id; view = 'contacts' }
      if (teacher && act === 'create') { currentTask = null; view = 'tasks' }
      if (teacher && ['day', 'contacts', 'log'].includes(act)) view = act
      if (act === 'tasks') {
        currentTask = id || undefined
        view = 'tasks'
      }
      render()
      const target = root.querySelector('[data-focus]') || root.querySelector('h2')
      target?.setAttribute('tabindex', '-1')
      target?.focus()
    }
    async function submit(ev) {
      ev.preventDefault()
      if (busy || disposed) return
      const form = ev.target, action = ev.submitter?.value
      const data = new FormData(form)
      busy = true
      form.inert = true
      cancelTimer(editor)
      try {
        if (editor?.pending) await editor.pending
        if (editor?.token) requireThat(editor.slot.kind === form.dataset.form &&
          (editor.slot.kind !== 'step' || editor.slot.id === form.dataset.id))
        if (form.dataset.form === 'contact') await saveContact(data)
        else if (form.dataset.form === 'new') await assign(data)
        else if (form.dataset.form === 'step') await advance(data, action, form.dataset.id)
        else throw Error('Действие недоступно.')
        if (!disposed) {
          render()
          root.querySelector('[data-focus]')?.focus({ preventScroll: true })
          api.toast('Сохранено')
        }
      } catch (err) {
        if (editor && changedDraft(editor)) {
          if (disposed) flush(editor)
          else schedule(editor)
        }
        if (!disposed) {
          form.inert = false
          showError({ message: 'Не удалось сохранить. ' + (err.message || 'Проверьте данные.'), field: err.field }, form)
          if (!err.field) root.querySelector('[data-update]').hidden = false
        }
      } finally { busy = false }
    }
    function input(ev, form = ev.target?.form || root.querySelector('form[data-form]')) {
      if (busy || disposed) return
      dirty = true
      capture(form)
      if (ev?.target?.getAttribute?.('aria-describedby') === 'desk-error') {
        ev.target.removeAttribute('aria-invalid')
        ev.target.removeAttribute('aria-describedby')
      }
      root.querySelector('[role=alert]').textContent = ''
    }
    function refresh() {
      if (disposed) return
      const active = root.ownerDocument?.activeElement
      if (busy || dirty || (active && root.contains(active) && active.closest('form'))) {
        root.querySelector('[data-update]').hidden = false
        return
      }
      const restore = active && root.contains(active) && active.dataset.act
      render()
      if (restore) {
        const replacement = [...root.querySelectorAll('[data-act]')].find(b =>
          b.dataset.act === active.dataset.act && b.dataset.id === active.dataset.id && b.textContent === active.textContent)
        replacement?.focus({ preventScroll: true })
      }
    }
    function tick() {
      if (disposed) return
      const minute = nowLocal(api.today())
      if (minute === now) return
      if (view === 'day') { refresh(); return }
      now = minute
      for (const label of root.querySelectorAll('[data-until]')) {
        label.textContent = label.dataset.until < now ? 'Просрочено ' : ''
      }
      if (today !== api.today()) refresh()
    }
    function onHidden() {
      if (root.ownerDocument.hidden && !busy && editor) flush(editor)
    }
    function onUnload(ev) {
      if (beforeLeave()) { ev.preventDefault(); ev.returnValue = '' }
    }
    render(true)
    const waiting = pendingDrafts.get(user.id)
    if (waiting) waiting.then(() => { if (!disposed && !busy && !dirty) render(!navigated) })
    root.addEventListener('click', click)
    root.addEventListener('input', input)
    root.addEventListener('change', input)
    root.addEventListener('submit', submit)
    const off = api.watch(refresh)
    const offLeave = api.beforeLeave?.(beforeLeave)
    const fallback = !api.beforeLeave && host && 'onbeforeunload' in host
    if (fallback) host.addEventListener('beforeunload', onUnload)
    root.ownerDocument?.addEventListener?.('visibilitychange', onHidden)
    const interval = host?.setInterval(tick, 15000)
    host?.addEventListener('focus', tick)
    return () => {
      disposed = true
      if (!busy && editor) flush(editor)
      off()
      offLeave?.()
      if (fallback) host.removeEventListener('beforeunload', onUnload)
      root.ownerDocument?.removeEventListener?.('visibilitychange', onHidden)
      host?.clearInterval(interval)
      host?.removeEventListener('focus', tick)
      root.removeEventListener('click', click)
      root.removeEventListener('input', input)
      root.removeEventListener('change', input)
      root.removeEventListener('submit', submit)
    }
  }

  DD.register('desk', { mount })
})()
