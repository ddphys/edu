import {cards,topics} from './catalog.mjs'
import {bookmarkStore,matchingVariable,search} from './atlas.mjs'
import {equation,quantity,variable} from './math.mjs'

function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}
function button(label) {
  const b = el('button','',label)
  b.type = 'button'
  return b
}
const label = (node,text) => node.setAttribute('aria-label',text)
const pressed = (node,value) => node.setAttribute('aria-pressed',String(value))
function group(name,...children) {
  const box = el('div','group',...children)
  box.setAttribute('role','group')
  label(box,name)
  return box
}

function meaning([symbol,name,unit]) {
  return el('div','meaning',variable(symbol),el('span','',name),el('strong','',unit === '1' ? 'безразм.' : unit))
}

function solution(card) {
  const vars = el('div','variables',...[card.output,...card.inputs].map(meaning))
  const task = el('div','task',
    el('h4','','Пример'),el('p','',card.example),
    el('div','given',el('b','','Дано'),...card.inputs.map(quantity)),
    el('div','given',el('b','','Найти'),variable(card.output[0])),
    el('p','step','Подстановка в СИ'),
    el('div','calculation',equation(card,true)),
    el('div','answer',el('b','','Ответ'),quantity(card.output)))
  return el('div','solution',vars,el('p','tip',card.tip),task)
}

const notices = {
  loading:'Загружаем закладки…',saving:'Сохраняем закладки…',ready:'',
  failed:'Не удалось загрузить закладки. Справочник доступен.',
  unsaved:'Изменение не подтверждено. Загрузите сохранённые закладки и проверьте выбор.',
  conflict:'Закладки изменены в другой вкладке. Изменение не сохранено. Обновите список и повторите выбор.'
}

export async function mount(root,ctx) {
  if (ctx.signal.aborted) return
  const events = new AbortController()
  const on = (node,type,handler) => node.addEventListener(type, handler, {signal:events.signal})
  // Keep both the control and its focus ring visible at the viewport edges.
  on(root,'focusin',({target})=>{
    if(!target.matches?.(':focus-visible'))return
    const box=target.getBoundingClientRect()
    if(box.top<6||box.bottom>innerHeight-6)target.scrollIntoView({block:'center'})
  })
  let expanded = false, only = false, saved = new Set(), state = 'initial'
  const query = el('input')
  query.type = 'search'
  query.maxLength = 100
  query.placeholder = 'Ньютон, R, I = U/R, 1.2.3'
  label(query,'Поиск по названию, обозначению, формуле или коду')
  const topic = el('select')
  label(topic,'Раздел физики')
  for (const [value,name] of [['','Все разделы'],...Object.entries(topics)]) {
    const opt = el('option','',name)
    opt.value = value
    topic.append(opt)
  }
  const bookmarks = button('Закладки')
  const reference = button('Справочник'), examples = button('С примерами')
  const reset = button('Сбросить'), reload = button('Обновить закладки')
  const msg = el('span'), notice = el('div','notice',msg,reload)
  notice.setAttribute('role','status')
  const result = el('span','total')
  result.setAttribute('role','status')
  const list = el('div','results')
  const empty = el('div','empty')
  const bar = el('div','filters',query,topic,bookmarks)
  const controls = el('div','controls',group('Вид формул',reference,examples),
    el('div','count',result,reset))
  root.replaceChildren(
    el('p','intro','Для подготовки к ЕГЭ · Учебные формулы и авторские примеры. Это не официальный справочный лист экзамена.'),
    bar,controls,notice,empty,list)

  const tiles = new Map()
  for (const card of cards) {
    const star = button('☆')
    star.className = 'star'
    label(star,'Закладка · '+card.title)
    const head = el('div','top',el('span','code',card.id),el('span','topic',topics[card.topic]),star)
    const match = el('div','match')
    const details = el('details','',el('summary','','Величины и пример'))
    const tile = el('article','tile',head,el('h3','',card.title),
      el('div','law',equation(card)),match,el('p','condition',card.condition),details)
    const prepare = () => {
      if (details.childElementCount === 1) details.append(solution(card))
    }
    on(details,'toggle',() => { if (details.open) prepare() })
    on(star,'click',() => store.toggle(card.id))
    tiles.set(card.id,{tile,star,details,match,prepare})
  }

  function draw() {
    const matches = search(query.value,topic.value,only,saved)
    pressed(reference,!expanded)
    pressed(examples,expanded)
    pressed(bookmarks,only)
    reset.hidden = !only && !topic.value && !query.value
    result.textContent = 'Найдено '+matches.length+' из '+cards.length
    empty.hidden = !!matches.length
    empty.textContent = only && !saved.size ? 'Пока нет закладок. Нажмите ☆ у нужной формулы.' :
      'Совпадений нет. Проверьте регистр обозначения или сбросьте фильтры.'

    list.replaceChildren(...matches.map(card => {
      const {tile,details,match,prepare} = tiles.get(card.id)
      if (expanded) prepare()
      details.open = expanded
      const term = query.value.trim()
      if (term === '1.2.4') {
        match.hidden = false
        match.textContent = 'Код 1.2.4 раскрыт частично. Импульсная форма закона здесь не разобрана.'
        return tile
      }
      const found = matchingVariable([card.output,...card.inputs],term)
      match.hidden = !found || expanded
      match.replaceChildren(...(found ? [meaning(found)] : []))
      return tile
    }))
  }

  function update(next, ids) {
    const changed = ids !== saved
    const focus = document.activeElement
    const restore = focus === reload || (only && changed && list.contains(focus))
    state = next
    saved = ids
    const ready = state === 'ready'
    const error = ['failed','unsaved','conflict'].includes(state)
    msg.textContent = notices[state]
    reload.hidden = !error
    notice.hidden = ready
    notice.classList.toggle('warning',error)
    if (error && state !== 'failed') ctx.toast?.(notices[state])
    bookmarks.textContent = 'Закладки · '+cards.filter(c => saved.has(c.id)).length
    bookmarks.disabled = !ready && !only
    for (const [id,{star}] of tiles) {
      const selected = saved.has(id)
      star.textContent = selected ? '★' : '☆'
      star.title = selected ? 'Убрать из закладок' : 'В закладки'
      pressed(star,selected)
      star.setAttribute('aria-disabled',String(!ready))
    }
    if (changed && only) draw()
    if (restore) (ready ? bookmarks : query).focus({preventScroll:true})
  }
  const store = bookmarkStore(ctx,update)
  on(query,'input',draw)
  on(topic,'change',draw)
  on(reference,'click',() => { expanded = false; draw() })
  on(examples,'click',() => { expanded = true; draw() })
  on(bookmarks,'click',() => { only = !only; draw() })
  on(reset,'click',() => { topic.value = query.value = ''; only = false; draw(); query.focus() })
  on(reload,'click',store.load)
  function cleanup() {
    events.abort()
    store.close()
  }
  on(ctx.signal,'abort',cleanup)
  draw()
  await store.load()
  return cleanup
}
