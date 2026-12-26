import { lessons, layouts, motions, calculate, readState, summary, createWriter } from './course.mjs'
import { icon } from './art.mjs'
import { el, button, choices, number, renderDashboard } from './views.mjs'

// Selecting a preset previews one tile. Hover and keyboard focus use CSS.
export function bindMotion(root, dashboard, signal, media = matchMedia('(prefers-reduced-motion: no-preference)')) {
  let preset = 'off'
  function sync() {
    dashboard.querySelector('.ds-preview')?.classList.remove('ds-preview')
    root.dataset.fx = media.matches ? preset : 'off'
  }
  media.addEventListener('change', sync, { signal })
  for (const type of ['animationend', 'animationcancel']) {
    dashboard.addEventListener(type, event => {
      if (event.animationName === 'design-' + preset) event.target.classList.remove('ds-preview')
    }, { signal })
  }
  signal.addEventListener('abort', () => { preset = 'off'; sync() }, { once: true })
  return {
    set(value) { preset = value; sync() },
    preview() {
      if (preset !== 'off' && media.matches) dashboard.querySelector('.ds-tile')?.classList.add('ds-preview')
    }
  }
}

export async function mount(root, ctx) {
  const life = new AbortController()
  const { signal } = life
  let state, view, writer, current, fromShortcut, queuedX, loading = false
  const layout = choices('layout', 'Макет', layouts)
  const motion = choices('motion', 'Движение плиток', motions)
  const quiet = el('input')
  quiet.type = 'checkbox'
  const favorite = button('favorite', 'ds-fav')
  const restore = button('restore', 'ds-restore', icon('back'), 'Вернуть')
  const tools = el('div', 'ds-tools', layout, motion,
    el('div', 'ds-prefs', el('label', '', quiet, 'Без анимации'), favorite, restore))
  const system = el('p', 'ds-system', 'Движение отключено в настройках устройства.')
  const dashboard = el('div', 'ds-dashboard')
  const notice = el('div', 'ds-sr')
  notice.setAttribute('role', 'status')
  const warning = el('div', 'ds-warning')
  warning.setAttribute('role', 'alert')
  warning.hidden = true
  const dialog = el('dialog', 'ds-dialog')
  dialog.setAttribute('aria-labelledby', 'design-title')
  let lessonEvents
  function closeLesson() {
    lessonEvents?.abort()
    if (dialog.open) dialog.close()
    dialog.replaceChildren()
  }

  function cleanup() {
    life.abort()
    writer?.close()
    closeLesson()
    ctx.signal.removeEventListener('abort', cleanup)
  }
  if (ctx.signal.aborted) return
  ctx.signal.addEventListener('abort', cleanup, { once: true })
  const effects = bindMotion(root, dashboard, signal)
  function render() { renderDashboard(dashboard, state, view) }
  function preferences() {
    for (const group of [layout, motion]) {
      for (const input of group.querySelectorAll('input')) {
        input.checked = input.value === (group === layout ? view.layout : view.motion)
      }
    }
    quiet.checked = state.quiet
    effects.set(state.quiet ? 'off' : view.motion)
    const fav = state.favorite
    const same = fav?.layout === view.layout && fav?.motion === view.motion
    favorite.replaceChildren(icon('heart', same), 'Избранный вид')
    favorite.setAttribute('aria-pressed', String(same))
    favorite.title = same ? 'Убрать из избранного' : 'Запомнить макет и движение'
    restore.hidden = !fav || same
    if (fav) {
      restore.title = layouts[fav.layout] + ' · ' + motions[fav.motion]
      restore.setAttribute('aria-label', 'Вернуть избранный вид · ' + restore.title)
    }
  }

  function report(status) {
    if (signal.aborted) return
    if (view) view.save = status
    const shortcut = dashboard.querySelector('.ds-shortcut')
    if (shortcut) shortcut.hidden = !shortcut.childElementCount || status !== 'saved'
    warning.hidden = status === 'saved' || status === 'saving'
    if (warning.hidden) return
    const failed = status === 'load'
    const message = failed ? 'Не удалось загрузить сохранённый вид и прогресс.'
      : status === 'conflict' ? 'Данные изменились в другом окне. Ваши изменения не сохранены.'
      : 'Изменения не сохранены. Проверьте соединение и повторите попытку.'
    warning.replaceChildren(el('span', '', message))
    if (status === 'error') warning.append(button('retry', '', 'Повторить'))
    warning.append(button('reload', '', failed ? 'Загрузить снова' : 'Отменить изменения и загрузить заново'))
  }
  async function load() {
    if (loading) return
    loading = true
    writer?.close()
    closeLesson()
    warning.hidden = true
    root.replaceChildren(el('p', '', 'Загружаем настройки…'), warning)
    let raw
    try { raw = await ctx.load() }
    catch {
      if (signal.aborted) return
      root.firstChild.remove()
      report('load')
      return
    } finally { loading = false }
    if (signal.aborted) return
    state = readState(raw)
    view = { layout: 'grid', motion: 'glow', ...state.favorite,
      selected: summary(state.progress).next, expanded: new Set(), save: 'saved' }
    writer = createWriter(value => ctx.save(value), report)
    preferences()
    render()
    root.replaceChildren(tools, system, warning, notice, dashboard, dialog)
  }

  function start(i, opener) {
    current = i
    fromShortcut = !!opener.closest('.ds-shortcut')
    view.selected = i
    const lesson = lessons[i], entry = state.progress[i]
    queuedX = entry.x
    const close = button('close', 'ds-close', icon('close'))
    close.setAttribute('aria-label', 'Закрыть урок')
    const title = el('h2', '', lesson.title)
    title.id = 'design-title'
    const value = el('strong')
    const range = el('input')
    Object.assign(range, { type: 'range', min: lesson.min, max: lesson.max, step: lesson.step, value: entry.x })
    range.setAttribute('aria-label', lesson.control)
    const result = el('output', 'ds-equation')
    function update() {
      entry.x = range.valueAsNumber
      value.textContent = entry.x + ' ' + lesson.unit
      range.setAttribute('aria-valuetext', value.textContent)
      result.textContent = calculate(lesson, entry.x)
    }
    update()
    lessonEvents = new AbortController()
    range.addEventListener('input', update, { signal: lessonEvents.signal })
    range.addEventListener('change', () => {
      queuedX = entry.x
      writer.write(state)
    }, { signal: lessonEvents.signal })
    const controls = el('div', 'ds-foot', button('close', '', 'К курсу'),
      button('finish', entry.done ? '' : 'primary', entry.done ? 'Снять отметку' : 'Завершить урок'))
    dialog.replaceChildren(el('div', 'ds-top', el('span', 'ds-cap', 'Урок ' + number(i) + ' из ' + lessons.length), close),
      title, el('p', '', lesson.scene),
      el('label', 'ds-slider', el('span', '', lesson.control), value, range),
      el('div', 'ds-result', el('span', '', lesson.result), el('strong', '', lesson.symbol), result),
      el('p', '', lesson.insight), warning, controls)
    dialog.showModal()
    range.focus()
    if (!entry.started) {
      entry.started = true
      writer.write(state)
    }
  }
  function leave(finish) {
    const entry = state.progress[current]
    if (finish) entry.done = !entry.done
    closeLesson()
    root.insertBefore(warning, notice)
    render()
    if (finish || queuedX !== entry.x) writer.write(state)
    const stats = summary(state.progress)
    notice.textContent = lessons[current].title + (entry.done ? ' · Пройден. ' : ' · Начат. ')
      + 'Пройдено ' + stats.count + ' из ' + stats.total
    const shortcut = fromShortcut && dashboard.querySelector('.ds-shortcut:not([hidden]) button')
    const tile = dashboard.querySelector('.ds-tile [data-action="start"][data-id="' + current + '"]')
    const returnTo = shortcut || tile
    returnTo.focus()
  }
  function choose(i, selector) {
    view.selected = i
    render()
    dashboard.querySelector(selector).focus({ preventScroll: true })
    notice.textContent = 'Выбран урок «' + lessons[i].title + '»'
  }

  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    leave(false)
  }, { signal })
  root.addEventListener('change', ({ target }) => {
    if (target === quiet) {
      state.quiet = quiet.checked
      preferences()
      writer.write(state)
    } else if (target.name === 'design-layout') {
      view.layout = target.value
      preferences()
      render()
    } else if (target.name === 'design-motion') {
      view.motion = target.value
      preferences()
      effects.preview()
    } else if (target.matches('.ds-picker')) {
      choose(Number(target.value), '.ds-picker')
    }
  }, { signal })
  root.addEventListener('click', e => {
    if (e.target.name === 'design-motion' && e.target.value === view.motion) effects.preview()
    const b = e.target.closest('button[data-action]')
    if (!b || loading) return
    const i = Number(b.dataset.id)
    switch (b.dataset.action) {
      case 'start': start(i, b); break
      case 'close': leave(false); break
      case 'finish': leave(true); break
      case 'choose': choose(i, '.ds-choice[data-id="' + i + '"]'); break
      case 'more': {
        const panel = b.closest('.ds-tile').querySelector('.ds-details')
        const show = panel.hidden
        panel.hidden = !show
        b.setAttribute('aria-expanded', String(show))
        if (show) {
          view.expanded.add(i)
          view.selected = i
        } else view.expanded.delete(i)
        break
      }
      case 'favorite':
        state.favorite = favorite.getAttribute('aria-pressed') === 'true'
          ? null : { layout: view.layout, motion: view.motion }
        preferences()
        writer.write(state)
        break
      case 'restore':
        Object.assign(view, state.favorite)
        preferences()
        render()
        favorite.focus()
        break
      case 'retry':
        writer.retry(state)
        if (dialog.open) dialog.querySelector('input').focus()
        else favorite.focus()
        break
      case 'reload':
        load().then(() => { if (!signal.aborted) root.querySelector('input:checked,button')?.focus() })
        break
    }
  }, { signal })
  await load()
  return cleanup
}
