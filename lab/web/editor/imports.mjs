import { columns, validate } from './tasks.mjs'

export const tsvTemplate = [
  ['title', 'topic', 'level', 'text', 'answer', 'tolerance', 'solution', 'hints'],
  ['Темп прогулки', 'Кинематика', '1', 'За 40 с турист прошёл 60 м. Найдите среднюю скорость в м/с.',
    '1,5', '0,01', 'v = s / t = 60 м / 40 с = 1,5 м/с.', 'Разделите путь на время.'],
  ['Сила тока', 'Электричество', '2', 'На резисторе сопротивлением 8 Ом напряжение 2 В. Найдите силу тока в амперах.',
    '0,25', '0', 'По закону Ома I = U / R = 2 В / 8 Ом = 0,25 А.', 'Вспомните закон Ома для участка цепи.']
].map(row => row.join('\t')).join('\n')

export const jsonTemplate = JSON.stringify([
  {
    title: 'Работа при подъёме', topic: 'Механика', level: 1, type: 'number',
    text: 'Подъёмник равномерно поднял груз массой 5 кг на 2 м. Найдите работу силы натяжения в джоулях. Считайте g = 10 м/с².',
    answer: 100, tolerance: 0, hints: ['При равномерном подъёме сила натяжения равна силе тяжести по модулю.'],
    solution: 'A = mgh = 5 кг · 10 м/с² · 2 м = 100 Дж.'
  },
  {
    title: 'Разгон тележки', topic: 'Кинематика', level: 2, type: 'number',
    text: 'Тележка из состояния покоя разгоняется прямолинейно с ускорением 1,5 м/с² в течение 4 с. Найдите конечную скорость и пройденный путь.',
    parts: [{ label: 'Скорость, м/с', answer: 6, tolerance: 0.01 }, { label: 'Путь, м', answer: 12 }],
    hints: [], solution: 'v = at = 6 м/с. Путь s = at² / 2 = 12 м.'
  },
  {
    title: 'Пружина', topic: 'Механика', level: 1, type: 'choice',
    text: 'В пределах действия закона Гука удлинение пружины удвоили. Как изменился модуль силы упругости?',
    options: ['Уменьшился вдвое', 'Увеличился вдвое', 'Не изменился'], multiple: false, correct: [1],
    hints: [], solution: 'F = kx. При постоянной жёсткости удвоение удлинения удваивает силу.'
  },
  {
    title: 'Размерность энергии', topic: 'Единицы СИ', level: 2, type: 'choice',
    text: 'Выберите все единицы, равные джоулю.', options: ['Н·м', 'Вт/с', 'кг·м²/с²', 'Н·с'],
    multiple: true, correct: [0, 2], hints: ['Вспомните формулу работы постоянной силы.'],
    solution: 'Работа измеряется в Н·м. Из F = ma следует, что 1 Н·м = 1 кг·м²/с².'
  }
], null, 2)

function problem(message, row) {
  throw Object.assign(new Error(message), { row })
}

// JSON.parse accepts duplicate keys and silently rounds sufficiently small values to zero.
function parseJson(text, name) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch (e) {
    const line = e.message.match(/line (\d+)/i)?.[1]
    problem('Ошибка JSON' + (line ? ' в строке ' + line : '') + '. Проверьте поле «' + name + '», кавычки, скобки и запятые.')
  }
  const stack = []
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
    if (token === '{') stack.push(new Set())
    else if (token === '}') stack.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1))
      const keys = stack.at(-1)
      if (keys.has(key)) problem('Повтор ключа «' + key + '» в JSON.')
      keys.add(key)
    } else if (token[0] !== '"' && Number(token) === 0 && /[1-9]/.test(token.split(/e/i)[0])) {
      problem('Слишком малое число в JSON. Проверьте порядок величины.')
    }
  }
  return parsed
}

// Read complete records, retaining the first physical line of every quoted multiline row.
function readTsv(text) {
  const rows = []
  let line = 1, start = 1, cells = [], value = '', quoted = false, closed = false
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === undefined) problem('Не закрыты кавычки в ячейке.', start)
      if (ch === '"') {
        if (text[i + 1] === '"') { value += '"'; i++ }
        else { quoted = false; closed = true }
      } else {
        if (ch === '\n') line++
        value += ch
      }
      continue
    }
    if (ch === '\t' || ch === '\n' || ch === undefined) {
      cells.push(value)
      value = ''
      closed = false
      if (ch !== '\t') {
        if (cells.length > 1 || cells[0].trim()) rows.push({ row: start, cells })
        if (rows.length > 101) problem('За один раз можно загрузить до 100 задач.', start)
        cells = []
        start = ++line
      }
    } else if (closed) {
      problem('После кавычек нужна табуляция или конец строки.', start)
    } else if (ch === '"' && !value) quoted = true
    else value += ch
  }
  return rows
}

function decodeRow(keys, cells) {
  if (keys.length !== cells.length) problem('Ожидается столбцов — ' + keys.length + ', получено — ' + cells.length + '.')
  const task = { type: 'number' }
  keys.forEach((key, i) => {
    const value = cells[i].trim()
    if (!value) return
    if (key === 'level') {
      if (!/^[1-5]$/.test(value)) problem('Уровень — целое число от 1 до 5.')
      task.level = Number(value)
    } else if (key === 'hints' && !value.startsWith('[')) task.hints = [value]
    else if (['hints', 'parts', 'options', 'multiple', 'correct'].includes(key)) task[key] = parseJson(value, key)
    else task[key] = value
  })
  return task
}

function readRecords(text) {
  if (text.trimStart().startsWith('[') || text.trimStart().startsWith('{')) {
    const records = parseJson(text, 'список задач')
    if (!Array.isArray(records)) problem('Оберните задачи в список JSON в квадратных скобках.')
    return records.map((record, i) => ({ row: i + 1, read: () => record }))
  }
  const [header, ...records] = readTsv(text)
  if (!header) problem('Вставьте таблицу с заголовками или список JSON.')
  const keys = header.cells.map(key => key.trim())
  if (new Set(keys).size !== keys.length) problem('Заголовки столбцов повторяются.', header.row)
  for (const key of keys) {
    if (!columns.includes(key)) problem('Неизвестный столбец «' + key + '». Сверьтесь с шаблоном TSV.', header.row)
  }
  for (const key of ['title', 'text', 'topic', 'level', 'solution']) {
    if (!keys.includes(key)) problem('Нужен столбец «' + key + '».', header.row)
  }
  return records.map(({ row, cells }) => ({ row, read: () => decodeRow(keys, cells), title: cells[keys.indexOf('title')] }))
}

export function inspect(source, bank = []) {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const format = /^[\s]*[\[{]/.test(text) ? 'JSON' : 'TSV'
  try {
    const records = readRecords(text)
    if (!records.length || records.length > 100) problem('За один раз можно загрузить от 1 до 100 задач.')
    const seen = new Map(bank.map(({ id, task }) => [task.text.trim(), 'задача №' + id]))
    const rows = records.map(record => {
      let task
      try {
        task = record.read()
        const valid = validate(task)
        const duplicate = seen.get(valid.text)
        if (!duplicate) seen.set(valid.text, (format === 'TSV' ? 'строка ' : 'элемент ') + record.row)
        return { row: record.row, task: valid, duplicate }
      } catch (e) {
        return { row: record.row, title: typeof task?.title === 'string' ? task.title : record.title, error: e.message }
      }
    })
    return { format, rows, ready: rows.every(row => row.task) }
  } catch (e) {
    return { format, rows: [{ row: e.row, error: e.message }], ready: false }
  }
}

export function prepareImport(report) {
  if (!report.ready || !report.rows.length || report.rows.length > 100 || report.rows.some(r => !r.task)) {
    problem('Сначала исправьте ошибки и повторите проверку.')
  }
  return { tasks: report.rows.map(row => row.task), requestId: crypto.randomUUID() }
}
