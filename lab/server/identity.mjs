import {normalizeLogin,hashPassword,verifyPassword,passwordIssue} from './password.mjs'
import {ensure} from './check.mjs'

// Single-process admission limits for the loopback pilot. No account data in logs.
function limiter(now){
  const slots=new Map()
  return key=>{
    const time=now()
    for(const [k,v] of slots)if(v.until<=time)slots.delete(k)
    for(const [k,limit] of [['*',80],[key,8]]){
      const bucket=slots.get(k)??{count:0,until:time+5*60_000}
      ensure(bucket.count<limit,429,'Слишком много попыток. Попробуйте позже.')
      bucket.count++;slots.set(k,bucket)
    }
    return ()=>slots.delete(key)
  }
}
function safeLogin(value){
  return typeof value==='string'&&value.length<=128?normalizeLogin(value):null
}
const bounded=v=>typeof v==='string'&&v.length>0&&v.length<=256
export function identity({now,tx,one,run,session,rotate}){
  const limit=limiter(now)
  const protectedAccount='Для изменения данных войдите в свой кабинет.'
  const wrong='Не удалось войти. Проверьте логин и пароль.'
  const stale='Данные изменились. Войдите ещё раз.'
  function actual(sid,viewer){
    const who=session(sid)
    ensure(!who.canPreview||who.role==='teacher',403,protectedAccount)
    ensure(who.id===viewer,409,stale)
    return who.id
  }
  const credentials=id=>one('SELECT * FROM credentials WHERE user_id=?',id)
  function info(sid,viewer){
    const row=credentials(actual(sid,viewer))
    return {login:row?.login??null,needsSetup:!row}
  }
  async function login(body,prior){
    const name=safeLogin(body.login)
    const done=limit('login:'+(name??'invalid'))
    const saved=name?one('SELECT * FROM credentials WHERE login=?',name):null
    const usable=bounded(body.password)
    const ok=await verifyPassword(usable?body.password:'',saved?.secret??'')
    ensure(usable&&ok&&saved,401,wrong)
    return tx(()=>{
      ensure(credentials(saved.user_id)?.secret===saved.secret,401,wrong)
      done()
      return rotate(saved.user_id,prior)
    })
  }
  async function enroll(sid,body){
    const userId=actual(sid,body._viewer),name=safeLogin(body.login)
    const done=limit('enroll:'+userId)
    ensure(name&&bounded(body.password),400,'Проверьте логин и пароль.')
    const issue=passwordIssue(body.password)
    ensure(!issue,400,issue)
    const old=credentials(userId)
    if(old){
      ensure(old.login===name&&bounded(body.currentPassword),403,protectedAccount)
      ensure(await verifyPassword(body.currentPassword,old.secret),403,'Проверьте текущий пароль.')
      ensure(body.currentPassword!==body.password,400,'Новый пароль должен отличаться от текущего.')
    }
    const encoded=await hashPassword(body.password)
    return tx(()=>{
      ensure(actual(sid,body._viewer)===userId&&credentials(userId)?.secret===old?.secret,409,stale)
      ensure(!one('SELECT 1 FROM credentials WHERE login=? AND user_id<>?',name,userId),409,'Выберите другой логин.')
      run('INSERT INTO credentials VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET secret=excluded.secret,changed_at=excluded.changed_at',
        userId,name,encoded,now())
      run('DELETE FROM sessions WHERE actor=?',userId)
      run('DELETE FROM tickets WHERE user_id=?',userId)
      done()
      return rotate(userId,sid)
    })
  }
  return {login,enroll,info}
}