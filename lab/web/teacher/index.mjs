import { loadDashboard, directory, resolvePair } from './model.mjs'
import { el, button, header, sidebar, entries, detail, history, invitation } from './view.mjs'

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  if (ctx.user.role !== 'teacher') {
    root.textContent = 'Доступно только преподавателю.'
    return
  }
  const state = {mode:'pupil', selection:{}, draft:'', adding:false}
  let model, busy = false, disposed = false, expiry
  const get = selector => root.querySelector(selector)
  const focus = selector => get(selector)?.focus()
  const clearFilters = () => Object.assign(state,{query:'',filter:'all',logFilter:'all'})
  const rows = () => directory(model,state.mode,state.query,state.filter)
  const pair = () => resolvePair(model,state.selection,state.mode,rows())
  const events = new AbortController()
  function forget() {
    clearTimeout(expiry)
    Object.assign(state,{ticket:null,expired:false,inviteOpen:false})
  }
  function cleanup() {
    if (disposed) return
    disposed = true
    events.abort()
    forget()
    model = null
    root.replaceChildren()
    ctx.signal.removeEventListener('abort',cleanup)
  }
  ctx.signal.addEventListener('abort',cleanup,{once:true})
  function message(text) {
    const alert = get('.t-alert')
    alert.hidden = !text
    alert.textContent = text
    if (text) alert.focus()
  }
  function updateList() {
    const list = rows()
    const current = resolvePair(model,state.selection,state.mode,list)
    if (!current.primary && state.selection[state.mode]) {
      state.selection = {}
      forget()
      get('.t-main').replaceChildren(detail(model,state,{}))
    }
    get('.t-count').textContent = list.length + ' из ' + model[state.mode].length
    get('.t-list').replaceChildren(...entries(list,state,model))
    const active = get('.t-item[aria-pressed=true]')
    if (active) {
      const box = get('.t-list')
      const offset = active.offsetTop - box.offsetTop
      if (offset > box.clientHeight - active.offsetHeight) box.scrollTop = offset
    }
  }
  function draw(target) {
    const alert = el('div','t-alert')
    alert.setAttribute('role','alert')
    alert.tabIndex = -1
    alert.hidden = true
    const layout = el('div','t-layout',sidebar(state,model),el('div','t-main',detail(model,state,pair())))
    root.replaceChildren(el('fieldset','t-frame',header(model,state),alert,layout))
    updateList()
    if (target) focus(target)
  }
  function setBusy(value) {
    busy = value
    const frame = get('.t-frame')
    if (frame) frame.disabled = value
    root.setAttribute('aria-busy',String(value))
  }
  // Serialize all operations. A lost write reply requires a fresh read, never a replay.
  async function run(operation) {
    if (busy || disposed) return
    setBusy(true)
    try { await operation() }
    finally { if (!disposed) setBusy(false) }
  }
  const reason = error => error.status !== undefined ? error.message : 'Не удалось получить ответ сервера.'
  function failure(text) {
    forget()
    model = null
    state.selection = {}
    const alert = el('div','t-alert',text)
    alert.setAttribute('role','alert')
    root.replaceChildren(alert,button('reload','Загрузить заново','primary'))
    focus('[data-action=reload]')
  }
  async function refresh(initial = false, success = '') {
    try {
      const latest = await loadDashboard(ctx.api)
      if (disposed) return
      model = latest
      if (initial && model.pupil.length) state.selection.pupil = model.pupil[0].key
      const previous = state.selection
      const current = pair()
      const changed = (previous.task && !current.task) || (previous.pupil && !current.pupil)
      state.selection = {pupil:current.pupil?.key, task:current.task?.key}
      if (!current.pupil) forget()
      draw(initial ? null : success ? '[name=secondary]' : '[data-action=reload]')
      if (changed) ctx.toast('Список изменился. Проверьте выбор перед выдачей.')
      else if (success) ctx.toast(success)
      else if (!initial) ctx.toast('Данные обновлены.')
    } catch (error) {
      if (!disposed) failure((success ? success + ' ' : '') + 'Не удалось обновить журнал. ' + reason(error))
    }
  }
  function expire() {
    if (disposed || !state.ticket) return
    state.ticket = null
    state.expired = true
    if (state.inviteOpen) get('.t-invite')?.replaceWith(invitation(null,true))
  }
  async function post(path, body) {
    let result
    try { result = await ctx.api(path,body) }
    catch (error) {
      if (disposed) return
      if (error.status === 400 || (path === '/student' && error.status === 409 && model.pupil.some(p => p.name === body.name))) {
        setBusy(false)
        message(reason(error))
        if (path === '/student') focus('[name=alias]')
      } else {
        failure(reason(error) + ' Действие не подтверждено. Обновите журнал и проверьте данные.')
      }
      return
    }
    if (disposed) return
    if (path === '/invite') {
      state.ticket = result
      state.expired = false
      expiry = setTimeout(expire,Math.max(0,result.expiresAt - Date.now()))
      draw('[data-action=copy]')
      return
    }
    clearFilters()
    if (path === '/student') {
      forget()
      Object.assign(state,{adding:false,draft:'',mode:'pupil',selection:{pupil:String(result.id)}})
    }
    await refresh(false,path === '/student' ? 'Ученик добавлен.' : 'Задача выдана.')
  }
  async function copyTicket() {
    const ticket = state.ticket
    if (!ticket || ticket.expiresAt <= Date.now()) return expire()
    try {
      await navigator.clipboard.writeText(ticket.url)
      if (!disposed && state.ticket === ticket) ctx.toast('Ссылка скопирована.')
    } catch {
      if (disposed || state.ticket !== ticket) return
      setBusy(false)
      const input = get('[name=url]')
      input.focus()
      input.select()
      ctx.toast('Скопируйте выделенную ссылку вручную.')
    }
  }
  function chooseSecondary(key, next) {
    state.selection[state.mode === 'pupil' ? 'task' : 'pupil'] = key
    get('.t-main').replaceChildren(detail(model,state,pair()))
    focus(next)
  }
  function click(event) {
    const target = event.target.closest('button[data-action]')
    if (!target || busy || target.disabled) return
    const {action,key} = target.dataset
    if (action === 'reload') return run(() => refresh())
    if (!model || action === 'create') return
    message('')
    switch (action) {
      case 'editor': return ctx.go('editor')
      case 'add': state.adding = true; return draw('[name=alias]')
      case 'cancel': state.adding = false; state.draft = ''; return draw('[data-action=add]')
      case 'reset': clearFilters(); return draw('[name=query]')
      case 'mode':
        if (key === state.mode) return
        forget()
        clearFilters()
        state.mode = key
        if (!state.selection[key]) state.selection = {[key]:model[key][0]?.key}
        return draw('[name=query]')
      case 'pick':
        if (state.selection[state.mode] !== key) {
          forget()
          state.selection = {[state.mode]:key}
          state.logFilter = 'all'
        }
        draw()
        return focus(get('[name=secondary]') ? '[name=secondary]' : '.t-item[aria-pressed=true]')
      case 'recipient': return chooseSecondary(key,'[data-action=assign]')
      case 'showPupil':
        clearFilters()
        state.mode = 'pupil'
        state.selection.pupil = key
        return draw('[name=secondary]')
      case 'assign': {
        const {payload} = pair()
        if (payload) return run(() => post('/assign',payload))
        return
      }
      case 'invite':
        state.inviteOpen = !state.inviteOpen
        return draw(!state.inviteOpen ? '[data-action=invite]' : state.ticket ? '[data-action=copy]' : '[data-action=issue]')
      case 'issue': {
        const {pupil} = pair()
        if (pupil && state.inviteOpen && !state.ticket) return run(() => post('/invite',{studentId:pupil.id}))
        return
      }
      case 'copy': return run(copyTicket)
    }
  }
  function submit(event) {
    event.preventDefault()
    if (busy || !state.adding) return
    const name = state.draft.trim()
    if (!name) {
      message('Введите вымышленное имя.')
      return focus('[name=alias]')
    }
    return run(() => post('/student',{name}))
  }
  function input({target}) {
    if (busy) return
    if (target.name === 'alias') state.draft = target.value
    if (target.name === 'query') {
      state.query = target.value
      updateList()
    }
  }
  function change({target}) {
    if (busy) return
    if (target.name === 'filter') {
      state.filter = target.value
      updateList()
    } else if (target.name === 'secondary') {
      chooseSecondary(target.value,'[name=secondary]')
    } else if (target.name === 'logFilter') {
      state.logFilter = target.value
      get('.t-history').replaceWith(history(model,state,pair().primary))
      focus('[name=logFilter]')
    }
  }
  function keydown(event) {
    if (busy || !model || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    const {target,key} = event
    if (key === 'Escape') {
      if (target.closest('.t-create')) get('[data-action=cancel]').click()
      else if (target.closest('.t-invite')) get('[data-action=invite]').click()
      return
    }
    if (key !== 'ArrowDown' && key !== 'ArrowUp') return
    if (target.name !== 'query' && target.dataset.action !== 'pick') return
    const list = [...root.querySelectorAll('.t-item')]
    if (!list.length) return
    event.preventDefault()
    const i = list.indexOf(target)
    if (key === 'ArrowUp' && i <= 0) focus('[name=query]')
    else list[Math.min(list.length - 1,i + (key === 'ArrowDown' ? 1 : -1))].focus()
  }
  for (const [type,fn] of Object.entries({click,submit,input,change,keydown})) {
    root.addEventListener(type,fn,{signal:events.signal})
  }
  clearFilters()
  root.textContent = 'Загружаем журнал…'
  await run(() => refresh(true))
  return cleanup
}
