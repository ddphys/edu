import { areas } from './items.mjs'
import { at, frontier, jump, record, report, size, start } from './practice.mjs'

const modes = { mixed: 'Смешанная', branch: 'С ветвлением' }
const tools = { graphs: 'Графики', units: 'Измерения', atlas: 'Формулы', cards: 'Карточки' }
const outcomes = { correct: 'Верно', missed: 'Ошибка', skipped: 'Пропуск' }

function el(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

function button(label, action, cls, value) {
  const node = el('button', cls, label)
  node.type = 'button'
  node.dataset.action = action
  if (value !== undefined) node.dataset.value = String(value)
  return node
}

function plot() {
  function svg(tag, props, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(props)) node.setAttribute(k, v)
    if (text) node.textContent = text
    return node
  }
  const graph = svg('svg', { viewBox: '0 0 270 162', class: 'dg-plot', role: 'img',
    'aria-label': 'График координаты от времени. Прямая соединяет точки (0 с, 9 м) и (4 с, 3 м).' })
  graph.append(
    svg('path', { d: 'M35 32H215M35 64H215M35 96H215M80 32V128M125 32V128M170 32V128M215 32V128',
      stroke: 'var(--border)', fill: 'none' }),
    svg('path', { d: 'M31 19L35 13L39 19M35 13V128H251M245 124L251 128L245 132',
      stroke: 'currentColor', fill: 'none', 'stroke-width': 1.6 }),
    svg('path', { d: 'M35 32L215 96', stroke: 'var(--accent)', 'stroke-width': 3.5 }),
    ...[[35, 32], [215, 96]].map(([cx, cy]) => svg('circle', { cx, cy, r: 4.5, fill: 'var(--accent)' }))
  )
  for (const [x, y, label] of [[53,18,'x, м'],[245,149,'t, с'],[20,145,'0'],[20,37,'9'],
    [20,69,'6'],[20,101,'3'],[80,148,'1'],[125,148,'2'],[170,148,'3'],[215,148,'4']]) {
    graph.append(svg('text', { x, y, fill: 'currentColor', 'text-anchor': 'middle' }, label))
  }
  return graph
}

function mapOf(run) {
  const panel = el('section', 'dg-map')
  panel.append(el('h3', '', 'Карта вопросов'))
  const limit = frontier(run)
  areas.forEach((area, i) => {
    const row = el('div', 'dg-row')
    row.append(el('span', '', area.name))
    for (let j = 0; j < 3; j++) {
      const n = run.mode === 'mixed' ? i + j * areas.length : i * 3 + j
      const reply = run.answers[n]
      const status = !reply ? 'open' : reply.choice === null ? 'skip' : reply.unsure ? 'doubt' : 'answered'
      const name = { open: 'без ответа', skip: 'пропуск', doubt: 'есть сомнение', answered: 'есть ответ' }[status]
      const btn = button(n + 1, 'jump', 'dg-' + status, n)
      btn.disabled = n > limit
      btn.setAttribute('aria-label', area.name + ', вопрос ' + (n + 1) + ', ' + name)
      btn.title = name
      if (run.position === n) btn.setAttribute('aria-current', 'step')
      row.append(btn)
    }
    panel.append(row)
  })
  panel.append(el('p', 'dg-small', 'Галочка — ответ, вопросительный знак — сомнение, пунктир — пропуск. До итогов ответы можно изменить.'))
  return panel
}

function questionCard(run) {
  const { question, reason, area, reply } = at(run, run.position)
  const card = el('section', 'dg-card')
  const header = el('div', 'dg-line')
  const title = el('h2', 'dg-focus', area.name)
  header.append(title, el('strong', 'dg-count', 'Вопрос ' + (run.position + 1) + ' из ' + size))
  card.append(header)
  if (reason) card.append(el('p', 'dg-reason', reason))
  const prompt = el('div', question.graph ? 'dg-prompt dg-with-plot' : 'dg-prompt')
  const stem = el('p', '', question.text)
  stem.id = 'dg-stem'
  prompt.append(stem)
  if (question.graph) prompt.append(plot())
  const group = el('fieldset', 'dg-options')
  group.setAttribute('aria-labelledby', stem.id)
  question.options.forEach((option, i) => {
    const label = el('label', 'dg-choice')
    const radio = el('input')
    radio.type = 'radio'
    radio.name = 'dg-answer'
    radio.value = String(i)
    radio.checked = reply?.choice === i
    label.append(radio, el('span', '', option))
    group.append(label)
  })
  const flag = el('label', 'dg-flag')
  const box = el('input')
  box.type = 'checkbox'
  box.checked = Boolean(reply?.unsure)
  box.disabled = reply?.choice == null
  flag.append(box, el('span', '', 'Сомневаюсь в ответе'))
  const status = el('p', 'dg-status')
  status.setAttribute('role', 'status')
  if (reply?.choice === null) {
    status.dataset.skipped = 'true'
    status.textContent = 'Пропущено. Можно выбрать ответ.'
  }
  const actions = el('div', 'dg-actions')
  const back = button('Назад', 'back')
  back.disabled = run.position === 0
  const next = button(run.position + 1 === size ? 'К итогам' : 'Далее', 'next', 'primary')
  next.disabled = reply?.choice == null
  actions.append(back, button('Пропустить', 'skip'), next)
  card.append(prompt, group, flag, status, actions)
  return card
}

function reviewRow(row) {
  const { question, reply, index, result, reason } = row
  const item = el('article', 'dg-review')
  const label = el('h4', '', '№ ' + (index + 1) + ' · ' + question.skill)
  label.append(el('span', 'dg-' + result, outcomes[result] + (reply.unsure ? ' · Сомнение' : '')))
  item.append(label)
  if (reason) item.append(el('p', 'dg-small', reason))
  item.append(el('p', '', question.text))
  if (question.graph) item.append(plot())
  if (reply.choice !== null) item.append(el('p', 'dg-small', 'Ваш ответ — ' + question.options[reply.choice]))
  item.append(el('strong', '', 'Верный ответ — ' + question.options[question.key]), el('p', '', question.why))
  return item
}

function results(run, ctx) {
  const summaries = report(run)
  const container = el('section', 'dg-results')
  const empty = summaries.every(s => s.skipped === 3)
  container.append(el('h2', 'dg-focus', empty ? 'Пока нет ответов' : 'Что попробовать дальше'),
    el('p', '', empty ? 'Все вопросы пропущены. Для рекомендаций нужны ответы. Можно посмотреть разборы или начать заново.' :
      'В каждой теме выбираем первую ошибку. Если ошибок нет, берём первый ответ с сомнением, затем учитываем пропуски. Сомнение может совпасть с верным ответом.'),
    el('p', 'dg-small', 'Три вопроса не показывают знание всей темы. Это самопроверка без прогноза баллов. При переходе в другой раздел обе попытки очистятся.'))
  for (const s of summaries) {
    const card = el('section', 'dg-result')
    const head = el('div', 'dg-line')
    head.append(el('h3', '', s.area.name), el('span', 'dg-small',
      'Верно ' + s.correct + ' · Ошибок ' + s.missed + ' · Пропусков ' + s.skipped + ' · Сомнений ' + s.unsure))
    card.append(head)
    const details = el('details')
    details.append(el('summary', '', 'Ответы и разбор'))
    for (const entry of s.entries) details.append(reviewRow(entry))
    if (s.advice) {
      const { action, index, text } = s.advice
      const tip = el('p')
      tip.append(el('strong', '', action + (index === null ? '' : ' · № ' + (index + 1)) + '. '), text)
      card.append(tip)
      const slug = s.area.tool
      if (!ctx.sections || ctx.sections.some(section => section.slug === slug)) {
        const link = button('Открыть «' + tools[slug] + '»', 'tool', 'dg-tool', slug)
        link.setAttribute('aria-label', link.textContent + ' · ' + s.area.name + '. Обе попытки очистятся.')
        card.append(link)
      }
    } else card.append(el('p', '', 'Нет ответов по теме. Пропуски не считаем ошибками.'))
    card.append(details)
    container.append(card)
  }
  return container
}

export async function mount(root, ctx) {
  if (ctx.signal?.aborted) return
  const runs = { mixed: start('mixed'), branch: start('branch') }
  let run = runs.mixed
  let confirming = false
  let notice = ''

  function draw(focus = true) {
    const top = el('div', 'dg-top')
    const switcher = el('div', 'dg-switch')
    switcher.setAttribute('role', 'group')
    switcher.setAttribute('aria-label', 'Вариант проверки')
    for (const [key, name] of Object.entries(modes)) {
      const pick = button(name, 'mode', '', key)
      pick.setAttribute('aria-pressed', String(run.mode === key))
      switcher.append(pick)
    }
    top.append(switcher, button('Начать заново', 'restart', 'dg-reset'))
    root.replaceChildren(top)
    if (confirming) {
      const prompt = el('section', 'dg-confirm')
      prompt.append(el('h2', 'dg-focus', 'Начать заново?'),
        el('p', '', 'Очистятся только ответы варианта «' + modes[run.mode] + '».'),
        button('Отмена', 'cancel'), button('Очистить ответы', 'confirm', 'primary'))
      root.append(prompt)
    } else if (run.position === size) {
      root.append(results(run, ctx))
    } else {
      const info = run.mode === 'mixed' ? 'Пять тем чередуются. В каждой по три вопроса, одинаковых для всех.' :
        'По три вопроса подряд на тему. Два верных ответа без сомнений дают задачу на применение, ошибка или сомнение — вопрос об основах. В остальных случаях берём обычный вопрос.'
      const layout = el('div', 'dg-layout')
      layout.append(questionCard(run), mapOf(run))
      root.append(el('p', 'dg-info', info), layout,
        el('p', 'dg-foot', 'Самопроверка без оценки. Оба варианта сохраняют ответы до выхода из раздела или обновления страницы.'))
      if (notice) root.querySelector('.dg-status').textContent = notice
      notice = ''
    }
    const heading = root.querySelector('.dg-focus')
    heading.tabIndex = -1
    if (focus) heading.focus()
  }

  function change(event) {
    if (event.target.tagName !== 'INPUT') return
    const choice = Number(root.querySelector('input[type=radio]:checked').value)
    const box = root.querySelector('input[type=checkbox]')
    box.disabled = false
    const changed = record(run, choice, box.checked)
    root.querySelector('[data-action=next]').disabled = false
    root.querySelector('.dg-map').replaceWith(mapOf(run))
    const status = root.querySelector('.dg-status')
    if (status.dataset.skipped) {
      status.textContent = ''
      delete status.dataset.skipped
    }
    if (changed) status.textContent = 'Третий вопрос темы изменился. Ответьте на него заново.'
  }

  function click(event) {
    const btn = event.target.closest('button[data-action]')
    if (!btn || btn.disabled) return
    const { action, value } = btn.dataset
    switch (action) {
      case 'mode':
        if (run.mode === value && !confirming) return
        run = runs[value]
        confirming = false
        break
      case 'restart': confirming = true; break
      case 'cancel': confirming = false; break
      case 'confirm':
        run = runs[run.mode] = start(run.mode)
        confirming = false
        break
      case 'jump': jump(run, Number(value)); break
      case 'back': jump(run, run.position - 1); break
      case 'skip':
        if (record(run, null)) notice = 'Третий вопрос темы изменился. Ответьте на него заново.'
        jump(run, run.position + 1)
        break
      case 'next': jump(run, run.position + 1); break
      case 'tool': ctx.go(value); return
      default: return
    }
    draw()
  }

  let disposed = false
  function cleanup() {
    if (disposed) return
    disposed = true
    root.removeEventListener('change', change)
    root.removeEventListener('click', click)
    ctx.signal?.removeEventListener('abort', cleanup)
    root.replaceChildren()
  }

  draw(false)
  root.addEventListener('change', change)
  root.addEventListener('click', click)
  ctx.signal?.addEventListener('abort', cleanup, { once: true })
  return cleanup
}
