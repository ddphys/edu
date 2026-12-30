function room_case(c) {
  const e = c.esc, m = c.mem, working = c.index >= 0
  const i = working ? c.index : (m.file ?? 0)
  const t = c.tasks[i], number = n => String(n + 1).padStart(2, '0')
  m.file = i
  m.notes ??= []
  const note = m.notes[i] ??= { clue:'', target:'', idea:'', linked:false, check:'' }
  const state = {pending:'В работе', correct:'Решено', skipped:'Ответ открыт'}
  const done = t.status !== 'pending'
  const stamp = `<span class="cs-stamp">${e(state[t.status])}</span>`
  const print = `<svg class="cs-print" viewBox="0 0 90 96" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
    <path d="M14 17Q44 -10 75 17M4 45C5 2 84 -6 86 46M4 56L3 65M11 64C12 45 9 20 42 18S79 45 79 54Q79 66 86 69M12 74Q19 64 18 49C18 19 65 14 71 45M72 55Q72 76 82 78M17 82Q25 71 25 51C25 27 52 26 60 40Q66 46 65 60Q65 77 76 84M24 86Q34 70 32 50C32 39 49 33 55 46Q59 51 58 65M59 73Q61 84 69 90M32 90Q39 75 39 63M39 56Q38 44 46 46Q52 47 51 60Q50 80 60 92M45 54Q46 77 40 92M48 83L51 93"/>
  </svg>`
  c.input = input => {
    const k = input.dataset.caseField
    if (['clue','target','idea','check'].includes(k)) note[k] = input.value
  }
  c.click = button => {
    if (button.dataset.caseFile !== undefined) {
      m.file = Number(button.dataset.caseFile)
      m.refocus = '[data-case-file="' + m.file + '"]'
    } else if (button.hasAttribute('data-case-link')) {
      note.linked = !note.linked
      m.refocus = '[data-case-link]'
    } else return false
    c.update()
    return true
  }
  c.after = root => {
    if (m.refocus) {
      root.querySelector(m.refocus)?.focus({preventScroll:true})
      delete m.refocus
    }
  }
  const field = (k,label,hint) => `<label class="cs-field"><span>${e(label)}</span><input type="text" maxlength="110" data-case-field="${e(k)}" placeholder="${e(hint)}" value="${e(note[k])}"></label>`
  const tabs = c.tasks.map((task,n) => `<button type="button" ${working?'data-room-pick':'data-case-file'}="${n}" ${n===i?'aria-current="true"':''} aria-label="${e('Дело '+number(n)+' · '+task.title+' · '+state[task.status])}" title="${e(task.title)}">${number(n)}${task.status==='correct'?' ✓':task.status==='skipped'?' ↗':''}</button>`).join('')
  const header = `<div class="cs-heading"><div>${working?'<button type="button" class="cs-back" data-room-pick="-1">← К доске улик</button>':'<span class="cs-tag">Бюро физических расследований</span>'}
    <h1>${e(c.title)}</h1></div><div class="cs-meta">${e(c.due)}<button type="button" data-room-result>Итоги · ${c.xp} / ${c.max} XP →</button></div></div>
    <nav aria-label="Дела" class="cs-tabs"><span>Дело</span>${tabs}</nav>
    ${working?'':`<button type="button" class="cs-shortcut" data-room-pick="${i}">${done?'К разбору':'Сразу к решению'} →</button>`}`
  const compare = done && note.idea.trim() ? `<fieldset class="cs-check"><legend>Сравни версию с разбором</legend>${['Совпала','Частично','Не совпала'].map(v => `<label><input type="radio" name="case-check" data-case-field="check" value="${e(v)}" ${note.check===v?'checked':''}> ${e(v)}</label>`).join('')}</fieldset>` : ''
  const annotation = `<aside class="cs-annotation">${stamp}<h2>Полевые заметки</h2>
    <dl>${[['clue','Улика'],['target','Найти'],['idea','Моя версия']].map(([k,label]) => note[k].trim()?`<dt>${e(label)}</dt><dd>${e(note[k])}</dd>`:'').join('')}</dl>
    ${note.linked?'<p class="cs-mark">● ━━━━━ ● &nbsp; Связь отмечена</p>':''}
    ${compare}<button type="button" class="cs-edit" data-room-pick="-1">${note.idea||note.clue||note.target?'К заметкам':'Добавить заметку'} ↗</button>
  </aside>`
  const board = `<div class="cs-board ${note.linked?'is-linked':''}">
    <article class="cs-folder"><div class="cs-sheet">
      <div class="cs-id"><span>Досье № ${number(i)}</span>${stamp}</div>
      <h2>${e(t.title)}</h2>
      <div class="rich prompt">${t.text}</div>
      <div class="cs-clue">${print}${field('clue','Улика','Что известно из условия?')}</div>
    </div></article>
    <div class="cs-bridge" aria-hidden="true"><i></i></div>
    <div class="cs-notes"><section class="cs-yellow">
      <div class="cs-question" aria-hidden="true">?</div>
      ${field('target','Найти','Что нужно определить?')}
      <button type="button" data-case-link aria-pressed="${note.linked}">${note.linked?'Снять красную нить':'Связать улику с вопросом'}</button>
    </section>
    <section class="cs-blue"><span class="cs-tag">Моя версия · по желанию</span>
      <textarea data-case-field="idea" aria-label="Моя версия" rows="3" maxlength="320" placeholder="Думаю, что… потому что…">${e(note.idea)}</textarea>
    </section>
    <button type="button" class="cs-open" data-room-pick="${i}">${done?'Открыть разбор':'Перейти к решению'} <span>→</span></button></div>
  </div>`
  return `<div class="rm-case" lang="ru"><div class="cs-desk">${header}${working?`<div class="cs-spread"><div class="cs-work">${c.solve()}</div>${annotation}</div>`:board}</div></div>`
}
export { room_case }
