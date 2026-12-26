import {keyLines} from './model.mjs'

export function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}

function heading(q, i) {
  return el('h3', '', (i + 1) + '. ' + q.title)
}

export function prompt(q, layout) {
  const body = el('div', 'ws-question', el('p', 'ws-text', q.text))
  if (q.type === 'choice') {
    body.append(el('p', 'ws-instruction', q.multiple ? 'Отметьте все верные варианты.' : 'Выберите один вариант.'))
    const options = el('ol', 'ws-options')
    for (const option of q.options) options.append(el('li', '', option))
    body.append(options)
  }
  if (layout === 'B') {
    const lines = el('div', 'ws-lines')
    lines.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < 4; i++) lines.append(el('div'))
    body.append(lines)
  }
  if (q.type === 'number') {
    for (const label of q.labels) body.append(el('div', 'ws-blank', label, el('span')))
  }
  return body
}

export function studentPaper(questions, layout) {
  const paper = el('article', 'ws-paper',
    el('h2', '', 'Физика · Рабочий лист'),
    el('div', 'ws-person', el('div', 'ws-blank', 'Имя и фамилия', el('span')),
      el('div', 'ws-blank', 'Дата', el('span'))))
  questions.forEach((q,i) => paper.append(el('section', 'ws-item', heading(q,i), prompt(q, layout))))
  return paper
}

export function teacherPaper(records) {
  const paper = el('article', 'ws-paper ws-key', el('h2', '', 'Физика · Ключ для преподавателя'))
  records.forEach(({task}, i) => {
    paper.append(el('section', 'ws-item', heading(task,i),
      ...keyLines(task).map(line => el('p', '', line))))
  })
  return paper
}

// The default document never contains a hidden key. Restore on cancel or throw,
// even if the browser omits afterprint. Do not start a deferred print while loading.
export function printOnly(root, paper, active) {
  if (document.readyState !== 'complete') throw new Error('Pending page load')
  const previous = [...root.childNodes]
  const focus = document.activeElement
  root.replaceChildren(paper)
  try {
    window.print()
  } finally {
    if (active()) {
      root.replaceChildren(...previous)
      focus?.focus({preventScroll:true})
    } else {
      root.replaceChildren()
    }
  }
}
