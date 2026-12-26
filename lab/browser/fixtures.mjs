import assert from 'node:assert/strict'
import {checkAccessibility} from './accessibility.mjs'
import {withPage} from './browser.mjs'

await withPage(async page=>{
  const fixture=async (html,options={})=>{
    await page.setContent('<!doctype html><style>body{background:white;color:black}button{background:white;color:black}:focus-visible{outline:3px solid black}</style>'+html)
    const result=await checkAccessibility(page,{widths:[320],...options})
    assert.deepEqual(page.viewportSize(),{width:1280,height:850})
    assert.equal(await page.locator('[data-e04-start]').count(),0)
    return result
  }
  const [clean]=await fixture(`
    <a href="#x">Start</a><button>OK</button><button disabled>Disabled</button>
    <div inert><button>Hidden</button></div><input type=radio name=g><input type=radio name=g>
    <p style="font-size:24px;color:#888">Large</p>
    <p style="font-weight:700;font-size:19px;color:#888">Bold</p>
    <p style="color:#767676">Above threshold</p>
    <p style="background:linear-gradient(red,blue)">Unknown</p>
    <style>@media(prefers-reduced-motion:no-preference){a{transition:transform 1s}}</style>`)
  assert.deepEqual(clean.issues,[])
  assert.equal(clean.counts.uncertain,1)
  assert.equal(clean.counts.stops,3)
  const [offset]=await fixture(`
    <style>a{position:fixed;top:-100px;background:white}a:focus{top:0}
    section{background:#274cdb;padding:20px}button:focus-visible{outline:3px solid #2f54eb;outline-offset:3px}</style>
    <a href="#panel">Skip</a><section id=panel><button id=action>Open</button></section>`)
  assert.deepEqual(offset.issues,[{code:'focus-contrast',target:'#action',ratio:1.1418,minimum:3}])
  const [clip]=await fixture(`
    <style>div{width:50px;overflow:hidden;white-space:nowrap}#art::after{content:"";display:block;width:300px;height:20px}</style>
    <div id=art>OK</div><div id=cut>Text that does not fit</div>`)
  assert.deepEqual(clip.issues.map(i=>[i.code,i.target]),[['check-clipping','#cut']])
  const [motion]=await fixture(`
    <style>@keyframes slide{to{transform:translateX(1px)}}
    #once{animation:slide .01ms 1}#loop{animation:slide .01ms infinite}
    #move{transition:opacity 1s,transform .2s}#color{transition:color 1s}</style>
    <p id=once>One</p><p id=loop>Loop</p><p id=move>Move</p><p id=color>Color</p>`)
  assert.deepEqual(motion.issues.map(i=>[i.code,i.target]),[['reduced-motion','#loop'],['reduced-motion','#move']])
  const [wide,narrow]=await fixture(`
    <style>
    #bad:focus-visible{outline:none}
    #weak:focus-visible{outline-color:#eee}
    #wide{width:470px;height:2px}
    @keyframes slide{to{transform:translateX(10px)}}
    #fade::after{content:"";animation:slide 2s infinite}
    html{scroll-behavior:smooth}
    </style>
    <button id=bad>First</button><button id=weak>Next</button>
    <button id=miss tabindex="-1">Skipped</button><div id=wide></div>
    <p id=fade style="color:#777">Below threshold</p>
    <p id=alpha style="color:rgba(0,0,0,.2)">Faint</p>
    <input id=field style="border:1px solid #ddd">`,{widths:[980,320]})
  const has=(report,code,target)=>report.issues.some(i=>i.code===code&&(!target||target===i.target))
  assert(!has(wide,'page-overflow'))
  for (const [code,target] of [['check-focus-visible','#bad'],['focus-contrast','#weak'],
    ['check-tab-exclusion','#miss'],['page-overflow'],['text-contrast','#fade'],
    ['text-contrast','#alpha'],['field-edge','#field'],['reduced-motion','#fade'],['reduced-motion','html']])
    assert(has(narrow,code,target),JSON.stringify({code,target,narrow}))
  const [trap]=await fixture('<button onkeydown="event.preventDefault()">Trap</button><button id=end>End</button>')
  assert(has(trap,'tab-cycle') && has(trap,'unreached','#end'))
  const [reverse]=await fixture('<button>Start</button><button onkeydown="if(event.shiftKey)event.preventDefault()">End</button>')
  assert(has(reverse,'reverse-order'))
  const [limited]=await fixture('<button>Start</button><button>End</button>',{maxStops:1})
  assert(has(limited,'tab-limit') && !has(limited,'unreached'))
  const [folded]=await fixture(`
    <details><summary>Group</summary><button>Hidden</button></details>
    <details open><summary>Open</summary><button>Available</button></details>`)
  assert.deepEqual(folded.issues,[])
  assert.equal(folded.counts.stops,3)
  const sr='.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}'
  const [labels]=await fixture(`
    <style>${sr} #real{clip-path:none}</style>
    <span class=sr>Accessible label</span><span id=real class=sr>Accidental clipping</span>
    <span class=sr id=parent><button>Must stay visible</button></span>`)
  assert(has(labels,'check-clipping','#real') && has(labels,'check-clipping','#parent'))
  assert.equal(labels.issues.filter(i=>i.code==='check-clipping').length,2)
  const [inline]=await fixture(`
    <p><a href="#test">A long first line<br>1</a></p>
    <button style="opacity:0" id=invisible>Invisible</button>`)
  assert.deepEqual(inline.issues.map(i=>[i.code,i.target]),[['check-obscured','#invisible']])
  const [proxy]=await fixture(`
    <style>${sr}
    label{display:block;position:relative;margin:10px;padding:4px}
    input[type=file]{position:absolute;inset:0;opacity:0;width:100%}
    .ok:focus-within,.sr:focus-visible+span{outline:3px solid black}
    .weak:focus-within{outline:3px solid #eee}
    </style>
    <label class=ok>Pick a file<input type=file></label>
    <label><input type=radio class=sr><span>Pick one</span></label>
    <label>Missing ring<input type=file id=missing></label>
    <label class=weak id=weakproxy>Weak ring<input type=file></label>`)
  assert.deepEqual(proxy.issues.map(i=>[i.code,i.target]),
    [['check-obscured','#missing'],['focus-contrast','#weakproxy']])
  console.log('PASS clean, widths, contrast, focus, motion, trap, reverse, cap, disclosure, labels, inline and proxy')
})
