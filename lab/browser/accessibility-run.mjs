import {readFileSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {openStore} from '../server/store.mjs'
import {sections} from '../web/sections.mjs'
import {checkAccessibility} from './accessibility.mjs'
import {withPage} from './browser.mjs'

const origin='https://lab.invalid'
const mime={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'}
function files() {
  const paths=new Map()
  function scan(dir,prefix) {
    for (const entry of readdirSync(dir,{withFileTypes:true})) {
      const url=prefix+'/'+entry.name
      if (entry.isDirectory()) scan(new URL(entry.name+'/',dir),url)
      else if (entry.isFile() && mime[extname(url)] && entry.name!=='checks.mjs')
        paths.set(url,new URL(entry.name,dir))
    }
  }
  scan(new URL('../web/',import.meta.url),'')
  for (const pkg of ['@fontsource/manrope','@fontsource-variable/unbounded'])
    scan(new URL('../../node_modules/'+pkg+'/files/',import.meta.url),'/fonts')
  return paths
}

// A fresh context, no service workers, one synthetic session. Never call start() on the HTTP server.
export async function checkLab(page,options={}) {
  if (page.url()!=='about:blank') throw Error('Use an empty disposable page')
  const paths=files(), reports=[], errors=[], flow=[]
  let store, sid, label='initial'
  const error=code=>errors.push({view:label,code})
  async function serve(route) {
    const req=route.request()
    const {origin:host,pathname}=new URL(req.url())
    if (host!==origin) {error('blocked-origin');return route.abort()}
    try {
      if (pathname.startsWith('/api/')) {
        if (pathname==='/api/account' && req.method()==='GET')
          return route.fulfill({json:store.accounts.info(sid,store.session(sid).id)})
        const json=store.handle(sid,req.method(),pathname==='/api/session'?'/me':pathname.slice(4),req.postDataJSON()??{},origin)
        return route.fulfill({json})
      }
      const path=pathname==='/'?'/index.html':pathname
      const file=paths.get(path)
      if (!file) {error('asset-missing');return route.fulfill({status:404})}
      return route.fulfill({body:readFileSync(file),contentType:mime[extname(path)]})
    } catch (e) {
      error('adapter-'+(e.status||e.name))
      return route.fulfill({status:e.status||500,json:{}})
    }
  }
  const audit=async name=>{
    label=name
    reports.push(...await checkAccessibility(page,{...options,view:name}))
  }
  const expectFocus=async (name,selector)=>{
    const state=await page.evaluate(async selector=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const el=document.activeElement
      return {matched:el.matches(selector),body:el===document.body}
    },selector)
    if (!state.matched) flow.push({view:label,code:name,expected:selector,body:state.body})
  }
  const wait=selector=>page.locator(selector).first().waitFor({state:'visible',timeout:5000})
  const press=async selector=>{
    await page.locator(selector).first().press('Enter',{timeout:3500})
  }
  const onError=()=>error('page-error')
  const onConsole=m=>{if(m.type()==='error') error('console-error')}
  try {
    page.on('pageerror',onError)
    page.on('console',onConsole)
    await page.route('**/*',serve)
    if (!sections.length) error('empty-manifest')
    for (const {slug,role} of sections) for (const theme of ['light','dark']) {
      const base=slug+'/'+theme
      label=base
      try {
        await page.goto('about:blank')
        store?.close()
        store=openStore(':memory:')
        sid=store.enter(store.start().code)
        if (role==='student') store.handle(sid,'POST','/preview',{_viewer:1,id:2},origin)
        await page.emulateMedia({colorScheme:theme})
        await page.goto(origin+'/?view='+encodeURIComponent(base)+'#'+slug,{waitUntil:'load',timeout:8000})
        await wait('#content > .'+slug+':not([aria-busy])')
        await page.evaluate(theme=>{document.documentElement.dataset.theme=theme},theme)
        await page.waitForFunction(slug=>!!document.getElementById('css-'+slug)?.sheet,slug,{timeout:3500})
        await audit(base)
        if (slug==='ideas' && await page.locator('#role').isVisible()) {
          await press('#role')
          await wait('dialog:modal form')
          await audit(base+'/profile')
          await page.keyboard.press('Escape')
          await expectFocus('profile-return','#role')
          await press('#exit')
          await wait('#login-form form')
          await audit('login/'+theme)
        }
        if (slug!=='student') continue

        await press('.skip-link')
        await expectFocus('skip-target','#workspace')
        await audit(base+'/skip')
        label=base+'/menu'
        await page.setViewportSize({width:320,height:850})
        await press('#menu')
        await wait('#navigation a')
        if (!await page.evaluate(()=>document.activeElement.closest('#navigation')!==null))
          await page.keyboard.press('Tab')
        await expectFocus('menu-entry','#navigation a')
        await page.locator('#navigation a').first().focus()
        await page.keyboard.press('Escape')
        await expectFocus('menu-return','#menu')
        await page.setViewportSize({width:1280,height:850})
        await press('.focus-panel button')
        await wait('.question input')
        await expectFocus('open-question','.question,.question *')
        await audit(base+'/question')
        if (await page.locator('.player-actions button').count()>=3) {
          label=base+'/hint'
          await press('.player-actions button:nth-child(2)')
          await wait('.hint-box')
          await expectFocus('hint-focus','.question *')
          await audit(base+'/hint')
        }
        // Same fictional first task and response as the lab's check-ui.mjs smoke test.
        label=base+'/solved'
        await page.locator('.question input[type=text]').first().fill('2',{timeout:3500})
        await press('.question button[type=submit]')
        await wait('.solution-box')
        await expectFocus('solved-focus','.question,.question *')
        await audit(label)
        label=base+'/topics'
        await press('.view-tabs button:nth-child(2)')
        await wait('.dash-actions select')
        await expectFocus('topics-focus','.view-tabs button[aria-pressed=true],.dash-actions select')
        await audit(base+'/topics')
        const filter='.dash-actions select'
        if (await page.locator(filter+' option').count()>1) {
          await page.locator(filter).press('ArrowDown')
          await expectFocus('filter-focus',filter)
        }
        label=base
        await press('.view-tabs button:first-child')
        await wait('.focus-panel')
        await expectFocus('plan-focus','.view-tabs button[aria-pressed=true],.focus-panel *')
        await page.waitForFunction(()=>document.querySelector('.focus-panel button')?.disabled===false)
        const xp='.dash-actions input[type=checkbox]'
        const old=await page.locator(xp).isChecked()
        await Promise.all([
          page.waitForResponse(r=>r.url()===origin+'/api/settings' && r.ok(),{timeout:5000}),
          page.locator(xp).press('Space')
        ])
        await page.waitForFunction(({xp,old})=>{
          const el=document.querySelector(xp)
          return el && !el.disabled && el.checked!==old
        },{xp,old},{timeout:5000})
        await expectFocus('xp-focus',xp)
      } catch(e) {
        error(e.name==='TimeoutError'?'view-timeout':e.name)
      }
    }
  } finally {
    await page.unroute('**/*',serve)
    page.off('pageerror',onError)
    page.off('console',onConsole)
    store?.close()
  }
  return {reports,flow,errors}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const result=await withPage(page=>checkLab(page,{maxStops:200}))
  const {reports,flow,errors}=result
  const issues=reports.flatMap(({view,width,issues})=>issues.map(i=>({view,width,...i})))
  if (process.argv.includes('--json')) console.log(JSON.stringify(result))
  else {
    console.log('Samples',reports.length,'Views',new Set(reports.map(r=>r.view)).size)
    console.log('Findings',Object.fromEntries(Object.entries(Object.groupBy(issues,i=>i.code)).map(([k,v])=>[k,v.length])))
    console.log('Keyboard',flow,'Errors',errors)
    for (const group of Object.values(Object.groupBy(issues,i=>i.code+' '+i.view.split('/')[1])))
      console.log(group[0])
  }
  if (errors.length || !reports.length) process.exitCode=2
  else if (flow.length || issues.length) process.exitCode=1
}
