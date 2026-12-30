function room_press(c) {
  const m = c.mem, e = c.esc, n = c.tasks.length, solving = c.index >= 0
  const i = solving ? c.index : Math.min(m.page || 0, n - 1)
  m.page = i
  const t = c.tasks[i], notes = m.notes ||= [], note = notes[i] ||= {}
  const number = x => String(x + 1).padStart(2, '0')
  const marked = m.mark === i
  const state = t.status === 'correct' ? 'Решено' : t.status === 'skipped' ? 'Ответ открыт' : 'К решению'
  const lines = (count, draw) => Array.from({length:count}, (_, k) => draw(k)).join('')
  const art = `<svg class="pr-art" viewBox="0 0 480 380" aria-hidden="true" fill="none" stroke="currentColor">
    <g transform="rotate(${-13+i*4} 240 190)">
    <circle cx="248" cy="185" r="153" fill="var(--red)" stroke="none"/>
    ${lines(60,k=>`<path d="M248 21v${k%5?8:25}" transform="rotate(${k*6} 248 185)" stroke-width="${k%5?1:3}"/>`)}
    <ellipse cx="248" cy="185" rx="227" ry="54" stroke-width="3"/>
    <path d="M16 185H460M248 0V365" stroke-dasharray="5 5"/>
    <g transform="translate(209 170) rotate(32)">
    <circle r="118" fill="currentColor" stroke="var(--stock)" stroke-width="5"/>
    ${lines(45,k=>{const y=k*5-110, x=Math.sqrt(114**2-y*y);return `<path d="M${-x} ${y}h${x*(1.4-y/220)}" stroke="var(--stock)" stroke-width="${2.3-y/55}"/>`})}
    </g>
    <path d="M21 185a227 54 0 0 0 454 0" stroke="var(--stock)" stroke-width="10"/>
    <path d="M21 185a227 54 0 0 0 454 0" stroke-width="3"/>
    <circle cx="413" cy="222" r="22" fill="currentColor" stroke="var(--stock)" stroke-width="4"/>
    <path d="M413 222L101 333" stroke="currentColor" stroke-width="4"/>
    <path d="M95 335l22-20 7 18z" fill="currentColor"/>
    <text x="80" y="360" fill="currentColor" font-family="serif" font-style="italic" font-size="34">v</text>
    </g></svg>`
  const direction = m.turn
  delete m.turn
  const focus = m.focus
  delete m.focus
  c.after = root => {
    if (focus) root.querySelector('.rm-press ' + focus)?.focus()
  }
  c.input = input => {
    if (input.matches('[data-pr-note]')) note.body = input.value
  }
  c.click = button => {
    const action = button.dataset.press
    if (!action) return false
    if (action === 'turn') {
      const next = Number(button.dataset.page)
      m.turn = next > i ? 'forward' : 'back'
      m.page = next
      m.focus = '.pr-heading'
      c.open(-1)
      return true
    }
    if (action === 'clip') {
      const source = button.closest('.rm-press').querySelector('.pr-source, .problem .prompt')
      if (!source) return true
      const selection = source.ownerDocument.getSelection()
      const selected = selection && !selection.isCollapsed && source.contains(selection.anchorNode) && source.contains(selection.focusNode)
      const clean = node => {
        node.querySelectorAll('.katex-html,annotation,svg,style,script').forEach(el=>el.remove())
        return node.textContent.replace(/\s+/g,' ').trim()
      }
      const quote = selected && clean(selection.getRangeAt(0).cloneContents())
      const parts = clean(source.cloneNode(true)).match(/[^.!?]+[.!?]*/g) || []
      note.part = quote ? -1 : ((note.part ?? -1) + 1) % Math.max(parts.length,1)
      note.quote = quote || parts[note.part]?.trim() || t.title
      m.focus = '[data-pr-note]'
    } else if (action === 'clear') {
      delete notes[i]
      m.focus = '[data-press="clip"]'
    } else if (action === 'mark') {
      m.mark = marked ? null : i
      m.focus = '[data-press="mark"]'
    } else return false
    c.update()
    return true
  }
  const turn = (page,label) => `<button type="button" data-press="turn" data-page="${page}">${label}</button>`
  const margin = `<div class="pr-margin">
    ${note.quote ? `<blockquote>${e(note.quote)}</blockquote>
      <textarea data-pr-note rows="2" aria-label="Заметка на полях" placeholder="Моя заметка…">${e(note.body || '')}</textarea>
      <button type="button" data-press="clear">Стереть пометку</button>` : ''}
    ${!solving ? `<button type="button" data-press="clip">✎ ${note.quote?'Сменить цитату':'На поля'}</button>
    <small>Выделите текст или нажмите, чтобы выбрать ${note.quote?'следующее':'первое'} предложение.</small>` : ''}
    </div>`
  return `<section lang="ru" class="rm-press ${solving?'pr-solving':''}">
    <div class="pr-sheet ${direction || ''}">
      <div class="pr-strip"><strong>Физика / Самиздат</strong><span>${e(c.title)}</span><span>${e(c.due)}</span></div>
      <div class="pr-controls">
        <button type="button" data-press="mark" aria-pressed="${marked}">${marked?'Снять закладку':'Заложить страницу'}</button>
        ${m.mark != null && !marked ? turn(m.mark,'К закладке · '+number(m.mark)):''}
        <button type="button" data-room-result>Итоги</button>
      </div>
      <div class="pr-layout">
        <div class="pr-cover">
          <div class="pr-name">Самиздат</div>
          ${art}
          <div class="pr-folio"><b>${number(i)}</b><span>из ${number(n-1)}<br>${state}</span></div>
          ${solving?margin:''}
        </div>
        <div class="pr-story">
          ${solving ? `<button type="button" class="pr-heading" data-room-pick="-1">← К чтению и пометкам</button>${c.solve()}` :
           `<h2 tabindex="-1" class="pr-heading">${e(t.title)}</h2>
           <div class="rich pr-source">${t.text}</div>
           ${margin}
           <button type="button" class="pr-start" data-room-pick="${i}">${t.status==='pending'?'Решить':'Открыть разбор'} <span>↗</span></button>`}
        </div>
      </div>
      <div class="pr-turns">
        ${i ? turn(i-1,'← Назад') : '<span>ФИЗ / 01</span>'}
        <span aria-hidden="true">${lines(n,k=>`<i class="${k===i?'active':''}"></i>`)}</span>
        ${i<n-1 ? turn(i+1,'Листать →') : '<button type="button" data-room-result>Итоги →</button>'}
      </div>
    </div>
  </section>`
}
export { room_press }
