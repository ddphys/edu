import { dayMax } from './plan.mjs'

export const toolNames = {
  student: 'Мои задания', cards: 'Карточки', atlas: 'Формулы', graphs: 'Графики',
  units: 'Измерения', exam: 'Мини-пробник', written: 'Разбор решений', collection: 'Подборки'
}
const symbols = {
  plus: 'M12 5v14M5 12h14',
  tick: 'm5 12 4 4L19 6',
  star: 'm12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-.9Z',
  next: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  open: 'M6 18 18 6M7 6h11v11',
  refresh: 'M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-15-3M4 13a8 8 0 0 0 15 3',
  days: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4m8-4v4',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  edit: 'm4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1Zm10-10 4 4',
  close: 'M6 6l12 12M18 6 6 18'
}

export function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', symbols[name])
  svg.append(path)
  return svg
}

export function named(node, description) {
  node.setAttribute('aria-label', description)
  node.title = description
  return node
}

export function button(text, fn, cls = '', symbol = '', key = '') {
  const node = el('button', cls)
  node.type = 'button'
  if (symbol) node.append(icon(symbol))
  if (text) node.append(text)
  if (fn) node.addEventListener('click', fn)
  if (key) node.dataset.control = key
  return node
}

export function pressed(node, state) {
  node.setAttribute('aria-pressed', String(Boolean(state)))
  return node
}

export function minutes(value, min = 0) {
  const input = el('input')
  input.type = 'number'
  input.inputMode = 'numeric'
  input.min = min
  input.max = dayMax
  input.step = 1
  input.value = value
  input.required = true
  return input
}

export function field(label, input) {
  return el('label', 'pl-field', el('span', '', label), input)
}

export function meter(used, budget, spent = 0) {
  const width = value => used && !budget ? 100 : Math.min(100, 100 * value / (budget || 1))
  const bar = el('span', 'pl-fill')
  bar.style.width = width(used) + '%'
  const done = el('span', 'pl-spent')
  done.style.width = width(spent) + '%'
  const track = el('span', 'pl-track' + (used > budget ? ' is-over' : ''), bar, done)
  track.setAttribute('aria-hidden', 'true')
  return track
}

const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const longDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', timeZone: 'UTC' })
export const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
export const brief = day => shortDate.format(new Date(day))
export const full = day => longDate.format(new Date(day))
export function dayName(day, today) {
  if (day === today) return 'Сегодня'
  const name = weekday.format(new Date(day))
  return name[0].toUpperCase() + name.slice(1)
}
export function range(days) {
  const first = days[0], last = days[6]
  return first.slice(0, 7) === last.slice(0, 7)
    ? Number(first.slice(-2)) + '–' + full(last)
    : brief(first) + ' – ' + brief(last)
}
