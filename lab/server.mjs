import {createServer} from 'node:http'
import {mkdirSync,readFileSync,existsSync,readdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,resolve,extname} from 'node:path'
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {openStore} from './server/store.mjs'
import {Problem,ensure,obj} from './server/check.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
const media={'.css':'text/css','.html':'text/html','.mjs':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml'}
function assets(){
  const files=new Map()
  function visit(path,prefix=''){
    if(!existsSync(path))return
    for(const f of readdirSync(path,{withFileTypes:true})){
      const url=prefix+'/'+f.name,local=join(path,f.name)
      if(f.isDirectory())visit(local,url)
      else if(f.isFile()&&media[extname(f.name)]&&f.name!=='checks.mjs')files.set(url,local)
    }
  }
  visit(join(root,'web'))
  for(const [base,family,weights] of [['@fontsource','manrope',['400','600','700']],['@fontsource-variable','unbounded',['wght']]]){
    for(const script of ['cyrillic','latin'])for(const weight of weights){
      const name=[family,script,weight,'normal.woff2'].join('-')
      const file=join(root,'../node_modules',base,family,'files',name)
      if(existsSync(file))files.set('/fonts/'+name,file)
    }
  }
  return files
}
async function content(req){
  ensure(/^application\/json(?:;|$)/i.test(req.headers['content-type']??''),415)
  let size=0
  const data=[]
  for await(const chunk of req){
    size+=chunk.length
    ensure(size<=2_097_152,413,'Файл слишком большой.')
    data.push(chunk)
  }
  let value
  try{ value=JSON.parse(Buffer.concat(data).toString()) }catch{throw new Problem(400,'Ошибка чтения данных.')}
  ensure(obj(value))
  return value
}

export async function start({path=join(root,'data','pilot.sqlite'),port=0,now}={}){
  if(path!==':memory:')mkdirSync(resolve(path,'..'),{recursive:true})
  const files=assets()
  const store=openStore(path,{now})
  const cookie='ddf_'+randomBytes(8).toString('hex')
  let origin
  const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
    const send=(status,obj)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
      res.end(JSON.stringify(obj))
    }
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    try{
      ensure('http://'+req.headers.host===origin,403)
      ensure(req.method==='GET'||req.method==='POST',405)
      const url=req.url
      if(!url.startsWith('/api/')){
        const file=files.get(url==='/'?'/index.html':url)
        ensure(req.method==='GET'&&file,404,'Страница не найдена.')
        const buf=readFileSync(file)
        res.writeHead(200,{'Content-Type':media[extname(file)]})
        return res.end(buf)
      }
      ensure(req.headers['x-ddfizz']==='1'&&(!req.headers.origin||req.headers.origin===origin),403)
      if(req.method==='POST')ensure(req.headers.origin===origin,403)
      const sid=(req.headers.cookie??'').split(';').map(s=>s.trim()).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)??''
      const body=req.method==='POST'?await content(req):{}
      if(req.method==='GET'&&url==='/api/session'){
        try{return send(200,store.session(sid))}
        catch(e){if(e instanceof Problem&&e.status===401)return send(200,null);throw e}
      }
      const setCookie=(value,age)=>res.setHeader('Set-Cookie',cookie+'='+value+'; HttpOnly; SameSite=Strict; Path=/api; Max-Age='+age)
      if(req.method==='POST'&&['/api/enter','/api/login','/api/account'].includes(url)){
        const next=url==='/api/enter'?store.enter(body.code,sid):
          url==='/api/login'?await store.accounts.login(body,sid):await store.accounts.enroll(sid,body)
        setCookie(next,28800)
        return send(200,store.session(next))
      }
      if(req.headers['x-viewer'])ensure(String(store.session(sid).id)===req.headers['x-viewer'],409,'Профиль изменён. Обновите страницу.')
      if(url==='/api/account'&&req.method==='GET'){
        const user=store.session(sid)
        return send(200,store.accounts.info(sid,user.id))
      }
      const result=store.handle(sid,req.method,url.slice(4),body,origin)
      if(req.method==='POST'&&url==='/api/exit')setCookie('',0)
      return send(200,result)
    }catch(e){
      if(e instanceof Problem)return send(e.status,{message:e.message})
      if(e.code==='ERR_PASSWORD_BUSY')return send(429,{message:'Сервис входа занят. Повторите попытку позже.'})
      console.error('Request failed',e.code||e.name)
      send(503,{message:'Не удалось сохранить или загрузить данные. Повторите попытку.'})
    }
  })
  try{
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)})
    origin='http://127.0.0.1:'+server.address().port
    const boot=store.start()
    const url=origin+(boot?'/#login='+boot.code:'/')
    return {url,origin,close:async()=>{
      await new Promise(done=>{server.close(done);server.closeIdleConnections()})
      store.close()
    }}
  }catch(e){server.close();store.close();throw e}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const app=await start()
  const login=app.url.includes('#')?'Open this private link once within 10 minutes.':'Sign in with your local account.'
  console.log('DDFizz | Local pilot | Fictional data only.\n'+login+'\n'+app.url+'\nLeave this window open. Press Ctrl+C to stop.')
  if(process.argv.includes('--open')&&process.platform==='win32'){
    const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',app.url],{windowsHide:true,stdio:'ignore'})
    browser.on('error',()=>console.log('Open the link above in a browser.'))
    browser.unref()
  }
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close())
}
