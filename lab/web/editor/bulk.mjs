import { inspect, jsonTemplate, prepareImport, tsvTemplate } from './imports.mjs'
import { keySummary, kindOf, kinds } from './tasks.mjs'
import { button, el, field, liveNotice } from './ui.mjs'

function previewRow({ row, task, error, title, duplicate }, format) {
  const where = row ? (format === 'TSV' ? 'Строка ' : 'Задача ') + row : format
  if (error) {
    return el('div', 'ed-row-error', el('strong', '', where + (title ? ' · ' + title : '')), el('p', '', error))
  }
  const summary = el('summary', '', el('span', 'ed-note', where + ' · ' + task.topic + ' · Уровень ' + task.level),
    el('strong', '', task.title), el('span', 'ed-key', kinds[kindOf(task)] + ' · ' + keySummary(task)))
  if (duplicate) summary.append(el('span', 'ed-duplicate', 'Совпадает условие — ' + duplicate + '. Будет создана отдельная задача.'))
  const details = el('details', 'ed-row', summary, el('p', 'ed-prose', task.text))
  if (task.options) {
    details.append(el('ol', '', ...task.options.map((value, i) =>
      el('li', '', (task.correct.includes(i) ? '✓ ' : '') + value))))
  }
  task.hints.forEach((hint, i) => details.append(el('p', 'ed-prose', 'Подсказка ' + (i + 1) + ' · ' + hint)))
  details.append(el('p', 'ed-prose', 'Решение · ' + task.solution))
  return details
}

export function createBulk({ request, onImported, checkBank, openItem, readBank }) {
  const area = el('textarea', 'ed-paste')
  area.rows = 7
  area.spellcheck = false
  area.autocomplete = 'off'
  area.placeholder = 'Вставьте таблицу с первой строкой заголовков или список задач JSON'
  const notice = liveNotice()
  const summary = liveNotice('status')
  const rows = el('div', 'ed-import-list')
  const controls = el('div', 'ed-line')
  const preview = button('Проверить', review, '', 'check')
  const send = button('Создать черновики', submit, 'primary')
  const templates = el('div', 'ed-line',
    button('Шаблон TSV', () => fill(tsvTemplate)), button('Пример JSON', () => fill(jsonTemplate)))
  const instructions = el('details', 'ed-help', el('summary', '', 'Как заполнить таблицу'),
    el('p', '', 'Скопируйте шаблон в таблицу, замените примеры и вставьте до 100 строк вместе с заголовками. Разделитель столбцов — табуляция. Порядок столбцов свободный.'),
    el('p', '', 'Обязательные столбцы — title, topic, level, text, solution. Для числа добавьте answer и при желании tolerance. Укажите единицы в условии. В TSV подходят 1,5 и 1.5. В JSON используйте 1.5 или строку «1,5».'),
    el('p', '', 'Для ответа по частям заполните parts вместо answer и tolerance. Для выбора укажите type = choice, options, multiple и correct. Списки в ячейках пишите в формате JSON. В hints можно вставить одну подсказку обычным текстом.'),
    el('p', '', 'В correct нумерация с нуля. Например, [0, 2] — первый и третий варианты. Сверьте тексты ответов в предпросмотре. Нажмите на задачу, чтобы раскрыть решение.'))
  const node = el('section', 'ed-card ed-bulk',
    el('div', 'ed-line ed-between', el('h3', '', 'Пакетный импорт'), templates),
    el('p', 'ed-note', 'Сначала проверьте все строки. Задачи добавятся вместе как черновики.'), instructions,
    field('Таблица TSV или список JSON', area), controls, notice, summary, rows)
  let report, pending
  function update() {
    preview.disabled = !area.value.trim() || !!pending
    send.disabled = !report?.ready
    send.textContent = pending ? 'Повторить запрос' : report?.ready ? 'Создать черновики · ' + report.rows.length : 'Создать черновики'
    area.readOnly = !!pending
    templates.hidden = !!pending
    controls.replaceChildren(preview, send)
  }
  function invalidate() {
    if (pending) return
    report = null
    rows.replaceChildren()
    notice.replaceChildren()
    summary.replaceChildren()
    update()
  }
  area.addEventListener('input', invalidate)
  function fill(template) {
    if (pending) return
    function replace() {
      area.value = template
      invalidate()
      area.focus()
      area.select()
    }
    if (!area.value.trim()) return replace()
    notice.replaceChildren('Заменить вставленный текст примером?', el('div', 'ed-line',
      button('Заменить', replace), button('Отмена', () => notice.replaceChildren())))
  }
  function review() {
    if (pending) return
    notice.replaceChildren()
    report = inspect(area.value, readBank())
    const failed = report.rows.filter(r => r.error).length
    summary.textContent = failed ? 'Ошибок — ' + failed + '. Импорт заблокирован. Исправьте их и повторите проверку.'
      : 'Проверено задач — ' + report.rows.length + '. Сверьте ответы до создания черновиков.'
    summary.classList.toggle('ed-good', report.ready)
    rows.replaceChildren(...report.rows.map(r => previewRow(r, report.format)))
    update()
  }
  function unlock() {
    notice.replaceChildren('Запрос мог уже пройти. Новый импорт может создать копии.',
      el('div', 'ed-line', button('Начать новый импорт', () => {
        pending = null
        invalidate()
        area.focus()
      }), button('Отмена', uncertain)))
  }
  function uncertain() {
    notice.replaceChildren('Нет подтверждения импорта. Сверьте банк или повторите тот же запрос с прежним номером.',
      el('div', 'ed-line', button('Сверить с банком', checkBank), button('Изменить данные', unlock)))
  }
  function submit() {
    if (!report?.ready) return
    // Keep the checked payload and UUID until the operation has a definite outcome.
    pending ??= JSON.stringify(prepareImport(report))
    update()
    request('/import', JSON.parse(pending), result => {
      if (!Array.isArray(result?.items) || result.items.length !== report.rows.length) return uncertain()
      const items = result.items
      pending = null
      area.value = ''
      invalidate()
      onImported(items)
      summary.classList.add('ed-good')
      summary.textContent = 'Создано черновиков — ' + items.length + '. Откройте задачу для проверки и публикации.'
      rows.replaceChildren(...items.map(item => button('№' + item.id + ' · ' + item.task.title,
        () => openItem(item), 'ed-imported')))
    }, err => {
      if (!(err.status >= 400 && err.status < 500) || err.status === 408) return uncertain()
      pending = null
      invalidate()
      notice.replaceChildren(err.message, el('div', 'ed-line', button('Обновить банк', checkBank)))
    })
  }
  update()
  return { node, area, hasInput: () => !!area.value.trim() }
}
