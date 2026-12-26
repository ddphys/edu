export const groups = {
  scale: {force:'Динамометр', ruler:'Линейка', temp:'Термометр'},
  si: {spring:'Удлинение', move:'Смещение', mass:'Масса', area:'Площадь', volume:'Объём'}
}

// Parse exact finite decimals. Never round a response to a nearby graduation.
export function numberOf(input) {
  if (typeof input !== 'string' || input.length > 48) return null
  const s = input.trim().replace('−','-').replace(',','.')
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) return null
  const [whole, fraction=''] = s.replace(/^[+-]/,'').split('.')
  const digits = whole.replace(/^0+/,'') || '0'
  const tail = fraction.replace(/0+$/,'')
  return (s.startsWith('-') && (digits !== '0' || tail) ? '-' : '') + digits + (tail ? '.' + tail : '')
}

// All physics arithmetic uses integer counts of the smallest named decimal place.
function fmt(value, places=0, minimum=0) {
  const d = String(Math.abs(value)).padStart(places+1,'0')
  const part = places ? d.slice(-places).replace(/0+$/,'').padEnd(minimum,'0') : ''
  return (value<0 ? '−' : '') + (places ? d.slice(0,-places) : d) + (part ? ','+part : '')
}
const tenth = v => fmt(v,1)
const cm = v => fmt(v,1,1)+' см'
function force(n) {
  const step = [1,2,5][n%3]
  const pointer = 5+(11+n*7)%26
  const value = pointer*step
  const half = n%2===0
  const uncertainty = step*(half?5:10)
  const precision = uncertainty%10 ? 2 : 1
  const error = fmt(uncertainty,2)
  const report = (digits, delta) => '('+fmt(value*100,3,digits)+' ± '+delta+') Н'
  const correct = report(precision,error)
  const choices = [correct, report(precision+1,error), report(half?1:(step===2?1:2),fmt(step*(half?10:5),2))]
  const index = (n*2+1)%3
  choices.unshift(...choices.splice(3-index))
  const base = Math.floor(pointer/10)*step
  const label = i => String(i*step)
  return {
    unit:'Н', answer:tenth(value), question:'Какую силу показывает динамометр?',
    condition:'Ноль проверен. Указатель точно на штрихе. Введите только показание.',
    picture:{kind:'force',pointer,labels:[0,1,2,3].map(label)},
    description:'Шкала в ньютонах слева направо. Подписи через 10 равных промежутков — '+[0,1,2,3].map(label).join(', ')+'. Указатель на расстоянии '+pointer+' дел. вправо от нуля.',
    hint:'Разность соседних подписей разделите на число промежутков между ними.',
    steps:['Цена деления равномерной шкалы равна ('+2*step+' − '+step+') Н / 10 = '+tenth(step)+' Н.',
      'Отметка слева или под указателем — '+base+' Н. От неё до указателя ещё '+pointer%10+' дел.',
      'F = '+base+' Н + '+pointer%10+' × '+tenth(step)+' Н = '+tenth(value)+' Н.'],
    extra:{question:'Запишите результат. Погрешность по условию — '+(half?'половина цены деления':'одно деление')+'. Число знаков после запятой у обоих чисел должно совпадать.',
      choices,index,explain:'Погрешность равна '+tenth(step)+' Н'+(half?' / 2 = '+error+' Н':'')+'. Запись с одинаковой точностью — '+correct+'.'}
  }
}

function ruler(n) {
  const left = (12+n*7)%19
  const right = 25+(22+n*11)%26
  const position = i => i%10 ? 'на '+i%10+' дел. правее '+Math.floor(i/10)+' см' : 'на отметке '+i/10+' см'
  return {
    unit:'см',answer:tenth(right-left),question:'Какова длина полоски АБ?',
    condition:'Края полоски совпадают со штрихами. Дайте ответ в сантиметрах.',
    picture:{kind:'ruler',left,right},
    description:'От 0 до 5 см. На каждый сантиметр приходится 10 равных промежутков. Край А '+position(left)+', край Б '+position(right)+'.',
    hint:'Найдите координату каждого края. Длина — разность координат.',
    steps:['Между 0 и 1 см десять промежутков. Один равен 0,1 см.',
      'Край А — '+cm(left)+', край Б — '+cm(right)+'.',
      'Длина АБ = '+cm(right)+' − '+cm(left)+' = '+cm(right-left)+'.']
  }
}

function temp(n) {
  const step = [50,100,25][n%3]
  const pointer = (7+n*5)%17
  const labels = [-8,-4,0,4,8].map(i=>fmt(i*step,2))
  const answer = fmt((pointer-8)*step,2)
  const size = fmt(step,2)
  return {
    unit:'°C',answer,question:'Какую температуру показывает термометр?',
    condition:'Верх столбика совпадает со штрихом. Учитывайте знак температуры.',
    picture:{kind:'temp',pointer,labels},
    description:'Подписи в °C снизу вверх — '+labels.join(' · ')+'. Между соседними подписями четыре равных промежутка. От нижней отметки до верха столбика '+pointer+' дел.',
    hint:'Сначала найдите ноль. Выше него температура положительная, ниже — отрицательная.',
    steps:['Шкала равномерная. Одно деление равно '+labels[3]+' °C / 4 = '+size+' °C.',
      pointer===8?'Столбик доходит до нуля. Показание равно 0 °C.':
      'От нуля '+Math.abs(pointer-8)+' дел. '+(pointer<8?'вниз':'вверх')+'. Получаем '+(pointer<8?'−':'')+Math.abs(pointer-8)+' × '+size+' °C = '+answer+' °C.']
  }
}

function spring(n) {
  const start = 100+(14+n*13)%51
  const delta = 10+(30+n*17)%47
  const end = start+delta
  const result = fmt(delta,3,3)
  return {
    unit:'м', answer:result,question:'На сколько метров удлинилась пружина?',
    condition:'Длину измерили от одного крепления до и после растяжения. Схема условная.',
    picture:{kind:'spring',start,end,labels:[cm(start),cm(end)]},
    description:'До растяжения длина пружины '+cm(start)+', после — '+cm(end)+'.',
    hint:'Вычтите исходную длину. Сколько сантиметров в метре?',
    steps:['Вычитаем длины одной пружины. Общий постоянный сдвиг нуля в разности сократится.',
      'Δl = '+cm(end)+' − '+cm(start)+' = '+cm(delta)+'.',
      '1 см = 0,01 м. Удлинение равно '+cm(delta)+' × 0,01 м/см = '+result+' м.'],
  }
}

const conversions = {
  move:['мм','м',3,'Чему равна проекция перемещения в метрах?', 'Ось направлена вправо. Сохраните знак проекции.', '1 мм = 0,001 м. Множитель положительный, поэтому знак сохраняется.'],
  mass:['г','кг',3,'Какова масса образца в килограммах?', 'Весы обнулили с пустой платформой. На табло масса образца.', '1 кг = 1000 г. Значит, 1 г = 0,001 кг.'],
  area:['см²','м²',4,'Чему равна площадь пластины в м²?', 'На схеме уже дана площадь одной стороны.', '1 см² = (0,01 м)² = 0,0001 м². Множитель длины берём дважды.'],
  volume:['см³','м³',6,'Каков объём бруска в м³?', 'На схеме уже дан объём всего бруска.', '1 см³ = (0,01 м)³ = 0,000001 м³. Множитель длины берём трижды.']
}
export function exercise(kind,n) {
  if (kind==='force') return force(n)
  if (kind==='temp') return temp(n)
  if (kind==='ruler') return ruler(n)
  if (kind==='spring') return spring(n)
  const [source,unit,power,question,condition,rule] = conversions[kind]
  const value = (kind==='move' && n%2===0 ? -1 : 1)*(15+([235,1280,405,3600][Object.keys(conversions).indexOf(kind)]+n*173)%4871)
  const given = tenth(value)+' '+source
  const answer = fmt(value,power+1)
  return {unit,answer,question,condition,picture:{kind,given,value},description:groups.si[kind]+' — '+given+'.',
    hint:kind==='mass'?'В килограмме тысяча граммов.':'Определите, в какой степени стоит единица длины.',
    steps:[rule,given+' = '+tenth(value)+' × '+fmt(1,power)+' '+unit+' = '+answer+' '+unit+'.']}
}
