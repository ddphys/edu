const decimal = n => String(n).replace('.', ',');
const directionLabel = d => d === 'right' ? 'вправо' : 'влево';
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
  return (tick * denominator / 6) + (denominator === 1 ? '' : '/' + denominator) + ' с';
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
    time: decimal(ms) + ' мс', angle: Math.round(angle(rate, ms)), given: ms % interval === 0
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
      if (action === 'slow') return retry('Небольшой поворот назад подходит. А если метка сделает почти полный оборот по часовой стрелке, попадёт ли она туда же?');
      if (action === 'fast') return retry('Поворот по часовой стрелке подходит. Прежде чем исключать −1 об/с, проверь, насколько повернётся метка за 0,1 с.');
      break;
    case 'sample':
      if (action === 'insert') return next('shot');
      break;
    case 'shot':
      if (action !== 'check') break;
      if (!values.seen) return retry('Определи угол на дополнительном кадре в момент 50 мс. Он указан и в таблице кадров.');
      if (values.seen !== '162') return retry(values.seen === '342'
        ? '342° получилось бы при небольшом повороте назад. Посмотри на метку ниже оси колеса на кадре в момент 50 мс.'
        : '324° соответствует моменту 100 мс. Найди дополнительный кадр между 0 и 100 мс.');
      if (!values.speed) return retry('Теперь выбери скорость, при которой получится наблюдаемый угол.');
      if (values.speed !== 'fast') return retry('Угол 162° верный. При −1 об/с через 0,05 с метка осталась бы вверху. Попробуй вращение по часовой стрелке.');
      return next('speed');
    case 'speed':
      if (action === 'continue') return next('history');
      break;
    case 'history':
      if (action === 'both') return next('trace', 2);
      if (action === 'slow') return retry('Одно колебание подходит. В какую сторону груз пройдёт через центр спустя полтора периода?');
      if (action === 'fast') return retry('Три колебания подходят. Проверь и одно колебание за 2 с. Через полпериода груз проходит через центр влево.');
      break;
    case 'trace':
      if (action !== 'check') break;
      if (readNumber(values.extra) === null || readNumber(values.period) === null)
        return retry('Введи число пропущенных проходов через центр и период в секундах.');
      if (readNumber(values.extra) !== 4)
        return retry('Считай только проходы через центр между снимками в варианте B. Пропусти три снятых кадра и крайние положения.');
      if (readNumber(values.period) !== 2)
        return retry('Четыре дополнительных прохода исключают B. При следующем проходе груз движется в другую сторону. Когда направление станет прежним?');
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
        return retry('Введи оба угла от 0° до 360°, не включая 360°. Верхней точке соответствует 0. Вводи только числа.');
      if (rest !== 0) return retry('В покое метка остаётся на месте. Посмотри на угол в момент 0 мс.');
      if (moving !== angle(fan.rate, fan.sample))
        return retry('Для покоя угол верный. При вращении раздели время до нового кадра на время полного оборота и умножь эту долю на 360°.');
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
        <text x="180" y="${y - 33}" font-size="14">Центр</text>
        <text x="180" y="${y + 43}" font-size="15">${describe(p)}</text>
      </g>`}
    </g>`;
  }).join('');
}

function describe(p) {
  const place = p.centre ? 'Центр' : decimal(Math.round(Math.abs(p.x) * 1000) / 10) + ' % ' + (p.x > 0 ? 'правее' : 'левее');
  return place + ' · ' + (p.direction === 'turning' ? 'крайняя точка' : 'движение ' + directionLabel(p.direction));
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
  return frame.given ? 'Снимок' : frame.a ? 'Модель' : state.stage === 'finish' ? 'Вращение' : 'Доп. кадр';
}

function label(frame, state) {
  return [frame.time, source(frame, state), ...readings(frame, state).map((text, i) =>
    frame.a && state.stage !== 'history' ? (i ? 'B ' : 'A ') + text : text)].join(', ');
}

function viewer(state, list) {
  const compare = section(state.stage) === 1 && state.stage !== 'history';
  const headers = compare ? ['A', 'B'] : [state.stage === 'history' ? 'Груз' : 'Метка'];
  const caption = section(state.stage) === 1
    ? (compare ? 'Смещение от центра дано в процентах от амплитуды. Стрелки показывают направление движения.' : 'Стрелка показывает направление движения.')
    : 'Отсчитай угол жёлтой метки от верхней точки (0°) по часовой стрелке.';
  return `<section class="ws-view" aria-label="Просмотр кадров">
    <div class="ws-camera">
      <div class="ws-meta"><span data-source></span><strong data-time></strong><span data-reading></span></div>
      <div class="ws-scene" role="img"></div>
      <div class="ws-strip">${list.map((frame, i) => `<button type="button" data-frame="${i}" aria-label="${label(frame, state)}">
        ${picture(frame, state)}<span>${frame.time}</span></button>`).join('')}</div>
      <div class="ws-slider">
        <button type="button" data-action="prev" aria-label="Предыдущий кадр">‹</button>
        <input type="range" min="0" max="${list.length - 1}" step="1" value="${state.index}" aria-label="Выбрать кадр">
        <span data-count></span>
        <button type="button" data-action="next" aria-label="Следующий кадр">›</button>
      </div>
    </div>
    <p class="ws-caption">${caption}</p>
    <details><summary>Таблица кадров (${list.length})</summary>
      <table><caption>${compare ? 'Время, источник и движение в каждой модели' : 'Время, источник и наблюдение'}</caption>
        <thead><tr><th scope="col">Время</th>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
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
  return `<div class="ws-options">${button('slow', a)}${button('fast', b)}${button('both', 'Оба варианта')}</div>`;
}

function task(state) {
  const more = button('more', 'Добавить 10 кадров с шагом 100 мс');
  const extra = state.extra ? `<p class="ws-note">На дополнительных кадрах картина повторяется. Через 1 000 мс метка вернётся к 0° при обеих скоростях, совершив один оборот назад или девять вперёд. Каждые 100 мс разница в углах поворота растёт на целый оборот.</p>` : '';
  const count = 'За 2 с в варианте A груз совершает одно колебание, а в варианте B — три.';
  const fan = fans[state.fan];
  const check = '<button class="primary" type="submit">Проверить ответ</button>';
  switch (state.stage) {
    case 'wheel':
      return `<h3>Какие скорости согласуются со снимками?</h3>
        <p>Колесо вращается равномерно. При съёмке со скоростью 10 кадров в секунду кажется, что с каждым кадром метка смещается назад на 36°.</p>
        <p>Возможны только две скорости. Положительное направление — по часовой стрелке. Один оборот равен 360°.</p>
        ${choices('Только −1 об/с', 'Только +9 об/с')}`;
    case 'sample':
      return `<h3>Какой кадр поможет выбрать ответ?</h3>
        <p>Подходят обе скорости. Интервал между кадрами равен 100 мс (0,1 с).</p>
        <div class="ws-math">
          <div>−1 × 0,1 × 360° = −36°</div>
          <div>+9 × 0,1 × 360° = +324°</div>
        </div>
        <p>Если начать с верхней точки, в обоих случаях метка окажется на 324°. Выбери, что снять дальше.</p>
        ${extra}
        <div class="ws-options">${state.extra ? '' : more}${button('insert', 'Снять кадр в момент 50 мс', state.extra)}</div>`;
    case 'shot':
      return `<h3>Что попало в кадр?</h3>
        <p>Определи угол на дополнительном кадре в момент 50 мс. При какой постоянной скорости метка могла там оказаться?</p>
        <label>Угол в момент 50 мс<select name="seen">
          <option value="">Выбери угол</option><option value="342">342°</option><option value="162">162°</option><option value="324">324°</option>
        </select></label>
        <label>Скорость вращения колеса<select name="speed">
          <option value="">Выбери скорость</option><option value="slow">−1 об/с</option><option value="fast">+9 об/с</option>
        </select></label>${check}`;
    case 'speed':
      return `<h3>Колесо вращается по часовой стрелке</h3>
        <p>На снимке угол 162°. Такую картину при скорости <strong>+9 об/с</strong> получим за 50 мс (0,05 с). Другая скорость не подходит.</p>
        <div class="ws-math">
          <div>−1 × 0,05 × 360° = −18° ≡ 342°</div>
          <div>+9 × 0,05 × 360° = +162°</div>
        </div>
        <p>Положения метки отличаются на пол-оборота. Один снимок в нужный момент выявляет разницу.</p>
        ${extra || more}
        ${button('continue', 'Сравнить два колебания →', true)}`;
    case 'history':
      return `<h3>Сколько могло быть колебаний?</h3>
        <p>Груз совершает гармонические колебания. На трёх снимках в моменты 0, 1 и 2 с он проходит через центр вправо, влево и снова вправо.</p>
        <p>Рассмотри два варианта. ${count} Другие проходы через центр могли не попасть в кадр.</p>
        ${choices('Только A · 1 колебание', 'Только B · 3 колебания')}`;
    case 'trace':
      return `<h3>Что меняет одно слово?</h3>
        <p>Оба варианта согласуются со снимками. ${count} Передвигай ползунок и найди пропущенные проходы через центр.</p>
        <p class="ws-note">Нашлась запись<br>«На снимках показаны <strong>последовательные</strong> проходы через центр».</p>
        ${numeric('extra', 'Сколько всего дополнительных проходов через центр между снимками есть в варианте B?', 'раз')}
        ${numeric('period', 'Какой период согласуется с записью?', 'с')}${check}`;
    case 'period':
      return `<h3>Записи соответствует только A</h3>
        <p>Между соседними проходами через центр проходит полпериода. Чтобы снова пройти через центр вправо, грузу нужны два таких интервала.</p>
        <div class="ws-math"><div>A · 2 × 1 с = 2 с за колебание</div><div>B · 2 с ÷ 3 = ⅔ с за колебание</div></div>
        <p>В варианте B груз проходит через центр каждые ⅓ с. Дополнительные проходы приходятся на ⅓, ⅔, 4/3 и 5/3 с. Слово «последовательные» исключает все четыре.</p>
        ${button('continue', 'К вентилятору →', true)}`;
    case 'fan':
      return `<h3>Вентилятор неподвижен?</h3>
        <p>Камера делает снимки с интервалом ${fan.interval} мс. Метка всегда вверху. Вентилятор либо неподвижен, либо равномерно вращается по часовой стрелке со скоростью ${fan.rate} об/с.</p>
        <p>Предскажи угол в обоих случаях через <strong>${decimal(fan.sample)} мс</strong> после первого снимка. Укажи углы от 0° до 360°, не включая 360°. В секунде 1 000 мс.</p>
        ${numeric('rest', 'В покое', '°')}${numeric('moving', 'При скорости ' + fan.rate + ' об/с', '°')}${check}`;
    case 'finish': {
      const expected = angle(fan.rate, fan.sample);
      return `<h3>Одного кадра достаточно</h3>
        <p>Через ${decimal(fan.sample)} мс неподвижная метка осталась бы на 0°. На новом кадре видно ${expected}°, значит, вентилятор вращается.</p>
        <div class="ws-math">
          <div>${decimal(fan.sample)} мс = ${decimal(fan.sample / 1000)} с</div>
          <div>${fan.rate} × ${decimal(fan.sample / 1000)} × 360° = ${expected}°</div>
        </div>
        <p>За каждый интервал в ${fan.interval} мс вентилятор успевает сделать полный оборот. Выбери момент, когда предсказания различаются.</p>
        ${button('another', 'Изменить время съёмки', true)}`;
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
    get('[data-reading]').textContent = frame.a ? (state.stage === 'history' ? directionLabel(frame.a.direction) : 'A + B') : frame.angle + '°';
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
      <ol aria-label="Ход работы">${['Колесо', 'Груз', 'Вентилятор'].map((name, i) =>
        `<li ${part === i ? 'aria-current="step"' : ''}>${part > i || state.stage === 'finish' ? '✓' : i + 1} ${name}</li>`).join('')}</ol>
      ${button('reset', 'Заново')}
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
