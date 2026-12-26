import { isAssignment, repairs, weekView, queueView, total, dayMax, toggleDone } from './plan.mjs'
import { el, button, named, pressed, minutes, meter, field, icon, weekdays, dayName, full, brief, range, toolNames } from './ui.mjs'

function sessionRow(view, item, over = false, queue = false) {
  const { today, pending, edit, commit, hasTool, go } = view
  const assignment = isAssignment(item)
  const { title, topic } = assignment ? pending.get(item.id) : item
  const tool = assignment ? 'student' : item.tool
  const row = el('li', 'pl-row' + (item.done ? ' is-done' : ''))
  const check = button('', () => {
    commit(() => toggleDone(item, today), item.done ? 'Занятие возвращено в план' : 'Занятие отмечено за сегодня', 'done-' + item.id)
  }, 'pl-done', 'tick', 'done-' + item.id)
  named(pressed(check, item.done), (item.done ? 'Вернуть в план' : 'Завершить занятие') + ' · ' + title)
  const detail = el('div', 'pl-meta')
  if (over) detail.append(el('span', 'pl-danger', 'Сверх лимита'))
  if (item.from && !item.done) detail.append(el('span', 'pl-carry', 'Перенос с ' + brief(item.from)))
  if (queue && !item.done) detail.append(el('span', '', brief(item.date)))
  if (!queue && item.done) detail.append(el('span', '', brief(item.done)))
  detail.append(el('span', '', assignment ? topic + ' · №' + item.id.slice(1) : 'Своя цель'))
  if (item.done && assignment) detail.append(el('span', 'pl-carry', 'Задача ещё не решена'))
  const text = el('div', 'pl-copy', el('strong', '', title), detail)
  row.append(check, text)
  const actions = el('div', 'pl-actions')
  if (tool && hasTool(tool)) {
    const link = button(toolNames[tool], () => go(tool), 'pl-link')
    link.append(icon('open'))
    actions.append(named(link, toolNames[tool] + ' · ' + title))
  }
  if (!item.done) {
    const star = button('', () => {
      commit(() => { item.important = !item.important }, item.important ? 'Приоритет снят' : 'В первую очередь', 'star-' + item.id)
    }, 'pl-icon pl-star', 'star', 'star-' + item.id)
    actions.append(named(pressed(star, item.important), 'В первую очередь · ' + title))
    const move = button(item.minutes + ' мин', () => edit(item), 'pl-edit', '', 'edit-' + item.id)
    move.append(icon('edit'))
    actions.append(named(move, 'Перенести или изменить · ' + title + ' · ' + item.minutes + ' мин'))
  } else actions.append(el('span', 'pl-duration', item.minutes + ' мин'))
  row.append(actions)
  return row
}

function group(view, label, items, options = {}) {
  const head = el('div', 'pl-between pl-group-head',
    el('h3', '', label), el('span', '', total(items) + ' мин'))
  const list = el('ul', 'pl-list')
  for (const item of items) list.append(sessionRow(view, item, options.over?.includes(item), options.queue))
  return el('section', 'pl-group', head, list)
}

function empty(view, allDone = false) {
  return el('div', 'pl-empty',
    el('h3', '', allDone ? 'Все занятия на неделе отмечены' : view.next ? 'На следующей неделе пока нет занятий' : 'На этой неделе пока нет занятий'),
    el('p', 'pl-note', allDone ? 'Можно повторить формулы или запланировать новую цель.'
      : 'Добавьте цель, например разобрать график движения. Новые задания появятся в плане после обновления.'),
    button('Добавить цель', () => view.edit(), 'pl-link', 'plus'))
}

function warning(text, action, hint = '') {
  const body = el('div', 'pl-warning', el('div', '', el('strong', '', text), hint ? el('p', '', hint) : ''))
  if (action) body.append(action)
  return body
}

function dayCard(info, index, view) {
  const { day, budget, used, spent, excess } = info
  const past = day < view.today, current = day === view.today
  const cls = 'pl-day' + (current ? ' is-today' : past ? ' is-past' : '') + (excess ? ' is-over' : '')
  const card = past ? el('div', cls) : button('', () => view.editTime(day), cls)
  const caption = dayName(day, view.today) + ', ' + full(day)
  const label = caption + ' · ' + used + ' из ' + budget + ' мин'
  named(card, past ? label : 'Изменить время · ' + label)
  if (current) card.setAttribute('aria-current', 'date')
  card.append(el('span', 'pl-date', weekdays[index], el('b', '', day.slice(-2))),
    meter(used, budget, spent),
    el('span', 'pl-ratio', el('b', '', String(used)), ' / ', String(budget)))
  return card
}

const plurals = new Intl.PluralRules('ru-RU')
function sessions(count) {
  const form = plurals.select(count)
  return count + ' ' + (form === 'one' ? 'занятие' : form === 'few' ? 'занятия' : 'занятий')
}

function weeklyAlert(view, week) {
  const { plan, today, days, commit } = view
  const crowded = week.filter(d => d.excess && d.day >= today)
  if (!crowded.length) return null
  const extra = crowded.reduce((sum, d) => sum + d.excess, 0)
  const moves = repairs(plan, today, days)
  const later = [...moves.values()].filter(d => d > days[6]).length
  const display = crowded.map(d => brief(d.day)).join(', ')
  const title = 'Не хватает ' + extra + ' мин · ' + display
  const longest = Math.max(0, ...crowded.flatMap(d => d.outside.map(i => i.minutes)))
  const gap = longest > Math.max(...week.filter(d => d.day >= today).map(d => d.budget))
    ? 'На этой неделе нет окна на ' + longest + ' мин подряд. ' : ''
  if (moves.size) {
    const hint = gap + (later === moves.size ? 'Есть место на следующей неделе.'
      : later ? 'На этой неделе поместится ещё ' + (moves.size - later) + ', на следующей — ' + later + '.'
        : 'Есть свободное время в другие дни этой недели.')
    const action = button('Перенести ' + sessions(moves.size), () => {
      commit(() => {
        for (const item of plan.items) if (moves.has(item.id)) item.date = moves.get(item.id)
      }, 'Перенесено занятий — ' + moves.size, 'undo')
    }, 'pl-repair')
    return warning(title, action, hint)
  }
  const canExtend = crowded.every(d => d.used <= dayMax)
  const action = canExtend ? button('Добавить ' + extra + ' мин', () => {
    commit(() => { for (const d of crowded) plan.limits[d.day] = d.used }, 'Время увеличено', 'undo')
  }, 'pl-repair') : null
  return warning(title, action, gap + 'Свободного дня для переноса нет. Сократите занятие или измените доступное время.')
}

export function dayView(view) {
  const { plan, today, days, next, changeWeek, editTime } = view
  const week = weekView(plan, days)
  const panel = el('section', 'pl-panel')
  const done = week.flatMap(d => d.done)
  const count = week.reduce((sum, d) => sum + d.inside.length + d.outside.length, done.length)
  const title = el('div', '', el('h2', '', range(days)),
    el('p', 'pl-note', (next ? 'Следующая неделя' : 'Эта неделя') + ' · Занятий отмечено ' + done.length + ' из ' + count))
  const nav = button(next ? 'Эта неделя' : 'Следующая неделя', changeWeek, 'pl-next', next ? 'back' : '', 'week')
  if (!next) nav.append(icon('next'))
  panel.append(el('div', 'pl-between', title, nav))
  const strip = el('div', 'pl-week' + (week.some(d => Math.max(d.used, d.budget) >= 1000) ? ' pl-wide' : ''))
  week.forEach((info, index) => strip.append(dayCard(info, index, view)))
  const limits = button('Настроить время', () => editTime(), 'pl-link', 'time', 'limits')
  panel.append(strip, el('div', 'pl-between pl-legend', el('span', '', 'В плане / доступно, мин'), limits))
  const alert = weeklyAlert(view, week)
  if (alert) panel.append(alert)
  const section = el('div', '', panel)
  if (!count) section.append(empty(view))
  for (const d of week) {
    const active = [...d.inside, ...d.outside]
    if (active.length) section.append(group(view, dayName(d.day, today) + ', ' + full(d.day), active, { over: d.outside }))
  }
  if (count > 0 && count === done.length) section.append(empty(view, true))
  if (done.length) section.append(group(view, 'Завершённые занятия', done))
  return section
}

export function timeView(view) {
  const { today, plan, commit } = view
  const { inside, outside, done, budget, spent, left, reserved } = queueView(plan, today)
  const picked = total(inside)
  const panel = el('section', 'pl-panel')
  const title = el('div', '', el('h2', '', 'Сегодня, ' + full(today)),
    el('p', 'pl-note', 'Занятия до воскресенья по приоритету и дате. Время на сегодня включает уже завершённые занятия.'))
  const input = minutes(budget)
  input.dataset.control = 'budget'
  const apply = button('Применить', null, 'primary')
  apply.type = 'submit'
  const form = el('form', 'pl-budget', field('Минут на сегодня', input), apply)
  const setBudget = (value, focus = 'budget') => commit(() => { plan.limits[today] = value }, 'Время на сегодня обновлено', focus)
  form.addEventListener('submit', event => { event.preventDefault(); setBudget(input.valueAsNumber) })
  const presets = el('div', 'pl-presets')
  for (const n of [5, 10, 15, 30]) {
    const key = 'preset-' + n
    presets.append(pressed(button(n + ' мин', () => setBudget(n, key), '', '', key), n === budget))
  }
  const stats = el('div', 'pl-stats',
    el('span', '', 'Завершено ', el('b', '', spent + ' мин')),
    el('span', '', 'В очереди ', el('b', '', picked + ' мин')),
    el('span', '', 'Свободно ', el('b', '', left + ' мин')))
  panel.append(el('div', 'pl-between pl-queue-head', title, form), presets, meter(spent + picked, budget, spent), stats)
  if (reserved.length) panel.append(el('p', 'pl-note pl-reserve',
    'В начале очереди — задачи, для которых до воскресенья больше нет подходящего окна.'))
  if (spent > budget) {
    const action = spent <= dayMax ? button('Учесть ' + spent + ' мин', () => setBudget(spent), 'pl-repair') : null
    panel.append(warning('Завершённые занятия уже превышают лимит на ' + (spent - budget) + ' мин.', action))
  } else if (outside.length) {
    const need = outside[0].minutes - left
    const action = budget + need <= dayMax ? button('Добавить ' + need + ' мин', () => setBudget(budget + need), 'pl-repair') : null
    panel.append(warning('Вне очереди — ' + outside.length, action,
      'Для первого занятия в списке «На потом» нужно ещё ' + need + ' мин. Даты в плане не изменились.'))
  }
  const section = el('div', '', panel)
  if (!inside.length && !outside.length) section.append(empty(view, plan.items.some(item => view.days.includes(item.done))))
  if (inside.length) section.append(group(view, 'Можно успеть сегодня', inside, { queue: true }))
  if (outside.length) section.append(group(view, 'На потом', outside, { queue: true }))
  if (done.length) section.append(group(view, 'Завершено сегодня', done))
  return section
}
