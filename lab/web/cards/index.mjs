import { areas, kinds } from './deck.mjs'
import { addPersonal, dateLabel, dayAt, interval, limit, queue, rate, readState } from './review.mjs'

function element(tag, text, cls) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (cls) node.className = cls
  return node
}
function group(cls, ...children) {
  const div = element('div', undefined, cls)
  div.append(...children)
  return div
}
function label(text, field) {
  const node = element('label', text)
  node.append(field)
  return node
}
function button(text, click, cls) {
  const node = element('button', text, cls)
  node.type = 'button'
  node.addEventListener('click', click)
  return node
}
function select(entries, value, change) {
  const node = element('select')
  for (const [key, text] of Object.entries(entries)) {
    const item = element('option', text)
    item.value = key
    node.append(item)
  }
  node.value = value
  node.addEventListener('change', () => change(node.value))
  return node
}
function field(rows, maxLength, value, change) {
  const node = element('textarea')
  Object.assign(node, { rows, maxLength, value, autocomplete: 'off' })
  node.addEventListener('input', () => change(node.value))
  return node
}
function focus(node) {
  node.tabIndex = -1
  node.focus()
}
function blankDraft() {
  return { area: 'motion', kind: 'fact', question: '', answer: '' }
}
function when(day, today) {
  return (day === today + 1 ? 'завтра' : 'через ' + (day - today) + ' дн.') + ' · ' + dateLabel(day)
}

export async function mount(root, ctx) {
  let state, current, today, revealTimer, clock, busy = false, stopped = false
  let revealed = false, forgot = false, typed = '', readyAt = 0
  let creating = false, draft = blankDraft()
  const status = element('p', '', 'save-status')
  status.setAttribute('role', 'status')
  const recovery = element('div')
  const body = element('fieldset', undefined, 'body')
  body.setAttribute('aria-label', 'Повторение по карточкам')
  root.replaceChildren(status, recovery, body)

  function stop() {
    stopped = true
    clearTimeout(revealTimer)
    clearInterval(clock)
    ctx.signal.removeEventListener('abort', stop)
    root.replaceChildren()
  }
  if (ctx.signal.aborted) return stop
  ctx.signal.addEventListener('abort', stop, { once: true })

  function lock(value, message) {
    busy = value
    body.disabled = value
    body.setAttribute('aria-busy', String(value))
    status.textContent = message
    recovery.replaceChildren()
  }

  function failed(message, retry) {
    status.textContent = ''
    const warning = element('p', message)
    warning.setAttribute('role', 'alert')
    const reload = button('Загрузить сохранённое', () => load(true))
    const buttons = group('actions')
    if (retry) buttons.append(button('Повторить сохранение', retry, 'primary'))
    buttons.append(reload)
    recovery.replaceChildren(group('failure', warning, buttons))
    focus(warning)
  }

  async function load(reload = false) {
    if (stopped) return
    lock(true, 'Загружаем карточки…')
    try {
      const data = await ctx.load()
      if (stopped) return
      state = readState(data)
    } catch {
      if (!stopped) failed('Не удалось прочитать карточки. Сохранённые данные не изменены.')
      return
    }
    current = null
    lock(false, reload ? 'Загружены сохранённые данные.' : '')
    render(reload ? 'question' : '')
  }

  async function save(next, done, retry = false) {
    if (stopped || (busy && !retry)) return
    lock(true, 'Сохраняем…')
    try {
      await ctx.save(next)
    } catch (error) {
      if (stopped) return
      const conflict = error?.status === 409
      failed(conflict
        ? 'Данные изменились в другой вкладке. Сохранение не подтверждено. Загрузите последнюю версию и проверьте изменения.'
        : 'Сохранение не подтверждено. Повторите попытку или загрузите последнюю версию без этого изменения.',
        conflict ? null : () => save(next, done, true))
      return
    }
    if (stopped) return
    state = next
    lock(false, 'Сохранено')
    done()
  }

  function render(target) {
    clearTimeout(revealTimer)
    today = dayAt(state.zone)
    const list = queue(state, today)
    const active = current && [...list.due, ...list.fresh].find(c => c.id === current.id)
    if (!active) {
      current = list.current
      typed = ''
      revealed = forgot = false
      readyAt = Date.now() + 2000
    }
    const metrics = group('metrics')
    for (const [name, value] of [['К повторению', list.due.length], ['Новые', list.fresh.length],
      ['На потом', Object.keys(state.reviews).length - list.due.length]]) {
      metrics.append(group('metric', element('strong', String(value)), element('span', name)))
    }
    const panel = group('paper')
    const side = group('side')
    const layout = group('layout', panel, side)
    const mode = select({ typed: 'Письменно', quick: 'В уме' }, state.mode, value => {
      save({ ...state, mode: value }, () => render('mode'))
    })
    mode.disabled = revealed
    const schedule = select({fixed: 'Фиксированные', adaptive: 'Адаптивные'}, state.schedule, value => {
      save({ ...state, schedule: value }, () => render('schedule'))
    })
    const rule = state.schedule === 'fixed'
      ? 'Четыре коробки: 1, 3, 7 и 14 дней. После удачного ответа переходите в следующую. После ошибки — в первую.'
      : 'После удачного ответа интервал растёт с учётом прошлых ошибок и опоздания, до 14 дней. После ошибки — один день.'
    side.append(label('Способ ответа', mode), label('Интервалы', schedule), element('p', rule, 'note'),
      element('p', 'Смена режима не сдвигает назначенные даты.', 'note'))
    const next = list.next === null ? 'Дата появится после самооценки.' : when(list.next, today)
    side.append(group('next', element('strong', 'Следующая дата повтора'), element('p', next),
      element('small', 'Часовой пояс: ' + state.zone)))
    const creator = makeCreator()
    body.replaceChildren(metrics, layout, creator)
    const heading = current ? study(panel, current) : element('h2', 'На сегодня всё')
    if (!current) panel.append(heading, element('p', 'Следующее повторение — ' + next + '.'))
    if (target === 'question') focus(heading)
    if (target === 'mode') mode.focus()
    if (target === 'schedule') schedule.focus()
    if (target === 'answer') focus(panel.querySelector('h3'))
  }

  function study(panel, card) {
    const previous = state.reviews[card.id]
    const reason = !previous ? 'Новая' : previous.due < today
      ? 'Срок прошёл · ' + dateLabel(previous.due)
      : previous.again ? 'После ошибки' : 'По расписанию'
    const meta = group('meta', element('span', areas[card.area], 'topic'), element('span', kinds[card.kind]),
      element('span', reason))
    if (card.id.startsWith('p')) meta.append(element('span', 'Своя'))
    const heading = element('h2', card.question)
    panel.append(meta, heading)
    if (previous) panel.append(element('p', 'Прошлый интервал: ' + previous.gap + ' дн. · Ошибок: ' +
      previous.misses + (state.schedule === 'fixed' ? ' · Коробка ' + (previous.box + 1) + ' из 4' : ''), 'note'))
    if (revealed) {
      if (typed.trim() && state.mode === 'typed') panel.append(group('response',
        element('strong', 'Ваш ответ'), element('p', typed)))
      panel.append(group('answer', element('h3', 'Ответ для сверки'), element('p', card.answer)))
      const actions = group('ratings')
      panel.append(element('p', forgot ? 'Вернитесь к вопросу завтра.' :
        'Сравните ход решения, условия и единицы. Как вы ответили без подсказки?', 'note'), actions)
      for (const again of (forgot ? [true] : [true, false])) {
        const gap = interval(previous, state.schedule, again, today)
        const choice = button(again ? 'Нужен повтор' : 'Вспомнил верно', () => {
          if (busy || stopped || current !== card || !revealed) return
          const now = Date.now()
          if (dayAt(state.zone, now) !== today) return render('answer')
          const next = rate(state, card.id, again, now)
          save(next, () => {
            status.textContent = 'Сохранено. Повтор этой карточки — ' + dateLabel(next.reviews[card.id].due) + '.'
            current = null
            render('question')
          })
        }, again && !forgot ? '' : 'primary')
        choice.append(element('small', when(today + gap, today)))
        actions.append(choice)
      }
      return heading
    }

    function reveal(skip) {
      if (stopped || busy || current !== card || revealed || Date.now() < readyAt) return
      if (!skip && state.mode === 'typed' && !typed.trim()) return
      revealed = true
      forgot = skip
      render('answer')
    }
    const show = button('Показать ответ', () => reveal(false), 'primary')
    const skip = button('Не помню', () => reveal(true))
    const hint = element('p', '', 'note')
    function refresh() {
      const waiting = readyAt - Date.now()
      const written = state.mode === 'typed'
      skip.disabled = waiting > 0
      show.disabled = waiting > 0 || (written && !typed.trim())
      hint.textContent = waiting > 0 ? 'Сначала вспомните ответ. Сверка через ' + Math.ceil(waiting / 1000) + ' с.'
        : written ? 'Текст виден только вам и не сохраняется. Оцените ответ сами.' : 'Ответьте про себя, затем сверьтесь.'
      clearTimeout(revealTimer)
      if (waiting > 0) revealTimer = setTimeout(refresh, Math.min(1000, waiting))
    }
    if (state.mode === 'typed') {
      const input = field(3, 1200, typed, value => { typed = value; refresh() })
      panel.append(label('Ваш ответ', input))
    }
    refresh()
    panel.append(hint, group('actions', show, skip))
    return heading
  }

  function makeCreator() {
    const details = element('details')
    const summary = element('summary', 'Свои карточки · ' + state.personal.length + ' из ' + limit)
    details.open = creating
    details.addEventListener('toggle', () => { if (body.contains(details)) creating = details.open })
    details.append(summary)
    if (state.personal.length >= limit) {
      details.append(element('p', 'Достигнут лимит личных карточек.'))
      return details
    }
    const area = select(areas, draft.area, v => { draft.area = v })
    const kind = select(kinds, draft.kind, v => { draft.kind = v })
    const question = field(2, 300, draft.question, v => { draft.question = v })
    const answer = field(3, 600, draft.answer, v => { draft.answer = v })
    const error = element('p', '', 'validation')
    error.setAttribute('role', 'alert')
    const create = button('Добавить карточку', () => {
      if (busy || stopped) return
      if (!draft.question.trim() || !draft.answer.trim()) {
        error.textContent = 'Заполните вопрос и ответ.'
        return (!draft.question.trim() ? question : answer).focus()
      }
      let next
      try { next = addPersonal(state, draft) }
      catch { error.textContent = 'Не хватает места. Сократите текст карточки.'; return }
      save(next, () => {
        draft = blankDraft()
        creating = false
        if (!revealed && !typed.trim()) current = null
        status.textContent = 'Карточка сохранена и добавлена в очередь новых.'
        render('question')
      })
    }, 'primary')
    details.append(element('p', 'Сохраните свой вопрос и пояснение для самопроверки. Не указывайте личные данные.', 'note'),
      group('pair', label('Раздел', area), label('Тип', kind)), label('Вопрос', question),
      label('Ответ с пояснением', answer), error, create)
    return details
  }

  await load()
  if (!stopped) clock = setInterval(() => {
    if (state && !busy && today !== dayAt(state.zone)) {
      const focused = document.activeElement
      const fields = [...body.querySelectorAll('textarea, select, button, summary')].reverse()
      const position = fields.indexOf(focused)
      const range = focused?.tagName === 'TEXTAREA' ? [focused.selectionStart, focused.selectionEnd] : null
      if (!revealed && !typed.trim() && position < 0) current = null
      status.textContent = 'Наступил новый день. Даты повторения обновлены.'
      render('')
      const replacement = [...body.querySelectorAll('textarea, select, button, summary')].reverse()[position]
      if (replacement && replacement.tagName === focused?.tagName) {
        replacement.focus({ preventScroll: true })
        if (range) replacement.setSelectionRange(...range)
      }
    }
  }, 15000)
  return stop
}
