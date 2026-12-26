import { isAssignment, sessionDefault, weekView, weekOf, shift, nextGoalId, tools } from './plan.mjs'
import { el, button, field, minutes, named, dayName, brief, toolNames, range } from './ui.mjs'

function modal(root, label, primary, apply) {
  const dialog = el('dialog', 'pl-dialog')
  dialog.setAttribute('aria-label', label)
  const close = () => { dialog.close(); dialog.remove() }
  const heading = el('div', 'pl-between', el('h2', '', label),
    named(button('', close, 'pl-icon', 'close'), 'Закрыть'))
  const body = el('div', 'pl-stack')
  const submit = button(primary, null, 'primary')
  submit.type = 'submit'
  const footer = el('div', 'pl-footer', button('Отмена', close), submit)
  const form = el('form', 'pl-stack', heading, body, footer)
  form.addEventListener('submit', event => {
    event.preventDefault()
    close()
    apply()
  })
  dialog.addEventListener('cancel', () => dialog.remove())
  dialog.append(form)
  root.append(dialog)
  return { body, footer, close, show(input) { dialog.showModal(); input.focus() } }
}

export function editLimits(root, plan, today, days, focus, commit) {
  const inputs = new Map()
  const box = modal(root, 'Время на занятия', 'Сохранить', () => {
    commit(() => {
      for (const [day, input] of inputs) plan.limits[day] = input.valueAsNumber
    }, 'Время обновлено', 'limits')
  })
  const group = el('div', 'pl-limits')
  for (const info of weekView(plan, days)) {
    if (info.day < today) continue
    const input = minutes(info.budget)
    inputs.set(info.day, input)
    const label = field(dayName(info.day, today) + ', ' + brief(info.day), input)
    label.append(el('small', '', 'В плане ' + info.used + ' мин'))
    group.append(label)
  }
  box.body.append(el('p', 'pl-note', range(days) + ' · Минуты на каждый день, включая уже потраченные. Для выходного укажите 0.'), group)
  box.show(inputs.get(focus) || inputs.values().next().value)
}

export function editSession({ root, plan, pending, today, initialDay, item, hasTool, commit }) {
  const assignment = item && isAssignment(item)
  const title = el('input')
  title.type = 'text'
  title.maxLength = 120
  title.value = item?.title || ''
  title.required = true
  title.placeholder = 'Например, построить график скорости'
  title.addEventListener('input', () => {
    title.setCustomValidity(title.value.trim() ? '' : 'Введите цель занятия.')
  })
  const duration = minutes(item?.minutes ?? sessionDefault, 1)
  const priority = el('input')
  priority.type = 'checkbox'
  priority.checked = Boolean(item?.important)
  const target = el('select')
  for (const slug of ['', ...tools.filter(t => hasTool(t) || t === item?.tool)]) {
    const option = el('option', '', toolNames[slug] || 'Без ссылки')
    option.value = slug
    target.append(option)
  }
  target.value = item?.tool || ''
  const date = el('select')
  const current = weekOf(today)
  const dates = [...current.filter(d => d >= today), ...weekOf(shift(current[6], 1))]
  const choices = weekView(plan, dates)
  for (const info of choices) {
    const option = el('option', '', dayName(info.day, today) + ', ' + brief(info.day))
    option.value = info.day
    date.append(option)
  }
  date.value = item?.date || initialDay
  const hint = el('p', 'pl-note')
  hint.setAttribute('role', 'status')
  function checkTime() {
    const info = choices.find(d => d.day === date.value)
    const free = info.budget - info.used + (item?.date === info.day ? item.minutes : 0)
    const left = free - duration.valueAsNumber
    hint.textContent = !duration.validity.valid ? 'Укажите длительность от 1 до 1440 минут.'
      : left < 0 ? 'Не хватает ' + (-left) + ' мин. Выберите другой день или измените план позже.'
        : 'После занятия останется ' + left + ' мин.'
    hint.classList.toggle('pl-danger', left < 0)
  }
  date.addEventListener('change', checkTime)
  duration.addEventListener('input', checkTime)
  checkTime()

  const box = modal(root, item ? 'Изменить занятие' : 'Своя цель', item ? 'Сохранить' : 'Добавить', () => {
    const goal = item || { id: nextGoalId(plan) }
    const message = item ? (item.date === date.value ? 'Занятие обновлено' : 'Перенесено на ' + brief(date.value)) : 'Цель добавлена'
    commit(() => {
      if (!item) plan.items.push(goal)
      if (goal.date !== date.value) delete goal.from
      goal.date = date.value
      goal.minutes = duration.valueAsNumber
      goal.important = priority.checked
      if (!assignment) {
        goal.title = title.value.trim()
        goal.tool = target.value
      }
    }, message, 'edit-' + goal.id, date.value)
  })
  box.body.append(assignment ? el('strong', '', pending.get(item.id).title) : field('Что сделать', title),
    el('div', 'pl-pair', field('День занятия', date), field('Минуты', duration)), hint)
  if (!assignment) box.body.append(field('Открывать раздел', target))
  box.body.append(el('label', 'pl-check', priority, 'В первую очередь'))
  if (item && !assignment) {
    box.footer.prepend(button('Удалить цель', () => {
      box.close()
      commit(() => { plan.items = plan.items.filter(i => i.id !== item.id) }, 'Цель удалена', 'undo')
    }, 'pl-delete'))
  }
  box.show(item ? date : title)
}
