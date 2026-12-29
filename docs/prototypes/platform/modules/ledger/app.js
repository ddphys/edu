(function () {
  'use strict';

  const money = n => Number.isSafeInteger(n) ? n.toLocaleString('ru-RU') + ' ₽' : '—';
  const dateText = s => s.split('-').reverse().join('.');
  const kindText = k => k === 'charge' ? 'Начисление' : 'Оплата';
  const owner = user => user.role === 'teacher' && user.id === 't1';
  const empty = () => ({ entries: [], changes: [], checks: [], revision: null });
  function ensure(ok, message) {
    if (!ok) throw new Error(message);
  }
  function validDate(s) {
    return typeof s === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(s)
      && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
  }
  function monthText(month) {
    return new Date(month+'-01').toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
  }
  function validRow(r) {
    return r && Number.isSafeInteger(r.amount) && r.amount > 0 && validDate(r.date)
      && (r.kind === 'payment' || (r.kind === 'charge' && validDate(r.due) && validDate(r.through)));
  }
  function checkBook(book) {
    ensure(book && typeof book.revision === 'string' && book.revision &&
      Array.isArray(book.entries) && book.entries.every(r => validRow(r) && r.id && typeof r.id === 'string') &&
      new Set(book.entries.map(r=>r.id)).size === book.entries.length &&
      Array.isArray(book.changes) && book.changes.every(c => c && validDate(c.at) && validRow(c.before) &&
        (c.after === null || validRow(c.after)) && typeof c.reason === 'string') &&
      Array.isArray(book.checks) && book.checks.every(c => c && validDate(c.at) && validDate(c.month+'-01')),
    'Неверный формат журнала. Проверьте резервную копию.');
  }
  function amountOf(input, min = 1, max = 999999999) {
    const value = String(input).trim();
    ensure(/^\d{1,16}$/.test(value) && Number(value) >= min && Number(value) <= max,
      `Введите от ${min} до ${max.toLocaleString('ru-RU')} целых рублей.`);
    return Number(value);
  }
  function entry(kind, data, id, today) {
    const { date, due, through } = data;
    ensure(['payment', 'charge'].includes(kind), 'Проверьте вид операции.');
    ensure(validDate(date) && date <= today, 'Укажите дату операции не позднее сегодняшней.');
    const row = { id, kind, date, amount: amountOf(data.amount) };
    if (kind === 'charge') {
      ensure(validDate(due) && validDate(through), 'Проверьте даты занятий и срок оплаты.');
      Object.assign(row, { due, through });
    }
    return row;
  }
  function summary(entries, today) {
    const fees = entries.filter(r => r.kind === 'charge').sort((a,b) =>
      a.due.localeCompare(b.due) || a.through.localeCompare(b.through));
    const payments = entries.filter(r => r.kind === 'payment').reduce((n,r) => n+r.amount, 0);
    let credit = payments, overdue = 0, dueDate = null, nextAmount = 0;
    let paidThrough = null, firstUnpaid = null;
    for (const fee of fees) {
      const unpaid = Math.max(fee.amount - credit, 0);
      credit -= fee.amount - unpaid;
      if (unpaid) {
        dueDate ||= fee.due;
        if (dueDate === fee.due) nextAmount += unpaid;
        if (fee.due < today) overdue += unpaid;
        if (!firstUnpaid || fee.through < firstUnpaid) firstUnpaid = fee.through;
      }
    }
    for (const fee of fees) {
      if ((!firstUnpaid || fee.through < firstUnpaid) && (!paidThrough || fee.through > paidThrough)) paidThrough = fee.through;
    }
    const charges = fees.reduce((n,r) => n+r.amount, 0);
    ensure(Number.isSafeInteger(payments) && Number.isSafeInteger(charges), 'Сумма слишком велика.');
    return { charges, payments, balance: charges - payments, overdue, dueDate, nextAmount, paidThrough };
  }
  function home(book, today) {
    const { balance, dueDate, nextAmount, paidThrough } = summary(book.entries, today);
    const history = book.entries.filter(r=>r.kind==='payment').map(({date,amount})=>({kind:'payment',date,amount}));
    return { balance, dueDate, nextAmount, paidThrough, history, revision: book.revision };
  }
  function familyStatement(record) {
    if (!record) return {balance:0,entries:[],missing:true};
    const {balance,dueDate,nextAmount,paidThrough,history=[]} = record;
    ensure(Number.isSafeInteger(balance) && (!dueDate || validDate(dueDate)) && (!paidThrough || validDate(paidThrough))
      && (!dueDate || (Number.isSafeInteger(nextAmount) && nextAmount>0 && nextAmount<=balance))
      && Array.isArray(history) && history.every(validRow), 'Не удалось прочитать выписку. Обратитесь к преподавателю.');
    return {balance,dueDate,nextAmount,paidThrough,entries:history.filter(r=>r.kind==='payment')};
  }
  function monthly(entries, month) {
    let opening = 0, charge = 0, payment = 0;
    for (const r of entries) {
      const posted = r.date.slice(0,7);
      if (posted < month) opening += r.kind === 'charge' ? r.amount : -r.amount;
      if (posted === month) {
        if (r.kind === 'charge') charge += r.amount;
        else payment += r.amount;
      }
    }
    return {opening,charge,payment,closing:opening+charge-payment};
  }
  function recurring(date, amount) {
    ensure(validDate(date) && date < '9999-11', 'Проверьте дату первого начисления.');
    const value = amountOf(amount);
    const [year, month, day] = date.split('-').map(Number);
    return [0,1,2].map(i => {
      const last = new Date(Date.UTC(year,month+i,0)).getUTCDate();
      const d = new Date(Date.UTC(year,month-1+i,Math.min(last,day)));
      return { date: d.toISOString().slice(0,10), amount: value };
    });
  }
  function correction(book, target, fields, today) {
    const before = book.entries.find(r => r.id === target);
    ensure(before, 'Эта запись уже отменена.');
    const after = fields.void === 'yes' ? null : entry(before.kind,fields,before.id,today);
    const changed = !after || ['amount','date','due','through'].some(k=>before[k]!==after[k]);
    ensure(changed, 'Измените данные или отмените запись.');
    const entries = book.entries.flatMap(r=>r.id!==target ? [r] : after ? [after] : []);
    const affected = new Set([before.date.slice(0,7)]);
    if (after) affected.add(after.date.slice(0,7));
    const recheck = book.checks.filter(c=>affected.has(c.month)).map(c=>c.month);
    return {entries,before,after,recheck};
  }
  function change(book, action, fields, target, month, api) {
    const today = api.today();
    const next = {...book, revision: api.uid()};
    if (action === 'check') {
      ensure(validDate(month+'-01'), 'Выберите месяц сверки.');
      const expected = amountOf(fields.amount, 0, Number.MAX_SAFE_INTEGER);
      const actual = monthly(book.entries,month).payment;
      const more = actual > expected ? 'В журнале' : 'В выписке';
      ensure(expected === actual, `Суммы не совпали. ${more} на ${money(Math.abs(expected-actual))} больше. Проверьте оплаты за месяц.`);
      next.checks = [...book.checks.filter(c=>c.month!==month), {month, at: today, amount: actual}];
      return next;
    }
    if (action === 'correct') {
      const reason = String(fields.reason || '').trim();
      ensure(reason && reason.length <= 160, 'Укажите причину исправления, до 160 знаков.');
      const {entries,before,after,recheck} = correction(book,target,fields,today);
      next.entries = entries;
      next.changes = [...book.changes, {before, after, reason, at: today}];
      next.checks = book.checks.filter(c=>!recheck.includes(c.month));
    } else {
      const row = entry(action, fields, api.uid(), today);
      ensure(!book.entries.some(r=>r.id===row.id), 'Операция уже есть в журнале.');
      next.entries = [...book.entries,row];
      next.checks = book.checks.filter(c=>c.month!==row.date.slice(0,7));
    }
    return next;
  }
  async function save(api, id, previous, next) {
    ensure(owner(api.user) && api.students.some(s => s.id === id), 'Запись недоступна.');
    const conflict = 'Журнал изменился в другой вкладке. Закройте форму и сверьте записи.';
    checkBook(next);
    const view = home(next, api.today());
    await api.batch([
      ['staff', old => {
        ensure((old?.books?.[id]?.revision ?? null) === previous.revision, conflict);
        return {...old, books: {...old?.books, [id]: next}};
      }],
      ['home:'+id, old => {
        ensure((old?.revision ?? null) === previous.revision, conflict);
        ensure(!old || old.revision || (old.balance === 0 && !old.history?.length), 'Выписка есть, но нет исходного журнала. Запись отменена.');
        return view;
      }]
    ]);
  }

  function statement(people, books, month, today) {
    ensure(validDate(month+'-01') && validDate(today), 'Выберите месяц отчёта.');
    return people.map(person => {
      const book = books[person.id] || empty();
      const checked = book.checks.find(c=>c.month===month)?.at;
      return {person,month,today,checked,...monthly(book.entries,month),...summary(book.entries,today)};
    });
  }

  function spreadsheet(user, lines) {
    ensure(owner(user), 'Выгрузка доступна только владельцу.');
    const rows = [['Ученик','Месяц','Дата отчёта','На начало, ₽','Начислено, ₽','Поступило, ₽','На конец, ₽','Долг сейчас, ₽','Аванс сейчас, ₽','Просрочено, ₽','Срок оплаты','Оплачено по','Поступления сверены']];
    for (const r of lines) {
      rows.push([r.person.name,r.month,r.today,r.opening,r.charge,r.payment,r.closing,Math.max(0,r.balance),
        Math.max(0,-r.balance),r.overdue,r.dueDate || '',r.paidThrough || '',r.checked || '']);
    }
    function cell(x) {
      if (Number.isSafeInteger(x)) return String(x);
      const text = String(x).replace(/[\x00-\x1f\x7f]/g,' ').trim();
      return '"' + (/^[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]/.test(text) ? "'" : '') + text.replace(/"/g,'""') + '"';
    }
    return '\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n') + '\r\n';
  }

  function download(api, month, lines) {
    const csv = spreadsheet(api.user,lines);
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
    try {
      a.href = url;
      a.download = `ddphys-ledger-${month}.csv`;
      a.click();
    } finally { setTimeout(()=>URL.revokeObjectURL(url),30000); }
  }

  function mount(root, api) {
    const teacher = owner(api.user), esc = api.esc;
    const people = teacher ? api.students : api.students.filter(s => api.user.role === 'parent' && api.user.child === s.id);
    if (!people.length) {
      root.textContent = 'Нет доступных записей об оплате.';
      return () => {};
    }
    let selected = people.find(s => s.id === api.params?.studentId) || people[0];
    let month = api.today().slice(0,7);
    let books, active, form, allTime = false, busy = false, disposed = false;
    const q = selector => root.querySelector(selector);
    const groupOf = p => api.groups?.find(g=>g.id===p.group)?.name || '';
    function status(s) {
      if (s.missing) return 'Расчётов пока нет';
      return s.balance>0 ? 'К оплате '+money(s.balance) : s.balance<0 ? 'Аванс '+money(-s.balance) : 'Долга нет';
    }
    function deadline(s,today) {
      if (!s.dueDate) return '';
      const past = s.dueDate < today;
      return `<p class="${past?'lg-bad':'lg-next'}">${past?'Срок истёк':s.dueDate===today?'Срок сегодня,':'Срок оплаты'} ${esc(dateText(s.dueDate))} · ${money(s.nextAmount)}</p>`;
    }
    function overview(lines) {
      const total = key => lines.reduce((n,r)=>n+r[key],0);
      const debt = lines.reduce((n,r)=>n+Math.max(0,r.balance),0);
      const overdue = total('overdue');
      return `<div class="row lg-head"><label>Отчёт за <input type="month" min="1000-01" max="9999-12" data-month required value="${esc(month)}"></label>
        <button data-action="export">Скачать CSV за месяц · все ученики</button></div>
        <span data-month-error role="alert"></span>
        <dl class="lg-metrics">
          <div><dt>Поступило за месяц</dt><dd>${money(total('payment'))}</dd></div>
          <div><dt>Начислено за месяц</dt><dd>${money(total('charge'))}</dd></div>
          <div><dt>Долг на сегодня</dt><dd>${money(debt)}</dd></div>
          <div><dt>Из него просрочено</dt><dd class="${overdue?'lg-bad':''}">${money(overdue)}</dd></div>
        </dl>`;
    }
    function roster(lines) {
      const debtors = lines.filter(r=>r.balance>0).length;
      const ordered = lines.slice().sort((a,b)=>Number(b.overdue>0)-Number(a.overdue>0)
        || Number(b.balance>0)-Number(a.balance>0) || (a.dueDate||'').localeCompare(b.dueDate||''));
      return `<aside class="lg-roster" aria-label="Выбор ученика">
        <div class="lg-count"><b>Ученики</b><span>${debtors?'С долгом '+debtors+' из '+lines.length:'Долгов нет'}</span></div>
        ${ordered.map(r=>`<button data-action="select" data-id="${esc(r.person.id)}" aria-pressed="${r.person.id===selected.id}">
          <span>${esc(r.person.name)} <small>${esc(groupOf(r.person))}</small></span>
          <b>${esc(status(r))}</b>
          ${r.dueDate?`<small class="${r.overdue?'lg-bad':''}">${r.overdue?'Просрочено '+money(r.overdue)+' · ':''}Срок ${esc(dateText(r.dueDate))}</small>`:''}
        </button>`).join('')}
      </aside>`;
    }
    function toolbar(s) {
      return `<div class="lg-month">
        <div class="lg-count"><b>${esc(monthText(month))}</b><span class="lg-ok">${s.checked?'Поступления сверены '+esc(dateText(s.checked)):''}</span></div>
        <dl>${[['На начало',s.opening],['Начислено',s.charge],['Поступило',s.payment],['На конец',s.closing]].map(([label,n])=>`<div><dt>${label}</dt><dd>${money(n)}</dd></div>`).join('')}</dl>
        <small class="muted">Остаток со знаком минус означает аванс.</small>
      </div>
      <div class="row lg-actions">
        <button data-action="payment" class="primary">Записать оплату</button>
        <button data-action="charge">Начислить</button>
        <button data-action="check">Сверить за месяц</button>
        <button data-action="preview" class="quiet">Ежемесячный расчёт</button>
      </div><div data-form></div>`;
    }
    function describe(r) {
      return `${kindText(r.kind)} от ${dateText(r.date)} на ${money(r.amount)}`+
        (r.kind==='charge'?` · занятия по ${dateText(r.through)} · срок ${dateText(r.due)}`:'');
    }
    function records() {
      const rows = active.entries.filter(r=>!teacher || allTime || r.date.startsWith(month+'-'))
        .reverse().sort((a,b)=>b.date.localeCompare(a.date));
      const hint = !teacher ? 'Пока нет оплат. Они появятся здесь после записи преподавателем.'
        : active.entries.length ? 'За этот месяц операций нет. Можно открыть историю за всё время.'
        : 'Начислите стоимость занятий или запишите полученный аванс.';
      return `<section class="lg-history"><div class="lg-count">
        <h3>${teacher?'История операций':'История оплат'}</h3>
        ${teacher?`<button class="quiet" data-action="period">${allTime?'За '+esc(monthText(month)):'За всё время'}</button>`:''}
        </div>
        ${rows.map(r=>`<div class="lg-line">
          <time>${esc(dateText(r.date))}</time>
          <span>${kindText(r.kind)}${r.kind==='charge'?`<small>Занятия по ${esc(dateText(r.through))} · срок ${esc(dateText(r.due))}</small>`:''}</span>
          <strong class="${r.kind==='payment'?'lg-ok':''}">${money(r.amount)}</strong>
          ${teacher?`<button class="quiet" data-action="correct" data-id="${esc(r.id)}" aria-label="Исправить. ${esc(describe(r))}">Исправить</button>`:''}
        </div>`).join('') || `<p class="muted">${hint}</p>`}
      </section>`;
    }
    function corrections() {
      if (!teacher || !active.changes.length) return '';
      return `<details class="lg-audit"><summary>Исправления за всё время · ${active.changes.length}</summary>
        ${active.changes.slice().reverse().map(c=>`<div>
          <strong>${esc(dateText(c.at))} · ${c.after?'Исправлено':'Отменено'}</strong>
          <p>Было · ${esc(describe(c.before))}</p>
          ${c.after?`<p>Стало · ${esc(describe(c.after))}</p>`:''}
          <p>Причина · ${esc(c.reason)}</p>
        </div>`).join('')}</details>`;
    }
    function render(focus) {
      if (disposed) return;
      const today = api.today();
      let lines, s;
      try {
        if (teacher) {
          books = api.get('staff',{})?.books || {};
          for (const p of people) if (books[p.id]!==undefined) checkBook(books[p.id]);
          lines = statement(people,books,month,today);
          active = books[selected.id] || empty();
          s = lines.find(r=>r.person.id===selected.id);
        } else {
          s = active = familyStatement(api.get('home:'+selected.id,null));
        }
      } catch {
        root.innerHTML = '<p role="alert">Не удалось прочитать журнал. Проверьте данные в резервной копии.</p>';
        return;
      }
      root.innerHTML = `<div class="stack lg-main">
        ${teacher?overview(lines):''}
        <div class="${teacher?'lg-layout':'lg-family'}">
          ${teacher?roster(lines):''}
          <div class="stack">
            <section class="lg-summary">
              <div class="eyebrow">${esc(selected.name)} · Физика · ${esc(dateText(today))}</div>
              <h2 data-account tabindex="-1">${esc(status(s))}</h2>
              ${teacher && s.overdue ? `<p class="lg-bad">Просрочено ${money(s.overdue)}</p>`:''}
              ${deadline(s,today)}
              ${s.paidThrough?`<p class="lg-ok">Оплачено по ${esc(dateText(s.paidThrough))}</p>`:''}
            </section>
            ${teacher?toolbar(s):''}
            ${records()}${corrections()}
            <p class="lg-note">Данные остаются на этом устройстве. Деньги не списываются.</p>
          </div>
        </div>
      </div>`;
      if (focus) (q(focus) || q('[data-account]'))?.focus();
    }
    function editor(action,target) {
      const row = active.entries.find(r=>r.id===target);
      const today = api.today();
      const titles = {payment:'Записать оплату',charge:'Начислить за занятия',correct:'Исправить запись',
        check:'Сверка поступлений · '+monthText(month),preview:'Ежемесячные начисления'};
      if (!Object.hasOwn(titles,action) || (action==='correct' && !row)) return;
      const tips = {
        payment:'Укажите уже полученную сумму. Сначала она погасит начисления с ближайшим сроком. Остаток станет авансом.',
        charge:'Укажите дату последнего занятия в этом начислении и крайний день оплаты.',
        correct:row?describe(row):'',
        check:`В журнале ${money(monthly(active.entries,month).payment)}. Введите сумму поступлений от этой семьи по своей выписке.`,
        preview:'Только расчёт на три месяца. Начислений и списаний не будет.'
      };
      form = {action,target,book:active,dirty:false};
      const dateField = (name,label,value,max='9999-12-31')=>`<label>${label}<input type="date" name="${name}" value="${esc(value)}" min="1000-01-01" max="${esc(max)}" required></label>`;
      const isCharge = (row?.kind || action)==='charge';
      const isPreview = action==='preview';
      const submitLabel = {preview:'Рассчитать',check:'Сверить',correct:'Сохранить исправление'}[action] || 'Сохранить';
      q('[data-form]').innerHTML = `<form class="stack">
        <h3>${esc(titles[action])} · ${esc(selected.name)}</h3><p class="muted">${esc(tips[action])}</p>
        <fieldset class="lg-fields">
          <label>${action==='check'?'По выписке':'Сумма'}, ₽<input name="amount" inputmode="numeric" required maxlength="${action==='check'?16:9}" value="${esc(row?.amount ?? '')}"></label>
          ${action==='check'?'':dateField('date',isPreview?'Первое начисление':isCharge?'Дата начисления':'Дата оплаты',row?.date || today,isPreview?'9999-10-31':today)}
          ${isCharge?dateField('through','Занятия по',row?.through || today)+dateField('due','Срок оплаты',row?.due || today):''}
        </fieldset>
        ${row?`<label class="lg-void"><input type="checkbox" name="void" value="yes"> Отменить запись целиком</label>
          <label>Причина исправления · только для преподавателя<input name="reason" required maxlength="160"></label>
          <div data-delta role="status"></div>`:''}
        <div data-remote role="status"></div><div data-error role="alert"></div>
        <div class="row"><button type="submit" class="primary">${submitLabel}</button>
        <button type="button" data-action="close">Закрыть</button></div>
        ${isPreview?'<output role="status"></output>':''}
      </form>`;
      q('input[name=amount]').focus();
      if (row) updateCorrection();
    }
    function updateCorrection() {
      const cancel = q('input[name=void]').checked;
      q('fieldset').disabled = cancel;
      const submitButton = q('[type=submit]');
      submitButton.textContent = cancel?'Подтвердить отмену':'Сохранить исправление';
      submitButton.className = cancel?'danger':'primary';
      const today = api.today();
      const before = status(summary(active.entries,today));
      const delta = q('[data-delta]');
      try {
        const fields = Object.fromEntries(new FormData(q('form')));
        const {entries,recheck} = correction(active,form.target,fields,today);
        delta.textContent = `Сейчас · ${before}. После изменения · ${status(summary(entries,today))}.`+
          (recheck.length?' Повторите сверку за '+recheck.map(monthText).join(', ')+'.':'');
      } catch (err) { delta.textContent = `Сейчас · ${before}. ${err.message}`; }
    }
    function monthReady() {
      const input = q('[data-month]');
      const ok = !!input && validDate(input.value+'-01');
      q('[data-action="export"]').disabled = !ok || !!form?.staleOverview;
      q('[data-action="check"]').disabled = !ok;
      q('[data-month-error]').textContent = ok?'':'Выберите месяц. Пока показан отчёт за '+monthText(month)+'.';
      return ok;
    }
    function input(e) {
      if (!teacher || busy || disposed) return;
      if (e.target.matches('[data-month]')) { monthReady(); return; }
      if (!form || !e.target.closest('form')) return;
      form.dirty = true;
      q('[data-error]').textContent = '';
      if (form.action==='preview') q('output').textContent = '';
      if (form.action==='correct') updateCorrection();
    }
    function discard() {
      if (form?.dirty && form.action!=='preview' && !window.confirm('Закрыть форму без сохранения изменений?')) return false;
      form = null;
      return true;
    }
    function click(e) {
      const b = e.target.closest('button[data-action]');
      if (!teacher || busy || disposed || !b || b.disabled) return;
      const {action,id} = b.dataset;
      if (['export','check'].includes(action) && (!monthReady() || q('[data-month]').value!==month)) return;
      if (action==='export') {
        try { download(api,month,statement(people,books,month,api.today())); }
        catch { api.toast('Не удалось выгрузить таблицу.'); }
        return;
      }
      const last = form?.action;
      if (!discard()) return;
      if (action==='select') {
        selected = people.find(p=>p.id===id) || selected;
        render('[data-account]');
      } else if (action==='period') {
        allTime = !allTime;
        render('[data-action="period"]');
      } else if (action==='close') {
        render(last==='correct'?'[data-account]':`[data-action="${last}"]`);
      } else {
        if (last) render();
        editor(action,id);
      }
    }
    function choose(e) {
      if (!teacher || disposed || busy || !e.target.matches('[data-month]') || !monthReady()) return;
      if (!discard()) { e.target.value = month; return; }
      month = e.target.value;
      allTime = false;
      render('[data-month]');
    }
    async function submit(e) {
      e.preventDefault();
      if (!teacher || !form || busy || disposed) return;
      const fields = Object.fromEntries(new FormData(e.target));
      const {action,target,book} = form;
      const error = q('[data-error]');
      error.textContent = '';
      const controls = [...root.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
      busy = true;
      controls.forEach(el=>{el.disabled=true;});
      try {
        if (action==='preview') {
          const dates = recurring(fields.date,fields.amount);
          q('output').innerHTML = dates.map(r=>`<span>${esc(dateText(r.date))} <b>${money(r.amount)}</b></span>`).join('')+
            `<strong>За три месяца · ${money(dates.length*dates[0].amount)}</strong>`;
          return;
        }
        if (action==='check' && q('[data-month]').value!==month) throw new Error('Выберите месяц сверки.');
        if (form.outdated) throw new Error('Закройте форму и проверьте обновлённые записи.');
        const next = change(book,action,fields,target,month,api);
        await save(api,selected.id,book,next);
        if (!disposed) {
          form = null;
          if (fields.date && !allTime) month = fields.date.slice(0,7);
          render(action==='correct'?'[data-account]':`[data-action="${action}"]`);
          api.toast(action==='check'?'Суммы совпали. Сверка сохранена.':fields.void==='yes'?'Запись отменена':'Запись сохранена');
        }
      } catch (err) {
        if (!disposed) error.textContent = err.message || 'Не удалось сохранить данные.';
      } finally {
        busy = false;
        controls.forEach(el=>{el.disabled=false;});
      }
    }
    render();
    root.addEventListener('click',click);
    root.addEventListener('input',input);
    root.addEventListener('change',choose);
    root.addEventListener('submit',submit);
    const off = api.watch(()=>{
      if (disposed) return;
      if (!teacher) { render(); return; }
      const fresh = api.get('staff',{})?.books || {};
      const changed = id=>(fresh[id]?.revision ?? null)!==(books?.[id]?.revision ?? null);
      if (!people.some(p=>changed(p.id))) return;
      if (!form) { render(); return; }
      form.staleOverview = true;
      form.outdated = changed(selected.id);
      q('[data-action="export"]').disabled = true;
      q('[data-remote]').textContent = form.outdated
        ? 'Записи ученика изменились в другой вкладке. Введённые данные остались в форме. Закройте её и проверьте журнал.'
        : 'Изменилась сводка класса. Она обновится после закрытия формы.';
    });
    return ()=>{
      disposed = true;
      off();
      root.removeEventListener('click',click);
      root.removeEventListener('input',input);
      root.removeEventListener('change',choose);
      root.removeEventListener('submit',submit);
    };
  }
  DD.register('ledger', {mount});
})();
