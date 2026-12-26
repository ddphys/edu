import { labels, pageTitle } from './model.mjs'

function el(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

const paths = {
  plus: 'M12 5v14M5 12h14',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  pin: 'm15 3 6 6-3 1-4 4-1 5-8-8 5-1 4-4zM9 15l-6 6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  remove: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  steps: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  pen: 'm4 15 12-12 5 5-12 12-6 1zm9-9 5 5'
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', paths[name])
  svg.append(path)
  return svg
}

function button(action, label, picture, className = '') {
  const node = el('button', className)
  node.type = 'button'
  node.dataset.action = action
  if (picture) node.append(icon(picture))
  if (label) node.append(label)
  return node
}

const prompts = {
  given: 'm = 1,5 кг\nРавнодействующая F = 3 Н',
  find: 'Модуль ускорения a, м/с²',
  law: 'Какой закон здесь применим и почему? Запишите формулу и вычисления.',
  check: 'Проверьте единицы и знак. Правдоподобен ли результат?',
  free: 'Запишите ход решения, идею для опыта или вопрос к уроку…'
}

function symbolBar() {
  const bar = el('div', 'nb-symbols', el('span', '', 'Вставить'))
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Вставить символ в выбранное поле')
  for (const [symbol, label] of [
    ['·', 'умножение'], ['²', 'квадрат'], ['₀', 'нижний индекс ноль'], ['√', 'корень'],
    ['Δ', 'дельта'], ['ρ', 'ро'], ['μ', 'мю'], ['π', 'пи'], ['→', 'стрелка вправо']
  ]) {
    const key = button('insert', symbol)
    key.dataset.symbol = symbol
    key.title = 'Вставить ' + symbol + ' (' + label + ')'
    key.setAttribute('aria-label', key.title)
    bar.append(key)
  }
  return bar
}

export function buildView() {
  const search = el('input', 'nb-query')
  search.type = 'search'
  search.placeholder = 'Поиск по записям'
  search.setAttribute('aria-label', 'Поиск по названию и тексту в обоих режимах')
  const count = el('span', 'nb-count')
  count.setAttribute('role', 'status')
  const list = el('div', 'nb-list')
  const all = button('all', 'Скачать тетрадь (.txt)', 'download', 'nb-all')
  const library = el('aside', 'nb-library',
    el('div', 'nb-tools',
      button('new', 'Новая запись', 'plus', 'nb-new'),
      el('div', 'nb-search', icon('search'), search)),
    el('div', 'nb-list-heading', el('h2', '', 'Мои записи'), count), list, all)
  library.setAttribute('aria-label', 'Мои записи')

  const steps = button('steps', 'По шагам', 'steps')
  const free = button('free', labels.free, 'pen')
  const modes = el('div', 'nb-modes', steps, free)
  modes.setAttribute('role', 'group')
  modes.setAttribute('aria-label', 'Режим записи')
  const pinText = el('span')
  const pin = button('pin', '', 'pin', 'nb-pin')
  pin.append(pinText)
  const other = el('p', 'nb-other')
  other.setAttribute('role', 'status')

  const title = el('input', 'nb-title')
  title.type = 'text'
  title.name = 'title'
  title.placeholder = 'Название записи'
  title.setAttribute('aria-label', title.placeholder)
  const inputs = { title }
  const grid = el('div', 'nb-grid')
  const plain = el('div', 'nb-plain')
  const rows = { given: 2, find: 2, law: 3, check: 2, free: 12 }
  let number = 0
  for (const [key, label] of Object.entries(labels)) {
    const area = el('textarea')
    inputs[key] = area
    area.name = key
    area.rows = rows[key]
    area.placeholder = prompts[key]
    const caption = el('span', 'nb-caption')
    if (key !== 'free') {
      const step = el('span', 'nb-step', String(++number))
      step.setAttribute('aria-hidden', 'true')
      caption.append(step)
    }
    caption.append(key === 'free' ? 'Текст записи' : label)
    const field = el('label', 'nb-' + key, caption, area)
    if (key === 'free') plain.append(field)
    else grid.append(field)
  }
  for (const input of [search, ...Object.values(inputs)]) input.autocomplete = 'off'

  const save = button('save', 'Сохранить запись', '', 'primary')
  const status = el('span', 'nb-status')
  status.setAttribute('role', 'status')
  const download = button('export', 'Скачать .txt', 'download', 'nb-download')
  download.title = 'Скачать эту запись из обоих режимов'
  const remove = button('remove', '', 'remove', 'nb-remove')
  remove.title = 'Удалить запись'
  remove.setAttribute('aria-label', remove.title)

  const editor = el('section', 'nb-paper',
    el('div', 'nb-top', modes, pin), other, title, grid, plain, symbolBar(),
    el('div', 'nb-footer', save, status, download, remove))
  editor.setAttribute('aria-label', 'Редактор записи')
  const work = el('div', 'nb-work', library, editor)
  work.hidden = true

  const message = el('p')
  message.setAttribute('role', 'alert')
  const retry = button('retry', 'Повторить сохранение')
  const reload = button('reload', 'Загрузить заново')
  const copy = button('all', 'Скачать всё (.txt)', 'download')
  const warning = el('div', 'nb-warning', message, el('div', 'nb-options', copy, retry, reload))
  warning.hidden = true
  const loading = el('p', 'nb-loading', 'Загружаем тетрадь…')
  loading.setAttribute('role', 'status')
  return {
    shell: el('div', 'nb-shell', loading, warning, work),
    work, loading, warning, message, retry, reload, copy,
    search, count, list, all, steps, free, pin, pinText, other,
    inputs, grid, plain, save, status, download, remove
  }
}

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
})

export function drawList(ui, matches, total, current) {
  ui.count.textContent = matches.length === total ? String(total) : matches.length + ' из ' + total
  ui.all.hidden = total < 2
  if (!matches.length) {
    const hint = total ? 'Ничего не найдено. Измените запрос.' :
      'Начните с любого поля. Черновик появится здесь автоматически.'
    ui.list.replaceChildren(el('p', 'nb-empty', hint))
    return
  }
  const rows = matches.map(({ page, key }, i) => {
    const row = button('open', '', '', 'nb-row')
    row.dataset.index = String(i)
    if (current === page) row.setAttribute('aria-current', 'true')
    const title = el('span', 'nb-row-title', el('span', '', pageTitle(page)))
    if (page.pinned) {
      const pin = el('span', 'nb-row-pin', icon('pin'))
      pin.setAttribute('role', 'img')
      pin.setAttribute('aria-label', 'Закреплено')
      title.prepend(pin)
    }
    const meta = [page.draft ? 'Черновик' : '', labels[key] || dateFormat.format(page.updated)]
    row.append(title, el('span', 'nb-meta', meta.filter(Boolean).join(' · ')))
    return row
  })
  ui.list.replaceChildren(...rows)
}
