;(function () {
  'use strict'

  const list = value => Array.isArray(value) ? value : []
  const pad = n => String(n).padStart(2, '0')
  const iso = date => date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
  const noon = day => new Date(day + 'T12:00:00')
  const dayOf = at => Number.isFinite(at) && Number.isFinite(+new Date(at)) ? iso(new Date(at)) : ''
  const label = day => noon(day).toLocaleDateString('ru-RU', {day:'numeric', month:'short', year:'numeric'})
  const monthLabel = m => noon(m+'-01').toLocaleDateString('ru-RU',{month:'long',year:'numeric'})
  const datePart = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return ''
    const day = value.slice(0,10)
    return iso(noon(day)) === day ? day : ''
  }
  const topicNames = [
    'Скорость','Ускорение','Второй закон Ньютона','Сила упругости','Импульс','Работа',
    'Энергия','Мощность','Плотность','Давление','Сила Архимеда','Период','Волны','Нагревание',
    'Плавление','КПД','Заряд','Закон Ома','Соединение резисторов','Мощность тока',
    'Тепловое действие тока','Отражение','Линзы','Фотоны','Радиоактивность'
  ]
  const shift = (day, n) => {
    const d = noon(day)
    d.setDate(d.getDate() + n)
    return iso(d)
  }
  function period(day, monthly, offset) {
    const d = noon(day)
    let start, next
    if (monthly) {
      d.setMonth(d.getMonth() + offset, 1)
      start = iso(d)
      d.setMonth(d.getMonth() + 1)
      next = iso(d)
    } else {
      start = shift(day, -((d.getDay() + 6) % 7) + offset * 7)
      next = shift(start, 7)
    }
    const end = shift(next, -1)
    return {start, end, includes:value => start <= value && value <= end}
  }

  function progress(events, sid, today, range, previous) {
    const topics = new Map(), counts = () => ({correct:0,total:0})
    const summary = {current:counts(), previous:counts()}
    function add(c, correct) {
      c.total++
      if (correct) c.correct++
    }
    for (const event of list(events)) {
      if (event?.studentId !== sid || typeof event.correct !== 'boolean') continue
      const day = dayOf(event.at)
      if (!day || day > today) continue
      const which = range.includes(day) ? 'current' : previous.includes(day) ? 'previous' : null
      if (!which) continue
      add(summary[which],event.correct)
      const skill = event.skill
      if (!Number.isInteger(skill) || skill < 1 || skill > topicNames.length) continue
      if (!topics.has(skill)) topics.set(skill,{name:topicNames[skill-1],current:counts(),previous:counts()})
      add(topics.get(skill)[which],event.correct)
    }
    summary.topics = [...topics.values()].filter(t => t.current.total)
      .sort((a,b) => (b.current.total-b.current.correct) - (a.current.total-a.current.correct) || b.current.total-a.current.total)
    return summary
  }

  function report(api, student, monthly, offset) {
    const today = api.today()
    const range = period(today, monthly, offset)
    const sid = student.id, key = 'home:' + sid
    const group = item => item && student.group && item.group === student.group && typeof item.id === 'string' && item.id
    const attendance = api.read('office', key, {})?.attendance || {}
    const lessons = list(api.read('office', 'public', {})?.lessons)
      .filter(l => group(l) && !l.cancelled && range.includes(datePart(l.start)))
      .sort((a,b) => a.start.localeCompare(b.start))
      .map(l => {
        const mark = attendance[l.id], day = l.start.slice(0,10)
        const marked = day <= today && (mark === 'present' || mark === 'absent')
        return {day, title:l.title, marked, present:marked && mark === 'present',
          state:day > today ? 'Запланировано' : mark === 'present' ? 'Посещено' : mark === 'absent' ? 'Пропуск' : 'Нет отметки'}
      })
    const grades = new Map()
    for (const grade of list(api.read('work', key, {})?.grades)) {
      if (grade && Number.isFinite(grade.score) && Number.isFinite(grade.max) && grade.max > 0 && grade.score >= 0 && grade.score <= grade.max) {
        grades.set(grade.taskId, grade)
      }
    }
    const tasks = list(api.read('work','public',{})?.tasks)
      .filter(t => group(t) && range.includes(datePart(t.due)))
      .sort((a,b) => a.due.localeCompare(b.due))
      .map(t => {
        const g = grades.get(t.id)
        return {day:t.due.slice(0,10), time:t.due.slice(11), title:t.title, redo:!!g?.redo,
          state:g ? (g.redo ? 'Доработать · ' : 'Зачтено · ') + g.score + ' из ' + g.max : 'Нет оценки', done:!!g && !g.redo}
      })
    const previous = period(today,monthly,offset-1)
    const thru = today < range.end ? today : range.end
    const days = Math.round((noon(thru) - noon(range.start)) / 86400000)
    const matching = shift(previous.start,days)
    const priorEnd = matching < previous.end ? matching : previous.end
    const practice = progress(api.results(),sid,today,range,{includes:day => previous.start <= day && day <= priorEnd})
    return {range,lessons,tasks,practice,priorStart:previous.start,priorEnd,thru}
  }

  const changes = ['Да, заметен', 'Небольшой', 'Пока не вижу', 'Трудно сказать']
  function mount(root, api) {
    const esc = api.esc, user = api.user, teacher = user.role === 'teacher'
    const pupils = api.students.filter(s => teacher || (user.role === 'parent' && user.child && s.id === user.child))
    if (!pupils.length) {
      root.innerHTML = '<p>Семейный отчёт доступен преподавателю и родителю, связанному с учеником.</p>'
      return () => {}
    }
    let pupil = pupils.find(s => s.id === api.params?.studentId) || pupils[0]
    let monthly = api.params?.period === 'month', offset = 0
    let busy = false, disposed = false, withdrawing = false, draft = null
    let displayed = null, showDraft = false
    let shownConsent, stale = false, lastLayout = '', lastSheet = '', lastPayment = ''
    const key = () => 'family:' + pupil.id
    const state = () => api.get(key(), {}) || {}
    const find = selector => root.querySelector(selector)
    function button(id,text,css = '') {
      const active = id === 'month' || id === 'week' ? ' aria-pressed="' + (monthly === (id === 'month')) + '"' : ''
      return '<button type="button" class="' + css + '" data-family="' + id + '"' + active + '>' + text + '</button>'
    }
    const month = () => api.today().slice(0,7)
    const pollFor = (record,m) => list(record.polls).find(p => p?.month === m)
    function approved(record) {
      const consent = record?.consent
      return consent?.granted === true && typeof consent.id === 'string' && consent.id.length > 0 &&
        typeof consent.by === 'string' && consent.by.length > 0 && (teacher || consent.by === user.id)
    }
    const rubles = n => Math.abs(n).toLocaleString('ru-RU') + ' ₽'
    const money = n => !Number.isSafeInteger(n) ? 'Данных пока нет' : n === 0 ? 'Всё оплачено' : (n > 0 ? 'К оплате ' : 'Аванс ') + rubles(n)
    function payment() {
      const ledger = api.read('ledger','home:' + pupil.id,{}) || {}
      const due = typeof ledger.dueDate === 'string' && datePart(ledger.dueDate + 'T00:00')
      const {balance,nextAmount} = ledger
      let detail = ''
      if (Number.isSafeInteger(balance) && balance > 0 && due) {
        const today = api.today()
        // nextAmount covers only the earliest unpaid date, not all overdue charges.
        if (Number.isSafeInteger(nextAmount) && nextAmount > 0 && nextAmount <= balance) {
          const first = nextAmount < balance ? 'Из них первый неоплаченный платёж — <strong>' + rubles(nextAmount) + '</strong>. ' : ''
          const when = due < today ? 'Срок оплаты истёк ' : due === today ? 'Срок оплаты сегодня, ' : 'Срок оплаты — '
          detail = first + when + label(due) + '.'
        } else {
          detail = (due < today ? 'Срок оплаты истёк как минимум по одному начислению. ' : '') +
            'Суммы и сроки платежей уточните в расчётах.'
        }
      }
      return '<section class="fm-payment"><h3>Оплата занятий</h3><p class="fm-amount">' + esc(money(balance)) + '</p>' +
        (detail ? '<p>' + detail + '</p>' : '') +
        button('ledger','Открыть расчёты →') + '</section>'
    }
    function table(title, rows, empty) {
      const entries = rows.map(r => {
        const date = r.day.slice(5).split('-').reverse().join('.')
        const due = r.time ? '<br>' + esc(r.time) : ''
        return '<div class="fm-line' + (r.redo ? ' fm-row-target" tabindex="-1' : '') + '"><time>' + esc(date) + due + '</time>' +
          '<span>' + esc(r.title) + '</span><strong>' + esc(r.state) + '</strong></div>'
      }).join('')
      return '<section><h3>' + title + '</h3>' + (entries || '<p class="muted">' + empty + '</p>') + '</section>'
    }
    const fraction = c => c.correct + ' из ' + c.total
    const rate = c => Math.round(100 * c.correct / c.total)
    function comparison(r) {
      const {current,previous,topics} = r.practice
      const heading = '<section class="fm-progress"><h3>Прогресс по физике</h3>'
      if (!current.total) return heading + '<p class="muted">За этот период попыток нет. После решения задач здесь появятся результаты по темам.</p></section>'
      const dates = (start,end) => start === end ? label(start) : label(start) + ' — ' + label(end)
      const trend = previous.total ? 'Для сравнения, ' + dates(r.priorStart,r.priorEnd) + ' — ' + rate(previous) + '% (' + fraction(previous) + ').' :
        'В прошлом периоде нет попыток для сравнения.'
      const rows = topics.map(t => {
        const delta = t.previous.total ? rate(t.current) - rate(t.previous) : null
        const change = delta == null ? 'Нет сравнения' : (delta === 0 ? 'Без изменений' : (delta > 0 ? '+' : '−') + Math.abs(delta) + ' п. п.') + ' · было ' + fraction(t.previous)
        return '<div class="fm-topic"><span>' + esc(t.name) + '</span><span class="fm-rate">' + fraction(t.current) +
          '</span><span class="fm-track" aria-hidden="true"><i style="width:' + rate(t.current) + '%"></i></span><span class="fm-change">' + change + '</span></div>'
      }).join('')
      const review = topics.filter(t => t.current.correct < t.current.total)
      const strong = topics.filter(t => t.current.correct === t.current.total)
      const highlight = (title,items) => items.length ? '<p class="fm-advice"><b>' + title + '</b> ' +
        items.slice(0,2).map(t => '«' + esc(t.name) + '»').join(' и ') + '</p>' : ''
      return heading + '<p>Верных ответов — ' + rate(current) + '%. ' + trend + '</p>' +
        highlight('Что получилось без ошибок',strong) + highlight('Что повторить',review) +
        (rows ? '<p class="muted fm-legend">Верные ответы по темам и изменение их доли в процентных пунктах.</p>' + rows : '') + '</section>'
    }
    function sheet(r,interactive = false) {
      const yes = r.lessons.filter(l => l.present).length
      const marked = r.lessons.filter(l => l.marked).length
      const done = r.tasks.filter(t => t.done).length
      const redo = r.tasks.find(t => t.redo)
      const reminder = interactive && redo ? '<div class="fm-revisit">' + button('revisit','Доработать ↓','quiet') +
        '<span>' + esc(redo.title) + ' · Срок сдачи — ' + label(redo.day) + ' в ' + esc(redo.time) + '</span></div>' : ''
      const stat = (name,value) => '<div><span>' + name + '</span><strong>' + value + '</strong></div>'
      return '<article class="fm-sheet"><header><div class="eyebrow">Физика · ' + (monthly ? 'Итоги месяца' : 'Итоги недели') + '</div><h2>' + esc(pupil.name) +
        '</h2><p role="status">' + label(r.range.start) + ' — ' + label(r.range.end) + (r.thru < r.range.end ? ' · Итоги на ' + label(r.thru) : '') + '</p></header><div class="fm-stats">' +
        stat('Посещено занятий',marked ? yes + ' из ' + marked : 'Нет отметок') + stat('Верные ответы',r.practice.current.total ? fraction(r.practice.current) : 'Нет попыток') +
        stat('Зачтено заданий',r.tasks.length ? done + ' из ' + r.tasks.length : 'Нет заданий') + '</div>' +
        reminder + comparison(r) +
        table('Занятия', r.lessons, 'В расписании нет занятий за этот период.') +
        (marked < r.lessons.length ? '<p class="muted">В посещаемость входят только занятия с отметкой.</p>' : '') +
        table('Домашние задания по сроку сдачи', r.tasks, 'На этот период заданий нет.') + '</article>'
    }
    function answer(p) {
      return '<p>Готовность рекомендовать — ' + esc(p.rating) + ' из 10.</p><p>Прогресс в учёбе — ' +
        esc(changes[p.trend] ?? 'Нет ответа') + '.</p>' + (p.note ? '<p class="fm-note">' + esc(p.note) + '</p>' : '')
    }
    function survey(record) {
      const m = month(), previous = pollFor(record,m)
      const title = '<h3 class="fm-survey" tabindex="-1">Как идут занятия?</h3><p class="muted">Опрос за ' + monthLabel(m) + '</p>'
      const past = list(record.polls).filter(p => typeof p?.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(p.month) && p.month < m)
        .reverse().map(p => '<details><summary>' + monthLabel(p.month) + '</summary>' + answer(p) + '</details>').join('')
      const history = past ? '<details><summary>Прошлые ответы</summary>' + past + '</details>' : ''
      if (previous) {
        const unsent = !teacher && draft?.month === m && draft.note.trim() && draft.note.trim() !== previous.note ?
          button('draft',showDraft ? 'Скрыть черновик' : 'Показать несохранённый черновик','quiet') +
          (showDraft ? '<p>Текст из этой вкладки остался в черновике. Преподаватель видит только сохранённый ответ.</p><p class="fm-note">' + esc(draft.note) + '</p>' : '') : ''
        return title + answer(previous) + unsent + history
      }
      if (teacher) return title + '<p>Ответа родителя пока нет.</p>' + history
      const selected = draft?.month === m ? draft : {}
      return title + '<form class="stack" data-month="' + esc(m) + '"><label>Порекомендуете занятия знакомым?<select name="rating" required><option value="">Выберите оценку</option>' +
        Array.from({length:11},(_,i) => '<option ' + (selected.rating === String(i) ? 'selected ' : '') + 'value="' + i + '">' + i +
          (i === 0 ? ' — Точно нет' : i === 10 ? ' — Обязательно' : ' из 10') + '</option>').join('') +
        '</select></label><label>Видите прогресс в учёбе?<select name="trend" required><option value="">Выберите ответ</option>' +
        changes.map((text,i) => '<option ' + (selected.trend === String(i) ? 'selected ' : '') + 'value="' + i + '">' + text + '</option>').join('') +
        '</select></label><label>Комментарий преподавателю, если хотите<textarea name="note" maxlength="400">' + esc(selected.note || '') +
        '</textarea></label><small class="muted">Ответ увидит преподаватель. За месяц можно ответить один раз.</small><button class="primary">Сохранить ответ</button></form>' + history
    }
    function focusOn(selector,scroll = false) {
      if (!selector) return
      const el = find(selector)
      el?.focus?.({preventScroll:!scroll})
      if (scroll) el?.scrollIntoView?.({behavior:'auto',block:'center'})
    }
    function render(remote = false,focus = '') {
      if (disposed) return
      if (stale) {
        draft = null
        displayed = null
        showDraft = false
        withdrawing = false
        lastLayout = lastSheet = lastPayment = ''
        root.innerHTML = '<p role="alert">Согласие изменилось в другой вкладке. Отчёт закрыт. Если данные не обновились, перезагрузите страницу.</p>'
        return
      }
      const record = state(), open = approved(record)
      const changed = shownConsent !== record.consent?.id
      if (changed) {
        withdrawing = false
        draft = null
        showDraft = false
      }
      shownConsent = record.consent?.id
      const layout = JSON.stringify([pupil.id,record.consent,record.polls,api.today()])
      const r = open || teacher ? report(api,pupil,monthly,offset) : null
      displayed = r
      const reportHtml = r ? sheet(r,true) : ''
      const paymentHtml = r ? payment() : ''
      // Leave the survey DOM, draft, caret and open details alone on unrelated commits.
      if (remote && layout === lastLayout && !r) return
      if (remote && layout === lastLayout && r && find('.fm-sheet') && find('.fm-payment')) {
        if (reportHtml !== lastSheet) find('.fm-sheet').outerHTML = reportHtml
        if (paymentHtml !== lastPayment) find('.fm-payment').outerHTML = paymentHtml
        lastSheet = reportHtml
        lastPayment = paymentHtml
        return
      }
      lastLayout = layout
      lastSheet = reportHtml
      lastPayment = paymentHtml
      const day = dayOf(record.consent?.at)
      const status = open ? 'Согласие дано' : record.consent?.granted === false ? 'Согласие отозвано' : 'Согласие пока не дано'
      const consent = '<section class="fm-consent"><h3 tabindex="-1">' + status + '</h3>' +
        (day ? '<p class="muted">' + label(day) + '</p>' : '') + (teacher ? '<p class="muted">Только родитель может дать или отозвать согласие.</p>' :
        (open ? '<p>Отчёт доступен родителю и преподавателю на этом устройстве.</p>' :
          '<p>Даю согласие на хранение сведений о занятиях, результатах и домашних заданиях ребёнка на этом устройстве для семейных отчётов.</p>' +
          '<p>Ответы на опрос видит преподаватель. Используйте только вымышленные данные.</p>') +
        '<p>При отзыве согласия кабинет ребёнка и отчёт для родителя закроются. Прежние записи и сохранённые файлы останутся.</p>' +
        (!open ? button('grant','Дать согласие и открыть отчёт','primary') : withdrawing ?
          '<p><b>Отозвать согласие?</b> Несохранённый ответ на опрос будет удалён.</p><div class="row">' + button('withdraw','Подтвердить отзыв','danger') + button('cancel','Отмена') + '</div>' : button('confirm','Отозвать согласие'))) + '</section>'
      let html = teacher ? '<label>Ученик <select name="pupil">' + pupils.map(s => '<option value="' + esc(s.id) + '" ' + (s === pupil ? 'selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></label>' : ''
      if (!open && !teacher) {
        draft = null
        html += '<h2>' + esc(pupil.name) + '</h2>' + consent
      } else {
        html += '<div class="fm-tools row"><div class="fm-period" role="group" aria-label="Период отчёта">' + button('week','Неделя',monthly ? '' : 'primary') + button('month','Месяц',monthly ? 'primary' : '') + '</div>' +
          button('previous',monthly ? '← Предыдущий месяц' : '← Предыдущая неделя','quiet') +
          (offset < 0 ? button('next','Вперёд →') + button('now','К текущему периоду') : '') +
          (teacher ? '' : button('consent','Управление согласием','quiet')) + '</div>' +
          '<div class="fm-layout"><div>' + reportHtml + '<div class="fm-tools row">' + button('download','Скачать HTML') + button('print','Печать / PDF') + '</div></div>' +
          '<aside class="stack">' + paymentHtml + (open ? '<section>' + survey(record) + '</section>' : '') + consent + '</aside></div>'
      }
      root.innerHTML = '<div class="fm-wrap ' + (teacher ? 'fm-teacher' : 'fm-parent') + '"><p role="alert"></p>' + html + '</div>'
      if (remote && changed && !teacher && !open) focusOn('.fm-consent h3',true)
      else if (focus) focusOn(focus)
    }
    function fields(form) {
      return {month:form.dataset.month, rating:form.elements.rating.value, trend:form.elements.trend.value, note:form.elements.note.value}
    }
    async function save(action, data) {
      if (disposed || stale || teacher || busy || user.child !== pupil.id) return
      const before = shownConsent, id = api.uid()
      const form = find('form')
      const controls = form ? Array.from(form.elements) : []
      busy = true
      for (const field of controls) field.disabled = true
      try {
        await api.update(key(), old => {
          const needsConsent = action !== 'grant'
          if (old?.consent?.id !== before || approved(old) !== needsConsent) throw Error('conflict')
          const event = {id,at:Date.now(),by:user.id}
          if (action === 'poll') {
            if (data.month !== month()) throw Error('monthChanged')
            if (pollFor(old,data.month)) throw Error('duplicate')
            if (!/^(10|[0-9])$/.test(data.rating) || !/^[0-3]$/.test(data.trend) || data.note.length > 400) throw Error('invalid')
            const answer = {...event,month:data.month,rating:Number(data.rating),trend:Number(data.trend),note:data.note.trim()}
            return {...old,polls:[...list(old.polls),answer]}
          }
          const consent = {...event,granted:action === 'grant'}
          return {...old,consent,history:[...list(old?.history),consent]}
        })
        if (disposed) return
        withdrawing = false
        draft = null
        const periodButton = monthly ? '[data-family="month"]' : '[data-family="week"]'
        render(false,action === 'poll' ? '.fm-survey' : action === 'grant' ? periodButton : '.fm-consent h3')
        api.toast(action === 'poll' ? 'Ответ сохранён' : action === 'grant' ? 'Согласие сохранено' : 'Согласие отозвано')
      } catch (error) {
        let message = 'Не удалось сохранить изменения. Проверьте состояние кабинета и повторите попытку.'
        if (error?.message === 'monthChanged') message = 'Начался новый месяц. Обновите страницу перед ответом на новый опрос.'
        if (error?.message === 'duplicate') message = 'Не удалось записать второй ответ. За этот месяц ответ уже сохранён.'
        if (error?.message === 'invalid') message = 'Выберите оценку и вариант ответа. Комментарий может содержать до 400 знаков.'
        fail(error,message)
      } finally {
        busy = false
        for (const field of controls) field.disabled = false
      }
    }
    function fail(error,message) {
      if (disposed) return
      if (error?.message === 'conflict') {
        stale = true
        render()
        return
      }
      const alert = find('[role="alert"]')
      if (alert) alert.textContent = message
      api.toast(message)
    }
    function download(r) {
      const styles = [
        'body{font:16px/1.5 system-ui,sans-serif;max-width:48rem;margin:4% auto;padding:0 5%;overflow-wrap:anywhere;color:#14243c}',
        'header{border-top:3px solid #174ab0;padding-top:1em}h2{font:2.4rem Georgia,serif;margin:.2em 0}',
        '.fm-line,.fm-stats,.fm-topic{display:flex;justify-content:space-between;gap:1em;padding:.6em 0;border-bottom:1px solid #bbb;break-inside:avoid}',
        '.fm-line span,.fm-topic span:first-child{flex:1}.fm-stats strong,.fm-advice b{display:block}.fm-track{display:none}',
        '.fm-stats strong{font-size:1.35em;color:#174ab0}.muted,.fm-change{color:#465368}h3{break-after:avoid}',
        '@media(max-width:34em){.fm-line,.fm-topic,.fm-stats{display:grid;gap:.4em}}'
      ].join('')
      const content = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\'">' +
        '<title>Отчёт по физике</title><style>' + styles + '</style></head><body>' + sheet(r) + '</body></html>'
      const link = document.createElement('a')
      const url = URL.createObjectURL(new Blob([content],{type:'text/html;charset=utf-8'}))
      try {
        link.href = url
        link.download = 'physics-' + r.range.start + '-' + r.range.end + '.html'
        link.click()
      } finally { setTimeout(() => URL.revokeObjectURL(url),30000) }
    }
    async function issue(action) {
      if (!displayed) return
      const before = shownConsent
      busy = true
      try {
        if (!teacher) {
          // api.get may still reflect a grant revoked in a second tab.
          await api.update(key(), old => {
            if (user.child !== pupil.id || !approved(old) || old.consent.id !== before) throw Error('conflict')
            return {...old,lastExportRequest:{kind:action,at:Date.now()}}
          })
          if (disposed || stale || shownConsent !== before || !approved(state())) return
        }
        // Export exactly what is on screen, even when the calendar rolled over.
        if (!displayed) return
        if (action === 'download') download(displayed)
        else {
          const wrap = find('.fm-wrap')
          wrap?.classList.add('fm-printing')
          try { window.print() } finally { wrap?.classList.remove('fm-printing') }
        }
      } catch (error) {
        fail(error,'Не удалось подготовить отчёт. Проверьте согласие и доступ к хранилищу.')
      } finally { busy = false }
    }
    function click(e) {
      const action = e.target.closest('[data-family]')?.dataset.family
      if (!action || busy || disposed || stale) return
      if (action === 'grant' && !approved(state())) return save(action)
      if (!teacher && !approved(state())) return render()
      if (action === 'withdraw' && withdrawing) return save(action)
      if (action === 'draft') {
        showDraft = !showDraft
        return render(false,'[data-family="draft"]')
      }
      if (action === 'consent') return focusOn('.fm-consent h3',true)
      if (action === 'revisit') return focusOn('.fm-row-target',true)
      if (action === 'ledger') return api.go('ledger',{studentId:pupil.id})
      if (action === 'print' || action === 'download') return issue(action)
      withdrawing = action === 'confirm'
      if (action === 'previous') offset--
      if (action === 'next' && offset < 0) offset++
      if (['week','month','now'].includes(action)) offset = 0
      if (action === 'week' || action === 'month') monthly = action === 'month'
      const focus = action === 'confirm' ? 'cancel' : action === 'cancel' ? 'confirm' :
        (action === 'now' || (action === 'next' && !offset)) ? (monthly ? 'month' : 'week') : action
      render(false,'[data-family="' + focus + '"]')
    }
    function input(e) {
      if (e.target.name === 'pupil' && teacher) {
        pupil = pupils.find(s => s.id === e.target.value) || pupil
        render(false,'[name="pupil"]')
      } else if (e.target.form) draft = fields(e.target.form)
    }
    function submit(e) {
      e.preventDefault()
      save('poll',fields(e.target))
    }
    render()
    const unsubscribe = api.watch(() => { stale = false; render(true) })
    root.addEventListener('click',click)
    root.addEventListener('input',input)
    root.addEventListener('submit',submit)
    return () => {
      disposed = true
      displayed = draft = null
      lastLayout = lastSheet = lastPayment = ''
      unsubscribe()
      root.removeEventListener('click',click)
      root.removeEventListener('input',input)
      root.removeEventListener('submit',submit)
    }
  }
  DD.register('family',{mount})
})()
