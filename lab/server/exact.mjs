import {parseNumber,normalizeState,calcXp,cooldownAfter} from '../../src/lib.js'
import {getParts} from '../../src/types/number/index.js'

// Compare published decimal values in a common integer scale.
// Scientific notation is accepted only for keys serialized from JS numbers.
function decimal(input) {
  const normalized=String(input).replace(/\s/g,'').replace(/[‐-―−﹘﹣－]/g,'-').replace(/[,，]/g,'.')
  const [mantissa,e='0']=normalized.split('e')
  const [before,after='']=mantissa.split('.')
  return {value:BigInt(before+after),scale:after.length-Number(e)}
}
export function withinTolerance(raw,key,tolerance=0){
  if(!Number.isFinite(parseNumber(raw)))return false
  const decimals=[decimal(raw),decimal(key),decimal(tolerance)]
  const scale=Math.max(...decimals.map(d=>d.scale))
  const [value,wanted,delta]=decimals.map(d=>d.value*10n**BigInt(scale-d.scale))
  return value>=wanted-delta&&value<=wanted+delta
}
export function gradeNumber(course,task,state,input,now){
  const s=normalizeState(state)
  if(s.status!=='pending')return {kind:'noop',state:s}
  if(s.lockUntil>now)return {kind:'locked',state:s}
  const parts=getParts(task)
  const invalid=parts.some((_,i)=>!s.okParts[i]&&!Number.isFinite(parseNumber(input[i])))
  if(invalid)return {kind:'invalid',message:'Введите число без единиц измерения. Можно использовать запятую или точку.',state:s}
  const okParts=parts.map((p,i)=>!!s.okParts[i]||withinTolerance(input[i],p.answer,p.tolerance??0))
  const xp=calcXp(task,course,s.hintsUsed,s.errors)
  if(okParts.every(Boolean))return {kind:'correct',state:{...s,status:'correct',okParts,xp,lockUntil:0}}
  const errors=s.errors+1,pause=cooldownAfter(errors,course)
  return {kind:'wrong',note:parts.length===1?'Неверно':'Неверных ответов: '+okParts.filter(v=>!v).length,
    xpLost:xp-calcXp(task,course,s.hintsUsed,errors),
    state:{...s,okParts,errors,lockUntil:pause?now+pause:0}}
}