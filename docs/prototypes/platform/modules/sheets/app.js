(function () {
  'use strict';

  const tasks = [
    { title: 'Скорость тележки', text: 'Тележка движется равномерно. За 6 с она проехала 18 м. Чему равна её скорость?', unit: 'м/с', value: 3, skill: 1, hint: 'Разделите пройденный путь на время движения.', labels: ['0 м', '18 м', '6 с'] },
    { title: 'Разгон тележки', text: 'За 4 с скорость тележки равномерно выросла с 2 до 8 м/с. Найдите её ускорение.', unit: 'м/с²', value: 1.5, skill: 2, hint: 'Найдите изменение скорости и разделите его на время разгона.', labels: ['2 м/с', '8 м/с', '4 с'] },
    { title: 'Путь при разгоне', text: 'Тележка разгоняется равноускоренно из состояния покоя до 10 м/с за 5 с. Какой путь она прошла?', unit: 'м', value: 25, skill: 1, hint: 'При равномерном разгоне средняя скорость равна полусумме начальной и конечной.', labels: ['0 м/с', '10 м/с', '5 с'] }
  ];
  const numeric = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
  const time = (ms) => {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  };
  const grid = (step) => Array.from({length:720/step+1}, (_,i)=>'M'+i*step+' 0v520').join('') +
    Array.from({length:Math.floor(520/step)+1}, (_,i)=>'M0 '+i*step+'h720').join('');
  const back = '<rect width="720" height="520" fill="#fffefa"/><path stroke="#dde8ef" d="'+grid(20)+'"/><path stroke="#bdd4e4" d="'+grid(100)+'"/>';
  const path = p => 'M' + p.map(([x,y])=>Number(x)+' '+Number(y)).join('L') + 'l.01 0';
  const paths = (strokes, color) => (strokes || []).map(s=>'<path fill="none" stroke="'+color+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="'+path(s.p)+'"/>').join('');
  function paper(i, page, active = false) {
    const [a,b,c] = tasks[i].labels;
    const cart = x => `<g transform="translate(${x} 68)" stroke="#304960" stroke-width="3" fill="#e5f0f6"><rect x="-36" y="-22" width="72" height="28" rx="4"/><circle cy="14" cx="-22" r="8"/><circle cy="14" cx="22" r="8"/></g>`;
    return `<svg class="sh-paper" viewBox="0 0 720 520" role="img" aria-label="Лист в клетку. Тележка в начале и конце движения"${active?' data-draw=""':''}>${back}
      <path d="M38 92H682M205 54H515l-13 -8m13 8 -13 8" stroke="#304960" stroke-width="3" fill="none"/>
      ${cart(120)}${cart(600)}
      <g fill="#21384f" font-size="23" font-family="sans-serif" text-anchor="middle"><text x="120" y="124">${a}</text><text x="600" y="124">${b}</text><text x="360" y="42">${c}</text></g>
      <g data-ink>${paths(page.ink,'#154cac')}</g><g data-red>${paths(page.red,'#c72135')}</g><g data-preview></g></svg>`;
  }
  function hit(p, x, y) {
    return p.some(([u,v],i)=>{
      const [a,b] = p[i-1] || [u,v], dx=u-a, dy=v-b;
      const t = Math.max(0, Math.min(1, ((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy || 1)));
      return Math.hypot(x-a-t*dx,y-b-t*dy) < 14;
    });
  }

  // A delta targets specific stroke IDs, including when clearing a whole layer.
  // Reapplying after a failed commit must not duplicate ink or delete a peer's additions.
  function applyInk(list = [], {add, remove, order}) {
    const deleted = new Set(remove.map(s=>s.id));
    const known = new Set(list.map(s=>s.id));
    const updated=list.filter(s=>!deleted.has(s.id)).concat(add.filter(s=>!known.has(s.id)));
    if (order) {
      const rank=new Map(order.map((id,i)=>[id,i]));
      updated.sort((a,b)=>(rank.get(a.id)??order.length)-(rank.get(b.id)??order.length));
    }
    return updated;
  }

  function snapshot(group, i, page) {
    // Copy only in-bounds coordinates. Never spread student or stroke records.
    const copy = (items=[]) => items.map(s=>({p:s.p
      .filter(([x,y])=>Number.isInteger(x) && Number.isInteger(y) && x>=0 && x<=720 && y>=0 && y<=520)
      .map(([x,y])=>[x,y])})).filter(s=>s.p.length);
    return {group, i, ink:copy(page.ink), red:copy(page.red)};
  }

  function mount(root, api) {
    const {role} = api.user;
    const teacher = role==='teacher', staff = teacher || role==='assistant', pupil = role==='student';
    const people = api.students.filter(s=>role==='assistant' ? s.group==='g1' : teacher || s.id===api.studentId);
    const layer = staff ? 'red' : 'ink', color = staff ? '#c72135' : '#154cac';
    const $ = q=>root.querySelector(q), esc = value=>api.esc(String(value));
    const record = id=>api.get(id, {});
    const valid = i=>Number.isInteger(i) && i>=0 && i<tasks.length;
    const active = d=>valid(d.active) ? d.active : 0;
    const sheet = (d,i)=>d.pages?.[i] || {};
    const groupOf = id=>people.find(s=>s.id===id)?.group;
    const groupName = id=>esc(api.groups.find(g=>g.id===id)?.name||id);
    const knownGroup = id=>typeof id==='string' && !!id && people.some(s=>s.group===id);
    const memberGroup = pupil ? groupOf(api.user.id) : role==='assistant' ? 'g1' : null;
    const shared = ()=> {
      if (!teacher && (!memberGroup || memberGroup!==api.user.group)) return null;
      const b=api.get('public',{}).board;
      if (!b || !valid(b.i) || !knownGroup(b.group) || !Array.isArray(b.ink) || !Array.isArray(b.red)) return null;
      return teacher || b.group===memberGroup ? b : null;
    };
    let sid = staff ? people.find(s=>s.id===api.params?.studentId)?.id : people[0]?.id;
    let index = valid(api.params?.page) ? api.params.page : sid ? active(record(sid)) : 0;
    const ended=Symbol('end of projection');
    let tool='pen', drag=null, closed=false, showing=null, preview=null, publishing=false;
    let returnTarget='', notice='', submitting=false, lastBanner=null;
    const histories = new Map(), jobs=[], undelivered=new Map();
    let writing=false, failed=false, pending;

    function current() {
      let p=sheet(record(sid),index);
      for (const job of jobs) if (job.key===sid && job.i===index && !job.committed) p=job.edit(p);
      return p;
    }
    function history() {
      const key=sid+'/'+index;
      if (!histories.has(key)) histories.set(key,[]);
      return histories.get(key);
    }
    function indicator() {
      if (closed || !$('[data-note]')) return;
      $('[data-retry]').hidden=!failed && !undelivered.size;
      $('[data-note]').textContent=failed ? 'Есть несохранённые изменения. Оставьте лист открытым.' :
        jobs.length ? 'Сохраняем…' : undelivered.size ? 'Лист сохранён. Результат не передан.' : 'Сохранено';
    }

    // Serial mutations share a fresh transaction with other tabs. Keep a failed head
    // in memory and paint its projected state until an explicit retry succeeds.
    function save(edit, event) {
      jobs.push({key:sid,i:index,at:Date.now(),edit,event});
      indicator();
      if (!failed && !writing) pending=drain();
    }
    async function drain() {
      if (writing) return;
      writing=true;
      failed=false;
      indicator();
      try {
        while (jobs.length) {
          const job=jobs[0];
          const {key,i,at,edit,event}=job;
          if (!job.committed) {
            const data=await api.update(key, (old={})=>{
              const prev=sheet(old,i);
              const activity=pupil ? {started:prev.started||at,at} : {};
              const page={...edit(prev),...activity};
              return {...old,...(pupil?{active:i}:{}),pages:{...old.pages,[i]:page}};
            });
            job.committed=true;
            job.accepted=event && sheet(data,i).tries?.some(r=>r.id===event.id);
          }
          // The attempt already lives on the page. A statistics outage must not
          // hold up later pen strokes, help requests or draft saves.
          if (job.accepted) {
            try { await api.result(event); }
            catch {
              undelivered.set(event.id,event);
              if (!closed && undelivered.size===1) api.toast('Лист сохранён. Не удалось передать результат. Нажмите «Повторить».');
            }
          }
          if (event && !job.replay) submitting=false;
          jobs.shift();
        }
      } catch {
        failed=true;
        if (!closed) api.toast('Не удалось сохранить изменения. Нажмите «Повторить».');
      } finally {
        writing=false;
        indicator();
        if (!closed) refresh();
      }
    }
    function eventFor(i, attempt) {
      const {id,ok}=attempt, t=tasks[i];
      return {id,studentId:sid,skill:t.skill,correct:ok,label:t.title,detail:t.text,points:ok?1:0};
    }
    // A result write can fail after the sheet commit. Reuse the original
    // attempt ID across remounts, including attempts on other pages.
    function recoverResults() {
      if (!pupil || !sid) return;
      const d=record(sid);
      const known=new Set((api.results?.()||[]).map(e=>e.id));
      tasks.forEach((_,i)=>{
        for (const r of sheet(d,i).tries||[]) {
          if (!r.id || known.has(r.id)) continue;
          jobs.push({key:sid,i,committed:true,accepted:true,replay:true,event:eventFor(i,r)});
          known.add(r.id);
        }
      });
    }
    function visit() {
      if (pupil && sid) save(p=>p);
    }
    function clock(start, end) {
      if (!Number.isFinite(start)) return '—';
      const stop=Number.isFinite(end) ? end : '';
      return `<span data-start="${start}" data-end="${stop}">${time((stop||Date.now())-start)}</span>`;
    }
    function state(p) {
      return p.done?'Решено':p.tries?.length?'Есть ошибка':p.started?'В работе':'Не начато';
    }
    function wait(p) {
      return p.help?`<strong class="sh-need">Ждёт помощи ${clock(p.help)}</strong>`:'';
    }
    function status(p) {
      return `${state(p)} · ${clock(p.started,p.done)} · Попыток ${p.tries?.length||0}`;
    }

    function summary(s, i, p) {
      const message=`${s.name}, задание ${i+1}, ${state(p)}, попыток ${p.tries?.length||0}${p.help?', ждёт помощи':''}`;
      const sign=p.done?'✓':p.tries?.length?'×':'·';
      const label=`№${i+1} ${sign}${p.tries?.length||''}${p.help?' !':''}`;
      return {message,label};
    }
    function overview() {
      const rows=people.map(s=>record(s.id));
      const count=rows.filter(d=>tasks.some((_,i)=>sheet(d,i).help)).length;
      const html=people.map((s,j)=>{
        const d=rows[j], i=active(d), p=sheet(d,i);
        const group=api.groups.find(g=>g.id===s.group)?.name||s.group;
        const buttons=tasks.map((_,n)=>{
          const page=sheet(d,n), info=summary(s,n,page);
          return `<button data-open="${esc(s.id)}" data-i="${n}" class="${page.help?'sh-need':''}"
            aria-label="${esc(info.message)}" title="${esc(info.message)}">${info.label}</button>`;
        }).join('');
        const waits=tasks.map((_,n)=>{
          const page=sheet(d,n);
          return page.help?`<div>№${n+1} · ${wait(page)}</div>`:'';
        }).join('');
        return `<section data-row="${j}">
          <button class="sh-thumb" data-open="${esc(s.id)}" data-i="${i}">
            <b>${esc(s.name)}</b>
            <small>${esc(group)} · №${i+1} ${tasks[i].title}</small>
            ${paper(i,p)}<span>${status(p)}</span>
          </button>
          <div class="sh-tabs">${buttons}</div>
          <div class="sh-waits">${waits}</div>
        </section>`;
      });
      return {count,html};
    }
    function gridView() {
      const {count,html}=overview();
      return `<div class="row"><b data-count>Просят помощи · ${count}</b><span class="muted">Откройте лист или выберите задание</span></div>
        <div class="sh-grid">${html.join('')}</div>
        <small>! — нужна помощь, ✓ — решено, × — есть ошибка. Цифра после знака показывает число попыток.</small>`;
    }
    function updateGrid() {
      const {count,html}=overview();
      $('[data-count]').textContent='Просят помощи · '+count;
      const buffer=document.createElement('template');
      buffer.innerHTML=html.join('');
      root.querySelectorAll('[data-row]').forEach((row,j)=>{
        const next=buffer.content.children[j];
        const thumb=row.querySelector('.sh-thumb'), incoming=next.querySelector('.sh-thumb');
        thumb.dataset.i=incoming.dataset.i;
        thumb.innerHTML=incoming.innerHTML;
        const buttons=next.querySelectorAll('.sh-tabs button');
        row.querySelectorAll('.sh-tabs button').forEach((b,i)=>{
          b.className=buttons[i].className;
          b.title=buttons[i].title;
          b.setAttribute('aria-label',b.title);
          b.textContent=buttons[i].textContent;
        });
        row.querySelector('.sh-waits').innerHTML=next.querySelector('.sh-waits').innerHTML;
      });
    }
    function banner() {
      lastBanner=shared()?.group;
      return lastBanner?`<div class="row sh-banner"><b>Разбор для класса${teacher?' · '+groupName(lastBanner):''}</b>
        <button data-act="board">Открыть без имени</button>
        ${teacher?'<button data-act="stop">Завершить показ</button>':''}</div>`:'';
    }
    function presentation(board) {
      const t=tasks[board.i];
      const controls=preview ? `
        <p><b>Кому покажем — ${groupName(board.group)}.</b>
        Проверьте оба слоя рисунка на наличие подписей и личных данных. Имя и введённый ответ скрыты.
        ${shared()?'Новый снимок заменит текущий показ.':''}</p>
        <button class="primary" data-act="publish">Опубликовать снимок без имени</button>` : '';
      return `<div class="row"><strong>${preview?'Предпросмотр':'Разбор для класса'}</strong>
        <button data-act="back">Назад</button>
        ${teacher && shared()?'<button data-act="stop">Завершить показ</button>':''}</div>
        <p>${t.text}</p>${paper(board.i,board)}${controls}`;
    }

    function review(p) {
      const rows=(p.tries||[]).map((r,i)=>
        `<li>${esc(r.answer)} · ${r.ok?'Верно':'Ошибка'} · ${time(r.at-p.started)}</li>`).join('');
      return `<b>Ответ ученика, ${tasks[index].unit}</b><p>${esc(p.answer||'Пока нет ответа')}</p>
        ${rows?'<b>Попытки</b><ol>'+rows+'</ol>':''}`;
    }
    function feedback(p) {
      const last=p.tries?.at(-1);
      if (notice) return notice;
      if (!last) return '';
      if (p.done) return 'Верно! Задача решена.';
      return last.answer===p.answer ? 'Пока неверно. '+tasks[index].hint : 'Проверьте новый ответ.';
    }
    function helpText(p) {
      if (staff) return 'Отметить, что помогли';
      return p.help?'Отменить просьбу':'Нужна помощь';
    }
    function panel(p) {
      const help=`<button type="button" data-act="help" aria-pressed="${!!p.help}" ${staff&&!p.help?'hidden':''}>${helpText(p)}</button>`;
      if (!pupil) return `<div class="stack"><div data-review>${review(p)}</div>
        ${staff?help:''}${teacher?'<button class="primary" data-act="preview">Показать классу</button>':''}</div>`;
      return `<form class="stack" data-answer>
        <label for="sh-value">Ответ, ${tasks[index].unit}</label>
        <input id="sh-value" maxlength="36" inputmode="decimal" aria-describedby="sh-feedback" placeholder="Введите число"
          value="${esc(p.answer||'')}" ${p.done?'disabled':''}>
        <button class="primary" type="submit" data-check ${p.done?'disabled':''}>Проверить</button>
        <div id="sh-feedback" role="status" aria-live="polite" data-feedback>${esc(feedback(p))}</div>
        ${help}</form>`;
    }
    function updatePanel(p) {
      if (pupil) {
        const field=$('#sh-value');
        if (document.activeElement!==field || p.done) field.value=p.answer||'';
        field.disabled=!!p.done;
        $('[data-check]').disabled=!!p.done || submitting;
        const message=feedback(p);
        if ($('[data-feedback]').textContent!==message) $('[data-feedback]').textContent=message;
      } else $('[data-review]').innerHTML=review(p);
      if (staff||pupil) {
        const help=$('[data-act="help"]');
        help.hidden=staff&&!p.help;
        help.textContent=helpText(p);
        help.setAttribute('aria-pressed',String(!!p.help));
        $('[data-act="undo"]').disabled=!history().length;
        $('[data-act="clear"]').disabled=!p[layer]?.length;
      }
    }

    function tools(p) {
      if (!staff&&!pupil) return '';
      return `<div class="row sh-tools" role="group" aria-label="Рисование">
        <button data-act="pen" class="${staff?'sh-red':''}" aria-pressed="${tool==='pen'}">${staff?'Красная ручка':'Ручка'}</button>
        <button data-act="erase" aria-pressed="${tool==='erase'}" title="Удалить линию целиком">Ластик</button>
        <button data-act="undo" ${history().length?'':'disabled'}>Отменить</button>
        <button data-act="clear" ${p[layer]?.length?'':'disabled'}>Очистить</button></div>`;
    }
    function notebook() {
      const p=current(), t=tasks[index];
      const pageTabs=tasks.map((task,i)=>`<button data-i="${i}" aria-pressed="${index===i}"
        aria-label="Задание ${i+1}. ${task.title}">№${i+1}</button>`).join('');
      const legend=staff?'Красным — замечания. Изменяются только пометки.':
        pupil?'Синим — решение, красным — пометки преподавателя.':'Лист доступен для чтения.';
      return `<div class="row">${staff?'<button data-act="grid">Все листы</button>':''}
        <strong>${esc(people.find(s=>s.id===sid).name)}</strong>
        <div class="sh-tabs">${pageTabs}</div><span data-status>${status(p)}</span><span data-wait>${wait(p)}</span>
      </div>
      <div class="sh-main"><div>
        <div class="sh-prompt"><b>${t.title}</b><p>${t.text}</p></div>
        ${tools(p)}${paper(index,p,staff||pupil)}
        <div class="row"><small>${legend}</small>
        ${staff||pupil?'<small data-note>Сохранено</small><button data-retry data-act="retry" hidden>Повторить</button>':''}</div>
      </div><aside data-panel>${panel(p)}</aside></div>`;
    }
    function render(focus) {
      if (closed) return;
      if (!people.length) {root.textContent='Нет доступных листов.';return;}
      const live=showing && shared();
      // Pin a projector to one group. Withdrawal or replacement may not expose
      // a named sheet or switch an open projector to a different class.
      if (showing && live?.group!==showing) showing=staff?ended:null;
      if (showing===ended) {
        root.innerHTML='<div class="sh-wrap stack"><strong>Показ завершён</strong><button data-act="back">Вернуться к листам</button></div>';
        $('[data-act="back"]').focus();
        return;
      }
      const board=preview || (showing && live);
      const content=board ? presentation(board) : '<div data-banner>'+banner()+'</div>'+(sid?notebook():gridView());
      root.innerHTML='<div class="sh-wrap stack">'+content+'</div>';
      if (sid && !board && (pupil||staff)) {
        indicator();
        if (tool==='erase') changeTool(tool);
      }
      if (focus) $(focus)?.focus();
    }
    function paint(p) {
      if (drag?.tool==='erase') p={...p,[layer]:(p[layer]||[]).filter(s=>!drag.ids.has(s.id))};
      $('[data-ink]').innerHTML=paths(p.ink,'#154cac');
      $('[data-red]').innerHTML=paths(p.red,'#c72135');
    }
    function refresh(remote=false) {
      if (closed || !people.length || preview || showing===ended) return;
      if (showing) {render();return;}
      if (remote && lastBanner!==shared()?.group) $('[data-banner]').innerHTML=banner();
      if (!sid) {updateGrid();return;}
      const p=current();
      paint(p);
      $('[data-status]').innerHTML=status(p);
      $('[data-wait]').innerHTML=wait(p);
      updatePanel(p);
    }

    function input(e) {
      if (!pupil || e.target.id!=='sh-value' || current().done) return;
      const answer=e.target.value;
      notice='';
      save(p=>p.done?p:{...p,answer});
    }
    function submit(e) {
      e.preventDefault();
      if (!pupil || submitting || current().done) return;
      const field=$('#sh-value'), answer=field.value, t=tasks[index];
      if (!numeric.test(answer.trim())) {
        notice='Введите число без единиц измерения.';
        $('[data-feedback]').textContent=notice;
        field.focus();
        return;
      }
      const id=api.uid(), at=Date.now(), ok=Number(answer.trim().replace(',','.'))===t.value;
      notice='';
      submitting=true;
      const event=eventFor(index,{id,ok});
      save(p=>p.done || p.tries?.some(a=>a.id===id) ? p : {
        ...p,answer,tries:[...(p.tries||[]),{answer,id,at,ok}],done:ok?at:null
      },event);
      updatePanel(current());
      return pending;
    }

    function editInk(delta, undo=false) {
      const stack=history();
      if (!undo) {
        const order=delta.remove.length ? current()[layer].map(s=>s.id) : null;
        stack.push({add:delta.remove,remove:delta.add,order});
        if (stack.length>60) stack.shift();
      }
      save(p=>({...p,[layer]:applyInk(p[layer],delta)}));
      refresh();
    }
    function changeTool(value) {
      tool=value;
      for (const key of ['pen','erase']) $('[data-act="'+key+'"]').setAttribute('aria-pressed',String(key===tool));
      $('[data-draw]').classList.toggle('sh-eraser',tool==='erase');
    }
    async function publish(board) {
      if (!teacher || (board && (!knownGroup(board.group) || board.group!==groupOf(sid)))) return;
      publishing=true;
      try {
        await api.update('public',old=>({...old,board}));
        showing=board?.group || (showing||preview ? ended : null);
        preview=null;
        render(board?'[data-act="stop"]':sid?'[data-i="'+index+'"]':'.sh-thumb');
      } catch {
        if (!closed) api.toast(board?'Не удалось опубликовать снимок. Повторите показ.':'Не удалось завершить показ. Повторите действие.');
      } finally {publishing=false;}
    }
    async function click(e) {
      const b=e.target.closest('button');
      if (!b || publishing || drag || b.disabled) return;
      const a=b.dataset.act;
      if (a==='retry') {
        if (writing) await pending;
        if (closed) return;
        for (const event of undelivered.values()) jobs.push({committed:true,accepted:true,replay:true,event});
        undelivered.clear();
        if (jobs.length) pending=drain();
        return;
      }
      if (a==='publish' && teacher && preview) return publish(preview);
      if (a==='stop' && teacher) return publish(null);
      if (sid && !showing && !preview && (pupil||staff)) {
        if (a==='help') {
          const before=current().help, next=pupil&&!before?Date.now():null;
          save(p=>p.help===before?{...p,help:next}:p);
          updatePanel(current());
          return;
        }
        if (a==='pen'||a==='erase') return changeTool(a);
        if (a==='undo') {
          const undo=history().pop();
          if (undo) editInk(undo,true);
          return;
        }
        if (a==='clear') {
          const remove=current()[layer]||[];
          if (remove.length && window.confirm(staff?'Удалить все красные пометки на листе?':'Удалить все синие линии на листе?')) {
            editInk({add:[],remove});
          }
          return;
        }
      }
      if (!a && b.dataset.i==null) return;
      if (jobs.length) {
        await pending;
        if (closed || jobs.length) {
          if (!closed) $('[data-retry]')?.focus();
          return;
        }
      }
      let focus;
      if (b.dataset.i!=null) {
        const n=Number(b.dataset.i);
        if (!valid(n)) return;
        if (staff && b.dataset.open) {
          const j=people.findIndex(s=>s.id===b.dataset.open);
          if (j<0) return;
          sid=people[j].id;
          returnTarget='[data-row="'+j+'"] '+(b.classList?.contains('sh-thumb')?'.sh-thumb':'.sh-tabs [data-i="'+n+'"]');
          focus='[data-act="grid"]';
        } else focus='[data-i="'+n+'"]';
        index=n;
        notice='';tool='pen';
        render(focus);
        visit();
        return;
      }
      if (a==='grid' && staff) {sid=null;focus=returnTarget||'.sh-thumb';}
      else if (a==='back') {
        focus=preview?'[data-act="preview"]':shared()?'[data-act="board"]':sid?'[data-i="'+index+'"]':'.sh-thumb';
        preview=null;showing=null;
      }
      else if (a==='board') {
        const board=shared();
        if (!board) return;
        showing=board.group;focus='[data-act="back"]';
      }
      else if (a==='preview' && teacher && sid) {
        const group=groupOf(sid);
        if (!knownGroup(group)) {api.toast('Не удалось определить группу ученика. Показ недоступен.');return;}
        preview=snapshot(group,index,current());focus='[data-act="back"]';
      }
      else return;
      render(focus);
    }

    function sample(e) {
      const {left,top,width,height}=drag.rect;
      if (!width || !height) return;
      const x=Math.round((e.clientX-left)*720/width), y=Math.round((e.clientY-top)*520/height);
      if (x<0||x>720||y<0||y>520 || !Number.isFinite(x+y)) return;
      const last=drag.p.at(-1);
      if (last && Math.hypot(last[0]-x,last[1]-y)<2) return;
      drag.p.push([x,y]);
      if (drag.tool==='erase') {
        const [u,v]=last||[x,y];
        const steps=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/8));
        for (let k=1;k<=steps;k++) {
          for (const s of drag.base) {
            if (!drag.ids.has(s.id) && hit(s.p,u+(x-u)*k/steps,v+(y-v)*k/steps)) drag.ids.add(s.id);
          }
        }
      }
    }
    function move(e) {
      if (!drag || drag.id!==e.pointerId) return;
      const size=drag.ids.size;
      for (const point of e.getCoalescedEvents?.()||[]) sample(point);
      sample(e);
      if (drag.tool==='erase') {
        if (drag.ids.size!==size) paint(current());
      } else if (drag.p.length) $('[data-preview]').innerHTML=paths([drag],color);
    }
    function down(e) {
      const svg=e.target.closest('[data-draw]');
      if (!svg || drag || e.button!==0 || !(pupil||staff)) return;
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      drag={tool,rect:svg.getBoundingClientRect(),id:e.pointerId,p:[],ids:new Set(),base:current()[layer]||[]};
      move(e);
    }
    function up(e) {
      if (!drag || e.pointerId!==drag.id) return;
      if (e.type==='pointerup') sample(e);
      const {ids,p,base,tool:mode}=drag;
      drag=null;
      $('[data-preview]').replaceChildren();
      if (mode==='pen' && p.length) editInk({add:[{id:api.uid(),p}],remove:[]});
      if (mode==='erase' && ids.size) editInk({add:[],remove:base.filter(s=>ids.has(s.id))});
    }
    function tick() {
      root.querySelectorAll('[data-start]').forEach(el=>{
        if (!el.dataset.end) el.textContent=time(Date.now()-Number(el.dataset.start));
      });
    }

    render();
    recoverResults();
    visit();
    const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up,input,submit,click};
    for (const [name,fn] of Object.entries(handlers)) root.addEventListener(name,fn);
    const off=api.watch(()=>refresh(true));
    const timer=setInterval(tick,1000);
    return ()=>{
      closed=true;
      off();
      clearInterval(timer);
      for (const [name,fn] of Object.entries(handlers)) root.removeEventListener(name,fn);
    };
  }
  DD.register('sheets',{mount});
})();
