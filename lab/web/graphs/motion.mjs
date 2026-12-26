// Each pair is [time in s, position in m or signed velocity in m/s].
export const axes = {
  x: { symbol: 'x', name: 'Координата', unit: 'м' },
  v: { symbol: 'vₓ', name: 'Проекция скорости', unit: 'м/с' }
}
export const units = ['м', 'м/с', 'м/с²', 'с']
export const letters = ['А', 'Б', 'В']

export function fmt(number) {
  return String(Number(number.toFixed(6))).replace('.', ',').replace('-', '−')
}

function term(number) {
  return number < 0 ? `(${fmt(number)})` : fmt(number)
}

export function parseNumber(raw) {
  if (typeof raw !== 'string') return null
  const text = raw.trim().replace('−', '-').replace(',', '.')
  if (!/^[+-]?(?:\d{1,8}(?:\.\d{1,6})?|\.\d{1,6})$/.test(text)) return null
  return Number(text)
}

export function valueAt(points, time) {
  const end = points.findIndex(([t]) => t >= time)
  if (end < 0 || time < points[0][0]) throw new RangeError('Outside the plotted interval')
  if (end === 0) return points[0][1]
  const [t0, y0] = points[end - 1]
  const [t1, y1] = points[end]
  return y0 + (y1 - y0) * (time - t0) / (t1 - t0)
}

export function slope([t0, y0], [t1, y1]) {
  return (y1 - y0) / (t1 - t0)
}

// Split at interior reversals so every piece contributes with just one sign.
export function velocityAreas(points) {
  const parts = []
  function add(a, b) {
    const area = (a[1] + b[1]) * (b[0] - a[0]) / 2
    if (area !== 0) parts.push({ a, b, area })
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    if (a[1] * b[1] < 0) {
      const zero = [a[0] - a[1] / slope(a, b), 0]
      add(a, zero)
      add(zero, b)
    } else {
      add(a, b)
    }
  }
  return parts
}

function slopeQuestion(axis, points, i) {
  const a = points[i], b = points[i + 1]
  const [t0, y0] = a, [t1, y1] = b
  const isPosition = axis === 'x'
  const value = slope(a, b)
  const unit = isPosition ? 'м/с' : 'м/с²'
  const formula = isPosition ? 'vₓ = Δx / Δt' : 'aₓ = Δvₓ / Δt'
  return {
    title: isPosition ? 'Найдите проекцию скорости' : 'Найдите проекцию ускорения',
    prompt: `Рассмотрите участок от ${t0} до ${t1} с. Учитывайте знак проекции на ось x.`,
    value, unit, triangle: [a, b],
    steps: [
      isPosition
        ? 'На прямом участке наклон графика x(t) даёт проекцию скорости.'
        : 'Наклон графика vₓ(t) даёт проекцию ускорения. Она постоянна на прямом участке.',
      `${formula} = (${fmt(y1)} − ${term(y0)}) / (${t1} − ${t0}) = ${fmt(value)} ${unit}.`,
      isPosition
        ? value < 0
          ? 'Координата уменьшается равномерно. Движение направлено против оси x, модуль скорости постоянен.'
          : 'Координата растёт. Даже слева от нулевой отметки можно двигаться вправо, в положительном направлении.'
        : 'Проекция скорости становится всё более отрицательной. Модуль скорости при этом растёт.'
    ]
  }
}

function areaQuestion(points, distance) {
  const parts = velocityAreas(points)
  const sum = parts.reduce((total, p) => total + p.area, 0)
  const length = parts.reduce((total, p) => total + Math.abs(p.area), 0)
  const zero = parts[0].b[0]
  const steps = [
    `При t = ${fmt(zero)} с проекция скорости меняет знак. Разделим график в точке разворота. Единица площади здесь — (м/с) · с = м.`
  ]
  for (const { a, b, area } of parts) {
    const base = b[0] - a[0]
    const height = a[1] || b[1]
    const calculation = a[1] === b[1]
      ? `${fmt(height)} · ${fmt(base)}`
      : `${fmt(height)} · ${fmt(base)} / 2`
    steps.push(`${fmt(a[0])}–${fmt(b[0])} с. ${a[1] === b[1] ? 'Прямоугольник' : 'Треугольник'} ${area > 0 ? 'над' : 'под'} осью t даёт ${calculation} = ${fmt(area)} м.`)
  }
  const terms = parts.map(({ area }, i) =>
    distance ? fmt(Math.abs(area)) : (i ? term(area) : fmt(area)))
  steps.push(distance
    ? `Для пути складываем модули площадей. s = ${terms.join(' + ')} = ${fmt(length)} м.`
    : `Для проекции перемещения складываем площади со знаками. Δx = ${terms.join(' + ')} = ${fmt(sum)} м.`)
  steps.push(distance
    ? `Со знаками получилось бы Δx = ${fmt(sum)} м. Это проекция перемещения.`
    : `Без знаков получился бы путь s = ${fmt(length)} м.`)
  return {
    title: distance ? 'Найдите пройденный путь' : 'Найдите проекцию перемещения',
    prompt: `Возьмите весь промежуток от 0 до ${points.at(-1)[0]} с. Движение происходит вдоль оси x.`,
    value: distance ? length : sum, unit: 'м', parts, steps
  }
}

function shiftQuestion(points) {
  const [[t0, x0], [t1, x1]] = points.slice(1)
  const value = x1 - x0
  return {
    title: 'Найдите проекцию перемещения',
    prompt: `На сколько изменилась координата от ${t0} до ${t1} с? Сохраните знак изменения.`,
    value, unit: 'м',
    steps: [
      `Считываем координаты. x(${t0} с) = ${fmt(x0)} м, x(${t1} с) = ${fmt(x1)} м.`,
      `Δx = x₂ − x₁ = ${fmt(x1)} − ${term(x0)} = ${fmt(value)} м.`,
      `Наклон здесь даёт vₓ = ${fmt(value)} / ${t1 - t0} = ${fmt(slope(points[1], points[2]))} м/с. Площадь под графиком x(t) имеет единицу м · с.`
    ]
  }
}

function averageQuestion(points) {
  const legs = points.slice(1).map(([, x], i) => Math.abs(x - points[i][1]))
  const length = legs.reduce((sum, leg) => sum + leg, 0)
  const time = points.at(-1)[0] - points[0][0]
  const value = length / time
  return {
    title: 'Найдите среднюю путевую скорость',
    prompt: `Учтите всё время движения и остановки от 0 до ${time} с.`,
    value, unit: 'м/с',
    steps: [
      `Сложим модули изменений координаты на каждом участке. s = ${legs.join(' + ')} = ${length} м.`,
      `Делим на всё время, включая остановку. s / Δt = ${length} / ${time} = ${fmt(value)} м/с.`,
      'Финиш совпадает со стартом. Проекция средней скорости равна нулю, хотя путь больше нуля.'
    ]
  }
}

// Every scene pairs a story with a calculation on the same graph.
// Path zero is the model. Alternatives change one part of the motion.
function robot(k) {
  return {
    name: 'Робот на складе', axis: 'x', times: [0, 2, 4, 6],
    story: `Робот стартовал с отметки ${2*k} м. Первые 2 с он ехал вправо со скоростью ${2*k} м/с, затем 2 с стоял. Последние 2 с он ехал влево со скоростью ${k} м/с. Ось x направлена вправо.`,
    paths: [[2*k, 6*k, 6*k, 4*k], [2*k, 6*k, 4*k, 4*k], [2*k, 6*k, 6*k, 8*k]],
    reasons: [
      `За первые 2 с робот проехал ${2*k} · 2 = ${4*k} м вправо и достиг отметки ${6*k} м. Во время остановки график горизонтален.`,
      `На обратном пути координата уменьшилась до ${6*k} − ${k} · 2 = ${4*k} м.`
    ],
    errors: ['Здесь остановка начинается в 4 с, а в 2 с робот уже едет обратно.', 'Здесь после остановки робот снова едет вправо.'],
    quantity: points => slopeQuestion('x', points, 2)
  }
}

function elevator(k) {
  const speed = [3, 5, 1][k - 1]
  return {
    name: 'Лифт', axis: 'v', times: [0, 2, 4],
    story: `Лифт начал спуск из состояния покоя. За 2 с он с постоянным ускорением набрал скорость ${speed} м/с. Ещё 2 с он опускался равномерно. Ось x направлена вверх.`,
    paths: [[0, -speed, -speed], [0, speed, speed], [0, -speed, -2*speed]],
    reasons: [
      `Вниз — против оси x. За 2 с проекция скорости равномерно изменилась от 0 до −${speed} м/с.`,
      `С 2 до 4 с проекция скорости постоянна. Горизонтальный участок на уровне −${speed} м/с означает равномерное движение вниз.`
    ],
    errors: ['Положительная проекция скорости означает подъём.', 'Здесь лифт продолжает разгоняться после 2 с.'],
    quantity: points => slopeQuestion('v', points, 0)
  }
}

function ramp(k) {
  const start = [2, 4, 3][k - 1]
  return {
    name: 'Тележка на склоне', axis: 'v', times: [0, 3],
    story: `Тележку пустили вверх по наклонному рельсу со скоростью ${start} м/с. Ось x направлена вдоль рельса вверх. Все 3 с проекция ускорения равна −2 м/с².`,
    paths: [[start, start - 6], [start, 0], [start, start]],
    reasons: [
      `При постоянном ускорении vₓ меняется по прямой. Через 3 с получаем ${start} − 2 · 3 = ${fmt(start - 6)} м/с.`,
      `Через ${fmt(start/2)} с тележка на миг остановилась и покатилась вниз. До разворота модуль скорости убывал, после него рос.`
    ],
    errors: ['Здесь тележка достигает нулевой скорости только в конце третьей секунды.', 'Горизонтальная линия означает нулевое ускорение.'],
    quantity: points => areaQuestion(points, false)
  }
}

function boat(k) {
  return {
    name: 'Катер у причала', axis: 'v', times: [0, 3, 4],
    story: `Катер шёл влево со скоростью ${2*k} м/с. Первые 3 с его ускорение было постоянным и направленным вправо, модуль ускорения — ${2*k} м/с². Последнюю секунду катер шёл равномерно. Ось x направлена вправо.`,
    paths: [[-2*k, 4*k, 4*k], [2*k, 4*k, 4*k], [-2*k, 4*k, 0]],
    reasons: [
      `Начальная проекция скорости отрицательна. Через 3 с получаем −${2*k} + ${2*k} · 3 = ${4*k} м/с. Катер уже идёт вправо.`,
      `От 3 до 4 с график горизонтален на уровне ${4*k} м/с.`
    ],
    errors: ['Здесь катер с самого начала идёт вправо.', 'На последнем участке катер замедляется до остановки.'],
    quantity: points => areaQuestion(points, true)
  }
}

function platform(k) {
  const start = [11, 6, 2][k - 1]
  return {
    name: 'Грузовая платформа', axis: 'x', times: [0, 2, 6],
    story: `Первые 2 с платформа стояла на отметке ${start} м. Следующие 4 с она ехала равномерно против оси x со скоростью 2 м/с.`,
    paths: [[start, start, start - 8], [start, start - 8, start - 8], [start, start, start - 4]],
    reasons: [
      `При остановке координата постоянна и равна ${start} м. Затем наклон графика равен −2 м/с.`,
      `К моменту t = 6 с координата составит ${start} − 2 · 4 = ${fmt(start - 8)} м.`
    ],
    errors: ['Здесь платформа движется первые 2 с, затем стоит.', 'На этом графике за 4 с платформа проходит лишь 4 м.'],
    quantity: shiftQuestion
  }
}

function runner(k) {
  return {
    name: 'Тренировка на дорожке', axis: 'x', times: [0, 2, 4, 6],
    story: `Спортсмен за 2 с добежал от отметки −${4*k} м до отметки ${2*k} м, отдохнул 2 с и за 2 с вернулся на старт. На каждом отрезке он бежал равномерно.`,
    paths: [[-4*k, 2*k, 2*k, -4*k], [-4*k, 2*k, 2*k, 8*k], [-4*k, 2*k, -4*k, -4*k]],
    reasons: [
      `На первом участке наклон положительный. Координата растёт на ${2*k} − (−${4*k}) = ${6*k} м. Пока спортсмен отдыхает, она равна ${2*k} м.`,
      `Обратный путь занимает столько же времени. Наклон меняет знак, и график возвращается на уровень −${4*k} м.`
    ],
    errors: ['Здесь после отдыха спортсмен бежит дальше в прежнем направлении.', 'Здесь спортсмен отдыхает на финише, а не в точке разворота.'],
    quantity: averageQuestion
  }
}

function rail(k) {
  const start = [-6, -3, -1][k - 1]
  const speed = [2, 1, 3][k - 1]
  const west = start - 3, east = west + 2*speed
  return {
    name: 'Дрезина у депо', axis: 'x', times: [0, 1, 3, 5], build: true,
    story: `Старт в точке x = ${fmt(start)} м. Первую секунду дрезина ехала влево со скоростью 3 м/с, следующие 2 с — вправо со скоростью ${speed} м/с. Последние 2 с она стояла. Ось x направлена вправо.`,
    paths: [[start, west, east, east]],
    reasons: [
      `Через 1 с координата равна ${fmt(start)} − 3 = ${fmt(west)} м. Через 3 с получаем ${fmt(west)} + ${speed} · 2 = ${fmt(east)} м.`,
      `Остановка длится до t = 5 с. Обе последние точки находятся на уровне ${fmt(east)} м.`
    ],
    quantity: points => slopeQuestion('x', points, 1)
  }
}

export const buildRange = [-10, 4]
const scenes = [robot, elevator, ramp, boat, platform, runner, rail]
export const perSet = scenes.length
export const count = perSet * 3

export function taskFor(id) {
  if (!Number.isInteger(id) || id < 0 || id >= count) throw new RangeError('Unknown task')
  const scene = id % perSet
  const set = Math.floor(id / perSet) + 1
  const { name, axis, times, story, paths, reasons, errors, quantity, build = false } = scenes[scene](set)
  const points = paths.map(path => times.map((t, i) => [t, path[i]]))
  const correct = build ? null : ([1, 2, 0, 2, 1, 0][scene] + set - 1) % 3
  const order = (set + scene) % 2 ? [1, 2] : [2, 1]
  order.splice(correct, 0, 0)
  return {
    id, set, name, axis, story, correct, reasons, build,
    options: build ? [] : order.map(i => ({ points: points[i], error: errors[i - 1] })),
    points: points[0], quantity: quantity(points[0])
  }
}

export function grade(task, mode, answer) {
  if (mode === 'story') {
    if (task.build) {
      const values = answer?.vertices
      if (!Array.isArray(values) || values.length !== task.points.length - 1 ||
          !values.every(n => Number.isInteger(n) && n >= buildRange[0] && n <= buildRange[1])) return null
      const mismatch = values.findIndex((n, i) => n !== task.points[i + 1][1])
      return { correct: mismatch === -1, first: mismatch + 1 }
    }
    if (!Number.isInteger(answer?.choice) || !task.options[answer.choice]) return null
    return { correct: answer.choice === task.correct, picked: answer.choice }
  }
  const value = parseNumber(answer?.number)
  if (mode !== 'quantity' || value === null || !units.includes(answer?.unit)) return null
  const numberOK = value === task.quantity.value
  const unitOK = answer.unit === task.quantity.unit
  return { correct: numberOK && unitOK, numberOK, unitOK }
}
