// No runtime imports. Run on a disposable Playwright page with a fixed viewport.
function inspect() {
  const issues = [], counts = { text: 0, uncertain: 0, motion: 0, stops: 0 }
  const css = el => getComputedStyle(el)
  const path = el => {
    if (el===document.documentElement) return 'html'
    const parts = []
    while (el && el !== document.body) {
      if (el.id) { parts.unshift('#' + CSS.escape(el.id)); break }
      const i = Array.prototype.indexOf.call(el.parentElement.children, el) - Number(el.parentElement.firstChild?.hasAttribute?.('data-e04-start'))
      parts.unshift(el.localName + ':nth-child(' + (i+1) + ')')
      el = el.parentElement
    }
    return parts.join(' > ') || 'body'
  }
  const flag = (code, el, details = {}) => issues.push({code, target:path(el), ...details})
  const rgb = value => {
    const m = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(value)
    return m && [+m[1], +m[2], +m[3], Number(m[4] ?? 1)]
  }
  function background(el) {
    let result
    for (; el; el = el.parentElement) {
      const s = css(el)
      if (+s.opacity < 1 || s.mixBlendMode !== 'normal' || s.filter !== 'none') return
      if (result) continue
      if (s.backgroundImage !== 'none' || s.backgroundClip === 'text') return
      const color = rgb(s.backgroundColor)
      if (!color || (color[3] && color[3] < 1)) return
      if (color[3]) result = color
    }
    return result
  }
  function luminance(color) {
    return [0.2126,0.7152,0.0722].reduce((sum,w,i) => {
      const c = color[i]/255
      return sum + w*(c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4)
    },0)
  }
  function measure(code, el, value, bg, minimum) {
    const fg = rgb(value)
    if (!fg || !bg) return false
    const a = luminance(fg.map((c,i) => c*fg[3]+bg[i]*(1-fg[3])))
    const b = luminance(bg)
    const ratio = (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)
    if (ratio < minimum) flag(code,el,{ratio:+ratio.toFixed(4),minimum})
    return true
  }
  function motion(el,s,pseudo='') {
    const ms = t => parseFloat(t)*(t.endsWith('ms')?1:1000)
    const list = key => s[key].split(',').map(x=>x.trim())
    const at = (key,i) => {const a=list(key); return a[i%a.length]}
    const animation = list('animationName').some((name,i) => {
      const n = at('animationIterationCount',i), t = ms(at('animationDuration',i))
      return name !== 'none' && at('animationPlayState',i) !== 'paused'
        && t>0 && (n==='infinite' || t*Number(n)>1)
    })
    const transition = list('transitionProperty').some((prop,i) =>
      /^(all|transform|translate|scale|rotate|perspective|top|left|right|bottom|width|height|offset-.*|margin.*|padding.*)$/.test(prop)
      && ms(at('transitionDuration',i))>1)
    const smooth = s.scrollBehavior==='smooth'
    if (animation || transition || smooth) flag('reduced-motion',el,{pseudo,animation,transition,smooth})
    counts.motion++
  }
  const visible = el => {
    if (!el.getClientRects().length || css(el).visibility !== 'visible') return false
    // Chrome can still expose layout boxes for controls inside a folded disclosure.
    for (let ancestor=el.parentElement;ancestor;ancestor=ancestor.parentElement) {
      if (ancestor.matches('details:not([open])') &&
          !ancestor.querySelector(':scope > summary')?.contains(el)) return false
    }
    return true
  }
  const root = document.documentElement
  const scope = document.querySelector('dialog:modal') || document.body
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) throw Error('Motion preference unavailable')
  if (root.scrollWidth > root.clientWidth+1)
    flag('page-overflow',document.body,{pixels:root.scrollWidth-root.clientWidth})
  const controls = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true],[role=button],[role=link]'
  function clipsContent(el) {
    // A one-pixel, fully clipped label is deliberately read by assistive technology.
    // Keep checking real controls even when an ancestor uses this pattern.
    const s=css(el)
    if (el.clientWidth===1 && el.clientHeight===1 && s.position==='absolute' &&
        s.clipPath==='inset(50%)' && !el.matches(controls) && !el.querySelector(controls)) return false
    // Exclude decorative pseudo-elements. Check real text and controls against the padding box.
    const left=el.getBoundingClientRect().left+el.clientLeft, right=left+el.clientWidth
    const outside=r=>r.width>0 && (r.left<left-1 || r.right>right+1)
    if ([...el.querySelectorAll(controls)].some(c=>visible(c)&&outside(c.getBoundingClientRect()))) return true
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    const range=document.createRange()
    for (let n=walker.nextNode();n;n=walker.nextNode()) {
      if (!n.data.trim() || !visible(n.parentElement)) continue
      range.selectNodeContents(n)
      if ([...range.getClientRects()].some(outside)) return true
    }
    return false
  }
  const candidates = []
  for (const el of document.querySelectorAll('html,body,body *')) {
    if (!(el instanceof HTMLElement) || !visible(el)) continue
    if (scope!==document.body && !scope.contains(el)) continue
    const s = css(el)
    motion(el,s)
    for (const pseudo of ['::before','::after']) {
      const p = getComputedStyle(el,pseudo)
      if (!['none','normal'].includes(p.content)) motion(el,p,pseudo)
    }
    if (el.closest(':disabled,[inert],[aria-disabled=true]')) continue
    if (scope.contains(el) && el.matches(controls)) {
      if (el.tabIndex>0) flag('positive-tabindex',el)
      if (el.tabIndex>=0 || el.isContentEditable) candidates.push(el)
      else if (el.matches('button,a[href],input,select,textarea,[role=button],[role=link]'))
        flag('check-tab-exclusion',el)
    }
    if (el.clientWidth && el.scrollWidth>el.clientWidth+1 && ['clip','hidden'].includes(s.overflowX)
      && !el.matches('input,textarea') && clipsContent(el)) flag('check-clipping',el,{pixels:el.scrollWidth-el.clientWidth})
    if (el.matches('input[type=text],input[type=password],input:not([type]),textarea,select') && parseFloat(s.borderTopWidth)>0)
      measure('field-edge',el,s.borderTopColor,background(el.parentElement),3)
    if (![...el.childNodes].some(n=>n.nodeType===3 && n.data.trim())) continue
    const large = parseFloat(s.fontSize) >= (+s.fontWeight>=700 ? 56/3 : 24)
    if (s.textShadow==='none' && measure('text-contrast',el,s.webkitTextFillColor || s.color,background(el),large?3:4.5))
      counts.text++
    else counts.uncertain++
  }

  // Group native radios into one sequential stop. The last radio may receive reverse Tab.
  const groups = new Map()
  const key = el => {
    if (!el.matches('input[type=radio]') || !el.name) return el
    const id = JSON.stringify([el.form ? path(el.form) : null,el.name])
    if (!groups.has(id)) groups.set(id,el)
    return groups.get(id)
  }
  const expected = new Set(candidates.map(key))
  const before = el => {
    const s=css(el)
    return {outline:s.outline, shadow:s.boxShadow, border:s.border, bg:s.backgroundColor, color:s.color}
  }
  const proxies = el => {
    if (!el.matches('input') || !el.parentElement.matches('label')) return []
    return [el.parentElement,el.nextElementSibling].filter(Boolean)
  }
  const base = new Map(candidates.flatMap(el=>[el,...proxies(el)]).map(el=>[el,before(el)]))
  const seen = new Set(), order = []
  const newOutline = (s,prior) => parseFloat(s.outlineWidth)>0 && s.outlineStyle!=='none' &&
    rgb(s.outlineColor)?.[3]!==0 && s.outline!==prior?.outline
  function exposed(el) {
    if (!el.checkVisibility({opacityProperty:true,visibilityProperty:true})) return false
    // The center of a wrapped inline element can fall between lines.
    const rects=[...el.getClientRects()].filter(r=>r.width && r.height &&
      r.right>0 && r.left<innerWidth && r.bottom>0 && r.top<innerHeight)
    return rects.length && rects.every(r=>{
      const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2
      const y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2
      return el.contains(document.elementFromPoint(x,y))
    })
  }
  function focus(el, prior) {
    if (!exposed(el)) {
      // An invisible native input may delegate its focus ring to a visible label.
      const proxy=proxies(el).find(p=>base.has(p) && newOutline(css(p),base.get(p)) && exposed(p))
      if (proxy && (css(el).opacity==='0' || css(el).clipPath==='inset(50%)')) {
        el=proxy
        prior=base.get(proxy)
      } else flag('check-obscured',el)
    }
    const s = css(el), now = before(el)
    if (newOutline(s,prior)) {
      if (s.outlineStyle!=='auto' && parseFloat(s.outlineOffset)>=0)
        measure('focus-contrast',el,s.outlineColor,background(el.parentElement),3)
    } else if (!prior || (prior.shadow===now.shadow && prior.border===now.border &&
        prior.bg===now.bg && prior.color===now.color)) flag('check-focus-visible',el)
  }
  // Programmatic landmarks are important even though Tab skips them.
  const initial = document.activeElement
  if (initial && initial!==document.body && initial!==root) {
    const keyboard = initial.matches(':focus-visible')
    initial.blur()
    const prior = before(initial)
    base.set(initial,prior)
    for (const p of proxies(initial)) base.set(p,before(p))
    if (keyboard) {initial.focus({preventScroll:true});focus(initial,prior);initial.blur()}
  }
  const marker = document.createElement('span')
  marker.setAttribute('data-e04-start','')
  marker.tabIndex=0
  marker.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px'
  const end=marker.cloneNode()
  end.removeAttribute('data-e04-start')
  scope.prepend(marker)
  scope.append(end)
  marker.focus({preventScroll:true})
  function step() {
    const el = document.activeElement
    if (el===end) return 'end'
    if (el===document.body || el===marker) {flag('tab-interrupted',el);return 'repeat'}
    const k=key(el)
    if (seen.has(k)) {flag('tab-cycle',el);return 'repeat'}
    seen.add(k)
    order.push(k)
    counts.stops++
    focus(el,base.get(el))
    return 'next'
  }
  function reverse(index) {
    if (document.activeElement===marker && index===0) return true
    if (index && key(document.activeElement)===order[index-1]) return true
    flag('reverse-order',document.activeElement)
    return false
  }
  return {step,reverse,finish(limited) {
    if (limited) flag('tab-limit',document.body)
    else for (const el of expected) if (!seen.has(el)) flag('unreached',el)
    return {counts,issues}
  }, cleanup(){marker.remove();end.remove()}}
}

export async function checkAccessibility(page,{view='current',widths=[1280,768,320],height=850,maxStops=100}={}) {
  if (!Number.isInteger(maxStops) || maxStops<1 || !widths.length) throw Error('Invalid audit limits')
  const original=page.viewportSize()
  if (!original) throw Error('Use a fixed viewport')
  const reports=[]
  try {
    await page.emulateMedia({reducedMotion:'reduce'})
    for (const width of widths) {
      await page.setViewportSize({width,height})
      await page.mouse.move(width-1,0)
      await page.evaluate(async()=>{await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
      const test=await page.evaluateHandle(inspect)
      try {
        let n=0, state
        while (n<=maxStops) {
          await page.keyboard.press('Tab')
          state=await test.evaluate(t=>t.step())
          if (state!=='next') break
          n++
        }
        if (state==='end' && n) {
          for (let i=n;i>=0;i--) {
            await page.keyboard.press('Shift+Tab')
            if (!await test.evaluate((t,index)=>t.reverse(index),i)) break
          }
        }
        reports.push({view,width,...await test.evaluate((t,limited)=>t.finish(limited),n>maxStops)})
      } finally {
        await test.evaluate(t=>t.cleanup())
        await test.dispose()
      }
    }
  } finally {
    await page.setViewportSize(original)
    await page.emulateMedia({reducedMotion:null})
  }
  return reports
}
