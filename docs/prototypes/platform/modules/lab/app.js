(() => {
  'use strict';

  const topics = ['Движение', 'Силы и вещества', 'Работа и энергия', 'Теплота', 'Электричество', 'Волны, свет и атом'];
  const v = (name, symbol, unit, max, value, step = 1, min = step) =>
    ({ name, symbol, unit, max, value, step, min });
  const t = v('Время', 't', 'с', 12, 3);
  const m = v('Масса', 'm', 'кг', 10, 2);
  const speed = v('Скорость', 'v', 'м/с', 20, 6);
  const f = v('Сила', 'F', 'Н', 60, 12);
  const s = v('Путь', 's', 'м', 60, 18);
  const a = v('Ускорение', 'a', 'м/с²', 8, 2);
  const h = v('Высота', 'h', 'м', 20, 5);
  const r = v('Радиус', 'r', 'м', 10, 2);
  const u = v('Напряжение', 'U', 'В', 24, 12);
  const i = v('Сила тока', 'I', 'А', 5, 2, 0.5);
  const ohm = v('Сопротивление', 'R', 'Ом', 24, 6);
  const r1 = v('Первый резистор', 'R₁', 'Ом', 20, 6);
  const r2 = v('Второй резистор', 'R₂', 'Ом', 20, 3);
  const period = v('Период', 'T', 'с', 6, 2, 0.5);
  const wavelength = v('Длина волны', 'λ', 'м', 10, 2, 0.5);
  const freq = v('Частота', 'ν', 'Гц', 20, 5);
  const dt = v('Нагрев', 'ΔT', '°C', 50, 10);
  const mul = (x, y) => x * y;
  const div = (x, y) => x / y;
  const bank = [];
  function add(topic, skill, title, context, quantity, unit, formula, x, y, calc, measure = calc) {
    bank.push({ id: bank.length + 1, topic, skill, title, context, quantity, unit, formula, x, y, calc, measure });
  }

  add(0, 1, 'Поезд на перегоне', 'Поезд движется равномерно.', 'Путь', 'м', 's = vt', t, speed, mul);
  add(0, 1, 'Темп бегуна', 'Бегун прошёл дистанцию без остановок.', 'Средняя скорость', 'м/с', 'v = s / t', s, t, div);
  add(0, 2, 'Разгон тележки', 'Старт из покоя, ускорение постоянно.', 'Путь', 'м', 's = at² / 2', t, a, (t,a) => a*t*t/2);
  add(0, 2, 'Скорость на спуске', 'Начальная скорость 4 м/с. Ускорение направлено по движению.', 'Конечная скорость', 'м/с', 'v = 4 + at', t, a, (t,a) => 4+a*t);
  add(0, 2, 'Тормозной путь', 'До остановки скорость убывает равномерно.', 'Путь до остановки', 'м', 's = v₀² / (2a)', v('Начальная скорость','v₀','м/с',24,12), v('Модуль ускорения','a','м/с²',8,3), (v,a) => v*v/(2*a));
  add(0, 2, 'На повороте', 'Машина едет по окружности с постоянной по модулю скоростью.', 'Центростремительное ускорение', 'м/с²', 'a = v² / r', speed, r, (v,r) => v*v/r);
  add(0, 12, 'Карусель', 'За один оборот пассажир проходит длину окружности.', 'Скорость', 'м/с', 'v = 2πr / T', r, period, (r,T) => 2*Math.PI*r/T);
  add(0, 1, 'Два велосипедиста', 'Между велосипедистами 300 м. Они движутся навстречу друг другу.', 'Время до встречи', 'с', 't = 300 / (v₁ + v₂)', v('Первый велосипедист','v₁','м/с',12,4), v('Второй велосипедист','v₂','м/с',12,3), (x,y) => 300/(x+y));

  add(1, 3, 'Тяга двигателя', 'Действует постоянная равнодействующая сила F.', 'Ускорение', 'м/с²', 'a = F / m', f, m, div);
  add(1, 9, 'Образец породы', 'Массу измерили на весах, объём узнали по вытесненной воде.', 'Плотность', 'г/см³', 'ρ = m / V', v('Масса','m','г',300,120,10), v('Объём','V','см³',100,40,5,10), div);
  add(1, 4, 'Динамометр', 'Пружина растягивается упруго. Удлинение задано в сантиметрах.', 'Модуль силы упругости', 'Н', 'F = kx / 100', v('Удлинение','x','см',20,5), v('Жёсткость','k','Н/м',500,200,20), (x,k) => k*x/100);
  add(1, 3, 'Сани на снегу', 'Сани скользят по горизонтали. Сила реакции равна mg, g = 10 м/с².', 'Сила трения', 'Н', 'F = μmg', m, v('Коэффициент трения','μ','',0.8,0.2,0.05), (m,k) => 10*m*k);
  add(1, 10, 'Опора пресса', 'Сила распределена равномерно и перпендикулярна опоре.', 'Давление', 'Па', 'p = F / S', f, v('Площадь','S','м²',2,0.5,0.1), div);
  add(1, 10, 'Под водой', 'Найдите добавку к атмосферному давлению. g = 10 м/с².', 'Давление жидкости', 'кПа', 'p = ρgh / 1000', v('Глубина','h','м',20,4), v('Плотность','ρ','кг/м³',1400,1000,50,700), (h,p) => p*h/100);
  add(1, 11, 'Поплавок', 'Вытесненный объём задан в литрах. g = 10 м/с².', 'Выталкивающая сила', 'Н', 'F = ρgV / 1000', v('Объём','V','л',10,3,0.5), v('Плотность','ρ','кг/м³',1400,800,50,700), (V,p) => V*p/100);

  add(2, 6, 'Погрузчик', 'Постоянная сила направлена по перемещению.', 'Работа', 'Дж', 'A = Fs', s, f, mul);
  add(2, 8, 'Мощность лебёдки', 'Лебёдка выполняет работу A за время t.', 'Средняя мощность', 'Вт', 'P = A / t', v('Работа','A','Дж',600,120,10), t, div);
  add(2, 7, 'Мяч в полёте', 'Рассмотрите поступательное движение мяча.', 'Кинетическая энергия', 'Дж', 'E = mv² / 2', speed, m, (v,m) => m*v*v/2);
  add(2, 7, 'Груз над землёй', 'Нулевой уровень на земле. g = 10 м/с².', 'Потенциальная энергия', 'Дж', 'E = mgh', h, m, (h,m) => 10*h*m);
  // Evaluate the continuous curve in metres. For slider answers, square integer centimetres before dividing.
  add(2, 7, 'Сжатая пружина', 'Пружина подчиняется закону Гука.', 'Энергия деформации', 'Дж', 'E = kx² / 2', v('Сжатие','x','м',0.5,0.2,0.05), v('Жёсткость','k','Н/м',500,200,20),
    (x,k) => k*x*x/2, (x,k) => k*Math.round(x*100)**2/20000);
  add(2, 5, 'Импульс шайбы', 'Шайба летит по прямой. Переведите массу из граммов.', 'Модуль импульса', 'кг·м/с', 'p = mv / 1000', speed, v('Масса','m','г',250,160,10,100), (v,m) => m*v/1000);
  add(2, 5, 'Столкновение вагонеток', 'Первая вагонетка массой 2 кг сцепляется с неподвижной второй. Внешним импульсом пренебрегаем.', 'Общая скорость', 'м/с', 'u = 2v / (2 + m)', speed, v('Масса второй','m','кг',10,4), (v,m) => 2*v/(2+m));

  add(3, 14, 'Нагрев воды', 'Удельная теплоёмкость воды c = 4,2 кДж/(кг·°C). Потерь нет.', 'Количество теплоты', 'кДж', 'Q = cmΔT', dt, m, (d,m) => 4.2*m*d);
  add(3, 15, 'Таяние льда', 'Лёд при 0 °C полностью плавится. λ = 330 кДж/кг, потерь нет.', 'Время плавления', 'с', 't = λm / P', m, v('Мощность','P','кВт',10,3), (m,p) => 330*m/p);
  add(3, 14, 'Смешивание воды', 'Смешайте горячую воду при 80 °C и холодную при 20 °C. Теплообмена с сосудом нет.', 'Температура смеси', '°C', 'T = (80m₁ + 20m₂) / (m₁ + m₂)', v('Масса горячей воды','m₁','кг',10,2), v('Масса холодной воды','m₂','кг',10,3), (x,y) => (80*x+20*y)/(x+y));
  add(3, 6, 'Газ под поршнем', 'При постоянном давлении объём газа растёт. 1 кПа·л = 1 Дж.', 'Работа газа', 'Дж', 'A = pΔV', v('Расширение','ΔV','л',12,3), v('Давление','p','кПа',200,100,10), mul);
  add(3, 10, 'Сжатие газа', 'Начальный объём 12 л. Температура и масса идеального газа постоянны.', 'Конечное давление', 'кПа', 'p₂ = 12p₁ / V₂', v('Конечный объём','V₂','л',12,6), v('Начальное давление','p₁','кПа',200,100,10), (V,p) => 12*p/V);
  add(3, 16, 'Тепловая машина', 'За цикл машина получает Q и превращает её часть в работу.', 'Полезная работа', 'кДж', 'A = Qη / 100', v('КПД','η','%',60,25,5), v('Теплота','Q','кДж',500,120,10), (n,q) => n*q/100);

  add(4, 18, 'Ток в резисторе', 'Сопротивление проводника постоянно при изменении напряжения.', 'Сила тока', 'А', 'I = U / R', u, ohm, div);
  add(4, 18, 'Реостат', 'Проволока однородна. Удельное сопротивление равно 1,1 Ом·мм²/м.', 'Сопротивление', 'Ом', 'R = 1,1l / S', v('Длина','l','м',20,5), v('Сечение','S','мм²',2,0.5,0.1), (l,S) => 1.1*l/S);
  add(4, 19, 'Цепочка резисторов', 'Резисторы соединены последовательно.', 'Общее сопротивление', 'Ом', 'R = R₁ + R₂', r1, r2, (x,y) => x+y);
  add(4, 19, 'Две ветви', 'Резисторы соединены параллельно.', 'Общее сопротивление', 'Ом', 'R = R₁R₂ / (R₁ + R₂)', r1, r2, (x,y) => x*y/(x+y));
  add(4, 20, 'Мощность лампы', 'На лампу подано постоянное напряжение.', 'Мощность', 'Вт', 'P = UI', u, i, mul);
  add(4, 21, 'Нагрев спирали', 'Найдите выделенную за 10 с теплоту при постоянном токе.', 'Количество теплоты', 'Дж', 'Q = I²R·10', i, ohm, (i,r) => i*i*r*10);
  add(4, 17, 'Перенос заряда', 'Ток в проводнике не меняется.', 'Заряд', 'Кл', 'q = It', t, i, mul);
  add(4, 17, 'Конденсатор', 'Конденсатор заряжен до напряжения U.', 'Заряд одной обкладки по модулю', 'мкКл', 'q = CU', u, v('Ёмкость','C','мкФ',100,20,5), mul);

  add(5, 13, 'Волна на шнуре', 'Найдите скорость гребня периодической волны.', 'Скорость волны', 'м/с', 'v = λν', wavelength, freq, mul);
  add(5, 25, 'Радиоактивный распад', 'Вычислите ожидаемое число оставшихся ядер после n периодов полураспада.', 'Остаток', 'ядер', 'N = N₀ / 2ⁿ', v('Число периодов','n','',8,3,1,0), v('Начальное число ядер','N₀','',5120,1024,256), (n,N) => N/2**n);
  add(5, 12, 'Маятник', 'Малые колебания, невесомая нить.', 'Период', 'с', 'T = 2π√(l / g)', v('Длина','l','м',4,1,0.1), v('Ускорение падения','g','м/с²',20,10), (l,g) => 2*Math.PI*Math.sqrt(l/g));
  add(5, 13, 'Эхо в ущелье', 'Звук проходит путь до скалы и обратно.', 'Расстояние до скалы', 'м', 's = vt / 2', v('Задержка','t','с',4,1,0.1), v('Скорость звука','v','м/с',360,340,5,310), (t,v) => t*v/2);
  add(5, 22, 'Зеркало', 'Человек идёт прямо к плоскому зеркалу с расстояния 20 м.', 'Расстояние от человека до его изображения', 'м', 'd = 2(20 − vt)', v('Время','t','с',5,2), v('Скорость','v','м/с',3,2,0.5), (t,v) => 2*(20-v*t));
  add(5, 23, 'Проектор', 'Предмет находится дальше фокуса собирающей линзы. Изображение действительное.', 'Расстояние от линзы до экрана', 'см', 'b = aF / (a − F)', v('До предмета','a','см',60,30,1,21), v('Фокусное расстояние','F','см',20,10), (a,F) => a*F/(a-F));
  add(5, 24, 'Пучок фотонов', 'Свет одной длины волны в вакууме. Примите hc ≈ 1240 эВ·нм.', 'Суммарная энергия', 'эВ', 'E = 1240N / λ', v('Длина волны','λ','нм',750,620,10,380), v('Число фотонов','N','',10,2), (l,N) => 1240*N/l);


  // Each check targets a particular experiment. The run number is part of the event ID.
  const quiz = [
    [1, 'Поезд шёл 6 с со скоростью 8 м/с. Какой путь он прошёл?', ['14 м', '48 м', '0,75 м'], 1, 'При равномерном движении s = vt = 8 · 6 = 48 м.'],
    [3, 'Тележка разгоняется из покоя с ускорением 2 м/с². Какой путь она пройдёт за 3 с?', ['6 м', '18 м', '9 м'], 2, 'Путь s = at² / 2 = 2 · 3² / 2 = 9 м.'],
    [9, 'Равнодействующая сила 15 Н действует на тело массой 3 кг. Чему равно ускорение?', ['5 м/с²', '45 м/с²', '12 м/с²'], 0, 'По второму закону Ньютона a = F / m = 15 / 3 = 5 м/с².'],
    [13, 'Силу давления оставили прежней, площадь опоры уменьшили вдвое. Как изменилось давление?', ['Уменьшилось вдвое', 'Не изменилось', 'Удвоилось'], 2, 'Площадь стоит в знаменателе. При той же силе p = F / S возрастает вдвое.'],
    [18, 'Скорость тела утроили, массу сохранили. Во сколько раз выросла кинетическая энергия?', ['В 3 раза', 'В 9 раз', 'В 6 раз'], 1, 'Энергия mv² / 2 зависит от квадрата скорости. 3² = 9.'],
    [23, 'Сколько теплоты нужно для нагрева 2 кг воды на 5 °C? Примите c = 4,2 кДж/(кг·°C).', ['42 кДж', '21 кДж', '8,4 кДж'], 0, 'Q = cmΔT = 4,2 · 2 · 5 = 42 кДж.'],
    [29, 'Какой ток течёт через резистор 6 Ом при напряжении 9 В?', ['54 А', '1,5 А', '3 А'], 1, 'По закону Ома I = U / R = 9 / 6 = 1,5 А.'],
    [32, 'Два резистора по 8 Ом соединили параллельно. Каково общее сопротивление?', ['16 Ом', '8 Ом', '4 Ом'], 2, 'Сопротивление двух одинаковых параллельных ветвей вдвое меньше сопротивления одной.'],
    [37, 'Длина волны 3 м, частота 4 Гц. С какой скоростью идёт волна?', ['12 м/с', '7 м/с', '0,75 м/с'], 0, 'За один период гребень проходит одну длину волны. v = λν = 12 м/с.'],
    [38, 'Какая доля исходных ядер в среднем останется через три периода полураспада?', ['Половина', 'Одна восьмая', 'Одна треть'], 1, 'В среднем за каждый период остаётся половина. После трёх периодов остаётся (1/2)³ = 1/8.']
  ];
  const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
  const thousandths = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });
  const fmt = n => decimal.format(n);
  const pad = n => String(n).padStart(2, '0');
  const tolerance = 0.005;
  const same = (a,b) => Math.abs(a-b) <= tolerance + 1e-9;
  const halfway = value => Math.abs(value*100 % 1 - 0.5) < 1e-9;
  function parseNumber(input) {
    const raw = input.trim().replace(',', '.');
    return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) && Number.isFinite(+raw) ? +raw : null;
  }
  const param = (v,n) => `${v.symbol} = ${fmt(n)} ${v.unit}`.trim();
  // Numeric substitution in slider order. Constants use the units in each prompt.
  const steps = [
    'Y · X','X / Y','Y · X² / 2','4 + Y · X','X² / (2 · Y)','X² / Y','2π · X / Y','300 / (X + Y)',
    'X / Y','X / Y','Y · X / 100','Y · X · 10','X / Y','Y · 10 · X / 1000','Y · 10 · X / 1000',
    'Y · X','X / Y','Y · X² / 2','Y · 10 · X','Y · X² / 2','Y · X / 1000','2 · X / (2 + Y)',
    '4,2 · Y · X','330 · X / Y','(80 · X + 20 · Y) / (X + Y)','Y · X','12 · Y / X','Y · X / 100',
    'X / Y','1,1 · X / Y','X + Y','X · Y / (X + Y)','X · Y','X² · Y · 10','Y · X','Y · X',
    'X · Y','Y / 2^X','2π · √(X / Y)','Y · X / 2','2 · (20 − Y · X)','X · Y / (X − Y)','1240 · Y / X'
  ];
  function solution(b,x,y) {
    const numbers = steps[b.id-1].replaceAll('X',fmt(x)).replaceAll('Y',fmt(y));
    const value = b.measure(x,y);
    const sign = halfway(value) ? `= ${thousandths.format(value)} ≈` :
      Math.abs(value*100-Math.round(value*100)) < 1e-9 ? '=' : '≈';
    return `${param(b.x,x)}, ${param(b.y,y)}. ${b.formula} = ${numbers} ${sign} ${fmt(value)} ${b.unit}`;
  }

  function graph(b,x,y,reveal) {
    const { min, max } = b.x;
    const X = n => 57+340*(n-min)/(max-min);
    const ceiling = Math.max(b.calc(min,y), b.calc(max,y), b.calc(min,b.y.value), b.calc(max,b.y.value)) * 1.1;
    const Y = (n,second=y) => 166-137*b.calc(n,second)/ceiling;
    const path = second => Array.from({ length: 101 }, (_,j) => {
      const n = min+(max-min)*j/100;
      return `${j ? 'L' : 'M'}${X(n).toFixed(2)},${Y(n,second).toFixed(2)}`;
    }).join(' ');
    const baseline = b.y.value;
    const direction = Y(min) > Y(max) ? 'растёт' : 'убывает';
    const label = `${b.quantity} ${direction} при увеличении ${b.x.symbol}. ${param(b.x,x)}. ${param(b.y,y)}.`;
    const trend = b.calc(x,y) > b.calc(x,baseline) ? 'выше' : 'ниже';
    const symbol = b.formula.split(' =')[0];
    return `<svg class="lb-plot" viewBox="0 0 420 205" role="img" aria-label="${label}">
      <title>${label}</title>
      <g stroke="var(--line)">
      ${[0,1,2,3,4].map(j => `<path d="M57 ${166-j*34.25}h340 M${57+j*85} 29v137"/>`).join('')}
      </g>
      <path stroke="currentColor" d="M57 25V166H401" fill="none"/>
      <text x="57" y="17">${symbol}, ${b.unit}</text>
      <text x="49" y="170" text-anchor="end">0</text>
      <text x="49" y="36" text-anchor="end">${reveal ? fmt(ceiling) : '?'}</text>
      <text x="57" y="185">${fmt(min)}</text>
      <text x="397" y="185" text-anchor="end">${fmt(max)}</text>
      <text x="227" y="196" text-anchor="middle">${b.x.symbol}${b.x.unit ? ', '+b.x.unit : ''}</text>
      ${y===baseline ? '' : `<path stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 4" fill="none" d="${path(baseline)}"/>`}
      <path stroke="var(--accent)" stroke-width="3" fill="none" d="${path(y)}"/>
      <path stroke="currentColor" stroke-dasharray="4 4" fill="none" d="M57 ${Y(x)}H${X(x)}V166"/>
      <circle cx="${X(x)}" cy="${Y(x)}" r="6" fill="var(--paper)" stroke="var(--accent)" stroke-width="3"/>
    </svg>
    <div class="lb-trend">${symbol} ${direction} с увеличением ${b.x.symbol}.
    ${y===baseline ? `Измените ${b.y.symbol} для сравнения.` :
      `Теперь ${symbol} ${trend}. Пунктиром показан опыт при ${param(b.y,baseline)}.`}</div>`;
  }

  function progress(events,student) {
    const solved = new Set();
    const runs = new Map();
    for (const event of events) {
      if (event.module !== 'lab' || event.studentId !== student) continue;
      const [,kind,n,k] = /^lab1-(p|q)-(\d+)-([a-zA-Z0-9_-]+)$/.exec(event.id) || [];
      if (kind === 'p' && event.correct && bank[n-1]) solved.add(+n);
      if (kind === 'q' && /^\d+$/.test(k) && quiz[k-1] && +n > 0 && Number.isSafeInteger(+n)) {
        if (!runs.has(+n)) runs.set(+n, new Map());
        runs.get(+n).set(+k,event.correct);
      }
    }
    const run = Math.max(1,...runs.keys());
    const answers = runs.get(run) || new Map();
    const points = values => [...values.values()].filter(Boolean).length;
    const best = Math.max(-1,...[...runs.values()].filter(a => a.size === quiz.length).map(points));
    return {solved,run,answers,best,score:points(answers)};
  }

  // Small apparatus drawings share the sliders. Lengths are schematic, plots carry the scales.
  function apparatus(b,x,y) {
    const id = b.id;
    const fraction = (p,n) => (n-p.min)/(p.max-p.min);
    const X = fraction(b.x,x), Y = fraction(b.y,y);
    const ink = 'currentColor', blue = 'var(--accent)', tint = 'var(--tint)';
    const line = (d,color=ink,extra='') => `<path d="${d}" stroke="${color}" fill="none" ${extra}/>`;
    const dot = (a,c,r=3,color=blue) => `<circle cx="${a}" cy="${c}" r="${r}" fill="${color}"/>`;
    const box = (a,c,w,h,fill=tint) => `<rect x="${a}" y="${c}" width="${w}" height="${h}" fill="${fill}" stroke="${ink}"/>`;
    const note = (a,c,z) => `<text x="${a}" y="${c}" text-anchor="middle">${z}</text>`;
    const arrow = (a,c,u,w,color=blue) => {
      const angle = Math.atan2(w-c,u-a);
      const length = Math.min(6,Math.hypot(w-c,u-a)*.65);
      const wing = d => `${u-length*Math.cos(angle+d)} ${w-length*Math.sin(angle+d)}`;
      return line(`M${a} ${c}L${u} ${w}M${wing(.5)}L${u} ${w} ${wing(-.5)}`,color);
    };
    const wheel = (a,c) => dot(a,c,5,ink)+dot(a,c,2,tint);
    const spring = (start,end,c) => line(`M${start} ${c}`+Array.from({length:17},(_,j) =>
      `L${start+(end-start)*(j+1)/17} ${c+(j===16 ? 0 : j%2 ? 9 : -9)}`).join(''),blue);
    const water = (left,width,amount) => box(left,104-amount,width,amount)+line(`M${left} 21V104h${width}V21`);
    const rail = line('M12 96H234M12 101H234','var(--muted)');
    const shape = () => {
      if (id<=5) {
        const reach = 42+115*X, speed = 15+46*Y;
        const braking = id===5;
        if (id===2) {
          const runner = `<g transform="translate(${reach+10} 0)">${dot(3,46,6)}
            ${line('M3 53L-2 72L-17 89M-2 72L11 80L16 95M-12 68L1 58L10 64L20 56',blue)}</g>`;
          return rail+runner+line(`M19 107H${reach+10}`,blue)+note(123,125,param(b.x,x))+
            note(123,19,param(b.y,y));
        }
        if (id===4) {
          const centre=52+111*X;
          return line('M12 43L228 115')+`<g transform="translate(${centre} ${39+centre/3}) rotate(18.435)">
            ${box(-17,-26,34,16)+wheel(-10,-5)+wheel(10,-5)+arrow(0,-36,speed,-36)}</g>`+
            note(69,16,param(b.y,y))+note(70,116,param(b.x,x));
        }
        const ticks = Array.from({length:7},(_,j)=>{
          const t=j/6, p=id===3 ? t*t : braking ? 1-(1-t)**2 : t;
          return dot(16+reach*p,89,2);
        }).join('');
        return rail+ticks+box(reach-8,56,44,22)+wheel(reach+2,84)+wheel(reach+26,84)+
          arrow(reach+14,45,reach+14+(braking ? -Math.min(reach,speed) : speed),45)+
          note(reach+15,33,b.y.symbol)+note(124,119,param(b.x,x));
      }
      if (id===6 || id===7) {
        const rad=23+26*(id===6 ? Y : X);
        const tangent=18+35*(id===6 ? X : 1-Y);
        const radius=id===6 ? arrow(110+rad,68,110,68,ink) : line(`M110 68h${rad}`);
        return `<circle cx="110" cy="68" r="${rad}" stroke="${ink}" fill="none"/>`+
          radius+dot(110,68,2,ink)+dot(110+rad,68,6)+
          arrow(110+rad,60,110+rad,68-tangent)+note(125+rad,48,'v')+note(110+rad/2,83,'r');
      }
      if (id===8) {
        const meet=24+198*x/(x+y);
        return rail+wheel(24,90)+wheel(222,90)+arrow(24,61,42+62*X,61)+
          arrow(222,61,204-62*Y,61)+note(48,45,'v₁')+note(198,45,'v₂')+
          line(`M${meet} 72V100`,blue)+note(123,119,'300 м');
      }
      if ([9,12,16,18,21,22].includes(id)) {
        const mass=id===12 ? X : Y, size=id===22 || id===16 ? 28 : 20+27*mass;
        const base=id===16 ? 30+75*X : id===12 ? 142 : 54;
        const moving=id===18 ? dot(base,95-size/2,size/2) : box(base-23,95-size,46,size);
        const extent=22+60*(id===12 || id===16 ? Y : X);
        const force=id===12 ? arrow(base-26,67,base-26-extent,67) : arrow(base+26,67,base+26+extent,67);
        return rail+moving+force+note(base,35,id===16 ? 's' : id===22 ? '2 кг' : 'm')+
          note(id===12 ? 74 : base+40,55,id===12 || id===9 || id===16 ? 'F' : 'v')+
          (id===22 ? box(174,75-27*Y,44,20+27*Y)+note(196,36,'m') : '');
      }
      if ([10,14,15].includes(id)) {
        const z=44+48*X;
        const w=24+38*Y;
        const item=id===10 ? box(123-w/2,91-w/2,w,w/2)+note(123,45,param(b.x,x)) :
          id===14 ? dot(123,z,4)+line(`M123 33V${z}`,blue)+note(138,60,'h') :
          box(98,21,50,z-18)+arrow(123,z+3,123,z-8-14*Y)+note(162,z,'V');
        return water(40,166,71)+item+line('M40 33H206',blue)+
          note(123,120,param(b.y,y));
      }
      if (id===11 || id===20) {
        const end=90+90*(id===11 ? X : 1-X);
        return line('M27 29V102')+spring(28,end,62)+box(end,43,18,38)+
          note(121,26,param(b.y,y))+arrow(end+9,91,id===11 ? end+39 : end-21,91)+note(121,117,param(b.x,x));
      }
      if (id===13) {
        const width=50+124*Y;
        return rail+box(123-width/2,79,width,16)+arrow(123,58-43*X,123,74)+
          note(139,52,'F')+note(123,119,param(b.y,y));
      }
      if (id===17 || id===19) {
        const top=80-54*X,w=24+(id===19 ? 26*Y : 10);
        return line('M35 110H212M83 110V15H151')+line(`M151 15V${top}`,blue)+
          box(151-w/2,top,w,22)+arrow(54,106,54,top)+note(38,59,id===19 ? 'h' : 'A')+
          note(151,126,param(b.y,y));
      }
      if (id<=25) {
        const fill=23+55*(id===24 ? X : Y);
        if (id===25) return water(38,68,23+55*X)+water(140,68,fill)+note(72,121,'80 °C')+note(174,121,'20 °C');
        return water(72,102,fill)+(id===24 ? box(101,91-fill/2,31,22) : '')+
          line('M86 110h74',blue,'stroke-width="4"')+
          note(123,16,param(id===24 ? b.y : b.x,id===24 ? y : x));
      }
      if (id===26 || id===27) {
        const level=79-54*X;
        return box(68,level,110,107-level)+box(68,level-7,110,7,'var(--line)')+
          line(`M68 11V107H178V11M123 6V${level-7}`)+
          arrow(48,103,48,level)+note(123,level+19,'V')+note(123,123,param(b.y,y));
      }
      if (id===28) return box(93,42,60,40)+note(123,66,'η')+
        arrow(77-60*Y,62,88,62)+note(44,48,'Q')+arrow(158,62,176+52*X,62)+
        note(185,48,'A')+arrow(123,85,123,118-20*X,ink);
      if (id===31 || id===32) {
        const resistor=(a,c,w,z)=>box(a-w/2,c-10,w,20)+note(a,c+4,z);
        const nodes=dot(36,64)+dot(210,64)+line('M12 64H36M210 64H234');
        const branches=id===32 ?
          line('M36 64V32H210V64 M36 64V96H210V64',blue)+resistor(123,32,54+55*X,'R₁')+resistor(123,96,54+55*Y,'R₂') :
          line('M36 64H210',blue)+resistor(79,64,38+32*X,'R₁')+resistor(167,64,38+32*Y,'R₂');
        return branches+nodes;
      }
      if (id<=36) {
        const width=42+68*(id===30 ? X : Y);
        const device=id===33 ? dot(123,42,20,ink)+dot(123,42,18,tint)+line('M110 29L136 55M136 29L110 55') :
          id===36 ? line('M108 42H138','var(--paper)','stroke-width="5"')+line(`M108 ${31-12*Y}v${22+24*Y}M138 ${31-12*Y}v${22+24*Y}`,blue) :
          id===30 ? box(123-width/2,38-9*Y,width,8+18*Y) :
          id===35 ? Array.from({length:3+Math.round(7*Y)},(_,j)=>dot(60+14*j,42,4)).join('') :
          box(123-width/2,29,width,26)+note(123,46,id===34 ? 'R' : id===30 ? 'l' : 'R');
        return line('M116 98H31V42H215V98H130M116 81V115M130 88V108')+device+
          arrow(39,15,65+46*X,15)+note(186,21,id===30 ? 'l' : id===35 ? 't' : b.x.symbol);
      }
      if (id===37 || id===43) {
        const wave=Array.from({length:201},(_,j)=>`${j===0?'M':'L'}${j+23} ${66-24*Math.sin(j*2*Math.PI/(30+92*X))}`).join('');
        return line('M12 66H234','var(--muted)')+line(wave,blue)+arrow(24,25,58+130*Y,25)+
          note(123,114,param(b.x,x));
      }
      if (id===38) return Array.from({length:9},(_,j)=>{
        const height=92*(.5+.5*Y)/2**j;
        return box(24+23*j,102-height,14,height,j===x ? blue : tint)+note(31+23*j,119,j);
      }).join('');
      if (id===39) {
        const l=38+57*X;
        return line(`M78 13H168M123 13l${l*.17} ${l*.985}`)+dot(123,13,3,ink)+
          dot(123+l*.17,13+l*.985,7)+arrow(190,35,190,55+48*Y)+note(203,62,'g')+note(107,41,'l');
      }
      if (id===40) {
        const wall=82+134*X;
        return line(`M${wall} 15V115`)+dot(27,64,6)+arrow(37,44,wall-3,44)+
          arrow(wall-3,84,37,84)+note(123,126,param(b.y,y));
      }
      if (id===41) {
        const gap=5*(20-x*y);
        return line('M123 13V111M10 90H236','var(--muted)')+arrow(123-gap,90,123-gap,48)+
          arrow(123+gap,90,123+gap,48,ink)+line(`M${123-gap} 103h${2*gap}`,blue)+note(123,120,'d');
      }
      // Thin lens. Both rays meet at the tip of the inverted image.
      const image=b.calc(x,y), scale=102/Math.max(x,image);
      const height=40/Math.max(1,image/x), left=123-x*scale, right=123+image*scale;
      const tip=65+height*image/x;
      return line('M8 65H238M123 10V120')+dot(123+y*scale,65)+dot(123-y*scale,65)+
        arrow(left,65,left,65-height,ink)+arrow(right,65,right,tip,ink)+
        line(`M${left} ${65-height}H123L${right} ${tip}Z`,blue)+note(123+y*scale,56,'F');
    };
    return `<svg viewBox="0 0 246 132" class="lb-apparatus" role="img" aria-label="Схема опыта «${b.title}». ${param(b.x,x)}, ${param(b.y,y)}">
      <g stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shape()}</g></svg>`;
  }

  function mount(root, api) {
    const $ = selector => root.querySelector(selector);
    const learner = api.user.role === 'student';
    const canRead = api.user.role !== 'assistant';
    let student = learner ? api.user.id : api.studentId;
    const find = api.params || {};
    let b = bank.find(b => b.id === Number(find.scenario)) ||
            bank.find(b => b.skill === Number(find.skill)) || bank[0];
    let x = b.x.value, y = b.y.value, answer = '', feedback = null;
    let active = true, busy = false, view = 'lab', topic = -1, search = '';
    let pending = null, listTop = 0, expanded = false, origin = null, errorsOnly = false;
    let preview = [], localRun = 1, review = null, newRun = false;
    const weights = [1,1,1,1,1,1,1,1,2,2];
    const marks = new Set();
    const events = () => canRead && student ? api.results() : [];
    const read = () => progress(events(),student);
    const attempt = () => {
      const state = learner ? read() : progress(preview,'demo');
      if (newRun && state.answers.size === quiz.length && state.run < localRun) {
        return {...state,run:localRun,answers:new Map(),score:0};
      }
      return state;
    };
    const button = (action,text,cls = '',attrs = '') =>
      `<button type="button" data-act="${action}" class="${cls}" ${attrs}>${text}</button>`;
    const openBtn = (id,text,cls = '') => button('open',text,cls,`data-id="${id}" aria-label="${text} «${bank[id-1].title}»"`);

    function summary() {
      const {solved,best,answers} = read();
      const person = api.students.find(s => s.id === student);
      const pick = api.user.role === 'teacher' && api.students.length ?
        `<label>Ученик <select data-lb="student">${api.students.map(s =>
          `<option value="${api.esc(s.id)}" ${student === s.id ? 'selected' : ''}>${api.esc(s.name)}</option>`).join('')}</select></label>` :
        !learner && person && canRead ? api.esc(person.name) : '';
      return `${!learner ? '<span class="muted">Пробный режим · Без сохранения</span>' : ''}
        ${canRead && person ? `<div class="lb-summary">${pick}
        <strong>Решено ${solved.size} из 43</strong><progress value="${solved.size}" max="43" aria-label="Решено опытов"></progress>
        <span>${best < 0 ? 'Проверка ещё не пройдена' : 'Лучший результат '+best+' из 10'}
        ${answers.size && answers.size < quiz.length ? ' · дано ответов '+answers.size+' из 10' : ''}</span></div>` : ''}`;
    }

    function filters() {
      return `<div class="lb-filters"><label>Раздел<select data-lb="topic">
        ${['Все разделы',...topics].map((t,j) => `<option value="${j-1}" ${topic === j-1 ? 'selected' : ''}>${t}</option>`).join('')}
        </select></label><label>Поиск<input type="search" data-lb="search" maxlength="80" value="${api.esc(search)}" placeholder="Например, пружина"></label></div>`;
    }
    function matches() {
      const norm = str => str.toLowerCase().replaceAll('ё','е');
      return bank.filter(c => (topic === -1 || c.topic === topic) &&
        norm([c.title,c.context,c.quantity,c.formula,c.x.name,c.y.name,topics[c.topic]].join(' ')).includes(norm(search.trim())));
    }
    function catalog() {
      const {solved} = read();
      const match = matches();
      return `<div class="lb-count">Найдено ${match.length} из 43</div>${match.length ? match.map(c => {
        const label = `<span class="lb-num">${pad(c.id)}</span><span>${c.title}${solved.has(c.id) ? ' <small class="lb-pass">✓ Решено</small>' : ''}</span>`;
        if (view === 'ref') return `<article class="lb-ref"><div>${label}<p>${c.context}</p></div>
          <div><strong>${c.formula}</strong><p>${c.quantity}, ${c.unit} · ${c.x.symbol} — ${c.x.name.toLowerCase()} ${c.x.unit} · ${c.y.symbol} — ${c.y.name.toLowerCase()} ${c.y.unit}</p></div>
          ${openBtn(c.id,'К опыту','quiet')}</article>`;
        return button('open',label,'lb-item',`data-id="${c.id}" aria-pressed="${c===b}"${c===b ? ' aria-current="true"' : ''}`);
      }).join('') : `<p>Таких опытов нет. Попробуйте другой запрос.</p>${button('reset','Сбросить фильтры')}`}`;
    }

    function nextMatch() {
      const list = matches(), index = list.indexOf(b);
      return index < 0 ? null : list[index+1];
    }
    function refreshList() {
      const list = $('[data-list]');
      if (!list) return;
      const top = list.scrollTop;
      list.innerHTML = catalog();
      list.scrollTop = top;
    }
    function library() {
      return `<aside>
        ${button('library','Список опытов · '+matches().length,'lb-toggle',`aria-expanded="${expanded}"`)}
        <div class="lb-library">${filters()}<div data-list>${catalog()}</div></div></aside>`;
    }

    function slider(key,p,n) {
      return `<label class="lb-slider"><span>${p.name}</span><output data-value="${key}">${param(p,n)}</output>
        <input data-lb="${key}" type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${n}" aria-label="${p.name}, ${p.unit}"></label>`;
    }
    function result() {
      if (!feedback) return '';
      const value = b.measure(x,y);
      return `<strong class="${feedback.ok ? 'lb-pass' : 'lb-miss'}">${feedback.ok ? 'Верно' : 'Пока неверно'}</strong>
        <div>${solution(b,x,y)}</div>
        ${halfway(value) ? `<div>Засчитываются ответы от ${fmt(value-tolerance)} до ${fmt(value+tolerance)} ${b.unit} включительно.</div>` : ''}
        ${y===b.y.value ? '' : `<div>При ${param(b.y,b.y.value)} получилось бы ${fmt(b.measure(x,b.y.value))} ${b.unit}.</div>`}
        ${feedback.ok ? (nextMatch() ? button('next','Следующий опыт','quiet') : button('list','К списку','quiet')) :
          'Сверьте расчёт и попробуйте ещё раз.'}`;
    }
    function trainer() {
      return `<section class="lb-station"><div class="eyebrow">Опыт ${pad(b.id)} / 43 · ${topics[b.topic]}</div>
        <h2 tabindex="-1">${b.title}</h2><p>${b.context}</p>
        <div class="lb-figures">
          <div data-scene>${apparatus(b,x,y)}</div>
          <div data-plot>${graph(b,x,y,!!feedback)}</div>
        </div>
        <div class="lb-knobs">${slider('x',b.x,x)}${slider('y',b.y,y)}</div>
        <form class="lb-guess"><label>${b.quantity}, ${b.unit}
        <input type="text" inputmode="decimal" autocomplete="off" maxlength="24" data-lb="answer" placeholder="До сотых" value="${api.esc(answer)}" required></label>
        <button type="submit" class="primary">Проверить</button>${button('restore','Сначала','quiet')}</form>
        <small class="muted">Округлите до сотых. Допуск ±${thousandths.format(tolerance)} ${b.unit} от точного значения. Ответ и масштаб появятся после попытки.</small>
        <div class="lb-feedback" role="status">${result()}</div>
        ${origin ? button('back',origin.view==='ref'?'Вернуться к формуле':'Вернуться к разбору','quiet') : ''}</section>`;
    }

    function assessment() {
      const q = attempt();
      const done = q.answers.size === quiz.length;
      if (review && q.run === review.run && q.answers.has(review.n)) {
        const item = quiz[review.n-1];
        const recorded = q.answers.get(review.n);
        return `<section class="lb-test"><p>Вопрос ${review.n} из 10</p>
          ${recorded!==review.correct ? '<p role="status">Уже учтён ответ из другой вкладки. Ниже показан его результат.</p>' : ''}
          <h2 tabindex="-1">${recorded ? 'Верно' : 'Пока неверно'}</h2>
          <p>${item[1]}</p><p>${item[4]}</p>${button('continue',done ? 'К итогу' : 'Следующий вопрос','primary')}</section>`;
      }
      if (done) return `<section class="lb-test"><h2 tabindex="-1">Верных ответов ${q.score} из 10</h2>
        <p>${q.score===10 ? 'Все ответы верны. Можно закрепить материал на опытах.' : 'Повторите опыты, в которых возникли трудности.'}</p>
        ${q.score===10 ? '' : button('errors',errorsOnly?'Все вопросы':'Разобрать ошибки','quiet')}
        ${quiz.map(([id,question,,,why],j) => q.answers.get(j+1) && errorsOnly && q.score!==10 ? '' :
          `<div class="lb-review"><span>${j+1}. ${bank[id-1].title} · ${q.answers.get(j+1) ? 'верно' : 'повторить'}</span>${openBtn(id,'К опыту','quiet')}
          ${errorsOnly ? `<div><strong>${question}</strong><p>${why}</p></div>` : ''}</div>`).join('')}
        ${button('retry','Пройти заново','primary')}</section>`;
      const index = quiz.findIndex((q0,j) => !q.answers.has(j+1));
      const item = quiz[index];
      return `<section class="lb-test"><div class="eyebrow">Вопрос ${index+1} из 10 · Верно ${q.score}</div>
        <progress value="${q.answers.size}" max="10" aria-label="Дано ответов"></progress>
        <h2 tabindex="-1">${item[1]}</h2>
        ${item[2].map((label,j) => button('choice',label,'lb-choice',`data-run="${q.run}" data-n="${index+1}" data-option="${j}"`)).join('')}
        <p class="muted">Выберите один вариант. ${learner ? 'Ответ сразу сохранится.' : 'Пробная попытка без записи.'}</p></section>`;
    }

    function total() {
      const score = weights.reduce((sum,w,j) => sum + (marks.has(j) ? w : 0),0);
      return `${score} из 12 баллов · ${Math.round(100*score/12)} %`;
    }
    function calculator() {
      return `<section class="lb-test"><div class="eyebrow">Учебный пример</div><h2 tabindex="-1">Оцените свои силы</h2>
        <p>Отметьте задачи, которые уже умеете решать. В этом примере первые восемь дают по 1 баллу, последние две — по 2. Расчёт учебный и не влияет на оценки.</p>
        <div class="lb-review"><strong data-total role="status">${total()}</strong>${button('clear','Снять отметки','quiet')}</div>
        ${quiz.map(([id],j) => `<label class="lb-review"><span><input type="checkbox" data-lb="mark" value="${j}" ${marks.has(j) ? 'checked' : ''}> ${j+1}. ${bank[id-1].title}</span> <span>${weights[j]} ${weights[j]===1?'балл':'балла'}</span></label>`).join('')}</section>`;
    }
    function render(focus = false) {
      root.innerHTML = `<div class="lb-wrap"><div class="lb-tools">
        ${[['lab','Опыты'],['quiz','Проверка · 10'],['calc','Калькулятор'],['ref','Формулы']].map(([key,title]) =>
          button(key,title,'quiet',`aria-pressed="${view === key}"`)).join('')}</div>
        <div data-progress>${summary()}</div><div data-error role="alert"></div>
        ${view === 'quiz' ? assessment() : view === 'calc' ? calculator() :
          view === 'ref' ? filters()+'<div data-list>'+catalog()+'</div>' :
          `<div class="lb-grid">${trainer()}${library()}</div>`}</div>`;
      if (view==='lab') $('[data-list]').scrollTop = listTop;
      if (focus) $('h2')?.focus();
    }
    function open(c) {
      if (view==='lab') listTop = $('[data-list]').scrollTop;
      else origin = {view,id:c.id};
      expanded = false;
      pending = null;
      b = c;
      view = 'lab';
      x = b.x.value;
      y = b.y.value;
      feedback = null;
      answer = '';
      render(true);
    }
    function change(e) {
      const field = e.target.dataset.lb;
      const value = e.target.value;
      if (busy || !field) return;
      if (field === 'x' || field === 'y') {
        if (field === 'x') x = Number(value);
        else y = Number(value);
        feedback = null;
        pending = null;
        answer = '';
        $('[data-lb="answer"]').value = '';
        $('[data-value="'+field+'"]').textContent = param(b[field],Number(value));
        $('[data-plot]').innerHTML = graph(b,x,y,false);
        $('[data-scene]').innerHTML = apparatus(b,x,y);
        $('.lb-feedback').textContent = '';
        $('[data-error]').textContent = '';
      } else if (field === 'answer') {
        answer = value;
        $('[data-error]').textContent = '';
      } else if (field === 'topic' || field === 'search') {
        if (field === 'topic') topic = Number(value);
        else search = value;
        listTop = 0;
        $('[data-list]').innerHTML = catalog();
        $('[data-list]').scrollTop = 0;
        if (view==='lab') {
          $('.lb-toggle').textContent = 'Список опытов · '+matches().length;
          $('.lb-feedback').innerHTML = result();
        }
      } else if (field === 'student') {
        if (api.user.role === 'teacher' && api.students.some(s => s.id === value)) student = value;
        render();
      } else if (field === 'mark') {
        if (e.target.checked) marks.add(+value);
        else marks.delete(+value);
        $('[data-total]').textContent = total();
      }
    }

    async function save(event,commit) {
      if (busy) return;
      busy = true;
      $('.lb-wrap').inert = true;
      $('[data-error]').textContent = '';
      try {
        if (learner) await api.result({...event,studentId:student,points:event.correct ? 1 : 0});
        else if (event.id.startsWith('lab1-q-')) preview.push({...event,studentId:'demo',module:'lab'});
      } catch {
        if (active) $('[data-error]').textContent = 'Не удалось сохранить ответ. Повторите попытку.';
        return;
      } finally {
        busy = false;
        if (active) $('.lb-wrap').inert = false;
      }
      if (active) commit();
    }
    function check(e) {
      e.preventDefault();
      if (busy || !e.target.matches('.lb-guess')) return;
      const number = parseNumber(answer);
      if (number === null) {
        $('[data-error]').textContent = 'Введите число без единицы измерения. Можно использовать запятую или точку.';
        $('[data-lb="answer"]').focus();
        return;
      }
      if (feedback?.number === number) {
        $('.lb-feedback button')?.focus();
        return;
      }
      const correct = same(number,b.measure(x,y));
      if (!pending || pending.number !== number) {
        pending = {number,id:'lab1-p-'+b.id+'-'+api.uid()};
      }
      return save({id:pending.id,skill:b.skill,correct,label:b.title,detail:solution(b,x,y)},() => {
        pending = null;
        feedback = {ok:correct,number};
        $('[data-progress]').innerHTML = summary();
        $('[data-plot]').innerHTML = graph(b,x,y,true);
        $('.lb-feedback').innerHTML = result();
        refreshList();
        $(correct ? '.lb-feedback button' : '[data-lb="answer"]').focus();
      });
    }
    function click(e) {
      const node = e.target.closest('button[data-act]');
      if (!node || busy) return;
      const {act,id,n,run,option} = node.dataset;
      if (view === 'lab') listTop = $('[data-list]').scrollTop;
      if (act === 'library' || act === 'list') {
        expanded = act === 'list' || !expanded;
        $('.lb-toggle').setAttribute('aria-expanded',String(expanded));
        if (expanded) $('[data-lb="topic"]').focus();
        return;
      }
      if (act === 'open') return open(bank[id-1]);
      if (act === 'restore') return open(b);
      if (act === 'next') {
        const next = nextMatch();
        if (next) open(next);
        return;
      }
      if (act === 'back' && origin) {
        const from = origin;
        view = from.view;
        origin = null;
        render();
        $('[data-act="open"][data-id="'+from.id+'"]')?.focus();
        return;
      }
      if (act === 'choice') {
        const q = attempt();
        if (q.run !== +run) return render(true);
        const item = quiz[n-1];
        const c = bank[item[0]-1];
        const correct = item[3] === +option;
        const showResult = () => {
          review = {n:+n,run:+run,correct};
          render(true);
        };
        if (q.answers.has(+n)) return showResult();
        return save({id:'lab1-q-'+run+'-'+n,skill:c.skill,correct,
          label:'Проверка · '+c.title,detail:item[4]},showResult);
      }
      if (act === 'continue') review = null;
      if (act === 'errors') errorsOnly = !errorsOnly;
      if (act === 'retry') {
        localRun = attempt().run+1;
        newRun = true;
        review = null;
        errorsOnly = false;
      }
      if (act === 'reset') { topic = -1; search = ''; listTop = 0; }
      if (act === 'clear') marks.clear();
      if (['lab','quiz','ref','calc'].includes(act)) view = act;
      render(true);
    }
    function remote() {
      if (!active || busy) return;
      $('[data-progress]').innerHTML = summary();
      if (view==='lab' || view==='ref') refreshList();
      if (view === 'quiz' && learner) render();
    }
    render();
    root.addEventListener('click',click);
    root.addEventListener('input',change);
    root.addEventListener('submit',check);
    const unsubscribe = api.watch(remote);
    return () => {
      active = false;
      unsubscribe();
      root.removeEventListener('click',click);
      root.removeEventListener('input',change);
      root.removeEventListener('submit',check);
    };
  }

  DD.register('lab',{mount});
})();
