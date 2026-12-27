const horizon = 12;
const scenarios = {
  orbit: { title: "Orbit", periods: [2, 3, 6] },
  practice: { title: "Practice", periods: [2, 4] },
  beacon: { title: "Beacon", periods: [4, 6] }
};

function model(id) {
  if (!Object.hasOwn(scenarios, id)) throw new RangeError("Unknown activity");
  return scenarios[id];
}

export function signalAt(period, time) {
  if (!Number.isSafeInteger(period) || period <= 0 ||
      !Number.isSafeInteger(time) || time < 0) throw new RangeError("Invalid period or time");
  return time % period === 0;
}

function calendar(times) {
  if (!Array.isArray(times) || new Set(times).size !== times.length ||
      [...times].some(t => !Number.isInteger(t) || t < 1 || t > horizon)) {
    throw new RangeError("Choose distinct integer times from 1 to 12");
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
  if (!ordered.includes(lost) || !periods.includes(truth)) throw new RangeError("Invalid replay");
  return observe(periods, ordered, lost, truth);
}

// A failure needs a possible true period and a loss that hides its distinction.
export function attack(id, times) {
  const { periods } = model(id);
  const ordered = calendar(times);
  if (!ordered.length) throw new RangeError("Choose a snapshot first");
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
  "Each time is a multiple of exactly one possible period.",
  "The two times are different, so the flashes must differ.",
  "One decisive time is enough because only one reading can disappear.",
  "A shared flash confirms which period the beacon uses."
];
const labels = ["4 s only", "6 s only", "Both periods", "Neither period"];

function outcome(t) {
  const [a, b] = scenarios.beacon.periods.map(p => signalAt(p, t));
  return a ? (b ? 2 : 0) : (b ? 1 : 3);
}

export function gradeBeacon(times, predictions, reason) {
  const ordered = calendar(times);
  if (ordered.length !== 2 || !Array.isArray(predictions) || predictions.length !== 2 ||
      ![...predictions, reason].every(v => Number.isInteger(v) && v >= 0 && v < 4)) {
    throw new RangeError("Choose two times, both predictions and a reason");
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

function list(values, joiner = "and") {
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
    ${beacon ? `<g stroke="#74e9ff" fill="none" stroke-width="2.5">
      <path d="M92 42Q70 65 92 88M142 42Q164 65 142 88"/>
      <path d="M80 32Q49 65 80 98M154 32Q185 65 154 98" opacity=".7"/>
      <path d="M68 22Q27 65 68 108M166 22Q207 65 166 108" opacity=".4"/>
      <circle cx="117" cy="65" r="13" fill="#dcffff"/>
      <path d="M109 65H125M117 57V73" stroke="#146981"/></g>`
      : `<circle cx="117" cy="65" r="41" fill="#fa943d"/>
      <circle cx="115" cy="63" r="39" fill="#ffc359"/>
      <circle cx="111" cy="59" r="33" fill="#ffda77"/>
      <path d="M88 51Q96 33 115 34M99 77Q116 92 143 73" fill="none" stroke="#ffe9a1" stroke-width="4" stroke-linecap="round"/>
      <path d="M9 85L225 45M216 42L225 45L218 51" fill="none" stroke="#fef9d4" stroke-dasharray="4 4"/>
      <circle cx="130" cy="63" r="13" fill="#0b1634" stroke="#ffe896" stroke-width="1.6"/>
      <path d="M121 60Q124 52 132 53" fill="none" stroke="#395070" stroke-width="2"/>`}
  </svg>`;
}

function activity(id) {
  const beacon = id === "beacon";
  const { periods } = model(id);
  const names = list(periods, "or");
  return `<div class="modes" role="group" aria-label="Activity">
      ${Object.entries(scenarios).map(([key, scenario]) =>
        `<button type="button" data-act="switch" data-id="${key}" aria-pressed="${key === id}">${scenario.title}</button>`).join("")}
    </div>
    <h3 tabindex="-1" data-intro>${beacon ? "Can either snapshot identify the beacon?" : "How few nights can guarantee an answer?"}</h3>
    <p>${beacon
      ? `A beacon flashes at 0 s, then every <strong>${names} seconds</strong>. Choose exactly two times. Either reading could be lost.`
      : `A planet crosses its star on day 0, then every <strong>${names} days</strong>. Identify its period even if a cloud hides one booked night.`}</p>
    <section class="sky" aria-label="Snapshot planner">
      <div class="reference">${scene(beacon)}
        <span>${beacon ? "0 s · Known flash" : "Day 0 · Known transit"}</span>
      </div>
      <div class="planner">
        <div class="skyline"><strong>${beacon ? "Seconds" : "Nights"}</strong><span data-count></span></div>
        <div class="slots" role="group" aria-label="${beacon ? "Choose two seconds" : "Book nights"}">
          ${Array.from({ length: horizon }, (_, i) => `<button type="button" data-act="pick" data-n="${i+1}">${i+1}<span aria-hidden="true"></span></button>`).join("")}
        </div>
        <div class="selection" data-selection aria-live="polite"></div>
      </div>
    </section>
    <p class="fine">${beacon
      ? "Sample at whole seconds. A working snapshot records a flash or no flash."
      : "Take one snapshot per chosen day at the same instant as on day 0. A clear image shows a transit or no transit."}
      Assume an exact, constant period, brief events and perfect timing. The missing slot is known and carries no evidence.</p>
    <div data-body></div>`;
}

function mark(reading) {
  const [symbol, word] = reading === null ? ["×", "Missing"] :
    reading ? ["●", "Transit"] : ["○", "No transit"];
  return `<span aria-hidden="true">${symbol}</span><span class="sr">${word}</span>`;
}

function predictions(state, record) {
  const { id, times } = state;
  if (!times.length) return '<p class="empty">Select a night to compare what each orbit predicts.</p>';
  const locked = Boolean(record);
  const partitions = times.length <= 6 ? [times] : [times.slice(0, 6), times.slice(6)];
  return `<div class="matrix">
    <div class="legend"><strong>${locked ? "Compare the record" : "Orbit predictions"}</strong>
      <span>● Transit &nbsp; ○ No transit ${locked ? " &nbsp; × Lost" : ""}</span></div>
    <div class="tables">${partitions.map(block => {
      const col = t => record?.lost === t ? ' class="lost"' : "";
      const cells = fn => block.map(t => `<td${col(t)}>${mark(fn(t))}</td>`).join("");
      return `<table>
        <caption class="sr">Predictions by period in days${locked ? " and observed events" : ""}, nights ${list(block)}</caption>
        <thead><tr><th scope="col">Night</th>${block.map(t => `<th scope="col"${col(t)}>${t}</th>`).join("")}</tr></thead>
        <tbody>${model(id).periods.map(p => `<tr><th scope="row">${p} days</th>${cells(t => signalAt(p, t))}</tr>`).join("")}
        ${locked ? `<tr class="record"><th scope="row">Record</th>${cells(t => record.readings[times.indexOf(t)])}</tr>` : ""}</tbody>
      </table>`;
    }).join("")}</div></div>`;
}

function mistake({ chosen, trial, times }) {
  const extra = chosen.find(p => !trial.fits.includes(p));
  if (extra) {
    const index = times.findIndex((t, i) => trial.readings[i] !== null && signalAt(extra, t) !== trial.readings[i]);
    return `Night ${times[index]} rules out ${extra} days. The image shows ${trial.readings[index] ? "a transit" : "no transit"}, but this orbit predicts ${trial.readings[index] ? "none" : "one"}. Check every clear night.`;
  }
  return "Another period also fits. Ignore the lost column. If every image was lost, all periods remain possible.";
}

function proof(id, times, stats) {
  const { compared, safe } = coverage(id, times);
  const { minimum, counts, examples } = stats;
  const full = pairs(model(id).periods, Array.from({length: horizon}, (_, i) => i + 1));
  const groups = id === "orbit" ? full.filter(pair => pair.b === 6) : full;
  const n = times.length;
  const total = counts.slice(0, minimum).reduce((sum, item) => sum + item.tried, 0);
  return `<section class="proof">
    <h4>${safe ? n === minimum ? "Minimum reached" : "Safe, with room to cut" : "This schedule can fail"} · ${n} booked</h4>
    <p>Two periods need <strong>at least two disagreements</strong>. With only one, a cloud can erase it. With none, even a clear sky cannot help.</p>
    <table><caption class="sr">Differences before the cloud</caption>
      <thead><tr><th scope="col">Periods</th><th scope="col">Nights that differ</th><th scope="col">Count</th></tr></thead>
      <tbody>${compared.map(({a,b,differences:d}) =>
        `<tr><th scope="row">${a} vs ${b} d</th><td>${d.join(", ") || "None"}</td><td class="${d.length >= 2 ? "pass" : "warn"}">${d.length} ${d.length >= 2 ? "✓" : "✕"}</td></tr>`).join("")}</tbody>
    </table>
    <h4>Why ${minimum} nights is the minimum</h4>
    <p>${groups.map(({a,b,differences:d}) =>
      `Only nights ${list(d)} separate the ${a}-day and ${b}-day orbits.`).join(" ")}
      ${groups.length > 1 ? "These sets do not overlap. Take two nights from each. All four also separate the 2-day and 3-day orbits." : "Choose any two of these nights. One difference will always survive."}</p>
    <details><summary>Check all ${counts.reduce((sum,c) => sum+c.tried,0).toLocaleString("en-US")} calendars</summary>
      <p>Of ${total} shorter calendars, none pass. At ${minimum} nights, ${counts[minimum].safe} of ${counts[minimum].tried} pass the two-disagreement test for every pair.</p>
      <strong>Every shortest schedule</strong>
      <ul>${examples.map(days => `<li>${days.join(" · ")}</li>`).join("")}</ul>
      <table><caption class="sr">Results by calendar size</caption>
        <thead><tr><th scope="col">Nights</th><th scope="col">Calendars</th><th scope="col">Safe</th></tr></thead>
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
      <button type="button" class="primary" data-act="lock" ${times.length ? "" : "disabled"}>Lock calendar</button>
      <button type="button" data-act="reset" ${times.length ? "" : "disabled"}>Clear</button>
    </div>
    <p class="fine">After you lock, the challenge picks a possible orbit and a clouded night that leave the most periods in play.</p>
    ${id === "practice" ? "<p class=\"fine\">Hint · Compare multiples of 2 with multiples of 4. Which nights would give different images?</p>" : ""}
    ${predictions(state)}`;
  }
  if (phase === "identify") {
    return `<h4 data-focus tabindex="-1">Night ${trial.lost} was lost. Which periods still fit?</h4>
      ${predictions(state, trial)}
      <fieldset><legend>Select every period that matches all clear images.</legend>
        <div class="choices">${model(id).periods.map(p =>
          `<label><input type="checkbox" data-choice="${p}"> ${p} days</label>`).join("")}</div>
      </fieldset>
      <div class="actions"><button type="button" class="primary" data-act="check" disabled>Check periods</button>
        <button type="button" data-act="edit">Edit plan</button></div>
      <div role="status" data-error></div>`;
  }
  const record = replay(id, times, loss, trial.truth);
  const count = trial.fits.length;
  return `<h4 data-focus tabindex="-1">Correct · ${count > 1 ? "The evidence is ambiguous" : "One period fits"}</h4>
    <p>With night ${trial.lost} lost, ${count > 1 ? `periods of ${list(trial.fits)} days give identical readings. No observation left can distinguish them.` : `only the ${trial.truth}-day orbit matches. Every other single loss also leaves a unique answer.`}</p>
    <div class="actions">
      <button type="button" class="primary" data-act="edit">Edit plan</button>
      <button type="button" data-act="reset">Start over</button>
      <button type="button" data-act="switch" data-id="${id === "practice" ? "orbit" : "beacon"}">${id === "practice" ? "Try three periods" : "Try the beacon"} →</button>
    </div>
    ${proof(id, times, stats)}
    <div class="replay">
      <h4>Replay with the same ${trial.truth}-day orbit</h4>
      <label>Hide night <select data-loss>${times.map(t =>
        `<option value="${t}" ${t === loss ? "selected" : ""}>${t}${t === trial.lost ? " (original)" : ""}</option>`).join("")}</select></label>
      <div data-replay aria-live="polite">${reviewRecord(state, record)}</div>
    </div>`;
}

function reviewRecord(state, record) {
  return `<p>With night ${record.lost} lost, the possible periods are limited to <strong>${list(record.fits, "or")} days</strong>.</p>${predictions(state, record)}`;
}

function beaconPanel(state) {
  const { times } = state;
  if (times.length < 2) {
    return `<p class="empty">Choose ${times.length ? "one more time" : "two times"} to predict which periods would produce a flash.</p>`;
  }
  return `<form><fieldset class="beacon-answers">
    <legend>Which periods would flash at each time?</legend>
    ${times.map(t => `<label>At ${t} s
      <select data-predict="${t}"><option value="">Choose a prediction</option>
      ${labels.map((v, i) => `<option value="${i}">${v}</option>`).join("")}</select>
    </label>`).join("")}
    </fieldset>
    <fieldset class="reasons">
      <legend>Why would either reading alone settle it?</legend>
      ${[2,1,0,3].map(i => `<label><input type="radio" name="eclipse-reason" data-reason="${i}">${reasons[i]}</label>`).join("")}
    </fieldset></form>
    <div class="actions"><button type="button" class="primary" data-act="test" disabled>Check snapshots</button>
      <button type="button" data-act="reset">Start over</button></div>
    <div data-review role="status"></div>`;
}

function beaconReview({ review, times, reason }) {
  if (!review) return "";
  const { actual, wrong, safe, correct } = review;
  const facts = times.map((t, i) => {
    const [a,b] = scenarios.beacon.periods;
    const event = actual[i] === 2 ? "both periods flash" : actual[i] === 3 ? "neither period flashes" :
      `a flash means ${actual[i] ? b : a} s and silence means ${actual[i] ? a : b} s`;
    return `<li>At ${t} s, ${event}.</li>`;
  }).join("");
  let result;
  if (correct) result = "Either snapshot works. Both predictions and your reason are correct.";
  else if (!safe) {
    const bad = times[actual.findIndex(n => n > 1)];
    result = `If only ${bad} s survives, both periods predict the same reading. Deselect that time and try another.`;
  } else if (wrong.length) result = `Your times work. Check the prediction at ${wrong[0]} s against the multiples of 4 and 6.`;
  else result = [
    "", "Different times can still give identical evidence for both periods.",
    "The missing image could be the only decisive one.",
    "A flash shared by both periods cannot distinguish them."
  ][reason] + " Try another reason.";
  return `<div class="feedback ${correct ? "pass" : "warn"}"><strong>${result}</strong><ul>${facts}</ul>
    ${correct ? "<p>One snapshot could be lost entirely. Two are the minimum, even when both test the same period.</p>" : ""}</div>`;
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
    find("[data-count]").textContent = beacon ? `${times.length} / 2 chosen` :
      `${times.length} booked${locked ? " · 1 lost" : ""}`;
    each("[data-act=pick]", button => {
      const t = Number(button.dataset.n);
      const on = times.includes(t);
      const missing = loss === t;
      button.setAttribute("aria-label", `${beacon ? t + " seconds" : "Night " + t}${missing ? ", lost" : ""}`);
      button.setAttribute("aria-pressed", String(on));
      button.disabled = locked || (beacon && !on && times.length === 2);
      button.classList.toggle("occluded", missing);
      button.querySelector("span").textContent = missing ? "×" : on ? "✓" : "";
    });
    find("[data-selection]").textContent = times.length
      ? `${beacon ? "Seconds" : "Booked"} · ${times.join(", ")}${locked ? "  /  Lost · " + loss : beacon && times.length === 2 ? "  /  Deselect to swap" : ""}`
      : "Select a number to book a snapshot.";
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
