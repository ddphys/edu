import { count, grade, perSet, taskFor } from './motion.mjs'
import { createWriter, credit, nextId, restore } from './progress.mjs'
import { el } from './plot.mjs'
import { buildGraph, button, choices, quantity, resultBox, select } from './exercise.mjs'

const modes = { story: 'По условию', quantity: 'По графику' }
const tasks = Array.from({ length: count }, (_, id) => taskFor(id))

export async function mount(root, ctx) {
  const notice = el('div', 'g-notice')
  const main = el('div', 'g-main')
  const saveText = el('span', 'g-save')
  notice.setAttribute('role', 'alert')
  root.replaceChildren(notice, main)
  let state, writer, answer, view, warning, stopped = false

  function cleanup() {
    stopped = true
    view?.abort()
    warning?.abort()
    ctx.signal.removeEventListener('abort', cleanup)
  }
  if (ctx.signal.aborted) return cleanup
  ctx.signal.addEventListener('abort', cleanup, { once: true })

  function report(status) {
    if (stopped) return
    warning?.abort()
    warning = new AbortController()
    notice.replaceChildren()
    saveText.textContent = status === 'saving' ? 'Сохраняем…' : ''
    if (status === 'saving' || status === 'saved') return
    const text = {
      conflict: 'Прогресс изменён в другой вкладке. Ваши изменения не сохранены. Загрузка заменит их сохранённой версией.',
      unsaved: 'Прогресс не сохранён. Повторите сохранение или загрузите сохранённую версию без последних изменений.',
      unavailable: 'Не удалось загрузить прогресс. Для продолжения загрузите его снова.'
    }
    notice.append(el('span', '', text[status]))
    if (status === 'unsaved') {
      notice.append(button('Сохранить снова', () => writer.retry(), warning.signal))
    }
    notice.append(button('Загрузить снова', () => load(true), warning.signal))
    if (notice.getBoundingClientRect?.().bottom < 0) ctx.toast(text[status])
  }

  async function load(focus) {
    warning?.abort()
    main.inert = true
    notice.textContent = 'Загружаем прогресс…'
    try {
      const loaded = await ctx.load()
      if (stopped) return
      state = restore(loaded)
    } catch {
      if (!stopped) report('unavailable')
      return
    }
    answer = null
    writer = createWriter(data => ctx.save(data), report)
    report('saved')
    main.inert = false
    render(focus ? 'title' : '')
  }

  function go(id, mode = state.mode, focus = 'title') {
    answer = null
    const changed = id !== state.id || mode !== state.mode
    state = { ...state, id, mode }
    render(focus)
    if (changed) writer.write(state)
  }

  function render(focus) {
    view?.abort()
    view = new AbortController()
    const { signal } = view
    const { id, mode } = state
    const task = tasks[id]
    const story = mode === 'story'
    const solved = state.solved[mode]
    const result = answer && grade(task, mode, answer)
    const bar = el('div', 'g-bar')
    const switcher = el('div', 'g-modes')
    switcher.setAttribute('role', 'group')
    switcher.setAttribute('aria-label', 'Режим тренировки')
    for (const [key, name] of Object.entries(modes)) {
      const node = button(name, () => { if (key !== mode) go(id, key) }, signal)
      node.setAttribute('aria-pressed', String(mode === key))
      switcher.append(node)
    }
    const progress = el('div', 'g-progress')
    const meter = el('progress')
    meter.max = count
    meter.value = solved.length
    meter.setAttribute('aria-label', `Решено в режиме «${modes[mode]}»`)
    progress.append(el('strong', '', `Решено ${solved.length} из ${count}`), meter)
    bar.append(switcher, progress)

    const top = el('div', 'g-top')
    const start = id - id % perSet
    const menu = tasks.slice(start, start + perSet).map(t => [
      t.id, `${1+t.id%perSet}. ${t.name}${story && t.build ? ' · Построение' : ''}${solved.includes(t.id) ? ' ✓' : ''}`
    ])
    const scene = select('Задача', menu, id)
    scene.addEventListener('change', () => go(Number(scene.value)), { signal })
    const variants = Array.from({ length: count / perSet }, (_, i) => {
      const other = i * perSet + id % perSet
      return [other, `Вариант ${i+1}${solved.includes(other) ? ' ✓' : ''}`]
    })
    const variant = select('Вариант задачи', variants, id)
    variant.addEventListener('change', () => go(Number(variant.value)), { signal })
    top.append(scene, variant, saveText)
    const prompt = el('div', 'g-prompt')
    const title = el('h2', '', story
      ? task.build ? 'Постройте график координаты x(t)'
        : task.axis === 'x' ? 'Выберите график координаты x(t)' : 'Выберите график проекции скорости vₓ(t)'
      : task.quantity.title)
    title.tabIndex = -1
    prompt.append(title, el('p', '', story ? task.story : task.quantity.prompt))

    const form = el('form', 'g-form')
    const player = !story ? quantity(task, answer, signal)
      : task.build ? buildGraph(task, answer, signal) : choices(task, answer)
    const invalid = el('p', 'g-invalid')
    invalid.setAttribute('role', 'alert')
    const actions = el('div', 'g-actions')
    const next = () => go(nextId(state))
    let feedback
    form.append(player.node, invalid)
    if (result) {
      feedback = resultBox(task, mode, result)
      form.append(feedback)
      const retry = button(result.correct ? 'Решить ещё раз' : 'Попробовать снова',
        () => go(id, mode, 'answer'), signal, result.correct ? '' : 'primary')
      const advance = button('Следующая задача', next, signal, result.correct ? 'primary' : '')
      if (result.correct) actions.append(advance, retry)
      else actions.append(retry, advance)
      if (solved.length === count) feedback.append(el('strong', '', 'Все варианты в этом режиме решены.'))
    } else {
      const submit = el('button', 'primary', 'Проверить')
      submit.type = 'submit'
      actions.append(submit, button('Другая задача', next, signal))
    }
    form.append(actions)
    form.addEventListener('submit', event => {
      event.preventDefault()
      if (answer) return
      const input = player.read()
      if (input.error) {
        invalid.textContent = input.error
        input.target.focus()
        return
      }
      const evaluation = grade(task, mode, input)
      if (!evaluation) return
      answer = input
      const before = state
      if (evaluation.correct) state = credit(state)
      render('feedback')
      if (state !== before) writer.write(state)
    }, { signal })
    main.replaceChildren(bar, top, prompt, form)
    if (focus === 'feedback') feedback.focus()
    if (focus === 'title') title.focus()
    if (focus === 'answer') player.first.focus()
  }

  await load(false)
  return cleanup
}
