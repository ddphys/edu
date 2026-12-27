// All bench distances are in cm. The screen position D is measured from the lamp.
function requireNumber(value, low, high) {
  if (!Number.isFinite(value) || value < low || value > high) throw new RangeError("Outside the instrument range");
}

export function readNumber(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function positions(f, D) {
  requireNumber(f, 5, 30);
  requireNumber(D, 40, 120);
  if (D < 4 * f) return [];
  if (D === 4 * f) return [D / 2];
  const delta = Math.sqrt(D * (D - 4 * f));
  return [(D - delta) / 2, (D + delta) / 2];
}

export function bench(f = 20, u = 30, D = 60) {
  const roots = positions(f, D);
  requireNumber(u, 5, D - 5);
  const s = D - u;
  const v = u === f ? Infinity : f * u / (u - f);
  const kind = u > f ? "real" : u < f ? "virtual" : "parallel";
  // A 2 cm aperture. Only roundoff at an analytic root counts as focus.
  const sharp = roots.some(x => Math.abs(x - u) < 1e-10);
  const blur = sharp ? 0 : 2 * Math.abs(1 - s / v);
  return { f, u, D, s, v, kind, roots, sharp, blur };
}

export function adjust(b, key, value) {
  if (!["u", "D", "f"].includes(key) || !Number.isInteger(value)) throw new RangeError("Use a whole slider mark");
  const next = { ...b, [key]: value };
  if (key === "D") next.u = Math.min(next.u, value - 5);
  return bench(next.f, next.u, next.D);
}

// Height measured in lamp heights. A central ray is undeviated.
export function rayHeight(b, edge, x) {
  return edge * (1 - (x - b.u) / b.v) - (x - b.u) / b.u;
}

export function claim(b, choice) {
  if (choice === "focus") return b.sharp;
  if (choice === "impossible") return b.roots.length === 0;
  return false;
}

export function proofCheck(bound, raw) {
  const distance = readNumber(raw);
  if (!bound || distance === null) return "missing";
  if (bound !== "maximum") return "bound";
  return distance === 80 ? "proved" : "distance";
}

export function transferCheck(caseName, first, reason, second) {
  const a = readNumber(first);
  if (caseName === "bench") {
    if (a === null || !reason) return "missing";
    if (a !== 25) return "length";
    return reason === "equal" ? "passed" : "reason";
  }
  if (caseName === "mirror") {
    const b = readNumber(second);
    if (a === null || b === null || !reason) return "missing";
    if (a !== 4 || b !== 4) return "spots";
    return reason === "opposite" ? "passed" : "reason";
  }
  throw new RangeError("Unknown problem");
}

export function spot(f, distance) {
  requireNumber(f, 10, 24);
  requireNumber(distance, 0, 24);
  return 12 * Math.abs(1 - distance / f);
}

export function newFilm(secret) {
  if (![10, 15].includes(secret)) throw new RangeError("Unknown lens");
  return { secret, distance: 12, diameter: null, solved: false };
}

export function filmStep(film, action, value) {
  if (film.diameter === null) {
    if (action === "place" && [10, 12, 15].includes(value)) return { ...film, distance: value };
    if (action === "expose") return { ...film, diameter: +spot(film.secret, film.distance).toFixed(6) };
  } else if (action === "identify" && !film.solved) {
    const possible = [10, 15].filter(f => Math.abs(spot(f, film.distance) - film.diameter) < 1e-6);
    if (value === (possible.length === 2 ? "either" : String(possible[0]))) return { ...film, solved: true };
  }
  return film;
}

function fmt(x, digits = 2) {
  if (!Number.isFinite(x)) return "∞";
  if (x !== 0 && Math.abs(x) < 0.5 * 10 ** -digits) return "<0.01";
  return String(+x.toFixed(digits)).replace("-", "−");
}
const cm = x => fmt(x) + " cm";

function line(x, y, X, Y, cls) {
  return `<line class="${cls}" x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`;
}
function label(x, y, text, cls = "", anchor = "middle") {
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
}
function lens(x, mid, r) {
  return `<path class="glass" d="M${x} ${mid-r} q19 ${r} 0 ${2*r} q-19 ${-r} 0 ${-2*r}Z"/>`;
}
function arrow(x, y, tip, cls) {
  const h = Math.sign(y - tip) * Math.min(7, Math.abs(y - tip) / 2);
  return line(x, y, x, tip, cls) + `<path class="${cls}" d="M${x-4} ${tip+h} L${x} ${tip} L${x+4} ${tip+h}"/>`;
}
function grid(w, h) {
  let out = "";
  for (let x = 20; x < w; x += 20) out += line(x, 0, x, h, "grid");
  for (let y = 10; y < h; y += 20) out += line(0, y, w, y, "grid");
  return out;
}

export function diagram(b, width) {
  requireNumber(width, 280, 1100);
  const { u, D, v, f, kind, sharp } = b;
  const w = width, h = w < 490 ? 254 : 292, mid = h / 2;
  const image = sharp ? D : u + v;
  const virtual = kind === "virtual";
  const left = virtual ? Math.max(-50, image) : 0;
  const right = 120;
  const scale = (w - 56) / (right - left);
  const X = x => 28 + (x - left) * scale;
  const visible = image >= left && image <= right;
  const sy = (mid - 40) / (visible ? Math.max(1.65, Math.abs(v / u)) : 1.65);
  const Y = y => mid - sy * y;
  const L = X(u), S = X(D), A = X(0);
  let rays = "";
  for (const edge of [-1, 0, 1]) {
    const height = x => Y(rayHeight(b, edge, x));
    const cls = edge === 0 ? "central" : "ray";
    rays += line(A, Y(1), L, Y(edge), cls) + line(L, Y(edge), S, height(D), cls);
    if (virtual) rays += line(L, Y(edge), X(left), height(left), "extension");
    if (image > D && kind === "real" && !sharp) rays += line(S, height(D), X(right), height(right), "extension");
  }
  let ticks = "";
  for (let i = Math.ceil(left / 5) * 5; i <= right; i += 5) {
    ticks += line(X(i), h-27, X(i), h-(i % 10 ? 23 : 19), "tick");
    if (i % (scale < 3.2 ? 20 : 10) === 0) ticks += label(X(i), h-5, fmt(i), "ticktext");
  }
  let marks = "";
  for (const x of [u - f, u + f]) {
    if (x < left || x > right) continue;
    marks += `<circle class="focus-mark" cx="${X(x)}" cy="${mid}" r="3.5"/>` + label(X(x), mid+17, "F", "focus-text");
  }
  const screen = line(S, 34, S, h-33, sharp ? "screen focused" : "screen") +
    line(S, Y(rayHeight(b, -1, D)), S, Y(rayHeight(b, 1, D)), "spot");
  const projected = visible ? arrow(X(image), mid, Y(-v / u), virtual ? "ghost" : "image-arrow") : "";
  const off = visible || kind === "parallel" ? "" :
    label(virtual ? 8 : w-8, mid-14, virtual ? "← Image" : "Image →", "outside", virtual ? "start" : "end");
  const svg = grid(w,h) + line(0,mid,w,mid,"axis") +
    `<svg x="0" y="30" width="${w}" height="${h-60}" viewBox="0 30 ${w} ${h-60}" overflow="hidden">${screen}${rays}${lens(L,mid,sy+8)}${arrow(A,mid,Y(1),"lamp")}${projected}${marks}${off}</svg>` +
    label(A,20,"Lamp","warm") + label(S,20,"Screen") +
    line(20,h-27,w-20,h-27,"tick") + ticks +
    `<path class="cursor" d="M${L} ${h-27}l-5 -7h10Z"/>` +
    label(L,h-39,"Lens","cool");
  return { svg, h, visible };
}

function filmDrawing(film, w) {
  const { distance, diameter, solved } = film;
  const h = solved ? 214 : 162, start = 0.16*w, span = 0.5*w/17;
  const X = d => start + span*d;
  let svg = grid(w,h);
  const rows = solved ? [10,15] : [null];
  rows.forEach((f,i) => {
    const y = solved ? 57 + 101*i : 85;
    const r = solved ? 26 : 32;
    svg += line(6,y,X(17),y,"axis") + lens(start,y,r+8);
    for (const sign of [-1,0,1]) {
      svg += line(5,y+sign*r,start,y+sign*r,"ray");
      if (f) {
        const hit = y + sign*r*(1-distance/f);
        svg += line(start,y+sign*r,X(distance),hit,"ray") +
          line(X(distance),hit,X(17),y+sign*r*(1-17/f),"extension");
      }
    }
    const size = f ? spot(f,distance) : diameter;
    svg += line(X(distance),y-r-10,X(distance),y+r+10,"screen");
    if (!f) svg += label((start + X(distance))/2,y+5,"?","warm");
    svg += label(start, y-r-15, f ? cm(f) : "Lens", "cool");
    svg += label(X(distance),y-r-15,cm(distance),"");
    const cx = w*0.83;
    svg += `<circle class="film-ring" cx="${cx}" cy="${y}" r="${r+5}"/>`;
    if (size === null) svg += label(cx,y+5,"?");
    else svg += `<circle class="disk" cx="${cx}" cy="${y}" r="${Math.max(1.8,r*size/12)}"/>`;
    svg += label(cx,y+r+20,size === null ? "Unexposed" : size === 0 ? "Point" : fmt(size)+" mm","warm");
  });
  return {svg, h};
}

function decimal(name, title, unit) {
  return `<label class="number-field">${title}<span><input name="${name}" type="text" inputmode="decimal" maxlength="12" autocomplete="off"> ${unit}</span></label>`;
}
function slider(key, title, min, max) {
  return `<label class="adjust"><span>${title} <b data-reading="${key}"></b></span>
    <input name="${key}" type="range" min="${min}" max="${max}" step="1"></label>`;
}
function notice(key) {
  return `<p class="notice" data-note="${key}" role="status" aria-atomic="true"></p>`;
}
function display(key) {
  return `<svg class="plot" data-plot="${key}" role="img" xmlns="http://www.w3.org/2000/svg"></svg>`;
}

function layout() {
  return `<div class="instrument">
    <div class="modes" role="group" aria-label="Activity">
      <button data-mode="bench" aria-pressed="true">1 · Focus</button>
      <button data-mode="proof" aria-pressed="false">2 · Prove</button>
      <button data-mode="film" aria-pressed="false">3 · One exposure</button>
    </div>
    <section data-panel="bench">
      <div class="lead">
        <h3>Can you focus the lamp?</h3>
        <button data-act="reset-bench">Reset bench</button>
      </div>
      <p>Pick a lamp-to-screen distance. Slide the converging lens until the rays from the lamp tip meet on the screen. Keep the focal length fixed for each attempt.</p>
      <div class="presets" role="group" aria-label="Bench presets with a 20 cm lens">
        <span>Set the rail</span>
        ${[60,90,80].map(d => `<button data-rail="${d}">${d} cm</button>`).join("")}
      </div>
      <div class="view">
        ${display("bench")}
        <div class="meters">
          <div>Image <b data-val="kind"></b></div>
          <div>From lens · v <b data-val="v"></b></div>
          <div>Tip blur Ø <b data-val="blur"></b></div>
        </div>
      </div>
      <p class="caption" data-val="description"></p>
      <div class="controls">
        ${slider("u","Lens position u",5,55)}
        ${slider("f","Focal length f",5,30)}
        ${slider("D","Screen position D",40,120)}
      </div>
      <div class="actions">
        <button class="primary" data-act="focus">Check focus</button>
        <button data-act="impossible">No position works</button>
        <button data-mode="proof">Prove the limit →</button>
      </div>
      ${notice("bench")}
      <div class="actions exact" hidden>
        <button data-root="0">Set exact position</button><button data-root="1">Set second position</button>
      </div>
      <details>
        <summary>Read the diagram and measurements</summary>
        <p>Horizontal marks are in cm from the lamp. The blue lens has two focal points F. Heights are enlarged. The gold arrow is the lamp and the pale arrow marks its image. A dashed arrow means a virtual image. Dotted lines trace rays backward or continue them with the screen removed.</p>
        <p>For a 1 cm lamp and a 2 cm aperture, the bright strip shows the diameter of the lamp tip’s spot. The view clips large spots. The thin-lens rule is 1/f = 1/u + 1/v. Positive v points right. The screen is D − u from the lens. Sharp focus requires v = D − u.</p>
        <p>Sliders move in 1 cm steps and keep the lens at least 5 cm from each end. Shortening the rail may move the lens. Exact positions use the full calculation. Their slider thumb sits on the nearest mark. Readouts round to two decimals. The view expands left for virtual images.</p>
      </details>
    </section>
    <section data-panel="proof" hidden>
      <div class="lead"><h3>Rule out every lens position</h3><button data-act="reset-proof">Retry proof</button></div>
      <p>The lamp and screen are 60 cm apart. The focal length is 20 cm. Could a position between slider marks work?</p>
      <div class="equation">
        <span>At real focus, u and v are positive and D = u + v.</span>
        <strong>1/u + 1/v = 1/f <span>⇒</span> uv = fD</strong>
        <span>Compare the required product with what fits on the rail.</span>
        <strong>D² − 4uv = (u − v)² ≥ 0</strong>
      </div>
      <div class="questions">
        <label>What does the square prove?
          <select name="bound">
            <option value="">Choose a bound</option>
            <option value="minimum">uv ≥ D²/4, least at u = v</option>
            <option value="maximum">uv ≤ D²/4, greatest at u = v</option>
            <option value="strict">uv &lt; D²/4, always strictly less</option>
          </select>
        </label>
        ${decimal("minimum","Shortest rail for f = 20 cm","cm")}
      </div>
      <button class="primary" data-act="prove">Check proof</button>
      ${notice("proof")}
      <div data-unlock="proof" hidden>
        <p>At 60 cm the lens needs uv = 1,200 cm². The best split gives only 30 × 30 = 900 cm². Finer steps cannot help. At 80 cm, u = v = 40 cm works. On a longer rail the product rises from zero past fD and falls back to zero, giving two solutions.</p>
        <div class="comparison">
          <div>60 cm rail <span>900 / 1,200 cm²</span></div><div class="track"><span></span></div>
          <div>80 cm rail <span>1,600 / 1,600 cm²</span></div><div class="track full"><span></span></div>
          <small>Greatest possible product / required product</small>
        </div>
        <h3>Now use a 1 m rail</h3>
        <p>Choose the longest focal length that still produces a sharp real image. Why is your limit attainable?</p>
        <div class="questions">
          ${decimal("longest","Greatest focal length","cm")}
          <label>Justification
            <select name="why">
              <option value="">Choose a reason</option>
              <option value="single">The screen must be one f away</option>
              <option value="equal">u = v = 2f reaches the product bound</option>
              <option value="near">Move the lamp very close to the lens</option>
            </select>
          </label>
        </div>
        <button class="primary" data-act="apply">Check the 1 m case</button>
        ${notice("apply")}
        <button data-mode="film">Try one exposure →</button>
      </div>
    </section>
    <section data-panel="film" hidden>
      <div class="lead"><h3>Identify the hidden lens</h3><button data-act="reset-film">New film</button></div>
      <p>A parallel beam 12 mm across fills a converging lens with f = 10 or 15 cm. Place one sheet behind it. The film records only spot diameter. Which position lets you tell the lenses apart?</p>
      <div class="view">${display("film")}</div>
      <div class="presets" role="group" aria-label="Film distance behind lens">
        <span>Film distance</span>
        ${[10,12,15].map(d => `<button data-distance="${d}">${d} cm</button>`).join("")}
      </div>
      <button class="primary" data-act="expose">Expose film</button>
      ${notice("exposure")}
      <div data-unlock="identify" hidden>
        <label>What can the spot establish?
          <select name="identity">
            <option value="">Choose a conclusion</option>
            <option value="10">Only the 10 cm lens fits</option>
            <option value="15">Only the 15 cm lens fits</option>
            <option value="either">Either lens fits</option>
          </select>
        </label>
        <button class="primary" data-act="identify">Check conclusion</button>
        ${notice("identity")}
      </div>
      <div data-unlock="film" hidden>
        <div class="equation">
          <span>Similar triangles give the spot diameter at distance d.</span>
          <strong>Diameter = 12 mm × |1 − d/f|</strong>
          <span>At 12 cm one beam has crossed its focus and the other is still converging. Both give 2.4 mm. Film at 10 or 15 cm gives a point for just one lens.</span>
        </div>
        <h3>Swap the lens for a concave mirror</h3>
        <p>A 12 mm parallel beam reflects back toward a detector 16 cm in front of the mirror. It samples the reflected beam without blocking the incoming light. Use the same triangle rule along the reflected path.</p>
        <div class="questions pair">
          ${decimal("short","Spot for f = 12 cm","mm")}
          ${decimal("long","Spot for f = 24 cm","mm")}
        </div>
        <label>Can one diameter identify the mirror?
          <select name="direction">
            <option value="">Choose a reason</option>
            <option value="different">Yes, different focal lengths always give different sizes</option>
            <option value="opposite">No, equal widths occur on opposite sides of focus</option>
            <option value="point">No, the detector sees two point images</option>
          </select>
        </label>
        <button class="primary" data-act="mirror">Check mirror prediction</button>
        ${notice("mirror")}
      </div>
      <p class="caption">Ideal paraxial optics. Ignore diffraction, aberrations and detector thickness. The circle outlines the incoming beam. A dot represents a point.</p>
    </section>
  </div>`;
}

function describe(b) {
  if (b.kind === "parallel") return "u = f. The outgoing rays are parallel. The image is at infinity, so no finite screen can catch it.";
  if (b.kind === "virtual") return "u < f. Only the backward extensions meet. The upright virtual image cannot be projected.";
  if (b.sharp) return "Sharp. The inverted image lands on the screen, " + cm(b.s) + " behind the lens.";
  return "The inverted image forms " + cm(Math.abs(b.v - b.s)) +
    (b.v > b.s ? " beyond the screen if you remove it." : " before the screen. The rays have crossed.");
}

export async function mount(root, ctx) {
  root.innerHTML = layout();
  const get = selector => root.querySelector(selector);
  const all = selector => root.querySelectorAll(selector);
  const field = key => get(`[name="${key}"]`);
  const answer = key => field(key).value;
  const setText = (key, value) => { get(`[data-val="${key}"]`).textContent = value; };
  const show = (key, visible) => { get(`[data-unlock="${key}"]`).hidden = !visible; };
  function say(key, message = "", ok = false) {
    const n = get(`[data-note="${key}"]`);
    n.dataset.ok = String(ok);
    n.textContent = message;
  }
  let mode = "bench";
  let b = bench();
  const loadFilm = () => newFilm(Math.random() < 0.5 ? 10 : 15);
  let film = loadFilm();

  function draw() {
    if (mode === "proof") return;
    const plot = get(`[data-plot="${mode}"]`);
    const w = Math.max(280, Math.min(1100, Math.round(plot.clientWidth || root.clientWidth || 320)));
    const pic = mode === "bench" ? diagram(b, w) : filmDrawing(film, w);
    const alt = mode === "bench" ?
      `Lamp at zero, lens at ${cm(b.u)}, focal length ${cm(b.f)}, screen at ${cm(b.D)}. ${describe(b)} Tip blur diameter ${cm(b.blur)}.` :
      `Film ${cm(film.distance)} behind the lens. ` + (film.diameter === null ? "Unexposed." :
        film.solved ? `For the 10 and 15 cm lenses, diameters are ${fmt(spot(10,film.distance))} and ${fmt(spot(15,film.distance))} mm respectively.` :
          `Diameter ${fmt(film.diameter)} mm.`);
    plot.setAttribute("viewBox", `0 0 ${w} ${pic.h}`);
    plot.setAttribute("aria-label", alt);
    plot.innerHTML = pic.svg;
  }

  function updateBench() {
    field("u").max = String(b.D - 5);
    for (const key of ["u","f","D"]) {
      const reading = (Number.isInteger(b[key]) ? "" : "≈ ") + cm(b[key]);
      field(key).value = String(Math.round(b[key]));
      field(key).setAttribute("aria-valuetext", reading);
      get(`[data-reading="${key}"]`).textContent = reading;
    }
    for (const btn of all("[data-rail]")) {
      btn.setAttribute("aria-pressed", String(+btn.dataset.rail === b.D && b.f === 20));
    }
    setText("kind", b.kind === "parallel" ? "At infinity" : b.kind === "virtual" ? "Virtual" : b.sharp ? "Sharp" : "Real");
    setText("v", b.v === Infinity ? "∞" : cm(b.v));
    setText("blur", cm(b.blur));
    setText("description", describe(b));
    get(".exact").hidden = true;
    say("bench");
    draw();
  }

  function checkBench(action) {
    if (claim(b, action)) {
      if (action === "impossible") say("bench", "Correct. No lens position works here. Prove why in step 2, or try a longer rail.", true);
      else say("bench", b.roots.length === 1 ? "Focused. This midpoint is the only solution. Can you prove why?" :
        "Focused. Swap the object and image distances to find a second position.", true);
    } else if (b.roots.length === 0) {
      say("bench", "The spot still has width. Try moving the lens, or decide whether any position can work.");
    } else {
      const between = !Number.isInteger(b.roots[0]);
      const intro = action === "impossible" ? "A position does work." : "The rays miss their target.";
      say("bench", intro + (between ? " The solutions fall between slider marks. Set an exact position below." :
        " Look for u × (D − u) = f × D. Try the midpoint first."));
      if (between) {
        get(".exact").hidden = false;
        for (const btn of all("[data-root]")) btn.textContent = "Set u ≈ " + cm(b.roots[+btn.dataset.root]);
      }
    }
  }

  function updateFilm() {
    const exposed = film.diameter !== null;
    for (const btn of all("[data-distance]")) {
      btn.disabled = exposed;
      btn.setAttribute("aria-pressed", String(film.distance === +btn.dataset.distance));
    }
    const shutter = get('[data-act="expose"]');
    shutter.disabled = exposed;
    shutter.textContent = exposed ? "Film used" : "Expose film";
    show("identify", exposed);
    show("film", film.solved);
    say("exposure", exposed ? `At ${cm(film.distance)} the film recorded ${film.diameter === 0 ? "a point (0 mm)" : "a " + fmt(film.diameter) + " mm spot"}.` : "", true);
    field("identity").disabled = film.solved;
    get('[data-act="identify"]').disabled = film.solved;
    draw();
  }

  function reset(panel) {
    const section = get(`[data-panel="${panel}"]`);
    for (const input of section.querySelectorAll('input[type="text"], select')) input.value = "";
    for (const note of section.querySelectorAll("[data-note]")) say(note.dataset.note);
    if (panel === "bench") {
      b = bench();
      updateBench();
    } else if (panel === "proof") show("proof", false);
    else {
      film = loadFilm();
      updateFilm();
    }
  }

  function checkProof() {
    const result = proofCheck(answer("bound"), answer("minimum"));
    const messages = {
      missing: "Choose an inequality and enter a distance in cm.",
      bound: "Subtract the nonnegative square from D². What remains is 4uv. The square can be zero.",
      distance: "Substitute fD for uv in uv ≤ D²/4, then divide by positive D. Use f = 20 cm.",
      proved: "Correct. fD ≤ D²/4 gives D ≥ 4f. Equality requires u = v = 2f. The shortest rail is 80 cm."
    };
    show("proof", result === "proved");
    say("proof", messages[result], result === "proved");
  }

  function checkTransfer(mirror) {
    const result = mirror ?
      transferCheck("mirror", answer("short"), answer("direction"), answer("long")) :
      transferCheck("bench", answer("longest"), answer("why"));
    const messages = {
      missing: "Complete every measurement and choose a reason. Use numbers without units.",
      length: "Convert 1 m to 100 cm. Solve 100 cm ≥ 4f for the largest f.",
      spots: "Use 16 cm for d in both ratios. Multiply each absolute difference from 1 by 12 mm.",
      reason: mirror ? "Compare the signs of 1 − 16/12 and 1 − 16/24 before taking absolute values." :
        "The limiting rail makes (u − v)² zero. Which split does that require?",
      passed: mirror ? "Correct. The signed ratios are −⅓ and +⅓. Both spots span 4 mm, so diameter alone cannot identify the mirror." :
        "Correct. With f = 25 cm the lens sits 50 cm from each end. Any longer focal length would need more than 1 m."
    };
    say(mirror ? "mirror" : "apply", messages[result], result === "passed");
  }

  function onInput(event) {
    const {name, value} = event.target;
    if (["u","f","D"].includes(name)) {
      b = adjust(b, name, Number(value));
      updateBench();
    } else if (["bound","minimum"].includes(name)) {
      say("proof");
      show("proof", false);
      say("apply");
    } else if (["longest","why"].includes(name)) say("apply");
    else if (name === "identity") say("identity");
    else if (["short","long","direction"].includes(name)) say("mirror");
  }

  function onClick(event) {
    const btn = event.target.closest("button");
    if (!btn || !root.contains(btn) || btn.disabled) return;
    const {mode: next, act, rail, distance, root: position} = btn.dataset;
    if (next) {
      mode = next;
      for (const item of all(".modes button")) item.setAttribute("aria-pressed", String(item.dataset.mode === mode));
      for (const section of all("[data-panel]")) section.hidden = section.dataset.panel !== mode;
      if (btn.hidden || btn.closest("[hidden]")) get(`.modes [data-mode="${mode}"]`).focus();
      draw();
    } else if (rail) {
      b = bench(20, rail === "60" ? 30 : 25, Number(rail));
      updateBench();
    } else if (position !== undefined) {
      b = bench(b.f, b.roots[Number(position)], b.D);
      updateBench();
      checkBench("focus");
      get('[data-act="focus"]').focus();
    } else if (distance) {
      film = filmStep(film, "place", Number(distance));
      updateFilm();
    } else if (act?.startsWith("reset-")) reset(act.slice(6));
    else if (act === "focus" || act === "impossible") checkBench(act);
    else if (act === "prove") checkProof();
    else if (act === "apply" || act === "mirror") checkTransfer(act === "mirror");
    else if (act === "expose") {
      film = filmStep(film, "expose");
      updateFilm();
      field("identity").focus();
    } else if (act === "identify") {
      film = filmStep(film, "identify", answer("identity"));
      if (film.solved) {
        updateFilm();
        say("identity", film.distance === 12 ? "Correct. The measurement is ambiguous. Try a new film at a more revealing distance or tackle the mirror below." :
          "Correct. The other lens would produce a different diameter. Compare the two paths above.", true);
        field("short").focus();
      } else {
        say("identity", !answer("identity") ? "Choose an inference first." : film.distance === 12 ?
          "Test both possibilities. Compare |1 − 12/10| with |1 − 12/15|. Can a diameter reveal which way the rays travel across the axis?" :
          "At d = f the rays meet at a point. A nonzero diameter rules that focal length out.");
      }
    }
  }

  updateFilm();
  updateBench();
  root.addEventListener("input", onInput, {signal:ctx.signal});
  root.addEventListener("click", onClick, {signal:ctx.signal});
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(draw) : null;
  observer?.observe(root);
  function cleanup() {
    observer?.disconnect();
    root.removeEventListener("input", onInput);
    root.removeEventListener("click", onClick);
  }
  ctx.signal.addEventListener("abort", cleanup, {once:true});
  return cleanup;
}
