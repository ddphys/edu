import { labels, resources } from './prompts.mjs'
import { byId, sizes, dimensions, findTasks, findSets, groups, presets, library, limit, titleLength } from './practice.mjs'

function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}
function button(text, action, cls = '', label = '') {
  const b = el('button', cls, text)
  b.type = 'button'
  b.dataset.action = action
  if (label) { b.setAttribute('aria-label', label); b.title = label }
  return b
}
function pressed(b, active) {
  b.setAttribute('aria-pressed', String(active))
  return b
}
function select(label, entries, key) {
  const node = el('select', 'cl-select')
  node.setAttribute('aria-label', label)
  node.dataset.key = key
  for (const [value, name] of entries) {
    const option = el('option', '', name)
    option.value = value
    node.append(option)
  }
  return node
}
function input(label, type, placeholder) {
  const node = el('input', 'cl-input')
  node.type = type
  node.placeholder = placeholder
  node.setAttribute('aria-label', label)
  return node
}
const muted = text => el('p', 'cl-note', text)
const amount = n => n + (n === 1 ? ' задача' : n >= 2 && n <= 4 ? ' задачи' : ' задач')
const number = i => el('span', 'cl-number', String(i + 1).padStart(2, '0'))
const fields = { topic: 'Все темы', level: 'Все уровни', skill: 'Все навыки' }

function description(t, omit) {
  const line = el('div', 'cl-meta')
  for (const key of dimensions) {
    if (key === omit) continue
    const part = el('span', '', labels[key][t[key]])
    if (key === 'level') {
      const meter = el('span', 'cl-meter', ...[1, 2, 3].map(i => el('i', i <= t.level ? 'cl-filled' : '')))
      meter.setAttribute('aria-hidden', 'true')
      part.prepend(meter)
    }
    line.append(part)
  }
  return line
}
function sheet(ids, name, solutions) {
  const out = el('section', 'cl-paper', el('h2', '', name.trim() || 'Практика по физике'),
    muted('Авторские задачи · ' + amount(ids.length)))
  const page = el('section', 'cl-answers', el('h2', '', 'Самопроверка'),
    muted(name.trim() || 'Практика по физике'))
  ids.forEach((id, i) => {
    const t = byId.get(id)
    const title = () => el('h3', '', number(i), t.title)
    out.append(el('article', '', title(), el('p', '', t.text), el('div', 'cl-lines')))
    if (solutions) page.append(el('article', '', title(), el('p', '', t.steps), el('strong', '', t.result)))
  })
  if (solutions) out.append(page)
  return out
}

function referenceList() {
  const box = el('div', 'cl-resources')
  for (const [name, detail, href] of resources) {
    const link = el('a', '', name, ' ↗')
    link.href = href
    link.rel = 'noopener noreferrer'
    link.referrerPolicy = 'no-referrer'
    link.target = '_blank'
    box.append(el('div', '', link, muted(detail)))
  }
  return el('section', 'cl-panel', el('h2', '', 'Материалы для повторения'),
    muted('Внешние ссылки откроются в новой вкладке. Для работы с подборками они не нужны.'), box)
}

export async function mount(root, ctx) {
  const store = library(ctx)
  const controller = new AbortController()
  const { signal } = controller
  const stop = () => controller.abort()
  if (ctx.signal.aborted) return stop
  ctx.signal.addEventListener('abort', stop, { once: true, signal })
  let ids = [], backup, auto = false, panel = '', reader = false, reveal = false, withAnswers = false
  let size = 6, variants, removeName = ''
  const filters = {}
  const manual = button('Вручную', 'manual')
  const generate = button('Автоподбор', 'auto')
  const refs = button('Материалы', 'refs')
  const saved = button('', 'saved')
  const modes = el('div', 'cl-tabs', manual, generate)
  modes.setAttribute('role', 'group')
  modes.setAttribute('aria-label', 'Способ подбора')
  const bar = el('div', 'cl-bar', modes, el('div', 'cl-tools', refs, saved))
  const warning = el('div', 'cl-alert')
  warning.setAttribute('role', 'alert')
  const drawer = el('div', '')
  const savedSearch = input('Поиск по названию подборки и задачам', 'search', 'Название подборки, тема или задача')
  savedSearch.maxLength = 100
  const savedRows = el('div', 'cl-saved')
  const savedCount = muted('')
  savedCount.setAttribute('role', 'status')
  const search = input('Поиск по названию, условию или навыку', 'search', 'Найти задачу, например «скорость»')
  search.maxLength = 100
  const selectors = dimensions.map(key => select(fields[key], [['', fields[key]], ...Object.entries(labels[key])], key))
  const groupBy = select('Группировать задачи', [['topic', 'По темам'], ['level', 'По уровню'], ['skill', 'По навыку']], 'group')
  const totals = el('span', 'cl-total')
  totals.setAttribute('role', 'status')
  const reset = button('Сбросить', 'reset', 'cl-link')
  const results = el('div', 'cl-results')
  const filtersBox = el('div', 'cl-filters', search, ...selectors)
  const pool = el('section', 'cl-pool', filtersBox, el('div', 'cl-count', totals, reset, groupBy), results)
  const aside = el('aside', 'cl-cart')
  const jump = button('', 'jump', 'cl-jump primary')
  const layout = el('div', 'cl-layout', pool, aside)
  const form = el('div', 'cl-form', bar, drawer, layout, jump)
  const preview = el('div', 'cl-reader')
  const screen = el('div', 'cl-screen', warning, form, preview)
  const print = el('div', 'cl-print')
  const name = input('Название подборки', 'text', 'Название подборки')
  name.maxLength = titleLength
  const save = button('Сохранить', 'save', 'primary')
  const hint = muted('')
  const picker = select('Количество задач', sizes.map(s => [s, amount(s)]), 'size')
  picker.value = String(size)
  const focus = node => { node?.focus({ preventScroll: true }); node?.scrollIntoView({ block: 'nearest' }) }
  const action = key => root.querySelector('[data-action="' + key + '"]')

  function updateName() {
    const same = store.named(name.value)
    const full = store.sets.length >= limit
    save.disabled = !store.ready || !name.value.trim() || Boolean(same) || full || !ids.length
    hint.textContent = !store.ready ? (store.busy ? 'Обновление…' : 'Сохранение недоступно.')
      : same ? (same.ids.join() === ids.join() ? 'Подборка сохранена.' : 'Для новой версии измените название.')
      : full ? 'Сохранено 40 подборок. Освободите место.' : 'Сохранится в вашем профиле.'
  }

  function paintSavedRows() {
    const rows = findSets(store.sets, savedSearch.value)
    savedCount.textContent = rows.length ? 'Найдено подборок: ' + rows.length : 'Ничего не найдено. Измените запрос.'
    savedRows.replaceChildren()
    for (const row of rows) {
      const i = store.sets.indexOf(row)
      const deleting = row.name === removeName
      const open = button(deleting ? 'Отмена' : 'Открыть', deleting ? 'cancel' : 'open:' + i)
      const del = button(deleting ? 'Да, удалить' : 'Удалить', (deleting ? 'delete:' : 'ask:') + i, 'cl-delete')
      del.disabled = !store.ready
      savedRows.append(el('div', 'cl-row', el('div', 'cl-grow', el('strong', '', row.name),
        muted(deleting ? 'Удалить из сохранённых?' : amount(row.ids.length))), open, del))
    }
  }

  function paintStorage() {
    saved.textContent = 'Сохранённые · ' + store.sets.length
    saved.setAttribute('aria-expanded', String(panel === 'saved'))
    refs.setAttribute('aria-expanded', String(panel === 'refs'))
    warning.hidden = !store.warning
    warning.replaceChildren()
    if (store.warning) {
      const reload = button('Обновить список', 'reload')
      reload.disabled = store.busy
      warning.append(el('span', '', store.warning + ' Текущий лист останется на экране.'), reload)
    }
    drawer.replaceChildren()
    if (panel === 'refs') drawer.append(referenceList())
    if (panel === 'saved') {
      const box = el('section', 'cl-panel', el('h2', '', 'Мои подборки'))
      if (!store.sets.length) box.append(muted(store.ready ? 'Соберите лист, дайте ему название и нажмите «Сохранить».' : 'Пока нет доступных подборок.'))
      else {
        paintSavedRows()
        box.append(savedSearch, savedCount, savedRows)
      }
      drawer.append(box)
    }
    updateName()
  }

  async function persist(next) {
    if (store.busy) return
    const operation = next ? store.write(next) : store.load()
    removeName = ''
    paintStorage()
    const ok = await operation
    if (signal.aborted) return
    paintStorage()
    if (ok) ctx.toast(next ? 'Список подборок сохранён.' : 'Список обновлён.')
    else focus(action('reload'))
  }

  function paintPool() {
    pressed(manual, !auto)
    pressed(generate, auto)
    const matches = findTasks(filters)
    totals.textContent = amount(matches.length)
    reset.hidden = !Object.values(filters).some(Boolean)
    groupBy.hidden = auto
    results.replaceChildren()
    if (!matches.length) {
      results.append(el('div', 'cl-panel', el('h3', '', 'Ничего не найдено'), muted('Сократите запрос или сбросьте фильтры. Ваш лист не изменился.')))
      return
    }
    if (auto) {
      variants ??= presets(matches, size)
      const { ids: suggestion, hasNext } = variants.preview()
      const n = suggestion.length
      const use = button(ids.length ? 'Заменить лист' : 'Взять в лист', 'use', 'primary')
      use.disabled = ids.join() === suggestion.join()
      const controls = el('section', 'cl-panel cl-auto',
        el('div', 'cl-row', el('h3', 'cl-grow', 'Размер листа'), picker),
        muted('Подбираем задачи из найденных так, чтобы темы, уровни и навыки повторялись как можно реже.'))
      if (n < size) controls.append(el('strong', 'cl-short', 'Доступно ' + n + ' из ' + size + '. Фильтры сохранены, повторов нет.'))
      controls.append(el('div', 'cl-row', use, hasNext ? button('Другой вариант', 'another') : muted('Единственный вариант с таким балансом.')))
      results.append(controls)
      suggestion.forEach((id, i) => {
        const t = byId.get(id)
        results.append(el('article', 'cl-task', number(i), el('div', '', el('h4', '', t.title), description(t), el('p', '', t.text))))
      })
      return
    }
    for (const [caption, rows] of groups(matches, groupBy.value)) {
      const block = el('section', 'cl-group', el('h3', '', caption, el('span', '', String(rows.length))))
      for (const t of rows) {
        const chosen = ids.includes(t.id)
        const add = pressed(button(chosen ? '✓' : '+', 'toggle:' + t.id, 'cl-add', 'В листе · ' + t.title), chosen)
        block.append(el('article', 'cl-task', el('div', '', el('h4', '', t.title), description(t, groupBy.value),
          el('p', '', t.text)), add))
      }
      results.append(block)
    }
  }

  function paintPrint() {
    print.replaceChildren(ids.length ? sheet(ids, name.value, reader && withAnswers) : muted('Сначала добавьте задачи в лист.'))
  }

  function paintCart() {
    const n = ids.length
    jump.hidden = !n
    jump.textContent = 'К листу · ' + amount(n)
    const head = el('div', 'cl-row', el('h2', 'cl-grow', 'Мой лист'), el('span', 'cl-badge', String(n)))
    aside.replaceChildren(head)
    if (backup) aside.append(button('Вернуть предыдущий лист', 'undo', 'cl-link'))
    if (!n) {
      aside.append(el('div', 'cl-empty',
        el('div', 'cl-drawing', el('span', '', 'F = ma'), el('i'), el('i'), el('i')),
        el('h3', '', 'Пока нет задач'),
        muted(auto ? 'Выберите размер и перенесите готовую подборку в лист.' : 'Нажимайте «+» у задач или соберите смешанный лист автоматически.'),
        auto ? button('К подбору', 'top') : button('Подобрать задачи', 'start', 'primary')),
        muted('Авторские задачи для тренировки. Без оценок и баллов ЕГЭ.'))
      return
    }
    const list = el('ol', 'cl-list')
    ids.forEach((id, i) => {
      const t = byId.get(id)
      const row = el('li', '', number(i), el('span', 'cl-grow', t.title))
      if (i) row.append(button('↑', 'up:' + id, 'cl-small', 'Поднять на одну позицию · ' + t.title))
      row.append(button('×', 'remove:' + id, 'cl-small', 'Убрать из листа · ' + t.title))
      list.append(row)
    })
    aside.append(list, button('Открыть и распечатать', 'read', 'cl-read'),
      el('div', 'cl-save', name, el('div', 'cl-row', save, button('Очистить', 'clear', 'cl-link')), hint))
    updateName()
  }

  function paintReader() {
    preview.hidden = !reader
    form.hidden = reader
    preview.replaceChildren()
    if (reader) {
      const check = input('Печатать решения на отдельной странице', 'checkbox', '')
      check.checked = withAnswers
      check.dataset.key = 'answers'
      preview.append(el('div', 'cl-bar', button('← К подбору', 'back'),
        el('label', 'cl-check', check, 'Печатать решения с новой страницы'), button('Распечатать', 'print', 'primary')),
        sheet(ids, name.value, reveal), pressed(button(reveal ? 'Скрыть решения' : 'Показать решения', 'reveal'), reveal))
    }
    paintPrint()
  }

  function redraw() {
    paintPool()
    paintCart()
    paintReader()
  }
  function replace(next, title) {
    backup = ids.length || name.value ? { ids, name: name.value } : null
    ids = next.slice()
    name.value = title
    panel = ''
    auto = false
    paintStorage()
    redraw()
    focus(action('read') || action('undo') || manual)
  }
  function toggle(id) {
    const adding = !ids.includes(id)
    ids = adding ? [...ids, id] : ids.filter(v => v !== id)
    if (!auto) {
      const b = action('toggle:' + id)
      if (b) pressed(b, adding).textContent = adding ? '✓' : '+'
    } else paintPool()
    paintCart()
    paintPrint()
  }

  function click(event) {
    const control = event.target.closest('button[data-action]')
    if (!control || control.disabled) return
    const [cmd, value] = control.dataset.action.split(':')
    switch (cmd) {
      case 'manual': case 'auto': case 'start':
        auto = cmd !== 'manual'
        paintPool()
        paintCart()
        if (cmd === 'start') focus(generate)
        break
      case 'refs': case 'saved':
        panel = panel === cmd ? '' : cmd
        savedSearch.value = ''
        removeName = ''
        paintStorage()
        break
      case 'reload': return void persist()
      case 'save':
        if (!save.disabled) void persist([{ name: name.value.trim(), ids: ids.slice() }, ...store.sets])
        break
      case 'ask': case 'cancel':
        removeName = cmd === 'ask' ? store.sets[Number(value)].name : ''
        paintStorage()
        focus(cmd === 'ask' ? action('cancel') : saved)
        break
      case 'delete':
        if (store.ready && store.sets[Number(value)].name === removeName)
          void persist(store.sets.filter((_, i) => i !== Number(value)))
        break
      case 'open': {
        const row = store.sets[Number(value)]
        replace(row.ids, row.name)
        break
      }
      case 'reset':
        search.value = ''
        filters.query = ''
        for (const select of selectors) filters[select.dataset.key] = select.value = ''
        variants = null
        paintPool()
        focus(search)
        break
      case 'another':
        variants.advance()
        paintPool()
        focus(action('another'))
        break
      case 'use': {
        const suggestion = variants.preview().ids
        replace(suggestion, 'Практика · ' + amount(suggestion.length))
        break
      }
      case 'undo': {
        const old = backup
        backup = null
        ids = old.ids
        name.value = old.name
        redraw()
        focus(action('read') || manual)
        break
      }
      case 'clear': replace([], ''); break
      case 'toggle': toggle(value); break
      case 'remove': {
        const i = ids.indexOf(value)
        toggle(value)
        focus(action('remove:' + (ids[i] || ids[i - 1])) || action('toggle:' + value) || manual)
        break
      }
      case 'up': {
        const i = ids.indexOf(value)
        if (i > 0) [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]
        paintCart()
        paintPrint()
        focus(action('up:' + value) || action('remove:' + value))
        break
      }
      case 'top': focus(generate); break
      case 'jump': focus(action('read')); break
      case 'read': case 'back':
        reader = cmd === 'read'
        reveal = withAnswers = false
        paintReader()
        focus(action(reader ? 'back' : 'read'))
        break
      case 'print': window.print(); break
      case 'reveal':
        reveal = !reveal
        paintReader()
        if (reveal) {
          const answers = preview.querySelector('.cl-answers')
          answers.tabIndex = -1
          focus(answers)
        } else focus(action('reveal'))
        break
    }
  }

  root.addEventListener('click', click, { signal })
  root.addEventListener('input', ({ target }) => {
    if (target === search) {
      filters.query = search.value
      variants = null
      paintPool()
    } else if (target === savedSearch) {
      removeName = ''
      paintSavedRows()
    } else if (target === name) {
      updateName()
      paintPrint()
    }
  }, { signal })
  root.addEventListener('change', ({ target }) => {
    const key = target.dataset.key
    if (!key) return
    if (key === 'answers') { withAnswers = target.checked; paintPrint(); return }
    if (key === 'size') size = Number(target.value)
    else if (key !== 'group') filters[key] = target.value
    variants = null
    paintPool()
    if (key === 'size') picker.focus({ preventScroll: true })
  }, { signal })
  root.replaceChildren(screen, print)
  const loading = store.load()
  paintStorage()
  redraw()
  await loading
  if (!signal.aborted) paintStorage()
  return stop
}
