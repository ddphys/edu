import { cases } from './cases.mjs'
import { figure } from './figures.mjs'
import { modes, marks, prompts, limits, openBook, currentEntry, entryKey, canCompare, createSaver } from './notebook.mjs'

const modeNames = ['Самопроверка', 'Найти ошибку']
const markNames = ['Без отметки', 'Есть в тексте', 'Дополню', 'Есть вопрос', 'Иной способ']

function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}
const box = (cls, ...children) => el('div', cls, ...children)
const p = (text, cls = '') => el('p', cls, text)
const heading = text => el('h3', '', text)
function button(text, fn, cls = '') {
  const b = el('button', cls, text)
  b.type = 'button'
  b.addEventListener('click', fn)
  return b
}
function group(name, cls) {
  const node = box(cls)
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', name)
  return node
}

function solution(item) {
  const details = el('details', 'wr-solution', el('summary', '', 'Один из способов решения'),
    heading('Данные в СИ'), p(item.si))
  details.open = true
  item.steps.forEach(([title, reason, math], i) => {
    details.append(heading(`${i + 1}. ${title}`), p(reason), p(math, 'wr-math'))
  })
  details.append(p('Ответ', 'wr-label'), p(item.answer, 'wr-answer'), heading('Проверка'), p(item.check))
  return details
}

function correction(item, entry) {
  const { first, lines, why, fix } = item.flaw
  return box('wr-correction',
    box('wr-wrong', heading('Первая ошибка в строке ' + first),
      p(entry.pick === first ? 'Вы нашли первый неверный шаг.' : 'Вы выбрали строку ' + entry.pick + '.'),
      p(lines[first - 1], 'wr-quote'),
      el('details', '', el('summary', '', 'Весь черновик с ошибкой'),
        el('ol', '', ...lines.map(line => el('li', '', line))))),
    box('wr-fix', heading('Как исправить'), p(why), p(fix)))
}

export async function mount(root, ctx) {
  let book, saver, stopped = false, loading = false, loadFailed = false
  const alert = box('wr-alert')
  alert.setAttribute('role', 'alert')
  const status = el('span', 'wr-status')
  status.setAttribute('role', 'status')
  const recovery = button('Как сохранить записи', () => {
    alert.tabIndex = -1
    alert.focus()
    alert.scrollIntoView({block: 'start'})
  })
  const feedback = box('wr-feedback', status, recovery)
  const page = box('wr-page')
  root.replaceChildren(alert, page)

  function report(state) {
    const captions = {
      ready: 'Автосохранение в этом профиле', pending: 'Есть изменения',
      saving: 'Сохраняем…', saved: 'Сохранено в этом профиле'
    }
    const warnings = {
      conflict: 'В другой вкладке появилась новая версия. Здесь изменения не сохранены. Скопируйте нужные записи перед загрузкой.',
      failed: 'Не удалось сохранить изменения. Не закрывайте раздел, пока не сохраните или не скопируете свои записи.',
      large: 'Изменения не сохранены. Сократите текст, чтобы уложиться в объём тетради.',
      load: 'Не удалось открыть записи. Сохранение приостановлено, чтобы не потерять данные.'
    }
    if (stopped) return
    status.textContent = captions[state] || 'Не сохранено'
    alert.hidden = !warnings[state]
    recovery.hidden = alert.hidden
    alert.replaceChildren()
    if (alert.hidden) return
    const actions = box('wr-row')
    alert.append(p(warnings[state]), actions)
    if (state === 'failed') actions.append(button('Повторить сохранение', () => saver.retry()))
    actions.append(button('Загрузить заново', () => {
      if (!saver?.dirty()) return void load()
      const confirm = button('Заменить записи', load)
      actions.replaceChildren(p('Все несохранённые правки в этой мастерской будут потеряны.'),
        confirm, button('Отмена', () => report(state)))
      confirm.focus()
    }))
  }

  async function load() {
    if (loading || stopped) return
    loading = true
    page.inert = true
    alert.hidden = false
    alert.replaceChildren('Загружаем записи…')
    try {
      const loaded = openBook(await ctx.load())
      if (stopped) return
      saver?.close()
      book = loaded
      saver = createSaver(data => ctx.save(data), report)
      loadFailed = false
    } catch {
      loadFailed = true
      report('load')
      return
    } finally {
      loading = false
      page.inert = false
    }
    report('ready')
    draw()
  }

  function save(now = true) {
    if (!stopped && !loading && !loadFailed) saver.update(book, now)
  }
  function choose(mode, id, focus) {
    if (mode === book.mode && id === book.id) return
    book.mode = mode
    book.id = id
    save()
    draw(focus)
  }

  function toolbar() {
    const switcher = group('Режим работы', 'wr-modes')
    const tasks = group('Выбор задачи', 'wr-tasks')
    tasks.append(el('span', 'wr-small', 'Задача'))
    modes.forEach((mode, i) => {
      const b = button(modeNames[i], () => choose(mode, book.id, 'mode'))
      b.setAttribute('aria-pressed', String(mode === book.mode))
      switcher.append(b)
    })
    cases.forEach((item, i) => {
      const b = button(String(i + 1), () => choose(book.mode, item.id, 'task'))
      const entry = book.entries[entryKey(book, item.id)]
      const note = entry?.revision.trim() ? 'есть правки' : entry?.revealed ? 'разбор открыт'
        : entry?.draft.trim() || entry?.pick ? 'есть черновик' : ''
      b.title = [i + 1 + '. ' + item.topic, item.title, note].filter(Boolean).join(' · ')
      b.setAttribute('aria-label', b.title)
      b.setAttribute('aria-pressed', String(item.id === book.id))
      if (note) b.className = 'wr-started'
      tasks.append(b)
    })
    return box('wr-tools', switcher, tasks)
  }

  function editor(entry, field, title, placeholder, onEdit) {
    const area = el('textarea', 'wr-input')
    area.rows = field === 'draft' ? 6 : 5
    area.maxLength = limits[book.mode][field]
    area.placeholder = placeholder
    area.value = entry[field]
    const count = el('span', 'wr-count')
    function updateCount() {
      count.textContent = area.value.length + ' / ' + area.maxLength
    }
    updateCount()
    area.addEventListener('input', () => {
      entry[field] = area.value
      updateCount()
      onEdit?.()
      save(false)
    })
    area.addEventListener('blur', () => { if (!stopped) void saver.flush() })
    return el('label', 'wr-editor', el('span', 'wr-between', el('strong', '', title), count), area)
  }

  function draft(item, entry) {
    const flaw = book.mode === 'flaw'
    const reveal = button(flaw ? 'Разобрать ошибку' : 'Сравнить с решением', () => {
      if (!canCompare(book.mode, entry, item)) return
      entry.revealed = true
      save()
      draw('compare')
    }, 'primary')
    function gate() {
      reveal.disabled = !canCompare(book.mode, entry, item)
    }
    gate()
    const plan = box('wr-plan')
    if (flaw) {
      const lines = el('fieldset', 'wr-lines', el('legend', '', 'Черновик с ошибкой'),
        p('Выберите первую неверную строку. Следующие шаги могут опираться на неё.', 'wr-small'))
      item.flaw.lines.forEach((line, index) => {
        const radio = el('input')
        radio.type = 'radio'
        radio.name = 'written-line'
        radio.checked = entry.pick === index + 1
        radio.addEventListener('change', () => {
          entry.pick = index + 1
          gate()
          save()
        })
        lines.append(el('label', 'wr-line', radio, el('span', '', (index + 1) + '. ' + line)))
      })
      plan.append(lines)
    } else {
      const list = el('ol', 'wr-guide')
      for (const step of [
        'Поясните обозначения на схеме и запишите данные в СИ.',
        item.prompt,
        'Назовите законы и условия их применимости. Покажите расчёт и ответ с единицами.'
      ]) list.append(el('li', '', step))
      plan.append(heading('План решения'), list)
    }
    const input = editor(entry, 'draft', flaw ? 'Ваше объяснение' : 'Ваш черновик',
      flaw ? 'Какое условие нарушено? Как исправить этот шаг?' :
        'Запишите ход решения здесь или перенесите основные шаги из тетради.', gate)
    return box('wr-draft', plan, box('wr-write', input,
      p(flaw ? 'Выберите строку и напишите объяснение, чтобы открыть разбор.' :
        'Разбор откроется после вашей записи. Черновик останется для сравнения.', 'wr-small'),
      box('wr-between', reveal, feedback)))
  }

  function compare(item, entry) {
    const check = box('wr-review', heading('Сверьте ход мысли'),
      p('Найдите в своём тексте строку для каждого пункта. Отметки по желанию. Другой обоснованный способ тоже подходит.', 'wr-small'))
    prompts(item, book.mode).forEach((prompt, i) => {
      const select = el('select')
      marks.forEach((mark, j) => {
        const option = el('option', '', markNames[j])
        option.value = mark
        select.append(option)
      })
      select.value = entry.checks[i]
      select.addEventListener('change', () => {
        entry.checks[i] = select.value
        save()
      })
      check.append(el('label', 'wr-mark', el('span', '', prompt), select))
    })
    const raw = p(entry.draft, 'wr-raw')
    raw.tabIndex = 0
    const original = box('wr-original', heading('Первый черновик'), raw)
    const write = button('Сохранить правки', () => {
      if (recovery.hidden) void saver.flush()
      else recovery.click()
    })
    const revision = box('wr-revision', editor(entry, 'revision', 'Ваша новая версия',
      'Уточните спорный шаг. Какое условие позволяет применить закон? Запишите исправление и ответ.', null),
      box('wr-between', write, feedback))
    const result = box('wr-result')
    if (book.mode === 'flaw') result.append(correction(item, entry))
    result.append(box('wr-comparison', original, solution(item)), box('wr-comparison', check, revision),
      box('wr-change', heading('Если изменить условие'), p(item.change[0]),
        el('details', '', el('summary', '', 'Сверить прогноз'), p(item.change[1]))))
    const next = cases[(cases.indexOf(item) + 1) % cases.length]
    const actions = box('wr-row')
    const reset = button('Начать заново', () => {
      const confirm = button('Очистить эту попытку', () => {
        delete book.entries[entryKey(book)]
        save()
        draw('title')
      })
      actions.replaceChildren(p('Удалить обе версии и отметки только для этой задачи в этом режиме?'),
        confirm, button('Отмена', () => { actions.replaceChildren(reset); reset.focus() }))
      confirm.focus()
    })
    actions.append(reset)
    result.append(box('wr-between', actions, button('К задаче ' + (cases.indexOf(next) + 1) + ' →',
      () => choose(book.mode, next.id, 'title'), 'primary')))
    return result
  }

  function draw(focus) {
    const item = cases.find(c => c.id === book.id)
    const entry = currentEntry(book)
    const title = el('h2', '', item.title)
    const problem = box('wr-problem', box('wr-statement',
      p(item.topic + ' · ' + (cases.indexOf(item) + 1) + ' из ' + cases.length, 'wr-label'),
      title, p(item.condition), p(item.ask, 'wr-question')), box('wr-sketch', figure(item)))
    const content = entry.revealed ? compare(item, entry) : draft(item, entry)
    page.replaceChildren(toolbar(), problem, content,
      p('Авторские задачи для подготовки к ЕГЭ. Самопроверка без баллов. Текст решения не оценивается автоматически.', 'wr-foot'))
    if (focus === 'mode' || focus === 'task') {
      page.querySelector('.wr-' + focus + 's [aria-pressed="true"]').focus()
    } else if (focus) {
      const target = focus === 'compare' ? content : title
      target.tabIndex = -1
      target.focus({preventScroll: true})
      target.scrollIntoView({block: 'start'})
    }
  }

  function leave(event) {
    if (saver?.dirty()) {
      event.preventDefault()
      event.returnValue = true
    }
  }
  function cleanup() {
    if (stopped) return
    stopped = true
    ctx.signal.removeEventListener('abort', cleanup)
    window.removeEventListener('beforeunload', leave)
    saver?.close()
    root.replaceChildren()
  }
  if (!ctx.signal.aborted) {
    ctx.signal.addEventListener('abort', cleanup, {once: true})
    window.addEventListener('beforeunload', leave)
    await load()
  } else cleanup()
  return cleanup
}
