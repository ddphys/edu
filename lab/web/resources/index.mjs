import { reviewed, topics, providers, languages, library, byId, findSources } from './library.mjs'
import { goals, checkAnswer, diagram } from './practice.mjs'
import { createBookmarks } from './bookmarks.mjs'

const date = day => day.split('-').reverse().join('.')
function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}
function button(action, label, cls = '') {
  const node = el('button', cls, label)
  node.type = 'button'
  node.dataset.action = action
  return node
}
function field(name, control) {
  return el('label', 'rs-field', el('span', '', name), control)
}
function select(items, placeholder) {
  const node = el('select')
  for (const [value, name] of Object.entries(placeholder ? { '': placeholder, ...items } : items)) {
    const option = el('option', '', name)
    option.value = value
    node.append(option)
  }
  return node
}
function entry(item, step = '') {
  const link = el('a', 'rs-link', item.title, ' ↗')
  link.href = item.url
  link.target = '_blank'
  link.rel = 'external noopener noreferrer'
  link.referrerPolicy = 'no-referrer'
  link.setAttribute('aria-label', item.title + ' · ' + providers[item.provider] + ' (в новой вкладке)')
  const mark = button('mark', '', 'rs-mark')
  mark.dataset.id = item.id
  mark.setAttribute('aria-label', 'Закладка · ' + item.title)
  const meta = [providers[item.provider], item.format, item.year, languages[item.language]].filter(Boolean)
  const body = el('div', 'rs-body',
    el('div', 'rs-kicker', step || topics[item.topic]),
    el('h3', '', link),
    el('p', '', item.action),
    el('div', 'rs-meta', meta.join(' · '), ' · ', item.host, el('time', 'rs-when')))
  return el('li', 'rs-entry', body, mark)
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  const shell = el('div', 'rs-shell')
  shell.lang = 'ru'
  const modes = [button('route', 'Маршрут'), button('list', 'Каталог · ' + library.length), button('saved', 'Закладки')]
  const tabs = el('div', 'rs-tabs', ...modes)
  tabs.setAttribute('role', 'group')
  tabs.setAttribute('aria-label', 'Вид подборки')
  const notice = el('div', 'rs-notice')
  notice.setAttribute('role', 'status')
  const pick = select(goals.map(g => g.title))
  const steps = el('ol', 'rs-list rs-steps')
  const practice = el('section', 'rs-practice')
  const route = el('div', 'rs-route',
    el('div', 'rs-plan', field('Что потренировать', pick), steps, button('related', 'Все материалы по теме')),
    practice)

  const search = el('input')
  search.type = 'search'
  search.placeholder = 'Например, закон Ома'
  search.maxLength = 100
  const topic = select(topics, 'Все разделы')
  const provider = select(providers, 'Все источники')
  const language = select(languages, 'Оба языка')
  const filters = el('div', 'rs-filters', field('Поиск', search), field('Раздел', topic),
    field('Источник', provider), field('Язык', language))
  const count = el('span')
  count.setAttribute('role', 'status')
  const results = el('ul', 'rs-list rs-results')
  const empty = el('div', 'rs-empty')
  const catalogue = el('div', 'rs-catalogue', filters,
    el('div', 'rs-row', count, button('clear', 'Сбросить фильтры')), results, empty)
  const info = el('details', 'rs-info', el('summary', '', 'О ссылках · проверены ' + date(reviewed)),
    el('p', '', 'Доступ к отдельным функциям может зависеть от региона или регистрации. Подборка независимая. Упоминание источника не означает партнёрства или одобрения.'))
  shell.append(el('div', 'rs-row', tabs, button('offline', 'Задача без сети ↓', 'rs-offline')),
    el('p', 'rs-intro', 'Формат ЕГЭ сверяйте по документам ФИПИ за свой год. Материалы 2026 года — для повторения. Ссылки откроются в новой вкладке.'),
    notice, route, catalogue, info)
  root.replaceChildren(shell)

  let mode = 'route'
  let phase = 'loading'
  let saved = {}
  let answer, feedback, solution, next
  const goal = () => goals[pick.selectedIndex]
  const marks = createBookmarks(ctx, onState)

  function updateMarks() {
    for (const mark of shell.querySelectorAll('.rs-mark')) {
      const day = saved[mark.dataset.id]
      mark.textContent = day ? '★' : '☆'
      mark.title = day ? 'Убрать из закладок' : 'Добавить в закладки'
      mark.setAttribute('aria-pressed', String(Boolean(day)))
      mark.disabled = phase !== 'ready' && phase !== 'saving'
      const when = mark.parentElement.querySelector('time')
      when.textContent = day ? ' · В закладках с ' + date(day) : ''
      when.dateTime = day || ''
    }
  }

  function onState(state, value) {
    const changed = saved !== value
    const focused = document.activeElement
    const oldIndex = Array.from(results.querySelectorAll('.rs-mark')).indexOf(focused)
    phase = state
    saved = value
    modes[2].textContent = 'Закладки · ' + findSources({}, saved).length
    notice.replaceChildren()
    const issue = {
      unavailable: 'Не удалось загрузить закладки. Сохранение недоступно. Данные на экране могут отличаться от сохранённых.',
      unsaved: 'Изменения не сохранены. Повторите запись или загрузите сохранённые закладки, отменив изменения.',
      conflict: 'Закладки изменились в другой вкладке. Ваши изменения не сохранены. При загрузке они будут отменены.'
    }[phase]
    notice.classList.toggle('rs-error', Boolean(issue))
    if (issue) {
      notice.append(el('span', '', issue))
      if (phase === 'unsaved') notice.append(button('retry', 'Повторить запись'))
      notice.append(button('reload', 'Загрузить заново'))
    } else if (phase !== 'ready') {
      notice.append(phase === 'saving' ? 'Сохраняем закладки…' : 'Загружаем закладки…')
    }
    if (mode === 'saved' && changed) {
      showResults()
      if (oldIndex >= 0) {
        const buttons = results.querySelectorAll('.rs-mark')
        const target = buttons[Math.min(oldIndex, buttons.length - 1)] || modes[2]
        target.focus()
      }
    } else updateMarks()
  }

  function showResults() {
    const matches = findSources({ query: search.value, topic: topic.value,
      provider: provider.value, language: language.value }, mode === 'saved' ? saved : null)
    if (mode === 'saved') matches.sort((a, b) => saved[b.id].localeCompare(saved[a.id]))
    count.textContent = 'Найдено · ' + matches.length
    results.replaceChildren(...matches.map(item => entry(item)))
    empty.hidden = Boolean(matches.length)
    if (!matches.length && mode === 'saved' && ['loading', 'unavailable'].includes(phase)) {
      empty.textContent = 'Закладки ещё не загружены.'
    } else if (!matches.length) {
      if (mode === 'saved' && !findSources({}, saved).length) {
        empty.replaceChildren(el('p', '', 'В закладках пока пусто. Нажмите ☆ рядом с материалом.'), button('list', 'Открыть каталог'))
      } else empty.textContent = 'Совпадений нет. Измените запрос или сбросьте фильтры.'
    }
    updateMarks()
  }

  function resetFilters(section = '') {
    search.value = provider.value = language.value = ''
    topic.value = section
  }

  function show(view) {
    mode = view
    route.hidden = view !== 'route'
    catalogue.hidden = !route.hidden
    for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.action === view))
    if (!catalogue.hidden) showResults()
  }

  function lesson() {
    const g = goal()
    steps.replaceChildren(
      entry(byId.get('demo'), '01 · Сверьте требования'),
      entry(byId.get('fi-' + g.topic), '02 · Повторите тему'),
      entry(byId.get('ru-' + g.topic), '03 · Прочитайте разбор'),
      entry(byId.get('en-' + g.topic), 'Дополнительно · На английском'))
    updateMarks()
    answer = el('input')
    answer.type = 'text'
    answer.inputMode = 'decimal'
    answer.autocomplete = 'off'
    answer.maxLength = 14
    const row = el('div', 'rs-answer', field('Ответ, ' + g.unit, answer))
    if (g.value < 0) {
      const sign = button('sign', '±')
      sign.setAttribute('aria-label', 'Сменить знак ответа')
      row.append(sign)
    }
    row.append(el('button', 'primary', 'Проверить'))
    feedback = el('p', 'rs-feedback')
    feedback.setAttribute('role', 'status')
    next = button('next', 'Следующая задача')
    solution = el('details', '', el('summary', '', 'Решение'), el('p', '', g.solution))
    next.hidden = solution.hidden = true
    practice.replaceChildren(el('div', 'rs-kicker', 'Самопроверка · Без сети'),
      el('h3', '', g.name), diagram(g), el('p', '', g.prompt),
      el('form', '', row, feedback),
      el('details', '', el('summary', '', 'Подсказка'), el('p', '', g.hint)), solution, next,
      el('div', 'rs-meta', 'Авторская задача без оценки. Ответ не сохраняется.'))
  }

  function check(event) {
    event.preventDefault()
    const result = checkAnswer(goal(), answer.value)
    const right = result === 'right'
    answer.setAttribute('aria-invalid', String(result === 'invalid'))
    feedback.className = 'rs-feedback ' + (right ? 'rs-correct' : 'rs-error')
    feedback.textContent = right ? 'Верно!' : result === 'invalid'
      ? 'Введите число без единиц. Дробную часть отделите запятой.' : 'Пока не совпало. Проверьте ход решения и единицы.'
    solution.hidden = result === 'invalid'
    solution.open = right
    next.hidden = !right
  }

  function edit(event) {
    if (event.target === search) showResults()
    if (event.target === answer) {
      feedback.textContent = ''
      answer.removeAttribute('aria-invalid')
      next.hidden = solution.hidden = true
    }
  }
  function change(event) {
    if (event.target === pick) lesson()
    if (filters.contains(event.target)) showResults()
  }
  function click(event) {
    const b = event.target.closest('button[data-action]')
    if (!b) return
    const action = b.dataset.action
    if (['route', 'list', 'saved'].includes(action)) {
      if (mode !== action && mode !== 'route' && action !== 'route') resetFilters()
      show(action)
    } else if (action === 'clear') {
      resetFilters()
      showResults()
      search.focus()
    } else if (action === 'related') {
      resetFilters(goal().topic)
      show('list')
      search.focus()
    } else if (action === 'offline') {
      show('route')
      answer.focus({ preventScroll: true })
      practice.scrollIntoView({ block: 'start' })
    } else if (action === 'next') {
      pick.selectedIndex = (pick.selectedIndex + 1) % goals.length
      lesson()
      pick.focus()
    } else if (action === 'sign') {
      answer.value = /^[-−]/.test(answer.value) ? answer.value.slice(1) : '-' + answer.value.replace(/^\+/, '')
      edit({ target: answer })
      answer.focus()
    } else if (action === 'mark') marks.toggle(b.dataset.id)
    else if (action === 'reload') marks.reload()
    else if (action === 'retry') marks.retry()
  }
  function cleanup() {
    marks.dispose()
    shell.removeEventListener('click', click)
    shell.removeEventListener('input', edit)
    shell.removeEventListener('change', change)
    shell.removeEventListener('submit', check)
    ctx.signal.removeEventListener('abort', cleanup)
    shell.remove()
  }
  shell.addEventListener('click', click)
  shell.addEventListener('input', edit)
  shell.addEventListener('change', change)
  shell.addEventListener('submit', check)
  ctx.signal.addEventListener('abort', cleanup, { once: true })
  lesson()
  show('route')
  void marks.reload()
  return cleanup
}
