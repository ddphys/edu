import {
  blankPage, exportText, hasText, otherModeHasText, readBook, remember, removePage, results
} from './model.mjs'
import { buildView, drawList } from './view.mjs'
import { createWriter } from './writer.mjs'

const warnings = {
  error: 'Тетрадь не сохранена. Повторите сохранение или скачайте копию перед выходом.',
  conflict: 'Тетрадь изменена в другом окне. Ваши правки не сохранены. Скачайте копию перед повторной загрузкой.',
  size: 'Тетрадь не сохранена. Превышен лимит 128 КиБ. Скачайте копию и сократите текст или удалите ненужную запись.',
  load: 'Не удалось прочитать тетрадь. Повторите загрузку. До этого изменения не сохраняются.'
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return
  const life = new AbortController()
  const { signal } = life
  const ui = buildView()
  const downloads = new Map()
  let book, page, mode, writer, lastInput, matches
  let loading = false
  let dirty = false
  root.replaceChildren(ui.shell)

  function cleanup() {
    if (signal.aborted) return
    life.abort()
    ctx.signal.removeEventListener('abort', cleanup)
    window.removeEventListener('beforeunload', guard)
    writer?.stop()
    for (const [url, timer] of downloads) {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
    }
    downloads.clear()
    ui.shell.remove()
  }
  ctx.signal.addEventListener('abort', cleanup, { once: true })

  function guard(event) {
    event.preventDefault()
    event.returnValue = true
  }

  function showState() {
    const state = writer?.state() ?? { problem: 'load', dirty: Boolean(book) }
    const { problem } = state
    if (state.dirty !== dirty) {
      dirty = state.dirty
      if (dirty) window.addEventListener('beforeunload', guard)
      else window.removeEventListener('beforeunload', guard)
    }
    ui.warning.hidden = !problem
    const text = warnings[problem] || ''
    if (ui.message.textContent !== text) ui.message.textContent = text
    ui.retry.hidden = problem !== 'error'
    ui.reload.disabled = Boolean(state.sending)
    ui.copy.hidden = !book?.pages.length
    if (!book) return
    const empty = !hasText(page)
    ui.save.disabled = empty || !page.draft || Boolean(problem)
    ui.pin.disabled = empty && !page.pinned
    ui.remove.disabled = !book.pages.includes(page)
    ui.download.disabled = empty
    const status = problem ? 'Не сохранено' : dirty ? 'Сохраняем…' : empty
      ? 'Автосохранение' : page.draft ? 'Черновик сохранён' : 'Запись сохранена'
    if (ui.status.textContent !== status) ui.status.textContent = status
    ui.status.classList.toggle('nb-error', Boolean(problem))
  }

  function list() {
    matches = results(book.pages, ui.search.value)
    drawList(ui, matches, book.pages.length, page)
  }

  function paint() {
    const free = mode === 'free'
    ui.free.setAttribute('aria-pressed', String(free))
    ui.steps.setAttribute('aria-pressed', String(!free))
    ui.grid.hidden = free
    ui.plain.hidden = !free
    ui.pinText.textContent = page.pinned ? 'Открепить' : 'Закрепить'
    ui.pin.title = ui.pinText.textContent
    ui.pin.setAttribute('aria-label', ui.pin.title)
    ui.other.hidden = !otherModeHasText(page, mode)
    ui.other.textContent = free ? 'В режиме «По шагам» тоже есть текст.' :
      'В режиме «Свободная запись» тоже есть текст.'
    list()
    showState()
  }

  function open(next, key) {
    page = next
    mode = !key || key === 'title' ? page.mode : key === 'free' ? 'free' : 'steps'
    lastInput = mode === 'free' ? ui.inputs.free : ui.inputs.given
    for (const [name, input] of Object.entries(ui.inputs)) input.value = page[name]
    paint()
    if (key) ui.inputs[key].focus()
  }

  async function load() {
    if (loading || signal.aborted || writer?.state().sending) return
    if (book && !window.confirm('Загрузить тетрадь заново? Несохранённые изменения будут потеряны.')) return
    loading = true
    ui.loading.hidden = false
    ui.work.inert = true
    ui.warning.hidden = true
    // A read can advance the host version. Never retry old data after that read.
    writer?.stop()
    writer = null
    try {
      const loaded = await ctx.load()
      if (signal.aborted) return
      book = readBook(loaded)
    } catch {
      if (!signal.aborted) showState()
      return
    } finally {
      loading = false
      ui.loading.hidden = true
      ui.work.inert = false
    }
    writer = createWriter(data => ctx.save(data), showState)
    ui.search.value = ''
    ui.work.hidden = false
    open(book.pages[0] ?? blankPage())
    if (book.pages[0]?.draft) ui.status.textContent = 'Черновик восстановлен'
  }

  function update(immediate) {
    page.mode = mode
    if (remember(book, page)) writer?.stage(book, immediate)
    if (immediate) paint()
    else {
      list()
      showState()
    }
  }

  function edit(input) {
    if (input === ui.search) return list()
    if (ui.inputs[input.name] !== input) return
    page[input.name] = input.value
    page.draft = true
    update(false)
  }

  function download(all) {
    const pages = all ? results(book.pages).map(item => item.page) : [page]
    const blob = new Blob([exportText(pages)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = all ? 'ddfizz-notebook.txt' : 'ddfizz-note.txt'
    link.hidden = true
    ui.shell.append(link)
    link.click()
    link.remove()
    downloads.set(url, setTimeout(() => {
      URL.revokeObjectURL(url)
      downloads.delete(url)
    }, 1000))
  }

  function select(index) {
    const match = matches[index]
    if (match) open(match.page, match.key || 'title')
  }

  ui.shell.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]')
    if (!button || button.disabled || loading) return
    const action = button.dataset.action
    switch (action) {
      case 'reload': return void load()
      case 'retry': return void writer?.retry()
      case 'all': return download(true)
      case 'export': return download(false)
      case 'open': return select(Number(button.dataset.index))
      case 'new':
        ui.search.value = ''
        return open(blankPage(mode), 'title')
      case 'steps':
      case 'free':
        if (mode === action) return
        mode = action
        lastInput = mode === 'free' ? ui.inputs.free : ui.inputs.given
        return update(true)
      case 'pin':
        page.pinned = !page.pinned
        return update(true)
      case 'insert':
        lastInput.focus()
        lastInput.setRangeText(button.dataset.symbol, lastInput.selectionStart, lastInput.selectionEnd, 'end')
        return edit(lastInput)
      case 'save':
        page.draft = false
        return update(true)
      case 'remove':
        if (!window.confirm('Удалить запись вместе с текстом обоих режимов?')) return
        ui.search.value = ''
        open(removePage(book, page), 'title')
        writer?.stage(book, true)
    }
  }, { signal })
  ui.search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && matches.length) select(0)
  }, { signal })
  ui.work.addEventListener('focusin', ({ target }) => {
    if (ui.inputs[target.name] === target) lastInput = target
  }, { signal })
  ui.work.addEventListener('input', ({ target }) => edit(target), { signal })
  ui.work.addEventListener('focusout', () => writer?.flush(), { signal })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) writer?.flush()
  }, { signal })
  await load()
  return cleanup
}
