import { groups, numberOf, exercise } from './cases.mjs'

const kinds = Object.keys({...groups.scale,...groups.si})
const fresh = () => ({turn:0, solved:0, solo:0, hinted:false, missed:false, done:false, choice:-1})
const maxTurn = 1e9
const count = n => Number.isSafeInteger(n) && n>=0 && n<=maxTurn+1
const known = (options,key) => typeof key==='string' && Object.hasOwn(options,key)

export function restore(data) {
  if(!data || typeof data!=='object' || Array.isArray(data)) throw Error('Invalid data')
  const empty = !Object.keys(data).length
  const state={version:1,mode:'scale',scale:'force',si:'spring',tracks:{}}
  if(!empty) {
    if(data.version!==1 || !known(groups,data.mode)) throw Error('Unknown version or mode')
    state.mode=data.mode
    for(const mode of Object.keys(groups)) {
      if(!known(groups[mode],data[mode])) throw Error('Unknown topic')
      state[mode]=data[mode]
    }
  }
  for(const key of kinds) {
    const t=empty ? fresh() : data.tracks?.[key]
    if(!t || ![t.turn,t.solved,t.solo].every(count) || t.turn>maxTurn || t.solo>t.solved || t.solved>t.turn+Number(t.done)
       || ![t.hinted,t.missed,t.done].every(v=>typeof v==='boolean') || (t.done && !t.solved)
       || ![-1,0,1,2].includes(t.choice) || (t.choice!==-1 && (key!=='force'||!t.done))) throw Error('Invalid track')
    state.tracks[key]=Object.fromEntries(Object.keys(fresh()).map(k=>[k,t[k]]))
  }
  return state
}

export function grade(t,item,input) {
  if(t.done) return 'done'
  const value=numberOf(input)
  if(value===null) return 'invalid'
  if(value!==numberOf(item.answer)) {
    t.missed=true
    return 'wrong'
  }
  t.done=true
  t.solved++
  if(!t.missed && !t.hinted) t.solo++
  return 'correct'
}

export function advance(t,turn=t.turn+1) {
  if(!count(turn) || turn<=t.turn || turn>maxTurn) return false
  Object.assign(t,{...fresh(),turn,solved:t.solved,solo:t.solo})
  return true
}

export function selectReport(t,index) {
  if(!t.done || ![0,1,2].includes(index)) return
  const correct=exercise('force',t.turn).extra.index
  if(t.choice!==correct) t.choice=index
}

// Coalesce pending snapshots. A stale revision must never auto-retry.
export function writer(ctx,notify) {
  let pending, busy=false, blocked=false, conflict=false, closed=false
  async function drain() {
    if(busy || blocked || closed || !pending) return
    busy=true
    notify('saving')
    // Finish the latest accepted snapshot on navigation. The host binds the viewer.
    while(pending) {
      const current=pending
      pending=null
      try { await ctx.save(current) }
      catch(error) {
        pending ||= current
        blocked=true
        conflict=error?.status===409
        break
      }
    }
    busy=false
    if(!closed) notify(conflict?'conflict':blocked?'error':'saved')
  }
  return {
    push(state) { if(closed) return; pending=structuredClone(state); return drain() },
    retry() { if(closed || conflict) return; blocked=false; return drain() },
    close() { closed=true }
  }
}
