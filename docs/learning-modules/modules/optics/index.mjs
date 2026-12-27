// All bench distances are in cm. The screen position D is measured from the lamp.
function requireNumber(value, low, high) {
  if (!Number.isFinite(value) || value < low || value > high) throw new RangeError("Значение вне диапазона прибора");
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
  if (!["u", "D", "f"].includes(key) || !Number.isInteger(value)) throw new RangeError("Выбери целую отметку шкалы");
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
  throw new RangeError("Неизвестная задача");
}

export function spot(f, distance) {
  requireNumber(f, 10, 24);
  requireNumber(distance, 0, 24);
  return 12 * Math.abs(1 - distance / f);
}

export function newFilm(secret) {
  if (![10, 15].includes(secret)) throw new RangeError("Неизвестная линза");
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
const cm = x => fmt(x) + " см";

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
    label(virtual ? 8 : w-8, mid-14, virtual ? "← Изображение" : "Изображение →", "outside", virtual ? "start" : "end");
  const svg = grid(w,h) + line(0,mid,w,mid,"axis") +
    `<svg x="0" y="30" width="${w}" height="${h-60}" viewBox="0 30 ${w} ${h-60}" overflow="hidden">${screen}${rays}${lens(L,mid,sy+8)}${arrow(A,mid,Y(1),"lamp")}${projected}${marks}${off}</svg>` +
    label(A,20,"Лампа","warm") + label(S,20,"Экран") +
    line(20,h-27,w-20,h-27,"tick") + ticks +
    `<path class="cursor" d="M${L} ${h-27}l-5 -7h10Z"/>` +
    label(L,h-39,"Линза","cool");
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
    svg += label(start, y-r-15, f ? cm(f) : "Линза", "cool");
    svg += label(X(distance),y-r-15,cm(distance),"");
    const cx = w*0.83;
    svg += `<circle class="film-ring" cx="${cx}" cy="${y}" r="${r+5}"/>`;
    if (size === null) svg += label(cx,y+5,"?");
    else svg += `<circle class="disk" cx="${cx}" cy="${y}" r="${Math.max(1.8,r*size/12)}"/>`;
    svg += label(cx,y+r+20,size === null ? "Нет снимка" : size === 0 ? "Точка" : fmt(size)+" мм","warm");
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
    <div class="modes" role="group" aria-label="Задание">
      <button data-mode="bench" aria-pressed="true">1 · Фокус</button>
      <button data-mode="proof" aria-pressed="false">2 · Вывод</button>
      <button data-mode="film" aria-pressed="false">3 · Один кадр</button>
    </div>
    <section data-panel="bench">
      <div class="lead">
        <h3>Сможешь получить резкое изображение лампы?</h3>
        <button data-act="reset-bench">Сбросить настройки</button>
      </div>
      <p>Выбери расстояние от лампы до экрана. Двигай собирающую линзу, пока лучи от верхушки лампы не сойдутся на экране. В пределах одной попытки не меняй фокусное расстояние.</p>
      <div class="presets" role="group" aria-label="Готовые настройки для линзы с фокусным расстоянием 20 см">
        <span>Длина скамьи</span>
        ${[60,90,80].map(d => `<button data-rail="${d}">${d} см</button>`).join("")}
      </div>
      <div class="view">
        ${display("bench")}
        <div class="meters">
          <div>Изображение <b data-val="kind"></b></div>
          <div>От линзы · v <b data-val="v"></b></div>
          <div>Ø пятна <b data-val="blur"></b></div>
        </div>
      </div>
      <p class="caption" data-val="description"></p>
      <div class="controls">
        ${slider("u","Положение линзы u",5,55)}
        ${slider("f","Фокусное расстояние f",5,30)}
        ${slider("D","Положение экрана D",40,120)}
      </div>
      <div class="actions">
        <button class="primary" data-act="focus">Проверить фокус</button>
        <button data-act="impossible">Решения нет</button>
        <button data-mode="proof">Доказать условие →</button>
      </div>
      ${notice("bench")}
      <div class="actions exact" hidden>
        <button data-root="0">Точное положение</button><button data-root="1">Второе положение</button>
      </div>
      <details>
        <summary>Как читать схему и показания</summary>
        <p>Горизонтальная шкала показывает расстояние от лампы в сантиметрах. У синей линзы два фокуса F. Масштаб по вертикали увеличен. Золотая стрелка — лампа, светлая — её изображение. Штриховая стрелка обозначает мнимое изображение. Пунктирные линии продолжают лучи назад или вперёд за убранный экран.</p>
        <p>Высота лампы 1 см, диаметр отверстия линзы 2 см. Яркая полоска показывает диаметр пятна от верхушки лампы. Крупные пятна видны не целиком. Формула тонкой линзы 1/f = 1/u + 1/v. Положительное направление v — вправо. От линзы до экрана D − u. Для резкости нужно v = D − u.</p>
        <p>Шаг ползунков 1 см. Линза всегда не ближе 5 см к краям. При уменьшении длины скамьи линза может сдвинуться. Точные положения рассчитываются без округления, а ползунок встаёт на ближайшую отметку. Показания округлены до двух знаков после запятой. Для мнимых изображений схема расширяется влево.</p>
      </details>
    </section>
    <section data-panel="proof" hidden>
      <div class="lead"><h3>Докажи, что подходящего положения нет</h3><button data-act="reset-proof">Попробовать снова</button></div>
      <p>От лампы до экрана 60 см. Фокусное расстояние 20 см. Может ли решение лежать между делениями шкалы?</p>
      <div class="equation">
        <span>Для действительного изображения на экране u и v положительны, D = u + v.</span>
        <strong>1/u + 1/v = 1/f <span>⇒</span> uv = fD</strong>
        <span>Сравни нужное произведение с наибольшим возможным на этой скамье.</span>
        <strong>D² − 4uv = (u − v)² ≥ 0</strong>
      </div>
      <div class="questions">
        <label>Что следует из неотрицательности квадрата?
          <select name="bound">
            <option value="">Выбери неравенство</option>
            <option value="minimum">uv ≥ D²/4, минимум при u = v</option>
            <option value="maximum">uv ≤ D²/4, максимум при u = v</option>
            <option value="strict">uv &lt; D²/4, всегда строго меньше</option>
          </select>
        </label>
        ${decimal("minimum","Минимальная длина скамьи при f = 20 см","см")}
      </div>
      <button class="primary" data-act="prove">Проверить доказательство</button>
      ${notice("proof")}
      <div data-unlock="proof" hidden>
        <p>При длине 60 см нужно uv = 1200 см². Но максимум равен всего 30 × 30 = 900 см². Уменьшение шага не поможет. При длине 80 см подходит u = v = 40 см. На более длинной скамье произведение растёт от нуля, превышает fD и снова падает до нуля. Получаются два решения.</p>
        <div class="comparison">
          <div>Скамья 60 см <span>900 / 1200 см²</span></div><div class="track"><span></span></div>
          <div>Скамья 80 см <span>1600 / 1600 см²</span></div><div class="track full"><span></span></div>
          <small>Максимальное произведение / нужное произведение</small>
        </div>
        <h3>Теперь длина скамьи 1 м</h3>
        <p>Найди наибольшее фокусное расстояние, при котором ещё можно получить резкое действительное изображение. Почему эта граница достижима?</p>
        <div class="questions">
          ${decimal("longest","Наибольшее фокусное расстояние","см")}
          <label>Обоснование
            <select name="why">
              <option value="">Выбери причину</option>
              <option value="single">Экран нужно поставить на расстоянии f от линзы</option>
              <option value="equal">При u = v = 2f произведение максимально</option>
              <option value="near">Поднести лампу вплотную к линзе</option>
            </select>
          </label>
        </div>
        <button class="primary" data-act="apply">Проверить для 1 м</button>
        ${notice("apply")}
        <button data-mode="film">Перейти к съёмке →</button>
      </div>
    </section>
    <section data-panel="film" hidden>
      <div class="lead"><h3>Определи, какая линза установлена</h3><button data-act="reset-film">Новая плёнка</button></div>
      <p>Параллельный пучок диаметром 12 мм заполняет собирающую линзу с f = 10 или 15 см. Поставь за ней один лист фотоплёнки. Плёнка фиксирует только диаметр пятна. Где её поставить, чтобы различить линзы?</p>
      <div class="view">${display("film")}</div>
      <div class="presets" role="group" aria-label="Расстояние от линзы до плёнки за ней">
        <span>До плёнки</span>
        ${[10,12,15].map(d => `<button data-distance="${d}">${d} см</button>`).join("")}
      </div>
      <button class="primary" data-act="expose">Сделать снимок</button>
      ${notice("exposure")}
      <div data-unlock="identify" hidden>
        <label>Что можно узнать по пятну?
          <select name="identity">
            <option value="">Выбери вывод</option>
            <option value="10">Подходит только линза с f = 10 см</option>
            <option value="15">Подходит только линза с f = 15 см</option>
            <option value="either">Подходят обе линзы</option>
          </select>
        </label>
        <button class="primary" data-act="identify">Проверить вывод</button>
        ${notice("identity")}
      </div>
      <div data-unlock="film" hidden>
        <div class="equation">
          <span>Из подобия треугольников найдём диаметр пятна на расстоянии d.</span>
          <strong>Диаметр = 12 мм × |1 − d/f|</strong>
          <span>На расстоянии 12 см один пучок уже прошёл фокус, а другой ещё сходится. Оба дают пятно диаметром 2,4 мм. На расстоянии 10 или 15 см только одна линза даст точку.</span>
        </div>
        <h3>Замени линзу вогнутым зеркалом</h3>
        <p>Параллельный пучок диаметром 12 мм отражается к датчику в 16 см перед зеркалом. Датчик измеряет отражённый пучок, не перекрывая падающий свет. Примени то же правило подобия вдоль пути отражённых лучей.</p>
        <div class="questions pair">
          ${decimal("short","Ø пятна при f = 12 см","мм")}
          ${decimal("long","Ø пятна при f = 24 см","мм")}
        </div>
        <label>Можно ли определить зеркало по одному диаметру?
          <select name="direction">
            <option value="">Выбери причину</option>
            <option value="different">Да, при разных f диаметры всегда разные</option>
            <option value="opposite">Нет, по обе стороны фокуса возможен один диаметр</option>
            <option value="point">Нет, датчик видит две точки</option>
          </select>
        </label>
        <button class="primary" data-act="mirror">Проверить прогноз для зеркала</button>
        ${notice("mirror")}
      </div>
      <p class="caption">Идеальная модель для лучей вблизи оптической оси. Пренебреги дифракцией, аберрациями и толщиной датчика. Окружность показывает границу падающего пучка. Точка обозначает точечное изображение.</p>
    </section>
  </div>`;
}

function describe(b) {
  if (b.kind === "parallel") return "u = f. После линзы лучи параллельны. Изображение бесконечно далеко, поэтому ни на каком конечном расстоянии экран его не поймает.";
  if (b.kind === "virtual") return "u < f. Пересекаются только продолжения лучей назад. Прямое мнимое изображение нельзя получить на экране.";
  if (b.sharp) return "Изображение резкое и перевёрнутое. Экран находится в " + cm(b.s) + " за линзой.";
  return "Перевёрнутое изображение получается в " + cm(Math.abs(b.v - b.s)) +
    (b.v > b.s ? " за экраном, если его убрать." : " перед экраном. Лучи уже пересеклись.");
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
      `Лампа на нулевой отметке, линза на отметке ${cm(b.u)}, фокусное расстояние ${cm(b.f)}, экран на отметке ${cm(b.D)}. ${describe(b)} Диаметр пятна от верхушки лампы ${cm(b.blur)}.` :
      `Плёнка в ${cm(film.distance)} за линзой. ` + (film.diameter === null ? "Снимка пока нет." :
        film.solved ? `Для линз с фокусным расстоянием 10 и 15 см диаметры равны ${fmt(spot(10,film.distance))} и ${fmt(spot(15,film.distance))} мм соответственно.` :
          `Диаметр ${fmt(film.diameter)} мм.`);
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
    setText("kind", b.kind === "parallel" ? "На бесконечности" : b.kind === "virtual" ? "Мнимое" : b.sharp ? "Резкое" : "Действительное");
    setText("v", b.v === Infinity ? "∞" : cm(b.v));
    setText("blur", cm(b.blur));
    setText("description", describe(b));
    get(".exact").hidden = true;
    say("bench");
    draw();
  }

  function checkBench(action) {
    if (claim(b, action)) {
      if (action === "impossible") say("bench", "Верно. Здесь ни одно положение не подойдёт. Докажи это на шаге 2 или попробуй более длинную скамью.", true);
      else say("bench", b.roots.length === 1 ? "Изображение резкое. Единственное решение — середина скамьи. Сможешь это доказать?" :
        "Изображение резкое. Поменяй местами расстояния от линзы до предмета и до изображения, чтобы найти второе положение.", true);
    } else if (b.roots.length === 0) {
      say("bench", "У пятна ещё есть ширина. Сдвинь линзу или реши, возможно ли здесь получить резкое изображение.");
    } else {
      const between = !Number.isInteger(b.roots[0]);
      const intro = action === "impossible" ? "Подходящее положение есть." : "Лучи не сходятся на экране.";
      say("bench", intro + (between ? " Решения лежат между делениями. Выбери точное положение ниже." :
        " Ищи u × (D − u) = f × D. Сначала проверь середину."));
      if (between) {
        get(".exact").hidden = false;
        for (const btn of all("[data-root]")) btn.textContent = "Задать u ≈ " + cm(b.roots[+btn.dataset.root]);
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
    shutter.textContent = exposed ? "Плёнка использована" : "Сделать снимок";
    show("identify", exposed);
    show("film", film.solved);
    say("exposure", exposed ? `На расстоянии ${cm(film.distance)} плёнка зафиксировала ${film.diameter === 0 ? "точку (0 мм)" : "пятно диаметром " + fmt(film.diameter) + " мм"}.` : "", true);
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
      missing: "Выбери неравенство и введи расстояние в см.",
      bound: "Вычти неотрицательный квадрат из D². Останется 4uv. Квадрат может быть равен нулю.",
      distance: "Подставь fD вместо uv в uv ≤ D²/4 и раздели на положительное D. Возьми f = 20 см.",
      proved: "Верно. Из fD ≤ D²/4 следует D ≥ 4f. Равенство достигается при u = v = 2f. Минимальная длина скамьи 80 см."
    };
    show("proof", result === "proved");
    say("proof", messages[result], result === "proved");
  }

  function checkTransfer(mirror) {
    const result = mirror ?
      transferCheck("mirror", answer("short"), answer("direction"), answer("long")) :
      transferCheck("bench", answer("longest"), answer("why"));
    const messages = {
      missing: "Заполни все поля и выбери обоснование. Вводи числа без единиц измерения.",
      length: "Переведи 1 м в 100 см. Из неравенства 100 см ≥ 4f найди наибольшее f.",
      spots: "В обоих отношениях возьми d = 16 см. Умножь модуль разности между 1 и каждым отношением на 12 мм.",
      reason: mirror ? "Сравни знаки выражений 1 − 16/12 и 1 − 16/24 до вычисления модулей." :
        "При минимальной длине скамьи (u − v)² = 0. Как тогда соотносятся u и v?",
      passed: mirror ? "Верно. До взятия модуля получаются −⅓ и +⅓. У обоих пятен диаметр 4 мм. По одному диаметру зеркало не определить." :
        "Верно. При f = 25 см от линзы до каждого края по 50 см. При большем фокусном расстоянии понадобится скамья длиннее 1 м."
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
        say("identity", film.distance === 12 ? "Верно. Измерение не даёт однозначного ответа. Возьми новую плёнку и выбери другое расстояние или переходи к задаче с зеркалом." :
          "Верно. С другой линзой диаметр отличался бы. Сравни пути лучей на схемах выше.", true);
        field("short").focus();
      } else {
        say("identity", !answer("identity") ? "Сначала выбери вывод." : film.distance === 12 ?
          "Проверь обе возможности. Сравни |1 − 12/10| и |1 − 12/15|. Можно ли по диаметру понять, в какую сторону лучи пересекают ось?" :
          "При d = f лучи сходятся в точке. Ненулевой диаметр исключает это фокусное расстояние.");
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
