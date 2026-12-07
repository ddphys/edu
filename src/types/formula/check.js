// Подмножество LaTeX для школьных формул. Разбор сохраняет операции до вычисления:
// сокращение общего множителя могло бы скрыть точку, где исходная дробь не определена.
export const greekNames = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ')
const greek = new Set([...greekNames, ...greekNames.map((s) => s[0].toUpperCase() + s.slice(1)), ...'varepsilon vartheta varpi varrho varsigma varphi varkappa'.split(' ')].map((s) => '\\' + s))
const greekGlyphs = Object.fromEntries(greekNames.map((name, i) => ['\\' + name, 'αβγδεζηθικλμνξοπρστυφχψω'[i]]))
const glyph = (name) => String(name).replace(/\\[a-zA-Z]+/, (t) => greekGlyphs[t] ?? t)
const functions = new Set(['\\sin', '\\cos', '\\tan', '\\cot'])
const number = (token) => /^\d+(?:[.,]\d+)?$/.test(token)
const letter = (token) => /^[A-Za-z]$/.test(token) || greek.has(token)
const emptyCell = 'Заполните пустую клетку формулы'
const cannotCheck = 'Не удалось проверить запись, упростите её'
const fail = (message) => { throw new Error(message) }

export function parse(latex) {
  if (typeof latex !== 'string' || !latex.trim()) fail(emptyCell)
  if (latex.length > 4096) fail('Упростите слишком длинную запись')
  const source = latex
    .replace(/\\(?:left|right|mleft|mright)(?=[()])/g, '')
    .replace(/\\(?:operatorname|mathrm)\{(c?tg)\}/g, (_, name) => name === 'tg' ? '\\tan ' : '\\cot ')
    .replace(/\{,\}/g, ',').replace(/\\[,;! ]/g, ' ')
  const tokens = source.match(/\\text\{[\p{L}\d]+\}|\\placeholder\{\}|\\[a-zA-Z]+|\d+(?:[.,]\d+)?|[^\s]/gu) ?? []
  if (tokens.length > 512) fail('Упростите слишком длинную запись')
  const variables = new Set()
  let decimal = false
  let i = 0
  const peek = () => tokens[i] ?? ''
  function take(token) {
    if (tokens[i] !== token) return false
    i++
    return true
  }
  const expect = (token) => { if (!take(token)) fail('Проверьте скобки и заполните клетки формулы') }
  const node = (op, ...args) => ({ op, args })

  function group(open, close) {
    expect(open)
    if (peek() === close) fail(emptyCell)
    const value = sum()
    expect(close)
    return value
  }

  function symbol() {
    let name = tokens[i++]
    if (take('_')) {
      const braced = take('{')
      let index = tokens[i++] ?? ''
      if (/^\\text\{/.test(index)) index = index.slice(6, -1)
      if (!/^[\p{L}\d]+$/u.test(index)) fail('Заполните индекс буквы')
      if (braced) expect('}')
      name += '_' + index
    }
    if (name === '\\pi') return node('number', Math.PI)
    variables.add(name)
    return node('variable', name)
  }

  function numeric() {
    const literal = tokens[i++]
    decimal ||= /[.,]/.test(literal)
    return node('number', Number(literal.replace(',', '.')))
  }

  function argument(fn) {
    if (peek() === '(') return group('(', ')')
    if (peek() === '{') return group('{', '}')
    const factor = number(peek()) ? numeric() : null
    const variable = letter(peek()) ? variablePower() : null
    if (variable && letter(peek())) {
      const base = variable.op === '^' ? variable.args[0] : variable
      const [a, b] = [base.op === 'number' ? 'π' : glyph(base.args[0]), glyph(peek())]
      const name = fn === '\\tan' ? 'tg' : fn === '\\cot' ? 'ctg' : fn.slice(1)
      fail('Поставьте скобки: ' + name + '(' + a + b + ') или ' + name + ' ' + a + ' · ' + b)
    }
    if (!factor && !variable) fail('Укажите аргумент функции в скобках')
    return factor && variable ? node('*', factor, variable) : factor ?? variable
  }

  // MathLive опускает фигурные скобки у односимвольных аргументов (например, дробь 1/2).
  function texArgument() {
    if (peek() === '{') return group('{', '}')
    if (/^\d{2,}$/.test(peek())) {
      const digits = peek()
      tokens[i] = digits.slice(1)
      return node('number', Number(digits[0]))
    }
    return atom()
  }

  function powerOf(base) {
    return take('^') ? node('^', base, peek() === '{' ? group('{', '}') : unary()) : base
  }
  function variablePower() { return powerOf(symbol()) }

  function atom() {
    const start = i
    const t = peek()
    if (number(t)) return numeric()
    if (letter(t)) return symbol()
    if (functions.has(t)) {
      i++
      const exponent = take('^') ? (peek() === '{' ? group('{', '}') : atom()) : null
      const fn = node(t.slice(1), argument(t))
      return exponent ? node('^', fn, exponent) : fn
    }
    if (take('\\frac')) {
      const numerator = texArgument()
      // Только пустой знаменатель стартовой дроби обозначает единицу.
      if (start === 0 && tokens[i] === '{' &&
          (tokens.slice(i).join('') === '{}' || tokens.slice(i).join('') === '{\\placeholder{}}')) {
        i = tokens.length
        return numerator
      }
      return node('/', numerator, texArgument())
    }
    if (take('\\sqrt')) {
      const degree = peek() === '[' ? group('[', ']') : node('number', 2)
      return node('root', degree, texArgument())
    }
    if (t === '(') return group('(', ')')
    if (t === '{') return group('{', '}')
    if (!t || t === '\\placeholder{}') fail(emptyCell)
    fail('Проверьте символ или команду «' + t + '»')
  }

  function unary() {
    if (take('-')) return node('negative', unary())
    if (take('+')) return unary()
    return powerOf(atom())
  }
  function product() {
    let value = unary()
    while (true) {
      if (take('/')) value = node('/', value, unary())
      else if (take('*') || take('\\cdot') || take('\\times')) value = node('*', value, unary())
      else if (number(peek()) || letter(peek()) || functions.has(peek()) || ['(', '{', '\\sqrt', '\\frac'].includes(peek()))
        value = node('*', value, unary())
      else return value
    }
  }
  function sum() {
    let value = product()
    while (peek() === '+' || peek() === '-') value = node(tokens[i++], value, product())
    return value
  }

  const tree = sum()
  if (i !== tokens.length) fail('Проверьте скобки или символ «' + peek() + '»')
  return { tree, variables, decimal }
}

const pole = 1e-12
export function evaluate({ op, args }, values) {
  if (op === 'variable') return values[args[0]]
  if (op === 'number') return args[0]
  const [a, b] = args.map((arg) => evaluate(arg, values))
  if (!Number.isFinite(a) || (args.length === 2 && !Number.isFinite(b))) return NaN
  switch (op) {
    case '+': return a + b
    case '-': return a - b
    case '*': return a * b
    case '/': return Math.abs(b) < pole ? NaN : a / b
    case '^': return a ** b
    case 'negative': return -a
    case 'root':
      if (!a || (b < -pole && !(Number.isInteger(a) && Math.abs(a % 2) === 1))) return NaN
      if (b < 0 && Number.isInteger(a) && Math.abs(a % 2) === 1) return -((-b) ** (1 / a))
      return Math.max(0, b) ** (1 / a)
    case 'sin': return Math.sin(a)
    case 'cos': return Math.cos(a)
    case 'tan': return Math.abs(Math.cos(a)) < pole ? NaN : Math.tan(a)
    case 'cot': return Math.abs(Math.sin(a)) < pole ? NaN : 1 / Math.tan(a)
  }
}

const bound = (v) => typeof v === 'number' ? v : evaluate(parse(v).tree, {})
function points(task, variables) {
  let seed = 2166136261
  for (const ch of String(task.id)) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed + 0.5) / 2 ** 32
  }
  const rows = Array.from({ length: 30 }, () => Object.create(null))
  for (const name of new Set([...Object.keys(task.vars), ...variables])) {
    const range = Object.hasOwn(task.vars, name) ? task.vars[name] : { min: 0.5, max: 5 }
    if (!range || typeof range !== 'object') fail('Опишите границы переменной ' + name)
    const min = bound(range.min)
    const max = bound(range.max)
    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) fail('Проверьте границы переменной ' + name)
    const edge = (max - min) * 1e-6
    const angles = range.angle
      ? [Math.PI / 6, Math.PI / 4, Math.PI / 3, min + edge, max - edge].filter((a) => a > min && a < max)
      : []
    rows.forEach((row, i) => { row[name] = angles[i] ?? (min + random() * (max - min)) })
  }
  return rows
}

export function reference(task, extra = []) {
  const parsed = parse(task.answer)
  if (!task.vars || typeof task.vars !== 'object' || Array.isArray(task.vars)) fail('Опишите области переменных')
  for (const name of parsed.variables) if (!Object.hasOwn(task.vars, name)) fail('Опишите область переменной ' + name)
  const samples = points(task, extra).map((row) => ({ row, expected: evaluate(parsed.tree, row) })).filter((s) => Number.isFinite(s.expected))
  if (samples.length < 20) fail(cannotCheck)
  return samples
}

const matches = (a, b) => Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)) + pole
export function checkFormula(task, input) {
  try {
    const student = parse(input)
    const samples = reference(task, student.variables)
    const actual = samples.map(({ row }) => evaluate(student.tree, row))
    const wrong = (note) => ({ correct: false, patch: {}, note })
    if (!actual.every(Number.isFinite)) return wrong('Ваш ответ не определён при некоторых допустимых значениях')
    if (samples.every(({ expected }, i) => matches(actual[i], expected))) return { correct: true, patch: { answer: input } }
    for (const mistake of task.mistakes ?? []) {
      const { tree } = parse(mistake.answer)
      if (samples.every(({ row }, i) => matches(actual[i], evaluate(tree, row)))) return wrong(mistake.note)
    }
    if (student.decimal && samples.every(({ expected }, i) => Math.abs(actual[i] - expected) <= 0.02 * Math.abs(expected)))
      return { invalid: 'Почти. Запишите числа точно, например √3, а не 1,73' }
    return wrong('Неверно')
  } catch (e) {
    return { invalid: e.message }
  }
}
