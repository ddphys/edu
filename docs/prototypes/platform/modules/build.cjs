const fs=require('fs'),vm=require('vm'),path=require('path')
process.chdir(__dirname)
const text=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')
const catalog=JSON.parse(text('departments.json')).map(x=>x.slice(0,3))
const missing=[]
let styles=text('studio.css')+'\n'+text('today.css')+'\n'+text('windows/panel.css'),body=''
for(const [id] of catalog){
 const f=id+'/app.js',css=id+'/style.css'
 if(!fs.existsSync(f)){missing.push(id);continue}
 let js=text(f)
 try{new vm.Script(js)}catch(e){console.warn(id,e.message);missing.push(id);continue}
 body+='\n;(()=>{\n'+js+'\n})();'
 if(fs.existsSync(css))styles+='\n'+text(css)
}
if(missing.length)throw Error('Incomplete assembly: '+missing.join(', '))
const app=`(()=>{'use strict';
const catalog=${JSON.stringify(catalog)},modules=new Map()
const DD=window.DD=Object.freeze({register:(id,mod)=>{if(!catalog.some(c=>c[0]===id)||modules.has(id)||typeof mod.mount!=='function')throw Error('Module '+id);modules.set(id,mod)}})
${text('database.js')}
${body}
${text('today.js')}
${text('folder.js')}
${text('windows-link.js')}
${text('recovery.js')}
${text('app-shell.js')}
})();`
new vm.Script(app)
const doc=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; base-uri 'none'; connect-src 'none'; form-action 'none'"><title>Физика · DDPHYS</title><style>${styles}</style></head><body>
<header id="banner"><button id="brand" data-open="home"><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><ellipse cx="20" cy="20" rx="21" ry="9" transform="rotate(-44 20 20)" stroke="currentColor" stroke-width="2"/><path d="M20 3v34M3 20h34" stroke="currentColor"/><circle cx="20" cy="20" r="4" fill="currentColor"/><circle cx="33" cy="8" r="3.5" fill="#ff764a"/></svg>ddphys</button><span id="where"></span><span id="badge">Учебные данные</span><select aria-label="Кабинет" id="role" disabled></select><button aria-controls="menu" aria-expanded="false" id="expand">Разделы</button><button id="theme"></button></header>
<div id="layout"><nav id="menu" aria-label="Разделы платформы"></nav><main id="workspace">Открываем локальную базу…</main></div><div id="message" role="status" hidden></div>
<footer id="foot" class="row"><span>Локальная версия · Все данные вымышлены</span><a href="../index.html">Курс и уроки</a><a href="guide.html">Справочник модулей</a></footer>
<script>${app.split('</script').join('<'+String.fromCharCode(92)+'/script')}</script></body></html>`
fs.writeFileSync('index.html',doc)
console.log(catalog.length-missing.length,'modules',Buffer.byteLength(doc))
