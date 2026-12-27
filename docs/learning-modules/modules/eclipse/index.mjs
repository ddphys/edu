const horizon = 12;
const scenarios = {
  orbit: { title: "Орбита", periods: [2, 3, 6] },
  practice: { title: "Тренировка", periods: [2, 4] },
  beacon: { title: "Маяк", periods: [4, 6] }
};

function model(id) {
  if (!Object.hasOwn(scenarios, id)) throw new RangeError("Неизвестное задание");
  return scenarios[id];
}

export function signalAt(period, time) {
  if (!Number.isSafeInteger(period) || period <= 0 ||
      !Number.isSafeInteger(time) || time < 0) throw new RangeError("Неверный период или момент времени");
  return time % period === 0;
}

function calendar(times) {
  if (!Array.isArray(times) || new Set(times).size !== times.length ||
      [...times].some(t => !Number.isInteger(t) || t < 1 || t > horizon)) {
    throw new RangeError("Выбери разные целые числа от 1 до 12");
  }
  return [...times].sort((a, b) => a - b);
}

function pairs(periods, times) {
  return periods.flatMap((a, i) => periods.slice(i + 1).map(b => ({
    a, b, differences: times.filter(t => signalAt(a, t) !== signalAt(b, t))
  })));
}

export function coverage(id, times) {
  const compared = pairs(model(id).periods, calendar(times));
  return { compared, safe: compared.every(pair => pair.differences.length >= 2) };
}

function observe(periods, times, lost, truth) {
  const readings = times.map(t => t === lost ? null : signalAt(truth, t));
  const fits = periods.filter(p => times.every((t, i) =>
    readings[i] === null || signalAt(p, t) === readings[i]));
  return { lost, truth, readings, fits };
}

export function replay(id, times, lost, truth) {
  const { periods } = model(id);
  const ordered = calendar(times);
  if (!ordered.includes(lost) || !periods.includes(truth)) throw new RangeError("Неверные параметры повтора");
  return observe(periods, ordered, lost, truth);
}

// A failure needs a possible true period and a loss that hides its distinction.
export function attack(id, times) {
  const { periods } = model(id);
  const ordered = calendar(times);
  if (!ordered.length) throw new RangeError("Сначала выбери момент съёмки");
  const trials = [];
  for (const lost of ordered) {
    const clear = ordered.filter(t => t !== lost);
    const distances = pairs(periods, clear).map(pair => pair.differences.length);
    for (const truth of periods) {
      const row = observe(periods, ordered, lost, truth);
      const nearest = Math.min(...periods.filter(p => p !== truth).map(p =>
        clear.filter(t => signalAt(p, t) !== signalAt(truth, t)).length));
      trials.push({ row, nearest, total: distances.reduce((x, y) => x + y, 0) });
    }
  }
  trials.sort((a, b) => b.row.fits.length - a.row.fits.length ||
    a.nearest - b.nearest || a.total - b.total || a.row.lost - b.row.lost);
  const first = trials[0];
  const tied = trials.filter(t => t.row.lost === first.row.lost &&
    t.row.fits.length === first.row.fits.length && t.nearest === first.nearest && t.total === first.total);
  return tied[Math.floor(ordered.reduce((x, y) => x + y, 0) / 4) % tied.length].row;
}

export function census(id) {
  const { periods } = model(id);
  const all = Array.from({ length: horizon }, (_, i) => i + 1);
  const counts = Array.from({ length: horizon + 1 }, () => ({ tried: 0, safe: 0 }));
  let minimum = Infinity;
  const examples = [];
  for (let mask = 0; mask < 2 ** horizon; mask++) {
    const times = all.filter(t => mask & (1 << (t - 1)));
    const n = times.length;
    counts[n].tried++;
    if (pairs(periods, times).some(pair => pair.differences.length < 2)) continue;
    counts[n].safe++;
    if (n < minimum) {
      minimum = n;
      examples.length = 0;
    }
    if (n === minimum) examples.push(times);
  }
  return { minimum, counts, examples };
}

const reasons = [
  "Каждый выбранный момент кратен ровно одному из возможных периодов.",
  "Моменты разные, поэтому и вспышки должны различаться.",
  "Хватит одного решающего момента, ведь пропасть может только один снимок.",
  "Вспышка, общая для обоих периодов, указывает на период маяка."
];
const labels = ["Только 4 с", "Только 6 с", "Оба периода", "Ни один"];

function outcome(t) {
  const [a, b] = scenarios.beacon.periods.map(p => signalAt(p, t));
  return a ? (b ? 2 : 0) : (b ? 1 : 3);
}

export function gradeBeacon(times, predictions, reason) {
  const ordered = calendar(times);
  if (ordered.length !== 2 || !Array.isArray(predictions) || predictions.length !== 2 ||
      ![...predictions, reason].every(v => Number.isInteger(v) && v >= 0 && v < 4)) {
    throw new RangeError("Выбери два момента, оба прогноза и объяснение");
  }
  const actual = times.map(outcome);
  const wrong = times.filter((t, i) => actual[i] !== predictions[i]);
  const { safe } = coverage("beacon", ordered);
  return { actual, wrong, safe, correct: safe && wrong.length === 0 && reason === 0 };
}

export function initial(id = "orbit") {
  model(id);
  return { id, times: [], phase: "plan", trial: null, chosen: [], checked: false,
    predictions: [], reason: null, review: null, loss: null };
}

function toggle(values, value) {
  return values.includes(value) ? values.filter(v => v !== value)
    : [...values, value].sort((a, b) => a - b);
}

export function transition(state, action, value) {
  const { id, phase, times, chosen, trial } = state;
  const beacon = id === "beacon";
  if (action === "switch") return value === id ? state : initial(value);
  if (action === "reset") return initial(id);
  if (action === "edit") return { ...initial(id), times };
  if (phase === "plan") {
    if (action === "pick") {
      const next = calendar(toggle(times, value));
      if (beacon && next.length > 2) return state;
      return { ...initial(id), times: next };
    }
    if (!beacon && action === "lock" && times.length) {
      const result = attack(id, times);
      return { ...state, trial: result, phase: "identify", loss: result.lost };
    }
    if (beacon && times.length === 2) {
      if (action === "reason" && (value === null || Object.hasOwn(reasons, value) && Number.isInteger(value))) {
        return { ...state, reason: value, review: null };
      }
      if (action === "predict" && times.includes(value.time) &&
          (value.answer === null || Number.isInteger(value.answer) && Object.hasOwn(labels, value.answer))) {
        const predictions = times.map((t, i) => t === value.time ? value.answer : state.predictions[i] ?? null);
        return { ...state, predictions, review: null };
      }
      if (action === "test" && ready(state)) {
        return { ...state, review: gradeBeacon(times, state.predictions, state.reason) };
      }
    }
  }
  if (phase === "identify") {
    if (action === "choose" && model(id).periods.includes(value)) {
      return { ...state, chosen: toggle(chosen, value), checked: false };
    }
    if (action === "check" && chosen.length) {
      const correct = chosen.length === trial.fits.length && chosen.every(p => trial.fits.includes(p));
      return { ...state, checked: true, phase: correct ? "report" : phase };
    }
  }
  if (phase === "report" && action === "loss" && times.includes(value)) return { ...state, loss: value };
  return state;
}

function ready(state) {
  return state.reason !== null && state.predictions.length === 2 && state.predictions.every(Number.isInteger);
}

function list(values, joiner = "и") {
  return values.length < 2 ? values.join("") :
    values.slice(0, -1).join(", ") + " " + joiner + " " + values.at(-1);
}

function scene(beacon) {
  const dust = Array.from({ length: 44 }, (_, i) =>
    `<circle cx="${(17 + 97 * i) % 234}" cy="${(7 + i * i * 19) % 129}" r="${i % 5 ? .65 : 1.3}"/>`).join("");
  const glow = Array.from({ length: 20 }, (_, i) =>
    `<circle cx="117" cy="65" r="${32 + i * 1.8}" fill="${beacon ? "#50edff" : "#ffb642"}" opacity=".038"/>`).join("");
  return `<svg viewBox="0 0 234 132" aria-hidden="true">
    <g fill="#c6e8ff" opacity=".74">${dust}</g>${glow}
    ${beacon ? `<g stroke="#74e9ff" fill="его нет" stroke-width="2.5">
      <path d="M92 42Q70 65 92 88M142 42Q164 65 142 88"/>
      <path d="M80 32Q49 65 80 98M154 32Q185 65 154 98" opacity=".7"/>
      <path d="M68 22Q27 65 68 108M166 22Q207 65 166 108" opacity=".4"/>
      <circle cx="117" cy="65" r="13" fill="#dcffff"/>
      <path d="M109 65H125M117 57V73" stroke="#146981"/></g>`
      : `<circle cx="117" cy="65" r="41" fill="#fa943d"/>
      <circle cx="115" cy="63" r="39" fill="#ffc359"/>
      <circle cx="111" cy="59" r="33" fill="#ffda77"/>
      <path d="M88 51Q96 33 115 34M99 77Q116 92 143 73" fill="его нет" stroke="#ffe9a1" stroke-width="4" stroke-linecap="round"/>
      <path d="M9 85L225 45M216 42L225 45L218 51" fill="его нет" stroke="#fef9d4" stroke-dasharray="4 4"/>
      <circle cx="130" cy="63" r="13" fill="#0b1634" stroke="#ffe896" stroke-width="1.6"/>
      <path d="M121 60Q124 52 132 53" fill="его нет" stroke="#395070" stroke-width="2"/>`}
  </svg>`;
}

function activity(id) {
  const beacon = id === "beacon";
  const { periods } = model(id);
  const names = list(periods, "или");
  return `<div class="modes" role="group" aria-label="Задание">
      ${Object.entries(scenarios).map(([key, scenario]) =>
        `<button type="button" data-act="switch" data-id="${key}" aria-pressed="${key === id}">${scenario.title}</button>`).join("")}
    </div>
    <h3 tabindex="-1" data-intro>${beacon ? "Можно ли определить период маяка по любому из двух снимков?" : "Сколько ночей нужно, чтобы гарантированно найти ответ?"}</h3>
    <p>${beacon
      ? `В момент 0 с маяк вспыхнул. Дальше он вспыхивает каждые <strong>${names} с</strong>. Выбери ровно два момента. Любой из двух снимков может пропасть.`
      : `В день 0 планета прошла перед своей звездой. Прохождение повторяется с периодом <strong>${names} сут</strong>. Определи период, даже если в одну из выбранных ночей звезду закроет облако.`}</p>
    <section class="sky" aria-label="План съёмки">
      <div class="reference">${scene(beacon)}
        <span>${beacon ? "0 с · Была вспышка" : "День 0 · Было прохождение"}</span>
      </div>
      <div class="planner">
        <div class="skyline"><strong>${beacon ? "Секунды" : "Ночи"}</strong><span data-count></span></div>
        <div class="slots" role="group" aria-label="${beacon ? "Выбери два момента времени" : "Выбери ночи"}">
          ${Array.from({ length: horizon }, (_, i) => `<button type="button" data-act="pick" data-n="${i+1}">${i+1}<span aria-hidden="true"></span></button>`).join("")}
        </div>
        <div class="selection" data-selection aria-live="polite"></div>
      </div>
    </section>
    <p class="fine">${beacon
      ? "Делай снимки в целые секунды. На сохранившемся снимке видно, была ли вспышка."
      : "В каждый выбранный день делай один снимок в то же время, что и в день 0. По ясному снимку видно, проходит ли планета перед звездой."}
      Считай период строго постоянным, события краткими, а время съёмки точным. Известно, какой снимок пропал. По нему нельзя сделать выводов.</p>
    <div data-body></div>`;
}

function mark(reading) {
  const [symbol, word] = reading === null ? ["×", "Нет снимка"] :
    reading ? ["●", "Прохождение"] : ["○", "Нет прохождения"];
  return `<span aria-hidden="true">${symbol}</span><span class="sr">${word}</span>`;
}

function predictions(state, record) {
  const { id, times } = state;
  if (!times.length) return '<p class="empty">Выбери ночь, чтобы сравнить прогнозы для разных орбит.</p>';
  const locked = Boolean(record);
  const partitions = times.length <= 6 ? [times] : [times.slice(0, 6), times.slice(6)];
  return `<div class="matrix">
    <div class="legend"><strong>${locked ? "Сравни с наблюдениями" : "Прогнозы по орбитам"}</strong>
      <span>● Прохождение &nbsp; ○ Нет прохождения ${locked ? " &nbsp; × Снимок потерян" : ""}</span></div>
    <div class="tables">${partitions.map(block => {
      const col = t => record?.lost === t ? ' class="lost"' : "";
      const cells = fn => block.map(t => `<td${col(t)}>${mark(fn(t))}</td>`).join("");
      return `<table>
        <caption class="sr">Прогнозы для периодов в сутках${locked ? " и результаты наблюдений" : ""}, ночи ${list(block)}</caption>
        <thead><tr><th scope="col">Ночь</th>${block.map(t => `<th scope="col"${col(t)}>${t}</th>`).join("")}</tr></thead>
        <tbody>${model(id).periods.map(p => `<tr><th scope="row">${p} сут</th>${cells(t => signalAt(p, t))}</tr>`).join("")}
        ${locked ? `<tr class="record"><th scope="row">Снимок</th>${cells(t => record.readings[times.indexOf(t)])}</tr>` : ""}</tbody>
      </table>`;
    }).join("")}</div></div>`;
}

function mistake({ chosen, trial, times }) {
  const extra = chosen.find(p => !trial.fits.includes(p));
  if (extra) {
    const index = times.findIndex((t, i) => trial.readings[i] !== null && signalAt(extra, t) !== trial.readings[i]);
    return `Ночь ${times[index]} исключает период ${extra} сут. На снимке ${trial.readings[index] ? "есть прохождение" : "нет прохождения"}, а по прогнозу для этой орбиты ${trial.readings[index] ? "его нет" : "оно есть"}. Проверь каждую ясную ночь.`;
  }
  return "Подходит ещё один период. Не учитывай столбец с потерянным снимком. Если потеряны все снимки, возможен любой период.";
}

function proof(id, times, stats) {
  const { compared, safe } = coverage(id, times);
  const { minimum, counts, examples } = stats;
  const full = pairs(model(id).periods, Array.from({length: horizon}, (_, i) => i + 1));
  const groups = id === "orbit" ? full.filter(pair => pair.b === 6) : full;
  const n = times.length;
  const total = counts.slice(0, minimum).reduce((sum, item) => sum + item.tried, 0);
  return `<section class="proof">
    <h4>${safe ? n === minimum ? "Минимум достигнут" : "План надёжен, но его можно сократить" : "План может подвести"} · Выбрано ночей — ${n}</h4>
    <p>Для каждой пары периодов нужно <strong>хотя бы два различия</strong>. Единственное различие может скрыть облако. Если различий нет, не поможет и ясное небо.</p>
    <table><caption class="sr">Различия до потери снимка</caption>
      <thead><tr><th scope="col">Периоды</th><th scope="col">Ночи с разными прогнозами</th><th scope="col">Всего</th></tr></thead>
      <tbody>${compared.map(({a,b,differences:d}) =>
        `<tr><th scope="row">${a} и ${b} сут</th><td>${d.join(", ") || "Нет"}</td><td class="${d.length >= 2 ? "pass" : "warn"}">${d.length} ${d.length >= 2 ? "✓" : "✕"}</td></tr>`).join("")}</tbody>
    </table>
    <h4>Почему нужно не меньше ${minimum} ночей</h4>
    <p>${groups.map(({a,b,differences:d}) =>
      `Орбиты с периодами ${a} и ${b} сут можно различить только в ночи ${list(d)}.`).join(" ")}
      ${groups.length > 1 ? "Эти наборы не пересекаются. Возьми по две ночи из каждого. Все четыре ночи также различают орбиты с периодами 2 и 3 суток." : "Выбери любые две из этих ночей. Хотя бы одно различие сохранится."}</p>
    <details><summary>Проверить все планы · ${counts.reduce((sum,c) => sum+c.tried,0).toLocaleString("ru-RU")}</summary>
      <p>Из ${total} более коротких планов не подходит ни один. При числе ночей ${minimum} проверку на два различия для каждой пары проходят ${counts[minimum].safe} из ${counts[minimum].tried} планов.</p>
      <strong>Все самые короткие надёжные планы</strong>
      <ul>${examples.map(days => `<li>${days.join(" · ")}</li>`).join("")}</ul>
      <table><caption class="sr">Результаты по числу ночей</caption>
        <thead><tr><th scope="col">Ночи</th><th scope="col">Планы</th><th scope="col">Надёжные</th></tr></thead>
        <tbody>${counts.map(({tried, safe}, size) =>
          `<tr><th scope="row">${size}</th><td>${tried}</td><td>${safe}</td></tr>`).join("")}</tbody>
      </table>
    </details>
  </section>`;
}

function orbitPanel(state, stats) {
  const { phase, id, trial, times, loss } = state;
  if (phase === "plan") {
    return `<div class="actions">
      <button type="button" class="primary" data-act="lock" ${times.length ? "" : "disabled"}>Утвердить план</button>
      <button type="button" data-act="reset" ${times.length ? "" : "disabled"}>Очистить</button>
    </div>
    <p class="fine">Когда ты утвердишь план, программа выберет орбиту и облачную ночь так, чтобы осталось как можно больше возможных периодов.</p>
    ${id === "practice" ? "<p class=\"fine\">Подсказка · Сравни числа, кратные 2, с числами, кратными 4. В какие ночи снимки будут разными?</p>" : ""}
    ${predictions(state)}`;
  }
  if (phase === "identify") {
    return `<h4 data-focus tabindex="-1">Снимок за ночь ${trial.lost} потерян. Какие периоды ещё подходят?</h4>
      ${predictions(state, trial)}
      <fieldset><legend>Отметь все периоды, которые согласуются со всеми ясными снимками.</legend>
        <div class="choices">${model(id).periods.map(p =>
          `<label><input type="checkbox" data-choice="${p}"> ${p} сут</label>`).join("")}</div>
      </fieldset>
      <div class="actions"><button type="button" class="primary" data-act="check" disabled>Проверить периоды</button>
        <button type="button" data-act="edit">Изменить план</button></div>
      <div role="status" data-error></div>`;
  }
  const record = replay(id, times, loss, trial.truth);
  const count = trial.fits.length;
  return `<h4 data-focus tabindex="-1">Верно · ${count > 1 ? "Подходит несколько периодов" : "Подходит один период"}</h4>
    <p>Без снимка за ночь ${trial.lost} ${count > 1 ? `периоды ${list(trial.fits)} сут дают одинаковые результаты. По оставшимся наблюдениям их не различить.` : `подходит только орбита с периодом ${trial.truth} сут. Если вместо него потерять любой другой снимок, ответ тоже будет однозначным.`}</p>
    <div class="actions">
      <button type="button" class="primary" data-act="edit">Изменить план</button>
      <button type="button" data-act="reset">Начать заново</button>
      <button type="button" data-act="switch" data-id="${id === "practice" ? "orbit" : "beacon"}">${id === "practice" ? "Попробовать три периода" : "Перейти к маяку"} →</button>
    </div>
    ${proof(id, times, stats)}
    <div class="replay">
      <h4>Повторить с тем же периодом ${trial.truth} сут</h4>
      <label>Скрыть ночь <select data-loss>${times.map(t =>
        `<option value="${t}" ${t === loss ? "selected" : ""}>${t}${t === trial.lost ? " (исходный выбор)" : ""}</option>`).join("")}</select></label>
      <div data-replay aria-live="polite">${reviewRecord(state, record)}</div>
    </div>`;
}

function reviewRecord(state, record) {
  return `<p>Без снимка за ночь ${record.lost} остаются такие варианты периода — <strong>${list(record.fits, "или")} сут</strong>.</p>${predictions(state, record)}`;
}

function beaconPanel(state) {
  const { times } = state;
  if (times.length < 2) {
    return `<p class="empty">Выбери ${times.length ? "ещё один момент" : "два момента"}, чтобы предсказать, при каких периодах будет вспышка.</p>`;
  }
  return `<form><fieldset class="beacon-answers">
    <legend>При каких периодах маяк вспыхнет в каждый из выбранных моментов?</legend>
    ${times.map(t => `<label>В момент ${t} с
      <select data-predict="${t}"><option value="">Выбери прогноз</option>
      ${labels.map((v, i) => `<option value="${i}">${v}</option>`).join("")}</select>
    </label>`).join("")}
    </fieldset>
    <fieldset class="reasons">
      <legend>Почему для ответа хватит любого из двух снимков?</legend>
      ${[2,1,0,3].map(i => `<label><input type="radio" name="eclipse-reason" data-reason="${i}">${reasons[i]}</label>`).join("")}
    </fieldset></form>
    <div class="actions"><button type="button" class="primary" data-act="test" disabled>Проверить снимки</button>
      <button type="button" data-act="reset">Начать заново</button></div>
    <div data-review role="status"></div>`;
}

function beaconReview({ review, times, reason }) {
  if (!review) return "";
  const { actual, wrong, safe, correct } = review;
  const facts = times.map((t, i) => {
    const [a,b] = scenarios.beacon.periods;
    const event = actual[i] === 2 ? "при обоих периодах будет вспышка" : actual[i] === 3 ? "ни при одном периоде вспышки не будет" :
      `вспышка означает период ${actual[i] ? b : a} с, а её отсутствие — ${actual[i] ? a : b} с`;
    return `<li>В момент ${t} с ${event}.</li>`;
  }).join("");
  let result;
  if (correct) result = "Достаточно любого снимка. Оба прогноза и объяснение верны.";
  else if (!safe) {
    const bad = times[actual.findIndex(n => n > 1)];
    result = `Если останется только снимок в момент ${bad} с, оба периода дадут один прогноз. Сними выбор с этого момента и попробуй другой.`;
  } else if (wrong.length) result = `Моменты выбраны верно. Проверь прогноз для ${wrong[0]} с по числам, кратным 4 и 6.`;
  else result = [
    "", "Даже в разные моменты оба периода могут дать одинаковые результаты.",
    "Пропасть может как раз единственный решающий снимок.",
    "Если при обоих периодах есть вспышка, различить их не получится."
  ][reason] + " Выбери другое объяснение.";
  return `<div class="feedback ${correct ? "pass" : "warn"}"><strong>${result}</strong><ul>${facts}</ul>
    ${correct ? "<p>Единственный снимок может пропасть. Поэтому нужны хотя бы два, даже если оба проверяют один и тот же период.</p>" : ""}</div>`;
}

export async function mount(root, ctx) {
  let state = initial();
  const cache = new Map();
  const find = selector => root.querySelector(selector);
  const each = (selector, fn) => root.querySelectorAll(selector).forEach(fn);
  const body = () => find("[data-body]");
  const options = { signal: ctx.signal };

  function updateSky() {
    const { id, times, phase, loss } = state;
    const beacon = id === "beacon";
    const locked = phase !== "plan";
    find("[data-count]").textContent = beacon ? `Выбрано ${times.length} из 2` :
      `Выбрано ночей — ${times.length}${locked ? " · потерян 1 снимок" : ""}`;
    each("[data-act=pick]", button => {
      const t = Number(button.dataset.n);
      const on = times.includes(t);
      const missing = loss === t;
      button.setAttribute("aria-label", `${beacon ? t + " с" : "Ночь " + t}${missing ? ", снимок потерян" : ""}`);
      button.setAttribute("aria-pressed", String(on));
      button.disabled = locked || (beacon && !on && times.length === 2);
      button.classList.toggle("occluded", missing);
      button.querySelector("span").textContent = missing ? "×" : on ? "✓" : "";
    });
    find("[data-selection]").textContent = times.length
      ? `${beacon ? "Секунды" : "Выбраны ночи"} · ${times.join(", ")}${locked ? "  /  Потерян снимок за ночь " + loss : beacon && times.length === 2 ? "  /  Для замены сними выбор" : ""}`
      : "Выбери номер, чтобы запланировать снимок.";
  }

  function render(action) {
    const { id, phase, trial, loss } = state;
    const fresh = action === "open" || action === "switch";
    if (fresh) root.innerHTML = activity(id);
    if (action === "choose" || (action === "check" && phase === "identify")) {
      find("[data-act=check]").disabled = !state.chosen.length;
      const error = find("[data-error]");
      error.className = state.checked ? "feedback warn" : "";
      error.textContent = state.checked ? mistake(state) : "";
      return;
    }
    if (["predict", "reason", "test"].includes(action)) {
      find("[data-act=test]").disabled = !ready(state);
      find("[data-review]").innerHTML = beaconReview(state);
      return;
    }
    updateSky();
    if (action === "loss") {
      find("[data-replay]").innerHTML = reviewRecord(state, replay(id, state.times, loss, trial.truth));
      return;
    }
    if (phase === "report" && !cache.has(id)) cache.set(id, census(id));
    body().innerHTML = id === "beacon" ? beaconPanel(state) : orbitPanel(state, cache.get(id));
    if (action === "switch") find("[data-intro]").focus();
    if (action === "edit" || action === "reset") find("[data-act=pick]").focus();
    if (action === "lock" || action === "check") find("[data-focus]").focus();
  }

  function send(action, value) {
    const next = transition(state, action, value);
    if (next === state) return;
    state = next;
    render(action);
  }

  root.addEventListener("click", event => {
    const button = event.target.closest("button[data-act]");
    if (!button || !root.contains(button) || button.disabled) return;
    event.preventDefault();
    send(button.dataset.act, button.dataset.id ?? Number(button.dataset.n));
  }, options);
  root.addEventListener("change", event => {
    const input = event.target;
    const data = input.dataset;
    if ("choice" in data) send("choose", Number(data.choice));
    if ("loss" in data) send("loss", Number(input.value));
    if ("predict" in data) send("predict", {
      time: Number(data.predict), answer: input.value === "" ? null : Number(input.value)
    });
    if ("reason" in data) send("reason", Number(data.reason));
  }, options);
  render("open");
}
