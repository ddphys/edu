export const MAX_BYTES = 128 * 1024

export const labels = {
  given: 'Дано',
  find: 'Найти',
  law: 'Закон и решение',
  check: 'Проверка',
  free: 'Свободная запись'
}

const fields = Object.keys(labels)
const textKeys = ['title', ...fields]
const encoder = new TextEncoder()

export function blankPage(mode = 'steps') {
  return {
    mode, pinned: false, draft: true, updated: 0,
    title: '', given: '', find: '', law: '', check: '', free: ''
  }
}

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const keys = Object.keys(blankPage())

function validPage(page) {
  return isRecord(page) && Object.keys(page).length === keys.length &&
    keys.every(key => Object.hasOwn(page, key)) &&
    (page.mode === 'free' || page.mode === 'steps') &&
    typeof page.pinned === 'boolean' && typeof page.draft === 'boolean' &&
    Number.isSafeInteger(page.updated) && page.updated >= 0 && page.updated <= 8.64e15 &&
    textKeys.every(key => typeof page[key] === 'string')
}

// Unknown data must never become an empty notebook on the next edit.
export function readBook(data) {
  if (isRecord(data) && !Object.keys(data).length) return { schema: 1, pages: [] }
  if (!isRecord(data) || data.schema !== 1 || Object.keys(data).length !== 2 ||
      !Array.isArray(data.pages) || !data.pages.every(validPage)) {
    throw new TypeError('Unsupported notebook format')
  }
  return structuredClone(data)
}

export function hasText(page) {
  return textKeys.some(key => page[key].trim())
}

export function otherModeHasText(page, mode) {
  return mode === 'free'
    ? fields.some(key => key !== 'free' && page[key].trim())
    : Boolean(page.free.trim())
}

// Keep the last edit first for recovery. Pinning affects display order only.
export function remember(book, page, now = Date.now()) {
  const index = book.pages.indexOf(page)
  if (index < 0 && !hasText(page)) return false
  if (index >= 0) book.pages.splice(index, 1)
  page.updated = now
  book.pages.unshift(page)
  return true
}

export function removePage(book, page) {
  const index = book.pages.indexOf(page)
  if (index >= 0) book.pages.splice(index, 1)
  return book.pages[0] ?? blankPage()
}

function fold(value) {
  return value.normalize('NFC').toLowerCase().replaceAll('\u0451', '\u0435')
    .replace(/(\d)\.(?=\d)/g, '$1,').trim().replace(/\s+/g, ' ')
}

export function pageTitle(page) {
  const first = page.title.trim() || (page.mode === 'free' && page.free.trim()) ||
    fields.map(key => page[key].trim()).find(Boolean)
  return first ? first.split(/\r?\n/, 1)[0] : 'Без названия'
}

export function results(pages, search = '') {
  const query = fold(search)
  const matches = []
  for (const page of pages) {
    const key = query ? textKeys.find(k => fold(page[k]).includes(query)) : null
    if (query && !key) continue
    matches.push({ page, key })
  }
  return matches.sort((a, b) => Number(b.page.pinned) - Number(a.page.pinned))
}

export function exportText(pages) {
  const notes = pages.map((page, index) => {
    const parts = [(index + 1) + '. ' + (page.title.trim() || 'Без названия')]
    for (const key of fields) {
      if (page[key].trim()) parts.push(labels[key] + '\n' + page[key])
    }
    return parts.join('\n\n')
  })
  const text = notes.join('\n\n────────────────────\n\n') + '\n'
  return text.toWellFormed().replaceAll('\0', '\uFFFD').replace(/\r\n?|\n/g, '\r\n')
}

export function jsonBytes(json) {
  return encoder.encode(json).byteLength
}
