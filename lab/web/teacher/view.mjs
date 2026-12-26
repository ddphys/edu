import { activity, answerText } from './model.mjs'

export function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children.filter(x => x != null))
  return node
}
export function button(action, label, cls, key) {
  const node = el('button', cls, label)
  node.type = 'button'
  node.dataset.action = action
  if (key) node.dataset.key = key
  return node
}
function select(name, label, options, value) {
  const node = el('select')
  node.name = name
  node.setAttribute('aria-label', label)
  for (const [key, title, disabled] of options) {
    const opt = el('option', '', title)
    opt.value = key
    opt.disabled = !!disabled
    opt.selected = key === value
    node.append(opt)
  }
  return node
}
const info = text => el('span', 't-meta', text)
const stamp = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'medium' })
const version = task => '№ ' + (task.taskId ?? task.id) + ' · версия ' + task.version
const editor = () => button('editor', 'Редактор задач', 't-link')
const solved = s => 'Решено ' + s.correct + ' из ' + s.total

export function header(model, state) {
  const modes = el('div', 't-modes')
  modes.setAttribute('role', 'group')
  modes.setAttribute('aria-label', 'Вид журнала')
  for (const [mode, title] of [['pupil', 'По ученикам'], ['task', 'По задачам']]) {
    const tab = button('mode', title, '', mode)
    tab.setAttribute('aria-pressed', String(mode === state.mode))
    modes.append(tab)
  }
  const add = button('add', '+ Добавить ученика', 't-add')
  add.setAttribute('aria-expanded', String(state.adding))
  const bar = el('div', 't-bar', modes, editor(), add)
  const s = model.stats
  const overview = el('section', 't-stats',
    el('div', 't-group', el('h2', '', 'Вся группа'), info('Учеников · ' + model.pupil.length)))
  for (const [key, label] of [['total','Выдано'],['correct','Решено'],['pending','В работе'],['skipped','Пропущено']]) {
    overview.append(el('div', 't-stat ' + 't-' + key, el('strong','',s[key]), info(label)))
  }
  overview.append(button('reload', 'Обновить', 't-refresh'))
  const top = el('div', 't-top', overview, bar)
  if (state.adding) {
    const input = el('input')
    input.name = 'alias'
    input.required = true
    input.maxLength = 60
    input.autocomplete = 'off'
    input.placeholder = 'Например, Орбита 03'
    input.value = state.draft
    const save = button('create', 'Создать', 'primary')
    save.type = 'submit'
    top.append(el('form', 't-create', el('label', '', 'Вымышленное имя', input), save, button('cancel', 'Отмена'),
      info('Только для пробы. Не вводите личные данные.')))
  }
  return top
}

export function sidebar(state, model) {
  const pupil = state.mode === 'pupil'
  const input = el('input')
  input.type = 'search'
  input.name = 'query'
  input.placeholder = pupil ? 'Поиск по имени' : 'Название, тема или номер'
  input.setAttribute('aria-label', input.placeholder)
  input.autocomplete = 'off'
  input.value = state.query
  const filter = select('filter', 'Фильтр списка', [
    ['all', pupil ? 'Все ученики' : 'Все опубликованные'],
    ['pending','Есть задания в работе'], ['errors','Есть ошибки'],
    ['unused', pupil ? 'Без заданий' : 'Никому не выданы'],
    ...pupil ? [['hidden','XP скрыты'],['visible','XP видны']] : [['available','Выданы не всем']]
  ], state.filter)
  const count = info('')
  count.className += ' t-count'
  count.setAttribute('role','status')
  const box = el('section', 't-side', el('div','t-row',el('h2','',pupil ? 'Ученики' : 'Банк задач'),count),
    input, filter, el('div','t-list'))
  if (!pupil && model.unpublished) box.append(info('Не опубликовано версий · ' + model.unpublished),editor())
  return box
}

export function entries(rows, state, model) {
  const pupil = state.mode === 'pupil'
  if (!rows.length) {
    if (model[state.mode].length) return [info('Ничего не найдено.'), button('reset','Сбросить фильтры')]
    return pupil ? [info('В группе пока нет учеников.'), button('add','Добавить ученика')]
      : [info('Опубликуйте задачу в редакторе.'), editor()]
  }
  return rows.map(row => {
    const selected = row.key === state.selection[state.mode]
    const b = button('pick', el('strong','',row.name), 't-item', row.key)
    b.setAttribute('aria-pressed', String(selected))
    b.append(info(pupil ? solved(row.stats) + (row.hideXp ? ' · XP скрыты' : '')
      : row.topic + ' · ' + version(row) + ' · Выдано ' + row.stats.total))
    return b
  })
}

export function invitation(ticket, expired) {
  const box = el('div','t-invite')
  if (ticket) {
    const input = el('input')
    input.name = 'url'
    input.readOnly = true
    input.autocomplete = 'off'
    input.value = ticket.url
    input.setAttribute('aria-label','Одноразовая ссылка')
    box.append(info('Для одного входа до ' + stamp.format(ticket.expiresAt) + '. Откройте в отдельном профиле браузера.'),
      el('div','t-fields',input,button('copy','Копировать','primary')))
  } else {
    box.append(info((expired ? 'Срок ссылки истёк. ' : '') + 'Ссылка для одного входа на этом компьютере. Новая ссылка заменит прежнюю.'),
      button('issue','Создать ссылку','primary'))
  }
  return box
}

function preview(task) {
  const block = el('details','t-preview',el('summary','','Условие задачи'),el('p','',task.text))
  if (task.options) block.append(el('ol','',...task.options.map(option => el('li','',option))))
  return block
}

function assignBox(model, pair, byPupil) {
  const { primary, pupil, task, existing, payload } = pair
  const choices = byPupil ? model.task : model.pupil
  if (!choices.length) return byPupil
    ? el('div','t-box',info('Чтобы выдать задачу, опубликуйте её в редакторе.'),editor())
    : el('div','t-box',info('Для выдачи нужен ученик.'),button('add','Добавить ученика'))
  const assigned = new Set(primary.work.map(a => byPupil ? a.key : String(a.studentId)))
  const options = choices.map(row => {
    const used = assigned.has(row.key)
    const name = byPupil ? row.name + ' · ' + row.topic + ' · ' + version(row) : row.name
    return [row.key, name + (used ? ' · выдано' : ''), used]
  })
  const title = byPupil ? 'Задача из банка' : 'Кому выдать'
  const selected = byPupil ? task : pupil
  const prompt = options.every(o => o[2]) ? (byPupil ? 'Все задачи выданы' : 'Выдано всем')
    : (byPupil ? 'Выберите задачу' : 'Выберите ученика')
  const pick = select('secondary',title,[['',prompt],...options],selected?.key ?? '')
  const submit = button('assign',existing ? 'Уже выдано' : 'Выдать задачу','primary')
  submit.disabled = !payload
  const box = el('section','t-box',el('h3','',title),el('div','t-fields',pick,submit))
  if (pupil && task) {
    box.append(el('div','t-confirm',el('strong','',pupil.name),' · «',task.name,'» · ',version(task)))
    if (byPupil) box.append(preview(task))
    else box.append(button('showPupil','Перейти к ученику','t-link',pupil.key))
  }
  return box
}

const statuses = { pending:'В работе', correct:'Решено', skipped:'Пропущено' }
const kinds = { correct:'Верно', wrong:'Ошибка', invalid:'Неверный формат', skipped:'Пропуск', hint:'Подсказка' }
function record(work, pupil) {
  const title = pupil ? pupil.name : work.title
  const note = pupil ? (pupil.hideXp ? 'XP скрыты у ученика' : 'XP видны ученику') : work.topic + ' · ' + version(work)
  const status = el('span','t-badge t-' + work.status,statuses[work.status])
  const head = el('summary','',el('span','t-title',el('strong','',title),info(note)),status,
    info('Ошибки · ' + work.errors + '　Подсказки · ' + work.hintsUsed + '　' + work.xp + ' XP'))
  const events = el('ol','t-events')
  for (const event of work.events) {
    const input = answerText(event.input)
    events.append(el('li','',info(stamp.format(event.createdAt)),el('strong','',kinds[event.kind] ?? 'Действие'),el('span','',input)))
  }
  const details = el('details','t-record',head,info('Обновлено ' + stamp.format(work.updatedAt)))
  details.append(work.events.length ? events : info('В последних действиях группы записей по задаче нет.'))
  return details
}

export function history(model, state, primary) {
  const byPupil = state.mode === 'pupil'
  const filter = select('logFilter','Фильтр заданий',[
    ['all', byPupil ? 'Все задания' : 'Все ученики'], ...Object.entries(statuses), ['errors','С ошибками'],
    ...byPupil ? [] : [['unassigned','Не выдано']]
  ],state.logFilter)
  const rows = activity(model,state.mode,primary,state.logFilter)
  const section = el('section','t-history',el('div','t-row',el('h3','',byPupil ? 'Задания ученика' : 'Выдача по группе'),filter))
  if (!rows.length) section.append(info(state.logFilter !== 'all' ? 'Нет совпадений.' : byPupil ? 'Заданий пока нет.' : 'Учеников пока нет.'))
  for (const { work, pupil } of rows) {
    section.append(work ? record(work,pupil) : el('div','t-row t-missing',el('strong','',pupil.name),info('Не выдано'),
      button('recipient', 'Выбрать', 't-link',pupil.key)))
  }
  if (rows.some(row => row.work)) section.append(info('Раскройте строку для просмотра ответов. Доступны последние 200 действий всей группы.'))
  return section
}

export function detail(model, state, pair) {
  const byPupil = state.mode === 'pupil'
  const {primary, pupil, task} = pair
  if (!primary) return el('div','t-empty',byPupil ? 'Выберите ученика из списка.' : 'Выберите опубликованную задачу из списка.')
  const s = primary.stats
  const heading = el('div','t-row',el('h2','',primary.name))
  const body = el('div','t-detail',heading)
  if (byPupil) {
    const invite = button('invite',state.inviteOpen ? 'Закрыть приглашение' : 'Пригласить','t-link')
    invite.setAttribute('aria-expanded',String(state.inviteOpen))
    heading.append(invite)
    body.append(el('div','t-line',el('strong','',solved(s)),info(s.xp + ' XP'),
      info(pupil.hideXp ? 'XP скрыты у ученика' : 'XP видны ученику')))
    if (state.inviteOpen) body.append(invitation(state.ticket,state.expired))
  } else {
    body.append(info(task.topic + ' · Сложность ' + task.level + ' из 5 · ' + version(task)),
      el('div','t-line',el('strong','','Получили ' + s.total + ' из ' + model.pupil.length),info(solved(s))),preview(task))
  }
  body.append(assignBox(model,pair,byPupil),history(model,state,primary))
  return body
}
