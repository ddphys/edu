const $=s=>document.querySelector(s),h=x=>String(x??'').replace(/[<>"'&]/g,z=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[z])),items=JSON.parse($('#bundle').textContent),bySlug=s=>items.find(x=>x.slug===s);
const main=$('#content'),modal=$('#dialog'),key='DDFizz.learning.review.v1',states={keep:'Keep',later:'Later',drop:'Reject'},palette=['#e0e9ff','#ddf3ec','#ffebd4','#ede6ff','#deefff','#fce4e8'];
let view='library',current=null,filter='All',query='',group='All',timer,abort,cleanup,rev=0,historyStack=[],saved=true,decisions={},theme='light',pending=null;
const icon=k=>`<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${({sun:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',info:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 11v5m0-9v.3',right:'M4 12h16m-6-6 6 6-6 6',left:'M20 12H4m6-6-6 6 6 6',close:'M6 6l12 12M6 18 18 6',note:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3'})[k]}"/></svg>`;
function clean(d,allowExtra=false){if(!d||typeof d!=='object'||Array.isArray(d))throw Error();let a={};for(const [id,v] of Object.entries(d)){if(!bySlug(id)){if(allowExtra)continue;throw Error()}if(!v||typeof v.note!=='string'||v.note.length>2000||!(v.vote===''||Object.hasOwn(states,v.vote)))throw Error();a[id]={note:v.note,vote:v.vote}}return a}
function readLocal(){try{const p=JSON.parse(localStorage.getItem(key)||'{}');theme=p.theme==='dark'?'dark':'light';decisions=clean(p.decisions||{},true)}catch{saved=false}}
function write(){try{let old=JSON.parse(localStorage.getItem(key)||'{}');let all=old.decisions||{};for(let x of items){delete all[x.slug];if(decisions[x.slug])all[x.slug]=decisions[x.slug]}localStorage.setItem(key,JSON.stringify({theme,decisions:all}));saved=true}catch{saved=false}}
function toast(message){$('#snack').textContent=message;clearTimeout(timer);timer=setTimeout(()=>$('#snack').textContent='',2900)}
function vote(id){return decisions[id]?.vote||''}
function tally(k){return items.filter(x=>k?vote(x.slug)===k:!!vote(x.slug)).length}
function header(){
 document.documentElement.dataset.theme=theme;
 $('[data-ui=help]').innerHTML=icon('info');$('[data-ui=theme]').innerHTML=icon(theme==='dark'?'sun':'moon');
 $('#review-count').textContent=tally()+'/'+items.length;
 document.querySelectorAll('.top-inner nav button').forEach(b=>b.setAttribute('aria-current',view===b.dataset.ui?'page':'false'))
}
function filters(){
 return `<div class="ui-toolbar"><h2>${view==='review'?'Your decisions':'Explore the collection'}</h2><div class="ui-actions"><input id="find" type="search" aria-label="Search modules" placeholder="Search modules" value="${h(query)}"><select id="decision-filter" aria-label="Filter by decision">${[['All','Any decision'],['open','Undecided'],['keep','Keep'],['later','Later'],['drop','Reject']].map(([k,v])=>`<option value="${k}" ${k===filter?'selected':''}>${v}</option>`).join('')}</select><button data-ui="clear">Clear</button></div></div>
 <div class="ui-tabs">${['All',...new Set(items.map(x=>x.group))].map(s=>`<button data-ui="group" data-group="${h(s)}" aria-pressed="${group===s}">${h(s)}</button>`).join('')}</div>`}
function decisionButtons(x){
 return `<div class="ui-votes">${Object.entries(states).map(([v,label])=>`<button data-ui="vote" class="ui-vote" data-slug="${x.slug}" data-value="${v}" aria-pressed="${vote(x.slug)===v}">${label}</button>`).join('')}<button class="ui-bare iconbtn" data-ui="note" data-slug="${x.slug}" aria-label="Edit note for ${h(x.title)}" title="Note">${icon('note')}${decisions[x.slug]?.note?' •':''}</button></div>`
}
function visible(){return items.filter(x=>(group==='All'||group===x.group)&&(filter==='All'||(vote(x.slug)||'open')===filter)&&[x.title,x.hook,x.group,'M'+x.seq,...x.ideas].join(' ').toLowerCase().includes(query.toLowerCase().trim()))}
function list(){
 const arr=visible();$('#results').innerHTML=arr.length?arr.map(x=>{
 const id=x.slug,v=vote(id),n=items.indexOf(x),name=h(x.title);
 return view==='library'?`<article class="ui-tile"><button class="ui-entry" data-ui="open" data-slug="${id}"><span class="ui-cover" style="background:${palette[n%6]}">${art(id)}<span class="ui-id">M${x.seq}</span></span><span class="ui-textblock"><span class="ui-label">${h(x.group)}</span><strong>${name}</strong><span>${h(x.hook)}</span></span></button><div class="ui-row"><span class="ui-tag ${v}">${states[v]||'Undecided'}</span><button class="ui-bare ui-open" data-ui="open" data-slug="${id}" aria-label="Try ${name}">Try module ${icon('right')}</button></div></article>`:
 `<article class="ui-reviewline ui-row"><div><button class="ui-bare" data-ui="open" data-slug="${id}"><span class="ui-id">M${x.seq}</span>${name} ↗</button><p class="ui-info">${h(x.hook)}</p>${decisions[id]?.note?`<p class="ui-info"><b>Note</b> · ${h(decisions[id].note)}</p>`:''}</div>${decisionButtons(x)}</article>`
 }).join(''):'<div class="ui-empty">No matches. <button data-ui="clear">Clear filters</button></div>';
 if($('#totals'))$('#totals').textContent=`${tally('keep')} kept  ·  ${tally('later')} for later  ·  ${tally('drop')} rejected  ·  ${items.length-tally()} undecided`;
 if($('#undo'))$('#undo').disabled=!historyStack.length;
}
function draw(){
 const hero=bySlug('witness')||items[0];header();
 main.innerHTML=(view==='library'?`<div class="ui-hero"><section><div class="ui-label">Featured experiment &nbsp; / &nbsp; M${hero.seq}</div><h1>${h(hero.title)}</h1><p>${hero.slug==='witness'?'A wheel appears to turn backwards. Can a single photograph tell you which way it really spins?':h(hero.hook)}</p><button data-ui="open" data-slug="${hero.slug}">Try the experiment &nbsp; →</button></section>${art(hero.slug,true)}</div>`:`<div class="ui-label">Private review · ${items.length} modules</div><h1 class="ui-title">Choose what belongs</h1><div class="ui-row"><p class="ui-sub" id="totals"></p><div class="ui-actions"><button data-ui="undo" id="undo">Undo</button><button data-ui="export" class="primary">Export selection</button></div></div><p class="ui-quiet">${saved?'Only decisions and design notes are saved in this browser.':'Storage unavailable. Export your review before closing.'} Choose the same decision again to clear it. No selection publishes a module.</p>`)+filters()+`<section id="results" class="${view==='library'?'ui-grid':'ui-list'}"></section>`;
 $('#find').oninput=e=>{query=e.target.value;list()};$('#decision-filter').onchange=e=>{filter=e.target.value;list()};list()
}
function release(){rev++;abort?.abort();abort=null;if(typeof cleanup==='function'){try{cleanup()}catch(e){console.warn(e)}}cleanup=null;$('#component').textContent=''}
function change(t){release();current=null;view=t;draw();scrollTo(0,0)}
async function launch(slug){
 const x=bySlug(slug);if(!x)return;release();let turn=rev;view='exercise';current=x;header();
 const k=items.indexOf(x),previous=items[(k-1+items.length)%items.length],next=items[(k+1)%items.length];
 main.innerHTML=`<div class="ui-container"><div class="ui-jump"><button class="ui-bare" data-ui="library">← All modules</button><div class="ui-actions"><button class="iconbtn" data-ui="open" data-slug="${previous.slug}" aria-label="Previous module">${icon('left')}</button><select aria-label="Switch module" id="chooser">${items.map(y=>`<option value="${y.slug}" ${y===x?'selected':''}>M${y.seq} · ${h(y.title)}</option>`).join('')}</select><button class="iconbtn" data-ui="open" data-slug="${next.slug}" aria-label="Next module">${icon('right')}</button></div></div>
 <section class="ui-heading"><div class="ui-label">${h(x.group)} &nbsp; / &nbsp; M${x.seq}</div><div class="ui-row"><h1>${h(x.title)}</h1><div id="vote-row">${decisionButtons(x)}</div></div><div class="ui-row"><p>${h(x.hook)}</p><div class="ui-actions"><button data-ui="why" class="ui-bare">Teaching notes</button><button data-ui="reset" class="ui-bare">↻ Restart</button></div></div></section>
 <div class="ui-mount ${slug}" id="activity"></div><footer class="ui-row ui-pager"><button data-ui="review">Review decisions</button><button class="primary" data-ui="open" data-slug="${next.slug}">Next · ${h(next.title)} →</button></footer></div>`;
 $('#chooser').onchange=e=>launch(e.target.value);$('#component').textContent=x.css;const root=$('#activity');abort=new AbortController();let signal=abort.signal;
 scrollTo(0,0);
 try{
 const cleanUp=await REGISTRY[slug](root,{user:{id:1,name:'Demo',role:x.role,hideXp:true},signal,toast:s=>{if(!signal.aborted)toast(s)}});
 if(turn!==rev){if(typeof cleanUp==='function')cleanUp();return}cleanup=cleanUp;
 }catch(e){if(signal.aborted)return;root.textContent='This module did not load. Restart or return to the collection.';root.classList.add('ui-error');console.error(e)}
}
function update(){write();header();if(current)$('#vote-row').innerHTML=decisionButtons(current);else list();if(!saved)toast('Browser storage unavailable. Export a backup before leaving.')}
function remember(){historyStack.push(JSON.stringify(decisions));if(historyStack.length>80)historyStack.shift()}
function popup(title,body){modal.className='ui-dialog';modal.innerHTML=`<div class="ui-row"><h2 id="modal-heading">${h(title)}</h2><button class="iconbtn" data-ui="close" aria-label="Close">${icon('close')}</button></div>${body}`;if(!modal.open)modal.showModal();modal.scrollTop=0}
function download(name,content,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
function backup(){return JSON.stringify({format:'ddfizz-review-1',decisions},null,2)}
function decisionList(){return ['# DDFizz · Module review','',...items.map(x=>`- M${x.seq} · ${x.title} · ${states[vote(x.slug)]||'Undecided'}${decisions[x.slug]?.note?' — '+decisions[x.slug].note.replace(/[\n\r]+/g,' '):''}`),'','Design review only. No deployment authorised.'].join('\n')}
let importData;
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-ui]');if(!b||b.disabled||b.closest('#activity'))return;
 const {ui,slug,value}=b.dataset,x=bySlug(slug);
 switch(ui){
 case 'library':case 'review':filter='All';group='All';query='';change(ui);break;
 case 'group':group=b.dataset.group;draw();break;
 case 'clear':filter='All';group='All';query='';draw();break;
 case 'theme':theme=theme==='dark'?'light':'dark';write();header();break;
 case 'open':launch(slug);break;
 case 'reset':launch(current.slug);break;
 case 'vote':remember();decisions[slug]={note:decisions[slug]?.note||'',vote:vote(slug)===value?'':value};update();if(saved)toast(`${states[vote(slug)]||'Cleared'} · ${x.title}`);break;
 case 'note':popup(`M${x.seq} · Design note`,`<p>What would you change in ${h(x.title)}? Leave out student details.</p><textarea maxlength="2000" aria-label="Design note" id="design-note">${h(decisions[slug]?.note||'')}</textarea><button class="primary" data-ui="save-note" data-slug="${slug}">Save note</button>`);$('#design-note').focus();break;
 case 'save-note':remember();decisions[slug]={note:$('#design-note').value.trim(),vote:vote(slug)};modal.close();update();break;
 case 'undo':if(historyStack.length){decisions=JSON.parse(historyStack.pop());update()}break;
 case 'close':modal.close();break;
 case 'help':popup('Module studio',`<p>${items.length} independent prototypes. Try a module, then mark it Keep, Later or Reject. Review shows your whole selection.</p><p>Switching or restarting a module clears the current exercise. The studio stores review decisions and notes in this browser when available. It never saves student answers.</p><p>Export a backup before moving the file. The source download contains only the modules marked Keep. Nothing is published or sent.</p>`);break;
 case 'why':popup(current.title,`<p>${h(current.focus)}</p><p><strong>A different problem</strong><br>${h(current.test)}</p><p><strong>Watch for</strong><br>${h(current.risk)}</p><p class="ui-tiny">Idea Lab · ${current.ideas.join(' / ')}</p><p class="ui-tiny">Related examples &amp; research &nbsp; ${current.refs.map(z=>`<a href="${h(z.url)}" target="_blank" rel="noopener noreferrer">${h(z.name)}</a>`).join(', ')}</p>`);break;
 case 'export':popup('Export your choices',`<p>${tally('keep')} of ${items.length} modules marked Keep. ${tally('keep')?'The source ZIP excludes notes and student responses.':'Choose Keep on at least one module to enable the source ZIP.'}</p><div class="ui-stack"><button class="primary" data-ui="package" ${tally('keep')?'':'disabled'}>Download kept modules (.zip)</button><button data-ui="report">Download decision list (.md)</button><button data-ui="backup">Back up review (.json)</button><button data-ui="restore">Restore review</button></div><p class="ui-quiet">The backup contains design notes and choices only. No account is required.</p>`);break;
 case 'report':download('DDFizz decisions.md',decisionList(),'text/markdown;charset=utf-8');break;
 case 'backup':download('DDFizz review.json',backup());break;
 case 'restore':$('#backup-file').value='';$('#backup-file').click();break;
 case 'confirm':if(importData){remember();decisions=importData;importData=null;modal.close();update();toast('Review restored')}break;
 case 'package':packageKept();break;
 }
});
$('#backup-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;importData=null;try{if(f.size>1000000)throw Error();const v=JSON.parse(await f.text());if(v.format!=='ddfizz-review-1')throw Error();importData=clean(v.decisions);popup('Restore review?',`<p>Replace the current decisions with this backup? You can undo it in Review.</p><button data-ui="confirm" class="primary">Restore</button> <button data-ui="close">Cancel</button>`)}catch{popup('Invalid backup','<p>Choose the JSON file from Back up review. Nothing has changed.</p>')}};
readLocal();draw();
