// Friction trainer level map. See the levels in docs/trainer-friction.md.
// ready: false marks an unfinished level as coming soon and prevents access.
export const LEVELS = [
  { n: 1, title: 'Горизонтальный стол', about: 'Брусок на неподвижной опоре: покой, скольжение и когда трения нет', ready: true },
  { n: 2, title: 'Наклонная плоскость и стена', about: 'Трение вверх или вниз по склону и когда ответ зависит от силы', ready: true },
  { n: 3, title: 'Движущаяся опора', about: 'Лента транспортёра: скорость считаем относительно ленты', ready: false },
  { n: 4, title: 'Тело на теле', about: 'Брусок на доске: пары сил по третьему закону', ready: false },
  { n: 5, title: 'Ускорение и тяга', about: 'Грузовик, шаг человека, колёса автомобиля', ready: false },
  { n: 6, title: 'Вращение', about: 'Монета на диске, поворот, стенка цилиндра', ready: false },
  { n: 7, title: 'Задачи в духе № 26', about: 'Несколько контактов в одной задаче', ready: false },
]

export const levelOf = (n) => LEVELS.find((l) => l.n === n)
