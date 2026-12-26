import { typeOf } from '../../src/types/index.js'

export class Problem extends Error {
  constructor(status,message){ super(message); this.status=status }
}
export function ensure(ok,status=400,message='Проверьте данные запроса.'){
  if(!ok) throw new Problem(status,message)
}
export const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
export function id(value){
  ensure(Number.isSafeInteger(value) && value>0)
  return value
}
export function line(s,limit,field){
  ensure(typeof s==='string' && s.trim() && s.trim().length<=limit,400,field+' · от 1 до '+limit+' знаков.')
  return s.trim()
}
const numeric = n => Number.isFinite(n) && Math.abs(n) <= 1e12
function key(t){
  ensure(obj(t) && numeric(t.answer),400,'Укажите числовой ответ.')
  // The learner can omit the leading zero but cannot enter an exponent.
  const [mantissa,places]=Math.abs(t.answer).toString().split('e-')
  if(places){
    const length=Number(places)+mantissa.replace('.','').length+Number(t.answer<0)
    ensure(length<=128,400,'Ответ не помещается в поле из 128 знаков. Измените единицы измерения.')
  }
  const tolerance=t.tolerance??0
  ensure(numeric(tolerance) && tolerance>=0,400,'Проверьте допуск.')
  return {answer:t.answer,tolerance}
}
export function cleanTask(t){
  ensure(obj(t) && (t.type==='number'||t.type==='choice'),400,'Укажите тип задачи.')
  const {type,level}=t
  const title=line(t.title,120,'Название'),text=line(t.text,4000,'Условие'),topic=line(t.topic,80,'Тема')
  ensure(Number.isInteger(level) && level>=1 && level<=5,400,'Укажите сложность от 1 до 5.')
  const hints=t.hints??[]
  ensure(Array.isArray(hints) && hints.length<=6,400,'Не более шести подсказок.')
  const task={type,level,title,text,topic,hints:hints.map(x=>line(x,500,'Подсказка')),solution:line(t.solution,4000,'Решение')}
  if(type==='choice'){
    ensure(Array.isArray(t.options) && t.options.length>=2 && t.options.length<=8,400,'Укажите от 2 до 8 вариантов.')
    task.options=t.options.map(s=>line(s,500,'Вариант'))
    ensure(new Set(task.options).size===task.options.length,400,'Варианты должны различаться.')
    ensure(t.multiple==null||typeof t.multiple==='boolean')
    task.multiple=t.multiple??false
    ensure(Array.isArray(t.correct)&&t.correct.length>0&&t.correct.length<=task.options.length,400,'Отметьте верные варианты.')
    task.correct=[...t.correct].sort((a,b)=>a-b)
  }else if(t.parts!=null){
    ensure(Array.isArray(t.parts)&&t.parts.length>0&&t.parts.length<=6,400,'Допустимо от 1 до 6 полей ответа.')
    task.parts=t.parts.map(p=>({...key(p),label:line(p.label,120,'Подпись поля')}))
  }else Object.assign(task,key(t))
  typeOf(task).validate(task,(_,message)=>ensure(false,400,message))
  return task
}
export function split(task){
  const {title,text,type,level,topic,hints,solution}=task
  const {pub,priv}=typeOf(task).split(task)
  return [{title,text,type,level,topic,...pub,hintCount:hints.length},{...priv,hints,solution}]
}
export function full(row){
  const p=JSON.parse(row.public),k=JSON.parse(row.private)
  const {hintCount,...fields}=p
  return {...fields,...typeOf(p).merge(p,k),hints:k.hints,solution:k.solution}
}
export function checkInput(t,input){
  ensure(Array.isArray(input))
  if(t.type==='number'){
    ensure(input.length===(t.parts?.length??1) && input.every(s=>typeof s==='string'&&s.length<=128))
  }else{
    ensure(input.length<=t.options.length && input.every(i=>Number.isInteger(i)&&i>=0&&i<t.options.length))
    ensure(input.length===new Set(input).size)
  }
}
export function canonical(v){
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
  if(obj(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
  return JSON.stringify(v)
}
