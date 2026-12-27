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
    throw new RangeError('Проверь массу и температуру холодного тела.');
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
  if (!Object.hasOwn(cases, id)) throw new RangeError('Такого задания нет.');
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
    return fail('mass', 'Выбери целое число от 1 до 300 г.');
  }
  if (id === 'blocks' || id === 'alloy') {
    if (!['>', '>=', '<', '<='].includes(choice)) return fail('choice', 'Выбери знак сравнения.');
    if (guess === null || guess < 0) return fail('guess', 'Введи массу в граммах, например 80 или 80,5.');
    const { limit, minimum } = boundary(id);
    return done({ limit, minimum, guess, pass: choice === '>' && guess === limit });
  }
  const duel = id === 'duel';
  if (!(duel ? ['10', '20', '30'] : ['mass', 'capacity']).includes(choice)) {
    return fail('choice', duel ? 'Выбери самый выгодный ход для наставника.' : 'Выбери, что обозначают грузы.');
  }
  if (guess === null || guess < 0 || guess > 100) {
    return fail('guess', 'Введи температуру от 0 до 100 °C. Дробную часть отдели точкой или запятой.');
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
  duel: ['Сможешь охладить смесь ниже 50 °C?',
    'У тебя 100 г воды при 80 °C. Сначала выбери массу холодной воды. Затем наставник выберет её температуру от 10 до 30 °C. Он победит, если температура смеси окажется не ниже 50 °C.'],
  swap: ['Что изменится, если заменить воду медью?',
    'Если смешать 100 г воды при 80 °C и 300 г воды при 20 °C, получится 35 °C. Замени только холодную воду на 300 г меди при 20 °C. Предскажи новую температуру равновесия.'],
  blocks: ['Что можно утверждать о массе холодного бруска?',
    'Медный брусок массой 125 г при 90 °C соприкасается с медным бруском неизвестной массы при 30 °C. Температура равновесия ниже 50 °C. Запиши точное неравенство для массы m холодного бруска.'],
  alloy: ['Как наверняка выиграть с алюминием?',
    'У тебя 45 г воды при 65 °C. Добавь алюминий массой m. Наставник выберет его начальную температуру от 5 до 15 °C. Запиши точное неравенство для m, которое гарантирует конечную температуру ниже 40 °C.']
};

const beam = `
  <figure data-ui="figure">
    <svg viewBox="0 0 560 262" role="img" aria-label="Тепловое равновесие" data-ui="diagram">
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
        <text x="424" y="30">Вода · 80 °C</text>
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
  <div class="ht-switch" role="group" aria-label="Выбери задание">
    <button type="button" data-case="duel">Водная дуэль</button>
    <button type="button" data-case="swap">Замена на медь</button>
    <button type="button" data-case="blocks">Без подсказок</button>
  </div>
  <div class="ht-blind" data-ui="blind" hidden>
    <button type="button" data-case="blocks">1 · Медные бруски</button>
    <button type="button" data-case="alloy">2 · Алюминий</button>
  </div>
  <h3 data-ui="title" tabindex="-1"></h3>
  <p data-ui="prompt"></p>
  <p class="ht-data" data-ui="data"></p>
  <div class="ht-work">
    ${beam}
    <form novalidate>
      <div data-ui="masses">
        <label class="ht-line">Холодная вода
          <span class="ht-entry"><input name="mass" type="text" inputmode="numeric" maxlength="7" autocomplete="off"> г</span>
        </label>
        <input type="range" min="1" max="300" step="1" name="slider" aria-label="Масса холодной воды в граммах">
        <div class="ht-ends"><span>1 г</span><span>300 г</span></div>
      </div>
      <fieldset data-ui="replies">
        <legend>Какой ход выгоднее всего наставнику?</legend>
        <div class="ht-options">
          <label><input type="radio" name="temp" value="10">10 °C</label>
          <label><input type="radio" name="temp" value="20">20 °C</label>
          <label><input type="radio" name="temp" value="30">30 °C</label>
        </div>
      </fieldset>
      <fieldset data-ui="models">
        <legend>Что должны показывать грузы на весах?</legend>
        <div class="ht-options">
          <label><input type="radio" name="weight" value="mass">Массу</label>
          <label><input type="radio" name="weight" value="capacity">Теплоёмкость</label>
        </div>
      </fieldset>
      <div data-ui="bound" class="ht-bound">
        <strong>Масса холодного тела</strong>
        <label>m
          <select name="sign" aria-label="Знак сравнения">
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
        <label class="ht-line">Измени ход наставника <strong data-ui="degrees"></strong>
          <input type="range" name="replay" min="10" max="30" step="1" aria-label="Температура холодной воды в градусах Цельсия">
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
      <button type="button" data-ui="retry">Изменить ответ</button>
      <button type="button" data-ui="next" class="primary"></button>
    </div>
  </section>
  <p class="ht-note">Считай теплоизоляцию идеальной, теплоёмкость сосуда пренебрежимо малой, а удельные теплоёмкости постоянными. Фазовых переходов нет. У обоих тел устанавливается одна температура.</p>`;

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
  const unit = capacity ? 'Дж/К' : 'г';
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
  ui.guideName.textContent = duel ? 'Порог' : 'Было';
  ui.coldLabel.textContent = showing && !choice ? 'Вода · 10–30 °C' :
    `${duel ? 'Вода' : 'Медь'} · ${coldT} °C`;
  ui.coldValue.textContent = actual ? `${cold} ${unit}` : 'Задай массу';
  ui.hotValue.textContent = `${hot} ${unit}`;
  const pivot = result ? actual.temp : readNumber(state.guess);
  const visible = pivot !== null && pivot <= 100 && actual;
  ui.pivot.setAttribute('visibility', visible ? 'visible' : 'hidden');
  ui.pivot.setAttribute('transform', `translate(${x(visible ? pivot : 50)} 0)`);
  ui.pivotLabel.textContent = visible ?
    `${result ? 'Равновесие' : 'Твоя отметка'} · ${result ? pivot.toFixed(1) : pivot} °C` :
    'Равновесие · ? °C';
  ui.caption.textContent = showing ?
    'Пунктир отмечает диапазон температур наставника. Выбери его ход, чтобы поставить груз холодной воды.' :
    duel ? 'Меняй температуру, выбранную наставником, и следи за точкой равновесия. Порог остаётся на 50 °C.' :
    capacity ? 'Грузы показывают теплоёмкости в Дж/К. Пунктир отмечает исходные 35 °C.' :
    'Сначала грузы показывают массу в граммах. Выбери, что они должны обозначать, и отметь новую температуру.';
  ui.diagram.setAttribute('aria-label',
    `${ui.coldLabel.textContent}, ${ui.coldValue.textContent}. Вода при 80 °C, ${ui.hotValue.textContent}. ${ui.pivotLabel.textContent}.`);
  if (duel && result) {
    ui.degrees.textContent = `${reply} °C`;
    ui.live.textContent = `${actual.temp.toFixed(1)} °C · ${actual.below ? 'Ты побеждаешь' : actual.tie ? 'Ничья в пользу наставника' : 'Наставник побеждает'} при таком ходе.`;
  }
}

function explain(ui, state) {
  const { id, result: r, choice } = state;
  const marks = { '>': '>', '>=': '≥', '<': '<', '<=': '≤' };
  const error = r.accurate ? 'Твой прогноз верен.' :
    `Твой прогноз ${r.guess > r.temp ? 'завышен' : 'занижен'}.`;
  ui.verdict.dataset.pass = String(r.pass);
  if (id === 'duel') {
    const m = readNumber(state.mass);
    const outcome = r.below ? 'Ты побеждаешь' : r.tie ? 'Ничья · победа наставника' : 'Наставник побеждает';
    ui.verdict.textContent = `${outcome} при ${r.temp.toFixed(1)} °C`;
    if (r.below && !r.pass) ui.verdict.dataset.pass = 'partial';
    ui.recap.textContent = `Твой выбор — ${m} г. Ожидаемый ход наставника — ${choice} °C. Твой прогноз — ${r.guess} °C.`;
    ui.feedback.textContent = `${r.model ? 'Самый опасный ход угадан верно.' : 'Наставник может повысить конечную температуру, выбрав 30 °C.'} ${error}${r.below ? '' : ' Попробуй добавить больше холодной воды.'}`;
    ui.reason.textContent = 'Почему наставник выбирает 30 °C';
    ui.method.textContent = 'В обеих порциях вода, поэтому удельная теплоёмкость сокращается. Если нагреть холодную порцию на градус, температура смеси вырастет на долю градуса, равную массовой доле этой порции.';
    ui.math.textContent = `(100 × 80 + ${m} × 30) / (100 + ${m}) ≈ ${r.temp.toFixed(1)} °C`;
    ui.rule.textContent = 'Чтобы смесь оказалась холоднее 50 °C, при нагревании до 50 °C холодная вода должна поглотить больше теплоты, чем отдаст горячая при охлаждении до 50 °C. Сократим удельную теплоёмкость. Получаем m × 20 > 100 × 30, то есть m > 150 г. При 150 г будет ничья. Минимальная целая масса для победы — 151 г.';
  } else if (id === 'swap') {
    ui.verdict.textContent = `${r.pass ? 'Равновесие найдено' : 'Замена на медь'} · ${r.temp.toFixed(1)} °C`;
    ui.recap.textContent = `Твой выбор — ${r.model ? 'теплоёмкость' : 'масса'}. Твоя отметка — ${r.guess} °C.`;
    ui.feedback.textContent = `${r.model ? 'Теплоёмкость учитывает и материал, и массу.' : 'Если учесть только массу, снова получится 35 °C. Чтобы нагреть грамм меди на градус, нужно меньше теплоты, чем для грамма воды.'} ${error}`;
    ui.reason.textContent = 'Замени массу теплоёмкостью';
    ui.method.textContent = 'Теплоёмкость C = mc. Для воды 100 × 4,20 = 420 Дж/К, для меди 300 × 0,39 = 117 Дж/К. Сколько теплоты отдаёт вода, столько получает медь.';
    ui.math.textContent = '420(80 − T) = 117(T − 20)   →   T = (420 × 80 + 117 × 20) / 537 ≈ 66.9 °C';
    ui.rule.textContent = 'Медь тяжелее, но её теплоёмкость меньше. Поэтому температура равновесия ближе к температуре горячей воды. Если вернуть холодную воду, её теплоёмкость составит 1260 Дж/К, а смесь снова остынет до 35 °C.';
  } else {
    const blocks = id === 'blocks';
    ui.verdict.textContent = r.pass ? 'Точная граница найдена' : 'Проверь границу';
    ui.recap.textContent = `Твой ответ — m ${marks[choice]} ${r.guess} г.`;
    ui.feedback.textContent = r.pass ? 'Все подходящие массы учтены, равенство исключено.' :
      choice.startsWith('<') ? 'Чем больше масса холодного тела, тем ниже конечная температура. Ищи нижнюю границу.' :
      r.guess !== r.limit ? 'Сначала найди массу, при которой получится ровно заданная температура.' :
      'При равенстве температура достигнет заданного значения, а должна быть строго ниже.';
    ui.reason.textContent = blocks ? 'Сравни изменения температур' : 'Проверь самую высокую допустимую температуру алюминия';
    ui.method.textContent = blocks ?
      'До 50 °C горячий брусок остыл бы на 40 °C, а холодный нагрелся бы на 20 °C. Их удельные теплоёмкости равны. Чтобы конечная температура была ниже 50 °C, при достижении 50 °C холодный брусок должен поглотить больше теплоты, чем отдаст горячий.' :
      'При выборе 15 °C конечная температура будет наибольшей. Чтобы она оказалась ниже 40 °C, при нагревании до 40 °C алюминий должен поглотить больше теплоты, чем отдаст вода при охлаждении до 40 °C.';
    ui.math.textContent = blocks ? 'm × 20 > 125 × 40   →   m > 250 г' :
      'm × 0.90 × 25 > 45 × 4.20 × 25   →   m > 210 г';
    ui.rule.textContent = `${blocks ? 'Масса холодного бруска должна превышать удвоенную массу горячего. ' : ''}При массе ${r.limit} г конечная температура равна ровно ${cases[id].target} °C${blocks ? '' : ' при самой высокой начальной температуре алюминия'}. Наименьшая подходящая масса в целых граммах — ${r.minimum} г.`;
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
  const labels = { duel: 'К водной дуэли', swap: 'Заменить воду медью', blocks: 'Попробовать без подсказок', alloy: 'Далее · Алюминий' };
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
    ui.data.textContent = `Удельная теплоёмкость в Дж/(г·К)    ·    Вода 4,20    ·    ${id === 'swap' ? 'Медь 0,39' : 'Алюминий 0,90'}`;
    ui.question.textContent = blind ? 'Граничная масса' : duel ? 'Температура при лучшем ходе наставника' : 'Новая температура';
    ui.unit.textContent = blind ? 'г' : '°C';
    ui.hint.textContent = blind ? 'Введи точную границу, даже если она не входит в ответ.' : 'Дай прогноз с точностью до 0,1 °C.';
    ui.submit.textContent = blind ? 'Проверить границу' : duel ? 'Ход наставника' : 'Уравновесить весы';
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
