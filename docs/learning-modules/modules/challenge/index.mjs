// The only inputs are the choices in these three experiments.
const topics = [
  {
    name: "Gravity",
    valid: "At the same distance from the centre, twice the mass gives twice the gravity.",
    leap: "So a heavier planet always pulls harder at its surface.",
    setup: "Drop the same probe at the surface of each spherical, non-rotating planet. Earth has mass M, radius R and surface gravity g₀. Use g = G × mass / radius², with G constant.",
    task: "Give a 2M planet weaker surface gravity than Earth.",
    conditions: ["Radius R", "Radius 1.25R", "Radius 2R"],
    hint: "That still beats Earth. Move the probe farther from the centre by enlarging the planet.",
    questions: [
      {
        title: "Where does Pip’s argument break?",
        answers: [
          ["Doubling the mass never doubles gravity.", "Compare at one fixed distance. The mass factor really does double."],
          ["The two surfaces can be different distances from their centres.", "At twice the radius, the distance factor is ¼. Twice the mass gives 2 × ¼ = ½ of Earth’s surface gravity."],
          ["The probe weighs less because its mass changed.", "It is the same probe. Its weight can change while its mass stays fixed."]
        ], key: 1
      },
      {
        title: "What can Pip safely claim?",
        answers: [
          ["At equal radius, more mass means stronger surface gravity.", "Keep the radius fixed and g = GM/R² grows in direct proportion to mass."],
          ["At equal mass, a larger radius gives stronger surface gravity.", "With mass fixed, doubling the radius divides surface gravity by four."],
          ["Twice the mass always halves surface gravity.", "That result also required twice the radius. Try holding radius fixed in the formula."]
        ], key: 0
      },
      {
        title: "How does surface gravity change?",
        scene: "Two spherical, non-rotating stars have equal mean density. Star B has three times the radius of A. Use M = density × 4πR³/3 and g = GM/R².",
        answers: [
          ["It falls to 1/9 because of distance.", "That would hold at fixed mass. Equal density makes the larger star more massive."],
          ["It rises to 27 times as much because of volume.", "Mass grows by 27, but the surface is also three times farther from the centre."],
          ["It triples because mass grows faster than radius squared.", "At equal density, M scales as R³. Dividing by R² leaves one factor of R. The ratio is 27/9 = 3."]
        ], key: 2
      }
    ]
  },
  {
    name: "Lift",
    valid: "At rest, the floor pushes up on the book as hard as Earth pulls down.",
    leap: "Those forces form a third-law pair, so they must always balance.",
    setup: "A 2 kg book stays on a lift floor. Only the floor and Earth act on it. Take g = 10 m/s². Up is positive.",
    task: "Make the two forces on the book unequal.",
    conditions: ["Rise steadily at 2 m/s", "Accelerate up at 2 m/s²", "Accelerate down at 2 m/s²"],
    hint: "Steady motion still gives equal forces. Try changing velocity.",
    questions: [
      {
        title: "Why does Pip’s explanation fail?",
        answers: [
          ["The book cannot balance at rest.", "At rest the book has zero acceleration, so the two forces on it must balance."],
          ["Acceleration switches off the third law.", "Both interactions still have equal and opposite partners. Check which bodies receive the forces."],
          ["Both forces act on the book, so they cannot be each other’s partners.", "The balance at rest follows from zero acceleration. The floor force N can change because N − mg = ma. Each third-law pair acts on two bodies."]
        ], key: 2
      },
      {
        title: "Match both forces to their partners.",
        prompt: "In order, reverse the floor’s push on the book, then Earth’s pull on the book.",
        answers: [
          ["Earth pulls the book, then the floor pushes the book.", "Both answers still act on the book. Reverse the giver and receiver in each interaction."],
          ["The book pushes the floor, then the book pulls Earth.", "The two contact forces match each other. The two gravitational forces match each other. Both pairs persist during acceleration."],
          ["The book pulls Earth, then the book pushes the floor.", "Those are the two partners in reverse order. Match contact with contact first."]
        ], key: 1,
        repair: "The forces on the book balance when its acceleration is zero. Each has a partner on another body."
      },
      {
        title: "Which description of the pulls is right?",
        scene: "A car and a heavier trailer accelerate together on a level road. An ideal massless hitch transmits the pulls. Treat the hitch as part of the car.",
        answers: [
          ["Equal and opposite, on different bodies. Only one pulls the trailer.", "The car pulls the trailer forward. The trailer pulls the car back just as hard. Only the first belongs in the trailer’s force sum."],
          ["Equal and opposite, so they cancel on the trailer.", "Draw a boundary around the trailer. Does the force on the car belong inside it?"],
          ["The car pulls harder because the trailer is heavier.", "Mass affects acceleration for a given net force. It cannot change the equality of an interaction pair."]
        ], key: 0
      }
    ]
  },
  {
    name: "Braking",
    valid: "Doubling the starting speed doubles the average speed during uniform braking to rest.",
    leap: "So it always doubles the braking distance.",
    setup: "Brake uniformly to rest, with no reaction time. The reference run starts at 10 m/s and stops in 4 s. Start the new run at 20 m/s.",
    task: "Find one run that breaks the rule and one that saves it.",
    conditions: ["Keep deceleration at 2.5 m/s²", "Keep stopping time at 4 s"],
    hint: "Now test the other condition. Compare the shaded areas.",
    questions: [
      {
        title: "What did Pip leave out?",
        answers: [
          ["Average speed must be the starting speed.", "Speed falls uniformly to zero. The average lies halfway between the endpoints."],
          ["Distance also depends on how long braking lasts.", "Distance is the area under each speed–time line. With unchanged deceleration both height and duration double, giving four times the area."],
          ["The driver reacts later at high speed.", "Both runs start when braking begins. Reaction time is excluded."]
        ], key: 1
      },
      {
        title: "Rescue Pip’s exact twofold increase.",
        answers: [
          ["Keep deceleration fixed and double the time.", "That makes the triangle twice as tall and twice as wide. The distance quadruples."],
          ["Halve the time while doubling the starting speed.", "Doubling the average speed and halving the time leaves the distance unchanged."],
          ["Keep stopping time fixed by doubling deceleration.", "With time fixed at 4 s, the doubled average speed gives 40 m instead of 20 m. This requires 5 m/s² of deceleration."]
        ], key: 2,
        repair: "Doubling the starting speed doubles braking distance if the stopping time stays fixed."
      },
      {
        title: "How much energy does spring B store compared with A?",
        scene: "Ideal spring B has twice the stiffness k of A. Compare first at equal extension x, then at equal applied force F in equilibrium. Use F = kx and E = ½kx².",
        answers: [
          ["Twice as much at equal extension, half as much at equal force.", "At fixed x, energy scales with k. At fixed F, substituting x = F/k gives E = F²/(2k), so doubling stiffness halves the energy."],
          ["Twice as much in both comparisons.", "At equal force the stiffer spring stretches less. Replace x with F/k before comparing."],
          ["Half as much at equal extension, twice as much at equal force.", "Hold x fixed in ½kx² first. Increasing k then raises energy."]
        ], key: 0
      }
    ]
  }
];

function validIndex(list, i) {
  return Number.isInteger(i) && i >= 0 && i < list.length;
}

export function trial(topic, i) {
  if (!validIndex(topics, topic) || !validIndex(topics[topic].conditions, i)) return null;
  if (topic === 0) {
    const radius = [1, 1.25, 2][i];
    const gravity = 2 / radius ** 2;
    return { radius, gravity, result: `${gravity} g₀`, breaks: gravity < 1 };
  }
  if (topic === 1) {
    const a = [0, 2, -2][i];
    const normal = 2 * (10 + a);
    return { a, normal, result: `${normal} N up`, breaks: normal !== 20 };
  }
  const time = i === 0 ? 20 / 2.5 : 4;
  const distance = 20 * time / 2;
  return { time, distance, result: `${distance} m`, breaks: distance !== 40 };
}

function fresh() {
  return { step: 0, tested: [], pick: null, wrong: null, solved: false, retried: false };
}

export function start() {
  return { topic: 0, rounds: topics.map(fresh) };
}

function ready(t, r) {
  return r.tested.some(i => trial(t, i).breaks) && (t !== 2 || r.tested.length === 2);
}

// The renderer and tests use the same finite transitions. Ignore stale or malformed actions.
export function move(state, action) {
  if (typeof action !== "string") return state;
  const t = state.topic;
  const r = state.rounds[t];
  const data = topics[t];
  const tab = topics.findIndex((_, i) => action === `topic-${i}`);
  if (tab >= 0) return { ...state, topic: tab };
  function update(changes) {
    return { topic: t, rounds: state.rounds.map((item, i) => i === t ? { ...r, ...changes } : item) };
  }
  if (action === "restart") return update(fresh());
  if (!r.step) {
    const pick = data.conditions.findIndex((_, i) => action === `test-${i}`);
    if (pick >= 0) {
      const tested = r.tested.filter(i => i !== pick).concat(pick);
      return update({ pick, tested });
    }
    if (action === "advance" && ready(t, r)) {
      return update({ step: 1, pick: r.tested.findLast(i => trial(t, i).breaks) });
    }
  } else if (r.solved) {
    if (action === "advance" && r.step < 3) return update({ step: r.step + 1, wrong: null, solved: false });
  } else {
    const q = data.questions[r.step - 1];
    const i = q.answers.findIndex((_, j) => action === `answer-${r.step}-${j}`);
    if (i >= 0) return i === q.key ? update({ solved: true, wrong: null })
      : update({ wrong: i, retried: r.retried || r.step === 3 });
  }
  return state;
}

function complete(r) {
  return r.step === 3 && r.solved;
}

function bot() {
  return `<svg class="ch-bot" aria-hidden="true" viewBox="0 0 56 56">
    <path d="M28 15V6" stroke="currentColor" stroke-width="3"/><circle cx="28" cy="5" r="4" fill="currentColor"/>
    <rect x="1" y="24" width="54" height="14" rx="5" fill="currentColor"/>
    <path d="M6 22Q6 13 16 13H40Q50 13 50 22V37Q50 46 40 46H27L16 53V46Q6 46 6 37Z" fill="#70e6d3" stroke="#14273f" stroke-width="2"/>
    <rect x="11" y="19" width="34" height="20" rx="8" fill="#14273f"/>
    <path d="M19 26v6m17-6v6" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <path d="M24 32q4 5 8 0" fill="none" stroke="#70e6d3" stroke-width="2"/></svg>`;
}

function planet(x, y, radius, label) {
  return `<g transform="translate(${x} ${y})">
    <g transform="rotate(-22) scale(${radius / 60})">
      <circle r="60" fill="currentColor" fill-opacity=".26" stroke="currentColor" stroke-width="2"/>
      <ellipse rx="28" ry="60" fill="none" stroke="currentColor" opacity=".6"/>
      <ellipse rx="60" ry="18" fill="none" stroke="currentColor" opacity=".65"/>
      <path d="M-51 -31Q0 -6 51 -31M-51 31Q0 56 51 31" fill="none" stroke="currentColor"/>
      <path d="M-59 -11A60 60 0 0 1 36 -48Q-20 -50 -59 -11" fill="currentColor"/>
    </g>
    <circle r="3" fill="white"/><path d="M0 0H${radius}" stroke="white" stroke-width="2"/>
    <circle cx="${radius}" r="4" fill="white"/>
    <text x="0" y="${radius + 19}">${label}</text></g>`;
}

function lift(normal) {
  const size = normal * 2.45;
  return `<path d="M41 8V144H159V8M41 107H159" fill="none" stroke="#819bb6" stroke-width="3"/>
    <path d="M42 110H158V142H42Z" fill="#273f59"/>
    <rect x="60" y="83" width="80" height="23" rx="4" fill="#f3f5ff"/>
    <path d="M135 82H62Q55 82 55 94T62 105H135" fill="none" stroke="currentColor" stroke-width="5"/>
    <path d="M65 90H135M65 97H135" stroke="#96a7bf" stroke-width="2"/>
    <g fill="currentColor">
    <path d="M96 94V${94-size+11}H90L100 ${94-size}L110 ${94-size+11}H104V94Z"/>
    <path d="M96 94V132H90L100 143L110 132H104V94Z" fill="#f5f8ff"/></g>
    <circle cx="100" cy="94" r="4" fill="#14273f"/>
    <text x="100" y="${84-size}">${normal} N</text><text x="67" y="131">20 N</text>`;
}

function brake(speed, time) {
  const x = 36 + 18 * time;
  const y = 124 - 4.5 * speed;
  return `<path d="M36 34H180M36 79H180M108 34V124M180 34V124" stroke="#49657d" stroke-dasharray="3 4"/>
    <path d="M36 124V${y}L${x} 124Z" fill="currentColor" fill-opacity=".36"/>
    <path d="M36 29V124H188" stroke="white" fill="none"/>
    <path d="M36 ${y}L${x} 124" stroke="currentColor" stroke-width="3"/>
    <circle cx="${x}" cy="124" r="4" fill="currentColor"/>
    <text x="40" y="18">m/s</text><text x="17" y="40">20</text><text x="17" y="85">10</text>
    <text x="30" y="146">0</text><text x="108" y="146">4</text><text x="178" y="146">8 s</text>`;
}

function panel(label, drawing, result, detail) {
  return `<div class="ch-panel"><strong>${label}</strong>
    <svg aria-hidden="true" viewBox="0 0 200 160">${drawing}</svg>
    <b>${result}</b><span>${detail}</span></div>`;
}

function bench(t, r) {
  const sample = trial(t, r.pick);
  const a = r.pick === null ? null : topics[t].conditions[r.pick];
  let reference, comparison, legend;
  if (t === 0) {
    reference = panel("Earth · M", planet(100, 74, 30, "R"), "1 g₀", "Surface gravity");
    comparison = panel("Planet · 2M", sample ? planet(100, 74, 30 * sample.radius, sample.radius === 1 ? "R" : sample.radius + "R")
      : `<circle cx="100" cy="74" r="60" stroke="currentColor" stroke-dasharray="4 5" fill="none"/>${planet(100,74,30,"?")}`,
      sample?.result ?? "?", a ?? "Choose a radius");
    legend = "White dots mark the centre and the probe. Radii share one scale.";
  } else if (t === 1) {
    reference = panel("At rest", lift(20), "20 N up", "20 N down");
    comparison = panel(sample ? `a = ${sample.a} m/s²` : "New motion", sample ? lift(sample.normal)
      : `<path d="M41 8V144H159V8M41 107H159" stroke="currentColor" fill="none" stroke-dasharray="5 4"/><text x="100" y="84">?</text>`,
      sample?.result ?? "?", "20 N down");
    legend = "Arrow length shows force on the book. Up is the floor’s push. Down is Earth’s pull.";
  } else {
    reference = panel("10 m/s", brake(10,4), "20 m", "4 s · 2.5 m/s²");
    comparison = panel("20 m/s", sample ? brake(20,sample.time)
      : `<path d="M36 29V124H188M36 34L108 124M36 34L180 124" stroke="currentColor" stroke-dasharray="5 4" fill="none"/><text x="130" y="52">?</text>`,
      sample?.result ?? "?", sample ? `${sample.time} s · ${20/sample.time} m/s²` : "Choose a brake setting");
    legend = "Speed against time on matching scales. Shaded area gives distance. Values below show time and deceleration.";
  }
  return `<div class="ch-scope"><div class="ch-duo">${reference}${comparison}</div>
    <p>${legend}</p></div>`;
}

function newScene(t) {
  let art;
  if (t === 0) {
    art = planet(94,76,20,"A · R") + planet(292,76,60,"B · 3R");
  } else if (t === 1) {
    art = `<path d="M16 121H384" stroke="#92acc7" stroke-width="2"/>
      <path d="M31 99V46H199V99Z" fill="#345673" stroke="currentColor" stroke-width="2"/>
      <path d="M199 93H242" stroke="white" stroke-width="5"/>
      <path d="M241 99V73L256 47H314L343 73L367 80V99Z" fill="currentColor"/>
      <path d="M254 71L263 53H309L330 71Z" fill="#172f47"/>
      <path d="M281 53V71" stroke="currentColor" stroke-width="4"/>
      ${[65,163,265,341].map(x => `<circle cx="${x}" cy="107" r="13" fill="#0c1b33" stroke="white" stroke-width="3"/>`).join("")}
      <text x="115" y="79">Trailer</text><text x="302" y="145">Car</text>
      <path d="M260 23H351l-9 -7m9 7l-9 7" stroke="white" stroke-width="2" fill="none"/><text x="179" y="29">Acceleration</text>`;
  } else {
    art = [0,1].map(i => `<g transform="translate(0 ${47 + 68*i})"><text x="62" y="6">${i ? "B · 2k" : "A · k"}</text>
      <path d="M113 -26V26" stroke="#abc2d7" stroke-width="6"/>
      <path d="M113 0h24${"l6 -16 12 32 6 -16".repeat(8)}h25" fill="none" stroke="currentColor" stroke-width="${i ? 5 : 3}" stroke-linejoin="round"/>
      <circle cx="359" r="6" stroke="white" stroke-width="2" fill="none"/></g>`).join("");
  }
  return `<div class="ch-scope"><svg aria-hidden="true" viewBox="0 0 400 166">${art}</svg></div>`;
}

function button(action, label, cls = "", pressed) {
  const attr = pressed === undefined ? "" : ` aria-pressed="${pressed}"`;
  return `<button type="button" class="${cls}" data-ch="${action}"${attr}>${label}</button>`;
}

function tests(t, r, data) {
  const sample = trial(t, r.pick);
  const unlocked = ready(t, r);
  let note = "Choose a condition to run the test.";
  if (sample) {
    const reading = t === 0 ? `Surface gravity is ${sample.result}.`
      : t === 1 ? `The floor pushes with ${sample.result} against 20 N down.`
      : `The braking distance is ${sample.result}.`;
    const outcome = sample.breaks ? "This run contradicts Pip." : "This run fits Pip’s claim.";
    note = `${reading} ${outcome} ${unlocked ? "You have the evidence to challenge Pip." : data.hint}`;
  }
  return `<h3 tabindex="-1">${data.task}</h3>
    <div class="ch-options">${data.conditions.map((label, i) => {
      const reading = r.tested.includes(i) ? trial(t, i).result : "Test";
      return button("test-" + i, `<span>${label}</span><b>${reading}</b>`, "ch-choice", r.pick === i);
    }).join("")}</div>
    <div class="ch-feedback${unlocked ? " ch-good" : ""}">${note}</div>
    ${unlocked ? button("advance", "Question Pip →", "primary ch-go") : ""}`;
}

function question(state, r, data) {
  const q = data.questions[r.step - 1];
  let out = `<h3 tabindex="-1">${q.title}</h3>${q.prompt ? `<p>${q.prompt}</p>` : ""}`;
  if (!r.solved) {
    out += `<div class="ch-options">${q.answers.map(([label], i) =>
      button(`answer-${r.step}-${i}`, `<b>${"ABC"[i]}</b><span>${label}</span>`,
        "ch-answer" + (r.wrong === i ? " ch-wrong" : ""))).join("")}</div>`;
    if (r.wrong !== null) out += `<div class="ch-feedback ch-wrong"><strong>Try again.</strong> ${q.answers[r.wrong][1]}</div>`;
    return out;
  }
  const [answer, explanation] = q.answers[q.key];
  const verdict = r.step === 3 ? (r.retried ? "Solved after a retry" : "Solved on the first try") : "Correct";
  out += `<div class="ch-feedback ch-good"><strong>✓ ${verdict}</strong><p>${answer}</p></div><p>${explanation}</p>`;
  if (r.step < 3) return out + button("advance", r.step === 1 ? "Repair the claim →" : "Try a new case →", "primary ch-go");
  const next = state.rounds.findIndex(item => !complete(item));
  if (next !== -1) return out + button("topic-" + next, `Next challenge · ${topics[next].name} →`, "primary ch-go");
  return out + `<strong>All three claims repaired and tested in new cases.</strong>`;
}

function render(state) {
  const t = state.topic;
  const r = state.rounds[t];
  const data = topics[t];
  const transfer = r.step === 3;
  const fixed = r.step === 2 && r.solved;
  const repair = data.questions[1];
  const exposed = r.step > 1 || (r.step === 1 && r.solved);
  const quote = transfer ? "" : `<div class="ch-quote">
    ${bot()}<div><strong class="ch-tag">Pip · fictional tutor</strong>
    <p>${exposed ? "<b>Keep · </b>" : ""}${data.valid}
    ${exposed ? `<span class="ch-drop"><b>Withdraw · </b><s>${data.leap}</s></span>` : `<strong>${data.leap}</strong>`}
    ${fixed ? `<span class="ch-fix"><b>Revision · </b>${repair.repair ?? repair.answers[repair.key][0]}</span>` : ""}</p></div></div>`;
  const setup = transfer ? data.questions[2].scene : data.setup;
  const record = r.step && !transfer ? `<p class="ch-record">${t === 2
    ? "At 20 m/s, fixed deceleration gave 80 m. Fixed stopping time gave 40 m."
    : `${data.conditions[r.pick]} → ${trial(t,r.pick).result}`}</p>` : "";
  return `<div class="ch-top"><div role="group" aria-label="Choose a topic" class="ch-tabs">
    ${topics.map((item, i) => button("topic-" + i, (complete(state.rounds[i]) ? "✓ " : "") + item.name, "", t === i)).join("")}</div>
    <span>${state.rounds.filter(complete).length} / 3 solved</span>${button("restart","Restart topic","ch-reset")}</div>
    ${quote}
    <div class="ch-grid">
      <section aria-label="${transfer ? "New problem" : "Experiment"}">
        ${transfer ? newScene(t) : bench(t,r)}
        <p>${setup}</p>${record}
      </section>
      <section class="ch-task" aria-label="Your turn">
        <div class="ch-tag">${r.step + 1} / 4 · ${["Test","Explain","Repair","New case"][r.step]}</div>
        ${r.step ? question(state,r,data) : tests(t,r,data)}
      </section>
    </div>`;
}

export async function mount(root, ctx) {
  if (ctx.signal.aborted) return;
  let state = start();
  const view = root.ownerDocument.createElement("div");
  const status = root.ownerDocument.createElement("div");
  status.className = "ch-live";
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  view.innerHTML = render(state);
  root.replaceChildren(view, status);
  function click(event) {
    const control = event.target.closest("button[data-ch]");
    if (!control || !view.contains(control)) return;
    const action = control.dataset.ch;
    const next = move(state, action);
    if (next === state) return;
    state = next;
    view.innerHTML = render(state);
    const feedback = view.querySelector(".ch-feedback");
    const repeated = action.startsWith("test-") || action.startsWith("topic-") ||
      action === "restart" || (state.rounds[state.topic].wrong !== null && action.startsWith("answer-"));
    const focus = repeated ? view.querySelector(`[data-ch="${action}"]`) : view.querySelector("h3");
    focus?.focus();
    status.textContent = feedback?.textContent ?? "";
  }
  root.addEventListener("click", click, { signal: ctx.signal });
  return () => {
    root.removeEventListener("click", click);
    view.remove();
    status.remove();
  };
}
