import { limits, meters, goals, questions, decimal, allowed, solve, units, within,
  grade, initial, restore, writer } from './model.mjs'
import { diagram } from './diagram.mjs'

const fmt = new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:5,useGrouping:false})
const num = n => fmt.format(n)
const reading = (key,n) => {
  if (key === 'r') return num(n)+' Ом'
  const milli = n < 1
  return num(n*(milli ? 1000 : 1))+' '+units(key)[+milli]
}
const schemes = {series:'Последовательно', parallel:'Параллельно'}
const names = {u:'Источник U', r1:'Резистор R₁', r2:'Резистор R₂'}
const symbols = {r:'R общ.',i:'I',i1:'I₁',i2:'I₂',u1:'U₁',u2:'U₂'}
function el(tag,cls='',text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}
const box = cls => el('div',cls)
const note = text => el('p','hint',text)
const heading = text => el('h3','',text)
function named(node,label) {
  node.setAttribute('aria-label',label)
  return node
}
function button(label,fn,cls='') {
  const b = el('button',cls,label)
  b.type = 'button'
  b.addEventListener('click',fn)
  return b
}
function toggle(label,items,current,choose) {
  const group = named(box('switch'),label)
  group.setAttribute('role','group')
  for (const [k,v] of Object.entries(items)) {
    const b = button(v,() => {
      if (b.getAttribute('aria-pressed') === 'true') return
      for (const item of group.children) item.setAttribute('aria-pressed',String(item === b))
      choose(k)
    })
    b.setAttribute('aria-pressed',String(k === current))
    group.append(b)
  }
  return group
}
function select(label,entries,value,fn) {
  const field = named(el('select'),label)
  for (const [key,title] of Object.entries(entries)) {
    const opt = el('option','',title)
    opt.value = key
    field.append(opt)
  }
  field.value = String(value)
  field.addEventListener('change',() => fn(field.value))
  return field
}
function numeric(label,value) {
  const field = named(el('input'),label)
  field.type = 'text'
  field.autocomplete = 'off'
  field.inputMode = 'decimal'
  field.value = value
  return field
}
function message(area,ok,text) {
  area.className = 'response '+(ok ? 'good' : 'issue')
  area.textContent = text
}

function compare(c,active) {
  const panel = box('sheet comparison')
  panel.append(heading('Те же значения, две схемы'))
  const table = el('table')
  const rows = table.createTHead().insertRow()
  for (const title of ['Величина','Последо­вательно','Парал­лельно']) {
    const th = el('th','',title)
    th.scope = 'col'
    rows.append(th)
  }
  const both = Object.keys(schemes).map(scheme => solve({...c,scheme}))
  const body = table.createTBody()
  for (const [k,title] of Object.entries(symbols)) {
    const row = body.insertRow()
    const th = el('th','',title)
    th.scope = 'row'
    if (meters[k]) named(th,meters[k])
    row.append(th)
    for (const result of both) row.insertCell().textContent = reading(k,result[k])
    if (active.includes(k)) row.className = 'key-row'
  }
  panel.append(table,note('R общ. — сопротивление всей цепи. Показания округлены до пяти значащих цифр.'))
  return panel
}

function formulas(c,values) {
  const series = c.scheme === 'series'
  const panel = box('sheet equations')
  panel.append(heading('Как считать'),note(series
    ? 'У тока один путь. Напряжение источника делится между резисторами.'
    : 'Ветви соединяют одни и те же два узла. Напряжение на них одинаково.'))
  const rules = series
    ? [['R = R₁ + R₂','r'],['I = U / R = I₁ = I₂','i'],['U₁ = I · R₁','u1'],['U₂ = I · R₂','u2']]
    : [['R = R₁ · R₂ / (R₁ + R₂)','r'],['U₁ = U₂ = U','u1'],['I₁ = U / R₁','i1'],['I₂ = U / R₂','i2'],['I = I₁ + I₂','i']]
  for (const [rule,key] of rules) {
    const line = box('rule')
    line.append(el('span','',rule))
    if (values) line.append(el('strong','','≈ '+reading(key,values[key])))
    panel.append(line)
  }
  panel.append(note('1 А = 1000 мА  ·  1 В = 1000 мВ'))
  return panel
}

function transfer(state,save) {
  const panel = box('sheet quiz')
  const question = el('p','prompt')
  question.tabIndex = -1
  const options = box('choices')
  const feedback = box('')
  feedback.setAttribute('role','status')
  const next = button('Другой вопрос',() => {
    state.question = (state.question+1)%questions.length
    draw()
    question.focus()
    save()
  })
  const title = box('row')
  const count = el('span','hint')
  title.append(heading('Новая ситуация'),count)
  panel.append(title,question,options,feedback,next)
  function draw() {
    const index = state.question, q = questions[index]
    question.textContent = q.text
    count.textContent = (index+1)+' из '+questions.length
    feedback.replaceChildren()
    feedback.className = ''
    const show = () => {
      const picked = state.choices[index]
      Array.from(options.children).forEach((option,i) => option.setAttribute('aria-pressed',String(picked === i)))
      if (picked === null) return
      const ok = picked === q.correct
      message(feedback,ok,(ok ? 'Верно. ' : 'Пока неверно. ')+q.why)
    }
    options.replaceChildren(...q.options.map((title,i) => button(title,() => {
      state.choices[index] = i
      show()
      save()
    })))
    show()
  }
  draw()
  return panel
}

function bench(state,save) {
  const design = state.mode === 'design'
  const p = state.predict
  const current = () => design ? state.designs[state.goal] : p
  const layout = box('workbench')
  const lab = box('sheet lab')
  const task = box('sheet task')
  const below = box('theory')
  const drawing = box('drawing')
  const fields = box('fields')
  const feedback = box('')
  const result = box('result')
  const errors = box('errors')
  const top = box('topology')
  feedback.setAttribute('role','status')
  errors.setAttribute('role','status')
  const reset = button('Сбросить схему',() => {
    const fresh = initial()
    Object.assign(current(),design ? fresh.designs[state.goal] : fresh.predict)
    configure()
    if (!design) {
      meter.value = p.meter
      fillUnits()
      answer.value = ''
    }
    update()
    save()
  },'clear')
  const footer = box('row footer')
  footer.append(note('Модель постоянного тока. Источник и приборы идеальны.'),reset)
  lab.append(top,drawing,fields,errors,footer)
  layout.append(lab,task,below)
  let meter,answer,scale
  const invalid = new Map()
  function fillUnits() {
    scale.replaceChildren(...units(p.meter).map((u,i) => {
      const option = el('option','',u)
      option.value = i
      return option
    }))
    scale.value = p.scale
  }
  function invalidate(clear = true) {
    if (!design) {
      p.checked = false
      if (clear) answer.value = p.answer = ''
      answer.removeAttribute('aria-invalid')
    }
    feedback.replaceChildren()
    feedback.className = ''
  }
  function configure() {
    const c = current()
    invalid.clear()
    top.replaceChildren(toggle('Соединение',schemes,c.scheme,scheme => {
      c.scheme = scheme
      invalidate()
      update()
      save()
    }))
    fields.replaceChildren()
    for (const [key,label] of Object.entries(names)) {
      const [min,max,step] = limits[key]
      const locked = design && key === 'u' && goals[state.goal].fixed
      const unit = key === 'u' ? 'В' : 'Ом'
      const full = label+', '+unit
      const field = box('parameter')
      const row = box('row')
      const input = numeric(full,num(c[key]))
      const group = box('value')
      group.append(input,el('span','',unit))
      row.append(el('strong','',label),group)
      field.append(row)
      fields.append(field)
      if (locked) {
        input.readOnly = true
        field.append(note('Задано в условии'))
        continue
      }
      const range = named(el('input'),full+' · ползунок')
      Object.assign(range,{type:'range',min,max,step,value:c[key]})
      field.append(range)
      function edit(v) {
        invalidate()
        input.setAttribute('aria-invalid',String(!allowed(key,v)))
        if (allowed(key,v)) {
          c[key] = v
          range.value = v
          invalid.delete(key)
        } else {
          invalid.set(key,label+' от '+min+' до '+max+' '+unit+', шаг '+num(step)+'.')
        }
        update()
      }
      input.addEventListener('input',() => edit(decimal(input.value)))
      input.addEventListener('change',() => {
        if (!invalid.has(key)) input.value = num(c[key])
        save()
      })
      input.addEventListener('keydown',e => {
        if (e.key === 'Enter') {e.preventDefault(); input.blur()}
      })
      range.addEventListener('input',() => {
        input.value = num(+range.value)
        edit(+range.value)
      })
      range.addEventListener('change',save)
    }
  }

  if (design) {
    const goal = select('Цель',goals.map((g,i) => (i+1)+' · '+g.title),state.goal,value => {
      state.goal = +value
      configure()
      update()
      save()
    })
    result.setAttribute('aria-live','polite')
    result.setAttribute('aria-atomic','true')
    task.append(heading('Подбор параметров'),goal,result,feedback)
  } else {
    meter = select('Измеряемая величина',meters,p.meter,key => {
      p.meter = key
      p.scale = key.startsWith('u') ? 0 : 1
      fillUnits()
      invalidate()
      update()
      save()
    })
    answer = numeric('Ваш прогноз',p.answer)
    answer.placeholder = 'Число'
    scale = select('Единица прогноза',units(p.meter),p.scale,value => {
      p.scale = +value
      invalidate(false)
      update()
      save()
    })
    answer.addEventListener('input',() => {
      invalidate(false)
      p.answer = decimal(answer.value)>0 ? answer.value : ''
      update()
    })
    answer.addEventListener('change',save)
    const form = el('form','guess')
    const submit = el('button','primary','Проверить прогноз')
    submit.type = 'submit'
    form.append(answer,scale,submit)
    form.addEventListener('submit',e => {
      e.preventDefault()
      if (invalid.size) {
        fields.querySelector('[aria-invalid="true"]').focus()
        return
      }
      if (!grade(p)) {
        message(feedback,false,'Введите положительное число без единицы. Можно использовать запятую или точку.')
        answer.setAttribute('aria-invalid','true')
        answer.focus()
        return
      }
      p.checked = true
      update()
      save()
    })
    task.append(heading('Что покажет прибор?'),meter,result,form,feedback,
      note('Допуск ±1 %. После проверки сравните обе схемы при тех же U, R₁ и R₂.'))
  }

  function update() {
    const c = current()
    const ready = invalid.size === 0
    const values = ready && (design || p.checked) ? solve(c) : null
    const focus = design ? Object.keys(goals[state.goal].targets) : [p.meter]
    const display = {...c}
    for (const key of invalid.keys()) display[key] = null
    errors.textContent = Array.from(invalid.values()).join(' ')
    const description = [
      schemes[c.scheme],
      ...Object.entries(names).map(([k,label]) => label+' '+(display[k] === null ? 'не задан' : num(c[k])+(k === 'u' ? ' В' : ' Ом'))),
      'Измерение — '+focus.map(k => meters[k]).join(', ')
    ].join('. ')
    drawing.replaceChildren(diagram(display,focus,description))
    result.replaceChildren()
    if (design) {
      const goal = goals[state.goal]
      result.append(note(goal.fixed
        ? 'При U = 6 В подберите соединение и сопротивления. Допуск для каждой цели ±1 %.'
        : 'Подберите соединение, напряжение и сопротивления. Допуск для каждой цели ±1 %.'))
      let hit = ready
      for (const [k,target] of Object.entries(goal.targets)) {
        const ok = values && within(values[k],target)
        if (!ok) hit = false
        const line = box('target'+(ok ? ' good' : ''))
        const direction = !values ? 'Нет данных' : ok ? 'В допуске' : values[k] < target ? 'Ниже цели' : 'Выше цели'
        line.append(el('strong','',meters[k]),el('span','','Цель '+reading(k,target)),
          el('b','',values ? reading(k,values[k]) : '—'),el('span','',direction))
        result.append(line)
      }
      if (!ready) message(feedback,false,'Исправьте параметры схемы.')
      else if (hit) message(feedback,true,'Обе цели достигнуты. Проверьте рассуждение в новой ситуации ниже.')
      else {
        feedback.className = 'hint'
        feedback.textContent = goal.fixed
          ? 'В какой схеме напряжение на R₁ может быть меньше напряжения источника?'
          : 'Когда ток через R₁ меньше общего тока?'
      }
    } else {
      const dial = box('dial')
      const unit = units(p.meter)[p.scale]
      const check = values && grade(p)
      dial.append(el('span','',p.meter.startsWith('u') ? 'Вольтметр' : 'Амперметр'),
        el('strong','',symbols[p.meter]+' '+(check ? '≈ '+num(check.actual) : '= ?')+' '+unit))
      result.append(dial)
      if (check) {
        const matched = check.ok ? 'Прогноз верен.' : decimal(p.answer) > check.actual ? 'Прогноз завышен.' : 'Прогноз занижен.'
        const alternate = 1-p.scale
        const other = num(values[p.meter]*(alternate ? 1000 : 1))+' '+units(p.meter)[alternate]
        message(feedback,check.ok,matched+' Показание ≈ '+num(check.actual)+' '+unit+' (≈ '+other+').')
      }
    }
    below.replaceChildren(formulas(c,values))
    if (values) below.append(compare(c,focus))
  }
  configure()
  update()
  return layout
}

export async function mount(root,ctx) {
  let stopped = false, queue
  const wrapper = box('circuit-body')
  const status = el('span','hint')
  status.setAttribute('role','status')
  const warning = box('warning')
  warning.setAttribute('role','alert')
  const header = box('row modes')
  const main = box('main')
  wrapper.append(header,warning,main)
  const reload = button('Загрузить сохранённое',load)
  const cleanup = () => {
    stopped = true
    queue?.stop()
    ctx.signal.removeEventListener('abort',cleanup)
    wrapper.remove()
  }
  if (ctx.signal.aborted) return
  ctx.signal.addEventListener('abort',cleanup,{once:true})
  root.replaceChildren(wrapper)
  function showStatus(key) {
    if (stopped) return
    const messages = {
      saving:'Сохраняем…', saved:'Сохранено', conflict:'Не сохранено', error:'Не сохранено',
      loading:'Загружаем…', unavailable:'Нет данных', ready:'Личная модель'
    }
    status.textContent = messages[key]
    const problems = {
      unavailable:'Не удалось открыть модель. Повторите загрузку.',
      conflict:'Модель изменена в другой вкладке. Загрузка заменит несохранённые изменения.',
      error:'Автосохранение остановлено. Загрузка заменит несохранённые изменения.'
    }
    if (problems[key]) warning.replaceChildren(el('span','',problems[key]),reload)
    else warning.replaceChildren()
  }
  async function load() {
    queue?.stop()
    main.inert = true
    header.replaceChildren(status)
    showStatus('loading')
    let state, raw
    try {
      raw = await ctx.load()
      if (stopped) return
      state = restore(raw)
    } catch {
      showStatus('unavailable')
      return
    }
    queue = writer(snapshot => ctx.save(snapshot),showStatus)
    const save = () => queue.push(state)
    const workspace = box('workspace')
    const modes = toggle('Режим',{predict:'Прогноз',design:'Подбор параметров'},state.mode,mode => {
      state.mode = mode
      workspace.replaceChildren(bench(state,save))
      save()
    })
    header.prepend(modes)
    workspace.append(bench(state,save))
    main.replaceChildren(workspace,transfer(state,save))
    main.inert = false
    showStatus(raw.version ? 'saved' : 'ready')
  }
  await load()
  return cleanup
}
