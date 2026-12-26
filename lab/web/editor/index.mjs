import { editModel, hasKey, keySummary, kindOf, kinds, nextLayout, questionSignature, searchBank, toTask } from './tasks.mjs'
import { createForm, renderPreview } from './form.mjs'
import { createBulk } from './bulk.mjs'
import { button, el, iconButton, identify, liveNotice, select } from './ui.mjs'

const isPublished = item => item.published === item.version
const revision = item => ({ id: item.id, version: item.version })
const versionLabel = item => (isPublished(item) ? 'Опубликовано' : 'Черновик') + ' · ' + item.version
const teacher = ctx => ctx.user?.role === 'teacher' && !ctx.signal?.aborted

export async function mount(root, ctx) {
  if (ctx.signal?.aborted) return
  if (!teacher(ctx)) {
    root.replaceChildren(el('p', 'ed-note', 'Банк задач доступен только преподавателю.'))
    return
  }

  const userId = ctx.user.id
  let disposed = false, busy = false, importing = false, split = false, showBank = false
  let items = [], current = null, model, form, baseline, dirty, conflict, unconfirmed
  let limit = 40, writing = false, previousQuestion, hadKey, reviewKey
  const screen = el('fieldset', 'ed-shell')
  const status = liveNotice('status')
  const warning = liveNotice()
  const prompt = liveNotice()
  prompt.classList.add('ed-confirm')
  const bankWarning = liveNotice()
  const search = identify(el('input'), 'Поиск по банку задач')
  search.type = 'search'
  search.placeholder = 'Название, тема или №'
  search.autocomplete = 'off'
  search.addEventListener('input', filterBank)
  const filters = identify(select([['all', 'Все задачи'], ['draft', 'Черновики'], ['published', 'Опубликованные']],
    'all', filterBank), 'Статус задачи')
  const count = el('span', 'ed-count')
  count.setAttribute('aria-live', 'polite')
  const list = el('div', 'ed-list')
  const bank = identify(el('aside', 'ed-card ed-bank',
    el('div', 'ed-line ed-between', el('h3', '', 'Задачи ', count), iconButton('Обновить банк', 'reload', () => reload())),
    search, filters, list), 'Банк задач')
  const panel = el('section', 'ed-card ed-edit')
  const heading = el('div', 'ed-line ed-between')
  const state = el('p', 'ed-note')
  const preview = identify(el('aside', 'ed-card ed-preview'), 'Предпросмотр для ученика')
  preview.tabIndex = -1
  const openBank = button('Банк', () => {
    showBank = !showBank
    layout()
    if (showBank) search.focus()
  }, 'ed-bank-toggle', 'bank')
  const one = button('Компактно', () => mode(false), '', 'form')
  const two = button('С предпросмотром', () => mode(true), '', 'split')
  const variants = identify(el('div', 'ed-switch', one, two), 'Вид редактора')
  variants.setAttribute('role', 'group')
  const toggleImport = button('Импорт', () => {
    importing = !importing
    showBank = false
    layout()
    if (importing) bulk.area.focus()
  }, '', 'import')
  const newTask = button('Новая задача', () => guard(() => start()), '', 'add')
  const toolbar = el('div', 'ed-line ed-between', el('div', 'ed-line', newTask, openBank, toggleImport), variants)
  const save = button('Сохранить черновик', () => saveDraft(false), 'primary')
  const next = button('Сохранить и ещё', () => saveDraft(true))
  const publish = button('Опубликовать', publishTask)
  const jump = button('К виду ученика', () => preview.focus(), 'ed-link ed-jump')
  const bulk = createBulk({ request, onImported: upsert, checkBank, openItem, readBank: () => items })
  const body = el('div', 'ed-body', bank, panel, preview, bulk.node)
  screen.append(toolbar, status, bankWarning, prompt, body)
  root.replaceChildren(screen)
  const view = root.ownerDocument.defaultView
  function beforeUnload(event) {
    if (dirty || bulk.hasInput() || writing) {
      event.preventDefault()
      event.returnValue = true
    }
  }
  function cleanup() {
    if (disposed) return
    disposed = true
    view?.removeEventListener('beforeunload', beforeUnload)
    ctx.signal?.removeEventListener('abort', cleanup)
    screen.remove()
  }
  ctx.signal?.addEventListener('abort', cleanup, { once: true })
  view?.addEventListener('beforeunload', beforeUnload)

  async function request(path, payload, success, failure) {
    if (disposed || busy) return
    if (!teacher(ctx) || ctx.user.id !== userId) return cleanup()
    busy = true
    writing = !!payload
    screen.disabled = true
    screen.setAttribute('aria-busy', 'true')
    status.textContent = payload ? 'Сохраняем…' : 'Загружаем банк…'
    let result, error
    try {
      result = payload ? await ctx.api(path, payload) : await ctx.api(path)
    } catch (reason) {
      error = reason || new Error('Не удалось получить ответ.')
    }
    if (disposed || !teacher(ctx) || ctx.user.id !== userId) return cleanup()
    busy = false
    writing = false
    screen.disabled = false
    screen.removeAttribute('aria-busy')
    status.replaceChildren()
    if (error) failure(error)
    else success(result)
  }

  function mode(value) {
    split = value
    showBank = false
    layout()
  }
  function layout() {
    prompt.replaceChildren()
    body.classList.toggle('ed-split', split && !importing)
    body.classList.toggle('ed-import', importing)
    body.classList.toggle('ed-open', showBank)
    screen.classList.toggle('ed-compact', !split && !importing)
    one.setAttribute('aria-pressed', String(!split))
    two.setAttribute('aria-pressed', String(split))
    openBank.setAttribute('aria-expanded', String(showBank))
    toggleImport.setAttribute('aria-pressed', String(importing))
    toggleImport.lastChild.textContent = importing ? 'К задаче' : 'Импорт'
    variants.hidden = importing
    panel.hidden = importing
    preview.hidden = importing || !split
    jump.hidden = preview.hidden
    bulk.node.hidden = !importing
    if (!preview.hidden) renderPreview(preview, model)
  }

  function filterBank() {
    limit = 40
    list.scrollTop = 0
    drawBank()
  }
  function drawBank() {
    const matches = searchBank(items, search.value, filters.value)
    count.textContent = matches.length === items.length ? String(items.length) : matches.length + ' из ' + items.length
    list.replaceChildren()
    for (const item of matches.slice(0, limit)) {
      const row = button(item.task.title, () => openItem(item), 'ed-item')
      row.replaceChildren(el('span', 'ed-small', '№' + item.id + ' · ' + item.task.topic),
        el('strong', '', item.task.title), el('span', 'ed-small',
          el('span', isPublished(item) ? 'ed-published' : 'ed-draft', versionLabel(item)),
          ' · Ур. ' + item.task.level))
      row.title = kinds[kindOf(item.task)] + ' · ' + item.task.text
      if (item.id === current?.id) row.setAttribute('aria-current', 'true')
      list.append(row)
    }
    if (!matches.length) {
      list.append(el('p', 'ed-note', items.length ? 'Ничего не найдено.' : 'Сохраните первый черновик.'))
      if (items.length) list.append(button('Сбросить фильтры', clearSearch, 'ed-link'))
    }
    if (matches.length > limit) list.append(button('Показать ещё', () => { limit += 40; drawBank() }, 'ed-link'))
  }
  function clearSearch() {
    search.value = ''
    filters.value = 'all'
    filterBank()
  }
  function upsert(added) {
    const ids = new Set(added.map(item => item.id))
    // An import receipt may predate a later bank refresh.
    const known = new Map(items.map(item => [item.id, item]))
    const latest = added.map(item => {
      const old = known.get(item.id)
      return old && (old.version > item.version ||
        old.version === item.version && isPublished(old)) ? old : item
    })
    items = [...latest, ...items.filter(item => !ids.has(item.id))]
    form.setTopics(items)
    clearSearch()
  }
  function reload(replace = false) {
    bankWarning.replaceChildren()
    return request('/bank', undefined, result => {
      items = result.items
      form.setTopics(items)
      drawBank()
      const latest = current && items.find(item => item.id === current.id)
      if (replace && latest) return start(latest)
      if (current && (!latest || latest.version !== current.version || latest.published !== current.published)) {
        showConflict()
      }
      if (unconfirmed) {
        warning.replaceChildren('Проверьте список. Если черновика нет, разрешите повторное сохранение.',
          button('Разрешить повтор', () => {
            unconfirmed = false
            warning.replaceChildren()
            updateState()
          }))
      }
    }, err => bankWarning.replaceChildren('Банк не обновлён. ' + err.message,
      button('Повторить загрузку', () => reload())))
  }
  function checkBank() {
    showBank = true
    layout()
    clearSearch()
    reload()
    bank.scrollIntoView({ block: 'nearest' })
  }

  function confirmAction(message, label, action) {
    const cancel = button('Отмена', () => prompt.replaceChildren())
    prompt.replaceChildren(message, el('div', 'ed-line',
      button(label, () => { prompt.replaceChildren(); action() }), cancel))
    cancel.focus()
  }
  function guard(action) {
    if (dirty) confirmAction('Есть несохранённые правки. Отказаться от них?', 'Отказаться от правок', action)
    else action()
  }
  function openItem(item) {
    const latest = items.find(row => row.id === item.id) ?? item
    if (current?.id === latest.id && current.version === latest.version && !conflict) {
      importing = showBank = false
      layout()
      form.title.focus()
    } else guard(() => start(latest))
  }
  function updateState() {
    save.disabled = next.disabled = conflict || unconfirmed || (!!current && !dirty)
    publish.disabled = !current || dirty || conflict || isPublished(current)
    state.textContent = dirty && current && isPublished(current)
      ? 'Правки не сохранены. Сохранение приостановит выдачу до публикации новой версии. Выданные копии не изменятся.'
      : dirty ? 'Правки не сохранены. Сначала сохраните черновик.'
      : !current ? 'Ctrl + Enter — сохранить черновик. Публикация отдельно.'
      : isPublished(current) ? 'Опубликована версия ' + current.version + '. Правки создадут новую версию.'
      : 'Черновик версии ' + current.version + (current.published ? ' · Опубликована версия ' + current.published : '') +
        '. Для новой выдачи опубликуйте черновик.'
  }
  function change() {
    const signature = questionSignature(model)
    if (hadKey && previousQuestion !== signature) reviewKey = true
    previousQuestion = signature
    hadKey = hasKey(model)
    dirty = JSON.stringify(model) !== baseline
    if (!conflict && !unconfirmed) warning.replaceChildren()
    prompt.replaceChildren()
    updateState()
    if (!preview.hidden) renderPreview(preview, model)
  }
  function start(item = null, seed = {}, copy = false, focus = true) {
    current = item
    model = copy ? structuredClone(seed) : editModel(item?.task ?? seed)
    previousQuestion = questionSignature(model)
    hadKey = hasKey(model)
    reviewKey = copy
    baseline = copy ? null : JSON.stringify(model)
    dirty = copy
    importing = showBank = conflict = unconfirmed = false
    warning.replaceChildren()
    const title = item ? 'Задача №' + item.id : copy ? 'Копия задачи' : 'Новая задача'
    heading.replaceChildren(el('h3', '', title), item ? button('Создать копию', duplicate, 'ed-link', 'copy') : jump)
    form = createForm(model, change, () => saveDraft(false))
    form.setTopics(items)
    form.actions.append(save, next, publish)
    if (item) form.actions.append(jump)
    panel.replaceChildren(heading, warning, form.form, state)
    layout()
    drawBank()
    updateState()
    if (focus) form.title.focus()
    if (copy) form.title.select()
  }
  function duplicate() {
    start(null, model, true)
  }
  function showConflict() {
    conflict = true
    updateState()
    warning.replaceChildren('Версия изменилась. Ваши правки остались в форме. Создайте копию или загрузите текущую версию.',
      el('div', 'ed-line', button('Загрузить актуальную', () => guard(() => reload(true))), button('Сделать копию', duplicate)))
    warning.scrollIntoView({ block: 'nearest' })
  }
  function failed(err) {
    if (current && err.status === 409) return showConflict()
    if (!current && (!err.status || err.status >= 500 || err.status === 408)) {
      unconfirmed = true
      updateState()
      warning.replaceChildren('Создание не подтверждено. Перед повтором проверьте банк, чтобы избежать копии.',
        button('Сверить с банком', checkBank))
    } else {
      warning.replaceChildren('Нет подтверждения сохранения. ' + err.message, button('Обновить банк', checkBank))
    }
    warning.scrollIntoView({ block: 'nearest' })
  }
  function saveDraft(more) {
    if (save.disabled || busy || importing) return
    let task
    try { task = toTask(model) } catch (reason) { form.showError(reason); return }
    const payload = current ? { task, ...revision(current) } : { task }
    const commit = () => request('/draft', payload, item => {
      upsert([item])
      if (more) start(null, nextLayout(item.task))
      else start(item, {}, false, false)
      ctx.toast('Черновик №' + item.id + ' сохранён · Версия ' + item.version)
    }, failed)
    if (reviewKey) {
      confirmAction('Проверьте ответ и единицы для задачи «' + task.title + '». Ответ — ' + keySummary(task),
        'Ответ верный, сохранить', commit)
    } else commit()
  }
  function publishTask() {
    if (publish.disabled || busy) return
    const ref = revision(current)
    confirmAction('Опубликовать «' + current.task.title + '», версию ' + ref.version + '? Ранее выданные задачи не изменятся.',
      'Подтвердить публикацию', () => {
        if (publish.disabled || current.id !== ref.id || current.version !== ref.version) return
        request('/publish', ref, item => {
          upsert([item])
          start(item, {}, false, false)
          ctx.toast('Задача №' + item.id + ' опубликована · Версия ' + item.version)
        }, failed)
      })
  }

  start(null, {}, false, false)
  await reload()
  return cleanup
}
