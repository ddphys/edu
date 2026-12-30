import { validRecording } from '../shared/recording.js'

// A submission belongs to one teacher. Keep unsent annotations in memory only.
let owner, group, assignmentId
const drafts = new Map()
const same = (a, b) => String(a) === String(b)
const byId = (items, id) => items.find(item => same(item.id, id))
const pending = ui => ui.queue || []
const reviewed = ui => (ui.history || []).filter(item => item.review)
const findWork = (ui, id) => byId(pending(ui), id) || byId(reviewed(ui), id)
const options = (ui, items, current) => items.map(([value, label]) =>
  `<option value="${ui.esc(value)}"${same(value, current) ? ' selected' : ''}>${ui.esc(label)}</option>`).join('')

function groups(ui) {
  return [...new Set([
    ...ui.assignments.map(a => a.groupName), ...ui.students.map(s => s.group),
    ...ui.invites.filter(i => i.role === 'student').map(i => i.group)
  ].filter(Boolean))]
}

function taskIds(ui, a) {
  if (Array.isArray(a.taskIds)) return a.taskIds
  const lesson = ui.course?.id === a.courseId && byId(ui.course.lessons, a.lessonId)
  return lesson ? ui.allTasks(lesson).map(t => t.id) : []
}

function register(ui, students, assignment, progress = null) {
  const { esc } = ui
  if (!students.length) return '<p class="muted">В группе пока нет учеников. Пригласите их по ссылке.</p>'
  const ids = assignment ? taskIds(ui, assignment) : []
  const late = assignment?.dueAt && Date.parse(assignment.dueAt) < Date.now()
  const work = [...pending(ui), ...reviewed(ui)].filter(s => same(s.assignmentId, assignment?.id))
  let handed = 0, overdue = 0, unknown = 0
  const rows = students.map(s => {
    const photo = work.find(item => same(item.studentId, s.id))
    const tasks = progress?.get(s.id)
    const solved = ids.filter(id => tasks?.[id]?.status === 'correct').length
    const skipped = ids.filter(id => tasks?.[id]?.status === 'skipped').length
    const complete = ids.length > 0 && solved + skipped === ids.length
    const behind = late && tasks && !complete && !photo
    if (photo || complete) handed++
    else if (behind) overdue++
    else if (!tasks) unknown++
    const status = photo ? (photo.review ? 'Проверено' : 'На проверке') : complete ? 'Сдано'
      : !tasks ? (progress ? 'Нет данных' : 'Загрузка…') : behind ? 'Срок прошёл'
      : solved + skipped ? 'В работе' : 'Не сдано'
    const count = tasks ? `Решено ${solved} из ${ids.length}${skipped ? ' · Пропущено ' + skipped : ''}` : ''
    return `<tr>
      <th scope="row"><bdi>${esc(s.name || s.login)}</bdi><small>${esc(s.login)}</small></th>
      <td>${esc(s.xp)} XP</td>
      ${assignment ? `<td><b class="${behind ? 'tt-bad' : photo && !photo.review ? 'tt-accent' : complete || photo ? 'tt-ok' : ''}">${status}</b>
          <small>${count}</small></td>
        <td>${photo ? `<button class="link" data-go="queue" data-id="${esc(photo.id)}">${photo.review ? `${photo.review.score} из ${photo.review.maxScore} · Открыть` : 'Проверить фото'}</button>` : ''}</td>`
        : `<td>Решено ${esc(s.solved)}<small>Пропущено ${esc(s.skipped)}</small></td>`}
    </tr>`
  }).join('')
  const stats = [['Учеников', students.length], ['Сдали', handed], ['На проверке', work.filter(w => !w.review).length],
    ['Просрочили', !progress || unknown ? '—' : overdue]]
  return `${assignment ? `<dl class="tt-counts">${stats.map(([name, n])=>`<div><dt>${name}</dt><dd>${n}</dd></div>`).join('')}</dl>` : ''}
    <table class="tt-table"><thead><tr><th>Ученик</th><th>Всего XP</th>
      ${assignment ? '<th>Задание</th><th>Решение</th>' : '<th>Все задачи</th>'}</tr></thead>
      <tbody>${rows}</tbody></table>
    ${assignment ? '<p class="muted">Задание сдано, если ученик отправил фото или ответил на все задачи, включая пропущенные.</p>' : ''}
    ${assignment && progress && unknown ? '<p class="tt-bad">Не все данные загрузились. Обновите список.</p>' : ''}`
}

// Fetch task states only for the selected roster, discarding the attempt journal.
// Do not write a delayed response into another class, session or assignment.
async function loadProgress(ui, students, a, registerId) {
  const panel = document.getElementById(registerId)
  if (!panel || !a || !students.length) return
  const progress = new Map()
  let index = 0
  async function worker() {
    while (panel.isConnected && index < students.length) {
      const s = students[index++]
      try {
        const data = await ui.api('teacher/students/' + encodeURIComponent(s.id))
        progress.set(s.id, data.progress.courses[a.courseId]?.tasks || {})
      } catch { /* Missing rows stay unknown rather than being marked late. */ }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, students.length) }, worker))
  if (panel.isConnected) panel.innerHTML = register(ui, students, a, progress)
}

let registerSerial = 0
function backupStatus(info) {
  if (!info || info.state==='off')return ''
  const last = info.verified ? new Date(info.verified).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}) : ''
  if (info.state==='recovered')return '<p class="muted">Режим восстановления. Подключите отдельный диск для новых копий.</p>'
  if (info.state==='failed')return '<p role="alert">Автокопия не прошла проверку. Проверьте свободное место и доступ к диску C.'+(last?' Последняя проверка — '+last:'')+'</p>'
  return '<p class="muted">Автокопии на диске C · '+(info.state==='ok'?'Проверено '+last:'Создаётся копия…')+'</p>'
}

function groupPage(ui) {
  const { esc } = ui
  const names = groups(ui)
  if (!names.includes(group)) group = names[0] || ''
  const assignments = ui.assignments.filter(a => a.groupName === group)
  const a = byId(assignments, assignmentId) || assignments[0]
  const students = ui.students.filter(s => s.group === group)
  const registerId = 'tt-register-' + ++registerSerial
  if (a) queueMicrotask(() => loadProgress(ui, students, a, registerId))
  const invites = ui.invites.filter(i => i.group === group && i.role === 'student')
  return `<section class="tt groups-page">
    <div class="tt-head"><h1>Группы и ученики</h1>
      ${group ? '<button class="primary" data-go="editor">Новое задание</button>' : ''}</div>
    ${backupStatus(ui.backup)}
    <form id="teacher-invite" class="tt-invite" autocomplete="off" novalidate>
      <label>Группа<input name="group" list="tt-names" placeholder="Например, 10А" maxlength="80" value="${esc(group)}" required></label>
      <datalist id="tt-names">${options(ui, names.map(g => [g, g]))}</datalist>
      <label>Число мест<input name="uses" type="number" inputmode="numeric" min="1" max="200" required value="1"></label>
      <button class="secondary" type="submit">Создать приглашение</button>
    </form>
    <p class="muted">Укажите существующую группу или введите название новой. Ссылка действует 14 дней.</p>
    <div id="tt-invite-result" role="status"></div>
    <button type="button" class="link" data-payment-example>Пример ссылки для семьи · Оплата отключена</button>
    ${invites.length ? `<details class="tt-invites"><summary>Приглашения в группу ${esc(group)} · ${invites.length}</summary>
      ${invites.map(i => `<div><span>Использовано ${i.uses} из ${i.maxUses}</span>
        <span>${i.disabled ? 'Отозвано' : i.uses >= i.maxUses ? 'Мест нет' : Date.parse(i.expiresAt) <= Date.now() ? 'Срок истёк' : 'До ' + esc(ui.dateLabel(i.expiresAt))}</span></div>`).join('')}</details>` : ''}
    ${group || students.length ? `<div class="tt-filters">
      <label>Группа<select id="groups-group">${options(ui, names.map(g => [g, g]), group)}</select></label>
      <label>Задание<select id="groups-assignment" ${a ? '' : 'disabled'}>
        ${options(ui, assignments.map(item => [item.id, item.title]), a?.id) || '<option>Заданий пока нет</option>'}</select></label>
      <button class="link" type="button" data-teacher-refresh>Обновить список</button>
    </div>
    ${a ? `<p class="muted">${a.dueAt ? 'Срок сдачи · ' + esc(ui.dateLabel(a.dueAt)) : 'Без срока сдачи'}</p>
      <details class="tt-materials">
        <summary data-materials-toggle>Запись и конспект занятия</summary>
        <form id="teacher-materials" class="tt-fields" data-id="${esc(a.id)}" autocomplete="off" novalidate>
          <p>${esc(a.title)} · ${esc(group)}</p>
          ${materialFields(ui, a)}
          <div class="tt-tools"><button type="submit" class="primary">Сохранить материалы</button>
            <output aria-live="polite"></output></div>
        </form>
      </details>` : ''}
    <div class="groups-register" id="${registerId}">${register(ui, students, a)}</div>` : ''}
  </section>`
}

function dueDefault() {
  const due = new Date()
  due.setDate(due.getDate() + 7)
  due.setHours(18, 0, 0, 0)
  return new Date(+due - due.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function xpValue(ui, task) {
  return task.xp ?? ui.course.levelXp[task.level ?? ui.course.defaultLevel]
}

function bank(ui, lesson) {
  const tasks = ui.allTasks(lesson)
  return `<div class="tt-presets">
    <button type="button" class="link" data-editor-preset="all">Выбрать все</button>
    ${byId(tasks, 'tower') ? '<button type="button" class="link" data-editor-preset="tower">Только бросок с башни</button>' : ''}
    <button type="button" class="link" data-editor-preset="clear">Снять выбор</button></div>
    ${tasks.map(t=>`<label class="tt-task"><input type="checkbox" name="problem" value="${ui.esc(t.id)}" data-xp="${xpValue(ui, t)}" checked>
      <span>${ui.esc(t.title)}${t.attach ? '<small> · Фото решения</small>' : ''}</span><span>${xpValue(ui, t)} XP</span></label>`).join('')}
    <output class="editor-total" aria-live="polite">Выбрано ${tasks.length} из ${tasks.length} · до ${tasks.reduce((v,t)=>v+xpValue(ui,t),0)} XP</output>`
}

function materialFields(ui, a) {
  return `<label>Конспект или пояснение<textarea name="notes" rows="4" maxlength="20000">${ui.esc(a?.notes || '')}</textarea></label>
    <label>Ссылка на запись<input name="recording" type="url" maxlength="2048" placeholder="https://" spellcheck="false" value="${ui.esc(a?.recording || '')}">
    <small>Видео с YouTube, ВКонтакте или Rutube. ${a ? 'Чтобы убрать запись, очистите поле и сохраните материалы.' : 'Можно оставить пустым.'}</small></label>`
}

function editorPage(ui) {
  const names = groups(ui), lessons = ui.course?.lessons || []
  const first = lessons[0]
  if (!names.length || !first) return `<section class="tt"><h1>Новое задание</h1>
    <p>${first ? 'Сначала создайте приглашение в группу.' : 'Нет опубликованных уроков.'}</p>
    <button class="link" data-go="groups">К группам</button></section>`
  return `<section class="tt editor-page">
    <div class="tt-head"><h1>Новое задание</h1><button class="link" data-go="groups">К группам</button></div>
    <form id="editor-create" autocomplete="off" novalidate>
      <div class="tt-editor">
        <div class="tt-fields"><h2>Для учеников</h2>
          <label>Название задания<input name="title" required maxlength="200" value="${ui.esc(first.title)}"></label>
          <label>Группа<select name="group">${options(ui, names.map(g => [g,g]), group)}</select></label>
          <label>Срок сдачи по местному времени<input name="due" type="datetime-local" value="${dueDefault()}" required></label>
          ${materialFields(ui)}
        </div>
        <div class="tt-fields"><h2>Задачи</h2>
          <label>Урок<select name="lesson">${options(ui, lessons.map(l=>[l.id,l.title]), first.id)}</select></label>
          <div id="tt-bank">${bank(ui, first)}</div>
          <p class="muted">Результаты уже решённых задач сохранятся. Повторных начислений XP не будет.</p>
        </div>
      </div>
      <div class="tt-actions"><button type="submit" class="primary">Назначить задание</button>
        <span role="alert" class="tt-bad"></span></div>
    </form>
  </section>`
}

function updateCount(form) {
  const all = [...form.querySelectorAll('[name="problem"]')]
  const chosen = all.filter(t => t.checked)
  const value = chosen.reduce((v, t) => v + Number(t.dataset.xp), 0)
  form.querySelector('.editor-total').textContent = `Выбрано ${chosen.length} из ${all.length} · до ${value} XP`
  form.querySelector('[role="alert"]').textContent = ''
}

function draftFor(s) {
  if (s.review) return s.review
  const id = String(s.id)
  if (!drafts.has(id)) drafts.set(id, { score: null, comment: '', marks: [] })
  return drafts.get(id)
}

function marksHtml(marks, editable) {
  return marks.map(({x, y}, i) => {
    const label = `Метка ${i+1}, слева ${Math.round(x*100)}%, сверху ${Math.round(y*100)}%`
    const attrs = `class="review-pin" style="left:${x*100}%;top:${y*100}%"`
    return editable
      ? `<button type="button" ${attrs} data-review-remove="${i}" aria-label="Убрать метку ${i+1}"><span>${i+1}</span></button>`
      : `<span ${attrs} role="img" aria-label="${label}"><span>${i+1}</span></span>`
  }).join('')
}

function reviewPhoto(s, d) {
  const img = `<img src="/api/teacher/submissions/${encodeURIComponent(s.id)}/photo" alt="Фотография решения" draggable="false">`
  return `<div>
    <div class="tt-tools"><h3>Фото решения</h3><button type="button" class="link" data-review-zoom aria-pressed="false">Увеличить</button></div>
    <div class="tt-canvas"><div class="tt-photo">
      ${s.review ? img : `<button type="button" data-review-place aria-label="Поставить метку на фото">${img}</button>`}
      <div class="tt-marks">${marksHtml(d.marks, !s.review)}</div>
    </div></div>
    ${s.review ? '' : `<p class="muted">Нажмите на фото, чтобы поставить метку. Нажмите на метку, чтобы убрать её.</p>
      <details><summary>Задать координаты метки</summary>
        <div class="tt-coordinates">
          <label>Слева, %<input type="number" data-review-x value="50" min="0" max="100" step="any"></label>
          <label>Сверху, %<input type="number" data-review-y value="50" min="0" max="100" step="any"></label>
          <button type="button" class="secondary" data-review-add>Поставить</button>
        </div>
      </details>`}
    </div>`
}

function reviewFields(ui, s, d) {
  const next = pending(ui).find(item => !same(item.id, s.id))
  if (s.review) return `<div class="tt-feedback">
    <h3>Оценка</h3><p class="review-result">${d.score} из ${d.maxScore}</p>
    <h3>Комментарий</h3><p class="review-comment">${ui.esc(d.comment || 'Без комментария')}</p>
    ${next ? `<button class="secondary" data-go="queue" data-id="${ui.esc(next.id)}">Следующая работа</button>` : ''}
  </div>`
  const replies = ['Ход решения верный.', 'Распишите этот шаг.', 'Проверьте знак.', 'Укажите единицы измерения.']
  return `<form id="teacher-review" class="tt-feedback" data-id="${ui.esc(s.id)}" novalidate>
    <fieldset><legend>Оценка из 3 баллов</legend>
      <div class="review-scores">${[0,1,2,3].map(n=>`<label><input name="reviewScore" type="radio" required value="${n}"${d.score === n ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
    </fieldset>
    <h3>Быстрые комментарии</h3>
    <div class="review-quick">${replies.map(t=>`<button type="button" class="secondary" data-review-quick>${t}</button>`).join('')}</div>
    <label for="review-comment">Комментарий ученику</label>
    <textarea id="review-comment" name="comment" rows="4" maxlength="2000" placeholder="Можно сослаться на номер метки">${ui.esc(d.comment)}</textarea>
    <button type="submit" class="primary" data-review-save>${next ? 'Сохранить и перейти дальше' : 'Сохранить оценку'}</button>
    <p class="muted">После отправки оценку изменить нельзя. Баллы за фото не влияют на XP.</p>
  </form>`
}

function queuePage(ui) {
  const { esc } = ui
  const open = pending(ui), past = reviewed(ui)
  const s = findWork(ui, ui.id) || open[0] || past[0]
  const heading = `<div class="tt-head"><h1>Проверка работ</h1>
    <button class="link" data-teacher-refresh>Обновить очередь</button></div>`
  if (!s) return `<section class="tt review-page">${heading}<p>Пока нет работ. Здесь появятся фотографии решений учеников.</p></section>`
  const d = draftFor(s)
  const section = (title, items) => `<h3 class="eyebrow">${title} · ${items.length}</h3>
    ${items.map(item=>`<button class="review-row" data-go="queue" data-id="${esc(item.id)}" ${item===s ? 'aria-current="page"' : ''}>
      <strong>${esc(item.studentName)}</strong><span>${esc(item.title)}</span>
      <small>${esc(item.groupName)} · ${esc(ui.dateLabel(item.createdAt))}</small>
    </button>`).join('')}`
  return `<section class="tt review-page">${heading}
    <div class="tt-queue">
      <nav aria-label="Работы учеников">
        <button class="secondary tt-toggle" data-review-list aria-expanded="false" aria-controls="review-list">Все работы · ожидают проверки ${open.length}</button>
        <div id="review-list">${section('На проверке',open)}${section('Проверено',past)}</div>
      </nav>
      <article class="review-work" data-review-id="${esc(s.id)}">
        <p class="eyebrow tt-accent">${s.review ? 'Проверено' : 'На проверке'} · ${esc(s.groupName)}</p>
        <h2>${esc(s.title)}</h2>
        <p class="muted">${esc(s.studentName)} · ${esc(ui.dateLabel(s.createdAt))} · ${esc(s.xp)} XP за задачу</p>
        <div class="tt-review">${reviewPhoto(s, d)}${reviewFields(ui, s, d)}</div>
      </article>
    </div>
  </section>`
}

export function teacherPage(ui) {
  if (owner !== ui.user.id) {
    owner = ui.user.id
    drafts.clear()
    group = assignmentId = ''
  }
  if (ui.view === 'editor') return editorPage(ui)
  if (ui.view === 'queue') return queuePage(ui)
  return groupPage(ui)
}

export function teacherChange(ui, field) {
  if (field.form?.id === 'teacher-materials') {
    field.form.querySelector('output').textContent = ''
    field.removeAttribute('aria-invalid')
  }
  if (field.id === 'groups-group' || field.id === 'groups-assignment') {
    if (field.id === 'groups-group') { group = field.value; assignmentId = '' }
    else assignmentId = field.value
    ui.render()
    document.getElementById(field.id)?.focus({preventScroll:true})
  }
  if (field.form?.id === 'editor-create') {
    const form = field.form
    if (field.name === 'lesson') {
      const lesson = byId(ui.course.lessons, field.value)
      const title = form.elements.title
      if (!title.value.trim() || ui.course.lessons.some(l => l.title === title.value)) title.value = lesson.title
      form.querySelector('#tt-bank').innerHTML = bank(ui, lesson)
    }
    updateCount(form)
  }
  if (field.form?.id === 'teacher-review') {
    const s = byId(pending(ui), field.form.dataset.id)
    if (!s) return
    if (field.name === 'reviewScore') draftFor(s).score = Number(field.value)
    if (field.name === 'comment') draftFor(s).comment = field.value
  }
}

function reviewAction(ui, work, b, event) {
  const s = byId(pending(ui), work.dataset.reviewId)
  if (!s) return
  const d = draftFor(s)
  if (b.hasAttribute('data-review-quick')) {
    const field = work.querySelector('#review-comment')
    const text = (field.value.trimEnd() + ' ' + b.textContent).trim()
    if (text.length > field.maxLength) return ui.toast('Комментарий должен быть не длиннее 2000 символов.')
    d.comment = field.value = text
    field.focus()
    return
  }
  if (b.hasAttribute('data-review-remove')) d.marks.splice(Number(b.dataset.reviewRemove), 1)
  else if (b.hasAttribute('data-review-place') || b.hasAttribute('data-review-add')) {
    if (d.marks.length >= 100) return ui.toast('На одном фото можно поставить до 100 меток.')
    const img = work.querySelector('img')
    if (!img.naturalWidth) return ui.toast('Дождитесь загрузки фотографии.')
    const bounds = img.getBoundingClientRect()
    let x = .5, y = .5
    if (b.hasAttribute('data-review-add')) {
      x = work.querySelector('[data-review-x]').valueAsNumber / 100
      y = work.querySelector('[data-review-y]').valueAsNumber / 100
      if (![x, y].every(n => n >= 0 && n <= 1)) return ui.toast('Введите координаты от 0 до 100%.')
    } else if (event.detail) {
      const unit = coordinate => Math.max(0, Math.min(1, coordinate))
      x = unit((event.clientX - bounds.left) / bounds.width)
      y = unit((event.clientY - bounds.top) / bounds.height)
    }
    d.marks.push({x, y})
  } else return
  work.querySelector('.tt-marks').innerHTML = marksHtml(d.marks, true)
}

export async function teacherClick(ui, b, event) {
  if (b.hasAttribute('data-teacher-refresh')) return ui.refresh()
  if (b.hasAttribute('data-invite-copy')) {
    const input = document.getElementById('groups-url')
    try { await navigator.clipboard.writeText(input.value); ui.toast('Ссылка скопирована.') }
    catch { input.select(); ui.toast('Ссылка выделена. Скопируйте её вручную.') }
  } else if (b.dataset.editorPreset) {
    b.form.querySelectorAll('[name="problem"]').forEach(input => {
      input.checked = b.dataset.editorPreset === 'all' || input.value === b.dataset.editorPreset
    })
    updateCount(b.form)
  } else if (b.hasAttribute('data-review-list')) {
    b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'))
  } else if (b.hasAttribute('data-review-zoom')) {
    const large = b.closest('.review-work').querySelector('.tt-canvas').classList.toggle('tt-large')
    b.textContent = large ? 'Уменьшить' : 'Увеличить'
    b.setAttribute('aria-pressed', String(large))
  } else {
    const work = b.closest('.review-work')
    if (work) reviewAction(ui, work, b, event)
  }
}

async function invite(ui, fields) {
  const name = fields.get('group').trim()
  const uses = Number(fields.get('uses'))
  if (!name || !Number.isInteger(uses) || uses < 1 || uses > 200)
    return ui.toast('Укажите группу и число мест от 1 до 200.')
  const { code } = await ui.api('teacher/invites', { group: name, uses, days: 14 })
  const link = location.origin + '/#invite/' + encodeURIComponent(code)
  group = name
  assignmentId = ''
  try { await ui.refresh() } catch { ui.toast('Ссылка создана. Обновите список после копирования.') }
  const panel = document.getElementById('tt-invite-result')
  if (!panel) return
  panel.innerHTML = `<div class="tt-copy">
    <label>Приглашение в группу ${ui.esc(name)}<input id="groups-url" value="${ui.esc(link)}" readonly></label>
    <button class="link" type="button" data-invite-copy>Скопировать ссылку</button></div>
    <p class="muted">Скопируйте ссылку сейчас. После обновления страницы она исчезнет.</p>`
  panel.querySelector('input').select()
}

const recordingError = 'Проверьте ссылку на видео. Подойдут ссылки HTTPS с YouTube, ВКонтакте и Rutube.'

async function saveMaterials(ui, form, fields) {
  const a = byId(ui.assignments, form.dataset.id)
  if (!a || a.groupName !== group) return ui.toast('Обновите список и выберите задание.')
  const notes = fields.get('notes').trim(), recording = fields.get('recording').trim()
  const output = form.querySelector('output')
  const link = form.elements.recording
  if (!validRecording(recording)) {
    output.className = 'tt-bad'
    output.textContent = recordingError
    link.setAttribute('aria-invalid', 'true')
    link.focus()
    return
  }
  output.textContent = ''
  link.removeAttribute('aria-invalid')
  link.readOnly = form.elements.notes.readOnly = true
  try {
    await ui.api('teacher/assignments/' + encodeURIComponent(a.id) + '/materials', { notes, recording }, 'PUT')
    Object.assign(a, { notes, recording })
    link.value = recording
    form.elements.notes.value = notes
    output.className = 'tt-ok'
    output.textContent = 'Материалы сохранены.'
  } finally {
    link.readOnly = form.elements.notes.readOnly = false
  }
}

const requests = new WeakMap()
async function publish(ui, form, fields) {
  function error(name, message) {
    form.querySelector('[role="alert"]').textContent = message
    form.querySelector('[name="' + name + '"]')?.focus()
  }
  const title = fields.get('title').trim(), groupName = fields.get('group')
  const taskIds = fields.getAll('problem'), lessonId = fields.get('lesson')
  const due = new Date(fields.get('due'))
  const notes = fields.get('notes').trim(), recording = fields.get('recording').trim()
  if (!title) return error('title','Введите название задания.')
  if (!groupName) return error('group','Выберите группу.')
  if (!Number.isFinite(+due)) return error('due','Укажите срок сдачи.')
  if (!validRecording(recording)) return error('recording',recordingError)
  if (!taskIds.length) return error('problem','Выберите хотя бы одну задачу.')
  const body = { courseId: ui.course.id, lessonId, taskIds, title, groupName, dueAt: due.toISOString(), notes, recording }
  const key = JSON.stringify(body)
  if (requests.get(form)?.key !== key)
    requests.set(form, { key, requestId: crypto.getRandomValues(new Uint32Array(4)).join('-') })
  const result = await ui.api('teacher/assignments', { ...body, requestId: requests.get(form).requestId })
  assignmentId = result.id
  group = groupName
  await ui.refresh()
  ui.go('groups')
  ui.toast('Задание назначено группе ' + groupName + '.')
}

async function saveReview(ui, form, fields) {
  const s = byId(pending(ui), form.dataset.id)
  if (!s) return ui.toast('Работы больше нет в очереди. Обновите список.')
  if (!fields.has('reviewScore')) {
    form.querySelector('[name="reviewScore"]').focus()
    return ui.toast('Выберите оценку от 0 до 3.')
  }
  const marks = draftFor(s).marks.map(({x,y})=>({x,y}))
  const score = Number(fields.get('reviewScore')), comment = fields.get('comment').trim()
  const next = pending(ui).find(item => !same(item.id, s.id))
  await ui.api('teacher/reviews', { submissionId: s.id, score, maxScore: 3, comment, marks })
  drafts.delete(String(s.id))
  await ui.refresh()
  ui.go('queue', String(next?.id ?? s.id))
  ui.toast('Оценка отправлена ученику.')
}

export async function teacherSubmit(ui, form, event) {
  event?.preventDefault()
  const submit = form.querySelector('[type="submit"]')
  if (!submit || submit.disabled || form.dataset.saving) return
  const fields = new FormData(form)
  form.dataset.saving = '1'
  submit.disabled = true
  try {
    if (form.id === 'teacher-invite') await invite(ui, fields)
    if (form.id === 'teacher-materials') await saveMaterials(ui, form, fields)
    if (form.id === 'editor-create') await publish(ui, form, fields)
    if (form.id === 'teacher-review') await saveReview(ui, form, fields)
  } finally {
    delete form.dataset.saving
    submit.disabled = false
  }
}
