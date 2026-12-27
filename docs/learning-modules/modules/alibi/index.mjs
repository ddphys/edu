const decimal = n => String(n).replace(".", ",");
// Integrate each decimal grid exactly to the displayed precision.
const cases = [
  {
    name: "Камеры", title: "Что доказывают снимки с камер?",
    given: "Автомобиль проехал по прямой мимо двух камер с интервалом ровно 6 с. Между камерами 60 м. На всём участке разрешена скорость до 12 м/с.",
    question: "Какие поездки согласуются с этими данными?",
    choices: ["Только без превышения", "Только с превышением", "И те и другие"], answer: 2,
    task: "Сохрани две поездки по 60 м. В одной соблюдай ограничение, в другой превысь скорость.",
    slots: ["Без превышения", "С превышением"], limit: 12, target: 60, max: 20, step: 0.1, unit: "м/с", sum: "м",
    conclusion: "Средняя скорость в обоих случаях равна 10 м/с. По снимкам можно найти площадь под графиком, но нельзя определить максимальную скорость. Возможны обе поездки. Одних снимков для доказательства нарушения недостаточно."
  },
  {
    name: "Замер", title: "Ещё один замер скорости",
    given: "Тележка движется вперёд. В моменты 0 с и 4 с её скорость равна 2 м/с. Между ними можно измерить скорость ещё один раз.",
    question: "Обязательно ли тележка проедет ровно 8 м?",
    choices: ["Да, ровно 8 м", "Нет, путь может быть другим"], answer: 1,
    task: "Сохрани все три показания. Построй два графика так, чтобы в первом случае тележка проехала ровно 8 м, а во втором — больше.",
    slots: ["Ровно 8 м", "Больше 8 м"], target: 8, max: 4, step: 0.1, unit: "м/с", sum: "м",
    conclusion: "Даже три одинаковых показания оставляют пробелы. Между замерами скорость могла вырасти, а затем вернуться к прежнему значению. Тогда путь был бы длиннее. Какая из поездок состоялась, мы по-прежнему не знаем."
  },
  {
    name: "Нагреватель", title: "Можно ли исключить скачок мощности?",
    given: "За 10 с нагреватель израсходовал все 600 Дж. Его мощность ни в один момент не должна превышать 100 Вт. Счётчик фиксирует только общую энергию.",
    task: "Построй два графика с расходом ровно 600 Дж каждый. Перед проверкой укажи, было ли превышение.",
    slots: ["В пределах нормы", "Выше нормы"], limit: 100, target: 600, max: 200, step: 1, unit: "Вт", sum: "Дж",
    conclusion: "Средняя мощность в обоих случаях равна 60 Вт. Площадь под графиком даёт энергию, ведь 1 Вт × 1 с = 1 Дж. По общей энергии нельзя установить максимальную мощность."
  }
];

const round = value => Math.round(value * 1000) / 1000;
const signed = value => value > 0 ? "+" + value : String(value);

export function readNumber(raw, max, digits) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const s = String(raw).trim().replace(",", ".");
  if (!/^\+?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) return null;
  const fraction = s.split(".")[1] || "";
  const n = Number(s);
  return /[1-9]/.test(fraction.slice(digits)) || n > max ? null : n;
}

export function newCase(id, checkpoint = 2) {
  if (![0, 1, 2].includes(id) || ![1, 2, 3].includes(checkpoint)) throw new RangeError("Неизвестная задача или точка замера");
  const times = [[0, 3, 6], [0, checkpoint / 2, checkpoint, (checkpoint + 4) / 2, 4], [0, 5, 10]][id];
  const initial = [[6, 8, 10], [2, 2, 2, 2, 2], [40, 60, 40]][id];
  return {
    id, times, raw: initial.map(String), editable: id === 1 ? [1, 3] : [0, 1, 2],
    prediction: null, saved: [null, null], cursor: times.at(-1) / 2, solved: false
  };
}

export function predict(state, choice) {
  if (state.prediction !== null || !Number.isInteger(choice) || !cases[state.id].choices?.[choice]) return false;
  state.prediction = choice;
  return true;
}

// The same integral drives the editor, both saved histories and the shared replay clock.
export function sample(times, rates, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > times.at(-1)) throw new RangeError("Время за пределами записи");
  let area = 0;
  let rate = rates[0];
  for (let i = 1; i < times.length && seconds > times[i - 1]; i++) {
    const dt = Math.min(seconds, times[i]) - times[i - 1];
    rate = rates[i - 1] + (rates[i] - rates[i - 1]) * dt / (times[i] - times[i - 1]);
    area += dt * (rates[i - 1] + rate) / 2;
  }
  return { rate: round(rate), area: round(area) };
}

export function inspect(state) {
  const { id, times, raw } = state;
  const spec = cases[id];
  const rates = times.map((_, i) => readNumber(raw[i], spec.max, id === 2 ? 0 : 1));
  const invalid = rates.findIndex((v, i) => v === null || (!state.editable.includes(i) && v !== 2));
  if (invalid >= 0) return { invalid, rates };
  const { area } = sample(times, rates, times.at(-1));
  const peak = Math.max(...rates);
  const gap = round(area - spec.target);
  const slot = id === 1 ? (gap < 0 ? -1 : Number(gap > 0)) : (gap === 0 ? Number(peak > spec.limit) : -1);
  return { invalid, rates, area, peak, gap, slot };
}

export function paired(state) {
  return state.saved.every(Boolean);
}

export function complete(state) {
  return paired(state) && (state.id !== 2 || state.solved);
}

function inputError(state, index) {
  const spec = cases[state.id];
  const rule = state.id === 2 ? "Введи целое число ватт." : "Допускается одна цифра после запятой.";
  return "Для момента " + state.times[index] + " с введи значение в диапазоне 0–" + spec.max + " " + spec.unit + ". " + rule;
}

export function save(state, claim) {
  const spec = cases[state.id];
  const result = inspect(state);
  const { invalid, slot, gap, peak, area } = result;
  const fail = message => ({ ok: false, message });
  if (state.id !== 2 && state.prediction === null) return fail("Сначала дай прогноз.");
  if (invalid >= 0) return fail(inputError(state, invalid));
  if (slot < 0) {
    const direction = gap < 0 ? "в меньшую сторону" : "в большую сторону";
    const hint = state.id === 2 ? "На каждом участке умножь среднюю мощность на длительность участка." :
      "Попробуй " + (gap < 0 ? "поднять" : "опустить") + " точку. Изменение промежуточной точки влияет на оба соседних участка.";
    return fail(decimal(area) + " " + spec.sum + " — отклонение на " + decimal(Math.abs(gap)) + " " + spec.sum + " " + direction + ". " + hint);
  }
  if (state.id === 2 && claim !== slot) {
    return fail("Расход энергии верный. Максимум — " + peak + " Вт. Нарушение есть только при мощности строго выше 100 Вт. Проверь свой выбор.");
  }
  if (state.saved[slot]) {
    const other = spec.slots[1 - slot];
    return fail(paired(state) ? "Оба графика сохранены. Начни задачу заново, чтобы построить новую пару." :
      "Такой график уже есть. Теперь построй график «" + other + "».");
  }
  state.saved[slot] = result;
  return { ok: true, message: "«" + spec.slots[slot] + "» — график сохранён. " + (paired(state) ? "Сравни оба графика ниже." : "Чтобы построить второй график, измени первый.") };
}

export function checkMinute(state, rawPower, rawEnergy) {
  if (state.id !== 2 || !paired(state)) return { ok: false, message: "Сначала построй оба графика для нагревателя." };
  const power = readNumber(rawPower, 200, 0);
  const energy = readNumber(rawEnergy, 9, 2);
  if (power === null || energy === null) return { ok: false, message: "Введи мощность от 0 до 200 Вт целым числом и энергию от 0 до 9 кДж с точностью до сотых." };
  if (power === 100) return { ok: false, message: "Так мощность остаётся постоянной. Измени её в середине интервала, чтобы опровергнуть утверждение." };
  const actual = sample([0, 30, 60], [100, power, 100], 60).area / 1000;
  if (energy !== actual) return { ok: false, message: "Для каждого из двух участков по 30 с найди среднее арифметическое мощностей на концах. Умножь на 30 с, сложи обе энергии и раздели на 1 000, чтобы получить кДж." };
  state.solved = true;
  return { ok: true, message: "Задача решена. При мощности " + power + " Вт в середине интервала и тех же показаниях на концах расход составит " + decimal(actual) + " кДж вместо 6 кДж. Двух крайних показаний недостаточно, чтобы найти расход энергии." };
}

// ViewBox coordinates stay fixed as the host resizes.
const xAt = (state, i) => 46 + 364 * state.times[i] / state.times.at(-1);
const yAt = (state, v) => 224 - 196 * v / cases[state.id].max;
const waiting = state => state.id !== 2 && state.prediction === null;
const preview = state => state.id === 1 && waiting(state);
const indices = state => state.times.map((_, i) => i).filter(i => !preview(state) || i === 0 || i === 4);

function chart(state) {
  const spec = cases[state.id];
  const limit = spec.limit;
  const levels = [0, 1, 2, 3, 4].map(i => spec.max * i / 4);
  const title = state.id === 2 ? "Мощность" : "Скорость";
  const fixed = state.id === 1;
  return `<div class="ab-plot">
    <div class="ab-key"><strong>${title} (${spec.unit})</strong>
      ${limit ? `<span class="ab-limit">Предел ${limit} ${spec.unit}</span>` : '<span>■ Измерено</span>'}
    </div>
    <svg data-graph viewBox="0 0 440 266" role="img" aria-label="График">
      ${levels.map(v => `<g transform="translate(0 ${yAt(state, v)})">
        <path class="ab-grid" d="M46 0H410"/><text x="34" y="6" text-anchor="end">${v}</text>
      </g>`).join("")}
      ${indices(state).map(i => `<g transform="translate(${xAt(state, i)} 0)">
        <path class="ab-grid" d="M0 28V224"/><text x="0" y="255" text-anchor="middle">${state.times[i]}</text>
      </g>`).join("")}
      <path class="ab-axes" d="M46 28V224H410"/>
      <path data-fill class="ab-fill"/>
      <path data-trace class="ab-trace"/>
      ${limit ? `<path data-excess class="ab-excess"/><path class="ab-dash" d="M46 ${yAt(state, limit)}H410"/>` : ""}
      ${indices(state).map(i => `<g data-knot="${i}">${fixed && !state.editable.includes(i)
        ? '<rect class="ab-fixed" x="-7" y="-7" width="14" height="14" rx="2"/>'
        : `<circle class="ab-dot" r="9"/>${waiting(state) ? "" : `<circle data-handle="${i}" class="ab-handle" r="24"/>`}`}
      </g>`).join("")}
    </svg>
    <div class="ab-caption"><span>${preview(state) ? "Два замера скорости" : waiting(state) ? "Пример поездки" : "Перетаскивай точки или вводи значения"}</span><strong>Время (с)</strong></div>
    <div data-summary class="ab-summary" aria-live="polite" aria-atomic="true"></div>
  </div>`;
}

function excess(state, rates, limit) {
  let d = "";
  for (let i = 1; i < rates.length; i++) {
    const a = rates[i - 1], b = rates[i];
    if (a <= limit && b <= limit) continue;
    const x0 = xAt(state, i - 1), x1 = xAt(state, i);
    const cross = a === b ? x0 : x0 + (x1 - x0) * (limit - a) / (b - a);
    const left = a <= limit ? cross : x0, right = b <= limit ? cross : x1;
    const y = yAt(state, limit);
    d += `M${left} ${y}V${yAt(state, Math.max(a, limit))}L${right} ${yAt(state, Math.max(b, limit))}V${y}Z`;
  }
  return d;
}

function draw(find, state) {
  const spec = cases[state.id];
  const { rates, invalid, peak, area, gap } = inspect(state);
  const good = invalid < 0 && !preview(state);
  const points = indices(state).filter(i => rates[i] !== null);
  const d = good ? "M" + points.map(i => xAt(state, i) + " " + yAt(state, rates[i])).join("L") : "";
  find("[data-fill]").setAttribute("d", good ? d + "V224H46Z" : "");
  find("[data-trace]").setAttribute("d", d);
  if (spec.limit) find("[data-excess]").setAttribute("d", good ? excess(state, rates, spec.limit) : "");
  for (const i of indices(state)) {
    const knot = find(`[data-knot="${i}"]`);
    knot.setAttribute("visibility", rates[i] === null ? "hidden" : "visible");
    knot.setAttribute("transform", `translate(${xAt(state, i)} ${yAt(state, rates[i])})`);
    find(`[data-value="${i}"]`)?.setAttribute("aria-invalid", String(rates[i] === null));
  }
  const graph = find("[data-graph]");
  const description = points.map(i => `${state.times[i]} с, ${decimal(rates[i])} ${spec.unit}`).join(". ");
  graph.setAttribute("aria-label", (good ? "Точки соединены отрезками. " : "Показания. ") + description);
  const calculation = find("[data-calculation]");
  if (calculation) {
    calculation.textContent = good ? rates.slice(1).map((v, j) => {
      const dt = state.times[j + 1] - state.times[j];
      return decimal(round(dt * (rates[j] + v) / 2)) + " м";
    }).join(" + ") + " = " + decimal(area) + " м" : "";
  }
  const summary = find("[data-summary]");
  if (invalid >= 0) {
    summary.textContent = inputError(state, invalid);
  } else if (preview(state)) {
    summary.textContent = "Скорость между замерами неизвестна.";
  } else if (state.id === 2) {
    summary.textContent = "Запас энергии · 600 Дж на 10 с";
  } else {
    const verdict = state.id === 1 ? "Максимум " + decimal(peak) + " м/с" : (peak > spec.limit ? "Выше нормы" : "В пределах нормы") + " · " + decimal(peak) + " м/с макс.";
    summary.textContent = `${decimal(area)} м · ${gap === 0 ? "Точно в цель" : decimal(signed(gap)) + " м от цели"} · ${verdict}`;
  }
}

function controls(state) {
  const spec = cases[state.id];
  if (waiting(state)) return `
    <div class="ab-tag">Сначала дай прогноз</div>
    ${state.id === 1 ? `<label class="ab-pick">Момент замера
      <select data-checkpoint>${[1, 2, 3].map(n => `<option value="${n}" ${n === 2 ? "selected" : ""}>${n} с</option>`).join("")}</select></label>` : ""}
    <strong>${spec.question}</strong>
    <div class="ab-choices">${spec.choices.map((label, i) =>
      `<button type="button" data-predict="${i}">${label}</button>`).join("")}</div>`;
  const heater = state.id === 2;
  return `
    ${state.id === 1 ? `<strong class="ab-observation">В момент ${state.times[2]} с прибор показывает 2 м/с.</strong>` : ""}
    <strong>${spec.task}</strong>
    <div class="ab-fields">
      ${state.editable.map(i => {
        const name = (heater ? "Мощность" : "Скорость") + " в момент " + state.times[i] + " с";
        return `<div class="ab-row">
          <span>${state.times[i]} с</span>
          <button type="button" data-adjust="${i}" data-delta="-1" aria-label="Уменьшить значение «${name}»">−</button>
          <input type="text" inputmode="${heater ? "numeric" : "decimal"}" maxlength="12" data-value="${i}" aria-label="${name}, ${spec.unit}" autocomplete="off">
          <button type="button" data-adjust="${i}" data-delta="1" aria-label="Увеличить значение «${name}»">+</button>
          <span>${spec.unit}</span></div>`;
      }).join("")}
    </div>
    <div class="ab-small">0–${spec.max} ${spec.unit} · ${heater ? "Целое число ватт" : "Шаг 0,1 м/с"} · Точки соединены отрезками</div>
    ${heater ? `<div class="ab-choices"><button type="button" class="primary" data-save="0">Проверить «В пределах нормы»</button>
      <button type="button" data-save="1">Проверить «Выше нормы»</button></div>` :
      `<button type="button" class="primary" data-save="">Сохранить поездку</button>`}
    <div data-feedback role="status"></div>
    ${heater ? "" : `<details><summary>Как изменить пройденный путь?</summary>
      <p>Путь равен площади закрашенной области. Для каждого отрезка графика умножь среднее арифметическое скоростей на концах на длительность участка. Сложи результаты.</p>
      <strong data-calculation></strong>
      <p>${state.id === 0 ? "Добейся средней скорости 10 м/с. Подними один конец графика, а другой опусти на столько же." : "Начни с горизонтальной прямой. Затем подними один кружок между неподвижными квадратами."}</p></details>`}`;
}

function minuteTask() {
  return `<div class="ab-minute">
    <strong>Новый прибор · Ограничение в 100 Вт снято</strong>
    <p>Известны только два показания мощности, в моменты 0 с и 60 с. Оба равны 100 Вт. При постоянной мощности расход составил бы 6 кДж. Докажи, что он может быть другим. Построй два отрезка с общей точкой при 30 с. Учти, что 1 кДж = 1 000 Дж.</p>
    <p class="ab-small">Задай мощность от 0 до 200 Вт целым числом. В значении энергии оставь не более двух знаков после запятой.</p>
    <div class="ab-answer">
      <label>Мощность при 30 с (Вт)<input data-power type="text" inputmode="numeric" maxlength="8" autocomplete="off"></label>
      <label>Вся энергия (кДж)<input data-energy type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>
      <button type="button" class="primary" data-minute>Проверить ответ</button>
    </div>
    <div data-result role="status"></div>
  </div>`;
}

function compare(state) {
  const spec = cases[state.id];
  const both = paired(state);
  const heater = state.id === 2;
  const correct = state.prediction === spec.answer;
  return `<div class="ab-notebook">
    <div class="ab-key"><strong>${heater ? "Графики" : "Поездки"} · сохранено ${state.saved.filter(Boolean).length}/2</strong>
      <span class="ab-small">${spec.unit} в моменты ${state.times.join(" / ")} с</span></div>
    ${state.saved.map((item, i) => `<div class="ab-record">
      <strong><span aria-hidden="true">${item ? "✓" : "○"}</span> ${spec.slots[i]}</strong>
      ${item ? `<span>${item.rates.map(decimal).join(" / ")}</span><b>${decimal(item.area)} ${spec.sum}</b>` : "<span>Свободно</span>"}
    </div>`).join("")}
    ${both ? `
      <div class="ab-replay">
        <label>Сравнить во времени <output data-clock></output>
          <input type="range" min="0" max="${state.times.at(-1)}" step="0.1" data-time aria-label="Общее время просмотра в секундах">
        </label>
        ${spec.slots.map((slot, i) => `<div class="ab-track">
          <strong>${slot}</strong>
          <svg viewBox="0 0 300 20" aria-hidden="true">
            <path d="M10 10H290" class="ab-rail"/>
            <path d="M10 1V19M290 1V19" class="ab-axes"/>
            <path data-progress="${i}" class="ab-line"/>
            <circle data-marker="${i}" cy="10" r="7"/>
          </svg>
          <span data-reading="${i}"></span>
        </div>`).join("")}
        <div class="ab-small">Передвигай ползунок времени. Обе шкалы охватывают диапазон 0–${decimal(Math.max(...state.saved.map(s => s.area)))} ${spec.sum}. Показания округлены до 0,001.</div>
      </div>
      <div class="ab-finding">
        ${heater ? "" : `<strong>${correct ? "Прогноз подтвердился" : "Прогноз не подтвердился"} · Твой выбор — «${spec.choices[state.prediction]}»</strong>`}
        <p>${spec.conclusion}</p>
        ${heater ? minuteTask() : `<button type="button" class="primary" data-next>Далее · ${cases[state.id + 1].name} →</button>`}
      </div>` : ""}
    </div>`;
}

function replay(find, state) {
  const spec = cases[state.id];
  const maxArea = Math.max(...state.saved.map(item => item.area));
  find("[data-clock]").textContent = decimal(state.cursor.toFixed(1)) + " с";
  state.saved.forEach(({ rates }, i) => {
    const { rate, area } = sample(state.times, rates, state.cursor);
    const x = 10 + 280 * area / maxArea;
    find(`[data-marker="${i}"]`).setAttribute("cx", x);
    find(`[data-progress="${i}"]`).setAttribute("d", "M10 10H" + x);
    find(`[data-reading="${i}"]`).textContent = `${decimal(area)} ${spec.sum} · ${decimal(rate)} ${spec.unit}`;
  });
}

function notify(node, result) {
  node.textContent = result.message;
  node.dataset.tone = result.ok ? "ok" : "retry";
}

export async function mount(root, ctx) {
  const find = selector => root.querySelector(selector);
  const states = cases.map((_, i) => newCase(i));
  let state = states[0];
  let unlocked = 0;
  let drag = null;

  function progress() {
    if (complete(state)) unlocked = Math.max(unlocked, Math.min(state.id + 1, 2));
    states.forEach((s, i) => {
      const button = find(`[data-case="${i}"]`);
      button.disabled = i > unlocked;
      button.textContent = (complete(s) ? "✓ " : (i + 1) + " ") + cases[i].name;
      button.setAttribute("aria-current", i === state.id ? "step" : "false");
    });
  }

  function showRecords() {
    find("[data-records]").innerHTML = compare(state);
    if (paired(state)) {
      find("[data-time]").value = String(state.cursor);
      replay(find, state);
    }
    if (state.solution) {
      find("[data-power]").value = state.solution.power;
      find("[data-energy]").value = state.solution.energy;
      if (state.solution.result) notify(find("[data-result]"), state.solution.result);
    }
    progress();
  }

  function render(focus = true) {
    drag = null;
    const spec = cases[state.id];
    root.innerHTML = `
      <div class="ab-top">
        <div class="ab-steps" role="group" aria-label="Исследования">
          ${cases.map((_, i) => `<button type="button" data-case="${i}"></button>`).join("")}
        </div>
        <button type="button" data-restart>Начать заново</button>
      </div>
      <h3 tabindex="-1">${spec.title}</h3>
      <p class="ab-given">${spec.given}</p>
      <div class="ab-work">
        ${chart(state)}
        <div class="ab-controls">${controls(state)}</div>
      </div>
      <div data-records></div>`;
    if (!waiting(state)) {
      for (const i of state.editable) find(`[data-value="${i}"]`).value = state.raw[i];
      showRecords();
    } else progress();
    draw(find, state);
    if (focus) find("h3").focus();
  }

  function edit(i, raw) {
    state.raw[i] = raw;
    find("[data-feedback]").textContent = "";
    draw(find, state);
  }

  function setRate(i, value) {
    const { max, step } = cases[state.id];
    const raw = String(round(Math.max(0, Math.min(max, Math.round(value / step) * step))));
    if (state.raw[i] === raw) return;
    find(`[data-value="${i}"]`).value = raw;
    edit(i, raw);
  }

  function adjust(i, delta) {
    const v = inspect(state).rates[i];
    if (v === null) {
      find(`[data-value="${i}"]`).focus();
      return;
    }
    setRate(i, v + delta * cases[state.id].step);
  }

  const listen = (event, handler) => root.addEventListener(event, handler, { signal: ctx.signal });
  listen("click", event => {
    const button = event.target.closest("button");
    if (!button || !root.contains(button) || button.disabled) return;
    const data = button.dataset;
    if ("case" in data || "next" in data) {
      const id = "next" in data ? state.id + 1 : Number(data.case);
      if (id > unlocked || id === state.id) return;
      state = states[id];
      render();
    } else if ("restart" in data) {
      state = states[state.id] = newCase(state.id);
      render();
    } else if ("predict" in data) {
      if (state.id === 1) state = states[1] = newCase(1, Number(find("[data-checkpoint]").value));
      if (predict(state, Number(data.predict))) render();
    } else if ("adjust" in data) {
      adjust(Number(data.adjust), Number(data.delta));
    } else if ("save" in data) {
      const result = save(state, Number(data.save));
      notify(find("[data-feedback]"), result);
      if (result.ok) showRecords();
    } else if ("minute" in data) {
      const power = find("[data-power]").value;
      const energy = find("[data-energy]").value;
      const result = checkMinute(state, power, energy);
      state.solution = { power, energy, result };
      notify(find("[data-result]"), result);
      progress();
    }
  });

  listen("input", ({ target }) => {
    if ("value" in target.dataset) edit(Number(target.dataset.value), target.value);
    else if ("time" in target.dataset) {
      state.cursor = Number(target.value);
      replay(find, state);
    } else if ("power" in target.dataset || "energy" in target.dataset) {
      state.solved = false;
      state.solution = { power: find("[data-power]").value, energy: find("[data-energy]").value };
      progress();
      find("[data-result]").textContent = "";
    }
  });

  listen("keydown", event => {
    if (!("value" in event.target.dataset) || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    adjust(Number(event.target.dataset.value), event.key === "ArrowUp" ? 1 : -1);
  });

  listen("pointerdown", event => {
    if (drag || event.button !== 0 || !("handle" in event.target.dataset)) return;
    const graph = find("[data-graph]");
    graph.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, i: Number(event.target.dataset.handle), graph };
    event.preventDefault();
  });
  listen("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const rect = drag.graph.getBoundingClientRect();
    if (!rect.height) return;
    const y = 266 * (event.clientY - rect.top) / rect.height;
    setRate(drag.i, (224 - y) * cases[state.id].max / 196);
  });
  const release = event => {
    if (drag?.id === event.pointerId) drag = null;
  };
  listen("pointerup", release);
  listen("pointercancel", release);
  listen("lostpointercapture", release);
  render(false);
}
