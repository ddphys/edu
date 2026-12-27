// The only inputs are the choices in these three experiments.
const topics = [
  {
    name: "Тяготение",
    valid: "На одном и том же расстоянии от центра при удвоении массы планеты притяжение удваивается.",
    leap: "Значит, у поверхности более массивной планеты притяжение всегда сильнее.",
    setup: "Отпусти один и тот же зонд у поверхности каждой планеты. Планеты шарообразны и не вращаются. Масса Земли — M, радиус — R, ускорение свободного падения у поверхности — g₀. Используй формулу g = G × масса / радиус², где G — постоянная.",
    task: "Добейся, чтобы у поверхности планеты массой 2M притяжение было слабее земного.",
    conditions: ["Радиус R", "Радиус 1,25R", "Радиус 2R"],
    hint: "Притяжение всё ещё сильнее земного. Увеличь радиус планеты, чтобы зонд оказался дальше от центра.",
    questions: [
      {
        title: "Где ошибка в рассуждении Пипа?",
        answers: [
          ["При удвоении массы притяжение никогда не удваивается.", "Сравни притяжение на одном и том же расстоянии. Множитель массы действительно удваивается."],
          ["Расстояния от поверхностей до центров планет могут быть разными.", "Если радиус удвоить, множитель, зависящий от расстояния, станет равен ¼ исходного. При удвоенной массе получим 2 × ¼ = ½ земного притяжения."],
          ["Вес зонда уменьшился, потому что изменилась его масса.", "Зонд тот же. При неизменной массе вес может меняться."]
        ], key: 1
      },
      {
        title: "Какое утверждение Пипа будет верным?",
        answers: [
          ["При равных радиусах у более массивной планеты притяжение у поверхности сильнее.", "При постоянном радиусе g = GM/R² растёт прямо пропорционально массе."],
          ["При равных массах притяжение у поверхности сильнее у планеты с бо́льшим радиусом.", "Если при постоянной массе удвоить радиус, притяжение у поверхности уменьшится в четыре раза."],
          ["Удвоение массы всегда уменьшает притяжение у поверхности вдвое.", "Для этого пришлось удвоить и радиус. Попробуй оставить радиус в формуле неизменным."]
        ], key: 0
      },
      {
        title: "Как изменится ускорение свободного падения у поверхности?",
        scene: "У двух шарообразных невращающихся звёзд одинаковая средняя плотность. Радиус звезды B втрое больше радиуса звезды A. Используй формулы M = плотность × 4πR³/3 и g = GM/R².",
        answers: [
          ["Уменьшится в 9 раз из-за расстояния.", "Так было бы при одинаковых массах. При равных плотностях у более крупной звезды больше масса."],
          ["Вырастет в 27 раз из-за объёма.", "Масса выросла в 27 раз, но и поверхность теперь втрое дальше от центра."],
          ["Вырастет втрое, потому что масса растёт быстрее квадрата радиуса.", "При одинаковой плотности M пропорциональна R³. После деления на R² остаётся R. Отношение равно 27/9 = 3."]
        ], key: 2
      }
    ]
  },
  {
    name: "Лифт",
    valid: "Когда книга покоится, пол толкает её вверх с той же силой, с какой Земля притягивает её вниз.",
    leap: "Это пара сил по третьему закону Ньютона, поэтому они всегда уравновешивают друг друга.",
    setup: "Книга массой 2 кг лежит на полу лифта и не отрывается от него. На неё действуют только пол и Земля. Прими g = 10 м/с². Положительное направление — вверх.",
    task: "Сделай так, чтобы силы, действующие на книгу, различались по модулю.",
    conditions: ["Подъём с постоянной скоростью 2 м/с", "Ускорение 2 м/с² вверх", "Ускорение 2 м/с² вниз"],
    hint: "При равномерном движении силы по-прежнему равны по модулю. Попробуй изменить скорость.",
    questions: [
      {
        title: "Почему объяснение Пипа неверно?",
        answers: [
          ["В покое книга не может быть в равновесии.", "В покое ускорение книги равно нулю, поэтому силы уравновешены."],
          ["При ускорении третий закон Ньютона перестаёт действовать.", "В каждой паре силы по-прежнему равны по модулю и противоположны по направлению. Проверь, к каким телам они приложены."],
          ["Обе силы действуют на книгу, поэтому не могут образовать пару по третьему закону Ньютона.", "В покое силы уравновешены, потому что ускорение равно нулю. Реакция опоры N может меняться, ведь N − mg = ma. Силы в паре по третьему закону Ньютона действуют на разные тела."]
        ], key: 2
      },
      {
        title: "Найди пару для каждой силы.",
        prompt: "Сначала найди пару для силы, с которой пол действует на книгу, затем для силы притяжения книги к Земле.",
        answers: [
          ["Земля притягивает книгу, пол толкает книгу.", "Обе силы по-прежнему приложены к книге. В каждом взаимодействии поменяй тела местами."],
          ["Книга давит на пол, книга притягивает Землю.", "Две силы контакта образуют одну пару, две силы притяжения — другую. Обе пары сохраняются при ускорении."],
          ["Книга притягивает Землю, книга давит на пол.", "Это нужные силы, но в обратном порядке. Начни с пары сил контакта."]
        ], key: 1,
        repair: "Силы, действующие на книгу, уравновешены при нулевом ускорении. У каждой есть парная сила, действующая на другое тело."
      },
      {
        title: "Как связаны силы, с которыми автомобиль и прицеп тянут друг друга?",
        scene: "Автомобиль и более тяжёлый прицеп вместе разгоняются по горизонтальной дороге. Силы передаются через идеальную невесомую сцепку. Считай её частью автомобиля.",
        answers: [
          ["Они равны по модулю, противоположно направлены и действуют на разные тела. На прицеп действует только одна из них.", "Автомобиль тянет прицеп вперёд, а прицеп тянет автомобиль назад с такой же силой. В сумму сил для прицепа входит только первая."],
          ["Они равны по модулю и противоположно направлены, поэтому уравновешивают друг друга на прицепе.", "Обведи прицеп. Окажется ли внутри границы сила, действующая на автомобиль?"],
          ["Автомобиль тянет сильнее, потому что прицеп тяжелее.", "От массы зависит ускорение при заданной равнодействующей. Силы взаимодействия по-прежнему равны по модулю."]
        ], key: 0
      }
    ]
  },
  {
    name: "Торможение",
    valid: "При равнозамедленном торможении до остановки удвоение начальной скорости удваивает среднюю скорость.",
    leap: "Значит, тормозной путь всегда удваивается.",
    setup: "Торможение равнозамедленное до полной остановки. Время реакции не учитывай. В первом опыте начальная скорость равна 10 м/с, время торможения — 4 с. Во втором начни с 20 м/с.",
    task: "Найди один пример, который опровергает правило, и один, в котором оно выполняется.",
    conditions: ["Сохранить замедление 2,5 м/с²", "Сохранить время торможения 4 с"],
    hint: "Теперь проверь другое условие. Сравни площади закрашенных областей.",
    questions: [
      {
        title: "Что упустил Пип?",
        answers: [
          ["Средняя скорость должна равняться начальной.", "Скорость равномерно падает до нуля. Средняя скорость равна полусумме начальной и конечной."],
          ["Путь зависит и от времени торможения.", "Путь равен площади под графиком скорости. При неизменном замедлении и высота, и основание треугольника удваиваются, поэтому площадь растёт в четыре раза."],
          ["На большой скорости водитель реагирует позже.", "В обоих опытах отсчёт начинается с момента торможения. Время реакции исключено."]
        ], key: 1
      },
      {
        title: "При каком условии путь вырастет ровно вдвое, как утверждает Пип?",
        answers: [
          ["Оставить замедление прежним и удвоить время.", "Треугольник станет вдвое выше и вдвое шире. Путь вырастет в четыре раза."],
          ["Сократить время вдвое и удвоить начальную скорость.", "Если средняя скорость удвоится, а время сократится вдвое, путь не изменится."],
          ["Удвоить замедление, чтобы время торможения не изменилось.", "При том же времени 4 с удвоенная средняя скорость даёт 40 м вместо 20 м. Для этого нужно замедление 5 м/с²."]
        ], key: 2,
        repair: "Удвоение начальной скорости удваивает тормозной путь, если время торможения остаётся прежним."
      },
      {
        title: "Как соотносятся энергии пружин B и A?",
        scene: "Жёсткость идеальной пружины B вдвое больше жёсткости k пружины A. Сравни их энергии сначала при одинаковом удлинении x, затем при одинаковой приложенной силе F в равновесии. Используй F = kx и E = ½kx².",
        answers: [
          ["При равном удлинении у B вдвое больше энергии, при равной силе — вдвое меньше.", "При постоянном x энергия пропорциональна k. При постоянной F подстановка x = F/k даёт E = F²/(2k). Если удвоить жёсткость, энергия уменьшится вдвое."],
          ["У B вдвое больше энергии в обоих случаях.", "При одинаковой силе более жёсткая пружина растягивается меньше. Перед сравнением замени x на F/k."],
          ["При равном удлинении у B вдвое меньше энергии, при равной силе — вдвое больше.", "Сначала зафиксируй x в формуле ½kx². Тогда с ростом k энергия растёт."]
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
    return { radius, gravity, result: `${String(gravity).replace('.', ',')} g₀`, breaks: gravity < 1 };
  }
  if (topic === 1) {
    const a = [0, 2, -2][i];
    const normal = 2 * (10 + a);
    return { a, normal, result: `${normal} Н вверх`, breaks: normal !== 20 };
  }
  const time = i === 0 ? 20 / 2.5 : 4;
  const distance = 20 * time / 2;
  return { time, distance, result: `${distance} м`, breaks: distance !== 40 };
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
    <text x="100" y="${84-size}">${normal} Н</text><text x="67" y="131">20 Н</text>`;
}

function brake(speed, time) {
  const x = 36 + 18 * time;
  const y = 124 - 4.5 * speed;
  return `<path d="M36 34H180M36 79H180M108 34V124M180 34V124" stroke="#49657d" stroke-dasharray="3 4"/>
    <path d="M36 124V${y}L${x} 124Z" fill="currentColor" fill-opacity=".36"/>
    <path d="M36 29V124H188" stroke="white" fill="none"/>
    <path d="M36 ${y}L${x} 124" stroke="currentColor" stroke-width="3"/>
    <circle cx="${x}" cy="124" r="4" fill="currentColor"/>
    <text x="40" y="18">м/с</text><text x="17" y="40">20</text><text x="17" y="85">10</text>
    <text x="30" y="146">0</text><text x="108" y="146">4</text><text x="178" y="146">8 с</text>`;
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
    reference = panel("Земля · M", planet(100, 74, 30, "R"), "1 g₀", "Ускорение у поверхности");
    comparison = panel("Планета · 2M", sample ? planet(100, 74, 30 * sample.radius, sample.radius === 1 ? "R" : String(sample.radius).replace('.', ',') + "R")
      : `<circle cx="100" cy="74" r="60" stroke="currentColor" stroke-dasharray="4 5" fill="none"/>${planet(100,74,30,"?")}`,
      sample?.result ?? "?", a ?? "Выбери радиус");
    legend = "Белые точки отмечают центр и зонд. Масштаб радиусов одинаковый.";
  } else if (t === 1) {
    reference = panel("В покое", lift(20), "20 Н вверх", "20 Н вниз");
    comparison = panel(sample ? `a = ${sample.a} м/с²` : "В движении", sample ? lift(sample.normal)
      : `<path d="M41 8V144H159V8M41 107H159" stroke="currentColor" fill="none" stroke-dasharray="5 4"/><text x="100" y="84">?</text>`,
      sample?.result ?? "?", "20 Н вниз");
    legend = "Длина стрелки показывает модуль силы, действующей на книгу. Вверх направлена реакция опоры, вниз — сила тяжести.";
  } else {
    reference = panel("10 м/с", brake(10,4), "20 м", "4 с · 2,5 м/с²");
    comparison = panel("20 м/с", sample ? brake(20,sample.time)
      : `<path d="M36 29V124H188M36 34L108 124M36 34L180 124" stroke="currentColor" stroke-dasharray="5 4" fill="none"/><text x="130" y="52">?</text>`,
      sample?.result ?? "?", sample ? `${sample.time} с · ${String(20/sample.time).replace('.', ',')} м/с²` : "Выбери режим торможения");
    legend = "Графики скорости от времени построены в одном масштабе. Закрашенная площадь даёт путь. Под графиками указаны время и замедление.";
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
      <text x="115" y="79">Прицеп</text><text x="302" y="145">Автомобиль</text>
      <path d="M260 23H351l-9 -7m9 7l-9 7" stroke="white" stroke-width="2" fill="none"/><text x="179" y="29">Ускорение</text>`;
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
  let note = "Выбери условие опыта.";
  if (sample) {
    const reading = t === 0 ? `Ускорение свободного падения у поверхности равно ${sample.result}.`
      : t === 1 ? `Реакция опоры — ${sample.result}, сила тяжести — 20 Н вниз.`
      : `Тормозной путь — ${sample.result}.`;
    const outcome = sample.breaks ? "Этот опыт опровергает слова Пипа." : "Результат согласуется со словами Пипа.";
    note = `${reading} ${outcome} ${unlocked ? "Теперь у тебя есть доказательства, чтобы возразить Пипу." : data.hint}`;
  }
  return `<h3 tabindex="-1">${data.task}</h3>
    <div class="ch-options">${data.conditions.map((label, i) => {
      const reading = r.tested.includes(i) ? trial(t, i).result : "Проверить";
      return button("test-" + i, `<span>${label}</span><b>${reading}</b>`, "ch-choice", r.pick === i);
    }).join("")}</div>
    <div class="ch-feedback${unlocked ? " ch-good" : ""}">${note}</div>
    ${unlocked ? button("advance", "Возразить Пипу →", "primary ch-go") : ""}`;
}

function question(state, r, data) {
  const q = data.questions[r.step - 1];
  let out = `<h3 tabindex="-1">${q.title}</h3>${q.prompt ? `<p>${q.prompt}</p>` : ""}`;
  if (!r.solved) {
    out += `<div class="ch-options">${q.answers.map(([label], i) =>
      button(`answer-${r.step}-${i}`, `<b>${"ABC"[i]}</b><span>${label}</span>`,
        "ch-answer" + (r.wrong === i ? " ch-wrong" : ""))).join("")}</div>`;
    if (r.wrong !== null) out += `<div class="ch-feedback ch-wrong"><strong>Попробуй ещё раз.</strong> ${q.answers[r.wrong][1]}</div>`;
    return out;
  }
  const [answer, explanation] = q.answers[q.key];
  const verdict = r.step === 3 ? (r.retried ? "Решено после повторной попытки" : "Решено с первой попытки") : "Верно";
  out += `<div class="ch-feedback ch-good"><strong>✓ ${verdict}</strong><p>${answer}</p></div><p>${explanation}</p>`;
  if (r.step < 3) return out + button("advance", r.step === 1 ? "Исправить утверждение →" : "К новой задаче →", "primary ch-go");
  const next = state.rounds.findIndex(item => !complete(item));
  if (next !== -1) return out + button("topic-" + next, `Следующая тема · ${topics[next].name} →`, "primary ch-go");
  return out + `<strong>Все три утверждения исправлены и проверены на новых задачах.</strong>`;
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
    ${bot()}<div><strong class="ch-tag">Пип · вымышленный учитель</strong>
    <p>${exposed ? "<b>Верно · </b>" : ""}${data.valid}
    ${exposed ? `<span class="ch-drop"><b>Отменяем · </b><s>${data.leap}</s></span>` : `<strong>${data.leap}</strong>`}
    ${fixed ? `<span class="ch-fix"><b>Исправление · </b>${repair.repair ?? repair.answers[repair.key][0]}</span>` : ""}</p></div></div>`;
  const setup = transfer ? data.questions[2].scene : data.setup;
  const record = r.step && !transfer ? `<p class="ch-record">${t === 2
    ? "При 20 м/с и прежнем замедлении путь составил 80 м, а при прежнем времени торможения — 40 м."
    : `${data.conditions[r.pick]} → ${trial(t,r.pick).result}`}</p>` : "";
  return `<div class="ch-top"><div role="group" aria-label="Выбери тему" class="ch-tabs">
    ${topics.map((item, i) => button("topic-" + i, (complete(state.rounds[i]) ? "✓ " : "") + item.name, "", t === i)).join("")}</div>
    <span>Решено ${state.rounds.filter(complete).length} из 3</span>${button("restart","Начать тему заново","ch-reset")}</div>
    ${quote}
    <div class="ch-grid">
      <section aria-label="${transfer ? "Новая задача" : "Опыт"}">
        ${transfer ? newScene(t) : bench(t,r)}
        <p>${setup}</p>${record}
      </section>
      <section class="ch-task" aria-label="Твой ход">
        <div class="ch-tag">${r.step + 1} / 4 · ${["Опыт","Объяснение","Исправление","Новая задача"][r.step]}</div>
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
