// Integrate each decimal grid exactly to the displayed precision.
const cases = [
  {
    name: "Cameras", title: "What do the cameras prove?",
    given: "A car passes two cameras 60 m apart, exactly 6 s apart. It travels straight ahead. The speed limit is 12 m/s throughout.",
    question: "Which trips could fit that record?",
    choices: ["Only legal trips", "Only speeding trips", "Both kinds"], answer: 2,
    task: "Save two 60 m trips. Stay within the limit on one and exceed it on the other.",
    slots: ["Legal", "Speeding"], limit: 12, target: 60, max: 20, step: 0.1, unit: "m/s", sum: "m",
    conclusion: "Both trips average 10 m/s. The cameras fix the area under the graph, but they miss the peak. Either trip is possible. The record alone cannot prove speeding."
  },
  {
    name: "Checkpoint", title: "One more speed reading",
    given: "A cart moves forward. Its speed is 2 m/s at 0 s and 4 s. You can measure it once more in between.",
    question: "Must the cart cover exactly 8 m?",
    choices: ["Yes, exactly 8 m", "No, it could differ"], answer: 1,
    task: "Keep all three readings. Save one trip of exactly 8 m and another that goes farther.",
    slots: ["Exactly 8 m", "Over 8 m"], target: 8, max: 4, step: 0.1, unit: "m/s", sum: "m",
    conclusion: "Even three identical readings leave gaps. A rise between readings adds distance without changing any measured speed. The longer trip is possible. We still do not know which trip happened."
  },
  {
    name: "Heater", title: "Can the meter rule out a surge?",
    given: "A heater uses its entire 600 J budget in 10 s. Its power must never exceed 100 W. The meter records only the total energy.",
    task: "Build two histories using exactly 600 J each. Classify each before checking it.",
    slots: ["Within limit", "Over limit"], limit: 100, target: 600, max: 200, step: 1, unit: "W", sum: "J",
    conclusion: "Both histories average 60 W. The area gives energy because 1 W × 1 s = 1 J. The total leaves the peak uncertain."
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
  if (![0, 1, 2].includes(id) || ![1, 2, 3].includes(checkpoint)) throw new RangeError("Unknown case or reading");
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
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > times.at(-1)) throw new RangeError("Time outside record");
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
  const rule = state.id === 2 ? "Use whole watts." : "Use at most one decimal place.";
  return "At " + state.times[index] + " s, enter 0–" + spec.max + " " + spec.unit + ". " + rule;
}

export function save(state, claim) {
  const spec = cases[state.id];
  const result = inspect(state);
  const { invalid, slot, gap, peak, area } = result;
  const fail = message => ({ ok: false, message });
  if (state.id !== 2 && state.prediction === null) return fail("Make a prediction first.");
  if (invalid >= 0) return fail(inputError(state, invalid));
  if (slot < 0) {
    const direction = gap < 0 ? "short" : "over";
    const hint = state.id === 2 ? "Use each interval’s mean power times its duration." :
      "Try a " + (gap < 0 ? "higher" : "lower") + " point. A middle point affects both adjacent segments.";
    return fail(area + " " + spec.sum + " is " + Math.abs(gap) + " " + spec.sum + " " + direction + ". " + hint);
  }
  if (state.id === 2 && claim !== slot) {
    return fail("Energy fits. The peak is " + peak + " W. Only values strictly above 100 W break the limit. Check your classification.");
  }
  if (state.saved[slot]) {
    const other = spec.slots[1 - slot];
    return fail(paired(state) ? "Both histories are saved. Restart this case to build a new pair." :
      "That slot is filled. Build the “" + other + "” history next.");
  }
  state.saved[slot] = result;
  return { ok: true, message: spec.slots[slot] + " saved. " + (paired(state) ? "Compare both below." : "Edit the same graph for the second history.") };
}

export function checkMinute(state, rawPower, rawEnergy) {
  if (state.id !== 2 || !paired(state)) return { ok: false, message: "Finish both heater histories first." };
  const power = readNumber(rawPower, 200, 0);
  const energy = readNumber(rawEnergy, 9, 2);
  if (power === null || energy === null) return { ok: false, message: "Enter 0–200 whole watts and 0–9 kJ with up to two decimals." };
  if (power === 100) return { ok: false, message: "That repeats the steady history. Change the middle reading to disprove the guarantee." };
  const actual = sample([0, 30, 60], [100, power, 100], 60).area / 1000;
  if (energy !== actual) return { ok: false, message: "Average the two end powers of each 30 s segment. Multiply by 30 s, add both energies and divide by 1,000 for kJ." };
  state.solved = true;
  return { ok: true, message: "Investigation complete. With " + power + " W halfway through, the same end readings give " + actual + " kJ instead of 6 kJ. End readings alone cannot guarantee an energy total." };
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
  const title = state.id === 2 ? "Power" : "Speed";
  const fixed = state.id === 1;
  return `<div class="ab-plot">
    <div class="ab-key"><strong>${title} (${spec.unit})</strong>
      ${limit ? `<span class="ab-limit">Limit ${limit} ${spec.unit}</span>` : '<span>■ Measured</span>'}
    </div>
    <svg data-graph viewBox="0 0 440 266" role="img" aria-label="Graph">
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
    <div class="ab-caption"><span>${preview(state) ? "Two measured speeds" : waiting(state) ? "Sample trip" : "Drag circles or enter values"}</span><strong>Time (s)</strong></div>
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
  const description = points.map(i => `${state.times[i]} s, ${rates[i]} ${spec.unit}`).join(". ");
  graph.setAttribute("aria-label", (good ? "Straight segments. " : "Readings. ") + description);
  const calculation = find("[data-calculation]");
  if (calculation) {
    calculation.textContent = good ? rates.slice(1).map((v, j) => {
      const dt = state.times[j + 1] - state.times[j];
      return round(dt * (rates[j] + v) / 2) + " m";
    }).join(" + ") + " = " + area + " m" : "";
  }
  const summary = find("[data-summary]");
  if (invalid >= 0) {
    summary.textContent = inputError(state, invalid);
  } else if (preview(state)) {
    summary.textContent = "The speed between readings is unknown.";
  } else if (state.id === 2) {
    summary.textContent = "Energy budget · 600 J in 10 s";
  } else {
    const verdict = state.id === 1 ? "Peak " + peak + " m/s" : (peak > spec.limit ? "Over limit" : "Within limit") + " · " + peak + " m/s peak";
    summary.textContent = `${area} m · ${gap === 0 ? "On target" : signed(gap) + " m vs target"} · ${verdict}`;
  }
}

function controls(state) {
  const spec = cases[state.id];
  if (waiting(state)) return `
    <div class="ab-tag">Predict first</div>
    ${state.id === 1 ? `<label class="ab-pick">Take a reading at
      <select data-checkpoint>${[1, 2, 3].map(n => `<option value="${n}" ${n === 2 ? "selected" : ""}>${n} s</option>`).join("")}</select></label>` : ""}
    <strong>${spec.question}</strong>
    <div class="ab-choices">${spec.choices.map((label, i) =>
      `<button type="button" data-predict="${i}">${label}</button>`).join("")}</div>`;
  const heater = state.id === 2;
  return `
    ${state.id === 1 ? `<strong class="ab-observation">At ${state.times[2]} s the meter reads 2 m/s.</strong>` : ""}
    <strong>${spec.task}</strong>
    <div class="ab-fields">
      ${state.editable.map(i => {
        const name = (heater ? "Power" : "Speed") + " at " + state.times[i] + " s";
        return `<div class="ab-row">
          <span>${state.times[i]} s</span>
          <button type="button" data-adjust="${i}" data-delta="-1" aria-label="Decrease ${name}">−</button>
          <input type="text" inputmode="${heater ? "numeric" : "decimal"}" maxlength="12" data-value="${i}" aria-label="${name} in ${spec.unit}" autocomplete="off">
          <button type="button" data-adjust="${i}" data-delta="1" aria-label="Increase ${name}">+</button>
          <span>${spec.unit}</span></div>`;
      }).join("")}
    </div>
    <div class="ab-small">0–${spec.max} ${spec.unit} · ${heater ? "Whole watts" : "Steps of 0.1 m/s"} · Straight lines between points</div>
    ${heater ? `<div class="ab-choices"><button type="button" class="primary" data-save="0">Check as within limit</button>
      <button type="button" data-save="1">Check as over limit</button></div>` :
      `<button type="button" class="primary" data-save="">Save trip</button>`}
    <div data-feedback role="status"></div>
    ${heater ? "" : `<details><summary>How do I adjust distance?</summary>
      <p>Shaded area gives distance. For each straight segment, multiply the mean of its two speeds by the time interval. Add the segments.</p>
      <strong data-calculation></strong>
      <p>${state.id === 0 ? "Aim for an average of 10 m/s. Try raising one end and lowering the other by the same amount." : "Try a flat graph first. Then raise just one circle between the fixed squares."}</p></details>`}`;
}

function minuteTask() {
  return `<div class="ab-minute">
    <strong>New meter · No 100 W limit</strong>
    <p>Only the end readings are known. Both are 100 W, at 0 s and 60 s. Steady power would use 6 kJ. Disprove that guarantee with two straight segments meeting at 30 s. Use 1 kJ = 1,000 J.</p>
    <p class="ab-small">Choose 0–200 whole watts. Give energy to at most two decimal places.</p>
    <div class="ab-answer">
      <label>Power at 30 s (W)<input data-power type="text" inputmode="numeric" maxlength="8" autocomplete="off"></label>
      <label>Total energy (kJ)<input data-energy type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>
      <button type="button" class="primary" data-minute>Check answer</button>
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
    <div class="ab-key"><strong>Saved ${heater ? "histories" : "trips"} · ${state.saved.filter(Boolean).length}/2</strong>
      <span class="ab-small">${spec.unit} at ${state.times.join(" / ")} s</span></div>
    ${state.saved.map((item, i) => `<div class="ab-record">
      <strong><span aria-hidden="true">${item ? "✓" : "○"}</span> ${spec.slots[i]}</strong>
      ${item ? `<span>${item.rates.join(" / ")}</span><b>${item.area} ${spec.sum}</b>` : "<span>Open</span>"}
    </div>`).join("")}
    ${both ? `
      <div class="ab-replay">
        <label>Replay together <output data-clock></output>
          <input type="range" min="0" max="${state.times.at(-1)}" step="0.1" data-time aria-label="Shared replay time in seconds">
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
        <div class="ab-small">Slide through time. Both tracks span 0–${Math.max(...state.saved.map(s => s.area))} ${spec.sum}. Readings are rounded to 0.001.</div>
      </div>
      <div class="ab-finding">
        ${heater ? "" : `<strong>${correct ? "Prediction confirmed" : "Prediction overturned"} · You chose “${spec.choices[state.prediction]}”</strong>`}
        <p>${spec.conclusion}</p>
        ${heater ? minuteTask() : `<button type="button" class="primary" data-next>Next · ${cases[state.id + 1].name} →</button>`}
      </div>` : ""}
    </div>`;
}

function replay(find, state) {
  const spec = cases[state.id];
  const maxArea = Math.max(...state.saved.map(item => item.area));
  find("[data-clock]").textContent = state.cursor.toFixed(1) + " s";
  state.saved.forEach(({ rates }, i) => {
    const { rate, area } = sample(state.times, rates, state.cursor);
    const x = 10 + 280 * area / maxArea;
    find(`[data-marker="${i}"]`).setAttribute("cx", x);
    find(`[data-progress="${i}"]`).setAttribute("d", "M10 10H" + x);
    find(`[data-reading="${i}"]`).textContent = `${area} ${spec.sum} · ${rate} ${spec.unit}`;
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
        <div class="ab-steps" role="group" aria-label="Investigations">
          ${cases.map((_, i) => `<button type="button" data-case="${i}"></button>`).join("")}
        </div>
        <button type="button" data-restart>Restart case</button>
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
