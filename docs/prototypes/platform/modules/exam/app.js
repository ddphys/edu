(() => {
  'use strict';

  // IDs are local skill numbers. Each expression gives an exact decimal answer in the stated units.
  const bank = [
    ['Скорость', 'Поезд равномерно прошёл 360 м за 20 с. Найдите скорость.', 'м/с', 18, 'v = s/t = 360/20 = 18 м/с.'],
    ['Ускорение', 'За 4 с скорость тележки выросла от 2 до 12 м/с. Найдите постоянное ускорение.', 'м/с²', 2.5, 'a = (12 − 2)/4 = 2,5 м/с².'],
    ['Второй закон Ньютона', 'Равнодействующая сил равна 18 Н. Масса тела 3 кг. Найдите модуль ускорения.', 'м/с²', 6, 'a = F/m = 18/3 = 6 м/с².'],
    ['Сила упругости', 'Пружину жёсткостью 200 Н/м растянули на 3 см. Найдите модуль силы упругости.', 'Н', 6, 'x = 0,03 м. F = kx = 200 · 0,03 = 6 Н.'],
    ['Импульс', 'Мяч массой 400 г летит со скоростью 5 м/с. Чему равен модуль его импульса?', 'кг·м/с', 2, 'p = mv = 0,4 · 5 = 2 кг·м/с.'],
    ['Работа', 'Тяга 15 Н направлена вдоль перемещения 4 м. Найдите работу тяги.', 'Дж', 60, 'A = Fs = 15 · 4 = 60 Дж.'],
    ['Энергия', 'Груз массой 2 кг движется со скоростью 3 м/с. Найдите кинетическую энергию.', 'Дж', 9, 'E = mv²/2 = 2 · 9/2 = 9 Дж.'],
    ['Мощность', 'Механизм совершил работу 600 Дж за 30 с. Найдите среднюю мощность.', 'Вт', 20, 'P = A/t = 600/30 = 20 Вт.'],
    ['Плотность', 'Кубик массой 81 г занимает 30 см³. Какова плотность материала?', 'г/см³', 2.7, 'ρ = m/V = 81/30 = 2,7 г/см³.'],
    ['Давление', 'На опору площадью 0,2 м² действует нормальная сила 80 Н. Найдите среднее давление.', 'Па', 400, 'p = F/S = 80/0,2 = 400 Па.'],
    ['Сила Архимеда', 'В воду полностью погружено тело объёмом 2 л. Плотность воды 1000 кг/м³, g = 10 м/с². Найдите выталкивающую силу.', 'Н', 20, 'V = 0,002 м³. F = ρgV = 20 Н.'],
    ['Период', 'Маятник совершил 20 полных колебаний за 30 с. Найдите период.', 'с', 1.5, 'T = t/N = 30/20 = 1,5 с.'],
    ['Волны', 'Длина волны 2 м, частота 8 Гц. Найдите скорость волны.', 'м/с', 16, 'v = λν = 2 · 8 = 16 м/с.'],
    ['Нагревание', 'На сколько градусов нагреется 1 кг воды, получив 8400 Дж? Удельная теплоёмкость 4200 Дж/(кг·°C), потерь нет, кипения нет.', '°C', 2, 'Δt = Q/(cm) = 8400/4200 = 2 °C.'],
    ['Плавление', 'Сколько теплоты нужно для плавления 200 г льда при 0 °C? Удельная теплота плавления 330 кДж/кг.', 'кДж', 66, 'Q = λm = 330 · 0,2 = 66 кДж.'],
    ['КПД', 'Двигатель получил 500 Дж теплоты и совершил полезную работу 150 Дж. Найдите КПД в процентах.', '%', 30, 'η = 150/500 · 100 % = 30 %.'],
    ['Заряд', 'Через лампу течёт ток 0,3 А. Какой заряд пройдёт за 10 с?', 'Кл', 3, 'q = It = 0,3 · 10 = 3 Кл.'],
    ['Закон Ома', 'На резисторе 8 Ом напряжение 12 В. Найдите силу тока.', 'А', 1.5, 'I = U/R = 12/8 = 1,5 А.'],
    ['Соединение резисторов', 'Два резистора по 6 Ом соединены параллельно. Найдите общее сопротивление.', 'Ом', 3, 'Для двух одинаковых ветвей R = 6/2 = 3 Ом.'],
    ['Мощность тока', 'Через нагреватель при напряжении 24 В идёт ток 2 А. Найдите мощность.', 'Вт', 48, 'P = UI = 24 · 2 = 48 Вт.'],
    ['Тепловое действие тока', 'По резистору 5 Ом течёт ток 2 А в течение 3 с. Сколько теплоты выделится?', 'Дж', 60, 'Q = I²Rt = 4 · 5 · 3 = 60 Дж.'],
    ['Отражение', 'Падающий луч составляет с поверхностью плоского зеркала 35°. Найдите угол отражения относительно нормали.', '°', 55, 'Угол падения равен 90° − 35° = 55°. Угол отражения такой же.'],
    ['Линзы', 'Фокусное расстояние собирающей линзы 25 см. Найдите оптическую силу.', 'дптр', 4, 'F = 0,25 м. D = 1/F = 4 дптр.'],
    ['Фотоны', 'Энергия фотона 6 эВ, работа выхода 4 эВ. Найдите максимальную кинетическую энергию фотоэлектрона.', 'эВ', 2, 'E = 6 − 4 = 2 эВ.'],
    ['Радиоактивность', 'Период полураспада 3 ч. В начале было 800 ядер. Сколько ядер в среднем останется через 6 ч?', 'ядер', 200, 'Пройдёт два периода. В среднем останется 800/4 = 200 ядер.']
  ];
  // A retry uses the other set of numbers. Persist the variant alongside each skill.
  const second = [
    ['Лыжник прошёл 900 м за 3 мин. Найдите среднюю путевую скорость.', 5, '3 мин = 180 с. v = 900/180 = 5 м/с.'],
    ['Автомобиль разогнался с 6 до 18 м/с за 3 с. Найдите среднее ускорение при движении по прямой в одном направлении.', 4, 'a = (18 − 6)/3 = 4 м/с².'],
    ['На брусок массой 2 кг действуют вдоль стола силы 14 Н вправо и 4 Н влево. Вертикальные силы уравновешены. Найдите модуль ускорения.', 5, 'F = 14 − 4 = 10 Н. a = F/m = 10/2 = 5 м/с².'],
    ['Пружину жёсткостью 150 Н/м сжали на 2 см. Чему равен модуль силы упругости?', 3, 'x = 0,02 м. F = 150 · 0,02 = 3 Н.'],
    ['Шайба массой 160 г движется со скоростью 10 м/с. Найдите модуль импульса.', 1.6, 'm = 0,16 кг. p = mv = 0,16 · 10 = 1,6 кг·м/с.'],
    ['Трос тянет ящик вдоль пути с силой 30 Н. Какую работу он совершит на пути 2,5 м?', 75, 'A = Fs = 30 · 2,5 = 75 Дж.'],
    ['Найдите кинетическую энергию мяча массой 500 г при скорости 4 м/с.', 4, 'm = 0,5 кг. E = mv²/2 = 0,5 · 16/2 = 4 Дж.'],
    ['За 2 мин подъёмник совершил работу 3600 Дж. Какова его средняя мощность?', 30, '2 мин = 120 с. P = 3600/120 = 30 Вт.'],
    ['Образец объёмом 40 см³ имеет массу 32 г. Найдите его плотность.', 0.8, 'ρ = m/V = 32/40 = 0,8 г/см³.'],
    ['Вес ящика 120 Н. Какое среднее давление он оказывает на пол при площади опоры 0,4 м²?', 300, 'p = F/S = 120/0,4 = 300 Па.'],
    ['Брусок вытеснил 500 см³ воды. Найдите силу Архимеда при плотности воды 1000 кг/м³ и g = 10 м/с².', 5, '500 см³ = 0,0005 м³. F = 1000 · 10 · 0,0005 = 5 Н.'],
    ['За 1 минуту поплавок совершил 24 полных колебания. Найдите период.', 2.5, 'T = 60/24 = 2,5 с.'],
    ['Частота звука 500 Гц, длина волны 0,68 м. Найдите скорость звука.', 340, 'v = λν = 0,68 · 500 = 340 м/с.'],
    ['Кусок алюминия массой 2 кг получил 9000 Дж без потерь. На сколько градусов он нагрелся? Удельная теплоёмкость 900 Дж/(кг·°C), плавления нет.', 5, 'Δt = Q/(cm) = 9000/(900 · 2) = 5 °C.'],
    ['Сколько теплоты нужно для плавления 500 г льда при 0 °C? Удельная теплота плавления 330 кДж/кг.', 165, 'm = 0,5 кг. Q = 330 · 0,5 = 165 кДж.'],
    ['Из 800 Дж энергии установка полезно использует 320 Дж. Чему равен КПД в процентах?', 40, 'η = 320/800 · 100 % = 40 %.'],
    ['Сила тока 250 мА. Какой заряд пройдёт через сечение провода за 20 с?', 5, 'I = 0,25 А. q = 0,25 · 20 = 5 Кл.'],
    ['При напряжении 9 В через резистор 12 Ом идёт ток. Найдите его силу.', 0.75, 'I = U/R = 9/12 = 0,75 А.'],
    ['Резисторы 6 и 3 Ом включены параллельно. Найдите общее сопротивление.', 2, '1/R = 1/6 + 1/3 = 1/2. R = 2 Ом.'],
    ['Через лампу при напряжении 12 В идёт ток 0,5 А. Найдите потребляемую мощность.', 6, 'P = UI = 12 · 0,5 = 6 Вт.'],
    ['В спирали сопротивлением 8 Ом идёт ток 0,5 А. Сколько теплоты выделится за 10 с?', 20, 'Q = I²Rt = 0,25 · 8 · 10 = 20 Дж.'],
    ['Луч падает на зеркало под углом 25° к поверхности. Найдите угол между отражённым лучом и нормалью.', 65, 'Нормаль перпендикулярна зеркалу. Угол отражения равен 90° − 25° = 65°.'],
    ['Найдите оптическую силу собирающей линзы с фокусным расстоянием 20 см.', 5, 'F = 0,2 м. D = 1/0,2 = 5 дптр.'],
    ['Работа выхода 2,5 эВ. Какую максимальную кинетическую энергию получит электрон от фотона с энергией 5 эВ?', 2.5, 'E = 5 − 2,5 = 2,5 эВ.'],
    ['В образце было 1200 ядер. Период полураспада 2 ч. Сколько ядер в среднем останется через 6 ч?', 150, '6/2 = 3 периода. N = 1200/2³ = 150 ядер.']
  ];
  const prompts = [
    'Переведите время в секунды и разделите путь на время.',
    'Найдите изменение скорости и разделите его на время.',
    'Выберите ось вдоль движения и сложите проекции сил. Разделите результат на массу.',
    'Выразите деформацию в метрах и умножьте на жёсткость.',
    'Переведите массу в килограммы и умножьте на скорость.',
    'Проверьте направление силы и умножьте её на путь.',
    'Переведите массу в килограммы. Возведите скорость в квадрат.',
    'Разделите работу на время в секундах.',
    'Разделите массу в граммах на объём в кубических сантиметрах.',
    'Разделите силу, действующую перпендикулярно опоре, на площадь.',
    'Переведите объём вытесненной воды в кубические метры и найдите её вес.',
    'Разделите общее время на число полных колебаний.',
    'Умножьте длину волны на частоту.',
    'Разделите количество теплоты на произведение массы и удельной теплоёмкости.',
    'Выразите массу в килограммах и умножьте на удельную теплоту плавления.',
    'Разделите полезную энергию на затраченную. Выразите долю в процентах.',
    'Выразите силу тока в амперах и умножьте на время в секундах.',
    'Разделите напряжение на сопротивление.',
    'Сложите обратные сопротивления ветвей. Найдите величину, обратную сумме.',
    'Умножьте напряжение на силу тока.',
    'Возведите силу тока в квадрат. Умножьте на сопротивление и время.',
    'Отсчитывайте оба угла от нормали к зеркалу.',
    'Переведите фокусное расстояние в метры. Найдите обратную величину.',
    'Вычтите работу выхода из энергии фотона.',
    'Посчитайте полные периоды. За каждый период число ядер в среднем уменьшается вдвое.'
  ];
  const names = {test:'Диагностика', drill:'Тренировка', exam:'Пробник'};
  const written = 'Санки массой 6 кг тянут по горизонтали постоянной силой 24 Н. Сила трения равна 6 Н. Найдите ускорение и путь за первые 4 с из состояния покоя. Обоснуйте выбор формул.';
  const groups = {test:[1,7,14,18,23], exam:[2,3,5,9,11,13,16,19,20,22]};
  const title = n => bank[n-1][0];
  const heading = n => '№ '+n+' · '+title(n);
  const task = (n, alt) => {
    const [,problem,unit,value,solution] = bank[n-1];
    const [text,answer,steps] = alt ? second[n-1] : [problem,value,solution];
    return {text,unit,answer,steps};
  };
  const item = (r,i) => task(r.ids[i],r.forms?.[i]);
  // Decimal strings are finite fractions. Avoid rounding away a valid equivalent answer.
  function decimal(s) {
    const [whole,part='']=s.trim().split('.');
    return [BigInt(whole+part),10n**BigInt(part.length)];
  }
  function ratio(input) {
    const s=input.trim().replaceAll('−','-').replaceAll(',','.');
    if (!s || s.length>24) return null;
    const root=s.startsWith('√');
    const terms=(root?s.slice(1):s).split('/');
    if (terms.length>2 || terms.some(x=>!/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(x.trim()))) return null;
    const [a,b]=decimal(terms[0]), [c,d]=decimal(terms[1]??'1');
    if(!c || (root && a*c<0n))return null;
    return {num:a*d,den:b*c,root};
  }
  function correct(r,i) {
    const answer=ratio(r.answers[i]);
    if(!answer)return false;
    const [a,b]=decimal(String(item(r,i).answer));
    return answer.root ? a>=0n && answer.num*b*b===answer.den*a*a : answer.num*b===answer.den*a;
  }
  const points = r => r.ids.filter((n,i)=>correct(r,i)).length;
  const remaining = r => Math.max(0,Math.ceil((r.end-Date.now())/1000));
  const expired = r => Boolean(r?.end && Date.now()>=r.end);
  const time = v => [Math.floor(v/60),v%60].map(x=>String(x).padStart(2,'0')).join(':');
  const list = data => data?.runs || [];
  const active = data => list(data).find(r=>!r.done);
  function nextForm(data,n) {
    const last=list(data).find(r=>r.done && r.ids.includes(n));
    return Boolean(last && !last.forms?.[last.ids.indexOf(n)]);
  }
  function makeRun(data,kind,n,id) {
    const ids=kind==='drill'?[n]:groups[kind];
    const start=Date.now();
    return {id,kind,ids:[...ids],forms:ids.map(skill=>nextForm(data,skill)),
      answers:ids.map(()=>''),position:0,start,end:kind==='exam'?start+20*60000:0,done:0};
  }
  function validImage(src) {
    return typeof src==='string' && src.length<1500000 &&
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(src);
  }
  function photoFits(data,id,src) {
    // database.js limits a record to 30M JSON characters. Leave space for a text answer and the lock.
    const replies={...data.replies,[id]:{...data.replies?.[id],photo:src}};
    return JSON.stringify({...data,replies}).length<=29950000;
  }
  async function readPhoto(file) {
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>1100000)
      throw new Error('Выберите файл JPG, PNG или WebP размером до 1,1 МБ.');
    const src=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onabort=reader.onerror=reject;
      reader.readAsDataURL(file);
    });
    if(!validImage(src)) throw new Error();
    const image=new Image();
    image.src=src;
    await image.decode();
    return src;
  }

  DD.register('exam', { mount(root,api) {
    const student=api.user.role==='student', teacher=api.user.role==='teacher';
    const visible=id=>api.students.some(s=>s.id===id);
    const requested=api.params?.studentId;
    let sid=teacher && visible(requested)?requested:api.studentId;
    if((!student && !teacher && api.user.role!=='parent') || !sid) {
      root.innerHTML='<p>Работы доступны ученику, его родителю и преподавателю. Решения второй части видят только ученик и преподаватель.</p>';
      return ()=>{};
    }
    const esc=api.esc, get=selector=>root.querySelector(selector);
    const read=()=>api.get(sid,{});
    const byId=id=>list(read()).find(r=>r.id===id);
    const grade=r=>(student?read():api.get('home:'+sid,{})).grades?.[r.id];
    const reply=r=>api.get('private:'+sid,{}).replies?.[r.id]||{};
    const requestedSkill=Number(api.params?.skill);
    let skill=Number.isInteger(requestedSkill) && bank[requestedSkill-1]?requestedSkill:0;
    let selected='', index=0, confirming=false, stopped=false, busy=false, locked=false;
    let warned=false, reviewed=false, needsSync=false, photoBusy=false;
    let queue=Promise.resolve();
    const edits=new Map(), baseline=new Map();
    let confirmation=null;
    const button=(action,label,value='',cls='',attrs='')=>
      '<button type="button" class="'+cls+'" data-ex="'+action+'" data-val="'+esc(value)+'" '+attrs+'>'+esc(label)+'</button>';
    const html=(selector,markup)=>{const el=!stopped && get(selector); if(el) el.innerHTML=markup;};
    const say=(selector,text)=>{const el=!stopped && get(selector); if(el) el.textContent=text;};
    const error=msg=>say('[data-error]',msg);
    const status=msg=>say('[data-status]',msg);
    const retry=()=>button('retry','Повторить сохранение','','quiet');
    const conflict=()=>[...edits.values()].find(e=>e.remote!==undefined);
    function showSaveState() {
      const failed=[...edits.values()].some(e=>e.failed);
      status(failed?'Есть несохранённые ответы':edits.size?'Сохраняем…':'Сохранено');
      const diff=conflict();
      if(diff) {
        const what=diff.key==='photo'?'Фото':diff.key==='text'?'Решение':'Ответ № '+(diff.key+1);
        html('[data-save]',what+' уже изменили в другой вкладке. '+
          button('acceptRemote','Взять из другой вкладки','','quiet')+
          button('keepLocal','Сохранить мой вариант'));
        return;
      }
      html('[data-save]',failed?'Ответ остался в поле. Сохраните его перед переходом. '+retry():'');
    }
    function changedElsewhere(change,fresh) {
      if(fresh===baseline.get(change.key) || fresh===change.value)return false;
      change.remote=fresh;
      return true;
    }
    async function resolveEdit(useLocal) {
      const change=conflict();
      if(!change)return;
      const {key,remote}=change;
      baseline.set(key,remote);
      edits.delete(key);
      if(useLocal) {
        delete change.remote;
        schedule(change);
        await queue;
      } else if(key==='photo')html('[data-preview]',preview(remote,true));
      else {
        const field=get(key==='text'?'[data-text]':'[data-answer]');
        if(field)field.value=remote;
      }
      if(!edits.size)draw(true);
      else showSaveState();
    }

    // Each field has its own retry buffer. A newer edit supersedes a queued value for that field.
    function schedule(change) {
      const {key,id,value,at}=change;
      change.failed=false;
      edits.set(key,change);
      showSaveState();
      queue=queue.then(async ()=>{
        if(edits.get(key)!==change)return;
        try {
          if(key==='text' || key==='photo') {
            await api.update('private:'+sid,old=>{
              const prior=old?.replies?.[id];
              if(prior?.locked || at>=change.end) throw Error();
              if(changedElsewhere(change,prior?.[key]||''))return old||{};
              return {...old,replies:{...old?.replies,[id]:{...prior,[key]:value}}};
            });
          } else {
            await api.update(sid,old=>{
              const r=active(old);
              if(r?.id!==id || (r.end && at>=r.end)) throw Error();
              if(changedElsewhere(change,r.answers[key]))return old;
              r.answers[key]=value;
              return old;
            });
          }
          if(change.remote!==undefined)change.failed=true;
          else {
            baseline.set(key,value);
            if(edits.get(key)===change)edits.delete(key);
          }
        } catch { change.failed=true; }
        if(!stopped)showSaveState();
      });
    }
    function updateMarker(i,value) {
      const btn=get('[data-index="'+i+'"]');
      if(!btn)return;
      const state=marker(i,value);
      btn.className=state.cls;
      btn.setAttribute('aria-label',state.label);
      btn.textContent=state.text;
    }
    function edit(e) {
      const el=e.target;
      if(!student || busy || locked || !el.matches('[data-answer],[data-text]'))return;
      const r=byId(selected);
      if(!r || r.done || expired(r)) { tick(); return; }
      const key=el.matches('[data-text]')?'text':Number(el.dataset.answer);
      const value=el.value.slice(0,key==='text'?2500:24);
      schedule({key,id:r.id,end:r.end,at:Date.now(),value});
      if(key==='text') updateMarker(r.ids.length,!!value.trim() || Boolean(reply(r).photo));
      else updateMarker(key,value);
    }
    async function attach(input) {
      const r=byId(selected), file=input.files[0];
      if(!student || !file || photoBusy || busy || !r || r.done || r.kind!=='exam' || expired(r))return;
      photoBusy=true;
      error('');
      input.value='';
      say('[data-photo-status]','Открываем фото…');
      try {
        const src=await readPhoto(file);
        if(stopped || selected!==r.id || expired(r) || byId(r.id)?.done)return;
        if(!photoFits(api.get('private:'+sid,{}),r.id,src)) {
          status('Новое фото не прикреплено');
          error('В хранилище работ мало места. Выберите файл меньшего размера или запишите решение текстом.');
          return;
        }
        schedule({key:'photo',id:r.id,end:r.end,at:Date.now(),value:src});
        html('[data-preview]',preview(src,true));
        updateMarker(r.ids.length,true);
        await queue;
      } catch {
        status('Фото не прикреплено');
        error('Не удалось открыть фото. Выберите JPG, PNG или WebP до 1,1 МБ. Можно записать решение текстом.');
      } finally {
        photoBusy=false;
        say('[data-photo-status]','');
      }
    }
    async function start(kind) {
      const id=api.uid();
      const data=await api.update(sid,old=>{
        if(active(old))return old;
        return {...old,runs:[makeRun(old,kind,skill,id),...list(old)]};
      });
      const r=active(data);
      selected=r.id;
      index=r.position||0;
      warned=false;
      locked=false;
    }
    async function finish(r,automatic) {
      const at=Date.now();
      const verify=!automatic && !expired(r);
      const changes=[[sid,old=>{
        const current=active(old);
        if(current?.id===r.id) {
          if(verify && current.answers.some((v,i)=>v!==confirmation?.answers[i]))throw Error('changed');
          current.done=Math.min(at,current.end||Infinity);
          current.auto=automatic || expired(current);
          if(edits.size)current.unsaved=[...edits.keys()].map(String);
        }
        return old;
      }]];
      // Freeze text and the image in the same commit as the short answers.
      if(r.kind==='exam')changes.push(['private:'+sid,old=>{
        const p=old?.replies?.[r.id]||{};
        if(verify && ((p.text||'')!==confirmation?.text || (p.photo||'')!==confirmation?.photo))throw Error('changed');
        return {...old,replies:{...old?.replies,[r.id]:{...p,locked:true}}};
      }]);
      await api.batch(changes);
      edits.clear();
      locked=false;
      confirming=false;
    }
    async function score(r) {
      const field=get('[data-score]');
      if(!r?.done || r.kind!=='exam' || !/^[0-3]$/.test(field.value)) {
        error('Выберите оценку от 0 до 3 баллов.');
        field.focus();
        return false;
      }
      const g={score:Number(field.value),comment:get('[data-comment]').value.trim().slice(0,600),at:Date.now()};
      // Only the teacher can write the canonical record. The student reads a separate published copy.
      const publish=old=>({...old,grades:{...old?.grades,[r.id]:g}});
      await api.batch([['home:'+sid,old=>{
        if(old?.grades?.[r.id])throw Error('graded');
        return publish(old);
      }],[sid,publish]]);
      reviewed=false;
      return true;
    }

    // Recover after an interrupted series of api.result calls. Event IDs never include answers.
    let syncVersion=0;
    async function syncResults() {
      if(!student && !teacher)return;
      const owner=sid, version=++syncVersion;
      let failed=false;
      try {
        const sent=new Set(api.results().filter(e=>e.studentId===owner && (!e.module || e.module==='exam')).map(e=>e.id));
        const history=list(api.get(owner,{})).filter(r=>r.done).reverse();
        const grades=teacher?api.get('home:'+owner,{}).grades:{};
        for(const r of history) {
          if(stopped)return;
          if(student) {
            for(const [i,n] of r.ids.entries()) {
              const id='exam-'+r.id+'-'+i;
              if(!sent.has(id)) await api.result({id,studentId:owner,skill:n,correct:correct(r,i),
                label:heading(n),detail:prompts[n-1],points:+correct(r,i)});
            }
          } else {
            const id='exam-'+r.id+'-written', g=grades?.[r.id];
            if(g && !sent.has(id)) await api.result({id,studentId:owner,skill:3,correct:g.score===3,
              label:'Санки и сила трения',detail:'Сложите проекции сил и найдите путь при постоянном ускорении.',points:g.score});
          }
        }
      } catch { failed=true; }
      if(stopped || version!==syncVersion || owner!==sid)return;
      needsSync=failed;
      syncNotice();
    }
    function syncNotice() {
      if(needsSync)error('Работа сохранена. Не все результаты попали на карту навыков.');
      html('[data-sync]',needsSync?button('sync','Повторить передачу'):'');
    }


    function history(data) {
      const rows=list(data).filter(r=>r.done);
      return '<section class="ex-block"><h3>Сданные работы</h3>'+(rows.length?rows.map(r=>{
        const g=r.kind==='exam'?grade(r):null;
        const label=r.kind==='drill'?heading(r.ids[0]):names[r.kind];
        const state=g?'Часть 2 · '+esc(g.score)+'/3':r.kind==='exam'?'На проверке':'';
        return `<div class="ex-history">
          <div><strong>${label}</strong><br><small>${esc(new Date(r.done).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}))}</small></div>
          <span>${points(r)} из ${r.ids.length}</span><span>${state}</span>${button('open','Открыть',r.id,'quiet','aria-label="Открыть работу '+label+'"')}
        </div>`;
      }).join(''):'<p class="muted">Сданных работ пока нет.</p>')+'</section>';
    }
    function teacherPicker() {
      const options=api.students.map(s=>{
        const grades=api.get('home:'+s.id,{}).grades;
        const pending=list(api.get(s.id,{})).filter(r=>r.done && r.kind==='exam' && !grades?.[r.id]).length;
        return '<option value="'+esc(s.id)+'" '+(sid===s.id?'selected':'')+'>'+esc(s.name)+(pending?' · проверить: '+pending:'')+'</option>';
      });
      return '<label class="ex-select">Ученик<select data-student>'+options.join('')+'</select></label>';
    }
    function guide(n,form) {
      const sample=task(n,!form);
      return `<details class="ex-guide"><summary>Разобрать по шагам</summary>
        <p>${sample.text}</p><ol><li>${prompts[n-1]}</li><li>${sample.steps}</li>
        <li>Запишите число в указанных единицах (${sample.unit}).</li></ol></details>`;
    }
    function home(data) {
      const rows=list(data).filter(r=>r.done);
      const cells=bank.map((q,i)=>{
        const n=i+1, last=rows.find(r=>r.ids.includes(n));
        const [cls,mark,status]=!last?['','·','Ещё не решал']:
          correct(last,last.ids.indexOf(n))?['ex-ok','✓','Верно']:['ex-bad','×','Повторить'];
        const label=heading(n)+'. '+status;
        return button('pick',n+' '+mark,n,cls,'aria-pressed="'+(skill===n)+'" aria-label="'+label+'" title="'+label+'"');
      }).join('');
      const choice=skill?`<h4 tabindex="-1" data-focus>${heading(skill)}</h4><p>${prompts[skill-1]}</p>
        ${guide(skill,nextForm(data,skill))}
        <div class="row">${button('drill','Решить № '+skill,'','primary')}${button('study','К материалам',skill,'quiet')}</div>`
        :'<h4>Выберите номер</h4><p class="muted">Появится тема, пример с разбором и задача для самостоятельного решения.</p>';
      return `<div class="ex-intro">
        <div><p class="eyebrow">Без ограничения времени</p><h3>С чего начать</h3>
          <p>Проверьте механику, тепловые явления, электричество и оптику. После пяти ответов получите личный план.</p>
          ${button('test','Диагностика · 5 задач','','primary')}</div>
        <div><p class="eyebrow">С таймером</p><h3>Проверка на время</h3>
          <p>10 коротких ответов и одно решение с проверкой преподавателя. Отсчёт начнётся сразу и продолжится, если закрыть страницу.</p>
          ${button('exam','Пробник · 20 минут')}</div></div>
        <section class="ex-block"><h3>Учебные номера по физике</h3>
        <p class="muted">Авторские задачи и нумерация для занятий. Последний ответ по каждому номеру отмечен в таблице.</p>
        <div class="ex-training"><div><div class="ex-map">${cells}</div>
          <p class="ex-legend"><span class="ex-ok">✓ Верно</span> <span class="ex-bad">× Повторить</span> <span>· Ещё не решал</span></p></div>
          <div class="ex-choice">${choice}</div></div></section>${history(data)}`;
    }
    function marker(i,value) {
      const writtenPart=typeof value==='boolean';
      const filled=writtenPart?value:Boolean(value.trim());
      const bad=filled && !writtenPart && !ratio(value);
      const name=writtenPart?'Часть 2':'Задание '+(i+1);
      return {text:(writtenPart?name:String(i+1))+(bad?' !':filled?' ✓':''),
        label:name+', '+(bad?'проверьте формат':filled?'ответ введён':'без ответа'),
        cls:(writtenPart?'ex-wide ':'')+(bad?'ex-bad':filled?'ex-filled':'')};
    }
    function preview(src,editable) {
      if(!validImage(src))return '';
      return `<figure class="ex-figure"><img class="ex-photo" src="${esc(src)}" alt="Фотография решения второй части">
        ${editable?button('clear','Убрать фото','','quiet'):''}</figure>`;
    }
    function partTwo(p) {
      return `<h3 tabindex="-1" data-focus>Часть 2 · Развёрнутое решение</h3><p class="ex-problem">${written}</p>
        <label>Ход решения<textarea data-text maxlength="2500" rows="6" placeholder="Запишите формулы, вычисления и ответ">${esc(p.text||'')}</textarea></label>
        <label>Добавить или заменить фото<input type="file" data-file accept="image/jpeg,image/png,image/webp"></label>
        <p class="muted">JPG, PNG или WebP до 1,1 МБ. Фото и текст видны только вам и преподавателю.</p>
        <span role="status" data-photo-status></span><div data-preview>${preview(p.photo,true)}</div>`;
    }
    function shortAnswer(r) {
      const n=r.ids[index], q=item(r,index);
      const titleText=r.kind==='drill'?heading(n):'Задание '+(index+1)+' · '+title(n);
      const keys=[['−','Минус'],[',','Десятичная запятая'],['/','Дробь'],['√','Квадратный корень'],['⌫','Стереть символ']];
      return `<h3 tabindex="-1" data-focus>${titleText}</h3><p class="ex-problem">${q.text}</p>
        <label>Ответ, ${q.unit}<input type="text" data-answer="${index}" inputmode="decimal" maxlength="24"
          autocomplete="off" aria-describedby="ex-format" value="${esc(r.answers[index])}"></label>
        <div class="ex-pad">${keys.map(([key,label])=>button('key',key,key,'quiet','aria-label="'+label+'"')).join('')}</div>
        <p id="ex-format" class="muted">Введите число без единиц, например 1,5 или 3/2. Знак √ перед числом или дробью берёт корень из всего ответа.</p>
        ${r.kind==='drill'?guide(n,r.forms?.[index]):''}`;
    }
    function attempt(r) {
      const count=r.ids.length, paper=r.kind==='exam', p=paper?reply(r):{};
      if(!edits.size) {
        baseline.clear();
        r.answers.forEach((v,i)=>baseline.set(i,v));
        baseline.set('photo',p.photo||'');
        baseline.set('text',p.text||'');
      }
      confirmation=confirming?{answers:[...r.answers],text:p.text||'',photo:p.photo||''}:null;
      const writtenReady=Boolean(p.text?.trim()||p.photo);
      const all=paper?[...r.answers,writtenReady]:r.answers;
      const grid=all.map((value,i)=>{
        const state=marker(i,value);
        const attrs='data-index="'+i+'" aria-label="'+state.label+'" '+(index===i?'aria-current="step"':'');
        return button('jump',state.text,i,state.cls,attrs);
      }).join('');
      const gaps=r.answers.flatMap((v,i)=>!ratio(v)?
        [button('jump','№ '+(i+1)+(v.trim()?' · формат':' · пропуск'),i,'quiet')]:[]);
      if(paper && !writtenReady)gaps.push(button('jump','Часть 2 · нет решения',count,'quiet'));
      const confirmPanel=`<div class="ex-confirm"><h4 tabindex="-1" data-focus>Сдать работу?</h4>
        ${gaps.length?'<p>Пропущено: '+all.filter(v=>typeof v==='boolean'?!v:!v.trim()).length+'. Пропуски и ответы с неверной записью не принесут баллов.</p><div class="row">'+gaps.join('')+'</div>':'<p>Все ответы заполнены.</p>'}
        <p>После сдачи ответы изменить нельзя.</p><div class="row">${button('cancel','Вернуться')+button('finish','Сдать работу','','primary')}</div></div>`;
      const actions=(index?button('jump','Назад',index-1,'quiet'):'')+
        (index+1<all.length?button('jump',index+1===count?'К части 2':'Далее',index+1,'primary'):'');
      return `<div class="ex-attempt">
        <aside class="ex-rail"><div class="row"><strong>${names[r.kind]}</strong>
          ${paper?'<time data-time aria-label="Осталось времени">'+time(remaining(r))+'</time>':''}</div>
          <div role="status" data-status>Сохранено</div>
          <div class="ex-grid" role="group" aria-label="Бланк ответов">${grid}</div>
          <p class="ex-legend">✓ Ответ введён · ! Проверьте формат</p>
          ${confirming?'':button('finishAsk','Завершить','',index+1===all.length?'primary':'quiet')}
        </aside>
        <div class="ex-task">${confirming?confirmPanel:
          (index===count?partTwo(p):shortAnswer(r))+'<div class="row">'+actions+'</div>'}</div>
        </div>`;
    }


    function marking(r,g) {
      const p=student||teacher?reply(r):null;
      const response=p?'<pre>'+esc(p.text||'Нет текстового ответа.')+'</pre>'+preview(p.photo,false):'';
      const feedback=g?`<div class="ex-feedback"><h4>Оценка преподавателя · ${esc(g.score)} из 3</h4>
        <pre>${esc(g.comment||'Без комментария.')}</pre>
        <p>Проверка решения: F = 24 − 6 = 18 Н, a = 18/6 = 3 м/с², s = at²/2 = 24 м.</p></div>`
        :teacher?`<div class="ex-feedback"><h4>Проверка по критериям</h4>
          <ol><li>Равнодействующая вдоль оси: 24 − 6 = 18 Н.</li><li>Ускорение: 18/6 = 3 м/с².</li><li>Путь: 3 · 4²/2 = 24 м.</li></ol>
          <label>По одному баллу за каждый верный шаг<select data-score>
            <option value="">Выбрать балл</option>${[0,1,2,3].map(s=>'<option>'+s+'</option>').join('')}</select></label>
          <label>Комментарий для ученика и родителя<textarea data-comment rows="3" maxlength="600"></textarea></label>
          ${button('score','Опубликовать оценку','','primary')}</div>`
        :'<p class="muted">На проверке. Здесь появятся баллы и комментарий преподавателя.</p>';
      return `<section class="ex-block"><h3>Часть 2</h3><p>${written}</p>${response}${feedback}</section>`;
    }
    function plan(r,g) {
      const errors=new Set(r.ids.filter((n,i)=>!correct(r,i)));
      if(g && g.score<3)errors.add(3);
      const rows=list(read()).filter(x=>x.done);
      const latest=n=>rows.find(x=>x.ids.includes(n));
      const mastered=n=>{
        const last=latest(n);
        return last && last.done>Math.max(r.done,n===3?g?.at||0:0) && correct(last,last.ids.indexOf(n));
      };
      const newSkill=bank.findIndex((q,i)=>!latest(i+1))+1;
      const next=errors.size?[...errors]:[newSkill||r.ids.at(-1)%25+1];
      const lead=errors.size?'Сначала повторите правило, затем решите задачу с другими числами.':
        'Короткие ответы верны. Можно перейти к следующей теме.';
      return `<section class="ex-block"><h3>Личный план</h3><p>${lead}</p>
        ${next.map(n=>`<div class="ex-plan"><div><strong>${heading(n)}</strong>
          ${errors.has(n)&&mastered(n)?'<span class="ex-ok"> · Исправлено</span>':''}<p>${prompts[n-1]}</p></div>
          <div class="row">${button('study','Повторить',n,'quiet')+ (student?button('again','Решить № '+n,n):'')}</div>
          </div>`).join('')}<div>${button('map','Карта навыков','','quiet')}</div></section>`;
    }
    function report(r) {
      const paper=r.kind==='exam', g=paper?grade(r):null;
      const summary=paper?(g?'Всего · '+(points(r)+Number(g.score))+' из '+(r.ids.length+3):'Часть 2 · На проверке'):'';
      const sorted=r.ids.map((n,i)=>({n,i,ok:correct(r,i)})).sort((a,b)=>Number(a.ok)-Number(b.ok));
      return `<div>${button('back','К работам','','quiet')}</div><div class="ex-score">
        <div><h3 tabindex="-1" data-focus>${names[r.kind]}</h3>
          ${r.auto?'<p>Время вышло. Работа сдана автоматически.</p>':''}
          ${r.unsaved?.length?'<p class="ex-bad">Часть изменений не сохранилась до сдачи. Проверены последние сохранённые ответы.</p>':''}
          <p>${summary}</p></div>
        <div><span>Короткие ответы</span><strong>${points(r)} из ${r.ids.length}</strong></div></div>
        ${paper?marking(r,g):''}
        <section class="ex-block"><h3>Разбор ответов</h3>
        ${sorted.map(({n,i,ok})=>{
          const q=item(r,i), v=r.answers[i].trim();
          const result=ok?'Верно':!v?'Пропуск':!ratio(v)?'Ошибка записи':'Ошибка';
          return `<details class="ex-review" ${ok?'':'open'}>
            <summary><span class="${ok?'ex-ok':'ex-bad'}">${result}</span> · ${heading(n)}</summary>
            <p>${q.text}</p><p>В бланке${paper||r.kind==='test'?' под № '+(i+1):''} указано: ${v?esc(v)+' '+q.unit:'нет ответа'}.</p>
            <p><strong>Как решить</strong> · ${q.steps}</p></details>`;
        }).join('')}</section>${plan(r,g)}`;
    }


    let deadline=0, openId='';
    function draw(focus=false) {
      if(stopped)return;
      const data=read(), current=student && active(data);
      if(current && current.id!==selected) {
        selected=current.id;
        index=current.position||0;
        confirming=false;
        warned=false;
      }
      const r=list(data).find(x=>x.id===selected);
      deadline=current?.end||0;
      openId=current?.id||'';
      locked=expired(current);
      const view=locked?'<p role="status">Время вышло. Сдаём сохранённые ответы…</p>':
        current?attempt(current):r?.done?report(r):student?home(data):history(data);
      root.innerHTML=`<div class="ex-shell">
        <div role="alert" data-error tabindex="-1"></div><div data-save role="alert"></div>
        <div data-sync role="status"></div>
        <div data-remote role="status"></div><div data-announce class="ex-sr" role="status"></div>
        <fieldset data-body>${teacher?teacherPicker():''}${view}</fieldset></div>`;
      syncNotice();
      if(focus)get('[data-focus]')?.focus();
    }
    function insert(key) {
      const el=get('[data-answer]');
      if(!el || !student || locked || busy || !['−',',','/','√','⌫'].includes(key))return;
      const a=el.selectionStart, b=el.selectionEnd;
      const from=key==='⌫' && a===b?Math.max(0,a-1):a;
      if(el.value.length-(b-from)>=24 && key!=='⌫')return;
      el.setRangeText(key==='⌫'?'':key,from,b,'end');
      el.focus();
      edit({target:el});
    }
    async function move(r,i) {
      if(!Number.isInteger(i) || i<0 || i>=r.ids.length+(r.kind==='exam'?1:0))return;
      await api.update(sid,old=>{
        const a=active(old);
        if(a?.id!==r.id || expired(a))throw Error();
        a.position=i;
        return old;
      });
      index=i;
      confirming=false;
    }
    function tick() {
      if(stopped || !deadline || locked)return;
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      say('[data-time]',time(left));
      if(left<=60 && left>0 && !warned) {
        warned=true;
        say('[data-announce]','Осталась последняя минута.');
      }
      if(!left && !busy) {
        draw();
        if(locked)act('expire');
      }
    }
    async function act(action,value) {
      if(stopped || busy)return;
      if(action==='key')return insert(value);
      const auto=action==='expire';
      let closing=auto;
      if(locked && !auto)return;
      if(photoBusy && !auto) { error('Фото ещё открывается. Дождитесь предпросмотра.'); return; }
      busy=true;
      const body=get('[data-body]');
      if(body)body.disabled=true;
      error('');
      try {
        await queue;
        if(action==='keepLocal' || action==='acceptRemote') {
          if(!expired(byId(selected)))await resolveEdit(action==='keepLocal');
          return;
        }
        if(action==='clear' && student) {
          const r=byId(selected);
          if(!r || r.done || r.kind!=='exam' || expired(r))return;
          // Discard just an unsaved attachment. A saved photo stays until removal commits.
          edits.delete('photo');
          if(reply(r).photo) {
            schedule({key:'photo',id:r.id,end:r.end,at:Date.now(),value:''});
            await queue;
          }
          const saved=reply(r);
          html('[data-preview]',preview(saved.photo,true));
          updateMarker(r.ids.length,Boolean(saved.photo || get('[data-text]')?.value.trim() || saved.text?.trim()));
          showSaveState();
          if(!edits.size)draw();
          return;
        }
        if(action==='retry' || auto) {
          const pendingPhoto=edits.has('photo');
          for(const change of [...edits.values()])if(change.remote===undefined)schedule(change);
          await queue;
          if(!auto && pendingPhoto && !edits.size)draw();
        }
        if(action==='retry' || (edits.size && !auto)) { showSaveState(); return; }
        if(stopped && !auto)return;
        const r=byId(selected);
        if(student && r && !r.done && expired(r)) {
          closing=true;
          if(!locked)draw();
          await finish(r,true);
          await syncResults();
        } else if(action==='study') {
          return api.go('study',{skill:Number(value)});
        } else if(action==='map') {
          return api.go('skills',{studentId:sid});
        } else if(action==='sync') {
          await syncResults();
          return;
        } else if(action==='switch' && teacher && visible(value)) {
          sid=value;
          reviewed=false;
          selected='';
          await syncResults();
        } else if(action==='score' && teacher) {
          if(!await score(r))return;
          await syncResults();
        } else if(action==='open') {
          selected=value;
        } else if(action==='back') {
          selected='';
          reviewed=false;
        } else if(student) {
          if((action==='pick'||action==='again') && Number.isInteger(+value) && bank[+value-1]) {
            skill=+value;
            selected='';
            if(action==='again')await start('drill');
          }
          if(Object.hasOwn(names,action) && (action!=='drill'||skill))await start(action);
          if(action==='jump' && r && !r.done)await move(r,Number(value));
          if(action==='finishAsk')confirming=true;
          if(action==='cancel')confirming=false;
          if(action==='finish' && confirming && r && !r.done) {
            closing=true;
            await finish(r,false);
            await syncResults();
          }
        }
        draw(true);
      } catch(e) {
        if(stopped)return;
        if(locked)html('[data-error]','Время вышло. Сдать работу не удалось. '+button('expire','Повторить сдачу'));
        else if(e.message==='changed') {
          confirming=false;
          draw();
          error('Ответы изменились в другой вкладке. Проверьте бланк перед повторной сдачей.');
        } else if(e.message==='graded') {
          draw();
          error('Оценка уже опубликована в другой вкладке. Показан сохранённый результат.');
        } else {
          error('Изменения не сохранены. Проверьте данные и повторите действие.');
        }
        get('[data-error]')?.focus();
      } finally {
        if(body)body.disabled=false;
        busy=false;
        // A slow navigation commit may return after the deadline and render an already locked sheet.
        if(deadline && deadline<=Date.now()) {
          if(!locked)tick();
          else if(!closing)act('expire');
        }
      }
    }
    function clicked(e) {
      const b=e.target.closest('[data-ex]');
      if(b)act(b.dataset.ex,b.dataset.val);
    }
    function changed(e) {
      if(e.target.matches('[data-student]'))act('switch',e.target.value);
      if(e.target.matches('[data-file]'))attach(e.target);
      if(e.target.matches('[data-score]'))reviewed=true;
    }
    function typed(e) {
      if(teacher && e.target.matches('[data-comment]'))reviewed=true;
      else edit(e);
    }
    function remote() {
      if(stopped || busy || locked)return;
      if(openId) {
        const r=byId(openId);
        if(r?.done) {
          edits.clear();
          confirming=false;
          draw();
          say('[data-remote]','Работа сдана в другой вкладке.');
          return;
        }
        // Preserve cursor, text and selection until the learner chooses to refresh.
        html('[data-remote]','В другой вкладке есть изменения. '+button('refresh','Обновить бланк','','quiet'));
      } else if(reviewed) {
        say('[data-remote]','В другой вкладке есть изменения. Черновик комментария оставлен на экране.');
      } else draw();
    }
    draw();
    root.addEventListener('click',clicked);
    root.addEventListener('change',changed);
    root.addEventListener('input',typed);
    const off=api.watch(remote);
    const timer=setInterval(tick,500);
    if(locked)act('expire');
    else {
      tick();
      syncResults();
    }
    return ()=>{
      stopped=true;
      off();
      clearInterval(timer);
      root.removeEventListener('click',clicked);
      root.removeEventListener('change',changed);
      root.removeEventListener('input',typed);
    };
  }});
})();
