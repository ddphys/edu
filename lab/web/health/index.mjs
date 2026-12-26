const metrics = [
  ['students', 'Учеников'], ['tasks', 'Задач в банке'],
  ['assignments', 'Назначений'], ['attempts', 'Действий учеников']
]
const stamp = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit'
})
const number = new Intl.NumberFormat('ru-RU')
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const isTime = value => Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000

// Never promote an HTTP success, partial totals or a backup into a verified read or restore.
function valid(data) {
  if (!isRecord(data)) return false
  const { checkedAt, expiresAt, dbOk, counts, recovery } = data
  if (!isTime(checkedAt) || !isTime(expiresAt) || expiresAt <= checkedAt) return false
  if (recovery != null && !(isRecord(recovery) && typeof recovery.ok === 'boolean' &&
      isTime(recovery.checkedAt) && recovery.checkedAt <= checkedAt)) return false
  if (dbOk === false) return counts === null
  return dbOk === true && isRecord(counts) && metrics.every(([key]) =>
    Number.isSafeInteger(counts[key]) && counts[key] >= 0)
}

function browserInfo(view) {
  const missing = []
  if (typeof view.fetch !== 'function') missing.push('fetch')
  if (typeof view.structuredClone !== 'function') missing.push('structuredClone')
  if (typeof view.crypto?.randomUUID !== 'function') missing.push('crypto.randomUUID')
  return {
    label: missing.length ? 'Есть ограничения' : 'Функции доступны',
    tone: missing.length ? 'bad' : 'good',
    detail: (missing.length ? 'Недоступны: ' + missing.join(', ') + '. Обновите браузер.' :
      'Есть функции для запросов, копирования данных и создания идентификаторов.') +
      (view.navigator?.onLine === false ? ' Браузер сообщает, что сети нет. Локальный сервер может работать.' : '')
  }
}

function failure(status) {
  switch (status) {
    case 0: return ['Нет связи с сервером', 'Убедитесь, что окно DDFizz открыто, и повторите проверку.', 'Нет связи']
    case 401: return ['Сеанс завершён', 'Войдите снова и повторите проверку.', 'Требуется вход']
    case 403: return ['Нет доступа', 'Откройте кабинет преподавателя.', 'Доступ запрещён']
    case 404: return ['Проверка недоступна', 'Этот сервер не поддерживает проверку хранилища.', 'Метод не найден']
    case 409: return ['Профиль изменился', 'Обновите страницу и проверьте выбранный профиль.', 'Смена профиля']
    case 503: return ['Сервис временно недоступен', 'Повторите проверку чуть позже. Состояние базы неизвестно.', 'Ошибка сервиса']
    case 'timeout': return ['Сервер не ответил за 10 секунд', 'Проверьте окно DDFizz и повторите запрос.', 'Время ожидания истекло']
    case 'invalid': return ['Не удалось проверить данные', 'Формат ответа не распознан. Проверьте версию сервера.', 'Неверный ответ']
    case 'expired': return ['Проверьте сеанс заново', 'Срок сеанса мог истечь. Повторите проверку.', 'Нужна новая проверка']
    case 'missing': return ['Нет доступа к API', 'Откройте раздел в обновлённом браузере через DDFizz.', 'Недоступен']
    default: return ['Проверка не завершена', 'Повторите запрос. Если ошибка останется, проверьте сервер.', 'Ошибка запроса']
  }
}

export async function mount(root, ctx) {
  if (ctx.signal?.aborted) return
  const doc = root.ownerDocument
  const view = doc.defaultView
  function el(tag, cls, text) {
    const node = doc.createElement(tag)
    if (cls) node.className = cls
    if (text !== undefined) node.textContent = text
    return node
  }
  if (ctx.user?.role !== 'teacher') {
    root.replaceChildren(el('p', '', 'Проверка хранилища доступна только преподавателю.'))
    return
  }

  const banner = el('div', 'health-banner')
  const summary = el('div', 'health-summary')
  summary.setAttribute('role', 'status')
  summary.setAttribute('aria-atomic', 'true')
  const title = el('h2')
  const message = el('p')
  summary.append(title, message)
  const button = el('button', 'primary', 'Проверить снова')
  button.type = 'button'
  banner.append(summary, button)

  const stats = el('dl', 'health-stats')
  const values = metrics.map(([, label]) => {
    const cell = el('div')
    const value = el('dd')
    cell.append(el('dt', '', label), value)
    stats.append(cell)
    return value
  })
  const note = el('p', 'health-note',
    'Действия включают ответы, запросы подсказок, пропуски и возвраты к задачам. Проверка не записывает данные.')
  const grid = el('div', 'health-grid')
  function panel(name) {
    const box = el('section', 'health-panel')
    const status = el('strong')
    const hint = el('p')
    box.append(el('h3', '', name), status, hint)
    grid.append(box)
    return (label, detail = '', tone = '') => {
      status.textContent = label
      status.dataset.tone = tone
      hint.textContent = detail
      hint.hidden = !detail
    }
  }
  const session = panel('Сеанс преподавателя')
  const restore = panel('Последняя проверка восстановления')
  const api = panel('Локальный API')
  const browser = panel('Браузер')
  root.replaceChildren(banner, stats, note, grid)

  let stopped = false, pending = false, version = 0, timer
  function updateBrowser() {
    const { label, detail, tone } = browserInfo(view)
    browser(label, detail, tone)
  }
  function headline(label, detail, tone) {
    title.textContent = label
    message.textContent = detail
    banner.dataset.tone = tone
  }
  function totals(counts) {
    values.forEach((value, i) => {
      value.textContent = counts ? number.format(counts[metrics[i][0]]) : '—'
    })
  }
  function clearSnapshot() {
    totals(null)
    session('Срок неизвестен')
    restore('Нет данных')
  }
  function finish() {
    clearTimeout(timer)
    pending = false
    button.removeAttribute('aria-disabled')
    button.textContent = 'Проверить снова'
  }
  function fail(status) {
    finish()
    clearSnapshot()
    const [label, detail, reason] = failure(status)
    headline(label, detail, 'bad')
    api(reason, '', 'bad')
    if (status === 'expired') session('Требуется проверка', '', 'bad')
    if (status === 401) session('Требуется вход', '', 'bad')
  }
  function display(data, elapsed) {
    const { checkedAt, expiresAt, dbOk, counts, recovery } = data
    // Use server time and a conservative request-duration allowance for the expiry guard.
    const remaining = expiresAt - checkedAt - elapsed
    if (remaining <= 0) return fail('expired')
    finish()
    headline(dbOk ? 'База доступна для чтения' : 'Не удалось прочитать базу',
      'Проверено ' + stamp.format(checkedAt) + ' по местному времени. ' +
      (dbOk ? 'Запись не проверялась.' : 'Повторите проверку позже.'), dbOk ? 'good' : 'bad')
    totals(counts)
    session('До ' + stamp.format(expiresAt), 'Местное время. Повторный вход может потребоваться раньше.')
    if (recovery) {
      restore(recovery.ok ? 'Проверка пройдена' : 'Проверка не пройдена',
        stamp.format(recovery.checkedAt) + (recovery.ok ? ' по местному времени.' : ' по местному времени. Проверьте отчёт о восстановлении.'),
        recovery.ok ? 'good' : 'bad')
    } else {
      restore('Нет данных', 'Сервер не передал результат проверки восстановления.')
    }
    api('Ответ получен', 'Сервер вернул данные проверки.', 'good')
    function expireAfter(ms) {
      const delay = Math.min(ms, 2147483647)
      timer = setTimeout(() => ms > delay ? expireAfter(ms - delay) : fail('expired'), delay)
    }
    expireAfter(remaining)
  }
  async function check() {
    if (stopped || pending) return
    clearTimeout(timer)
    const request = ++version
    updateBrowser()
    clearSnapshot()
    if (typeof ctx.api !== 'function' || typeof view.fetch !== 'function') return fail('missing')
    pending = true
    button.setAttribute('aria-disabled', 'true')
    button.textContent = 'Проверяем…'
    headline('Проверяем хранилище', 'Запрашиваем данные локального сервера.', '')
    api('Ждём ответ')
    const start = performance.now()
    timer = setTimeout(() => {
      version++
      fail('timeout')
    }, 10000)
    try {
      const result = await ctx.api('/health')
      if (request !== version) return
      if (!valid(result)) return fail('invalid')
      display(result, performance.now() - start)
    } catch (error) {
      if (request === version) fail(error instanceof SyntaxError ? 'invalid' : error?.status)
    }
  }
  function cleanup() {
    stopped = true
    version++
    clearTimeout(timer)
    button.removeEventListener('click', check)
    view.removeEventListener('online', updateBrowser)
    view.removeEventListener('offline', updateBrowser)
    ctx.signal?.removeEventListener('abort', cleanup)
  }
  ctx.signal?.addEventListener('abort', cleanup, { once: true })
  button.addEventListener('click', check)
  view.addEventListener('online', updateBrowser)
  view.addEventListener('offline', updateBrowser)
  void check()
  return cleanup
}
