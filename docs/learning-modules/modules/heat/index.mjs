// Specific heat in J/(kg K), mass in g, temperature in °C.
const cases = {
  duel:   { hot: 100, a: 4200, b: 4200, high: 80, low: 10, last: 30, target: 50 },
  swap:   { hot: 100, a: 4200, b: 390, high: 80, low: 20, last: 20, target: 35 },
  blocks: { hot: 125, a: 390, b: 390, high: 90, low: 30, last: 30, target: 50 },
  alloy:  { hot: 45, a: 4200, b: 900, high: 65, low: 5, last: 15, target: 40 }
};

export function readNumber(raw) {
  const s = String(raw ?? '').trim();
  if (!/^(?:\d{1,6}(?:[.,]\d{1,6})?|[.,]\d{1,6})$/.test(s)) return null;
  return Number(s.replace(',', '.'));
}

export function balance(id, mass, reply) {
  const c = cases[id];
  if (!Number.isInteger(mass) || mass < 1 || mass > 999999 ||
      !Number.isFinite(reply) || reply < c.low || reply > c.last) {
    throw new RangeError('Check the mass and cold temperature.');
  }
  const h = c.hot * c.a;
  const k = mass * c.b;
  const margin = k * (c.target - reply) - h * (c.high - c.target);
  return {
    hot: h / 1000, cold: k / 1000,
    temp: (h * c.high + k * reply) / (h + k),
    below: margin > 0, tie: margin === 0
  };
}

export function boundary(id) {
  const c = cases[id];
  const limit = c.hot * c.a * (c.high - c.target) / (c.b * (c.target - c.last));
  return { limit, minimum: Math.floor(limit) + 1 };
}

export function start(id = 'duel') {
  if (!Object.hasOwn(cases, id)) throw new RangeError('Unknown exercise.');
  return { id, mass: id === 'swap' ? '300' : '120', choice: '', guess: '',
    reply: cases[id].last, result: null, error: null };
}

function validMass(n) {
  return Number.isInteger(n) && n >= 1 && n <= 300;
}

function check(state) {
  const { id, choice } = state;
  const mass = readNumber(state.mass);
  const guess = readNumber(state.guess);
  const fail = (field, message) => ({ ...state, error: { field, message } });
  const done = result => ({ ...state, error: null, result, reply: cases[id].last });
  if (id === 'duel' && !validMass(mass)) {
    return fail('mass', 'Choose a whole number from 1 to 300 g.');
  }
  if (id === 'blocks' || id === 'alloy') {
    if (!['>', '>=', '<', '<='].includes(choice)) return fail('choice', 'Choose a comparison sign.');
    if (guess === null || guess < 0) return fail('guess', 'Enter a mass in grams, such as 80 or 80.5.');
    const { limit, minimum } = boundary(id);
    return done({ limit, minimum, guess, pass: choice === '>' && guess === limit });
  }
  const duel = id === 'duel';
  if (!(duel ? ['10', '20', '30'] : ['mass', 'capacity']).includes(choice)) {
    return fail('choice', duel ? 'Pick the strongest reply.' : 'Choose what the weights represent.');
  }
  if (guess === null || guess < 0 || guess > 100) {
    return fail('guess', 'Enter a temperature from 0 to 100 °C. Use a point or comma for decimals.');
  }
  const actual = balance(id, duel ? mass : 300, cases[id].last);
  const model = choice === (duel ? '30' : 'capacity');
  const accurate = Math.abs(guess - actual.temp) <= 0.05 + 1e-10;
  return done({ ...actual, model, accurate, guess, pass: model && accurate && (!duel || actual.below) });
}

export function step(state, action, value) {
  if (action === 'reset') return start(state.id);
  if (action === 'retry') return { ...state, result: null, error: null, reply: cases[state.id].last };
  if (state.result) {
    if (action === 'reply' && state.id === 'duel' && Number.isInteger(value) && value >= 10 && value <= 30) {
      return { ...state, reply: value };
    }
    return state;
  }
  if (action === 'check') return check(state);
  if (['mass', 'choice', 'guess'].includes(action) && (action !== 'mass' || state.id === 'duel')) {
    return { ...state, [action]: value, error: null };
  }
  return state;
}

const prompts = {
  duel: ['Can you force the mix below 50 °C?',
    'Start with 100 g of water at 80 °C. You add cold water first. The tutor picks any cold temperature from 10 to 30 °C and wins at 50 °C or above.'],
  swap: ['What changes when copper replaces water?',
    'Mixing 100 g of water at 80 °C with 300 g of water at 20 °C gives 35 °C. Replace only the cold water with 300 g of copper at 20 °C. Predict the new balance point.'],
  blocks: ['What can you prove about the cooler block?',
    'A 125 g copper block at 90 °C touches a copper block of unknown mass at 30 °C. They settle below 50 °C. Give the exact bound on the cooler mass m.'],
  alloy: ['Can you guarantee a win with aluminium?',
    'You have 45 g of water at 65 °C. Add aluminium of mass m. The tutor then chooses its initial temperature from 5 to 15 °C. Give the exact bound on m that guarantees a final temperature below 40 °C.']
};

const beam = `
  <figure data-ui="figure">
    <svg viewBox="0 0 560 262" role="img" aria-label="Temperature balance" data-ui="diagram">
      <g class="ht-grid">
        <path d="M40 77H520 M40 103H520 M40 129H520 M40 155H520"/>
        <path d="M40 66V155 M88 66V155 M136 66V155 M184 66V155 M232 66V155 M280 66V155 M328 66V155 M376 66V155 M424 66V155 M472 66V155 M520 66V155"/>
      </g>
      <g class="ht-cold">
        <text x="136" y="30" data-ui="coldLabel"></text>
        <text x="136" y="57" data-ui="coldValue" class="ht-bold"></text>
        <g data-ui="band">
          <path d="M88 79V151H184V79" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/>
          <path d="M89 71H183 M96 66L89 71L96 76 M176 66L183 71L176 76" fill="none" stroke="currentColor" stroke-width="2"/>
        </g>
        <g data-ui="coldStack">
          <rect x="-32" y="-62" width="64" height="62" rx="5" data-ui="coldBlock"/>
          <path d="M-23 -7H23" class="ht-rim"/>
        </g>
      </g>
      <g class="ht-hot">
        <text x="424" y="30">Water · 80 °C</text>
        <text x="424" y="57" data-ui="hotValue" class="ht-bold"></text>
        <g transform="translate(424 154)">
          <rect x="-32" y="-34" width="64" height="34" rx="5" data-ui="hotBlock"/>
          <path d="M-23 -7H23" class="ht-rim"/>
        </g>
      </g>
      <g data-ui="guide">
        <path d="M0 94V178" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4"/>
        <text y="85" data-ui="guideName"></text>
      </g>
      <rect x="36" y="154" width="488" height="9" rx="4" class="ht-rail"/>
      <g class="ht-scale">
        <path d="M40 163v10 M88 163v10 M136 163v10 M184 163v10 M232 163v10 M280 163v10 M328 163v10 M376 163v10 M424 163v10 M472 163v10 M520 163v10" stroke="currentColor" stroke-width="2"/>
        <text y="198" x="40">0</text><text y="198" x="88">10</text>
        <text y="198" x="136">20</text><text y="198" x="184">30</text>
        <text y="198" x="232">40</text><text y="198" x="280">50</text>
        <text y="198" x="328">60</text><text y="198" x="376">70</text>
        <text y="198" x="424">80</text><text y="198" x="472">90</text>
        <text y="198" x="520">100</text>
      </g>
      <path data-ui="pivot" d="M0 161L-14 179H14Z" class="ht-pivot"/>
      <text x="280" y="241" class="ht-bold ht-pivot" data-ui="pivotLabel"></text>
    </svg>
    <figcaption data-ui="caption"></figcaption>
  </figure>`;

const layout = `
  <div class="ht-switch" role="group" aria-label="Choose an activity">
    <button type="button" data-case="duel">Water duel</button>
    <button type="button" data-case="swap">Copper swap</button>
    <button type="button" data-case="blocks">Blind check</button>
  </div>
  <div class="ht-blind" data-ui="blind" hidden>
    <button type="button" data-case="blocks">1 · Copper blocks</button>
    <button type="button" data-case="alloy">2 · Aluminium</button>
  </div>
  <h3 data-ui="title" tabindex="-1"></h3>
  <p data-ui="prompt"></p>
  <p class="ht-data" data-ui="data"></p>
  <div class="ht-work">
    ${beam}
    <form novalidate>
      <div data-ui="masses">
        <label class="ht-line">Cold water
          <span class="ht-entry"><input name="mass" type="text" inputmode="numeric" maxlength="7" autocomplete="off"> g</span>
        </label>
        <input type="range" min="1" max="300" step="1" name="slider" aria-label="Cold water mass in grams">
        <div class="ht-ends"><span>1 g</span><span>300 g</span></div>
      </div>
      <fieldset data-ui="replies">
        <legend>Which reply helps the tutor most?</legend>
        <div class="ht-options">
          <label><input type="radio" name="temp" value="10">10 °C</label>
          <label><input type="radio" name="temp" value="20">20 °C</label>
          <label><input type="radio" name="temp" value="30">30 °C</label>
        </div>
      </fieldset>
      <fieldset data-ui="models">
        <legend>What should the beam weigh?</legend>
        <div class="ht-options">
          <label><input type="radio" name="weight" value="mass">Mass</label>
          <label><input type="radio" name="weight" value="capacity">Heat capacity</label>
        </div>
      </fieldset>
      <div data-ui="bound" class="ht-bound">
        <strong>Cooler mass</strong>
        <label>m
          <select name="sign" aria-label="Comparison sign">
            <option value="">?</option><option value=">">&gt;</option><option value=">=">≥</option>
            <option value="<">&lt;</option><option value="<=">≤</option>
          </select>
        </label>
      </div>
      <label class="ht-line">
        <span data-ui="question"></span>
        <span class="ht-entry"><input name="guess" type="text" inputmode="decimal" maxlength="13" autocomplete="off" required><span data-ui="unit"></span></span>
      </label>
      <small data-ui="hint"></small>
      <p class="ht-error" role="alert" data-ui="error" hidden></p>
      <button class="primary" type="submit" data-ui="submit"></button>
    </form>
    <section class="ht-review" data-ui="review" hidden>
      <h4 data-ui="verdict" tabindex="-1"></h4>
      <p data-ui="recap"></p>
      <p data-ui="feedback"></p>
      <div data-ui="replay">
        <label class="ht-line">Replay a reply <strong data-ui="degrees"></strong>
          <input type="range" name="replay" min="10" max="30" step="1" aria-label="Replay cold temperature in degrees Celsius">
        </label>
        <div class="ht-ends"><span>10 °C</span><span>30 °C</span></div>
        <p data-ui="live" role="status"></p>
      </div>
    </section>
  </div>
  <section class="ht-why" data-ui="why" hidden>
    <h4 data-ui="reason"></h4>
    <p data-ui="method"></p>
    <p class="ht-math" data-ui="math"></p>
    <p data-ui="rule"></p>
    <div class="ht-actions">
      <button type="button" data-ui="retry">Edit answer</button>
      <button type="button" data-ui="next" class="primary"></button>
    </div>
  </section>
  <p class="ht-note">Assume perfect insulation, negligible vessel heat capacity, constant specific heats and no phase changes. Both materials reach one temperature.</p>`;

function draw(ui, state) {
  const { id, choice, result, reply } = state;
  const duel = id === 'duel';
  const capacity = !duel && (result || choice === 'capacity');
  const mass = readNumber(state.mass);
  const showing = duel && !result;
  const coldT = result ? reply : (duel ? Number(choice || 20) : 20);
  const actual = validMass(mass) ? balance(id, mass, coldT) : null;
  const cold = capacity ? actual.cold : mass;
  const hot = capacity ? actual.hot : 100;
  const unit = capacity ? 'J/K' : 'g';
  const x = t => 40 + t * 4.8;
  const block = (el, weight) => {
    const height = 68 * weight / (capacity ? 420 : 300);
    el.setAttribute('y', -height);
    el.setAttribute('height', height);
  };
  block(ui.hotBlock, hot);
  if (actual) block(ui.coldBlock, cold);
  ui.coldStack.querySelector('path').setAttribute('visibility', actual && cold >= 50 ? 'inherit' : 'hidden');
  ui.coldStack.setAttribute('visibility', actual ? 'visible' : 'hidden');
  ui.coldStack.setAttribute('transform', `translate(${x(coldT)} 154)`);
  ui.band.setAttribute('visibility', showing ? 'visible' : 'hidden');
  ui.guide.setAttribute('transform', `translate(${x(cases[id].target)} 0)`);
  ui.guideName.textContent = duel ? 'Limit' : 'Before';
  ui.coldLabel.textContent = showing && !choice ? 'Water · 10–30 °C' :
    `${duel ? 'Water' : 'Copper'} · ${coldT} °C`;
  ui.coldValue.textContent = actual ? `${cold} ${unit}` : 'Set mass';
  ui.hotValue.textContent = `${hot} ${unit}`;
  const pivot = result ? actual.temp : readNumber(state.guess);
  const visible = pivot !== null && pivot <= 100 && actual;
  ui.pivot.setAttribute('visibility', visible ? 'visible' : 'hidden');
  ui.pivot.setAttribute('transform', `translate(${x(visible ? pivot : 50)} 0)`);
  ui.pivotLabel.textContent = visible ?
    `${result ? 'Balance' : 'Your mark'} · ${result ? pivot.toFixed(1) : pivot} °C` :
    'Balance point · ? °C';
  ui.caption.textContent = showing ?
    'The dashed span shows the tutor’s range. Choose a reply to place the cold weight.' :
    duel ? 'Slide the reply to see how the balance moves. The limit stays at 50 °C.' :
    capacity ? 'Each weight shows heat capacity in J/K. The dashed line marks the original 35 °C.' :
    'The beam starts in grams. Choose a weight model and mark the new temperature.';
  ui.diagram.setAttribute('aria-label',
    `${ui.coldLabel.textContent}, ${ui.coldValue.textContent}. Water at 80 °C, ${ui.hotValue.textContent}. ${ui.pivotLabel.textContent}.`);
  if (duel && result) {
    ui.degrees.textContent = `${reply} °C`;
    ui.live.textContent = `${actual.temp.toFixed(1)} °C · ${actual.below ? 'You win' : actual.tie ? 'Tie goes to the tutor' : 'Tutor wins'} at this reply.`;
  }
}

function explain(ui, state) {
  const { id, result: r, choice } = state;
  const marks = { '>': '>', '>=': '≥', '<': '<', '<=': '≤' };
  const error = r.accurate ? 'Your prediction is on target.' :
    `Your prediction is too ${r.guess > r.temp ? 'high' : 'low'}.`;
  ui.verdict.dataset.pass = String(r.pass);
  if (id === 'duel') {
    const m = readNumber(state.mass);
    const outcome = r.below ? 'You win' : r.tie ? 'Tie · tutor wins' : 'Tutor wins';
    ui.verdict.textContent = `${outcome} at ${r.temp.toFixed(1)} °C`;
    if (r.below && !r.pass) ui.verdict.dataset.pass = 'partial';
    ui.recap.textContent = `You chose ${m} g, expected a ${choice} °C reply and predicted ${r.guess} °C.`;
    ui.feedback.textContent = `${r.model ? 'You spotted the worst reply.' : 'The tutor can raise the final temperature by choosing 30 °C.'} ${error}${r.below ? '' : ' Try adding more cold water.'}`;
    ui.reason.textContent = 'Why the tutor picks 30 °C';
    ui.method.textContent = 'Both portions are water, so specific heat cancels. Every degree added to the cold water raises the final temperature by its share of the total mass.';
    ui.math.textContent = `(100 × 80 + ${m} × 30) / (100 + ${m}) ≈ ${r.temp.toFixed(1)} °C`;
    ui.rule.textContent = 'To finish below 50 °C, the cold water must absorb more heat on warming to 50 °C than the hot water releases on cooling to it. Cancel the common specific heat. Then m × 20 > 100 × 30, or m > 150 g. Exactly 150 g ties. The first whole-gram win is 151 g.';
  } else if (id === 'swap') {
    ui.verdict.textContent = `${r.pass ? 'Balanced' : 'Copper swap'} · ${r.temp.toFixed(1)} °C`;
    ui.recap.textContent = `You chose ${r.model ? 'heat capacity' : 'mass'} and marked ${r.guess} °C.`;
    ui.feedback.textContent = `${r.model ? 'Heat capacity accounts for both material and mass.' : 'Grams alone still give 35 °C. Copper absorbs less heat per gram per degree than water.'} ${error}`;
    ui.reason.textContent = 'Replace mass with heat capacity';
    ui.method.textContent = 'Heat capacity C = mc. The water has 100 × 4.20 = 420 J/K. The copper has 300 × 0.39 = 117 J/K. The heat lost by the water equals the heat gained by the copper.';
    ui.math.textContent = '420(80 − T) = 117(T − 20)   →   T = (420 × 80 + 117 × 20) / 537 ≈ 66.9 °C';
    ui.rule.textContent = 'The heavier copper has less heat capacity, so the balance point lies closer to the hot water. With cold water instead, the cold weight is 1,260 J/K and the balance returns to 35 °C.';
  } else {
    const blocks = id === 'blocks';
    ui.verdict.textContent = r.pass ? 'Exact bound found' : 'Check the boundary';
    ui.recap.textContent = `Your bound was m ${marks[choice]} ${r.guess} g.`;
    ui.feedback.textContent = r.pass ? 'You excluded equality and kept every mass that works.' :
      choice.startsWith('<') ? 'More cold material lowers the final temperature. Look for a lower bound.' :
      r.guess !== r.limit ? 'Find the mass that lands exactly on the target before deciding which masses work.' :
      'Equality lands on the target. The final temperature must be strictly lower.';
    ui.reason.textContent = blocks ? 'Compare temperature changes' : 'Test the warmest allowed aluminium';
    ui.method.textContent = blocks ?
      'At 50 °C the hotter block would cool by 40 °C and the cooler one would warm by 20 °C. Both have the same specific heat. To end below 50 °C the cooler block must absorb more at that reference temperature than the hotter one releases.' :
      'The warmest reply, 15 °C, gives the highest final temperature. To end below 40 °C the aluminium must absorb more on warming to 40 °C than the water releases on cooling to 40 °C.';
    ui.math.textContent = blocks ? 'm × 20 > 125 × 40   →   m > 250 g' :
      'm × 0.90 × 25 > 45 × 4.20 × 25   →   m > 210 g';
    ui.rule.textContent = `${blocks ? 'The cooler block must have more than twice the mass of the hotter block. ' : ''}At ${r.limit} g the final temperature is exactly ${cases[id].target} °C${blocks ? '' : ' for the warmest reply'}. The smallest whole-gram mass that works is ${r.minimum} g.`;
  }
}

export async function mount(root, ctx) {
  root.innerHTML = layout;
  const ui = Object.fromEntries(Array.from(root.querySelectorAll('[data-ui]'), el => [el.dataset.ui, el]));
  const form = root.querySelector('form');
  const controls = form.elements;
  const replay = root.querySelector('[name="replay"]');
  const buttons = root.querySelectorAll('[data-case]');
  const next = { duel: 'swap', swap: 'blocks', blocks: 'alloy', alloy: 'duel' };
  const labels = { duel: 'Play water duel', swap: 'Try copper swap', blocks: 'Try blind check', alloy: 'Next · Aluminium' };
  let state;
  function show() {
    const { id, result } = state;
    const duel = id === 'duel';
    const blind = id === 'blocks' || id === 'alloy';
    ui.figure.hidden = blind;
    ui.blind.hidden = !blind;
    ui.masses.hidden = ui.replies.hidden = !duel;
    ui.models.hidden = id !== 'swap';
    ui.bound.hidden = !blind;
    ui.replay.hidden = !duel;
    ui.review.hidden = ui.why.hidden = !result;
    form.hidden = Boolean(result);
    ui.error.hidden = true;
    ui.title.textContent = prompts[id][0];
    ui.prompt.textContent = prompts[id][1];
    ui.data.hidden = duel || id === 'blocks';
    ui.data.textContent = `Specific heat in J/(g·K)    ·    Water 4.20    ·    ${id === 'swap' ? 'Copper 0.39' : 'Aluminium 0.90'}`;
    ui.question.textContent = blind ? 'Boundary mass' : duel ? 'Worst final temperature' : 'New temperature';
    ui.unit.textContent = blind ? 'g' : '°C';
    ui.hint.textContent = blind ? 'Enter the exact boundary, even if it is excluded.' : 'Predict to the nearest 0.1 °C.';
    ui.submit.textContent = blind ? 'Check bound' : duel ? 'Let the tutor play' : 'Balance the beam';
    ui.next.textContent = labels[next[id]];
    for (const button of buttons) {
      const current = button.parentElement === ui.blind ? id : blind ? 'blocks' : id;
      button.setAttribute('aria-pressed', String(current === button.dataset.case));
    }
    if (result) {
      replay.value = state.reply;
      explain(ui, state);
    }
    if (!blind) draw(ui, state);
  }
  function open(id, focus = true) {
    state = start(id);
    form.reset();
    controls.mass.value = controls.slider.value = state.mass;
    show();
    if (focus) ui.title.focus();
  }
  function listen(el, event, handler) {
    el.addEventListener(event, handler, { signal: ctx.signal });
  }
  for (const button of buttons) listen(button, 'click', () => open(button.dataset.case));
  listen(ui.next, 'click', () => open(next[state.id]));
  listen(ui.retry, 'click', () => {
    state = step(state, 'retry');
    show();
    (state.id === 'duel' ? controls.mass : state.id === 'swap' ? controls.weight[0] : controls.sign).focus();
  });
  listen(form, 'input', event => {
    const { name, value } = event.target;
    if (name === 'slider' || name === 'mass') {
      state = step(state, 'mass', value);
      if (name === 'slider') controls.mass.value = value;
      else if (validMass(readNumber(value))) controls.slider.value = readNumber(value);
    } else {
      state = step(state, name === 'guess' ? 'guess' : 'choice', value);
    }
    ui.error.hidden = true;
    if (!ui.figure.hidden) draw(ui, state);
  });
  listen(form, 'submit', event => {
    event.preventDefault();
    state = step(state, 'check');
    if (state.error) {
      const { field, message } = state.error;
      ui.error.hidden = false;
      ui.error.textContent = message;
      const choice = state.id === 'duel' ? controls.temp[0] :
        state.id === 'swap' ? controls.weight[0] : controls.sign;
      (field === 'choice' ? choice : controls[field]).focus();
      return;
    }
    show();
    ui.verdict.focus();
  });
  listen(replay, 'input', () => {
    state = step(state, 'reply', Number(replay.value));
    draw(ui, state);
  });
  open('duel', false);
}
