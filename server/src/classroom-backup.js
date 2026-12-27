import { writeArchive } from './portable-archive.js'

export function automaticBackup(pool, {root, delayMs=10_000, intervalMs=900_000}) {
  let timer, interval, flight, stopped=false, dirty=false
  let state={state:'starting',created:null,verified:null}
  const data=()=>({...state})
  function schedule() {
    if(stopped)return
    dirty=true
    if(!timer&&!flight)timer=setTimeout(run,delayMs).unref()
  }
  function run(){
    if(stopped || flight)return flight
    clearTimeout(timer)
    timer=null
    dirty=false
    state.state='writing'
    flight=writeArchive(root,pool).then(({created,verified})=>{
      state={state:'ok',created,verified}
    }).catch(error=>{
      state.state='failed'
      // Never print SQL, row data, paths or credentials.
      console.error('DDPHYS backup failed',error.code||'verification')
    }).finally(()=>{
      flight=null
      if(dirty)schedule()
    })
    return flight
  }
  return {
    data,
    start(){interval=setInterval(run,intervalMs).unref();run()},
    changed:schedule,
    async stop(){
      stopped=true
      clearTimeout(timer)
      clearInterval(interval)
      await flight
      if(dirty)await writeArchive(root,pool)
    }
  }
}
