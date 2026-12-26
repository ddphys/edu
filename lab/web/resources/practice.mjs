// Original, ungraded practice. Every figure is redundant with its prompt.
const motion = 'На прямом участке проекция скорости vₓ линейно уменьшается с 9 м/с при t = 2 с до 3 м/с при t = 6 с.'
export const goals = [
  {
    topic: 'motion', title: 'Ускорение по графику', name: 'Торможение',
    prompt: motion + ' Чему равна проекция ускорения aₓ?',
    hint: 'Разделите изменение проекции скорости на длительность участка. Учтите знак.',
    unit: 'м/с²', value: -1.5,
    solution: 'aₓ = (3 − 9) / (6 − 2) = −1,5 м/с². Наклон прямой отрицательный.'
  },
  {
    topic: 'motion', title: 'Путь по графику', name: 'Пройденный путь', area: true,
    prompt: motion + ' Какой путь пройден за этот промежуток?',
    hint: 'На этом участке vₓ положительна. Путь равен площади трапеции под графиком.',
    unit: 'м', value: 24,
    solution: 'Средняя скорость равна (9 + 3) / 2 = 6 м/с. Путь за 4 с равен 6 · 4 = 24 м.'
  },
  {
    topic: 'gas', title: 'Давление газа', name: 'Нагревание при постоянном объёме',
    prompt: 'Идеальный газ в герметичном жёстком сосуде нагрели с 300 до 360 К. Начальное давление 120 кПа. Найдите конечное давление.',
    hint: 'При постоянных объёме и количестве газа отношение p/T остаётся постоянным.',
    unit: 'кПа', value: 144,
    solution: 'p₂ = p₁ · T₂ / T₁ = 120 · 360 / 300 = 144 кПа. Давление выросло на 20 %.'
  },
  {
    topic: 'circuit', title: 'Ток в параллельной цепи', name: 'Две ветви',
    prompt: 'Резисторы 4 Ом и 12 Ом соединены параллельно. Напряжение на участке равно 6 В. Найдите силу тока до разветвления.',
    hint: 'Напряжение на обеих ветвях одинаково. Вычислите ток в каждой по закону Ома.',
    unit: 'А', value: 2,
    solution: 'I = 6 / 4 + 6 / 12 = 1,5 + 0,5 = 2 А. До разветвления ток равен сумме токов в ветвях.'
  },
  {
    topic: 'lens', title: 'Изображение в линзе', name: 'Где поставить экран?',
    prompt: 'Предмет находится в 30 см от тонкой собирающей линзы с фокусным расстоянием 10 см. На каком расстоянии от линзы получится резкое изображение на экране?',
    hint: 'Используйте 1/F = 1/d + 1/f. Здесь d — расстояние до предмета, f — до экрана.',
    unit: 'см', value: 15,
    solution: '1/f = 1/10 − 1/30 = 1/15 см⁻¹. Экран нужен в 15 см от линзы с другой стороны.'
  },
  {
    topic: 'nucleus', title: 'Период полураспада', name: 'Остаток изотопа',
    prompt: 'В образце 64 мг радиоактивного изотопа. Его период полураспада равен 5 ч. Сколько миллиграммов этого изотопа останется через 15 ч?',
    hint: 'Определите число периодов. После каждого остаётся половина предыдущего количества.',
    unit: 'мг', value: 8,
    solution: 'Прошло 15 / 5 = 3 периода. Масса исходного изотопа равна 64 / 2³ = 8 мг.'
  }
]

export function checkAnswer(goal, raw) {
  const value = raw.trim().replace('−', '-').replace(',', '.')
  if (value.length > 14 || !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return 'invalid'
  return Number(value) === goal.value ? 'right' : 'wrong'
}

const figures = {
  motion: {
    line: 'M34 22V119H247 M30 38H38 M30 92H38 M98 115V123 M226 115V123',
    guides: 'M34 38H98V119 M34 92H226V119',
    accent: 'M98 38L226 92',
    labels: [[44,14,'vₓ, м/с'], [257,123,'t, с'], [19,42,'9'], [19,96,'3'], [24,133,'0'], [98,135,'2'], [226,135,'6']]
  },
  gas: {
    line: 'M22 44H102V105H22Z M174 44H254V105H174Z M117 75H159L151 67 M159 75L151 83',
    accent: 'M22 38H102 M174 38H254',
    labels: [[62,26,'300 К'], [214,26,'360 К'], [62,80,'120 кПа'], [214,80,'? кПа'], [138,130,'V = const']]
  },
  circuit: {
    line: 'M16 74H54V40H102 M54 74V108H102 M174 40H222V108H174 M222 74H260',
    accent: 'M102 27H174V53H102Z M102 95H174V121H102Z',
    labels: [[138,45,'4 Ом'], [138,113,'12 Ом'], [138,79,'6 В'], [28,64,'I ?']]
  },
  lens: {
    line: 'M14 82H264 M28 82V38L22 45 M28 38L34 45 M124 78V86 M220 78V86 M28 108V116 M28 112H172 M172 108V116',
    accent: 'M172 99V20L166 27 M172 20L178 27 M166 92L172 99L178 92',
    labels: [[50,24,'Предмет'], [124,99,'F'], [220,99,'F'], [100,131,'30 см'], [205,51,'10 см']]
  },
  nucleus: {
    line: 'M24 70H252 M24 64V76 M100 64V76 M176 64V76 M252 64V76',
    accent: 'M24 61V79 M252 61V79',
    labels: [[29,48,'64 мг'], [249,48,'? мг'], [24,99,'0'], [100,99,'5 ч'], [176,99,'10 ч'], [252,99,'15 ч']]
  }
}

export function diagram(goal) {
  const { line, guides, accent, labels } = figures[goal.topic]
  function svg(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val)
    return node
  }
  const plot = svg('svg', { viewBox: '0 0 276 144', 'aria-hidden': 'true', class: 'rs-plot' })
  if (goal.area) plot.append(svg('path', { d: 'M98 119V38L226 92V119Z', class: 'rs-area' }))
  if (guides) plot.append(svg('path', { d: guides, class: 'rs-guides' }))
  plot.append(svg('path', { d: line }), svg('path', { d: accent, class: 'rs-ink' }))
  for (const [x, y, label] of labels) {
    const node = svg('text', { x, y, 'text-anchor': 'middle' })
    node.textContent = label
    plot.append(node)
  }
  return plot
}
