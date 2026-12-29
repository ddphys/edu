(() => {
  'use strict';

  // Each numerical task has one variable and a worked solution in the requested unit.
  const topics = [
    ['Скорость', 'v = s / t',
      'Среднюю путевую скорость находят по всему пути s и всему времени t, включая остановки. Метры делим на секунды.',
      'Два одинаковых участка пройдены с разными скоростями. Можно ли взять среднее арифметическое скоростей?',
      'Нет. На более медленном участке потрачено больше времени. Разделите общий путь на общее время.',
      n => [`Тележка прошла ${n*4} м за 4 с. Какова её средняя скорость?`, n, 'м/с', `v = ${n*4} / 4 = ${n} м/с`]],
    ['Ускорение', 'aₓ = (vₓ − v₀ₓ) / Δt',
      'Ускорение показывает изменение скорости за единицу времени. Для постоянного ускорения используйте проекции скоростей на одну ось. Единица измерения — м/с².',
      'Если ускорение направлено против скорости, что сначала происходит с модулем скорости?',
      'Модуль скорости уменьшается. Если ускорение останется постоянным, после остановки тело начнёт двигаться обратно.',
      n => [`За 3 с скорость выросла с 2 до ${n*3+2} м/с без смены направления. Найдите модуль постоянного ускорения.`,n,'м/с²',`a = (${n*3+2} − 2) / 3 = ${n} м/с²`]],
    ['Второй закон Ньютона', 'ΣFₓ = maₓ',
      'Сначала сложите со знаками проекции всех сил, действующих на одно тело. В инерциальной системе отсчёта равнодействующая задаёт ускорение. 1 Н = 1 кг·м/с².',
      'Обязано ли тело остановиться, если равнодействующая равна нулю?',
      'Нет. Ускорение равно нулю, поэтому в инерциальной системе отсчёта скорость сохраняется.',
      n => [`Масса санок ${n} кг, ускорение 3 м/с². Найдите модуль равнодействующей сил.`,3*n,'Н',`F = ${n} · 3 = ${3*n} Н`]],
    ['Сила упругости', 'F = k|Δl|',
      'В пределах закона Гука сила упругости направлена к положению равновесия. Жёсткость k измеряется в Н/м, удлинение — в метрах.',
      'Что подставляют в закон Гука вместо Δl?',
      'Изменение длины пружины относительно её естественной длины. Для модуля силы берут абсолютное значение.',
      n => [`Пружину жёсткостью 200 Н/м растянули на ${n} см. Найдите модуль силы упругости по закону Гука.`,2*n,'Н',`F = 200 · ${n} / 100 = ${2*n} Н`]],
    ['Импульс', 'pₓ = mvₓ',
      'Импульс тела направлен по скорости. Для системы складывают векторы импульсов. Единица импульса — кг·м/с.',
      'Два одинаковых мяча летят навстречу с одинаковыми по модулю скоростями. Чему равен суммарный импульс?',
      'Нулю. Импульсы равны по модулю и противоположны по направлению.',
      n => [`Тележка массой ${n} кг едет со скоростью 5 м/с. Чему равен модуль импульса?`,5*n,'кг·м/с',`p = ${n} · 5 = ${5*n} кг·м/с`]],
    ['Работа', 'A = Fs cos α',
      'Для постоянной силы α — угол между силой и перемещением. При движении против силы её работа отрицательна. 1 Дж = 1 Н·м.',
      'Сколько работы совершает сила, всегда перпендикулярная перемещению?',
      'Ноль. Проекция силы на направление перемещения равна нулю.',
      n => [`Постоянная сила 6 Н направлена вдоль перемещения ${n} м. Какую работу она совершила?`,6*n,'Дж',`A = 6 · ${n} · 1 = ${6*n} Дж`]],
    ['Энергия', 'Eₖ = mv² / 2',
      'Кинетическая энергия поступательного движения зависит от квадрата скорости. Подставьте массу в килограммах и скорость в м/с, чтобы получить джоули.',
      'Во сколько раз вырастет кинетическая энергия при удвоении скорости тела?',
      'В четыре раза при той же массе. В формулу входит квадрат скорости.',
      n => [`Мяч массой 2 кг летит со скоростью ${n} м/с. Найдите кинетическую энергию поступательного движения.`,n*n,'Дж',`Eₖ = 2 · ${n}² / 2 = ${n*n} Дж`]],
    ['Мощность', 'P = A / t',
      'Средняя мощность показывает, сколько работы в среднем совершается за секунду. Один ватт соответствует одному джоулю в секунду.',
      'Одинаковую работу второй двигатель выполнил втрое быстрее. Как изменится средняя мощность?',
      'Она втрое больше, поскольку время уменьшилось втрое.',
      n => [`Привод совершил работу ${n*40} Дж за 4 с. Найдите среднюю мощность.`,10*n,'Вт',`P = ${n*40} / 4 = ${10*n} Вт`]],
    ['Плотность', 'ρ = m / V',
      'Средняя плотность — масса единицы объёма. Массе в килограммах и объёму в кубических метрах соответствует плотность в кг/м³.',
      'Как перевести 1 г/см³ в кг/м³?',
      '1 г = 0,001 кг, а 1 см³ = 0,000001 м³. Деление даёт 1000 кг/м³.',
      n => [`Образец массой ${n*20} г занимает 20 см³. Найдите среднюю плотность в г/см³.`,n,'г/см³',`ρ = ${n*20} / 20 = ${n} г/см³`]],
    ['Давление', 'p = F⊥ / S',
      'Для среднего давления разделите нормальную силу на площадь контакта. 1 Па = 1 Н/м². В квадратном метре 10 000 см².',
      'Зачем лыжам большая площадь опоры?',
      'При той же силе увеличивается площадь контакта со снегом, поэтому среднее давление уменьшается.',
      n => [`Плита равномерно давит на опору силой ${n*200} Н. Площадь контакта 2 м². Найдите давление.`,n*100,'Па',`p = ${n*200} / 2 = ${n*100} Па`]],
    ['Сила Архимеда', 'Fₐ = ρgV',
      'Выталкивающая сила в покоящейся жидкости равна весу вытесненной жидкости. Нужны плотность жидкости и объём погружённой части тела в м³.',
      'Изменится ли сила Архимеда при погружении жёсткого шара ещё глубже в однородную воду?',
      'Если шар уже полностью погружён, а плотность воды и объём постоянны, сила останется прежней.',
      n => [`Тело вытеснило ${n} л воды. Найдите силу Архимеда при ρ = 1000 кг/м³ и g = 10 м/с².`,10*n,'Н',`Fₐ = 1000 · 10 · ${n} / 1000 = ${10*n} Н`]],
    ['Период', 'T = t / N = 1 / ν',
      'Период — время одного полного колебания. Считайте возвращения к той же точке с тем же направлением скорости. Частота ν измеряется в герцах.',
      'Маятник переместился от одного крайнего положения до другого. Какая часть периода прошла?',
      'Половина периода. Для полного колебания нужно ещё вернуться обратно.',
      n => [`За ${n*6} с маятник совершил 6 полных колебаний. Чему равен период?`,n,'с',`T = ${n*6} / 6 = ${n} с`]],
    ['Волны', 'v = λν',
      'За один период гребень бегущей волны смещается на длину волны λ. Если λ задана в метрах, а частота ν в герцах, скорость получается в м/с.',
      'Чему равно расстояние между соседними гребнями синусоидальной волны?',
      'Одной длине волны. Гребень и ближайшая впадина разделены половиной длины волны.',
      n => [`Длина волны ${n} м, частота 3 Гц. С какой скоростью распространяется волна?`,3*n,'м/с',`v = ${n} · 3 = ${3*n} м/с`]],
    ['Нагревание', 'Q = cmΔT',
      'Без фазового перехода при постоянной удельной теплоёмкости c нагрев на ΔT требует энергии Q. Для разности температур один кельвин равен одному градусу Цельсия.',
      'Что означает удельная теплоёмкость 4200 Дж/(кг·К)?',
      'Для нагрева 1 кг вещества на 1 К нужно передать ему 4200 Дж, если агрегатное состояние сохраняется.',
      n => [`Нагревают 1 кг воды на ${n} °C. Сколько теплоты потребуется при c = 4200 Дж/(кг·К)? Ответ в кДж.`,4.2*n,'кДж',`Q = 4200 · 1 · ${n} = ${4200*n} Дж = ${(4.2*n).toFixed(1).replace('.',',')} кДж`]],
    ['Плавление', 'Q = λm',
      'При температуре плавления кристаллу нужна энергия для перехода в жидкое состояние. Удельная теплота плавления λ измеряется в Дж/кг. Предварительное нагревание учитывают отдельно.',
      'Почему при плавлении чистого льда при постоянном давлении температура смеси остаётся постоянной?',
      'Подводимая энергия расходуется на изменение структуры вещества. Температура снова начнёт расти, когда весь лёд растает.',
      n => [`Сколько энергии в кДж нужно для плавления ${n} кг льда при температуре плавления? Примите λ = 330 кДж/кг.`,330*n,'кДж',`Q = 330 · ${n} = ${330*n} кДж`]],
    ['КПД', 'η = Aпол / Eзатр · 100 %',
      'Коэффициент полезного действия показывает долю затраченной энергии, которая пошла на полезную работу. Приведите обе энергии к одинаковым единицам.',
      'Что означает КПД двигателя 40 %?',
      'На каждые 100 Дж затраченной энергии приходится 40 Дж полезной работы.',
      n => [`Механизм совершил ${n*20} Дж полезной работы, затратив 200 Дж. Найдите КПД в процентах.`,10*n,'%',`η = ${n*20} / 200 · 100 % = ${10*n} %`]],
    ['Заряд', 'q = It',
      'При постоянном токе перенесённый через поперечное сечение проводника заряд пропорционален времени. 1 Кл = 1 А·с.',
      'Какой заряд проходит за одну секунду при постоянной силе тока 1 А?',
      'Один кулон. Для времени в минутах сначала выполните перевод в секунды.',
      n => [`Через проводник ${n} с течёт постоянный ток 3 А. Какой заряд прошёл через сечение проводника?`,3*n,'Кл',`q = 3 · ${n} = ${3*n} Кл`]],
    ['Закон Ома', 'I = U / R',
      'Для участка цепи с постоянным сопротивлением сила тока пропорциональна напряжению на его концах. 1 Ом = 1 В/А.',
      'Как изменится сила тока, если сопротивление удвоить при неизменном напряжении?',
      'Уменьшится вдвое. При неизменном числителе знаменатель дроби U / R удвоился.',
      n => [`Напряжение на резисторе сопротивлением 4 Ом равно ${4*n} В. Найдите силу тока.`,n,'А',`I = ${4*n} / 4 = ${n} А`]],
    ['Соединение резисторов', 'Rпосл = R₁ + R₂',
      'При последовательном соединении ток общий, а напряжения складываются. При параллельном соединении напряжение общее, а проводимости складываются по правилу 1/R = 1/R₁ + 1/R₂.',
      'Чему равно сопротивление двух одинаковых резисторов R при параллельном соединении?',
      'R / 2. При том же напряжении суммарный ток вдвое больше тока одной ветви.',
      n => [`Резисторы сопротивлениями ${n} Ом и 7 Ом соединены последовательно. Каково общее сопротивление?`,n+7,'Ом',`R = ${n} + 7 = ${n+7} Ом`]],
    ['Мощность тока', 'P = UI',
      'Мощность постоянного тока на участке цепи равна произведению напряжения на силу тока. Для резистора также верны P = I²R и P = U²/R. 1 Вт = 1 В·А.',
      'Как изменится мощность на резисторе постоянного сопротивления, если удвоить напряжение?',
      'Вырастет в четыре раза. Сила тока тоже удвоится.',
      n => [`При напряжении 12 В прибор потребляет постоянный ток ${n} А. Найдите электрическую мощность.`,12*n,'Вт',`P = 12 · ${n} = ${12*n} Вт`]],
    ['Тепловое действие тока', 'Q = I²Rt',
      'При постоянных силе тока и сопротивлении выделившаяся теплота пропорциональна времени и квадрату силы тока. Секунды, амперы и омы дают джоули.',
      'Повлияет ли смена направления тока на нагрев резистора при тех же модуле тока и времени?',
      'Нет. В законе Джоуля — Ленца сила тока входит в квадрате.',
      n => [`Ток 2 А течёт через резистор 5 Ом в течение ${n} с. Сколько теплоты выделится?`,20*n,'Дж',`Q = 2² · 5 · ${n} = ${20*n} Дж`]],
    ['Отражение', 'α = β',
      'Углы падения α и отражения β отсчитывают от нормали в точке падения луча. Нормаль перпендикулярна поверхности зеркала.',
      'Луч составляет 20° с поверхностью зеркала. Каков угол падения?',
      '70°. До нормали остаётся 90° − 20°.',
      n => [`Луч составляет ${n*5}° с плоским зеркалом. Чему равен угол отражения в градусах?`,90-5*n,'°',`β = α = 90° − ${5*n}° = ${90-5*n}°`]],
    ['Линзы', 'D = 1 / F',
      'Оптическая сила тонкой линзы в воздухе измеряется в диоптриях. Фокусное расстояние F подставляют в метрах со знаком. У собирающей линзы оно положительно, у рассеивающей отрицательно.',
      'Куда пойдёт луч, параллельный главной оптической оси, после собирающей линзы?',
      'В приближении тонкой линзы луч вблизи оси пройдёт через главный фокус за линзой.',
      n => {
        const cm = [50, 25, 20, 10, 5, 4, 2, 1, 100][n-2], power = 100/cm;
        return [`Фокусное расстояние собирающей линзы ${cm} см. Какова её оптическая сила?`, power, 'дптр',
          `D = 1 / F = 100 / ${cm} = ${power} дптр`];
      }],
    ['Фотоны', 'E = hν',
      'Энергия одного фотона определяется частотой света ν. Для оценки возьмём постоянную Планка h ≈ 6,6 · 10⁻³⁴ Дж·с. В вакууме ν = c / λ.',
      'У какого фотона энергия больше, у красного или у фиолетового?',
      'У фиолетового. Его частота выше, а энергия прямо пропорциональна частоте.',
      n => [`Частоту излучения увеличили в ${n} ${n<=4 ? 'раза' : 'раз'}. Во сколько раз выросла энергия одного фотона?`,n,'раз',`E₂ / E₁ = hν₂ / (hν₁) = ν₂ / ν₁ = ${n}`]],
    ['Радиоактивность', 'N = N₀ · (1/2)ⁿ',
      'За каждый период полураспада в среднем остаётся половина ещё не распавшихся ядер. Число прошедших периодов равно n = t / T. Распад отдельного ядра случаен.',
      'Какая доля исходных ядер в среднем остаётся через три периода полураспада?',
      'Одна восьмая. Оставшуюся долю трижды делим пополам.',
      n => [`Вначале было ${n*4000} радиоактивных ядер. Сколько в среднем останется через два периода полураспада?`,1000*n,'ядер',`N = ${n*4000} / 2 / 2 = ${1000*n} ядер`]]
  ].map(([title, formula, note, question, answer, task], index) =>
    ({ skill: index + 1, title, formula, note, question, answer, task }));

  // Reference entries start with the independent and dependent quantities.
  // The four readings are discrete examples. Remaining fields document all symbols.
  const references = [
    [[['t','с','Время'],['s','м','Путь'],['v','м/с','Скорость']],1,[3,6,9,12],'Равномерное движение со скоростью 3 м/с'],
    [[['t','с','Время от старта'],['vₓ','м/с','Проекция скорости'],['v₀ₓ','м/с','Начальная проекция скорости'],['aₓ','м/с²','Проекция ускорения'],['Δt','с','Промежуток времени']],1,[4,6,8,10],'Старт при 2 м/с, ускорение 2 м/с² вдоль оси'],
    [[['aₓ','м/с²','Проекция ускорения'],['ΣFₓ','Н','Сумма проекций сил'],['m','кг','Масса']],1,[5,10,15,20],'Тележка массой 5 кг'],
    [[['|Δl|','см','Модуль удлинения на рисунке'],['F','Н','Модуль силы упругости'],['k','Н/м','Жёсткость'],['Δl','м','Изменение длины в СИ']],1,[3,6,9,12],'Пружина жёсткостью 300 Н/м'],
    [[['vₓ','м/с','Проекция скорости'],['pₓ','кг·м/с','Проекция импульса'],['m','кг','Масса']],1,[4,8,12,16],'Тело массой 4 кг движется вдоль оси'],
    [[['s','м','Модуль перемещения'],['A','Дж','Работа силы'],['F','Н','Модуль силы'],['α','°','Угол между силой и перемещением']],1,[4,8,12,16],'Сила 4 Н направлена по движению'],
    [[['v','м/с','Модуль скорости'],['Eₖ','Дж','Кинетическая энергия'],['m','кг','Масса']],1,[2,8,18,32],'Тело массой 4 кг'],
    [[['t','с','Время'],['P','Вт','Средняя мощность'],['A','Дж','Работа']],1,[48,24,16,12],'Одна и та же работа 48 Дж'],
    [[['V','л','Объём'],['m','кг','Масса'],['ρ','кг/л','Плотность в примере']],1,[1,2,3,4],'Вода плотностью 1 кг/л'],
    [[['S','м²','Площадь опоры'],['p','Па','Среднее давление'],['F⊥','Н','Нормальная сила']],1,[120,60,40,30],'Сила 120 Н перпендикулярна опоре'],
    [[['V','л','Вытесненный объём на рисунке'],['Fₐ','Н','Сила Архимеда'],['ρ','кг/м³','Плотность среды'],['g','м/с²','Ускорение свободного падения']],1,[10,20,30,40],'Вода, ρ = 1000 кг/м³, g = 10 м/с²'],
    [[['N','','Число колебаний'],['t','с','Общее время'],['T','с','Период'],['ν','Гц','Частота']],1,[2,4,6,8],'Одно колебание за 2 с'],
    [[['ν','Гц','Частота'],['λ','м','Длина волны'],['v','м/с','Скорость волны']],1,[24,12,8,6],'Скорость волны неизменна и равна 24 м/с'],
    [[['ΔT','К','Изменение температуры'],['Q','Дж','Количество теплоты'],['m','кг','Масса'],['c','Дж/(кг·К)','Удельная теплоёмкость']],1,[500,1000,1500,2000],'1 кг вещества, c = 500 Дж/(кг·К)'],
    [[['m','кг','Масса'],['Q','кДж','Количество теплоты'],['λ','кДж/кг','Удельная теплота плавления']],1,[330,660,990,1320],'Лёд при 0 °C, λ = 330 кДж/кг'],
    [[['Aпол','Дж','Полезная работа'],['η','%','КПД'],['Eзатр','Дж','Затраченная энергия']],10,[20,40,60,80],'Затрачено 50 Дж энергии'],
    [[['t','с','Время'],['q','Кл','Перенесённый заряд'],['I','А','Сила тока']],1,[2,4,6,8],'Постоянный ток 2 А'],
    [[['U','В','Напряжение'],['I','А','Сила тока'],['R','Ом','Сопротивление']],3,[1,2,3,4],'Резистор сопротивлением 3 Ом'],
    [[['R₂','Ом','Второе сопротивление'],['Rпосл','Ом','Общее сопротивление'],['R₁','Ом','Первое сопротивление']],1,[5,6,7,8],'Последовательно с резистором 4 Ом'],
    [[['I','А','Сила тока'],['P','Вт','Мощность тока'],['U','В','Напряжение'],['R','Ом','Сопротивление']],1,[6,12,18,24],'На приборе поддерживают напряжение 6 В'],
    [[['I','А','Сила тока'],['Q','Дж','Количество теплоты'],['R','Ом','Сопротивление'],['t','с','Время']],1,[6,24,54,96],'Резистор 3 Ом, ток течёт 2 с'],
    [[['α','°','Угол падения'],['β','°','Угол отражения']],15,[15,30,45,60],'Луч отражается от плоского зеркала'],
    [[['F','см','Фокусное расстояние на рисунке'],['D','дптр','Оптическая сила']],5,[20,10,100/15,5],'Собирающие линзы в воздухе'],
    [[['ν','ТГц','Частота'],['E','10⁻²⁰ Дж','Энергия одного фотона'],['h','Дж·с','Постоянная Планка']],100,[6.6,13.2,19.8,26.4],'1 ТГц = 10¹² Гц, h ≈ 6,6 · 10⁻³⁴ Дж·с'],
    [[['n','','Число периодов'],['N','','Среднее число оставшихся ядер'],['N₀','','Исходное число ядер'],['T','с','Период полураспада'],['t','с','Время']],1,[400,200,100,50],'В начальный момент было 800 ядер']
  ];

  // Work check IDs are problemId + "-" + progress.rev. A new revision is a different attempt.
  // Use fresh practice examples here. Never infer a match from a title or a whole skill.
  const workPractice = new Map([
    ['throw-time', [2, 'Время полёта', 't = 2v₀ᵧ / g',
      'На подъём уходит столько же времени, сколько на спуск до исходной высоты.',
      n=>[`Мяч бросили с земли под углом к горизонту. Начальная вертикальная скорость ${5*n} м/с. Через сколько секунд он упадёт на землю? Примите g = 10 м/с², сопротивлением воздуха пренебрегите.`,
        n,'с',`t = 2 · ${5*n} / 10 = ${n} с`]]],
    ['throw-height-range', [2, 'Дальность полёта', 'L = v₀ₓ · (2v₀ᵧ / g)',
      'Сначала найдите время возвращения на исходную высоту. Горизонтальная скорость постоянна.',
      n=>[`Мяч вернулся на высоту броска. Начальные проекции скорости равны 4 м/с по горизонтали и ${5*n} м/с вверх. Найдите дальность при g = 10 м/с² без сопротивления воздуха.`,
        4*n,'м',`t = 2 · ${5*n} / 10 = ${n} с. L = 4 · ${n} = ${4*n} м`]]],
    ['throw-double-speed', [1, 'Скорость и дальность', 'L = v₀² sin(2α) / g',
      'Для броска с возвращением на ту же высоту время полёта и горизонтальная скорость оба пропорциональны начальной скорости.',
      n=>[`Мяч бросают с земли под углом 30° к горизонту. Начальную скорость увеличили в ${n} ${n<=4 ? 'раза' : 'раз'}. Во сколько раз выросла дальность до падения на землю? Сопротивлением воздуха пренебрегите.`,
        n*n,'раз',`L₂ / L₁ = (v₂ / v₁)² = ${n}² = ${n*n}`]]],
    ['throw-graph', [1, 'График координаты', 'vₓ = Δx / Δt',
      'Наклон прямой на графике координаты равен проекции скорости.',
      n=>[`График x(t) — прямая. При t = 0 координата равна 3 м, при t = 2 с она равна ${3+2*n} м. Найдите проекцию скорости на ось x.`,
        n,'м/с',`vₓ = (${3+2*n} − 3) / 2 = ${n} м/с`]]],
    ['throw-statements', [2, 'Проекции скорости', 'vᵧ = v₀ᵧ − gt',
      'Ось y направлена вверх. По вертикали действует только ускорение свободного падения.',
      n=>[`У мяча при броске скорость по горизонтали 6 м/с, по вертикали ${10+n} м/с вверх. Найдите проекцию скорости на ось, направленную вверх, через 1 с. Сопротивления воздуха нет, g = 10 м/с².`,
        n,'м/с',`vᵧ = ${10+n} − 10 · 1 = ${n} м/с`]]],
    ['tower', [2, 'Падение с высоты', 'h = gt² / 2',
      'Выберите ось вниз. При горизонтальном броске начальная вертикальная скорость равна нулю.',
      n=>[`С высоты ${5*n*n} м горизонтально бросили камень. Через сколько секунд он достигнет земли? Примите g = 10 м/с², сопротивлением воздуха пренебрегите.`,
        n,'с',`t = √(2h / g) = √(2 · ${5*n*n} / 10) = ${n} с`]]],
    ['incline-acc', [3, 'Силы вдоль склона', 'ma = mg sin α − Fтр',
      'Направьте ось вниз по наклонной плоскости. При скольжении вниз трение направлено вверх.',
      n=>[`Брусок массой 2 кг скользит вниз по склону с углом 30°. Сила трения ${10-n} Н. Найдите ускорение вдоль склона при g = 10 м/с², если других сил, кроме тяжести и реакции опоры с трением, нет.`,
        n/2,'м/с²',`a = (2 · 10 · 0,5 − ${10-n}) / 2 = ${(n/2).toLocaleString('ru-RU')} м/с²`]]],
    ['incline-mass', [3, 'Масса и ускорение', 'ma = mg sin α',
      'Масса входит в обе части уравнения движения и сокращается.',
      n=>[`Груз заменили вдвое более тяжёлым. Каково ускорение нового груза вниз по гладкой плоскости без трения, если sin α = 0,${n}, g = 10 м/с²?`,
        n,'м/с²',`a = mg sin α / m = 10 · 0,${n} = ${n} м/с²`]]]
  ]);
  function workCheck(id) {
    const parts = typeof id === 'string' && /^([a-z-]+)-([1-9]\d*)$/.exec(id);
    if (!parts || !workPractice.has(parts[1]) || !Number.isSafeInteger(+parts[2])) return null;
    return {problem:parts[1], revision:+parts[2], skill:workPractice.get(parts[1])[0]};
  }
  function workTask(event) {
    if (event.module !== 'work') return null;
    const info = workCheck(event.id);
    return info?.skill === event.skill ? info : null;
  }

  // Some exam skills ask for a different unknown or a different physical process.
  const examPractice = new Map([
    [3,['Ускорение под действием сил', 'a = (F₁ − F₂) / m',
      'Ось направьте вдоль большей силы. Силы действуют на одно тело в противоположных направлениях.',
      n=>[`Брусок массой 2 кг тянут вправо силой ${2*n+4} Н. Сила трения 4 Н направлена влево. Вертикальные силы уравновешены. Найдите модуль ускорения.`,
        n,'м/с²',`a = (${2*n+4} − 4) / 2 = ${n} м/с²`]]],
    [14,['Изменение температуры', 'ΔT = Q / (cm)',
      'Вся полученная энергия идёт на нагрев. Разность температур в кельвинах и градусах Цельсия имеет одно и то же числовое значение.',
      n=>[`Тело массой 2 кг получило ${1000*n} Дж. На сколько градусов оно нагрелось при c = 500 Дж/(кг·К) без потерь и плавления?`,
        n,'°C',`ΔT = ${1000*n} / (500 · 2) = ${n} К. Температура выросла на ${n} °C.`]]],
    [19,['Параллельное соединение', 'R = R₁R₂ / (R₁ + R₂)',
      'Ветви находятся под одним напряжением. Общее сопротивление меньше сопротивления каждой ветви.',
      n=>[`Резисторы сопротивлениями ${3*n} Ом и ${6*n} Ом соединены параллельно. Найдите общее сопротивление.`,
        2*n,'Ом',`R = ${3*n} · ${6*n} / (${3*n} + ${6*n}) = ${2*n} Ом`]]],
    [24,['Фотоэффект', 'Eₖ макс = Eф − Aвых',
      'Одному электрону передаётся энергия одного фотона. Часть энергии расходуется на выход из металла.',
      n=>[`На металл падают фотоны с энергией ${n+4} эВ. Работа выхода равна 4 эВ. Чему равна максимальная кинетическая энергия фотоэлектрона?`,
        n,'эВ',`Eₖ макс = ${n+4} − 4 = ${n} эВ`]]]
  ]);

  const sources = new Map([
    ['exam','Диагностика'], ['study','Повторение'], ['work','Задания'], ['lab','Тренажёры'],
    ['steps','Решение по строкам'], ['sheets','Листы класса'], ['space','Физика в 3D'], ['club','Сезон']
  ]);
  const sourceName = event => sources.get(event.module) || 'Практика';
  const levels = ['Не помню', 'Трудно', 'Помню', 'Легко'];
  const valid = n => Number.isInteger(n) && n >= 1 && n <= topics.length;
  function schedule(last, grade, today) {
    const prior = last?.days || 0;
    const days = Math.min(365, [1, Math.max(2, Math.ceil(prior * 1.2)),
      Math.max(4, prior * 2), Math.max(7, prior * 3)][grade]);
    const due = new Date(today + 'T00:00:00Z');
    due.setUTCDate(due.getUTCDate() + days);
    return { grade, days, due: due.toISOString().slice(0, 10), reviewed: today, count: (last?.count || 0) + 1 };
  }
  function numeric(value) {
    const raw = value.trim().replace(',', '.').replace('−', '-');
    return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw) && Number.isFinite(+raw) ? +raw : null;
  }

  const prefix = 'repeat:';
  const key = e => JSON.stringify([e.module, e.id]);
  // A retry must have the same numbers and ID in a single drill and in any warm-up slot.
  function variant(item) {
    const {source, tries} = item;
    if (source.module === 'study') {
      const original = Number(/^task:([2-9]):/.exec(source.id)?.[1] || 2);
      return 2 + (original - 1 + tries) % 8;
    }
    let offset = 0;
    for (const ch of key(source)) offset = (31 * offset + ch.codePointAt(0)) % 7;
    return 3 + (offset + tries) % 7;
  }
  function errors(events, student) {
    const rows = new Map(), followups = [], solved = new Map();
    for (const e of events) {
      if (e.studentId !== student || typeof e.id !== 'string') continue;
      if (e.module === 'study' && e.id.startsWith(prefix)) { followups.push(e); continue; }
      if (!valid(e.skill)) continue;
      const work = workTask(e);
      if (work && e.correct === true) {
        solved.set(work.problem, Math.max(solved.get(work.problem) || 0, work.revision));
      } else if (e.correct === false) {
        rows.set(key(e), {source:e, work, tries:0, done:false, used:new Set()});
      }
    }
    // Work may publish a missing earlier check after a newer correct one.
    for (const row of rows.values()) {
      if (row.work && solved.get(row.work.problem) > row.work.revision) {
        row.workDone = row.done = true;
      }
    }
    for (const e of followups) {
      let data;
      try { data = JSON.parse(e.id.slice(prefix.length)); } catch { continue; }
      if (!Array.isArray(data) || data.length !== 3) continue;
      const [module, id, count] = data;
      const item = rows.get(key({module, id}));
      if (!item || !Number.isSafeInteger(count) || count <= 0) continue;
      // The event store deduplicates IDs even if a restored record has an inconsistent skill.
      item.used.add(count);
      if (item.source.skill !== e.skill) continue;
      item.tries++;
      if (e.correct === true) item.done = true;
    }
    return [...rows.values()].sort((a, b) => a.tries - b.tries || a.source.at - b.source.at);
  }

  DD.register('study', { mount(root, api) {
    const { esc, user, params = {} } = api;
    const student = user.role === 'student', teacher = user.role === 'teacher';
    let pupil = user.role === 'assistant' ? null : student ? user.id : user.role === 'parent' ? user.child : api.studentId;
    let skill = valid(Number(params.skill)) ? Number(params.skill) : 1;
    let view = ['cards','errors'].includes(params.view) && (pupil || params.view === 'cards') ? params.view : 'topic';
    let all = !valid(Number(params.skill)), archive = false, revealed = false;
    const sourceId = params.sourceModule === 'work' ? params.sourceId : params.resultId;
    let target = view === 'errors' && (params.sourceModule === 'work' || typeof params.resultId === 'string');
    let chooseArchive = target;
    let busy = false, disposed = false, active, round, feedback, notice = '', preview = 0;
    let cards, queue, rows, record, today, position = 2;
    let draft = {question:'', answer:''};
    if (teacher && api.students.some(s=>s.id === params.studentId)) pupil = params.studentId;
    const date = d => String(d).split('-').reverse().join('.');
    const btn = (action, label, cls = '', arg = '', extra = '') =>
      `<button type="button" class="${cls}" data-act="${action}" data-val="${esc(arg)}" ${extra}>${label}</button>`;
    const jump = (v, label, arg = '') => btn(v, label, view === v ? 'primary' : 'quiet', arg, `aria-pressed="${view === v}"`);
    const topic = () => topics[skill-1];
    const matches = x => all || x.skill === skill;
    function refresh() {
      today = api.today();
      record = pupil ? api.get(pupil, {}).reviews || {} : {};
      cards = topics.map(t => ({ id: 'basic-' + t.skill, skill:t.skill, question:t.question, answer:t.answer }))
        .concat(api.get('public', {}).cards || []).filter(c => valid(c.skill));
      queue = cards.filter(matches).filter(c => !record[c.id] || record[c.id].due <= today)
        .sort((a,b) => (record[a.id]?.due || '9999').localeCompare(record[b.id]?.due || '9999'));
      rows = pupil ? errors(api.results(), pupil).filter(r => matches(r.source)) : [];
      if (target && view === 'errors') {
        rows = rows.filter(r => r.source.module === 'work' && r.source.id === sourceId && r.work &&
          (!params.problemId || r.work.problem === params.problemId));
        if (chooseArchive) archive = rows.length > 0 && rows.every(r=>r.done);
        chooseArchive = false;
      }
    }
    function controls() {
      const select = `<label>Тема <select data-field="topic">${topics.map(t =>
        `<option value="${t.skill}" ${skill === t.skill ? 'selected' : ''}>${t.skill}. ${esc(t.title)}</option>`).join('')}</select></label>`;
      const names = teacher ? `<label>Ученик <select data-field="pupil">${api.students.map(s =>
        `<option value="${esc(s.id)}" ${pupil === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : '';
      return `<div class="st-filter">${select}${names}</div>
        <div class="row st-tabs">${jump('topic','Конспект')}${jump('cards','Карточки')}
        ${pupil ? jump('errors','Ошибки') : ''}${teacher ? jump('add','Добавить карточку') : ''}</div>
        ${['cards','errors'].includes(view) ? `<label class="st-all"><input type="checkbox" data-field="all" ${all ? 'checked' : ''}> Все темы</label>` : ''}`;
    }
    function measurement(at) {
      const [[x,y],scale,values] = references[skill-1];
      const value = values[at-1];
      const symbol = value !== +value.toFixed(2) || skill === 24 ? '≈' : '=';
      return `${x[0]} = ${at*scale} ${x[1]} → ${y[0]} ${symbol} ${value.toLocaleString('ru-RU',{maximumFractionDigits:2})} ${y[1]}`;
    }
    function plot(at) {
      const [[x,y],scale,values] = references[skill-1];
      const yOf = v => 118 - v / Math.max(...values) * 77;
      const label = axis => axis[0] + (axis[1] ? ', '+axis[1] : '');
      const bars = values.map((v,i) => {
        const left = (i+1)*57, high = yOf(v);
        return `<g class="${at === i+1 ? 'st-mark' : ''}">
          <path d="M${left} 118V${high}" stroke="currentColor" stroke-dasharray="3 4"/>
          <circle cx="${left}" cy="${high}" r="${at === i+1 ? 5 : 3}"/>
          <text x="${left}" y="134">${scale*(i+1)}</text>
          <text x="${left}" y="${high-10}">${esc(v.toLocaleString('ru-RU',{maximumFractionDigits:2}))}</text></g>`;
      }).join('');
      return `<svg viewBox="0 0 282 154" role="img" aria-label="${esc(values.map((_,i)=>measurement(i+1)).join('. '))}">
        <path d="M15 9V118H271" stroke="currentColor" opacity=".55" fill="none"/>
        <text x="22" y="10" text-anchor="start">${esc(label(y))}</text>
        <text x="270" y="150" text-anchor="end">${esc(label(x))}</text>${bars}</svg>
        <div class="st-reading">${esc(measurement(at))}</div>`;
    }
    function reference() {
      const [symbols,,,condition] = references[skill-1];
      const [example,,,solution] = topic().task(10);
      return `<figure class="st-figure">
          <figcaption>${esc(condition)}</figcaption>
          <div class="st-plot">${plot(position)}</div>
          <input type="range" data-field="position" min="1" max="4" step="1" value="${position}"
            aria-label="${esc(symbols[0][2])}" aria-valuetext="${esc(measurement(position))}">
        </figure>
        <details class="st-reference"><summary>Справочник по теме</summary>
          <dl>${symbols.map(([name,unit,meaning]) =>
            `<div><dt>${esc(name)}</dt><dd>${esc(meaning)}${unit ? ', '+esc(unit) : ''}</dd></div>`).join('')}</dl>
          <h3>Пример с решением</h3><p>${esc(example)}</p><p>${esc(solution)}</p>
        </details>`;
    }
    function hub() {
      const t = topic(), n = queue.filter(c => c.skill === skill).length;
      const count = rows.filter(r => r.source.skill === skill && !r.done).length;
      const group = api.students.find(s => s.id === pupil)?.group;
      const lessons = student || teacher ? (api.read?.('office','public',{})?.lessons || [])
        .filter(l => !l.cancelled && l.group === group && l.skill === skill) : [];
      return `<div class="st-grid"><article>
        <div class="st-summary">
          <div class="st-intro"><span class="eyebrow">Тема ${skill} / ${topics.length}</span>
            <h2>${esc(t.title)}</h2><p class="st-formula">${esc(t.formula)}</p><p>${esc(t.note)}</p></div>
          ${reference()}
        </div>
        <details class="st-recall"><summary>Проверьте себя</summary>
          <p>${esc(t.question)}</p><details><summary>Сверить ответ</summary><p>${esc(t.answer)}</p></details>
        </details>
        </article><aside><h3>По этой теме</h3>
        ${student ? btn('try','Решить задачу','primary') : ''}
        ${btn('cards', 'Карточки' + (pupil ? ' к повторению · '+n : ''), '','one')}
        ${pupil ? btn('errors','Ошибки · ' + count,'','one') : ''}
        ${student ? btn('exam','Ещё задачи по теме ↗','quiet') : ''}
        ${student || teacher ? btn('skills','Карта навыков ↗','quiet') : ''}
        ${lessons.length ? '<h3>Занятия</h3>' + lessons.map(l=>btn('lesson',esc(l.title)+' ↗','quiet',l.id)).join('') : ''}
        </aside></div>`;
    }
    function agenda(deck) {
      const reviewed = deck.filter(c => record[c.id]).sort((a,b) =>
        record[a.id].due.localeCompare(record[b.id].due));
      if (!reviewed.length) return '';
      return `<details class="st-agenda"><summary>Расписание повторений · ${reviewed.length}</summary>
        ${reviewed.map(c => {
          const r = record[c.id];
          return `<div><span class="${r.due <= today ? 'st-now' : ''}">${esc(date(r.due))}</span>
            <span>${esc(c.question)}</span><small>${esc(levels[r.grade])}</small></div>`;
        }).join('')}</details>`;
    }
    function cardView() {
      const deck = cards.filter(matches), c = student ? queue[0] : deck[preview % deck.length];
      active = c;
      if (!c) {
        const next = deck.map(x=>record[x.id]?.due).filter(Boolean).sort()[0];
        return `<article class="st-card"><h2>На сегодня всё</h2>
          <p>${next ? 'Следующее повторение ' + esc(date(next)) : 'Карточек пока нет.'}</p>
          ${!all ? btn('cards','Ко всем темам','primary','all') : btn('errors','К ошибкам','primary')}
          ${agenda(deck)}</article>`;
      }
      const last = record[c.id];
      return `<article class="st-card"><div class="eyebrow">${esc(topics[c.skill-1].title)} · ${student ? 'Осталось ' + queue.length : 'Просмотр ' + (preview % deck.length + 1) + ' из ' + deck.length}</div>
        <h2>${esc(c.question)}</h2>
        ${last ? `<p class="muted">${esc(levels[last.grade])} · повторение ${esc(date(last.due))}</p>` : ''}
        ${!revealed ? btn('show','Показать ответ','primary') : `<p class="st-answer">${esc(c.answer)}</p>
          ${student ? `<p>Насколько уверенно вы ответили? Выберите, когда повторить.</p>
            <div class="st-levels">${levels.map((label,i) =>
            btn('rate',label + '<small>'+esc(date(schedule(last,i,today).due))+'</small>','',i)).join('')}</div>` :
            btn('nextCard',deck.length > 1 ? 'Следующая карточка' : 'Скрыть ответ','primary')}`}
        ${agenda(deck)}</article>`;
    }
    function addView() {
      return `<form data-form="add" class="stack"><h2>Новая карточка</h2>
        <label>Вопрос<textarea name="question" required maxlength="350" rows="2">${esc(draft.question)}</textarea></label>
        <label>Ответ и пояснение<textarea name="answer" required maxlength="900" rows="4">${esc(draft.answer)}</textarea></label>
        <div class="row"><button type="submit" class="primary">Добавить для всех</button>
          <span>Тема · ${esc(topic().title)}</span></div>
        <p class="muted">Карточку увидят все группы. Не указывайте имена и личные сведения.</p></form>`;
    }
    function errorView() {
      const opened = rows.filter(r => !r.done).length, size = Math.min(5,opened);
      const duration = ['','1 задача · около минуты','2 задачи · около 2 минут','3 задачи · около 3 минут',
        '4 задачи · около 4 минут','5 задач · около 5 минут'][size];
      const selected = target && rows[0]?.work && workPractice.get(rows[0].work.problem);
      return `${target ? `<div class="row st-target"><strong>${selected ? 'Задания · '+esc(selected[1]) : rows.length ? 'Выбранная попытка' : 'Ошибка из задания не найдена'}</strong>
        ${btn('clear','Все ошибки','quiet')}</div>` : ''}<div class="row st-switch">
        ${btn('open','Повторить · '+ opened,archive?'quiet':'primary','',`aria-pressed="${!archive}"`)}
        ${btn('done','Исправлено · '+(rows.length-opened),archive?'primary':'quiet','',`aria-pressed="${archive}"`)}
        ${student && opened && !archive ? btn('warm','Разминка · '+duration,'primary') : ''}</div>
        <p class="muted">${archive ? 'Здесь собраны ошибки, исправленные в задании или при повторении.' :
          'Решите похожую задачу, чтобы исправить ошибку. История попыток сохранится.'}</p>
        ${rows.map((r,i) => r.done !== archive ? '' : `<article class="st-item"><div>
          <span class="eyebrow">${esc(sourceName(r.source))} · ${esc(topics[r.source.skill-1].title)} · ${esc(new Date(r.source.at).toLocaleDateString('ru-RU'))}</span>
          <h3>${esc(r.source.label || 'Задача')}</h3><p>${esc(r.source.detail || '')}</p>
          ${r.workDone ? '<small>Исправлено в разделе «Задания»</small>' :
            r.tries ? '<small>Попыток исправления · '+r.tries+'</small>' : ''}</div>
          ${student && !r.done ? btn('retry','Решить похожую','',i) : btn('read','Конспект','quiet',r.source.skill)}</article>`).join('') ||
          `<p>${archive ? 'Здесь будут исправленные ошибки.' : 'Нет ошибок для повторения.'}</p>
          ${!archive && !target && student ? btn('try','Решить задачу по теме «' + esc(topic().title) + '»') : ''}`}`;
    }
    function begin(items) {
      round = {items, index:0, correct:0, origin:items[0] ? 'errors' : 'topic', attempts:0};
      view = 'solve';
      prepare();
    }
    function prepare() {
      feedback = null;
      const item = round.items[round.index], base = topics[(item?.source.skill || skill)-1];
      const work = item?.work && workPractice.get(item.work.problem);
      const exam = item?.source.module === 'exam' && examPractice.get(base.skill);
      const specific = work ? work.slice(1) : exam;
      const t = specific ? {skill:base.skill, title:specific[0], formula:specific[1], note:specific[2], task:specific[3]} : base;
      let sequence = 1;
      while (item?.used.has(sequence)) sequence++;
      const previous = item ? 0 : api.results().filter(e => e.studentId === pupil &&
        e.module === 'study' && e.skill === skill && e.id.startsWith('task:')).length;
      const n = item ? variant(item) : 2 + previous % 8;
      const id = item ? prefix + JSON.stringify([item.source.module,item.source.id,sequence]) : `task:${n}:${api.uid()}`;
      const [prompt, answer, unit, solution] = t.task(n);
      round.task = {t,id,prompt,answer,unit,solution,item,sequence};
    }
    function solveView() {
      const {task,index,items,correct,origin,attempts} = round;
      if (index === items.length) return `<h2>Верно · ${correct} из ${index}</h2>
        <p>Всего попыток · ${attempts}. ${correct < index ? 'Нерешённые задачи остались в списке ошибок.' : 'Все задачи разобраны.'}</p>
        <div class="row">${btn(origin,origin === 'errors' ? 'К ошибкам' : 'К конспекту','primary')}
        ${origin === 'topic' ? btn('try','Ещё задача') + (correct < index ? btn('errors','Разобрать ошибку','quiet','one') : '') : ''}</div>`;
      const {t,prompt,unit,solution,item} = task;
      return `<article class="st-card"><div class="eyebrow">${esc(t.title)} · ${index+1} из ${items.length}</div>
        <progress max="${items.length}" value="${index + (feedback ? 1 : 0)}" aria-label="Разобрано задач"></progress>
        ${item ? '<p class="muted">' + esc(sourceName(item.source)) + ' · ' + esc(item.source.label) + '</p>' : ''}
        <h2>${esc(prompt)}</h2>
        ${feedback ? `<h3 class="${feedback.correct ? 'st-good' : 'st-bad'}">${feedback.correct ? 'Верно' : 'Ошибка'} · ваш ответ ${esc(feedback.input)} ${esc(unit)}</h3>
          <p class="st-answer">${esc(solution)}</p><div class="row">
          ${!feedback.correct ? btn('again','Попробовать ещё','primary') : ''}
          ${btn('next',index+1===items.length ? 'Итоги' : 'Дальше',feedback.correct?'primary':'quiet')}</div>`
        : `<form data-form="solve" class="row"><label>Ответ, ${esc(unit)} <input name="answer" required maxlength="30" inputmode="decimal" autocomplete="off"></label>
          <button class="primary" type="submit">Проверить</button></form>
          <details><summary>Подсказка</summary><p>${esc(t.formula)}. ${esc(t.note)}</p></details>`}
        </article>`;
    }
    root.innerHTML = `<div class="st-host"></div><div class="st-live" aria-atomic="true" role="status"></div>`;
    const host = root.querySelector('.st-host') || root;
    const live = root.querySelector('.st-live');
    function warn(text) {
      if (disposed) return;
      root.querySelector('.st-message').textContent = text;
      if (live) live.textContent = text;
    }
    function render(focus = '') {
      if (disposed) return;
      refresh();
      const content = ({topic:hub, cards:cardView, add:addView, errors:errorView, solve:solveView})[view]();
      host.innerHTML = `<div class="st-shell">${controls()}<div class="st-message">${esc(notice)}</div>${content}</div>`;
      if (live) live.textContent = notice;
      notice = '';
      if (!focus) return;
      const focused = root.querySelector(focus === 'content' ?
        (view === 'cards' && revealed ? '.st-answer' : view === 'solve' && feedback ? 'h3' :
        view === 'add' ? 'textarea' : view === 'errors' ? '.st-switch [aria-pressed="true"]' : 'h2')
        : `[data-field="${focus}"]`);
      if (focused) {
        if (focused.matches('h2,h3,p')) focused.tabIndex = -1;
        focused.focus();
      }
    }
    async function perform(action) {
      if (disposed || busy) return;
      busy = true;
      root.setAttribute('aria-busy','true');
      try {
        if (await action() !== false) render('content');
      } catch {
        warn('Не удалось сохранить. Проверьте данные и повторите попытку.');
      } finally {
        busy = false;
        if (!disposed) root.removeAttribute('aria-busy');
      }
    }
    async function rate(grade) {
      if (!student || !revealed || !active || !levels[grade]) return false;
      const id = active.id, count = record[id]?.count || 0, day = api.today();
      let changed = false;
      await api.update(pupil, old => {
        const reviews = old?.reviews || {}, prior = reviews[id];
        if ((prior?.count || 0) !== count || prior?.due > day) return old || {};
        changed = true;
        return {...old, reviews:{...reviews,[id]:schedule(prior,grade,day)}};
      });
      notice = changed ? 'Повторите карточку ' + date(schedule(record[id],grade,day).due) : 'Карточка уже оценена в другой вкладке.';
      revealed = false;
    }
    async function checkAnswer(raw) {
      if (!student || view !== 'solve' || feedback || round.index >= round.items.length) return false;
      const value = numeric(raw);
      if (value === null) { warn('Введите число без единиц измерения, например 2,5.'); return false; }
      const {id,t,prompt,answer} = round.task, correct = Math.abs(value - answer) < 1e-8;
      const saved = await api.result({ id, studentId:pupil, skill:t.skill, correct, label:t.title, detail:prompt, points:correct ? 1 : 0 });
      if (saved && (saved.id !== id || saved.studentId !== pupil || saved.skill !== t.skill || saved.correct !== correct)) {
        notice = 'В другой вкладке уже есть ответ. Список обновлён.';
        view = 'errors'; archive = false; return;
      }
      round.attempts++;
      feedback = {correct, input:raw};
      if (correct) round.correct++;
    }
    function submit(event) {
      const form = event.target;
      event.preventDefault();
      perform(async () => {
        if (form.dataset.form === 'solve') return checkAnswer(form.elements.answer.value);
        if (!teacher || view !== 'add' || form.dataset.form !== 'add') return false;
        const question = form.elements.question.value.trim(), answer = form.elements.answer.value.trim();
        if (!question || !answer || question.length > 350 || answer.length > 900) {
          warn('Заполните вопрос и ответ. До 350 знаков в вопросе и 900 в ответе.'); return false;
        }
        const card = {id:'teacher-' + api.uid(), skill, question, answer};
        await api.update('public',old=>({...old,cards:[card,...(old?.cards || [])]}));
        draft = {question:'',answer:''};
        view = 'cards'; all = false; preview = 1; revealed = false;
        notice = 'Карточка добавлена для всех учеников.';
      });
    }
    function click(event) {
      const b = event.target.closest('[data-act]');
      if (!b || !root.contains(b)) return;
      const {act, val} = b.dataset;
      perform(() => {
        if (act === 'exam' && student) { api.go('exam',{skill}); return false; }
        if (act === 'skills' && (student || teacher)) { api.go('skills',{skill,studentId:pupil}); return false; }
        if (act === 'lesson' && (student || teacher)) { api.go('office',{lessonId:val}); return false; }
        if (act === 'rate') return rate(+val);
        if (act === 'show') revealed = true;
        else if (act === 'nextCard') { preview++; revealed = false; }
        else if (act === 'clear') { target = false; archive = false; all = true; }
        else if (act === 'open' || act === 'done') archive = act === 'done';
        else if (act === 'try' && student) begin([null]);
        else if (act === 'retry' && student && rows[+val] && !rows[+val].done) begin([rows[+val]]);
        else if (act === 'warm' && student) {
          const items = rows.filter(r=>!r.done).slice(0,5);
          if (items.length) begin(items);
        } else if (act === 'again' && feedback && !feedback.correct) {
          const {task,index} = round;
          if (task.item) {
            task.item.used.add(task.sequence);
            task.item.tries++;
          } else {
            const source = {module:'study', id:task.id, skill, label:task.t.title};
            round.items[index] = {source, tries:0, used:new Set()};
          }
          prepare();
        } else if (act === 'next' && feedback) {
          feedback = null;
          if (++round.index < round.items.length) prepare();
        } else if (act === 'read' && valid(+val)) { skill = +val; view = 'topic'; target = false; }
        else if (['topic','cards','errors','add'].includes(act) && (act !== 'add' || teacher) && (act !== 'errors' || pupil)) {
          if (act !== 'errors') target = false;
          chooseArchive = !!target;
          if (val === 'one') all = false;
          if (val === 'all') all = true;
          view = act; revealed = false; archive = false; preview = 0;
        }
      });
    }
    function input(event) {
      const el = event.target;
      if (busy) return;
      if (teacher && view === 'add' && ['question','answer'].includes(el.name)) draft[el.name] = el.value;
      if (el.dataset?.field === 'position' && view === 'topic') {
        const value = Number(el.value);
        if (!Number.isInteger(value) || value < 1 || value > 4) return;
        position = value;
        el.setAttribute('aria-valuetext',measurement(position));
        root.querySelector('.st-plot').innerHTML = plot(position);
      }
    }
    function change(event) {
      const el = event.target, field = el.dataset?.field;
      if (busy || !field) return;
      if (field === 'topic' && valid(+el.value)) { skill = +el.value; all = false; }
      else if (field === 'all') all = el.checked;
      else if (field === 'pupil' && teacher && api.students.some(s=>s.id===el.value)) pupil = el.value;
      else return;
      target = false;
      if (view === 'solve') view = 'topic';
      preview = 0; revealed = false; position = 2; render(field);
    }
    const unsubscribe = api.watch(() => {
      if (disposed || busy) return;
      if (view === 'add' || view === 'solve' || (view === 'cards' && revealed)) {
        warn('Есть обновления в другой вкладке. Ваш ввод сохранён на экране.');
      } else render();
    });
    root.addEventListener('click',click);
    root.addEventListener('submit',submit);
    root.addEventListener('input',input);
    root.addEventListener('change',change);
    render();
    return () => {
      disposed = true;
      unsubscribe();
      root.removeEventListener('click',click);
      root.removeEventListener('submit',submit);
      root.removeEventListener('input',input);
      root.removeEventListener('change',change);
      root.removeAttribute('aria-busy');
    };
  } });
})();
