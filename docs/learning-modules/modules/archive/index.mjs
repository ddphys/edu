const modes = ['Записи отскоков', 'Падение на Луне', 'Полевые опыты']
const heights = [6, 8, 2, 1]

export function decimal(value) {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw)) return null
  const number = Number(raw.replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

export function peaks(height, count) {
  if (!Number.isFinite(height) || height < 0 || !Number.isInteger(count) || count < 0)
    throw new RangeError('Высота должна быть неотрицательной, а число отскоков — целым и неотрицательным.')
  return [height * 0.75 ** count, Math.max(0, height - count)]
}

export function times(distance) {
  if (!Number.isFinite(distance) || distance < 0) throw new RangeError('Неверное расстояние.')
  return [2 * Math.sqrt(distance / 5), 2 * distance / 5]
}

export function start(mode = 0) {
  if (![0, 1, 2].includes(mode)) throw new RangeError('Неизвестная задача.')
  return {mode, stage: ['release', 'experiment', 'speed'][mode], height: 6, heavy: false, note: ''}
}

function numbers(input, expected, hints) {
  const values = expected.map((_, i) => decimal(input['n' + i]))
  if (values.includes(null)) return 'Введи в каждое поле неотрицательное число. Дробную часть отдели точкой или запятой.'
  const miss = expected.findIndex((value, i) => value !== values[i])
  return miss < 0 ? '' : hints[miss]
}

export function step(state, input = {}) {
  const {mode, stage, height} = state
  const {choice, action = 'check'} = input
  const fail = error => ({state, error})
  const next = (stage, note = '', extra = {}) => ({state: {...state, stage, note, ...extra}})
  const pick = () => fail('Сначала выбери один вариант.')
  if (action === 'reset') return {state: start(mode)}
  if (action === 'height' && ['predict','compare'].includes(stage) && heights.includes(input.height))
    return next('predict', '', {height: input.height})
  if (action === 'switch' && mode === 2) return next(['speed','quarter'].includes(stage) ? 'throw' : 'speed')
  if (action !== 'check') return fail('Сейчас это действие недоступно.')
  switch (stage) {
    case 'release':
      return next('tie')
    case 'tie':
      if (!choice) return pick()
      if (choice !== 'both') return fail('На обеих записях высота уменьшилась на 1 м и составила 3/4 начальной. Можно ли исключить одно из правил?')
      return next('splice2', 'Подходят оба правила. Нашлась подпись к записи A. На ней отношение скоростей постоянно. На записи B пол вымышленный.')
    case 'splice2':
    case 'splice3': {
      const second = stage === 'splice2'
      const [a] = peaks(4, second ? 2 : 3)
      if (!choice) return pick()
      if (choice !== String(a)) return fail(second
        ? 'Так мяч A снова теряет 1 м. Но он каждый раз сохраняет одну и ту же долю высоты. Сколько будет 3/4 от 3 м?'
        : 'Мяч A сохраняет 3/4 предыдущей высоты. Мяч B теряет 1 м от своих 2 м.')
      return second
        ? next('splice3', 'Мяч A поднялся на 3/4 от 3 м. Мяч B потерял 1 м. Теперь высоты отличаются на 0,25 м.')
        : next('predict', 'Записи восстановлены. Мяч A снова сохранил 3/4 высоты, а мяч B отскочил на 1 м вместо 2 м.')
    }
    case 'predict': {
      const error = numbers(input, peaks(height, 1), [
        'Проверь A. Отношение скоростей e постоянно. Высота пропорциональна квадрату скорости, поэтому отношение высот e² всегда равно 3/4.',
        'Проверь B. Вычти 1 м из новой начальной высоты. При нулевом результате мяч не отскочит.'
      ])
      return error ? fail(error) : next('compare', 'Оба прогноза совпали с новой записью.')
    }
    case 'experiment':
      if (choice === 'mass' && !state.heavy) return next('experiment', 'Тяжёлый камень тоже падал 2 с. Оба правила не зависят от массы, поэтому опыт не помог их различить.', {heavy:true})
      if (choice === 'distance') return next('clock', 'При увеличении расстояния в четыре раза прогнозы расходятся. Циферблат пока закрыт.')
      return pick()
    case 'clock': {
      const error = numbers(input, times(20), [
        'Проверь падение в однородном поле тяжести. При старте из покоя путь пропорционален квадрату времени. Во сколько раз должно вырасти время, чтобы путь вырос вчетверо?',
        'Проверь вымышленное правило. При постоянной скорости на каждые 5 м уходит ещё 2 с.'
      ])
      return error ? fail(error) : next('verdict', 'Прогнозы записаны. Время падения с 20 м составило 8 с.')
    }
    case 'verdict':
      if (!choice) return pick()
      if (choice !== 'gravity') return fail('Сравни 8 с с обоими прогнозами. Какой расходится с показанием часов?')
      return next('disprove', 'На вымышленной Луне скорость постоянна. В действительности тело, свободно падающее в вакууме из состояния покоя, ускоряется. При заданном ускорении оно пройдёт 20 м за 4 с.')
    case 'disprove':
      if (!choice) return pick()
      if (choice !== 'six') return fail(choice === 'eighteen'
        ? 'По вымышленному правилу девять отрезков по 5 м займут 9 × 2 с. Такой результат подтверждает правило.'
        : 'Масса не влияет ни на один прогноз. Найди время, несовместимое со скоростью 2,5 м/с.')
      return next('solved', 'По вымышленному правилу на 45 м нужно 18 с. Время 6 с опровергает это правило и согласуется с падением в однородном поле тяжести.')
    case 'speed': {
      const error = numbers(input, [25], ['Сравни квадраты скоростей. Вырази долю высоты в процентах.'])
      if (error) return fail(error)
      if (!choice) return pick()
      if (choice !== 'square') return fail('Процент верный. Какую зависимость получим, если приравняем кинетическую энергию после удара к приросту потенциальной энергии при подъёме?')
      return next('quarter', 'При вдвое меньшей скорости мяч поднимется на четверть начальной высоты.')
    }
    case 'throw': {
      const error = numbers(input, [1, 2], [
        'Проверь время. У обоих камней начальная вертикальная скорость равна нулю, а высота и вертикальное ускорение одинаковы.',
        'Проверь дальность. Умножь горизонтальную скорость на время полёта.'
      ])
      if (error) return fail(error)
      if (!choice) return pick()
      if (choice !== 'independent') return fail('Оба отношения верны. Что определяет движение по вертикали, если действует только сила тяжести?')
      return next('landed', 'Время падения не изменится, а дальность полёта удвоится.')
    }
    default:
      return fail('Задание завершено.')
  }
}


export async function mount(root,ctx){
 let s=start()
 function show(error=''){
 const btn=(k,text)=>`<button data-action="${k}">${text}</button>`
 const options=o=>Object.entries(o).map(([k,v])=>`<button data-choice="${k}">${v}</button>`).join('')
 const need=(...names)=>names.map((v,i)=>`<label>${v} <input name="n${i}" inputmode="decimal"></label>`).join('')
 const frames=({release:0,tie:1,splice2:1,splice3:2,predict:3,compare:3})[s.stage]
 const frame=n=>`<div><b>Кадр ${n}</b>${peaks(4,n).map((v,i)=>`<p>${n<2?'Запись':'AB'[i]} · ${String(v).replace('.',',')} м <meter min="0" max="4" value="${v}"></meter></p>`).join('')}</div>`
 root.innerHTML=modes.map((m,i)=>btn(i,m)).join('')+`<h3>${modes[s.mode]}</h3><p>${s.note}</p>`+
 (s.mode===0?`<p>Сравни две записи. В первом случае скорость после удара составляет √0,75 от скорости перед ударом. Во втором вымышленный пол при каждом отскоке уменьшает высоту на 1 м. Движение вертикальное, поле тяжести однородное, сопротивления воздуха нет.</p><section>${Array.from({length:frames+1},(_,i)=>frame(i)).join('')}</section>`:'')+
 ({
 release:btn('check','Показать первый отскок'),
 tie:'Какая модель объясняет первый отскок?'+options({a:'Только постоянное отношение скоростей',b:'Только постоянная потеря высоты',both:'Обе'}),
 splice2:'На какую высоту поднялся мяч A в кадре 2?'+options({'2':'2 м','2.25':'2,25 м'}),
 splice3:'На какую высоту поднялся мяч A в кадре 3?'+options({'1.6875':'1,6875 м','1':'1 м'}),
 predict:`<label>Начальная высота <select>${heights.map(h=>`<option ${h===s.height?'selected':''}>${h}</option>`).join('')}</select> м</label>Предскажи высоту первого отскока.`+need('A (м)','B (м)')+btn('check','Сравнить'),
 compare:frameNew()+btn('1','На Луну'),
 experiment:'На вымышленной Луне камень падает с 5 м за 2 с. Сравни падение из покоя в однородном поле тяжести и движение с постоянной скоростью. Что изменишь в опыте?'+options({mass:'Удвоить массу',distance:'Взять высоту 20 м'}),
 clock:need('Время падения с 20 м под действием силы тяжести (с)','Время при постоянной скорости (с)')+btn('check','Открыть циферблат'),
 verdict:'Какое правило не подходит?'+options({gravity:'Падение в однородном поле тяжести',speed:'Постоянная скорость'}),
 disprove:'Какое время на участке 45 м опровергнет гипотезу о постоянной скорости?'+options({six:'6 с',eighteen:'18 с'}),solved:btn('2','К полевым опытам'),
 speed:'Мяч отскакивает вертикально вверх со скоростью вдвое меньше, чем перед ударом. Пренебреги сопротивлением воздуха. На какую долю начальной высоты поднимется мяч?'+need('Процент')+options({linear:'Высота пропорциональна скорости',square:'Высота пропорциональна квадрату скорости'}),
 quarter:btn('switch','Бросить горизонтально'),
 throw:'В вакууме камень бросают горизонтально с той же высоты, но с удвоенной скоростью. Раздели каждую новую величину на прежнюю.'+need('Отношение времён полёта','Отношение дальностей')+options({independent:'Движение по вертикали не зависит от горизонтальной скорости',coupled:'Вертикальная скорость удвоится'}),
 landed:btn('switch','Вернуться к отскоку')
 })[s.stage]+`<p role="status">${error}</p>`+btn('reset','Заново')
 function frameNew(){return `<p>При падении с ${s.height} м высоты отскока равны ${peaks(s.height,1).map(v=>String(v).replace('.',',')).join(' м и ')} м.</p>`}
 }
 root.onchange=e=>{if(e.target.tagName==='SELECT'){s=step(s,{action:'height',height:+e.target.value}).state;show()}}
 root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const {action,choice}=b.dataset
 if(['0','1','2'].includes(action)){s=start(+action);show();return}
 const r=step(s,{action,choice,...Object.fromEntries(Array.from(root.querySelectorAll('input'),i=>[i.name,i.value]))})
 if(r.error){root.querySelector('[role=status]').textContent=r.error;return}
 s=r.state;show()
 }
 show();return ()=>{root.onclick=root.onchange=null}
}
