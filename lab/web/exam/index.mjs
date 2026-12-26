import {topics} from './items.mjs'
import {sets, limit, start, restore, expire, resume, pause, report, outcome, writer} from './model.mjs'

const labels = {blank:'Без ответа', invalid:'Неверный формат', correct:'Верно', wrong:'Ошибка'}
const mode = id => id ? 'Короткая серия' : 'Мини-вариант'
const title = id => id ? topics[id - 1] : mode(id)
const done = r => r?.status === 'expired' || r?.status === 'finished'
const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2,'0')).join(':')
}
const short = text => el('p','sub',text)
function el(tag, cls, ...children) {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  n.append(...children)
  return n
}
function button(text, fn, cls = '') {
  const b = el('button', cls, text)
  b.type = 'button'
  b.onclick = fn
  return b
}
function group(legend, cls, ...children) {
  return el('fieldset', cls, el('legend','',legend), ...children)
}
function radio(name, checked, select, cls, ...children) {
  const input = el('input')
  input.type = 'radio'
  input.name = 'exam-' + name
  input.checked = checked
  input.onchange = select
  return el('label',cls,input,...children)
}
function timer(deadline) {
  const t = el('span','clock',clock(deadline - Date.now()))
  t.dataset.deadline = deadline
  t.setAttribute('role','timer')
  t.setAttribute('aria-label','Осталось времени')
  return t
}

export async function mount(root, ctx) {
  const notice = el('div','notice'), screen = el('div','screen'), live = el('span','sr')
  live.setAttribute('role','status')
  const sync = el('span','sync')
  sync.setAttribute('role','status')
  root.replaceChildren(notice,screen,sync,live)
  let state, selected = 0, timed = false, confirming = false, disposed = false, interval
  let write, loading = false
  function cleanup() {
    disposed = true
    clearInterval(interval)
    ctx.signal.removeEventListener('abort',cleanup)
    root.replaceChildren()
  }
  if (ctx.signal.aborted) return cleanup
  ctx.signal.addEventListener('abort',cleanup,{once:true})

  function showStatus(status) {
    if (disposed) return
    sync.textContent = status === 'saving' ? 'Сохраняем…' : status === 'saved' ? 'Сохранено' : ''
    notice.replaceChildren()
    if (status === 'failed' || status === 'conflict') {
      warn(status === 'conflict'
        ? 'В другой вкладке есть изменения. Эта версия не сохранена.'
        : 'Не удалось сохранить изменения. Не закрывайте вкладку.', status === 'failed')
    }
  }
  function warn(text, retry = false) {
    const box = el('div','warning',el('p','',text))
    box.setAttribute('role','alert')
    if (retry) box.append(button('Сохранить снова',() => write(state,true)))
    box.append(button(state ? 'Загрузить сохранённую версию' : 'Повторить загрузку',() => {
      if (!state || window.confirm('Заменить изменения в этой вкладке сохранённой версией?')) load()
    }))
    notice.replaceChildren(box)
  }
  async function load() {
    if (loading || disposed) return
    loading = true
    screen.inert = true
    try {
      const loaded = restore(await ctx.load())
      if (disposed) return
      state = loaded
      selected = state.current ?? state.runs.findIndex(r => r && !done(r))
      if (selected < 0) selected = 0
      notice.replaceChildren()
      write = writer(data => ctx.save(data),showStatus)
      confirming = false
      sync.textContent = ''
      if (sweep()) write(state,true)
      else if (loaded.runs.some(Boolean)) sync.textContent = 'Сохранено'
      render(false)
    } catch {
      if (!disposed) warn('Не удалось открыть сохранённую тренировку. Данные не заменены.')
    } finally {
      screen.inert = false
      loading = false
    }
  }
  function sweep() {
    let changed = false
    for (const r of state.runs) if (expire(r,Date.now())) changed = true
    return changed
  }
  function tick() {
    if (!state || disposed || loading) return
    const before = state.runs[state.current]?.status
    if (sweep()) {
      write(state)
      if (state.current === null || before !== state.runs[state.current]?.status) {
        confirming = false
        render(state.current !== null)
      }
    }
    for (const t of screen.querySelectorAll('[data-deadline]')) {
      const left = Number(t.dataset.deadline) - Date.now()
      const value = clock(left)
      if (value !== t.textContent) {
        if (value === '01:00') live.textContent = 'Осталась одна минута'
        t.textContent = value
      }
      t.classList.toggle('urgent',left <= 60000)
    }
  }
  function allowed(r) {
    if (disposed || loading || state.current !== r.id || r.status !== 'active') return false
    if (expire(r,Date.now())) {
      confirming = false
      write(state)
      render()
      return false
    }
    return true
  }
  function change(id) {
    selected = id ?? state.current ?? selected
    state.current = id
    confirming = false
    write(state)
    render()
  }
  function open(id) {
    const r = state.runs[id]
    expire(r,Date.now())
    resume(r,Date.now())
    change(id)
  }
  function setup() {
    const pick = (id, name, info, detail) => radio('mode',!!id === !!selected,() => {
      selected = id
      render(false)
      screen.querySelector('.formats input:checked').focus()
    },'format',el('span','stack',el('strong','',name),el('b','',info),short(detail)))
    screen.append(group('Формат тренировки','formats',
      pick(0,mode(0),'15 заданий · 5 тем','Чередуйте темы и распределяйте время.'),
      pick(1,mode(1),'3 задания · 1 тема','Выберите тему и решайте с паузами.')))
    const panel = el('div','panel stack')
    if (selected) {
      const select = el('select')
      topics.forEach((topic,i) => {
        const option = el('option','',topic)
        option.value = i+1
        option.selected = selected === i+1
        select.append(option)
      })
      select.onchange = () => {
        selected = Number(select.value)
        render(false)
        screen.querySelector('select').focus()
      }
      panel.append(el('label','stack',el('b','','Тема серии'),select))
    } else {
      panel.append(el('div','topics',...topics.map(t => el('span','',t))))
    }
    const r = state.runs[selected]
    if (r && !done(r)) {
      panel.append(el('div','row',el('b','',r.status === 'paused' ? 'На паузе' : 'В процессе'),
        short('Ответов ' + report(r).answered + ' из ' + r.answers.length),
        r.deadline ? timer(r.deadline) : r.paused ? clock(r.paused) : 'Без лимита',
        button('Продолжить',() => open(selected),'primary')))
    } else {
      const info = short('')
      function describe() {
        info.textContent = !timed ? 'Решайте в своём темпе. Можно выйти и продолжить позже.'
          : 'По истечении времени ответы закроются. ' + (selected
            ? 'Перед выходом нажмите «Пауза», иначе время продолжит идти.'
            : 'Отсчёт идёт даже при закрытой вкладке.')
      }
      describe()
      panel.append(group('Время','row',
        radio('time',!timed,() => {timed = false; describe()},'option','Без лимита'),
        radio('time',timed,() => {timed = true; describe()},'option',limit(selected)/60000 + ' минут')),info)
      const launch = button(r ? 'Повторить задания' : 'Начать тренировку',() => {
        if (r && !window.confirm('Начать заново с теми же заданиями? Предыдущий разбор этого набора будет заменён.')) return
        state.runs[selected] = start(selected,timed,Date.now(),!!r)
        change(selected)
      },'primary')
      panel.append(el('div','row',launch,...(r ? [button('Открыть разбор',() => open(selected),'quiet')] : [])))
    }
    screen.append(panel)
    const others = state.runs.filter(run => run && run.id !== selected && !done(run))
    if (others.length) screen.append(el('div','row',el('b','','Не завершено'),
      ...others.map(run => button(title(run.id),() => open(run.id)))))
  }

  function go(r, i) {
    if (!allowed(r)) return
    r.position = i
    confirming = false
    write(state)
    render()
  }

  function navigation(r) {
    const {rows,answered,counts} = report(r)
    const grid = el('div','numbers')
    for (const {i,status,flagged} of rows) {
      const valid = status === 'correct' || status === 'wrong'
      const mark = (flagged ? '⚑' : '') + (valid ? '✓' : status === 'invalid' ? '!' : '')
      const jump = button(String(i+1),() => go(r,i),valid ? 'filled' : '')
      if (mark) jump.append(el('small','',mark))
      if (r.position === i && !confirming) jump.setAttribute('aria-current','step')
      jump.setAttribute('aria-label', 'Задание ' + (i+1) + ', ' + (valid ? 'есть ответ' : labels[status]) + (flagged ? ', отмечено' : ''))
      grid.append(jump)
    }
    const bar = el('progress')
    bar.max = rows.length
    bar.value = answered
    bar.setAttribute('aria-label','Заполнено ответов')
    const box = el('aside','panel stack',el('b','','Ответов ' + answered + ' из ' + rows.length),bar,grid,
      short('✓ Есть ответ · ⚑ Отмечено · ! Формат'))
    box.setAttribute('aria-label','Переход между заданиями')
    if (counts.flagged) box.append(button('К отметке · ' + counts.flagged,() => {
      const next = rows.find(row => row.flagged && row.i > r.position) || rows.find(row => row.flagged)
      go(r,next.i)
    },'quiet'))
    if (!confirming) box.append(button('Завершить',() => {
      if (allowed(r)) { confirming = true; render() }
    },'quiet'))
    return box
  }

  function question(r, nav) {
    const i = r.position, q = sets[r.id][i]
    const heading = el('h2','','Задание ' + (i+1) + ' из ' + r.answers.length)
    const box = el('div','task stack',el('div','row spread',heading,el('b','tag',topics[q.topic])),
      el('p','prompt',q.prompt))
    const clear = button('Очистить',() => {if (allowed(r)) {r.answers[i] = ''; go(r,i)}},'link')
    clear.disabled = !r.answers[i]
    function edit(value) {
      if (!allowed(r)) return
      r.answers[i] = value
      clear.disabled = !value
      write(state)
      const fresh = navigation(r)
      nav.replaceWith(fresh)
      nav = fresh
    }
    if (q.options) {
      box.append(group('Выберите один ответ','answers',...q.options.map((text,j) =>
        radio('answer',r.answers[i] === String(j),() => edit(String(j)),'option',text))))
    } else {
      const input = el('input')
      input.type = 'text'
      input.inputMode = 'decimal'
      input.maxLength = 32
      input.autocomplete = 'off'
      input.value = r.answers[i]
      input.setAttribute('aria-label','Ответ в единицах ' + q.unit)
      input.setAttribute('aria-describedby','exam-help')
      const hint = short('')
      hint.id = 'exam-help'
      hint.setAttribute('aria-live','polite')
      function validate() {
        const bad = outcome(q,input.value) === 'invalid'
        input.setAttribute('aria-invalid',String(bad))
        hint.classList.toggle('bad',bad)
        hint.textContent = bad ? 'Проверьте запись. Введите только число, например −0,5.'
          : 'Только число. Подойдёт запятая или точка.'
      }
      input.oninput = () => {edit(input.value); validate()}
      validate()
      const sign = button('±',() => {
        if (!allowed(r)) return
        const s = input.value.trim()
        if (s.length >= 32 && !/^[-+−]/.test(s)) return
        input.value = /^[-−]/.test(s) ? s.slice(1) : '-' + s.replace(/^\+/,'')
        input.oninput()
        input.focus()
      })
      sign.setAttribute('aria-label','Изменить знак ответа')
      box.append(el('div','stack',el('b','','Ваш ответ'),el('div','entry',input,el('b','',q.unit),sign),hint))
    }
    const flag = button('⚑ Отметить',() => {
      if (!allowed(r)) return
      r.flags[i] = !r.flags[i]
      write(state)
      render(false)
      screen.querySelector('.flag').focus()
    },'flag')
    flag.setAttribute('aria-pressed',String(r.flags[i]))
    if (r.flags[i]) flag.textContent = '⚑ Снять отметку'
    const prev = button('Назад',() => go(r,i-1))
    prev.disabled = i === 0
    const next = i < r.answers.length - 1
      ? button('Далее →',() => go(r,i+1),'primary')
      : button('К завершению',() => { if (allowed(r)) { confirming = true; render() } },'primary')
    box.append(el('div','row',flag,clear),el('div','row spread actions',prev,next))
    return box
  }

  function finish(r) {
    const {counts,rows} = report(r)
    const box = el('div','task stack',el('h2','','Завершить тренировку?'),
      short('После завершения изменить ответы нельзя. Отметки сохранятся в разборе.'))
    for (const [status,n] of [['invalid',counts.invalid],['blank',counts.blank],['flagged',counts.flagged]]) {
      const text = status === 'flagged' ? 'Отмечено' : labels[status]
      const row = rows.find(row => status === 'flagged' ? row.flagged : row.status === status)
      if (n) box.append(button(text + ' · ' + n + ' →',() => go(r,row.i)))
    }
    box.append(el('div','row actions',button('Вернуться',() => go(r,r.position)),
      button('Завершить и проверить',() => {
        if (!allowed(r)) return
        r.status = 'finished'
        change(r.id)
      },'primary')))
    return box
  }

  function review(r) {
    const {rows,counts} = report(r)
    screen.append(el('div','panel stack',el('h2','',r.status === 'expired' ? 'Время вышло' : 'Тренировка завершена'),
      el('strong','score','Верно ' + counts.correct + ' из ' + rows.length),
      el('p','','Ошибок ' + counts.wrong + ' · Без ответа ' + counts.blank + ' · Неверный формат ' + counts.invalid),
      short('В каждой теме всего три задания. Результат относится только к этой попытке. Раскройте задание для разбора.')))
    topics.forEach((topic,t) => {
      const subset = rows.filter(row => row.q.topic === t)
      if (!subset.length) return
      const section = el('section','stack',el('div','row spread',el('h3','',topic),
        el('b','tag','Верно ' + subset.filter(row => row.status === 'correct').length + ' из ' + subset.length)))
      for (const {q,i,status,flagged} of subset) {
        const raw = r.answers[i]
        const summary = el('summary','',(flagged ? '⚑ ' : '') + (i+1) + '. ' + q.skill + ' · ',
          el('b',status,labels[status]))
        const body = el('div','stack',el('p','',q.prompt))
        if (status === 'blank' || status === 'invalid') {
          if (q.options) body.append(short(q.options.join(' · ')))
          else body.append(short('Единица ответа — ' + q.unit))
          if (status === 'invalid') body.append(short('Ваша запись — ' + raw))
          body.append(short('Попробуйте решить задание при повторе. Разбор доступен после ответа в нужном формате.'))
        } else {
          const answer = q.options ? q.options[Number(raw)] : raw.trim().replace('.',',') + ' ' + q.unit
          const correct = q.options ? q.options[q.key] : String(q.key).replace('.',',') + ' ' + q.unit
          body.append(short('Ваш ответ — ' + answer),el('b','','Верный ответ — ' + correct),el('p','',q.solution))
        }
        section.append(el('details','',summary,body))
      }
      screen.append(section)
    })
    screen.append(button('К выбору формата',() => change(null)))
  }

  function render(focus = true) {
    screen.replaceChildren()
    const r = state.runs[state.current]
    if (!r) {
      setup()
    } else {
      const header = el('div','row spread',el('b','',mode(r.id) + (r.repeat ? ' · Повтор' : '')),
        button('К форматам',() => change(null),'link'))
      if (!done(r) && r.status !== 'paused') {
        header.append(r.deadline ? timer(r.deadline) : short('Без лимита'))
        if (r.id) header.append(button('Пауза',() => {
          if (allowed(r)) {pause(r,Date.now()); change(null)}
        }))
      }
      screen.append(header)
      if (done(r)) review(r)
      else if (r.status === 'paused') screen.append(button('Продолжить',() => open(r.id),'primary'))
      else {
        const nav = navigation(r)
        screen.append(el('div','layout',confirming ? finish(r) : question(r,nav),nav))
      }
    }
    screen.append(short('Короткая авторская тренировка для самопроверки. Баллы ЕГЭ не рассчитываются.'))
    if (focus) {
      const target = screen.querySelector('h2, legend') || screen
      target.tabIndex = -1
      target.focus()
    }
  }

  await load()
  if (!disposed) interval = setInterval(tick,500)
  return cleanup
}
