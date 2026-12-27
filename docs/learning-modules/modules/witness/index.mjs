// A regular frame only records the remainder after complete turns.
export function angle(rate, ms) {
  const remainder = (rate * ms) % 1000;
  return ((remainder + 1000) % 1000) * 360 / 1000;
}

export function readNumber(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)) return null;
  const n = Number(value.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const fans = [
  { rate: 20, interval: 50, sample: 25 },
  { rate: 40, interval: 25, sample: 18.75 }
];

export function start() {
  return { stage: 'wheel', extra: false, fan: 0, index: 1, error: '' };
}

// One tick is 1/6 s. Exact centre and endpoint states matter for counting.
export function pose(cycles, tick) {
  const phase = cycles * tick % 12;
  const centre = phase % 6 === 0;
  const end = phase % 6 === 3;
  const x = centre ? 0 : Math.sin(phase * Math.PI / 6);
  const direction = end ? 'turning' : phase < 3 || phase > 9 ? 'right' : 'left';
  return { x, direction, centre };
}

function section(stage) {
  if (['history', 'trace', 'period'].includes(stage)) return 1;
  if (['fan', 'finish'].includes(stage)) return 2;
  return 0;
}

function clock(tick) {
  const denominator = tick % 6 === 0 ? 1 : tick % 3 === 0 ? 2 : tick % 2 === 0 ? 3 : 6;
  return (tick * denominator / 6) + (denominator === 1 ? '' : '/' + denominator) + ' s';
}

export function frames(state) {
  const part = section(state.stage);
  if (part === 1) {
    const ticks = state.stage === 'history' ? [0, 6, 12] : Array.from({ length: 13 }, (_, i) => i);
    return ticks.map(tick => ({
      time: clock(tick), given: tick % 6 === 0, a: pose(1, tick), b: pose(3, tick)
    }));
  }
  const fan = fans[state.fan];
  const interval = part === 0 ? 100 : fan.interval;
  const rate = part === 0 ? 9 : fan.rate;
  const times = Array.from({ length: part === 0 && state.extra ? 13 : 3 }, (_, i) => i * interval);
  if (['shot', 'speed'].includes(state.stage)) times.splice(1, 0, 50);
  if (state.stage === 'finish') times.splice(1, 0, fan.sample);
  return times.map(ms => ({
    time: ms + ' ms', angle: Math.round(angle(rate, ms)), given: ms % interval === 0
  }));
}

export function decide(state, action, values = {}) {
  const next = (stage, index = 1) => ({ ...state, stage, index, error: '' });
  const retry = error => ({ ...state, error });
  if (action === 'reset') return start();
  if (action === 'more' && ['sample', 'speed'].includes(state.stage) && !state.extra) {
    return { ...next(state.stage, state.stage === 'sample' ? 3 : 4), extra: true };
  }
  if (action === 'scrub') {
    const i = values.index;
    return Number.isInteger(i) && i >= 0 && i < frames(state).length ? { ...state, index: i } : state;
  }
  switch (state.stage) {
    case 'wheel':
      if (action === 'both') return next('sample', state.index);
      if (action === 'slow') return retry('A short backward step fits. Could the mark travel clockwise almost a full turn and land there too?');
      if (action === 'fast') return retry('The clockwise route works. Check how far −1 rev/s goes in 0.1 s before ruling it out.');
      break;
    case 'sample':
      if (action === 'insert') return next('shot');
      break;
    case 'shot':
      if (action !== 'check') break;
      if (!values.seen) return retry('Read the angle of the inserted frame at 50 ms. The frame table also lists it.');
      if (values.seen !== '162') return retry(values.seen === '342'
        ? '342° is the prediction for a short backward step. Inspect the recorded mark at 50 ms, below the hub.'
        : '324° belongs to 100 ms. Find the inserted frame between 0 and 100 ms.');
      if (!values.speed) return retry('Now select the speed that predicts the observed angle.');
      if (values.speed !== 'fast') return retry('You read 162° correctly. At −1 rev/s the mark would still be near the top after 0.05 s. Try the clockwise speed.');
      return next('speed');
    case 'speed':
      if (action === 'continue') return next('history');
      break;
    case 'history':
      if (action === 'both') return next('trace', 2);
      if (action === 'slow') return retry('One cycle fits. After one and a half cycles, which way does the mass cross the centre?');
      if (action === 'fast') return retry('Three cycles fit. Try one cycle in 2 s. After half a cycle the mass crosses the centre moving left.');
      break;
    case 'trace':
      if (action !== 'check') break;
      if (readNumber(values.extra) === null || readNumber(values.period) === null)
        return retry('Enter both the number of unrecorded crossings and the period in seconds.');
      if (readNumber(values.extra) !== 4)
        return retry('Count only B’s centre crossings between recorded frames. Skip the three recorded rows and the turning points.');
      if (readNumber(values.period) !== 2)
        return retry('Four extra crossings rule out B. The next centre crossing reverses direction. When does the initial direction return?');
      return next('period', 6);
    case 'period':
      if (action === 'continue') return next('fan');
      break;
    case 'fan': {
      if (action !== 'check') break;
      const rest = readNumber(values.rest);
      const moving = readNumber(values.moving);
      const fan = fans[state.fan];
      if ([rest, moving].some(n => n === null || n < 0 || n >= 360))
        return retry('Enter both angles from 0° up to but excluding 360°. Use 0 for the top. Leave units out.');
      if (rest !== 0) return retry('At rest the mark stays at its starting point. Read the angle at 0 ms.');
      if (moving !== angle(fan.rate, fan.sample))
        return retry('The rest prediction fits. For the spinning fan, divide the new time by the time for one full turn. Multiply that fraction by 360°.');
      return next('finish');
    }
    case 'finish':
      if (action === 'another') return { ...next('fan'), fan: 1 - state.fan };
      break;
  }
  return state;
}

function repeat(n, draw) {
  return Array.from({ length: n }, (_, i) => draw(i)).join('');
}

function dial(frame, fan, id) {
  const rim = id ? 'url(#' + id + '-rim)' : '#8ea8b8';
  const face = id ? 'url(#' + id + '-face)' : '#273f51';
  const rotor = fan
    ? repeat(5, i => `<path transform="rotate(${i * 72})" d="M-5 0Q-48-36-20-74Q-5-87 30-73Q48-61 23-45Q6-36 8 0Z" fill="${rim}" stroke="#0a1823" stroke-width="2"/>`)
    : repeat(10, i => `<path transform="rotate(${i * 36})" d="M-7-10L-4-55L-10-73H10L4-55L7-10Z" fill="${rim}" stroke="#152736" stroke-width="1"/>`);
  return `<g transform="translate(180 116)">
    <circle r="91" fill="#060f17" stroke="#51697c" stroke-width="1.5"/>
    <circle r="81" fill="${face}" stroke="${rim}" stroke-width="4"/>
    ${fan ? '' : '<circle r="70" fill="none" stroke="#6b8495" stroke-width="6"/>'}
    <g transform="rotate(${frame.angle})">
      ${rotor}
      <circle r="20" fill="${rim}" stroke="#0b1822" stroke-width="3"/>
      <circle r="10" fill="#142837" stroke="#d3e2e8" stroke-width="2"/>
      <path d="M0-24V-68" stroke="#ffcd50" stroke-width="${id ? 3 : 7}" stroke-linecap="round"/>
      <circle cy="-79" r="${id ? 12 : 17}" fill="#ffcc47" stroke="#091824" stroke-width="4"/>
      <circle cy="-79" r="4" fill="#251d0b"/>
    </g>
    ${id ? repeat(60, i => `<path d="M0-96V${i % 5 ? -100 : -104}" transform="rotate(${i * 6})" stroke="${i % 5 ? '#668193' : '#c8e3ee'}" stroke-width="1.6"/>`) : ''}
    <path d="M-7-113H7L0-103Z" fill="#8ae3f4"/>
    ${id ? `<g fill="#c6dce7" font-size="15" text-anchor="middle">
      <text x="23" y="-99">0°</text><text x="131" y="5">90°</text>
      <text x="-135" y="5">270°</text><text x="28" y="109">180°</text>
    </g>` : ''}
  </g>`;
}

function arrow(p, x, y, small) {
  if (p.direction === 'turning') return '';
  const d = p.direction === 'right' ? 1 : -1;
  return `<path d="M0 0H35M25-9L35 0L25 9" transform="translate(${x + 23 * d} ${y}) scale(${d} 1)" stroke="#ffda74" stroke-width="${small ? 7 : 4}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function rails(frame, compare, small) {
  return (compare ? [frame.a, frame.b] : [frame.a]).map((p, i) => {
    const x = 180 + p.x * 97;
    const y = compare ? 63 + i * 105 : 116;
    return `<g>
      <path d="M69 ${y}H291" stroke="#86a8b8" stroke-width="3"/>
      ${[83, 180, 277].map(t => `<path d="M${t} ${y - 24}v48" stroke="#8abac9" stroke-width="2" stroke-dasharray="4 3"/>`).join('')}
      <circle cx="${x}" cy="${y}" r="${small ? 21 : 16}" fill="#ffcb4b" stroke="#0b1925" stroke-width="3"/>
      ${arrow(p, x, y, small)}
      ${small ? '' : `<g fill="#e1f1f8" text-anchor="middle">
        <text x="30" y="${y + 6}" font-size="19" font-weight="700">${compare ? (i ? 'B' : 'A') : ''}</text>
        <text x="180" y="${y - 33}" font-size="14">Centre</text>
        <text x="180" y="${y + 43}" font-size="15">${describe(p)}</text>
      </g>`}
    </g>`;
  }).join('');
}

function describe(p) {
  const place = p.centre ? 'Centre' : Math.round(Math.abs(p.x) * 1000) / 10 + '% ' + (p.x > 0 ? 'right' : 'left');
  return place + ' · ' + (p.direction === 'turning' ? 'turning point' : 'moving ' + p.direction);
}

function picture(frame, state, id = '') {
  const part = section(state.stage);
  const scene = part === 1 ? rails(frame, state.stage !== 'history', !id) : dial(frame, part === 2, id);
  return `<svg viewBox="${id ? '0 0 360 232' : '55 0 250 232'}" aria-hidden="true" focusable="false">
    ${id ? `<defs>
      <linearGradient id="${id}-rim" x2="0.35" y2="1">
        <stop stop-color="#ecf6fb"/><stop offset=".37" stop-color="#8ba2b2"/>
        <stop offset=".68" stop-color="#4f6c81"/><stop offset="1" stop-color="#b3c9d6"/>
      </linearGradient>
      <radialGradient id="${id}-face"><stop stop-color="#38596d"/><stop offset="1" stop-color="#0a1824"/></radialGradient>
    </defs>
    <path d="M12 32V12H32M328 12H348V32M12 200V220H32M328 220H348V200" stroke="#628396" stroke-width="2" fill="none"/>` : ''}
    ${scene}
  </svg>`;
}

function readings(frame, state) {
  if (frame.angle !== undefined) return [frame.angle + '°'];
  return state.stage === 'history' ? [describe(frame.a)] : [describe(frame.a), describe(frame.b)];
}

function source(frame, state) {
  return frame.given ? 'Recorded' : frame.a ? 'Model' : state.stage === 'finish' ? 'Spinning' : 'Inserted';
}

function label(frame, state) {
  return [frame.time, source(frame, state), ...readings(frame, state).map((text, i) =>
    frame.a && state.stage !== 'history' ? (i ? 'B ' : 'A ') + text : text)].join(', ');
}

function viewer(state, list) {
  const compare = section(state.stage) === 1 && state.stage !== 'history';
  const headers = compare ? ['A', 'B'] : [state.stage === 'history' ? 'Mass' : 'Mark'];
  const caption = section(state.stage) === 1
    ? (compare ? 'Positions give displacement as a percentage of amplitude. Arrows show motion.' : 'The arrow shows the direction of motion.')
    : 'Read the yellow mark clockwise from the top (0°).';
  return `<section class="ws-view" aria-label="Frame inspector">
    <div class="ws-camera">
      <div class="ws-meta"><span data-source></span><strong data-time></strong><span data-reading></span></div>
      <div class="ws-scene" role="img"></div>
      <div class="ws-strip">${list.map((frame, i) => `<button type="button" data-frame="${i}" aria-label="${label(frame, state)}">
        ${picture(frame, state)}<span>${frame.time}</span></button>`).join('')}</div>
      <div class="ws-slider">
        <button type="button" data-action="prev" aria-label="Previous frame">‹</button>
        <input type="range" min="0" max="${list.length - 1}" step="1" value="${state.index}" aria-label="Inspect frame">
        <span data-count></span>
        <button type="button" data-action="next" aria-label="Next frame">›</button>
      </div>
    </div>
    <p class="ws-caption">${caption}</p>
    <details><summary>Frame table (${list.length})</summary>
      <table><caption>${compare ? 'Time, source and motion in each model' : 'Time, source and observation'}</caption>
        <thead><tr><th scope="col">Time</th>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
        <tbody>${list.map((frame, i) => `<tr data-row="${i}"><th scope="row">${frame.time}<small>${source(frame, state)}</small></th>
          ${readings(frame, state).map(r => `<td>${r}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </details>
  </section>`;
}

function button(action, text, primary = false) {
  return `<button type="button" data-action="${action}"${primary ? ' class="primary"' : ''}>${text}</button>`;
}

function numeric(name, label, unit) {
  return `<label>${label}<span class="ws-field"><input type="text" inputmode="decimal" maxlength="12" name="${name}" autocomplete="off"><span>${unit}</span></span></label>`;
}

function choices(a, b) {
  return `<div class="ws-options">${button('slow', a)}${button('fast', b)}${button('both', 'Both fit')}</div>`;
}

function task(state) {
  const more = button('more', 'Add 10 frames at 100 ms intervals');
  const extra = state.extra ? `<p class="ws-note">The extra frames repeat the pattern. At 1,000 ms either speed puts the mark back at 0° after one backward turn or nine forward turns. Every 100 ms the predictions differ by one more turn.</p>` : '';
  const count = 'A completes 1 cycle in 2 s. B completes 3 cycles in 2 s.';
  const fan = fans[state.fan];
  const check = '<button class="primary" type="submit">Check answer</button>';
  switch (state.stage) {
    case 'wheel':
      return `<h3>Which speeds fit the photos?</h3>
        <p>A wheel turns steadily. At 10 frames per second, its mark seems to step back 36° each time.</p>
        <p>Only two speeds are possible. Positive means clockwise. One revolution (rev) is 360°.</p>
        ${choices('Only −1 rev/s', 'Only +9 rev/s')}`;
    case 'sample':
      return `<h3>Which shot breaks the tie?</h3>
        <p>Both speeds fit. Each frame is 100 ms (0.1 s) after the last.</p>
        <div class="ws-math">
          <div>−1 × 0.1 × 360° = −36°</div>
          <div>+9 × 0.1 × 360° = +324°</div>
        </div>
        <p>From the top, both steps land at 324°. Choose what to capture next.</p>
        ${extra}
        <div class="ws-options">${state.extra ? '' : more}${button('insert', 'Take one frame at 50 ms', state.extra)}</div>`;
    case 'shot':
      return `<h3>What did the camera catch?</h3>
        <p>Read the inserted frame at 50 ms. Then decide which steady speed could put the mark there.</p>
        <label>Observed angle at 50 ms<select name="seen">
          <option value="">Choose an angle</option><option value="342">342°</option><option value="162">162°</option><option value="324">324°</option>
        </select></label>
        <label>Wheel speed<select name="speed">
          <option value="">Choose a speed</option><option value="slow">−1 rev/s</option><option value="fast">+9 rev/s</option>
        </select></label>${check}`;
    case 'speed':
      return `<h3>The wheel turns clockwise</h3>
        <p>The camera saw 162°. Only <strong>+9 rev/s</strong> fits at 50 ms (0.05 s).</p>
        <div class="ws-math">
          <div>−1 × 0.05 × 360° = −18° ≡ 342°</div>
          <div>+9 × 0.05 × 360° = +162°</div>
        </div>
        <p>The two marks would be half a turn apart. A well-timed photo exposes the difference.</p>
        ${extra || more}
        ${button('continue', 'Compare two oscillations →', true)}`;
    case 'history':
      return `<h3>How many cycles could fit?</h3>
        <p>A mass oscillates in simple harmonic motion. Three photos show it crossing the centre at 0, 1 and 2 s, moving right, left, then right.</p>
        <p>Consider two possible histories. ${count} Other crossings may be missing.</p>
        ${choices('Only A · 1 cycle', 'Only B · 3 cycles')}`;
    case 'trace':
      return `<h3>What does one word change?</h3>
        <p>Both histories match the photos. ${count} Scrub their paths to find the hidden crossings.</p>
        <p class="ws-note">Recovered note<br>“The photos show <strong>consecutive</strong> centre crossings.”</p>
        ${numeric('extra', 'How many centre crossings does B add between the photos in total?', 'crossings')}
        ${numeric('period', 'Which period fits the recovered note?', 's')}${check}`;
    case 'period':
      return `<h3>Only A fits the note</h3>
        <p>Consecutive crossings are half a cycle apart. The mass needs two gaps to return to the centre moving right.</p>
        <div class="ws-math"><div>A · 2 × 1 s = 2 s per cycle</div><div>B · 2 s ÷ 3 = ⅔ s per cycle</div></div>
        <p>B crosses every ⅓ s. It adds crossings at ⅓, ⅔, 4/3 and 5/3 s. The word “consecutive” rules out all four.</p>
        ${button('continue', 'Try the fan →', true)}`;
    case 'fan':
      return `<h3>Is the fan standing still?</h3>
        <p>The camera takes a photo every ${fan.interval} ms. The mark always appears at the top. The fan is either at rest or turning steadily clockwise at ${fan.rate} rev/s.</p>
        <p>Predict each angle at <strong>${fan.sample} ms</strong> after the first photo. Use 0° to less than 360°. One second is 1,000 ms.</p>
        ${numeric('rest', 'At rest', '°')}${numeric('moving', 'At ' + fan.rate + ' rev/s', '°')}${check}`;
    case 'finish': {
      const expected = angle(fan.rate, fan.sample);
      return `<h3>One frame separates them</h3>
        <p>At ${fan.sample} ms the stationary mark stays at 0°. The new frame shows ${expected}°, so this fan is spinning.</p>
        <div class="ws-math">
          <div>${fan.sample} ms = ${fan.sample / 1000} s</div>
          <div>${fan.rate} × ${fan.sample / 1000} × 360° = ${expected}°</div>
        </div>
        <p>The regular ${fan.interval} ms gap hides a full turn each time. Choose a time when the two predictions differ.</p>
        ${button('another', 'Try different timing', true)}`;
    }
  }
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return;
  let state = start();
  let list;
  const id = 'witness-' + Math.random().toString(36).slice(2);
  const local = { signal: ctx.signal };
  const get = selector => root.querySelector(selector);
  const all = selector => root.querySelectorAll(selector);

  function inspect() {
    const i = state.index;
    const frame = list[i];
    const range = get('input[type="range"]');
    range.value = String(i);
    range.setAttribute('aria-valuetext', label(frame, state));
    get('[data-count]').textContent = (i + 1) + ' / ' + list.length;
    get('[data-source]').textContent = source(frame, state);
    get('[data-time]').textContent = frame.time;
    get('[data-reading]').textContent = frame.a ? (state.stage === 'history' ? frame.a.direction : 'A + B') : frame.angle + '°';
    const scene = get('.ws-scene');
    scene.setAttribute('aria-label', label(frame, state));
    scene.innerHTML = picture(frame, state, id);
    all('[data-frame]').forEach((el, n) => el.setAttribute('aria-pressed', String(n === i)));
    all('[data-row]').forEach((el, n) => el.setAttribute('aria-current', String(n === i)));
    get('[data-action="prev"]').setAttribute('aria-disabled', String(i === 0));
    get('[data-action="next"]').setAttribute('aria-disabled', String(i === list.length - 1));
    const strip = get('.ws-strip');
    const active = get('[data-frame="' + i + '"]');
    const left = active.offsetLeft - strip.scrollLeft;
    if (left < 0 || left + active.offsetWidth > strip.clientWidth) {
      strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
    }
  }

  function render(focus) {
    const part = section(state.stage);
    list = frames(state);
    root.innerHTML = `<div class="ws-top">
      <ol aria-label="Activity progress">${['Wheel', 'Mass', 'Fan'].map((name, i) =>
        `<li ${part === i ? 'aria-current="step"' : ''}>${part > i || state.stage === 'finish' ? '✓' : i + 1} ${name}</li>`).join('')}</ol>
      ${button('reset', 'Restart')}
    </div>
    <div class="ws-layout">
      ${viewer(state, list)}
      <form class="ws-task" autocomplete="off">${task(state)}<div class="ws-error" role="status"></div></form>
    </div>`;
    inspect();
    const title = get('h3');
    title.tabIndex = -1;
    if (focus) {
      const newEvidence = ['shot', 'trace'].includes(state.stage) || (state.extra && state.index >= 3);
      if (newEvidence) get('input[type="range"]').focus();
      else title.focus();
    }
  }

  function move(index) {
    const result = decide(state, 'scrub', { index });
    if (result !== state) {
      state = result;
      inspect();
    }
  }

  function act(action, values) {
    const result = decide(state, action, values);
    if (result === state) return;
    state = result;
    if (state.error) {
      get('.ws-error').textContent = state.error;
      return;
    }
    render(true);
  }

  root.addEventListener('input', event => {
    if (event.target.type === 'range') move(event.target.valueAsNumber);
  }, local);
  root.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el || !root.contains(el)) return;
    if (el.dataset.frame !== undefined) return move(Number(el.dataset.frame));
    const action = el.dataset.action;
    if (action === 'prev') return move(state.index - 1);
    if (action === 'next') return move(state.index + 1);
    if (action) act(action);
  }, local);
  root.addEventListener('submit', event => {
    event.preventDefault();
    const values = {};
    for (const el of event.target.elements) {
      if (el.name) values[el.name] = el.value;
    }
    act('check', values);
  }, local);
  render(false);
}
