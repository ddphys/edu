// Model energies are integer tenths of an eV.
const cases = [
  { top: 40, fixed: 10, start: 20, step: 5, laser: 40 },
  { top: 70, fixed: 20, start: 30, step: 10, laser: 40 }
];

function ev(ticks) {
  return String(ticks / 10).replace('.', ',');
}

export function parseEnergy(raw) {
  const match = typeof raw === 'string' && /^(?:(\d{1,2})(?:[.,](\d)0*)?|[.,](\d)0*)$/.exec(raw.trim());
  return match ? Number(match[1] || 0) * 10 + Number(match[2] || match[3] || 0) : null;
}

export function lines(top, middle) {
  if (!Number.isSafeInteger(top) || !Number.isSafeInteger(middle) || middle <= 0 || middle >= top) {
    throw new RangeError('Средний уровень должен быть строго между основным и верхним.');
  }
  return [...new Set([middle, top - middle, top])].sort((a, b) => a - b);
}

function list(values) {
  return values.map(ev).join(' · ') + ' эВ';
}

export function startCase(id = 0) {
  if (id !== 0 && id !== 1) throw new RangeError('Неизвестный опыт');
  return { id, middle: cases[id].start, stage: 'forge', note: '', outcome: '', shot: null };
}

function retry(state, note, shot = null) {
  return { ...state, outcome: 'retry', note, shot };
}

export function moveLevel(state, value) {
  const { top, step } = cases[state.id];
  if (state.stage !== 'forge' || !Number.isInteger(value) || value <= 0 || value >= top ||
      value % step || value === state.middle) return state;
  return { ...state, middle: value, note: '', outcome: '' };
}

export function lockTwin(state) {
  if (state.stage !== 'forge') return state;
  const { top, fixed } = cases[state.id];
  const m = state.middle;
  if (m === fixed) return retry(state, 'Получилась копия уровней A. Сохрани линии спектра, но измени средний уровень.');
  const a = lines(top, fixed);
  const b = lines(top, m);
  if (b.length < a.length) {
    return retry(state, 'При обоих переходах между соседними уровнями выделяется по ' + ev(m) + ' эВ. Линии сливаются в одну. Попробуй разные интервалы.');
  }
  const missing = a.filter(x => !b.includes(x));
  if (missing.length) {
    return retry(state, 'Совпал только переход с верхнего уровня на основной. У B ещё нужны линии с энергиями ' + list(missing) + '. Сравни переходы между соседними уровнями.');
  }
  return { ...state, stage: 'probe', outcome: 'ok', note: 'Линии одинаковые, а уровни разные. Энергии переходов между соседними уровнями поменялись местами.', shot: null };
}

export function fire(state, raw, prediction) {
  if (state.stage !== 'probe') return state;
  const { top, fixed, laser } = cases[state.id];
  if (typeof raw !== 'string' || !raw.trim()) return retry(state, 'Сначала введи энергию фотона.');
  const energy = parseEnergy(raw);
  if (energy === null) return retry(state, 'Введи энергию в эВ с точностью до десятых, например 0.5 или 0,5.');
  if (energy <= 0 || energy > laser) return retry(state, 'Диапазон лазера — от 0,1 до ' + ev(laser) + ' эВ.');
  if (!['a', 'b', 'both', 'neither'].includes(prediction)) return retry(state, 'Сначала предскажи, какие атомы смогут поглотить фотон.');
  const a = energy === fixed || energy === top;
  const b = energy === state.middle || energy === top;
  const shot = { energy, a, b };
  if (a && b) return retry(state, 'Оба атома могут перейти с 0 эВ на один и тот же верхний уровень. Выбери фотон, который поглотит только один из них.', shot);
  if (!a && !b) return retry(state, 'Ни у одного атома нет уровня на таком расстоянии от основного. Выбери переход с 0 эВ.', shot);
  if (prediction !== (a ? 'a' : 'b')) {
    return retry(state, 'Этот фотон позволяет различить атомы, но прогноз неверен. Проследи переход вверх с 0 эВ и попробуй ещё раз.', shot);
  }
  return { ...state, stage: 'done', outcome: 'ok', shot,
    note: 'Только атом ' + (a ? 'A' : 'B') + ' может перейти с 0 на ' + ev(energy) + ' эВ. У атома ' + (a ? 'B' : 'A') +
      ' эта линия возникает при переходе с верхнего уровня на средний. Для обратного перехода атом уже должен быть на среднем уровне.' };
}

export function startTransfer() {
  return { stage: 'infer', note: '', outcome: '' };
}

export function infer(state, first, second) {
  if (state.stage !== 'infer') return state;
  const pair = [first, second].map(parseEnergy);
  if (pair.includes(null)) return retry(state, 'Введи две энергии в эВ. Дробную часть отдели точкой или запятой.');
  if (pair.some(x => x <= 0 || x >= 80)) return retry(state, 'Каждый средний уровень должен быть выше 0 и ниже 8 эВ.');
  if (pair[0] === pair[1]) return retry(state, 'Нужны две разные модели. Попробуй поменять местами интервалы между соседними уровнями.');
  if (pair.some(x => lines(80, x).join() !== '15,65,80')) {
    return retry(state, 'Для каждого варианта m проверь обе разности энергий, m − 0 и 8 − m. Обе должны быть в спектре.');
  }
  return { stage: 'identify', outcome: 'ok', note: 'Подходят обе модели. В каждой атом с основного уровня поглощает фотон с энергией 8 эВ, поэтому эта подсказка не помогает их различить.' };
}

export function identify(state, choice) {
  if (state.stage !== 'identify') return state;
  if (choice === 'low') return { stage: 'done', outcome: 'ok',
    note: 'Средний уровень — 1,5 эВ. Для перехода с него вверх нужно 8 − 1,5 = 6,5 эВ. Со среднего уровня 6,5 эВ понадобилось бы всего 1,5 эВ.' };
  if (choice === 'high') return retry(state, '6,5 эВ — энергия перехода. Атом уже находится выше основного уровня. Вычти энергию перехода из 8 эВ.');
  if (choice === 'either') return retry(state, 'Начальный уровень изменился. Сравни расстояния от каждого возможного среднего уровня до верхнего.');
  return retry(state, 'Выбери средний уровень, который согласуется с новым измерением.');
}

function levelY(value, top) {
  return 178 - 160 * value / top;
}

function drawAtom(svg, top, mid, adjustable, shot, absorbs) {
  const y = levelY(mid, top);
  const levels = [0, mid, top].map((e, i) => {
    const row = levelY(e, top);
    return `<g transform="translate(0 ${row})">
      <text x="26" y="4.5" text-anchor="end">${ev(e)}</text>
      <path d="M33 0H142" stroke="currentColor" stroke-width="${i === 1 ? 3 : 2}"/>
      ${adjustable && i === 1 ? `<rect x="28" y="-10" width="120" height="20" rx="8" fill="currentColor" opacity=".14"/>
        <rect x="116" y="-10" width="28" height="20" rx="6" fill="currentColor"/>
        <path d="M125 -2l5 -4 5 4M125 2l5 4 5 -4" fill="none" stroke="#142030" stroke-width="1.8"/>` : ''}
    </g>`;
  }).join('');
  const drops = [[51, 18, y], [78, y, 178], [104, 18, 178]].map(([x, from, to]) =>
    `<path d="M${x} ${from + 4}V${to - 5}m-4 -5 4 5 4 -5" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".8"/>`
  ).join('');
  let rays = drops;
  if (shot) {
    const end = levelY(shot.energy, top);
    rays = `<path d="M82 176V${end}" stroke="white" stroke-width="2" ${absorbs ? '' : 'stroke-dasharray="4 4"'}/>
       <path transform="translate(82 ${end})" d="${absorbs ? 'M-6 10L0 2 6 10' : 'M-5 -5L5 5M-5 5L5 -5'}" fill="none" stroke="white" stroke-width="2.5"/>`;
  }
  svg.innerHTML = levels + rays;
  svg.setAttribute('aria-label', 'Уровни ' + list([0, mid, top]) +
    (shot ? (absorbs ? '. Фотон поглощён.' : '. Фотон проходит насквозь.') : '. Показаны все переходы вниз.'));
}

// Separate lanes share one photon-energy axis. Line width carries no physical data.
function drawSpectrum(svg, top, rows) {
  const x = e => (5 + 90 * e / top) + '%';
  const ticks = Array.from({ length: top / 10 + 1 }, (_, n) =>
    `<line x1="${x(n * 10)}" x2="${x(n * 10)}" y1="0" y2="68" stroke="#34445a"/>
     <text x="${x(n * 10)}" y="85" text-anchor="middle">${n}</text>`).join('');
  const bands = rows.map((row, i) =>
    `<g class="sp-${i === 0 ? 'a' : 'b'}" transform="translate(0 ${i * 34})">
      <rect x="1%" y="1" width="98%" height="27" rx="4" fill="#060d19" opacity=".7"/>
      ${row.map(e => [14, 7, 2.5].map((w, j) =>
        `<line x1="${x(e)}" x2="${x(e)}" y1="2" y2="27" stroke="currentColor" stroke-width="${w}" opacity="${[.1, .25, 1][j]}"/>`
      ).join('')).join('')}</g>`
  ).join('');
  svg.innerHTML = ticks + bands;
}

function traceText(top, m) {
  return ev(top) + ' − ' + ev(m) + ' = ' + ev(top - m) + ' · ' + ev(m) + ' − 0 = ' + ev(m) +
    ' · ' + ev(top) + ' − 0 = ' + ev(top) + ' эВ';
}

function atomPanel(letter, caption) {
  return `<div class="sp-${letter}">
    <div class="sp-label"><b>${letter.toUpperCase()}</b> <span data-name>${caption}</span></div>
    <svg viewBox="0 0 150 196" role="img"></svg>
    <strong data-result></strong>
  </div>`;
}

function bench(id) {
  const { top, step, laser } = cases[id];
  return `<section class="sp-layout" aria-label="Опыт ${id + 1}" hidden>
    <div class="sp-instrument">
      <div class="sp-strip">Уровни энергии <span>эВ</span></div>
      <div class="sp-atoms">${atomPanel('a', 'Закреплён')}${atomPanel('b', 'Настраивается')}</div>
      <div class="sp-strip">Линии излучения <span>Энергия фотона · эВ</span></div>
      <div class="sp-plot">
        <div aria-hidden="true"><b class="sp-a">A</b><b class="sp-b">B</b></div>
        <svg height="92" width="100%" aria-hidden="true"></svg>
      </div>
      <div class="sp-readout"><span class="sp-a"></span><span class="sp-b"></span></div>
      <label class="sp-switch"><input type="checkbox"> Показать, какие переходы дают эти линии</label>
      <div class="sp-drops" hidden><div class="sp-a"></div><div class="sp-b"></div></div>
    </div>
    <div class="sp-task">
      <div data-forge>
        <div class="sp-kicker">01 / Излучение</div>
        <h3>Создай двойника</h3>
        <p>Добейся, чтобы у B линии совпали с линиями A, но средний уровень отличался. Перетащи золотую линию или передвинь ползунок.</p>
        <label class="sp-tuning">
          <span>Средний уровень B <strong></strong></span>
          <input type="range" min="${step / 10}" max="${(top - step) / 10}" step="${step / 10}">
        </label>
        <button type="button" class="primary" data-lock>Проверить и закрепить</button>
      </div>
      <form data-probe hidden>
        <div class="sp-kicker">02 / Поглощение</div>
        <h3>Различи атомы</h3>
        <p>Начальная энергия обоих атомов — 0 эВ. Направь на них фотоны одинаковой энергии. Подбери энергию так, чтобы фотон поглотил только один атом.</p>
        <label>Энергия фотона (0,1–${ev(laser)} эВ)
          <input type="text" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="Введи энергию в эВ">
        </label>
        <label>Кто поглотит фотон?
          <select><option value="">Сначала дай прогноз</option><option value="a">Только A</option>
            <option value="b">Только B</option><option value="both">Оба</option><option value="neither">Ни один</option></select>
        </label>
        <button class="primary" type="submit">Направить фотоны</button>
      </form>
      <div data-finish hidden><div class="sp-kicker">Опыт ${id + 1} завершён</div><h3>Двойники опознаны</h3></div>
      <div class="sp-feedback" role="status" aria-atomic="true"></div>
      <button type="button" data-next class="primary" hidden></button>
      <button type="button" data-reset>Повторить опыт</button>
    </div>
  </section>`;
}

function feedback(area, state) {
  const box = area.querySelector('.sp-feedback');
  box.dataset.outcome = state.outcome;
  const shot = state.shot;
  const reading = shot ? ev(shot.energy) + ' эВ · A ' + (shot.a ? 'поглощает' : 'пропускает') +
    ' · B ' + (shot.b ? 'поглощает' : 'пропускает') + '. ' : '';
  box.textContent = reading + state.note;
}

function connectBench(area, id, on, navigate, progress) {
  const { top, fixed, step } = cases[id];
  const get = selector => area.querySelector(selector);
  const a = get('.sp-atoms .sp-a svg');
  const b = get('.sp-atoms .sp-b svg');
  const slider = get('input[type="range"]');
  const trace = get('input[type="checkbox"]');
  const probe = get('[data-probe]');
  const energy = get('input[type="text"]');
  const prediction = get('select');
  const next = get('[data-next]');
  const reference = lines(top, fixed);
  let state = startCase(id);
  let pointer = null;

  function display() {
    const { middle, stage, shot } = state;
    const editing = stage === 'forge';
    const candidate = lines(top, middle);
    drawAtom(a, top, fixed, false, shot, shot?.a);
    drawAtom(b, top, middle, editing, shot, shot?.b);
    b.classList.toggle('sp-movable', editing);
    get('.sp-b [data-name]').textContent = editing ? 'Настраивается' : 'Закреплён';
    for (const key of ['a', 'b']) {
      get('.sp-' + key + ' [data-result]').textContent = shot ? (shot[key] ? 'Поглощает' : 'Пропускает') : '';
    }
    drawSpectrum(get('.sp-plot svg'), top, [reference, candidate]);
    get('.sp-readout .sp-a').textContent = 'A  ' + list(reference);
    get('.sp-readout .sp-b').textContent = 'B  ' + list(candidate);
    get('.sp-drops .sp-a').textContent = 'A  ' + traceText(top, fixed);
    get('.sp-drops .sp-b').textContent = 'B  ' + traceText(top, middle);
    get('.sp-drops').hidden = !trace.checked;
    get('[data-forge]').hidden = !editing;
    probe.hidden = stage !== 'probe';
    get('[data-finish]').hidden = stage !== 'done';
    next.hidden = stage !== 'done';
    slider.value = String(middle / 10);
    slider.setAttribute('aria-valuetext', ev(middle) + ' эВ. Энергии излучения B — ' + list(candidate));
    get('.sp-tuning strong').textContent = ev(middle) + ' эВ';
    feedback(area, state);
  }

  function adjust(value) {
    const updated = moveLevel(state, value);
    if (updated !== state) {
      state = updated;
      display();
    }
  }

  function drag(event) {
    if (event.pointerId !== pointer) return;
    const rect = b.getBoundingClientRect();
    const y = (event.clientY - rect.top) * 196 / rect.height;
    const e = Math.round((178 - y) * top / (160 * step)) * step;
    adjust(Math.min(top - step, Math.max(step, e)));
  }

  on(b, 'pointerdown', event => {
    if (event.button !== 0 || state.stage !== 'forge' || pointer !== null) return;
    pointer = event.pointerId;
    b.setPointerCapture(pointer);
    drag(event);
  });
  on(b, 'pointermove', drag);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    on(b, type, event => {
      if (event.pointerId === pointer) pointer = null;
    });
  }
  on(slider, 'input', () => adjust(Math.round(Number(slider.value) * 10)));
  on(trace, 'change', () => { get('.sp-drops').hidden = !trace.checked; });
  on(get('[data-lock]'), 'click', () => {
    state = lockTwin(state);
    display();
    if (state.stage === 'probe') energy.focus();
  });
  on(probe, 'submit', event => {
    event.preventDefault();
    state = fire(state, energy.value, prediction.value);
    display();
    if (state.stage === 'done') {
      progress(id, true);
      next.focus();
    }
  });
  on(next, 'click', () => navigate(Number(next.dataset.destination)));
  on(get('[data-reset]'), 'click', () => {
    state = startCase(id);
    trace.checked = false;
    energy.value = '';
    prediction.value = '';
    progress(id, false);
    display();
    slider.focus();
  });
  display();
}

function transferPanel() {
  return `<section class="sp-layout" aria-label="Новый опыт" hidden>
    <div class="sp-instrument sp-mystery">
      <div class="sp-strip">Неизвестный атом <span>Три уровня</span></div>
      <svg viewBox="0 0 280 160" role="img" aria-label="Основной уровень 0 эВ, средний неизвестен, верхний 8 эВ.">
        <path d="M56 18H262M56 142H262" stroke="currentColor" stroke-width="2"/>
        <rect x="56" y="33" width="206" height="94" rx="8" stroke="currentColor" stroke-dasharray="3 5" fill="#192d41"/>
        <text x="159" y="85" text-anchor="middle" font-size="16">Средний уровень — ?</text>
        <text x="5" y="23">8 эВ</text><text x="5" y="147">0 эВ</text>
      </svg>
      <div class="sp-strip">Линии излучения <span>Энергия фотона · эВ</span></div>
      <svg class="sp-unknown" width="100%" height="92" aria-hidden="true"></svg>
      <strong>1,5 · 6,5 · 8 эВ</strong>
      <p>Подсказка · В основном состоянии атомы поглощают фотоны с энергией 8 эВ.</p>
    </div>
    <div class="sp-task">
      <div class="sp-kicker">Новый опыт / Неизвестный образец</div>
      <form data-infer>
        <h3>Восстанови обе модели</h3>
        <p>Какие два средних уровня согласуются со всеми данными? Введи по одному для каждой модели в любом порядке.</p>
        <div class="sp-pair">
          <label>Модель 1 (эВ)<input type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>
          <label>Модель 2 (эВ)<input type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>
        </div>
        <button type="submit" class="primary">Проверить модели</button>
      </form>
      <form data-identify hidden>
        <h3>Измени начальный уровень</h3>
        <p>Переведи атом на <strong>средний уровень</strong>. Он поглощает фотон с энергией 6,5 эВ и переходит на верхний уровень.</p>
        <label>Какой средний уровень подходит?
          <select><option value="">Выбери модель</option><option value="low">1,5 эВ</option>
            <option value="high">6,5 эВ</option><option value="either">Пока подходят оба</option></select>
        </label>
        <button type="submit" class="primary">Проверить вывод</button>
      </form>
      <h3 data-finish hidden>Образец опознан</h3>
      <div class="sp-feedback" role="status" aria-atomic="true"></div>
      <button type="button" data-reset>Начать опыт заново</button>
    </div>
  </section>`;
}

function connectTransfer(area, on, progress) {
  const get = selector => area.querySelector(selector);
  const first = get('[data-infer]');
  const second = get('[data-identify]');
  const [one, two] = first.querySelectorAll('input');
  const choice = get('select');
  const reset = get('[data-reset]');
  let state = startTransfer();
  drawSpectrum(get('.sp-unknown'), 80, [lines(80, 15)]);
  function display() {
    first.hidden = state.stage !== 'infer';
    second.hidden = state.stage !== 'identify';
    get('[data-finish]').hidden = state.stage !== 'done';
    feedback(area, state);
  }
  on(first, 'submit', event => {
    event.preventDefault();
    state = infer(state, one.value, two.value);
    display();
    if (state.stage === 'identify') choice.focus();
  });
  on(second, 'submit', event => {
    event.preventDefault();
    state = identify(state, choice.value);
    display();
    if (state.stage === 'done') {
      progress(2, true);
      reset.focus();
    }
  });
  on(reset, 'click', () => {
    state = startTransfer();
    one.value = two.value = choice.value = '';
    display();
    progress(2, false);
    one.focus();
  });
}

export async function mount(root, ctx) {
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: ctx.signal });
  root.innerHTML = `<div class="sp-wrap">
    <div class="sp-nav" role="group" aria-label="Опыты">
      <button type="button">Опыт 1</button><button type="button">Опыт 2</button><button type="button">Новый опыт</button>
      <span></span>
    </div>
    ${bench(0)}${bench(1)}${transferPanel()}
    <p class="sp-foot"><strong>Упрощённая модель</strong> · В образце происходят все возможные переходы вниз.
    Энергия фотона точно равна разности энергий уровней. Для поглощения нужен переход с начального уровня вверх на эту энергию.
    Линии показывают только энергии. Цветом обозначены образцы. Модель не учитывает интенсивности и реальные правила отбора.</p>
  </div>`;
  const tabs = [...root.querySelectorAll('.sp-nav button')];
  const panels = [...root.querySelectorAll('.sp-layout')];
  const complete = [false, false, false];
  const labels = ['Опыт 1', 'Опыт 2', 'Новый опыт'];
  function navigate(index, focus = true) {
    panels.forEach((panel, i) => {
      panel.hidden = i !== index;
      tabs[i].setAttribute('aria-pressed', String(i === index));
    });
    if (focus) tabs[index].focus();
  }
  function progress(index, done) {
    complete[index] = done;
    tabs[index].textContent = labels[index] + (done ? ' ✓' : '');
    tabs[index].setAttribute('aria-label', labels[index] + (done ? ', завершено' : ''));
    root.querySelector('.sp-nav span').textContent = complete.filter(Boolean).length + ' из 3 завершено';
    panels.slice(0, 2).forEach((panel, i) => {
      const next = panel.querySelector('[data-next]');
      const destination = complete[1 - i] ? 2 : 1 - i;
      next.dataset.destination = String(destination);
      next.textContent = 'Открыть · ' + labels[destination] + ' →';
    });
  }
  tabs.forEach((button, i) => on(button, 'click', () => navigate(i)));
  cases.forEach((_, i) => connectBench(panels[i], i, on, navigate, progress));
  connectTransfer(panels[2], on, progress);
  progress(0, false);
  navigate(0, false);
}
