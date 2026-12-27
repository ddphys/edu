import { ico } from './art.js'
import katex from 'katex'
import { parseInline, parseText, IMAGE_NAME } from '../../src/content/text.js'

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
const dateLabel = value => value ? new Date(value).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Без срока'
const $ = (query, root = document) => root.querySelector(query)
let timer
function toast(text) {
  const el = $('#toast')
  el.textContent = text
  el.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => el.hidden = true, 4500)
}

function popup(title,body) {
  const d = $('#dialog')
  d.innerHTML = `<div class="modalhead"><h2 id="dtitle">${esc(title)}</h2><button class="tool" data-close aria-label="Закрыть">${ico('close')}</button></div>${body}`
  if (!d.open) d.showModal()
}
async function api(path, body, method) {
  const writing = body !== undefined
  const binary = body instanceof Blob
  const response = await fetch('/api/' + path, {
    method: method || (writing ? 'POST' : 'GET'),
    cache: 'no-store',
    headers: {'x-edu':'1', ...(writing && {'content-type':binary ? body.type : 'application/json'})},
    body: binary ? body : writing ? JSON.stringify(body) : undefined,
  })
  const data = await response.json()
  if (!response.ok) {
    const fallback = {
      400:'Проверьте введённые данные.', 401:'Войдите в учётную запись.', 403:'Нет доступа.',
      404:'Запись недоступна. Обновите страницу.', 409:'Данные изменились. Обновите страницу.',
      413:'Слишком большой файл.', 429:'Много попыток. Повторите чуть позже.',
    }
    const message = /^[А-Яа-яЁё]/.test(data.error) ? data.error : fallback[response.status] || 'Не удалось сохранить данные. Попробуйте ещё раз.'
    throw Object.assign(new Error(message), {status: response.status})
  }
  return data
}

const inline = parts => parts.map(p => p.type === 'math' ?
  katex.renderToString(p.value,{displayMode:p.display,throwOnError:false,trust:false,strict:'ignore'}) :
  esc(p.value).replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replaceAll('\n','<br>')).join('')

function rich(text, course) {
  return parseText(text).map(b => {
    if (b.type === 'p') return `<p>${inline(b.inline)}</p>`
    if (!IMAGE_NAME.test(b.name)) return ''
    const width = b.width || course.images?.[b.name]?.w || 420
    const desc = esc(b.caption)
    return `<figure class="figure"><img src="/content/courses/${encodeURIComponent(course.id)}/images/${esc(b.name)}" width="${Number(width)}" alt="${desc}">${desc?`<figcaption>${inline(parseInline(b.caption))}</figcaption>`:''}</figure>`
  }).join('')
}
export { esc, dateLabel, $, toast, popup, api, rich }
