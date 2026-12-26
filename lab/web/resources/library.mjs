// All destinations were opened on this date (Moscow time). Recheck before changing it.
export const reviewed = '2026-12-27'
export const topics = {
  exam: 'Экзамен',
  motion: 'Механика',
  gas: 'Молекулярная физика и термодинамика',
  circuit: 'Электродинамика',
  lens: 'Оптика',
  nucleus: 'Квантовая и ядерная физика'
}
export const providers = { fipi: 'ФИПИ', fox: 'Фоксфорд', oak: 'Oak National Academy' }
export const languages = { ru: 'Русский', en: 'Английский' }

const docs = 'https://doc.fipi.ru/navigator-podgotovki/navigator-ege/'
const site = 'https://fipi.ru/ege/'
const fox = 'https://foxford.ru/wiki/fizika/'
const oak = 'https://www.thenational.academy/teachers/programmes/physics-secondary-ks4-'

function source(id, topic, provider, url, title, action, format, year = '') {
  return { id, topic, provider, url, title, action, format, year,
    language: provider === 'oak' ? 'en' : 'ru', host: new URL(url).hostname.replace(/^www\./, '') }
}

export const library = [
  source('demo', 'exam', 'fipi', site + 'demoversii-specifikacii-kodifikatory',
    'Демоверсия и требования', 'Выберите «Физика» и свой год. Найдите тему в кодификаторе, а формат ответа сверьте по демоверсии и спецификации.', 'Документы', '2027'),
  source('bank', 'exam', 'fipi', site + 'otkrytyy-bank-zadaniy-ege',
    'Открытый банк заданий', 'Перейдите со страницы ФИПИ в банк и выберите физику. Если банк недоступен, решите задачу без сети в маршруте.', 'Вход в банк'),
  source('paper', 'exam', 'fipi', site + 'otkrytyy-bank-zadaniy-ege/otkrytyye-varianty-kim-ege',
    'Открытый вариант ЕГЭ', 'В разделе «Физика» выберите вариант 2026 года. Решите один блок на время и отметьте, на чём задержались.', 'Практика', '2026'),
  source('answers', 'exam', 'fipi', docs + 'MR_fizika_ege_2026.pdf',
    'Как оформить ответ', 'На с. 10 проверьте перевод единиц для краткого ответа. На с. 12–14 сравните ход своего решения с разбором развёрнутых ответов.', 'PDF', '2026'),

  source('fi-motion', 'motion', 'fipi', docs + '2026/fi-1-mehanika.pdf',
    'Кинематика и законы движения', 'Найдите формулы для движения с постоянным ускорением. Объясните, когда путь равен модулю перемещения.', 'PDF', '2026'),
  source('ru-motion', 'motion', 'fox', fox + 'ravnousk',
    'Скорость и ускорение', 'Сравните начальную и конечную проекции скорости. Разберите, как определить знак ускорения при равноускоренном движении.', 'Статья'),
  source('en-motion', 'motion', 'oak', oak + 'higher-aqa/units/measuring-and-calculating-motion/lessons/velocity-time-graphs-acceleration-and-distance-travelled-a-v-t',
    'Наклон и площадь на графике скорости', 'Найдите на графике ускорение по наклону и путь по площади. Проверьте себя в итоговом тесте урока.', 'Урок'),

  source('fi-gas', 'gas', 'fipi', docs + '2026/fi-2-molekuljarnaja-fizika.pdf',
    'Модель идеального газа', 'Найдите уравнение состояния. Выпишите, какие величины постоянны при нагревании газа в закрытом жёстком сосуде.', 'PDF', '2026'),
  source('ru-gas', 'gas', 'fox', fox + 'izoprocessy',
    'Как различить изопроцессы', 'Сравните графики изохоры, изобары и изотермы. При постоянном объёме выразите давление через температуру в кельвинах.', 'Статья'),
  source('en-gas', 'gas', 'oak', oak + 'higher-aqa/units/particle-explanations-of-density-and-pressure/lessons/explaining-changes-of-pressure',
    'Почему растёт давление', 'Объясните через движение частиц, что меняется при нагревании газа. Сравните с уменьшением объёма при постоянной температуре.', 'Урок'),

  source('fi-circuit', 'circuit', 'fipi', docs + '2026/fi-3-elektrodinamika.pdf',
    'Поле и постоянный ток', 'На с. 2 сравните закон Ома для участка и для полной цепи. Решите, нужно ли учитывать внутреннее сопротивление источника.', 'PDF', '2026'),
  source('ru-circuit', 'circuit', 'fox', fox + 'postoyanni-tok',
    'Закон Ома и соединение резисторов', 'Перед расчётом подпишите напряжение и силу тока для каждой ветви. Какая из этих величин одинакова для параллельных ветвей?', 'Статья'),
  source('en-circuit', 'circuit', 'oak', oak + 'foundation-aqa/units/electric-fields-and-circuit-calculations/lessons/analysing-parallel-circuits',
    'Ток в параллельных ветвях', 'В схемах урока найдите токи в ветвях по отдельности. Сравните их сумму с током до разветвления.', 'Урок'),
  source('ru-flux', 'circuit', 'fox', fox + 'yavlenie-jelektromagnitnoj-indukcii',
    'Электромагнитная индукция', 'Нарисуйте нормаль к контуру и отметьте угол в формуле магнитного потока. Предскажите, что произойдёт при повороте рамки.', 'Статья'),

  source('fi-lens', 'lens', 'fipi', docs + '2026/fi-4-indukcija.pdf',
    'Индукция, волны и оптика', 'Перейдите к геометрической оптике. Выберите закон для построения изображения и обозначьте на чертеже главную оптическую ось.', 'PDF', '2026'),
  source('ru-lens', 'lens', 'fox', fox + 'tonkielinzy',
    'Формула тонкой линзы', 'Для собирающей линзы постройте два луча от вершины предмета. Сверьте положение изображения с расчётом по формуле.', 'Статья'),
  source('en-lens', 'lens', 'oak', oak + 'higher-edexcel/units/electromagnetic-waves/lessons/scale-diagrams-for-converging-lenses',
    'Ход лучей в масштабе', 'Выберите масштаб и отметьте фокусы линзы. По пересечению лучей определите расстояние до изображения.', 'Урок'),

  source('fi-nucleus', 'nucleus', 'fipi', docs + '2026/fi-5-kvant.pdf',
    'Квантовая физика и эксперимент', 'Найдите закон радиоактивного распада и поясните, какую долю ядер теряет образец за один период полураспада.', 'PDF', '2026'),
  source('ru-nucleus', 'nucleus', 'fox', fox + 'atomnaja-i-jadernaja-fizika',
    'Атом, ядро и радиоактивность', 'Сопоставьте альфа- и бета-распад. Проверьте, как меняются массовое и зарядовое числа ядра в каждой реакции.', 'Статья'),
  source('en-nucleus', 'nucleus', 'oak', oak + 'foundation-aqa/units/nuclear-physics/lessons/activity-and-half-life-calculations',
    'Период полураспада по графику', 'Отметьте две точки, между которыми активность уменьшилась вдвое. Найдите интервал времени и проверьте его на следующем участке.', 'Урок')
]

export const byId = new Map(library.map(item => [item.id, item]))

function normalize(text) {
  return text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const index = library.map(item => normalize([
  item.title, item.action, item.format, item.year, item.host, topics[item.topic],
  providers[item.provider], languages[item.language], item.language,
  item.provider === 'fipi' ? 'ЕГЭ физика' : ''
].join(' ')))

export function findSources({ query = '', topic, provider, language } = {}, saved = null) {
  const words = normalize(query).split(' ')
  return library.filter((item, i) =>
    (!saved || Object.hasOwn(saved, item.id)) &&
    (!topic || topic === item.topic) &&
    (!provider || provider === item.provider) &&
    (!language || language === item.language) &&
    words.every(word => index[i].includes(word)))
}
