const prefix = '#sample-pay/'
const lessons = [
  'Занятие по физике',
  'Практикум по механике',
  'Лабораторная работа по оптике',
  'Курс по электричеству',
  'Подготовка к экзамену'
]
const notice = '<strong class="pay-notice">Пример · Оплата отключена</strong>'
const explanation = 'Деньги не списываются. Сервис не создаёт заказ и не сохраняет статус оплаты.'
const escapeText = value => value.replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch])

// Only closed vocabularies and integer kopecks cross the trust boundary.
function validGroup(group) {
  return typeof group === 'string' && /^(?:[1-9]|1[01])[А-Д]$/.test(group)
}

function valid(group, lesson, kopecks) {
  return validGroup(group) && lessons.includes(lesson) && Number.isInteger(kopecks)
    && kopecks >= 1 && kopecks <= 10000000
}

function toKopecks(raw) {
  if (!/^(?:0|[1-9]\d{0,5})(?:[.,]\d{1,2})?$/.test(raw)) return NaN
  const [whole, fraction = ''] = raw.split(/[.,]/)
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

function encode(group, lesson, kopecks) {
  return prefix + encodeURIComponent(JSON.stringify([group, lesson, kopecks]))
}

export function paymentSample(hash) {
  let content = '<h1>Ссылка недействительна</h1><p>Попросите учителя создать новый пример.</p>'
  if (typeof hash === 'string' && hash.startsWith(prefix) && hash.length <= 512) {
    try {
      const [group, lesson, kopecks] = JSON.parse(decodeURIComponent(hash.slice(prefix.length)))
      if (valid(group, lesson, kopecks) && hash === encode(group, lesson, kopecks)) {
        const amount = (kopecks / 100).toLocaleString('ru-RU', {
          style: 'currency', currency: 'RUB'
        })
        content = `<div class="eyebrow">Для семьи · ${escapeText(group)} класс</div>
          <h1>${escapeText(lesson)}</h1>
          <div class="pay-total">Сумма в примере<strong>${escapeText(amount)}</strong></div>
          <p>Это демонстрация. Входить в кабинет и вводить данные карты не нужно.</p>`
      }
    } catch { /* Keep the generic error for malformed fragments. */ }
  }
  return `<main class="pay-demo pay-family">${notice}${content}<p class="muted">${explanation}</p></main>`
}

export function paymentPreview() {
  return `<form class="pay-demo" data-pay-preview method="dialog" autocomplete="off" novalidate>
    ${notice}
    <div class="pair"><h2 id="dtitle">Ссылка для семьи</h2>
      <button type="button" class="link" data-close>Закрыть</button></div>
    <span class="muted">Используйте вымышленные данные. Любой, у кого есть ссылка, может прочитать и изменить её содержимое. Ссылка может остаться в истории браузера.</span>
    <label>Вымышленный класс (от 1А до 11Д)
      <input name="group" placeholder="7Б" required spellcheck="false"></label>
    <label>Описание<select name="lesson">${lessons.map(text => `<option>${escapeText(text)}</option>`).join('')}</select></label>
    <label>Сумма в рублях (от 0,01 до 100 000)
      <input name="amount" inputmode="decimal" placeholder="850,50" required></label>
    <button class="primary" type="submit">Создать пример ссылки</button>
    <div role="alert" hidden></div>
    <label hidden data-pay-result>Скопируйте ссылку и откройте её в другом браузере на этом устройстве.
      <input readonly aria-label="Ссылка для просмотра"></label>
    <small class="muted">${explanation}</small>
  </form>`
}

function handlePreview(event) {
  const form = event.target.closest('#dialog form[data-pay-preview]')
  if (!form) return
  event.stopPropagation()
  const error = form.querySelector('[role=alert]')
  const result = form.querySelector('[data-pay-result]')
  const link = result.querySelector('input')
  error.hidden = result.hidden = true
  link.value = ''
  if (event.type !== 'submit') return
  event.preventDefault()
  const { group, lesson, amount } = form.elements
  const label = group.value.trim().toUpperCase()
  const kopecks = toKopecks(amount.value)
  if (!valid(label, lesson.value, kopecks)) {
    error.textContent = !validGroup(label)
      ? 'Укажите номер класса от 1 до 11 и русскую букву от А до Д, например 7Б.'
      : !lessons.includes(lesson.value) ? 'Выберите описание из списка.'
      : 'Введите от 0,01 до 100 000 рублей. После запятой допустимо до двух цифр.'
    error.hidden = false
    return
  }
  if (!['http:', 'https:'].includes(location.protocol)) {
    error.textContent = 'Создать ссылку можно только на странице приложения по HTTP или HTTPS.'
    error.hidden = false
    return
  }
  link.value = location.origin + '/' + encode(label, lesson.value, kopecks)
  result.hidden = false
  link.focus()
  link.select()
}

// Intercept only this dialog before the classroom's shared submit/change handlers.
if (typeof document !== 'undefined') {
  for (const type of ['submit', 'input', 'change']) document.addEventListener(type, handlePreview, true)
}
