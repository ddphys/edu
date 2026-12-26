import { chapters, lessons, summary } from './course.mjs'
import { drawing, icon, trajectory } from './art.mjs'

export function el(tag, classes, ...children) {
  const node = document.createElement(tag)
  if (classes) node.className = classes
  node.append(...children)
  return node
}
export function button(action, classes, ...children) {
  const node = el('button', classes, ...children)
  node.type = 'button'
  node.dataset.action = action
  return node
}

export function choices(name, legend, items) {
  const row = el('div', 'ds-segments')
  for (const [key, label] of Object.entries(items)) {
    const input = el('input', 'ds-sr')
    input.type = 'radio'
    input.name = 'design-' + name
    input.value = key
    row.append(el('label', '', input, el('span', '', icon(key), label)))
  }
  return el('fieldset', 'ds-options', el('legend', '', legend), row)
}

export const number = i => String(i + 1).padStart(2, '0')
const description = p => p.done ? 'Пройден' : p.started ? 'Начат' : 'Не начат'
const action = p => p.done ? 'Повторить' : p.started ? 'Продолжить' : 'Начать'

function startButton(i, p, primary, title = action(p)) {
  const b = button('start', primary ? 'ds-start primary' : 'ds-start', title, icon('arrow'))
  b.dataset.id = i
  b.setAttribute('aria-label', title + ' · ' + lessons[i].title)
  b.setAttribute('aria-haspopup', 'dialog')
  return b
}

function progressBar(count, total) {
  const bar = el('div', 'ds-meter')
  bar.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < total; i++) bar.append(el('span', i < count ? 'ds-filled' : ''))
  return el('div', 'ds-progress', el('span', '', 'Пройдено ' + count + ' из ' + total), bar)
}

function card(i, state, view) {
  const { layout, expanded } = view
  const p = state.progress[i]
  const lesson = lessons[i]
  const tile = el('article', 'ds-tile ds-item')
  tile.dataset.id = i
  const status = el('span', 'ds-status', description(p))
  if (p.done) {
    tile.classList.add('ds-done')
    status.prepend(icon('check'))
  } else if (p.started) tile.classList.add('ds-begun')
  const badge = el('span', 'ds-number', number(i))
  const head = el('div', 'ds-cover ds-tone-' + i, badge)
  if (layout !== 'route') head.append(drawing(i))
  if (layout !== 'route' && p.started) head.append(status)

  const heading = el('h3', 'ds-card-title', lesson.title)
  const text = el('div', 'ds-labels', heading)
  if (layout === 'route') text.append(status)
  if (layout === 'focus') {
    text.prepend(el('span', 'ds-cap', chapters[Math.floor(i / 2)] + ' · Урок ' + number(i)))
    text.append(el('p', 'ds-aim', lesson.aim))
  }

  const more = button('more', 'ds-more', 'Подробнее', icon('down'))
  more.dataset.id = i
  const details = el('div', 'ds-details',
    el('p', '', layout === 'focus' ? lesson.scene : lesson.aim),
    el('span', 'ds-symbol', lesson.symbol))
  details.id = 'design-info-' + i
  more.setAttribute('aria-controls', details.id)
  more.setAttribute('aria-label', 'Подробнее · ' + lesson.title)
  more.setAttribute('aria-expanded', String(expanded.has(i)))
  details.hidden = !expanded.has(i)
  const controls = el('div', 'ds-actions', startButton(i, p, layout === 'focus'), more)
  tile.append(head, text, controls, details)
  return tile
}

function gallery(state, view, stats, title) {
  const caption = el('div', 'ds-caption', title, progressBar(stats.count, stats.total))
  const hero = el('header', 'ds-hero', caption, trajectory())
  const grid = el('div', 'ds-grid', ...lessons.map((_, i) => card(i, state, view)))
  return [hero, grid]
}

function route(state, view, stats, title) {
  const overview = el('header', 'ds-overview', title, progressBar(stats.count, stats.total))
  const outline = el('div', 'ds-outline')
  chapters.forEach((chapter, index) => {
    const i = index * 2
    const n = state.progress.slice(i, i + 2).filter(p => p.done).length
    const group = el('section', 'ds-chapter',
      el('h3', '', chapter, el('span', '', n + ' / 2')),
      card(i, state, view), card(i + 1, state, view))
    outline.append(group)
  })
  const shortcut = el('div', 'ds-shortcut')
  if (stats.resume !== null) {
    const i = stats.resume
    shortcut.append(el('span', 'ds-cap', 'Вы остановились на уроке ' + number(i)),
      el('strong', '', lessons[i].title), startButton(i, state.progress[i], true, 'Продолжить урок'))
  }
  shortcut.hidden = stats.resume === null || view.save !== 'saved'
  overview.append(shortcut)
  return [el('div', 'ds-route', overview, outline)]
}

function focusView(state, view, stats, title) {
  const head = el('header', 'ds-heading', title, progressBar(stats.count, stats.total))
  const list = el('div', 'ds-index')
  list.setAttribute('role', 'group')
  list.setAttribute('aria-label', 'Выбор урока')
  const select = el('select', 'ds-picker')
  select.setAttribute('aria-label', 'Выбор урока')
  lessons.forEach((lesson, i) => {
    const item = state.progress[i]
    const b = button('choose', 'ds-item ds-choice',
      el('span', 'ds-ordinal', number(i)), el('span', '', lesson.title))
    if (item.done) b.append(icon('check'))
    else if (item.started) b.append(el('span', 'ds-dot'))
    b.dataset.id = i
    b.setAttribute('aria-pressed', String(view.selected === i))
    b.setAttribute('aria-label', number(i) + ' · ' + lesson.title + ' · ' + description(item))
    list.append(b)
    const option = el('option', '', number(i) + ' · ' + lesson.title + (item.started ? ' · ' + description(item) : ''))
    option.value = i
    option.selected = view.selected === i
    select.append(option)
  })
  return [head, el('div', 'ds-split', list, select, card(view.selected, state, view))]
}

export function renderDashboard(target, state, view) {
  const stats = summary(state.progress)
  const title = el('div', 'ds-title', el('span', 'ds-cap', 'Демокурс · Физика'), el('h2', '', 'Механика'))
  const render = { grid: gallery, route, focus: focusView }[view.layout]
  target.dataset.layout = view.layout
  target.replaceChildren(...render(state, view, stats, title))
}
