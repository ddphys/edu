const maxBytes = 2_097_152
const quantity = n => n + ' ' + (n % 100 >= 11 && n % 100 <= 14 ? 'задач'
  : n % 10 === 1 ? 'задача' : [2, 3, 4].includes(n % 10) ? 'задачи' : 'задач')

function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (cls) node.className = cls
  return node
}

function button(label, click, cls) {
  const node = el('button', label, cls)
  node.type = 'button'
  node.addEventListener('click', click)
  return node
}

function feedback() {
  const line = el('p', '', 'transfer-feedback')
  line.setAttribute('role', 'status')
  return (message = '', error = false) => {
    line.textContent = message
    line.classList.toggle('error', error)
    return line
  }
}

function download(data, label) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }))
  const a = el('a')
  a.href = url
  a.download = 'DDFizz-' + label + '-' + new Date().toISOString().slice(0, 10) + '.json'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exporter(ctx, teacher) {
  const panel = el('section', '', 'transfer-panel transfer-export')
  const status = feedback()
  const action = button(teacher ? 'Скачать банк' : 'Скачать прогресс', async () => {
    action.disabled = true
    status('Собираем файл…')
    try {
      const data = await ctx.api(teacher ? '/bank-export' : '/progress-export')
      if (ctx.signal.aborted) return
      if (data.partial || data.issues?.length) {
        status('Часть записей повреждена. Загрузка отменена. Обратитесь к администратору.', true)
        return
      }
      download(data, teacher ? 'private-bank' : 'progress')
      status('В файле ' + quantity(data.items.length) + '. Проверьте папку загрузок.')
    } catch (e) {
      status(e.message, true)
    } finally {
      action.disabled = false
      if (!ctx.signal.aborted) action.focus()
    }
  }, teacher ? 'transfer-secondary' : 'primary')
  panel.append(el('h2', teacher ? 'Копия банка задач' : 'Мой прогресс'),
    el('p', teacher
      ? 'Все версии задач, включая черновики, ответы и решения. Сохраните JSON в личной папке. Не отправляйте его ученикам.'
      : 'В файле JSON будут только темы, названия заданий, их статус и настройка показа XP.'),
    action, status())
  return panel
}

function filePicker(title, filename, invalidate) {
  const label = el('label', '', 'transfer-picker')
  const input = el('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.setAttribute('aria-label', title + ' · ' + filename)
  const name = el('span', filename)
  label.append(el('strong', title), name, el('span', 'Выбрать файл', 'transfer-link'), input)
  input.onchange = () => {
    const file = input.files[0]
    name.textContent = file?.name || filename
    label.classList.toggle('selected', Boolean(file))
    invalidate()
  }
  return { label, input }
}

const errors = {
  invalid_json: 'Не удалось прочитать JSON. Проверьте синтаксис и кодировку UTF-8.',
  number_precision: 'Число теряет точность. Проверьте его запись.',
  too_deep: 'Слишком много уровней вложенности.',
  duplicate_field: 'Поле встречается несколько раз в одном объекте.',
  expected_object: 'Здесь нужен объект JSON.',
  unsupported_field: 'Есть неподдерживаемое поле.',
  invalid_list_or_length: 'Проверьте список и число элементов.',
  missing_entry: 'В списке пропущен элемент.',
  expected_string: 'Здесь нужен текст.',
  empty_or_too_long: 'Проверьте, заполнено ли поле и не слишком ли длинный текст.',
  unsupported_image: 'Задачи со встроенными изображениями пока не поддерживаются.',
  invalid_id: 'Проверьте идентификатор.',
  duplicate_id: 'Идентификатор повторяется.',
  invalid_level: 'Сложность должна быть от 1 до 5.',
  invalid_number: 'Ответ должен быть числом по модулю до 10¹² включительно.',
  invalid_tolerance: 'Допуск должен быть от 0 до 10¹².',
  duplicate_option: 'Повторяется вариант ответа.',
  invalid_multiple: 'Проверьте настройку множественного выбора.',
  invalid_selection: 'Проверьте номера верных вариантов и режим выбора.',
  unsupported_type: 'Поддерживаются число и выбор ответа.',
  unsupported_attachment: 'Задачи с отправкой фотографий пока не поддерживаются.',
  unsupported_rubric: 'Задачи с критериями ручной проверки пока не поддерживаются.',
  hint_mismatch: 'Число подсказок различается в двух файлах.',
  unsupported_format: 'Выберите файлы курса в формате 1.',
  unsupported_quiz: 'Вопросы к видео пока не поддерживаются.',
  too_many_tasks: 'В пакете должно быть не более 100 задач.',
  nested_group: 'Вложенные группы задач пока не поддерживаются.',
  missing_key: 'Для задачи нет ответа в answers.json.',
  duplicate_task: 'Задача полностью совпадает с другой в этом пакете.',
  orphan_key: 'Для ответа нет задачи в course.json.',
  no_tasks: 'В выбранном курсе нет задач.',
  batch_too_large: 'Пакет слишком большой. Разделите его на несколько частей.',
}

function issueMessage({ code, path }) {
  return (errors[code] || 'Проверьте содержание файлов.') + ' Путь в данных · ' + path +
    (/\.\d+/.test(path) ? ' (нумерация с нуля).' : '.')
}

function taskRow(task, index) {
  const row = el('details')
  const title = el('summary')
  title.append(el('b', (index + 1) + '. ' + task.title),
    el('span', task.topic + ' · ' + (task.type === 'choice' ? 'Выбор ответа' : 'Число') + ' · Сложность ' + task.level))
  const contents = el('div', '', 'transfer-task')
  contents.append(el('p', task.text))
  if (task.options) {
    const list = el('ol')
    for (const option of task.options) list.append(el('li', option))
    contents.append(list)
  }
  const decimal = n => String(n).replace('.', ',')
  const value = part => decimal(part.answer) + (part.tolerance ? ' ± ' + decimal(part.tolerance) : '')
  const key = task.type === 'choice' ? task.correct.map(i => '№ ' + (i + 1)).join(', ')
    : task.parts ? task.parts.map(p => p.label + ' = ' + value(p)).join(' · ') : value(task)
  contents.append(el('strong', 'Ответ · ' + key))
  for (const hint of task.hints) contents.append(el('p', 'Подсказка · ' + hint))
  contents.append(el('p', 'Решение · ' + task.solution))
  row.append(title, contents)
  return row
}

async function read(file) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
  } catch {
    throw new Error('Не удалось прочитать файл. Выберите JSON в кодировке UTF-8.')
  }
}

function importer(ctx) {
  const panel = el('section', '', 'transfer-panel')
  const status = feedback()
  const preview = el('section', '', 'transfer-preview')
  let revision = 0
  function invalidate() {
    revision++
    preview.replaceChildren()
    status()
  }
  const course = filePicker('Условия', 'course.json', invalidate)
  const answers = filePicker('Ответы и решения', 'answers.json', invalidate)
  const files = el('div', '', 'transfer-files')
  files.append(course.label, answers.label)
  const actions = el('div', '', 'transfer-actions')
  const inspect = button('Проверить файлы', () => check(false), 'primary')
  const example = button('Открыть пример', () => check(true), 'transfer-secondary')
  actions.append(inspect, example)
  const controls = [inspect, example, course.input, answers.input]
  function busy(disabled) {
    for (const control of controls) control.disabled = disabled
  }
  function review({ tasks, requestId }, sample) {
    const heading = el('h3', (sample ? 'Пример' : 'К переносу') + ' · ' + quantity(tasks.length))
    heading.tabIndex = -1
    preview.append(heading, el('p', 'Откройте строки и сверьте ответы. В банк попадут только черновики. Повтор того же пакета не создаст копий.'))
    for (const [i, task] of tasks.entries()) preview.append(taskRow(task, i))
    const bar = el('div', '', 'transfer-actions')
    const saved = feedback()
    const cancel = button('Отменить', () => {
      invalidate()
      inspect.focus()
    }, 'transfer-secondary')
    const commit = button('Сохранить черновики', async () => {
      busy(true)
      commit.disabled = cancel.disabled = true
      saved('Сохраняем…')
      try {
        const { items } = await ctx.api('/import', { tasks, requestId })
        if (ctx.signal.aborted) return
        invalidate()
        for (const picker of [course, answers]) {
          picker.input.value = ''
          picker.input.onchange()
        }
        status('Пакет сохранён в банке · ' + quantity(items.length) + '. Повторный запрос возвращает тот же пакет.')
        const open = button('Перейти в банк задач', () => ctx.go('editor'), 'primary')
        preview.append(open)
        open.focus()
      } catch (e) {
        if (ctx.signal.aborted) return
        saved(e.message + ' Проверьте банк или повторите сохранение этого пакета.', true)
        commit.disabled = cancel.disabled = false
        commit.focus()
      } finally {
        busy(false)
      }
    }, 'primary')
    bar.append(commit, cancel)
    preview.append(bar, saved())
    heading.focus()
  }
  async function check(sample) {
    invalidate()
    const current = revision
    const focus = sample ? example : inspect
    const a = course.input.files[0], b = answers.input.files[0]
    if (!sample && (!a || !b)) {
      status('Выберите оба файла одного курса.', true)
      const missing = a ? answers : course
      missing.input.focus()
      return
    }
    busy(true)
    status('Проверяем пакет…')
    try {
      if (!sample && a.size + b.size > maxBytes) throw new Error(errors.batch_too_large)
      const data = sample ? { example: true } : { course: await read(a), answers: await read(b) }
      if (ctx.signal.aborted || current !== revision) return
      if (new Blob([JSON.stringify({ ...data, _viewer: ctx.user.id })]).size > maxBytes)
        throw new Error(errors.batch_too_large)
      const result = await ctx.api('/course-preview', data)
      if (ctx.signal.aborted || current !== revision) return
      if (result.issues.length) throw new Error(issueMessage(result.issues[0]))
      status()
      review(result, sample)
    } catch (e) {
      if (ctx.signal.aborted || current !== revision) return
      status(e.message, true)
      focus.disabled = false
      focus.focus()
    } finally {
      busy(false)
    }
  }
  panel.append(el('h2', 'Задачи из курса'),
    el('p', 'Выберите два файла JSON из одной выгрузки редактора. Сначала проверьте содержимое, затем сохраните задачи в банк.'),
    files, el('p', 'Формат 1 · До 100 задач и 2 МиБ на запрос. Без изображений, вопросов к видео и ручной проверки. Настройки курса и прогресс не переносятся.', 'transfer-help'),
    actions, status(), preview)
  return panel
}

export async function mount(root, ctx) {
  const teacher = ctx.user.role === 'teacher'
  const grid = el('div', '', 'transfer-grid')
  if (teacher) grid.append(importer(ctx))
  grid.append(exporter(ctx, teacher))
  root.replaceChildren(grid)
  if (!teacher) {
    const data = await ctx.api('/progress-export')
    if (ctx.signal.aborted) return
    const panel = el('section', '', 'transfer-panel')
    panel.append(el('h2', 'В файле · ' + quantity(data.items.length)))
    if (data.partial) panel.append(el('p', 'Часть данных недоступна. Обратитесь к преподавателю.'))
    if (!data.items.length && !data.partial) panel.append(el('p', 'Здесь появятся задачи после выдачи преподавателем.'))
    const names = { correct: 'Решена', skipped: 'Пропущена', pending: 'В работе' }
    const list = el('ul', '', 'transfer-list')
    for (const item of data.items) {
      const row = el('li')
      const title = el('div')
      title.append(el('b', item.title), el('span', item.topic))
      row.append(title, el('strong', names[item.status], item.status))
      list.append(row)
    }
    panel.append(list)
    grid.prepend(panel)
  }
  return () => root.replaceChildren()
}
