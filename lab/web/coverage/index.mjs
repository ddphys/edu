const states = {
  all: 'Все', missing: 'Не выдано', pending: 'Не решено', correct: 'Решено', skipped: 'Пропущено'
}

function requireValid(value) {
  if (!value) throw new Error('Invalid roster')
}

const validId = n => Number.isSafeInteger(n) && n > 0
const validText = s => typeof s === 'string' && s.trim().length > 0

// Only these fields cross into the display model. Never read the event feed.
export function indexRoster({ students, assignments }) {
  requireValid(Array.isArray(students) && Array.isArray(assignments))
  const people = new Map(), revisions = new Map()
  for (const { id, name } of students) {
    requireValid(validId(id) && validText(name) && !people.has(id))
    people.set(id, { id, name, work: new Map(), versions: new Map() })
  }
  for (const { studentId, taskId, version, title, topic, status } of assignments) {
    const pupil = people.get(studentId)
    const key = taskId + ':' + version
    requireValid(pupil && validId(taskId) && validId(version) && validText(title) &&
      validText(topic) && ['pending', 'correct', 'skipped'].includes(status) && !pupil.work.has(key))
    const task = revisions.get(key)
    if (task) requireValid(task.title === title && task.topic === topic)
    else revisions.set(key, { key, taskId, version, title, topic })
    pupil.work.set(key, status)
    if (!pupil.versions.has(taskId)) pupil.versions.set(taskId, [])
    pupil.versions.get(taskId).push(version)
  }
  return {
    pupils: [...people.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }) || a.id - b.id),
    tasks: [...revisions.values()].sort((a, b) => a.taskId - b.taskId || b.version - a.version)
  }
}

function counts(all) {
  return { all, missing: all, pending: 0, correct: 0, skipped: 0 }
}

// Count only actual records. Materialize absent pairs only for an open row.
export function coverage(model, { members = null, revision = '', view = 'task', filter = 'all' } = {}) {
  const pupils = model.pupils.filter(p => members === null || members.has(p.id))
  const tasks = model.tasks.filter(t => !revision || t.key === revision)
  const byTask = view === 'task'
  const totals = counts(pupils.length * tasks.length)
  const rows = new Map((byTask ? tasks : pupils).map(item => [
    byTask ? item.key : item.id, { item, stats: counts(byTask ? pupils.length : tasks.length) }
  ]))
  for (const pupil of pupils) {
    for (const [key, status] of pupil.work) {
      if (revision && revision !== key) continue
      const { stats } = rows.get(byTask ? key : pupil.id)
      stats.missing--
      stats[status]++
      totals.missing--
      totals[status]++
    }
  }
  const visible = [...rows.values()].filter(row => row.stats[filter] > 0)
  function details(row) {
    const pairs = []
    for (const other of byTask ? pupils : tasks) {
      const [pupil, task] = byTask ? [other, row.item] : [row.item, other]
      const status = pupil.work.get(task.key) ?? 'missing'
      if (filter !== 'all' && status !== filter) continue
      const otherVersions = (pupil.versions.get(task.taskId) ?? []).filter(v => v !== task.version)
      pairs.push({ pupil, task, status, otherVersions })
    }
    return pairs
  }
  return { totals, rows: visible, details, pupils, tasks }
}

function el(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

function button(label, action, cls) {
  const node = el('button', cls, label)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

const versionLabel = t => '№' + t.taskId + ' · версия ' + t.version
const taskLabel = t => t.title + ' · ' + versionLabel(t)
const pupilLabel = p => p.name + ' · №' + p.id
const assigned = s => 'Выдано ' + (s.all - s.missing) + ' из ' + s.all

function rowElement(row, report, { view, filter }, go) {
  const { item, stats } = row
  const byTask = view === 'task'
  const block = el('details', 'entry')
  const head = el('summary')
  const name = el('span', 'identity')
  name.append(el('strong', '', byTask ? item.title : item.name),
    el('small', '', byTask ? versionLabel(item) + ' · ' + item.topic : 'Ученик №' + item.id))
  const meter = el('span', 'meter', assigned(stats))
  const bar = el('progress')
  bar.max = stats.all
  bar.value = stats.all - stats.missing
  bar.setAttribute('aria-hidden', 'true')
  meter.append(bar)
  const key = filter === 'all' ? 'missing' : filter
  const tag = el('span', 'tag ' + key, states[key] + ' · ' + stats[key])
  head.append(name, meter, tag)
  const list = el('div', 'pairs')
  block.append(head, list)
  block.addEventListener('toggle', () => {
    list.replaceChildren()
    if (!block.open) return
    const pairs = report.details(row)
    if (pairs.some(p => p.status === 'missing')) {
      const note = el('div', 'advice')
      note.append(el('span', '', 'Сверьте получателей с планом. В разделе выдачи заново выберите ученика и проверьте доступную версию задачи.'),
        button('Открыть выдачу', () => go('teacher'), 'primary'))
      list.append(note)
    }
    for (const { pupil, task, status, otherVersions } of pairs) {
      const pair = el('div', 'pair')
      const who = el('span', 'identity', byTask ? pupilLabel(pupil) : taskLabel(task))
      if (otherVersions.length) who.append(el('small', '', 'Другие выданные версии: ' + otherVersions.join(', ')))
      pair.append(who, el('span', 'tag ' + status, states[status]))
      list.append(pair)
    }
  })
  return block
}

function panel(root, model, state, reload, go) {
  const top = el('div', 'top')
  const modes = el('div', 'modes')
  const switches = new Map()
  for (const [key, title] of [['task', 'По задачам'], ['pupil', 'По ученикам']]) {
    const control = button(title, () => { state.view = key; render() })
    switches.set(key, control)
    modes.append(control)
  }
  top.append(modes, button('Обновить', reload))
  const hint = el('p', 'hint', 'Учитываются только версии, выданные хотя бы одному ученику. Если версия не выдана, это может быть частью плана.')
  const scope = el('div', 'scope')
  const group = el('details', 'group')
  const caption = el('summary')
  const choices = el('div', 'choices')
  const boxes = new Map()
  function setMembers(members) {
    state.members = members
    for (const [id, input] of boxes) input.checked = members === null || members.has(id)
    render()
  }
  const tools = el('div', 'tools')
  tools.append(button('Выбрать всех', () => setMembers(null)), button('Снять выбор', () => setMembers(new Set())))
  for (const pupil of model.pupils) {
    const field = el('label')
    const box = el('input')
    box.type = 'checkbox'
    box.checked = state.members === null || state.members.has(pupil.id)
    boxes.set(pupil.id, box)
    box.addEventListener('change', () => {
      state.members = new Set([...boxes].filter(([, b]) => b.checked).map(([id]) => id))
      render()
    })
    field.append(box, el('span', '', pupilLabel(pupil)))
    choices.append(field)
  }
  group.append(caption, tools, choices)
  const taskField = el('label', 'task-field', 'Задача и версия')
  const select = el('select')
  function option(value, label) {
    const node = el('option', '', label)
    node.value = value
    select.append(node)
  }
  option('', 'Все выданные версии')
  for (const task of model.tasks) option(task.key, versionLabel(task) + ' · ' + task.title)
  if (state.revision && !model.tasks.some(t => t.key === state.revision)) option(state.revision, 'Версии больше нет в списке')
  select.value = state.revision
  select.addEventListener('change', () => { state.revision = select.value; render() })
  taskField.append(select)
  function reset() {
    state.revision = select.value = ''
    state.filter = 'all'
    group.open = false
    setMembers(null)
  }
  scope.append(group, taskField, button('Сбросить', reset))
  const summary = el('p', 'summary')
  summary.setAttribute('role', 'status')
  const filters = el('div', 'filters')
  const controls = new Map()
  for (const [key, label] of Object.entries(states)) {
    const node = button(label, () => { state.filter = key; render() })
    const count = el('strong')
    node.append(count)
    filters.append(node)
    controls.set(key, { node, count })
  }
  const results = el('div', 'results')
  function render() {
    const report = coverage(model, state)
    const { pupils, tasks, totals, rows } = report
    caption.textContent = state.members === null ? 'Все ученики · ' + pupils.length : 'Выбрано учеников: ' + pupils.length
    for (const [key, node] of switches) node.setAttribute('aria-pressed', String(key === state.view))
    for (const [key, { node, count }] of controls) {
      node.setAttribute('aria-pressed', String(key === state.filter))
      count.textContent = String(totals[key])
    }
    summary.textContent = assigned(totals) + ' · Учеников: ' + pupils.length + ' · Версий: ' + tasks.length +
      (state.filter === 'all' ? '' : ' · ' + states[state.filter] + ': ' + totals[state.filter])
    results.replaceChildren()
    if (!pupils.length || !tasks.length || !rows.length) {
      const message = !pupils.length ? 'Выберите хотя бы одного ученика.' :
        !tasks.length ? 'Выберите другую версию.' :
        state.filter === 'missing' ? 'Все выбранные версии выданы каждому ученику в выборке.' : 'Нет совпадений. Выберите другой статус.'
      results.append(el('p', 'empty', message))
    } else {
      for (const row of rows) results.append(rowElement(row, report, state, go))
    }
  }
  render()
  root.replaceChildren(top, hint, scope, summary, filters, results)
}

export async function mount(root, ctx) {
  let stopped = false
  const state = { members: null, revision: '', filter: 'all', view: 'task' }
  function cleanup() {
    if (stopped) return
    stopped = true
    ctx.signal?.removeEventListener('abort', cleanup)
    root.replaceChildren()
  }
  if (ctx.signal?.aborted) return cleanup
  ctx.signal?.addEventListener('abort', cleanup, { once: true })
  function notice(message, ...actions) {
    const note = el('p', 'empty', message)
    note.setAttribute('role', 'status')
    root.replaceChildren(note, ...actions)
  }
  const teacherId = ctx.user?.id
  const canView = () => ctx.user?.role === 'teacher' && ctx.user.id === teacherId
  const deny = () => notice('Раздел доступен только преподавателю.')
  async function reload() {
    if (stopped) return
    if (!canView()) return deny()
    notice('Загружаем список…')
    let model
    try {
      const roster = await ctx.api('/roster')
      if (stopped) return
      if (!canView()) return deny()
      model = indexRoster(roster)
    } catch (error) {
      if (stopped) return
      if (!canView() || [401, 403].includes(error?.status)) return deny()
      return notice('Не удалось получить список назначений.', button('Повторить', reload))
    }
    if (!model.pupils.length || !model.tasks.length) {
      const pupils = model.pupils.length > 0
      return notice(pupils ? 'Пока нет назначений. Выдайте первую задачу.' : 'Список пуст. Сначала добавьте ученика.',
        button(pupils ? 'Открыть выдачу' : 'К списку учеников', () => ctx.go('teacher'), 'primary'), button('Обновить', reload))
    }
    panel(root, model, state, reload, slug => ctx.go(slug))
  }
  await reload()
  return cleanup
}
