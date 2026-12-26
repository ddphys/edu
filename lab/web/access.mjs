const loginHint = 'От 3 до 48 символов. Латинские буквы, цифры, точка, дефис и подчёркивание.'
const passwordHint = 'От 15 до 128 символов. Можно использовать фразу с пробелами.'

export function normalizeLogin(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return /^[A-Za-z0-9._-]{3,48}$/.test(trimmed) ? trimmed.toLowerCase() : null
}

export function validLength(value) {
  // Match the server's NFC length check while submitting the original input.
  if (typeof value !== 'string' || value.length > 1024 || /[\uD800-\uDFFF]/u.test(value)) return false
  const count = [...value.normalize('NFC')].length
  return count >= 15 && count <= 128
}

function failure(status, mode) {
  if (status === 429) return 'Слишком много попыток. Попробуйте позже.'
  if (status === 0) return 'Нет связи с сервером. Проверьте подключение и повторите попытку.'
  if (mode === 'login') {
    if (status >= 500) return 'Сервер недоступен. Попробуйте позже.'
    return 'Не удалось войти. Проверьте логин и пароль.'
  }
  if (status === 409) return 'Не удалось сохранить данные. Обновите страницу и проверьте логин.'
  if (status === 400 || status === 422) return 'Проверьте данные. Если пароль слишком простой, выберите более длинную и редкую фразу.'
  if (status === 401 || status === 403) return mode === 'change'
    ? 'Проверьте текущий пароль. Если сессия завершена, войдите снова.'
    : 'Сессия завершена. Войдите снова.'
  return 'Не удалось подтвердить сохранение. Проверьте данные и попробуйте снова.'
}

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

export function renderLogin(root, {login}) {
  return render(root, 'login', login)
}

export function renderProfile(root, {account, save, onClose}) {
  const exists = account.login !== null
  return render(root, exists ? 'change' : 'setup', save, onClose, account.login, account.needsSetup)
}

function render(root, mode, submit, onClose, existingLogin, needsSetup) {
  const signingIn = mode === 'login'
  const changing = mode === 'change'
  const section = element('section', 'dd-access dd-access--' + mode)
  section.lang = 'ru'
  const prefix = 'dd-access-' + mode + '-'
  const title = element(signingIn ? 'h1' : 'h2', 'dd-access__title',
    signingIn ? 'Вход в кабинет' : changing ? 'Смена пароля' : 'Логин и пароль')
  title.id = prefix + 'title'
  if (signingIn) section.append(element('div', 'dd-access__brand', 'DDFizz'))
  section.append(title)
  if (!signingIn && needsSetup) {
    section.append(element('p', 'dd-access__intro', changing
      ? 'Чтобы продолжить, задайте новый пароль.'
      : 'Создайте данные для входа, чтобы в следующий раз войти без ссылки.'))
  }

  const form = element('form', 'dd-access__form')
  form.method = 'post'
  form.noValidate = true
  form.setAttribute('aria-labelledby', title.id)
  const fields = []
  const alert = element('p', 'dd-access__error')
  alert.setAttribute('role', 'alert')
  const status = element('p', 'dd-access__status')
  status.setAttribute('role', 'status')
  let busy = false

  function field(name, labelText, autocomplete, hint, revealText) {
    const group = element('div', 'dd-access__field')
    const label = element('label', '', labelText)
    const input = element('input')
    const secret = autocomplete !== 'username'
    input.name = name
    label.htmlFor = input.id = prefix + name
    input.type = secret ? 'password' : 'text'
    input.required = true
    input.autocomplete = autocomplete
    input.autocapitalize = 'none'
    input.setAttribute('autocorrect', 'off')
    input.spellcheck = false
    const issue = element('p', 'dd-access__issue')
    issue.id = input.id + '-issue'
    issue.setAttribute('aria-live', 'polite')
    group.append(label, input)
    let mask
    if (secret) {
      const toggle = element('button', 'dd-access__reveal')
      toggle.type = 'button'
      toggle.setAttribute('aria-controls', input.id)
      function reveal(show) {
        input.type = show ? 'text' : 'password'
        toggle.textContent = show ? 'Скрыть' : 'Показать'
        toggle.setAttribute('aria-label', toggle.textContent + ' ' + revealText)
      }
      mask = () => reveal(false)
      mask()
      toggle.addEventListener('click', () => reveal(input.type === 'password'))
      group.append(toggle)
    }
    const description = [issue.id]
    if (hint) {
      const help = element('p', 'dd-access__hint', hint)
      help.id = input.id + '-hint'
      group.append(help)
      description.push(help.id)
    }
    input.setAttribute('aria-describedby', description.join(' '))
    group.append(issue)
    form.append(group)
    function report(message = '') {
      issue.textContent = message
      if (message) input.setAttribute('aria-invalid', 'true')
      else input.removeAttribute('aria-invalid')
    }
    input.addEventListener('input', () => {
      report()
      alert.textContent = ''
      if (name === 'password') repeat?.report()
    })
    const item = {input, mask, report}
    fields.push(item)
    return item
  }

  const user = field('login', 'Логин', 'username', mode === 'setup' ? loginHint : '')
  if (changing) {
    user.input.value = existingLogin
    user.input.readOnly = true
  }
  const current = changing && field('currentPassword', 'Текущий пароль', 'current-password', '', 'текущий пароль')
  const password = signingIn
    ? field('password', 'Пароль', 'current-password', '', 'пароль')
    : field('password', changing ? 'Новый пароль' : 'Пароль', 'new-password', passwordHint,
      changing ? 'новый пароль' : 'пароль')
  const repeat = signingIn ? null : field('repeatPassword', 'Повторите пароль', 'new-password', '', 'повторный ввод пароля')
  const actions = element('div', 'dd-access__actions')
  const submitText = signingIn ? 'Войти' : changing ? 'Изменить пароль' : 'Сохранить'
  const send = element('button', 'primary', submitText)
  send.type = 'submit'
  actions.append(send)
  const close = element('button', 'dd-access__close', 'Отмена')
  close.type = 'button'
  if (!signingIn) {
    close.addEventListener('click', () => {
      if (busy) return
      cleanup()
      onClose()
    })
    actions.append(close)
  }
  form.append(alert, actions)
  section.append(form, status)
  if (signingIn) section.append(element('p', 'dd-access__note',
    'Для первого входа откройте ссылку от преподавателя.'))

  function wipe() {
    for (const {input, mask} of fields) {
      mask?.()
      input.value = ''
    }
  }
  function cleanup() {
    wipe()
    section.remove()
  }
  function pending(value) {
    busy = value
    form.setAttribute('aria-busy', String(value))
    for (const control of form.elements) control.disabled = value
    send.textContent = value ? (signingIn ? 'Входим…' : 'Сохраняем…') : submitText
    status.textContent = value ? send.textContent : ''
  }

  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (busy || section.parentNode !== root || form.parentNode !== section) return
    alert.textContent = ''
    for (const item of fields) {
      item.mask?.()
      item.report()
    }
    const login = normalizeLogin(changing ? existingLogin : user.input.value)
    if (!login) {
      user.report(!user.input.value.trim() ? 'Введите логин.' :
        mode === 'setup' ? 'Проверьте длину и символы логина.' : loginHint)
      user.input.focus()
      return
    }
    user.input.value = login
    for (const item of [current, password]) {
      if (item && !validLength(item.input.value)) {
        item.report(item.input.value ? 'Введите от 15 до 128 символов.' :
          item === current ? 'Введите текущий пароль.' : 'Введите пароль.')
        item.input.focus()
        return
      }
    }
    if (repeat && repeat.input.value !== password.input.value) {
      repeat.report('Пароли не совпадают. Проверьте оба поля.')
      repeat.input.focus()
      return
    }

    pending(true)
    try {
      if (signingIn) await submit({login, password: password.input.value})
      else await submit({login, currentPassword: current ? current.input.value : '', password: password.input.value})
    } catch (error) {
      if (section.parentNode !== root || !section.isConnected) return wipe()
      pending(false)
      alert.textContent = failure(error?.status, mode)
      const target = current || password
      target.input.focus()
      return
    }
    wipe()
    if (section.parentNode !== root || !section.isConnected) return
    pending(false)
    form.remove()
    status.textContent = signingIn ? 'Вход выполнен.' : changing ? 'Пароль изменён.' : 'Данные для входа сохранены.'
    if (!signingIn) {
      close.textContent = 'Готово'
      section.append(close)
      close.focus()
    }
  })

  root.replaceChildren(section)
  return cleanup
}
