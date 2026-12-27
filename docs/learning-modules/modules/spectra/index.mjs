// Model energies are integer tenths of an eV.
const cases = [
  { top: 40, fixed: 10, start: 20, step: 5, laser: 40 },
  { top: 70, fixed: 20, start: 30, step: 10, laser: 40 }
];

function ev(ticks) {
  return String(ticks / 10);
}

export function parseEnergy(raw) {
  const match = typeof raw === 'string' && /^(?:(\d{1,2})(?:[.,](\d)0*)?|[.,](\d)0*)$/.exec(raw.trim());
  return match ? Number(match[1] || 0) * 10 + Number(match[2] || match[3] || 0) : null;
}

export function lines(top, middle) {
  if (!Number.isSafeInteger(top) || !Number.isSafeInteger(middle) || middle <= 0 || middle >= top) {
    throw new RangeError('The middle level must lie strictly between ground and top.');
  }
  return [...new Set([middle, top - middle, top])].sort((a, b) => a - b);
}

function list(values) {
  return values.map(ev).join(', ') + ' eV';
}

export function startCase(id = 0) {
  if (id !== 0 && id !== 1) throw new RangeError('Unknown case');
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
  if (m === fixed) return retry(state, 'That copies A’s levels. Keep the lines but change the middle level.');
  const a = lines(top, fixed);
  const b = lines(top, m);
  if (b.length < a.length) {
    return retry(state, 'Both short drops release ' + ev(m) + ' eV. They overlap in one line. Try unequal gaps.');
  }
  const missing = a.filter(x => !b.includes(x));
  if (missing.length) {
    return retry(state, 'Only the full drop matches. B still needs lines at ' + list(missing) + '. Compare the two shorter drops.');
  }
  return { ...state, stage: 'probe', outcome: 'ok', note: 'Same lines, different levels. The two shorter drops exchanged energies.', shot: null };
}

export function fire(state, raw, prediction) {
  if (state.stage !== 'probe') return state;
  const { top, fixed, laser } = cases[state.id];
  if (typeof raw !== 'string' || !raw.trim()) return retry(state, 'Enter a photon energy before firing.');
  const energy = parseEnergy(raw);
  if (energy === null) return retry(state, 'Use a number in eV with at most one decimal place, such as 0.5 or 0,5.');
  if (energy <= 0 || energy > laser) return retry(state, 'The laser range is 0.1 to ' + ev(laser) + ' eV.');
  if (!['a', 'b', 'both', 'neither'].includes(prediction)) return retry(state, 'Predict which atoms can absorb this photon first.');
  const a = energy === fixed || energy === top;
  const b = energy === state.middle || energy === top;
  const shot = { energy, a, b };
  if (a && b) return retry(state, 'Both atoms can reach the same top level from 0 eV. Choose a photon that only one can absorb.', shot);
  if (!a && !b) return retry(state, 'Neither atom has a level that far above ground. Choose a gap starting at 0 eV.', shot);
  if (prediction !== (a ? 'a' : 'b')) {
    return retry(state, 'This photon separates the atoms, but the prediction missed. Trace the upward jump from 0 eV and try again.', shot);
  }
  return { ...state, stage: 'done', outcome: 'ok', shot,
    note: 'Only ' + (a ? 'A' : 'B') + ' can jump from 0 to ' + ev(energy) + ' eV. In ' + (a ? 'B' : 'A') +
      ', that emission line comes from the top dropping to the middle. Its reverse needs an atom already in the middle.' };
}

export function startTransfer() {
  return { stage: 'infer', note: '', outcome: '' };
}

export function infer(state, first, second) {
  if (state.stage !== 'infer') return state;
  const pair = [first, second].map(parseEnergy);
  if (pair.includes(null)) return retry(state, 'Enter two energies in eV. Use a point or comma for decimals.');
  if (pair.some(x => x <= 0 || x >= 80)) return retry(state, 'Each middle level must be above 0 and below 8 eV.');
  if (pair[0] === pair[1]) return retry(state, 'Give two distinct models. Try exchanging the adjacent gaps.');
  if (pair.some(x => lines(80, x).join() !== '15,65,80')) {
    return retry(state, 'For each candidate m, check both drops, m − 0 and 8 − m. Both must appear in the spectrum.');
  }
  return { stage: 'identify', outcome: 'ok', note: 'Both models fit. Each also absorbs 8 eV from ground, so that extra clue cannot separate them.' };
}

export function identify(state, choice) {
  if (state.stage !== 'identify') return state;
  if (choice === 'low') return { stage: 'done', outcome: 'ok',
    note: 'The middle is 1.5 eV. Absorption from there needs 8 − 1.5 = 6.5 eV. From a 6.5 eV middle it would need only 1.5 eV.' };
  if (choice === 'high') return retry(state, '6.5 eV is the jump size. The atom starts above ground. Subtract the jump from 8 eV.');
  if (choice === 'either') return retry(state, 'The starting level changed. Compare the gaps from each possible middle to the top.');
  return retry(state, 'Choose which middle level fits the new measurement.');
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
  svg.setAttribute('aria-label', 'Levels ' + list([0, mid, top]) +
    (shot ? (absorbs ? '. Photon absorbed.' : '. Photon passes.') : '. All downward transitions shown.'));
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
    ' · ' + ev(top) + ' − 0 = ' + ev(top) + ' eV';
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
  return `<section class="sp-layout" aria-label="Case ${id + 1}" hidden>
    <div class="sp-instrument">
      <div class="sp-strip">Energy levels <span>eV</span></div>
      <div class="sp-atoms">${atomPanel('a', 'Locked')}${atomPanel('b', 'Adjustable')}</div>
      <div class="sp-strip">Emission lines <span>Photon energy · eV</span></div>
      <div class="sp-plot">
        <div aria-hidden="true"><b class="sp-a">A</b><b class="sp-b">B</b></div>
        <svg height="92" width="100%" aria-hidden="true"></svg>
      </div>
      <div class="sp-readout"><span class="sp-a"></span><span class="sp-b"></span></div>
      <label class="sp-switch"><input type="checkbox"> Show which drops made the lines</label>
      <div class="sp-drops" hidden><div class="sp-a"></div><div class="sp-b"></div></div>
    </div>
    <div class="sp-task">
      <div data-forge>
        <div class="sp-kicker">01 / Emission</div>
        <h3>Forge a twin</h3>
        <p>Match A’s line positions with a different middle level in B. Drag the gold level or use the slider.</p>
        <label class="sp-tuning">
          <span>B’s middle level <strong></strong></span>
          <input type="range" min="${ev(step)}" max="${ev(top - step)}" step="${ev(step)}">
        </label>
        <button type="button" class="primary" data-lock>Check &amp; lock twin</button>
      </div>
      <form data-probe hidden>
        <div class="sp-kicker">02 / Absorption</div>
        <h3>Tell them apart</h3>
        <p>Both atoms start at 0 eV. Send the same photon energy to each. Choose one that only one atom can absorb.</p>
        <label>Photon energy (0.1–${ev(laser)} eV)
          <input type="text" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="Enter eV">
        </label>
        <label>Which can absorb it?
          <select><option value="">Predict first</option><option value="a">A only</option>
            <option value="b">B only</option><option value="both">Both</option><option value="neither">Neither</option></select>
        </label>
        <button class="primary" type="submit">Fire probe</button>
      </form>
      <div data-finish hidden><div class="sp-kicker">Case ${id + 1} complete</div><h3>Twins identified</h3></div>
      <div class="sp-feedback" role="status" aria-atomic="true"></div>
      <button type="button" data-next class="primary" hidden></button>
      <button type="button" data-reset>Reset case</button>
    </div>
  </section>`;
}

function feedback(area, state) {
  const box = area.querySelector('.sp-feedback');
  box.dataset.outcome = state.outcome;
  const shot = state.shot;
  const reading = shot ? ev(shot.energy) + ' eV · A ' + (shot.a ? 'absorbs' : 'passes') +
    ' · B ' + (shot.b ? 'absorbs' : 'passes') + '. ' : '';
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
    get('.sp-b [data-name]').textContent = editing ? 'Adjustable' : 'Locked';
    for (const key of ['a', 'b']) {
      get('.sp-' + key + ' [data-result]').textContent = shot ? (shot[key] ? 'Absorbs' : 'Passes through') : '';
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
    slider.value = ev(middle);
    slider.setAttribute('aria-valuetext', ev(middle) + ' eV. B emits at ' + list(candidate));
    get('.sp-tuning strong').textContent = ev(middle) + ' eV';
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
  return `<section class="sp-layout" aria-label="Transfer" hidden>
    <div class="sp-instrument sp-mystery">
      <div class="sp-strip">Unknown atom <span>Three levels</span></div>
      <svg viewBox="0 0 280 160" role="img" aria-label="Ground 0 eV, unknown middle, top 8 eV.">
        <path d="M56 18H262M56 142H262" stroke="currentColor" stroke-width="2"/>
        <rect x="56" y="33" width="206" height="94" rx="8" stroke="currentColor" stroke-dasharray="3 5" fill="#192d41"/>
        <text x="159" y="85" text-anchor="middle" font-size="16">Middle unknown</text>
        <text x="5" y="23">8 eV</text><text x="5" y="147">0 eV</text>
      </svg>
      <div class="sp-strip">Emission lines <span>Photon energy · eV</span></div>
      <svg class="sp-unknown" width="100%" height="92" aria-hidden="true"></svg>
      <strong>1.5, 6.5, 8 eV</strong>
      <p>Extra clue · Ground-state atoms absorb 8 eV.</p>
    </div>
    <div class="sp-task">
      <div class="sp-kicker">Transfer / Blind sample</div>
      <form data-infer>
        <h3>Recover both models</h3>
        <p>Which two middle levels fit all the evidence? Enter one per model, in either order.</p>
        <div class="sp-pair">
          <label>Model 1 (eV)<input type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>
          <label>Model 2 (eV)<input type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>
        </div>
        <button type="submit" class="primary">Check models</button>
      </form>
      <form data-identify hidden>
        <h3>Change the starting level</h3>
        <p>Prepare the atom on its <strong>middle level</strong>. It absorbs a 6.5 eV photon and reaches the top.</p>
        <label>Which middle level fits?
          <select><option value="">Choose a model</option><option value="low">1.5 eV</option>
            <option value="high">6.5 eV</option><option value="either">Either still fits</option></select>
        </label>
        <button type="submit" class="primary">Check inference</button>
      </form>
      <h3 data-finish hidden>Sample identified</h3>
      <div class="sp-feedback" role="status" aria-atomic="true"></div>
      <button type="button" data-reset>Reset transfer</button>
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
    <div class="sp-nav" role="group" aria-label="Experiments">
      <button type="button">Case 1</button><button type="button">Case 2</button><button type="button">Transfer</button>
      <span></span>
    </div>
    ${bench(0)}${bench(1)}${transferPanel()}
    <p class="sp-foot"><strong>Ideal toy model</strong> · All downward transitions occur across the sample.
    A photon carries the exact level difference. Absorption requires an upward gap of that energy from the prepared level.
    Lines mark energies only. Colours identify samples. Intensities and real selection rules are outside this model.</p>
  </div>`;
  const tabs = [...root.querySelectorAll('.sp-nav button')];
  const panels = [...root.querySelectorAll('.sp-layout')];
  const complete = [false, false, false];
  const labels = ['Case 1', 'Case 2', 'Transfer'];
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
    tabs[index].setAttribute('aria-label', labels[index] + (done ? ', complete' : ''));
    root.querySelector('.sp-nav span').textContent = complete.filter(Boolean).length + ' / 3 complete';
    panels.slice(0, 2).forEach((panel, i) => {
      const next = panel.querySelector('[data-next]');
      const destination = complete[1 - i] ? 2 : 1 - i;
      next.dataset.destination = String(destination);
      next.textContent = 'Open ' + labels[destination] + ' →';
    });
  }
  tabs.forEach((button, i) => on(button, 'click', () => navigate(i)));
  cases.forEach((_, i) => connectBench(panels[i], i, on, navigate, progress));
  connectTransfer(panels[2], on, progress);
  progress(0, false);
  navigate(0, false);
}
