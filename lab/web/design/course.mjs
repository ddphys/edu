export const layouts = { grid: 'Плитки', route: 'Маршрут', focus: 'Фокус' }
export const motions = { lift: 'Подъём', glow: 'Свет', sweep: 'Штрих' }
export const chapters = ['Кинематика', 'Динамика', 'Импульс и энергия']

// Six independent experiments. Each integer slider position gives an exact result.
export const lessons = [
  {
    title: 'Скорость', symbol: 'v = s / t',
    aim: 'Как связаны время и скорость на одном и том же участке пути?',
    scene: 'Поезд равномерно проходит 120 м. Меняйте время в пути и следите за скоростью.',
    insight: 'Если время в пути сократить вдвое, скорость на том же участке удвоится.',
    control: 'Время в пути', unit: 'с', min: 2, max: 10, step: 2, initial: 4,
    result: 'Скорость', resultUnit: 'м/с', value: t => 120 / t,
    expression: t => '120 / ' + t
  },
  {
    title: 'Ускорение', symbol: 'v = v₀ + at',
    aim: 'Как ускорение влияет на скорость ракеты через три секунды после старта?',
    scene: 'Ракета стартует из состояния покоя и летит вертикально вверх. Задайте постоянное ускорение на первые 3 с.',
    insight: 'За каждую секунду скорость возрастает на одну и ту же величину.',
    control: 'Ускорение', unit: 'м/с²', min: 1, max: 8, step: 1, initial: 3,
    result: 'Скорость через 3 с', resultUnit: 'м/с', value: a => a * 3,
    expression: a => '0 + ' + a + ' · 3'
  },
  {
    title: 'Сложение сил', symbol: 'Fₓ = F₁ − F₂',
    aim: 'При какой силе тяги ящик перестанет ускоряться?',
    scene: 'На ящик действуют две горизонтальные силы. Влево тянут с силой 4 Н. Меняйте силу тяги вправо. Ось x направлена вправо.',
    insight: 'При равных силах ускорение равно нулю. Если ящик уже двигался, он сохранит скорость.',
    control: 'Тяга вправо', unit: 'Н', min: 0, max: 8, step: 1, initial: 6,
    result: 'Проекция равнодействующей', resultUnit: 'Н', value: f => f - 4,
    expression: f => f + ' − 4'
  },
  {
    title: 'Сила и масса', symbol: 'a = F / m',
    aim: 'Как груз меняет разгон тележки при одной и той же силе?',
    scene: 'Равнодействующая сил на тележке равна 12 Н. Меняйте общую массу тележки с грузом.',
    insight: 'Вдвое большая масса при той же силе даёт вдвое меньшее ускорение.',
    control: 'Общая масса', unit: 'кг', min: 2, max: 8, step: 2, initial: 4,
    result: 'Ускорение', resultUnit: 'м/с²', value: m => 12 / m,
    expression: m => '12 / ' + m
  },
  {
    title: 'Импульс тела', symbol: 'p = mv',
    aim: 'Что произойдёт с импульсом мяча, если удвоить его скорость?',
    scene: 'Мяч массой 0,5 кг летит по прямой. Меняйте его скорость, сохраняя направление полёта.',
    insight: 'Модуль импульса растёт пропорционально скорости. Его направление совпадает с направлением движения.',
    control: 'Скорость мяча', unit: 'м/с', min: 1, max: 10, step: 1, initial: 5,
    result: 'Модуль импульса', resultUnit: 'кг·м/с', value: v => v / 2,
    expression: v => '0,5 · ' + v
  },
  {
    title: 'Энергия движения', symbol: 'Eₖ = mv² / 2',
    aim: 'Во сколько раз вырастет энергия санок, если удвоить скорость?',
    scene: 'Санки массой 4 кг скользят по льду. Сравните их кинетическую энергию при разных скоростях.',
    insight: 'При увеличении скорости вдвое кинетическая энергия возрастает в четыре раза.',
    control: 'Скорость санок', unit: 'м/с', min: 1, max: 8, step: 1, initial: 3,
    result: 'Кинетическая энергия', resultUnit: 'Дж', value: v => 2 * v * v,
    expression: v => '4 · ' + v + '² / 2'
  }
]

const number = new Intl.NumberFormat('ru-RU')
export function calculate(lesson, x) {
  const answer = number.format(lesson.value(x)).replace('-', '−')
  return lesson.expression(x) + ' = ' + answer + ' ' + lesson.resultUnit
}

export function readState(raw) {
  const fav = raw?.favorite
  const favorite = typeof fav?.layout === 'string' && Object.hasOwn(layouts, fav.layout)
    && typeof fav.motion === 'string' && Object.hasOwn(motions, fav.motion)
    ? { layout: fav.layout, motion: fav.motion } : null
  const progress = lessons.map(({ min, max, step, initial }, i) => {
    const entry = raw?.progress?.[i]
    const x = entry?.x
    const done = entry?.done === true
    return {
      started: done || entry?.started === true, done,
      x: Number.isInteger(x) && x >= min && x <= max && (x - min) % step === 0 ? x : initial
    }
  })
  return { favorite, quiet: raw?.quiet === true, progress }
}

export function summary(progress) {
  const total = progress.length
  const count = progress.filter(p => p.done).length
  const active = progress.flatMap((p, i) => p.started && !p.done ? [i] : [])
  const next = active[0] ?? progress.findIndex(p => !p.done)
  return { count, total, next: next < 0 ? 0 : next, resume: active.length === 1 ? active[0] : null }
}

// Coalesce rapid changes while saving. A failed write blocks later writes until
// an explicit retry or reload. A lost revision must be reloaded before saving.
export function createWriter(save, report) {
  let pending, blocked = false, writing = false, closed = false
  async function drain() {
    if (writing || closed || blocked || !pending) return
    writing = true
    report('saving')
    try {
      // Finish already requested saves on navigation, without touching the old UI.
      while (pending) {
        const snapshot = pending
        pending = null
        try {
          await save(snapshot)
        } catch (error) {
          pending ??= snapshot
          blocked = error?.status === 409 ? 'conflict' : 'error'
          if (!closed) report(blocked)
          return
        }
      }
      if (!closed) report('saved')
    } finally {
      writing = false
    }
  }
  return {
    write(value) {
      if (closed) return
      pending = structuredClone(value)
      return drain()
    },
    retry(current = pending) {
      if (closed || blocked !== 'error') return
      pending = structuredClone(current)
      blocked = false
      return drain()
    },
    close() { closed = true }
  }
}
