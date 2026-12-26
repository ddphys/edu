function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}

function button(label, cls) {
  const b = el('button', cls, label)
  b.type = 'button'
  return b
}

function field(type, label) {
  const input = el('input')
  input.type = type
  input.setAttribute('aria-label', label)
  return input
}

function integer(label, value, min, max) {
  const input = field('number', label)
  Object.assign(input, { min, max, value, step: 1, inputMode: 'numeric' })
  return input
}

const labeled = (label, control) => el('label', 'g-field', label, control)
const pad = n => String(n).padStart(2, '0')

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  if (ctx.user?.role !== 'teacher') {
    root.textContent = 'Раздел доступен только преподавателю.'
    return
  }
  const viewer = ctx.user.id
  const events = new AbortController()
  const active = () => !events.signal.aborted && !ctx.signal.aborted &&
    ctx.user?.role === 'teacher' && ctx.user.id === viewer
  const { templates, makePool, batch, signature, maxSeed, maxCount } = await import('./catalog.mjs')
  if (!active()) return
  const on = (target, name, fn) => target.addEventListener(name, fn, { signal: events.signal })

  const template = el('select')
  for (const { id, name } of templates) {
    const option = el('option', '', name)
    option.value = id
    template.append(option)
  }
  template.value = templates[0].id
  const direct = button('Прямой расчёт')
  const convert = button('Перевод единиц')
  const modes = el('div', 'g-modes', direct, convert)
  modes.setAttribute('role', 'group')
  modes.setAttribute('aria-label', 'Диапазон данных')
  const count = integer('Задач в наборе', 6, 1, maxCount)
  const seed = integer('Код набора', 2026, 0, maxSeed)
  const next = button('Другой код', 'g-next')
  const ranges = el('div', 'g-ranges')
  const validation = el('p', 'g-invalid')
  validation.setAttribute('role', 'alert')
  const config = el('div', 'g-config',
    el('div', 'g-fields', labeled('Шаблон', template),
      el('div', 'g-field', 'Данные', modes), labeled('Задач', count), labeled('Код набора', seed), next),
    ranges, el('p', 'g-hint', 'Тот же код при тех же настройках повторит набор. Смена данных или кода сбросит выбор.'),
    validation)

  const all = field('checkbox', 'Выбрать все новые задачи')
  const list = el('div', 'g-list')
  const tally = el('span', 'g-tally')
  tally.setAttribute('aria-live', 'polite')
  const save = button('Сохранить в черновики', 'primary')
  const reload = button('Сверить с банком')
  const feedback = el('p', 'g-status')
  feedback.setAttribute('role', 'status')
  const actions = el('div', 'g-actions', el('div', '', tally,
    el('p', 'g-hint', 'Черновики видны только преподавателю.')), save)
  const preview = el('article', 'g-preview')
  preview.setAttribute('aria-live', 'polite')
  const workspace = el('div', 'g-workspace',
    el('div', 'g-options', el('div', 'g-head', el('label', '', all, 'Все новые'), 'Ответ'), list), preview)
  const panel = el('div', 'g-workshop', config, actions, el('div', 'g-notice', feedback, reload), workspace)
  root.replaceChildren(panel)

  let pool, rows = [], entries = [], current = 0, conversion = false
  let busy = false, verified = false, pending = null, bank = new Set()
  const selected = new Set()

  function cleanup() {
    events.abort()
    panel.remove()
    pending = null
    bank.clear()
    selected.clear()
  }
  on(ctx.signal, 'abort', cleanup)

  function message(text = '', error = false) {
    feedback.textContent = text
    feedback.classList.toggle('g-error', error)
  }

  function sync() {
    const locked = busy || !!pending
    for (const control of [template, direct, convert, seed, count, next]) control.disabled = locked
    let available = 0
    entries.forEach(({ box, view, flag }, i) => {
      const key = rows[i].key
      const exists = bank.has(key)
      if (!exists) available++
      box.disabled = locked || exists
      box.checked = selected.has(key)
      view.setAttribute('aria-pressed', String(current === i))
      flag.hidden = !exists
    })
    all.disabled = locked || !available
    all.checked = available > 0 && selected.size === available
    all.indeterminate = selected.size > 0 && !all.checked
    tally.textContent = `Выбрано ${selected.size} из ${rows.length}` +
      (available === rows.length ? '' : ` · В банке ${rows.length - available}`)
    save.disabled = busy || (!pending && (!verified || !selected.size))
    save.textContent = pending && !busy ? 'Повторить сохранение' : 'Сохранить в черновики'
    reload.hidden = busy || verified
    reload.disabled = busy
  }

  function show(i) {
    current = i
    if (rows.length) {
      const { task, result } = rows[i]
      const hints = el('ol')
      for (const hint of task.hints) hints.append(el('li', '', hint))
      preview.replaceChildren(
        el('div', 'g-caption', el('h2', '', `Вариант ${pad(i + 1)}`), el('span', '', `Уровень ${task.level} из 5`)),
        el('p', 'g-question', task.text),
        el('div', 'g-answer', el('strong', '', `Ответ · ${result}`), el('span', '', 'Точное значение')),
        el('h3', '', 'Решение'), el('p', 'g-solution', task.solution),
        el('details', '', el('summary', '', `Подсказки для ученика · ${task.hints.length}`), hints))
    } else preview.replaceChildren()
    sync()
  }

  function generate(keep = false) {
    if (busy || pending) return
    const code = Number(seed.value)
    const size = Number(count.value)
    const badSeed = !/^\d{1,6}$/.test(seed.value) || code > maxSeed
    const badCount = !/^\d{1,3}$/.test(count.value) || size < 1 || size > maxCount
    seed.setAttribute('aria-invalid', String(badSeed))
    count.setAttribute('aria-invalid', String(badCount))
    validation.textContent = badSeed ? 'Код набора — от 1 до 6 цифр.' :
      badCount ? 'Укажите целое число задач от 1 до 100.' : ''
    if (verified) message()
    rows = badSeed || badCount ? [] : batch(pool, code, size)
    if (!keep) selected.clear()
    for (const key of selected) if (!rows.some(row => row.key === key)) selected.delete(key)
    workspace.hidden = !rows.length
    list.replaceChildren()
    entries = rows.map(({ givens, result }, i) => {
      const number = pad(i + 1)
      const box = field('checkbox', `Выбрать вариант ${number}`)
      const flag = el('small', 'g-exists', 'В банке')
      const view = button('', 'g-row-view')
      view.dataset.row = box.dataset.row = String(i)
      view.replaceChildren(el('span', 'g-number', number),
        el('span', 'g-data', givens.join(' · '), flag), el('strong', '', result))
      view.setAttribute('aria-label', `Открыть вариант ${number}. ${givens.join(', ')}. Ответ ${result}`)
      list.append(el('div', 'g-row', el('label', '', box), view))
      return { box, view, flag }
    })
    show(keep && current < rows.length ? current : 0)
  }

  function configure(mode) {
    if (busy || pending) return
    conversion = mode
    direct.setAttribute('aria-pressed', String(!mode))
    convert.setAttribute('aria-pressed', String(mode))
    pool = makePool(template.value, mode)
    ranges.replaceChildren(...pool.axes.map(axis => el('span', '', axis.name + ' ', el('b', '', axis.range))),
      el('span', '', `Всего сочетаний · ${pool.items.length}`))
    generate()
  }

  // Verify selected prompts immediately before a new write. A lost reply must
  // replay the exact request, even if the server already committed the drafts.
  async function transfer(write) {
    if (!active() || busy || (write && !pending && (!verified || !selected.size))) return
    busy = true
    sync()
    let skipped = 0
    let posting = false
    try {
      if (!write || !pending) {
        message('Проверяем совпадения в банке…')
        const { items } = await ctx.api('/bank')
        if (!active()) return
        bank = new Set(items.map(item => signature(item.task.text)))
        for (const key of bank) if (selected.delete(key)) skipped++
        verified = true
        pending = null
        if (!write || !selected.size) {
          message(skipped ? `Уже в банке · ${skipped}. Повторы не добавлены.` : '')
          return
        }
        const tasks = rows.filter(row => selected.has(row.key)).map(row => row.task)
        pending = { tasks, requestId: crypto.randomUUID() }
      }
      message('Сохраняем черновики…')
      posting = true
      const response = await ctx.api('/import', pending)
      if (!active()) return
      const keys = new Set(response.items.map(item => {
        if (item.published !== null) throw new Error('Unexpected import status')
        return signature(item.task.text)
      }))
      if (keys.size !== pending.tasks.length || pending.tasks.some(t => !keys.has(signature(t.text)))) {
        throw new Error('Incomplete receipt')
      }
      for (const key of keys) bank.add(key)
      selected.clear()
      pending = null
      verified = true
      message(`Сохранено черновиков · ${keys.size}.` + (skipped ? ` Пропущено повторов · ${skipped}.` : ''))
    } catch (error) {
      if (!active()) return
      if (error?.status === 401 || error?.status === 403) {
        cleanup()
        root.textContent = 'Нет доступа. Войдите как преподаватель.'
        return
      }
      verified = false
      if (posting && error?.status >= 400 && error.status < 500 && error.status !== 408) pending = null
      const detail = error?.status ? ' ' + error.message : ''
      if (pending) message('Сохранение не подтверждено. Повторите тот же запрос или сверьтесь с банком.' + detail, true)
      else message((posting ? 'Черновики не сохранены.' : 'Не удалось проверить банк. Сохранение приостановлено.') + detail, true)
    } finally {
      busy = false
      if (active()) sync()
    }
  }

  on(template, 'change', () => configure(conversion))
  on(direct, 'click', () => { if (conversion) configure(false) })
  on(convert, 'click', () => { if (!conversion) configure(true) })
  on(seed, 'input', () => generate())
  on(count, 'input', () => generate(true))
  on(next, 'click', () => {
    seed.value = String((Number(seed.value) + 1) % (maxSeed + 1))
    generate()
  })
  on(list, 'click', event => {
    const view = event.target.closest('button')
    if (view) show(Number(view.dataset.row))
  })
  on(list, 'change', event => {
    if (busy || pending) return
    const i = Number(event.target.dataset.row)
    const key = rows[i].key
    if (bank.has(key)) return
    if (event.target.checked) selected.add(key)
    else selected.delete(key)
    show(i)
  })
  on(all, 'change', () => {
    if (busy || pending) return
    selected.clear()
    if (all.checked) for (const { key } of rows) if (!bank.has(key)) selected.add(key)
    sync()
  })
  on(save, 'click', () => transfer(true))
  on(reload, 'click', () => transfer(false))
  configure(false)
  await transfer(false)
  return cleanup
}
