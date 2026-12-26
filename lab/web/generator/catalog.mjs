// Each axis contains integer ticks. Divide once to express a given or a result.
const num = value => String(value).replace('.', ',')
const quantity = (value, unit) => `${num(value)} ${unit}`
const series = (start, stop, step = 1) =>
  Array.from({ length: (stop - start) / step + 1 }, (_, i) => start + step * i)

function axis(name, unit, ticks, scale = 1) {
  const format = tick => quantity(tick / scale, unit)
  const step = ticks[1] - ticks[0]
  const regular = ticks.every((v, i) => v === ticks[0] + i * step)
  const range = regular
    ? `${num(ticks[0] / scale)}–${format(ticks.at(-1))}`
    : `${ticks.map(v => num(v / scale)).join(' · ')} ${unit}`
  return { name, range, ticks, format }
}

const definitions = [
  {
    id: 'motion', name: 'Путь на прямой', topic: 'Кинематика', level: 1,
    axes: convert => [
      convert ? axis('Скорость', 'км/ч', series(18, 72, 9)) : axis('Скорость', 'м/с', series(4, 15)),
      axis('Время', 'с', series(5, 22))
    ],
    build(convert, [v, t], [speed, time]) {
      const metresPerSecond = convert ? v * 5 / 18 : v
      const answer = convert ? v * t * 5 / 18 : v * t
      return {
        text: `На прямом участке трассы карт едет с постоянной скоростью ${speed}. Датчик записывал движение ${time}. Какой путь проехал карт за время записи? Ответ дайте в метрах.`,
        hints: [
          'За равные промежутки времени карт проезжает одинаковые расстояния.',
          convert ? 'Разделите скорость в км/ч на 3,6 и умножьте результат на время в секундах.'
            : 'Умножьте скорость в метрах в секунду на время записи в секундах.'
        ],
        steps: [
          convert && `Переведём скорость в м/с. v = (${v} / 3,6) м/с = ${quantity(metresPerSecond, 'м/с')}.`,
          'Скорость постоянна, поэтому путь равен произведению скорости и времени.',
          `s = vt = ${quantity(metresPerSecond, 'м/с')} · ${time}`
        ],
        answer, unit: 'м'
      }
    }
  },
  {
    id: 'force', name: 'Ускорение тележки', topic: 'Динамика', level: 1,
    axes: convert => [
      convert ? axis('Масса', 'г', [500, 800, 1000, 1250, 1600, 2000, 2500])
        : axis('Масса', 'кг', [2, 4, 5, 8, 10, 20, 25]),
      axis('Сила', 'Н', series(1, 15))
    ],
    build(convert, [m, f], [mass, force]) {
      const kg = convert ? m / 1000 : m
      return {
        text: `На испытательном стенде тележку массой ${mass} разгоняют по прямой. Модуль равнодействующей всех сил, действующих на тележку, равен ${force}. Найдите модуль ускорения в м/с².`,
        hints: [
          'В условии уже дана суммарная сила. Примените второй закон Ньютона.',
          'Выразите массу в килограммах и разделите на неё модуль равнодействующей.'
        ],
        steps: [
          convert && `Масса в килограммах равна ${num(m / 1000)} кг, так как в килограмме 1000 г.`,
          'По второму закону Ньютона F = ma, откуда a = F / m.',
          `a = ${force} / ${quantity(kg, 'кг')}`
        ],
        answer: f * (convert ? 1000 : 1) / m, unit: 'м/с²'
      }
    }
  },
  {
    id: 'spring', name: 'Энергия пружины', topic: 'Механическая энергия', level: 2,
    axes: convert => [
      axis('Жёсткость', 'Н/м', series(50, 600, 50)),
      convert ? axis('Сжатие', 'см', series(2, 20, 2)) : axis('Сжатие', 'м', series(1, 10), 100)
    ],
    build(convert, [k, cm], [stiffness, length]) {
      const x = quantity(cm / 100, 'м')
      return {
        text: `В буфере стенда установлена пружина жёсткостью ${stiffness}. Из недеформированного состояния её сжали на ${length}. Закон Гука выполняется. Сколько джоулей энергии запасла пружина?`,
        hints: [
          'При сжатии сила упругости растёт от нуля до kx.',
          'Энергия равна площади треугольника под графиком модуля силы от сжатия. Выразите сжатие в метрах.'
        ],
        steps: [
          convert && `Переведём сжатие в метры. x = (${cm} / 100) м = ${x}.`,
          'Средний модуль силы упругости равен kx / 2. При сжатии на x пружина запасает энергию kx² / 2.',
          `E = ${stiffness} · (${x})² / 2`
        ],
        answer: k * cm * cm / 20000, unit: 'Дж'
      }
    }
  },
  {
    id: 'lift', name: 'Мощность подъёмника', topic: 'Работа и мощность', level: 2,
    axes: convert => [
      axis('Масса', 'кг', series(4, 20, 2)),
      convert ? axis('Высота', 'см', series(100, 300, 50)) : axis('Высота', 'м', series(2, 6)),
      axis('Время', 'с', [4, 5, 8, 10])
    ],
    build(convert, [m, h, t], [mass, height, time]) {
      const scale = convert ? 100 : 1
      const metres = quantity(h / scale, 'м')
      const work = quantity(m * 10 * h / scale, 'Дж')
      return {
        text: `Подъёмник равномерно поднимает ящик массой ${mass} на высоту ${height} за ${time}. Найдите полезную мощность подъёмника в ваттах. Примите g = 10 м/с².`,
        hints: [
          'Скорость ящика не меняется. Полезная работа идёт на увеличение потенциальной энергии.',
          'Вычислите mgh в джоулях и разделите на время в секундах.'
        ],
        steps: [
          convert && `Высота в метрах h = (${h} / 100) м = ${metres}.`,
          'При равномерном подъёме полезная работа равна приросту потенциальной энергии.',
          `A = mgh = ${mass} · 10 м/с² · ${metres} = ${work}.`,
          `P = A / t = ${work} / ${time}`
        ],
        answer: m * 10 * h / (scale * t), unit: 'Вт'
      }
    }
  },
  {
    id: 'current', name: 'Ток в резисторе', topic: 'Постоянный ток', level: 1,
    axes: convert => [
      axis('Напряжение', 'В', series(1, 20)),
      axis('Сопротивление', 'Ом', convert ? [200, 250, 400, 500, 800, 1000] : [10, 20, 25, 40, 50, 100])
    ],
    build(convert, [u, r], [voltage, resistance]) {
      const amperes = quantity(u / r, 'А')
      return {
        text: `В проверочной цепи напряжение на резисторе равно ${voltage}. Сопротивление резистора постоянно и равно ${resistance}. Найдите силу тока через резистор в ${convert ? 'миллиамперах' : 'амперах'}.`,
        hints: [
          'По закону Ома при одном и том же напряжении сила тока обратно пропорциональна сопротивлению.',
          convert ? 'Разделите напряжение на сопротивление. В одном ампере 1000 миллиампер.'
            : 'Отношение напряжения в вольтах к сопротивлению в омах даёт ток в амперах.'
        ],
        steps: [
          'Применим закон Ома для участка цепи.',
          convert ? `I = U / R = ${voltage} / ${resistance} = ${amperes}.` : `I = U / R = ${voltage} / ${resistance}`,
          convert && `Выразим ток в миллиамперах. I = (${num(u / r)} · 1000) мА`
        ],
        answer: u * (convert ? 1000 : 1) / r, unit: convert ? 'мА' : 'А'
      }
    }
  },
  {
    id: 'heat', name: 'Нагрев воды', topic: 'Тепловые явления', level: 2,
    axes: convert => [
      convert ? axis('Масса', 'г', series(100, 500, 50)) : axis('Масса', 'кг', series(1, 5)),
      axis('До нагрева', '°C', series(10, 30, 5)),
      axis('После нагрева', '°C', series(40, 80, 10))
    ],
    build(convert, [m, start, end], [mass, first, last]) {
      const scale = convert ? 1000 : 1
      const kg = quantity(m / scale, 'кг')
      const delta = quantity(end - start, '°C')
      return {
        text: `В лаборатории воду массой ${mass} нагрели с ${first} до ${last} без испарения. Сколько теплоты получила вода? Удельная теплоёмкость воды равна 4200 Дж/(кг·°C). Ответ дайте в джоулях.`,
        hints: [
          'Для расчёта нужно изменение температуры воды.',
          'Умножьте удельную теплоёмкость на массу в килограммах и на разность конечной и начальной температур.'
        ],
        steps: [
          convert && `Масса воды m = (${m} / 1000) кг = ${kg}.`,
          `Изменение температуры ΔT = (${end} − ${start}) °C = ${delta}.`,
          `Q = cmΔT = 4200 Дж/(кг·°C) · ${kg} · ${delta}`
        ],
        answer: 4200 * m * (end - start) / scale, unit: 'Дж'
      }
    }
  }
]

export const templates = definitions.map(({ id, name }) => ({ id, name }))

// Keep case and exponents. SI prefixes and dimensions can differ only by these.
export function signature(text) {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').replace(/(\d)\.(?=\d)/g, '$1,')
}

export function makePool(id, convert) {
  const def = definitions.find(entry => entry.id === id)
  if (!def || typeof convert !== 'boolean') throw new RangeError('Unknown template or preset')
  const axes = def.axes(convert)
  const level = def.level + Number(convert)
  let combinations = [[]]
  for (const { ticks } of axes) {
    combinations = combinations.flatMap(prefix => ticks.map(tick => [...prefix, tick]))
  }
  const unique = new Map()
  for (const values of combinations) {
    const givens = axes.map((axis, i) => axis.format(values[i]))
    const { text, hints, steps, answer, unit } = def.build(convert, values, givens)
    const key = signature(text)
    const result = quantity(answer, unit)
    const task = {
      title: `${def.name} · ${givens.join(' · ')}`,
      type: 'number', topic: def.topic, text, level, hints, answer, tolerance: 0,
      solution: `${steps.filter(Boolean).join('\n')} = ${result}.`
    }
    if (unique.has(key) && unique.get(key).result !== result) throw new Error('Inconsistent variant')
    unique.set(key, { key, givens, result, task })
  }
  return { axes, level, items: [...unique.values()] }
}

export const maxSeed = 999999
export const maxCount = 100

// A fixed shuffle of the full pool keeps earlier rows stable as the batch grows.
export function batch(pool, seed, count) {
  if (!Number.isInteger(seed) || seed < 0 || seed > maxSeed) throw new RangeError('Invalid seed')
  if (!Number.isInteger(count) || count < 1 || count > maxCount) throw new RangeError('Invalid count')
  const rows = pool.items.slice()
  let state = seed + 1
  for (let i = rows.length - 1; i > 0; --i) {
    state = state * 48271 % 2147483647
    const j = Math.floor(state * (i + 1) / 2147483647)
    ;[rows[i], rows[j]] = [rows[j], rows[i]]
  }
  return rows.slice(0, count)
}
