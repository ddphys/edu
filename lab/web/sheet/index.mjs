import {matches, printReady, question, settings, writer} from './model.mjs'
import {el, printOnly, prompt, studentPaper, teacherPaper} from './paper.mjs'

function button(label, action, cls = '', name = '') {
  const b = el('button', cls, label)
  b.type = 'button'
  if (name) b.setAttribute('aria-label', name)
  b.addEventListener('click', action)
  return b
}

function status() {
  const p = el('p', 'ws-note')
  p.setAttribute('role', 'status')
  return p
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  if (ctx.user.role !== 'teacher') {
    root.replaceChildren(el('p', '', 'Раздел доступен только преподавателю.'))
    return
  }
  const active = () => !ctx.signal.aborted && ctx.user.role === 'teacher'
  const reload = () => ctx.go('sheet')
  root.replaceChildren(el('p', '', 'Загружаем задания…'))
  let response, saved
  try {
    ;[response, saved] = await Promise.all([ctx.api('/bank'), ctx.load()])
  } catch {
    if (active()) root.replaceChildren(el('p', 'ws-warning', 'Не удалось загрузить банк или сохранённый лист.'),
      button('Повторить', reload))
    return
  }
  if (!active()) return
  const records = new Map(response.items.map(row => [row.id, row]))
  const bank = new Map(response.items.map(row => [row.id, question(row)]))
  const all = [...bank.values()]
  const topics = [...new Set(all.map(q => q.topic))].sort((a,b) => a.localeCompare(b, 'ru'))
  const state = settings(saved, topics)
  const {order} = state
  const saveStatus = status()
  const reset = button('Отменить несохранённые изменения и загрузить заново', reload)
  reset.hidden = true
  const save = writer(data => ctx.save(data), phase => {
    if (!active()) return
    const messages = {
      saving: 'Сохраняем…', saved: 'Сохранено',
      error: 'Не сохранено. До перезагрузки изменения останутся только на экране.',
      conflict: 'Не сохранено. Лист изменён в другой вкладке. Сохранение остановлено.'
    }
    saveStatus.textContent = messages[phase]
    reset.hidden = phase === 'saving' || phase === 'saved'
    saveStatus.className = reset.hidden ? 'ws-note' : 'ws-warning'
  })

  const search = el('input')
  search.type = 'search'
  search.placeholder = 'Название, тема или условие'
  const found = status()
  const results = el('ul', 'ws-list ws-results')
  const filters = el('fieldset', 'ws-tags', el('legend', '', 'Темы'))
  const inputs = topics.map(topic => {
    const box = el('input')
    box.type = 'checkbox'
    box.checked = state.topics.includes(topic)
    box.addEventListener('change', () => {
      state.topics = topics.filter((_, i) => inputs[i].checked)
      showBank()
      save(state)
    })
    filters.append(el('label', '', box, topic))
    return box
  })
  const clear = button('Сбросить фильтры', () => {
    search.value = ''
    inputs.forEach(box => { box.checked = false })
    state.topics = []
    showBank()
    save(state)
    search.focus()
  }, 'ws-link')
  search.addEventListener('input', () => showBank())
  const picker = el('section', 'ws-panel', el('h2', '', 'Банк заданий'),
    el('label', 'ws-search', 'Поиск', search), filters, el('div', 'ws-row', found, clear), results)

  const orderTitle = el('h2')
  const picked = el('ol', 'ws-list ws-picked')
  const feedback = status()
  const layout = el('fieldset', 'ws-layout', el('legend', '', 'Макет листа'))
  for (const [value, label] of [['A','Компактный'], ['B','С местом для решения']]) {
    const radio = el('input')
    radio.type = 'radio'
    radio.name = 'sheet-layout'
    radio.value = value
    radio.checked = state.layout === value
    radio.addEventListener('change', () => {
      if (!radio.checked) return
      state.layout = value
      showPaper()
      save(state)
    })
    layout.append(el('label', '', radio, el('strong', '', value), label))
  }
  const orderPanel = el('section', 'ws-panel', orderTitle, picked, feedback, layout,
    el('div', 'ws-row', saveStatus, reset))

  const preview = el('div', 'ws-preview')
  const printStudent = button('Печать листа ученика', () => print(false), 'primary')
  const printTeacher = button('Напечатать только ключ', () => print(true))
  const keyMenu = el('details', 'ws-disclosure', el('summary', '', 'Ключ для преподавателя'),
    el('p', 'ws-note', 'Отдельный документ с правильными ответами. Не выдавайте его ученикам.'), printTeacher)
  const toolbar = el('div', 'ws-tools',
    el('div', '', el('h2', '', 'Лист ученика'), el('p', 'ws-note',
      'Проверьте условия и варианты. Для PDF выберите «Сохранить как PDF» в окне печати.')),
    printStudent, keyMenu)

  const questions = () => order.map(({id}) => bank.get(id))
  function print(key) {
    if (!active() || !printReady(order, bank)) return
    try {
      const paper = key ? teacherPaper(order.map(({id}) => records.get(id))) : studentPaper(questions(), state.layout)
      printOnly(root, paper, active)
    } catch {
      if (active()) ctx.toast('Не удалось открыть печать. Дождитесь загрузки страницы и повторите.')
    }
  }

  function showPaper() {
    const ready = printReady(order, bank)
    printStudent.disabled = printTeacher.disabled = !ready
    keyMenu.open = false
    preview.replaceChildren(ready ? studentPaper(questions(), state.layout)
      : el('p', order.length ? 'ws-warning' : 'ws-note', order.length
        ? 'Печать приостановлена. Проверьте обновлённые задания или уберите недоступные.'
        : 'Добавьте задания из банка, чтобы увидеть лист.'))
  }

  const visible = new Map()
  function updateButtons() {
    const chosen = new Set(order.map(ref => ref.id))
    for (const [q, b] of visible) {
      const selected = chosen.has(q.id)
      b.textContent = selected ? 'В листе' : 'Добавить'
      b.setAttribute('aria-pressed', String(selected))
      b.setAttribute('aria-label', (selected ? 'В листе. Убрать: ' : 'Добавить: ') + q.title)
    }
  }

  function showBank() {
    visible.clear()
    results.replaceChildren()
    for (const q of all) {
      if (!matches(q, state.topics, search.value)) continue
      const add = button('', () => {
        const i = order.findIndex(ref => ref.id === q.id)
        if (i < 0) order.push({id:q.id, version:q.version})
        else order.splice(i, 1)
        changed((i < 0 ? 'Добавлено: ' : 'Убрано: ') + q.title)
      }, 'ws-toggle')
      visible.set(q, add)
      const details = el('details', '', el('summary', '', q.title), prompt(q, 'A'))
      const meta = q.topic + ' · Уровень ' + q.level + (q.draft ? ' · Черновик' : '')
      results.append(el('li', '', el('div', 'ws-row', el('p', 'ws-note', meta), add), details))
    }
    found.textContent = 'Найдено: ' + visible.size + ' из ' + all.length
    if (!visible.size) results.append(el('li', '', all.length
      ? 'Измените запрос или выберите другие темы.' : 'Банк пока пуст.'))
    updateButtons()
  }

  function showOrder() {
    const controls = []
    orderTitle.textContent = 'В листе: ' + order.length
    picked.replaceChildren()
    if (!order.length) picked.append(el('li', 'ws-note', 'Добавляйте задания в порядке печати. Порядок можно изменить стрелками.'))
    order.forEach((ref, i) => {
      const q = bank.get(ref.id)
      const name = q ? q.title : 'Недоступное задание № ' + ref.id
      const row = el('li', '', el('strong', '', (i+1) + '. ' + name))
      function move(delta) {
        const to = i + delta
        if (to < 0 || to >= order.length) return
        order.splice(i, 1)
        order.splice(to, 0, ref)
        const buttons = changed(name + ' · Позиция ' + (to+1) + ' из ' + order.length)[to]
        const target = delta < 0 ? buttons.up : buttons.down
        ;(target.disabled ? (delta < 0 ? buttons.down : buttons.up) : target).focus()
      }
      const up = button('↑', () => move(-1), '', 'Переместить выше: ' + name)
      const down = button('↓', () => move(1), '', 'Переместить ниже: ' + name)
      up.disabled = i === 0
      down.disabled = i === order.length - 1
      const remove = button('Убрать', () => {
        order.splice(i, 1)
        const after = changed('Убрано: ' + name)
        ;(after[Math.min(i, order.length-1)]?.remove ?? search).focus()
      }, '', 'Убрать: ' + name)
      row.append(el('div', 'ws-actions', up, down, remove))
      controls.push({up, down, remove})
      if (!q) row.append(el('p', 'ws-warning', 'Уберите задание из листа.'))
      else if (q.version !== ref.version) {
        const accept = button('Принять версию ' + q.version, () => {
          ref.version = q.version
          changed('Версия обновлена: ' + name)[i].remove.focus()
        })
        row.append(el('p', 'ws-warning', 'Версия ' + ref.version + ' недоступна. Проверьте новую' +
          (q.draft ? ' (черновик).' : '.')), prompt(q, 'A'), accept)
      } else if (q.draft) row.append(el('p', 'ws-note', 'Черновик · версия ' + q.version))
      picked.append(row)
    })
    return controls
  }

  function changed(message) {
    feedback.textContent = message
    updateButtons()
    showPaper()
    const controls = showOrder()
    save(state)
    return controls
  }

  showBank()
  showOrder()
  showPaper()
  root.replaceChildren(el('div', 'ws-editor', el('div', 'ws-grid', picker, orderPanel), toolbar), preview)
  const dispose = () => {
    root.replaceChildren()
    records.clear()
    bank.clear()
    visible.clear()
  }
  ctx.signal.addEventListener('abort', dispose, {once:true})
  return dispose
}
