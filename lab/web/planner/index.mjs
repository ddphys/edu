import { localDay, pendingTasks, readPlan, reconcile, shift, weekOf, isAssignment } from './plan.mjs'
import { createWriter } from './writer.mjs'
import { el, button, named, pressed, icon, toolNames } from './ui.mjs'
import { editLimits, editSession } from './dialogs.mjs'
import { dayView, timeView } from './views.mjs'

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  if (ctx.user.role !== 'student') {
    root.textContent = 'План доступен в кабинете ученика.'
    return
  }
  let plan, pending, today, writer, last, timer, next = false, busy = false, disposed = false
  const loadNotice = el('div', 'pl-notice')
  const saveNotice = el('div', 'pl-notice')
  const saveState = el('span', 'pl-save')
  const surface = el('div')
  const live = el('div', 'pl-sr')
  for (const n of [saveState, live]) n.setAttribute('role', 'status')
  for (const n of [saveNotice, loadNotice]) n.setAttribute('role', 'alert')
  root.replaceChildren(loadNotice, saveNotice, surface, live)

  const active = () => !disposed && !ctx.signal.aborted
  const hasTool = slug => !ctx.sections || ctx.sections.some(section => section.slug === slug)
  const thisWeek = () => weekOf(today)
  const days = () => next ? weekOf(shift(today, 7)) : thisWeek()

  function report(status, error) {
    if (!active()) return
    saveNotice.replaceChildren()
    saveState.replaceChildren()
    if (status === 'saving') saveState.append('Сохраняем…')
    if (status === 'saved') saveState.append(icon('tick'), 'Сохранено')
    if (status !== 'failed') return
    saveState.append('Не сохранено')
    const conflict = error.status === 409
    const text = conflict ? 'Сохранённая версия изменилась в другом окне.'
      : error.status === 413 ? 'Места в плане не хватает. Удалите лишние цели и повторите.'
        : 'Не удалось сохранить план. Проверьте соединение и повторите.'
    saveNotice.append(el('div', '', el('strong', '', 'Изменения не сохранены. ' + text),
      el('p', '', 'Загрузка сохранённого плана заменит местные изменения.')))
    if (!conflict) saveNotice.append(button('Повторить сохранение', () => writer.retry()))
    saveNotice.append(button('Загрузить сохранённое', () => sync(true)))
    ctx.toast('План не сохранён. Проверьте сообщение над планом.')
  }

  async function go(slug) {
    if (!await writer.flush()) {
      if (active()) {
        saveNotice.querySelector('.pl-leave')?.remove()
        const leave = button('Открыть «' + toolNames[slug] + '» без сохранения', () => ctx.go(slug), 'pl-leave')
        saveNotice.append(leave)
        leave.focus()
      }
      return
    }
    if (active()) ctx.go(slug)
  }

  function commit(change, message, focus, destination) {
    if (!active() || busy) return
    last = { plan: structuredClone(plan), next, message }
    change()
    if (destination) {
      next = destination > thisWeek()[6]
      if (next) plan.mode = 'days'
    }
    writer.push(plan)
    render(focus)
    live.textContent = message
  }

  function undo() {
    plan = last.plan
    next = last.next
    last = null
    writer.push(plan)
    render(plan.mode)
    live.textContent = 'Последнее изменение отменено'
  }

  function changeMode(mode) {
    if (mode === plan.mode) return
    next = false
    plan.mode = mode
    last = null
    writer.push(plan)
    render(mode)
  }

  function render(focus) {
    const tabs = el('div', 'pl-tabs')
    tabs.setAttribute('role', 'group')
    tabs.setAttribute('aria-label', 'Вид плана')
    for (const [mode, title] of [['days', 'По дням'], ['time', 'По времени']]) {
      tabs.append(pressed(button(title, () => changeMode(mode), '', mode, mode), mode === plan.mode))
    }
    const edit = item => editSession({ root, plan, pending, today, item, hasTool, commit, initialDay: next ? days()[0] : today })
    const refresh = named(button('', () => sync(false), 'pl-icon', 'refresh', 'refresh'), 'Обновить задания')
    const toolbar = el('div', 'pl-toolbar', tabs, el('div', 'pl-tools',
      saveState, refresh, button('Своя цель', () => edit(), 'primary', 'plus', 'new')))
    const view = {
      plan, today, pending, next, days: days(), commit, go, hasTool, edit,
      editTime: day => editLimits(root, plan, today, days(), day, commit),
      changeWeek() { next = !next; render('week') }
    }
    const panel = plan.mode === 'days' ? dayView(view) : timeView(view)
    const result = [toolbar]
    if (last) {
      result.push(el('div', 'pl-undo', el('span', '', last.message), button('Отменить', undo, 'pl-link', 'back', 'undo')))
    }
    result.push(panel)
    const hasHomework = plan.items.some(isAssignment)
    const reminder = hasHomework
      ? 'Галочка завершает только занятие. Чтобы сдать задачу, откройте «Мои задания». Нерешённые задачи вернутся в план в понедельник.'
      : 'Новые задания добавятся в план автоматически при открытии или обновлении.'
    const shortcuts = el('div', 'pl-shortcuts')
    for (const slug of ['student', 'atlas', 'cards', 'graphs', 'units']) {
      if (hasTool(slug)) {
        const link = button(toolNames[slug], () => go(slug), 'pl-link')
        link.append(icon('open'))
        shortcuts.append(link)
      }
    }
    const help = el('div', 'pl-footnote')
    if (plan.items.length) help.append(el('p', 'pl-note', 'Время указано примерно. Нажмите на минуты, чтобы изменить длительность или день занятия.'))
    help.append(el('p', 'pl-note', reminder), shortcuts)
    result.push(help)
    surface.replaceChildren(...result)
    if (focus) {
      const target = Array.from(surface.querySelectorAll('[data-control]')).find(n => n.dataset.control === focus)
      const current = target || surface.querySelector('[aria-pressed="true"]')
      current?.focus()
    }
  }

  async function sync(reload) {
    if (!active() || busy) return
    busy = true
    surface.inert = true
    saveNotice.inert = true
    loadNotice.replaceChildren()
    if (!plan) surface.replaceChildren(el('p', 'pl-note', 'Загружаем занятия…'))
    else live.textContent = 'Обновляем план…'
    let failure = 'Не удалось обновить задания.'
    let loaded = false
    try {
      const study = pendingTasks(await ctx.api('/study'), ctx.user.id)
      if (!active()) return
      failure = 'Не удалось загрузить сохранённый план.'
      const source = reload ? readPlan(await ctx.load()) : plan
      if (!active()) return
      const now = localDay()
      const updated = reconcile(source, study, now)
      if (reload) {
        writer = createWriter(data => ctx.save(data), report)
        report('saved')
      }
      if (reload || today !== now) next = false
      today = now
      plan = updated
      pending = study
      last = null
      if (JSON.stringify(source) !== JSON.stringify(plan)) writer.push(plan)
      loaded = true
    } catch (error) {
      if (!active()) return
      const details = error?.status !== undefined ? ' ' + error.message : ''
      if (!plan) surface.replaceChildren()
      loadNotice.append(el('div', '', failure + details + (plan ? ' На экране прежний план.' : '')),
        button('Повторить загрузку', () => sync(reload)))
      if (!plan && hasTool('student')) loadNotice.append(button('Мои задания', () => ctx.go('student')))
    } finally {
      busy = false
      if (active()) {
        surface.inert = false
        saveNotice.inert = false
        if (loaded) {
          render(reload ? null : 'refresh')
          live.textContent = 'План обновлён'
        }
        scheduleCheck()
      }
    }
  }

  function scheduleCheck() {
    clearTimeout(timer)
    const midnight = new Date()
    midnight.setHours(24, 0, 0, 50)
    timer = setTimeout(checkDay, Math.max(1000, midnight.getTime() - Date.now()))
  }

  function checkDay() {
    if (!active() || busy || document.hidden) return
    if (plan && today !== localDay()) {
      if (root.querySelector('dialog[open]')) {
        clearTimeout(timer)
        timer = setTimeout(checkDay, 15000)
      } else sync(false)
    } else scheduleCheck()
  }

  function cleanup() {
    if (disposed) return
    disposed = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', checkDay)
    ctx.signal.removeEventListener('abort', cleanup)
    root.replaceChildren()
  }

  document.addEventListener('visibilitychange', checkDay)
  ctx.signal.addEventListener('abort', cleanup, { once: true })
  await sync(true)
  return cleanup
}
