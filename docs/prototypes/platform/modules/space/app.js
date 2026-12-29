(function () {
  'use strict';

  const sub = (a,b) => a.map((x,i) => x-b[i]);
  const dot = (a,b) => a.reduce((s,x,i) => s+x*b[i],0);
  const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
  const unit = v => v.map(x => x/Math.hypot(...v));
  const fmt = x => x.toLocaleString('ru-RU',{maximumFractionDigits:2});
  const FORCE = 78;
  const PRESSURE_TOLERANCE_KPA = 0.05;

  // All distances are in cm. Both exercises use cuts through edge midpoints.
  function model(id, title, base, givens) {
    const n = base.length;
    const vertices = [-5,5].flatMap(y => base.map(([x,z]) => [x,y,z]));
    const names = vertices.map((_,i) => 'ABCD'[i%n] + (i>=n?'₁':''));
    const edges = [];
    const ring = base.map((_,i) => i);
    const faces = [ring,ring.map(i=>i+n)];
    function add(a,b) {
      const name = names[a]+names[b];
      const mark = 'KLM'[givens.indexOf(name)] || '';
      const point = vertices[a].map((x,i) => (x+vertices[b][i])/2);
      edges.push({a,b,name,mark,point});
    }
    for (const offset of [0,n]) for (let i=0;i<n;i++) add(i+offset,(i+1)%n+offset);
    for (let i=0;i<n;i++) {
      const j = (i+1)%n;
      faces.push([i,j,j+n,i+n]);
      add(i,i+n);
    }
    const [k,l,m] = givens.map(name => edges.find(e=>e.name===name).point);
    const normal = unit(cross(sub(l,k),sub(m,k)));
    const u = unit(sub(l,k)), v = cross(normal,u);
    const cycle = edges.map((_,i)=>i).filter(i=>Math.abs(dot(sub(edges[i].point,k),normal))<1e-8);
    const centre = [0,1,2].map(d => cycle.reduce((s,i)=>s+edges[i].point[d],0)/cycle.length);
    const relative = i => sub(edges[i].point,centre);
    const angle = i => Math.atan2(dot(relative(i),v),dot(relative(i),u));
    cycle.sort((a,b) => angle(a)-angle(b));
    const area = cycle.reduce((sum,i,j) => sum+Math.hypot(...cross(relative(i),relative(cycle[(j+1)%cycle.length])))/2,0);
    const view = [Math.atan2(normal[0],normal[2]),Math.asin(normal[1]),1,0,0];
    return {id,title,vertices,names,edges,faces,cycle,area,view,pressure:FORCE*10/area};
  }

  const models = {
    cube: model('cube','Куб',[[-5,-5],[5,-5],[5,5],[-5,5]],['BC','DD₁','A₁B₁']),
    prism: model('prism','Призма',[[4,3],[-4,3],[4,-3]],['AB','CA','A₁B₁'])
  };

  function inspect(shape, path) {
    const {cycle,edges} = shape;
    const n = cycle.length;
    if (!path.length) return {ok:false,next:edges.findIndex(e=>e.mark==='K'),text:'Начните с точки K.'};
    let possible = cycle.flatMap((_,i) => [1,-1].map(dir =>
      cycle.map((_,j) => cycle[(i+dir*j+n)%n])));
    for (const [j,id] of path.entries()) {
      const prior = possible;
      possible = prior.filter(order => order[j]===id);
      if (!possible.length) {
        const edge=edges[id], previous=edges[path[j-1]];
        let reason='Середина ребра '+edge.name+' не лежит в плоскости KLM.';
        if(cycle.includes(id)) {
          reason=previous.mark&&edge.mark?
            'Точки '+previous.mark+' и '+edge.mark+' не лежат на одной грани.':
            'Рёбра '+previous.name+' и '+edge.name+' не принадлежат одной грани. Сторона сечения должна лежать на грани.';
        }
        return {ok:false,bad:j,next:prior[0][j],text:'Шаг '+(j+1)+'. '+reason};
      }
    }
    if (path.length===n) return {ok:true,text:'Верно. Все стороны сечения лежат на гранях.'};
    return {ok:false,next:possible[0][path.length],text:'Контур ещё не завершён. Найдите следующую вершину.'};
  }

  function numberInput(value) {
    const s = String(value).trim().replace(',','.');
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }

  function pressureOK(shape,value) {
    if(!Number.isFinite(numberInput(value))) return false;
    // Align decimal places before subtraction so both endpoints are inclusive without an epsilon.
    const parts=[value,shape.pressure,PRESSURE_TOLERANCE_KPA].map(x=>String(x).trim().split(/[.,]/));
    const places=Math.max(...parts.map(([,fraction=''])=>fraction.length));
    const [answer,reference,tolerance]=parts.map(([whole,fraction=''])=>BigInt(whole+fraction.padEnd(places,'0')));
    return answer>=reference-tolerance && answer<=reference+tolerance;
  }

  function project(shape,yaw,pitch,zoom,dx=0,dy=0) {
    const c=Math.cos(yaw), s=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
    const scale = zoom*(shape.id==='cube' ? 23 : 28);
    return ([x,y,z]) => {
      const a = x*s+z*c;
      return [240+dx+scale*(x*c-z*s),220+dy+scale*(a*sp-y*cp),a*cp+y*sp];
    };
  }

  function diagram(shape, data, cam, hint, writable) {
    const {edges,vertices,names,faces} = shape;
    const transform = project(shape,...cam);
    const vs = vertices.map(transform), pts = edges.map(e=>transform(e.point));
    const xy = ([x,y]) => x+','+y;
    const line = (p,q,cls) => '<line class="'+cls+'" x1="'+p[0]+'" y1="'+p[1]+'" x2="'+q[0]+'" y2="'+q[1]+'"/>';
    const polygon = (p,cls) => '<polygon class="'+cls+'" points="'+p.map(xy).join(' ')+'"/>';
    const label = ([x,y],str,cls) => '<text class="'+cls+'" x="'+x+'" y="'+y+'">'+str+'</text>';
    const center = [0,1,2].map(j=>vs.reduce((s,p)=>s+p[j],0)/vs.length);
    const visible = faces.filter(f => {
      const [a,b,c] = f.map(i=>vs[i]);
      const normal = cross(sub(b,a),sub(c,a));
      return normal[2]*dot(normal,sub(a,center))>0;
    });
    const front = e=>visible.some(f=>f.includes(e.a)&&f.includes(e.b));
    let svg = visible.map((f,i)=>polygon(f.map(i=>vs[i]),'sp-face sp-plane-'+i)).join('');
    for (const e of edges) if(!front(e)) svg+=line(vs[e.a],vs[e.b],'sp-back');
    const path = data.path, verdict = inspect(shape,path);
    const diagnostic = data.checked||hint;
    if (data.checked && verdict.ok) svg+=polygon(path.map(i=>pts[i]),'sp-cut');
    for (const e of edges) if(front(e)) svg+=line(vs[e.a],vs[e.b],'sp-front');
    for (let j=1;j<path.length;j++) svg+=line(pts[path[j-1]],pts[path[j]],diagnostic && verdict.bad===j?'sp-error':'sp-trace');
    if(path.length>2) svg+=line(pts[path.at(-1)],pts[path[0]],data.checked&&verdict.ok?'sp-trace':'sp-close');
    vs.forEach(([x,y],i)=>{
      const d = Math.hypot(x-center[0],y-center[1])||1;
      svg+=label([x+16*(x-center[0])/d,y+16*(y-center[1])/d],names[i],'sp-name');
    });
    pts.map((p,i)=>({p,i})).sort((a,b)=>a.p[2]-b.p[2]).forEach(({p,i})=>{
      const j = path.indexOf(i), e=edges[i];
      const cls = diagnostic && j===verdict.bad?' wrong':j>=0?' picked':e.mark?' given':'';
      svg+='<g class="sp-point'+cls+'" transform="translate('+p[0]+' '+p[1]+')" '+'data-point="'+i+'" '+(writable?'data-edge="'+i+'"':'')+'>'+
        '<title>'+ (e.mark?e.mark+' · ':'')+e.name+'</title>'+
        (hint&&verdict.next===i?'<circle class="sp-halo" r="20"/>':'')+
        '<circle class="sp-dot" r="'+(e.mark||j>=0?13:7)+'"/>'+
        label([0,0],e.mark||(j>=0?j+1:''),'sp-mark')+'<circle r="17" class="sp-hit"/></g>';
    });
    return svg;
  }

  function advice(shape,check) {
    const step = check.bad==null?'':'Уберите точки начиная с шага '+(check.bad+1)+'. ';
    if (check.next==null) return step;
    const rule = shape.id==='cube'?
      'Центр тяжести треугольника KLM совпадает с центром куба. Найдите точки, симметричные K, L и M относительно центра.':
      'Точка M находится над K. Через L проведите прямую, параллельную KM.';
    return step+rule+' Следующая вершина может лежать в середине ребра '+shape.edges[check.next].name+'.';
  }

  function readData(record,shape) {
    const src = record?.[shape.id] || {};
    const path = Array.isArray(src.path) ? [...new Set(src.path.filter(i=>Number.isInteger(i)&&i>=0&&i<shape.edges.length))] : [];
    return {path, checked:src.checked===true, answer:typeof src.answer==='string'?src.answer.slice(0,24):'',
      submitted:src.submitted===true,
      attempt:typeof src.attempt==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(src.attempt)?src.attempt:'',
      tries:Number.isSafeInteger(src.tries)&&src.tries>=0?src.tries:0};
  }

  function revisionOf(record,id) {
    const revision = record?.[id]?.revision;
    return Number.isSafeInteger(revision)&&revision>=0?revision:0;
  }

  function mount(root,api) {
    const role=api.user.role, edit=role==='student';
    if (!['student','parent','teacher'].includes(role)||!api.studentId) {
      root.textContent=role==='assistant'?'Построения видят ученик, его родитель и преподаватель.':'Пока нет учеников для просмотра.';
      return ()=>{};
    }
    const esc=s=>api.esc(s);
    const q=s=>root.querySelector(s);
    const button=(act,title,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+attrs+'>'+title+'</button>';
    const home=()=>[0.55,0.43,1,0,0];
    let sid=api.studentId;
    if (role==='teacher'&&api.students.some(s=>s.id===api.params?.studentId)) sid=api.params.studentId;
    let shape, data, revision, hint=false, cam=home(), drag=null, live=true;
    let pending=0, queue=Promise.resolve(), problem='', reporting=false;
    const select=role==='teacher'?'<label>Ученик <select class="sp-student">'+api.students.map(s=>
      '<option value="'+esc(s.id)+'" '+(sid===s.id?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>':'';
    root.innerHTML=`<div class="sp-shell">
      <div class="row sp-toolbar">
        <div role="group" aria-label="Фигура">${button('cube','Куб')}${button('prism','Призма')}</div>
        ${select}<span class="sp-status muted" role="status"></span>
      </div>
      <div class="sp-announce" role="status" aria-live="polite" aria-atomic="true"></div>
      <div class="row sp-notice" role="alert" hidden></div>
      <div class="sp-layout">
        <div class="sp-drawing">
          <div class="sp-board">
            <svg viewBox="0 0 480 440" tabindex="0" role="img" aria-label="Объёмная модель. Вращайте мышью или стрелками. Для перемещения удерживайте Shift."></svg>
          </div>
          <div class="row sp-camera">
            ${button('home','Исходный вид')}
            ${button('out','−','','aria-label="Уменьшить"')}
            ${button('in','+','','aria-label="Увеличить"')}
            ${button('normal','Вид на сечение','','hidden')}
          </div>
          <div class="sp-manual muted">Вращайте мышью или стрелками. Чтобы сдвинуть фигуру, удерживайте Shift.</div>
        </div>
        <div class="sp-panel"></div>
      </div>
    </div>`;
    const svg=q('svg'), panel=q('.sp-panel'), status=q('.sp-status'), notice=q('.sp-notice');
    const done=()=>data.checked&&inspect(shape,data.path).ok;
    const solved=()=>done()&&data.submitted&&pressureOK(shape,data.answer);

    function draw() {
      svg.innerHTML=diagram(shape,data,cam,hint,edit&&!done());
    }
    function physics() {
      const hex=shape.id==='cube';
      const construction=hex?
        'Сторона правильного шестиугольника равна половине диагонали грани, то есть 5√2 см. Разбейте сечение на шесть равносторонних треугольников. Их общая площадь равна 75√3 см².':
        'KL — средняя линия треугольника ABC. Её длина равна половине гипотенузы BC, то есть 5 см. Площадь прямоугольника равна 5 · 10 = 50 см².';
      const answer=esc(data.answer);
      const correct=solved();
      const response=data.submitted?'Ответ ученика · '+answer+' кПа':
        answer?'Черновик ученика · «'+answer+'». Ответ ещё не отправлен.':'Ответ ещё не отправлен.';
      const form=edit&&!correct?
        `<form class="row sp-form"><label>p = <input maxlength="24" inputmode="decimal" autocomplete="off" aria-label="Давление в килопаскалях" value="${answer}"> кПа</label>
          <button type="submit" class="primary">Проверить ответ</button></form>`:
        '<p>'+response+'</p>';
      const feedback=correct?
        '<p class="sp-good">Верно. p = F / S '+(hex?'≈':'=')+' '+FORCE+' / '+fmtAreaSI()+' Па '+(hex?'≈':'=')+' '+shape.pressure.toFixed(1).replace('.',',')+' кПа.</p>':
        '<p class="sp-bad">Ответ неверен. Разделите площадь в см² на 10 000. Затем разделите силу на площадь в м². Ответ получится в паскалях. В 1 кПа ровно 1000 Па.</p>';
      return `<section class="sp-physics">
        <h3>Давление штампа</h3>
        <p>Рабочая поверхность штампа в точности совпадает с сечением. Штамп давит на плиту перпендикулярно её поверхности с силой ${FORCE} Н. Чему равно среднее давление с точностью до 0,1 кПа?</p>
        <p class="muted">Допуск ±${fmt(PRESSURE_TOLERANCE_KPA)} кПа от расчётного значения до округления. Обе границы включены.</p>
        <details><summary>Как найти площадь</summary><p>${construction}</p></details>
        ${form}
        <div class="sp-feedback" role="status">${data.submitted?feedback:''}</div>
        ${edit&&correct?button('study','Повторить тему «Давление»','quiet'):''}
      </section>`;
    }
    function fmtAreaSI() {
      return (shape.area/10000).toLocaleString('ru-RU',{maximumFractionDigits:6});
    }
    function render() {
      const {edges}=shape, {path,checked}=data;
      const check=inspect(shape,path), complete=checked&&check.ok;
      const focus=root.contains(document.activeElement)?document.activeElement.dataset.act:null;
      for(const id of Object.keys(models)) q('[data-act="'+id+'"]').setAttribute('aria-pressed',String(shape.id===id));
      q('[data-act="normal"]').hidden=!complete;
      const edgeName=i=>edges[i].mark||edges[i].name;
      const editPath=edit&&!complete;
      const choices=edges.map((e,i)=>{
        const j=path.indexOf(i), selected=j>=0;
        const tone=(hint||checked)&&j===check.bad?'sp-mistake':hint&&check.next===i?'sp-next':selected?'sp-chosen':'';
        const title=(e.mark?e.mark+' · ':'')+e.name;
        return button('edge-'+i,title,tone,'aria-pressed="'+selected+'" aria-label="'+title+(selected?', шаг '+(j+1):', середина ребра')+'"');
      }).join('');
      const route=path.map(edgeName).join(' → ')+(complete?' → '+edgeName(path[0]):'');
      const geometry=shape.id==='cube'?'Ребро куба равно 10 см.':'Высота прямой призмы равна 10 см. Катеты основания AB = 8 см, AC = 6 см, угол A прямой.';
      const fix=(checked||hint)&&check.bad!=null?button('fix','Исправить шаг '+(check.bad+1)):'';
      const prompt=complete?'Сечение построено':edit?'Постройте сечение':'Построение ученика';
      const solution=shape.id==='cube'?'Правильный шестиугольник':'Прямоугольник';
      panel.innerHTML=`<div class="eyebrow">Плоскость KLM</div>
        <h3>${prompt}</h3>
        <p>${geometry} Точками отмечены середины рёбер.</p>
        ${editPath?'<p>Обойдите контур через K, L и M. Выбирайте точки на модели или кнопками ниже. При проверке контур замкнётся.</p>':''}
        <div class="sp-route">${route||(edit?'Начните с K, L или M.':'Ученик ещё не начал построение.')}</div>
        ${editPath?`<div class="sp-choices" role="group" aria-label="Середины рёбер">${choices}</div>
          <div class="row sp-actions">
            ${button('undo','Шаг назад','quiet',path.length?'':'disabled')}
            ${button('clear','Очистить','quiet',path.length?'':'disabled')}
            ${button('hint','Подсказка','quiet')}
          </div>`:''}
        <div class="row sp-check">
          ${editPath?button('check','Проверить сечение','primary'):''}
          ${edit&&complete?button('again','Построить заново','quiet'):''}
          <span class="muted">Проверок сечения · ${data.tries}</span>
        </div>
        <div class="sp-diagnosis">
          ${complete?'<p class="sp-good">'+solution+' · S '+(shape.id==='cube'?'≈':'=')+' '+fmt(shape.area)+' см²</p>':
            checked||hint?'<p class="'+(check.bad==null?'':'sp-bad')+'">'+(check.ok?'Все вершины выбраны. Проверьте сечение.':check.text)+'</p>':''}
          ${hint&&!check.ok?'<p class="sp-advice">'+advice(shape,check)+'</p>':''}
          ${editPath?fix:''}
        </div>
        ${complete?physics():''}`;
      draw();
      if (focus) q('[data-act="'+focus+'"]')?.focus({preventScroll:true});
    }

    function announce(text) { q('.sp-announce').textContent=text; }
    function showProblem(kind) {
      problem=kind;
      if(!live) return;
      const messages={
        save:'Черновик на экране. Не удалось сохранить изменения.',
        conflict:'В другой вкладке сохранён новый вариант. Ваш черновик остался на экране. Открытие сохранённой версии заменит его.',
        result:'Построение и ответ сохранены. Не удалось записать результат в карту навыков.'
      };
      notice.hidden=!kind;
      notice.innerHTML=kind?'<span>'+messages[kind]+'</span>'+
        (kind==='conflict'?button('reload','Открыть сохранённую версию'):button('retry',kind==='result'?'Повторить запись результата':'Повторить сохранение')):'';
      if (kind) status.textContent=kind==='result'?'Ответ сохранён':'Есть несохранённые изменения';
      const input=q('input');
      if(input) input.readOnly=!!kind||reporting;
    }

    function eventFor(item,pupil,snapshot) {
      if(!snapshot.attempt||!snapshot.submitted||!snapshot.checked||!inspect(item,snapshot.path).ok||
          !Number.isFinite(numberInput(snapshot.answer))) return null;
      const correct=pressureOK(item,snapshot.answer);
      return {id:'space-'+pupil+'-'+item.id+'-'+snapshot.attempt,studentId:pupil,skill:10,correct,
        label:item.title+' · давление штампа',
        detail:'Переведите площадь сечения из см² в м². Среднее давление равно перпендикулярной силе, делённой на площадь контакта.',
        points:correct?1:0};
    }
    function reviewStatus(record) {
      const last=record?.last;
      status.textContent=typeof last==='string'&&Object.hasOwn(models,last)?
        'Только просмотр · Последнее изменение в задании «'+models[last].title+'»':'Только просмотр';
    }
    function load(id) {
      const record=api.get(sid,{});
      const key=id??record?.last;
      shape=typeof key==='string'&&Object.hasOwn(models,key)?models[key]:models.cube;
      revision=revisionOf(record,shape.id);
      data=readData(record,shape);
      hint=false;
      drag=null;
      showProblem('');
      if(edit) status.textContent='Автосохранение включено';
      else reviewStatus(record);
      render();
      const event=edit&&eventFor(shape,sid,data);
      if(event&&!api.results().some(r=>r.id===event.id)) showProblem('result');
    }

    // Store the exact path before publishing the related pressure outcome.
    // Serial writes preserve rapid edits. A stale tab cannot replace a newer path.
    function save(publish=false,onlyResult=false) {
      const pupil=sid, id=shape.id, snapshot={...data,path:[...data.path]};
      const event=publish&&eventFor(shape,pupil,snapshot);
      if(event) reporting=true;
      const input=q('input');
      if(input) input.readOnly=reporting;
      pending++;
      status.textContent='Сохраняем…';
      queue=queue.then(async()=>{
        if(problem) return;
        if(!onlyResult) {
          let conflict=false;
          try {
            const committed=await api.update(pupil,old=>{
              if(revisionOf(old,id)!==revision) {
                conflict=true;
                throw new Error('Section revision changed');
              }
              return {...old,last:id,[id]:{...snapshot,revision:revision+1}};
            });
            revision=revisionOf(committed,id);
          } catch {
            showProblem(conflict?'conflict':'save');
            return;
          }
        }
        if(event) {
          try { await api.result(event); }
          catch { showProblem('result'); }
        }
      }).finally(()=>{
        pending--;
        if(event) reporting=false;
        if(live&&!pending&&!problem) {
          status.textContent='Сохранено';
          const field=q('input');
          if(field) field.readOnly=false;
        }
      });
      return queue;
    }
    function change(path,guide=false) {
      data={...data,path,checked:false,submitted:false,answer:'',attempt:''};
      hint=guide;
      render();
      const guidance=guide?advice(shape,inspect(shape,path)):'';
      announce((path.length?'Шаг '+path.length+'. Выбрано ребро '+shape.edges[path.at(-1)].name+'. ':'Контур пуст. ')+guidance);
      save();
    }
    function choose(i) {
      if(!edit||problem||reporting||done()||!Number.isInteger(i)||!shape.edges[i]) return;
      if(data.path[0]===i&&data.path.length>=3) return checkPath();
      if(data.path.at(-1)===i) return change(data.path.slice(0,-1));
      if(data.path.includes(i)) {
        const message='Эта вершина уже выбрана. Чтобы отменить последний шаг, нажмите «Шаг назад».';
        announce(message);
        api.toast(message);
        return;
      }
      change([...data.path,i]);
    }
    function checkPath() {
      if(data.checked) {
        hint=true;
        render();
        announce(inspect(shape,data.path).text+' '+advice(shape,inspect(shape,data.path)));
        return;
      }
      data.checked=true;
      data.tries++;
      hint=false;
      render();
      const check=inspect(shape,data.path);
      announce(check.text+(check.ok?' Найдите давление штампа.':''));
      if(check.ok) q('input')?.focus();
      else q('[data-act="fix"]')?.focus({preventScroll:true});
      save();
    }

    async function click(e) {
      const act=e.target.closest('button')?.dataset.act;
      if(!act) return;
      if(act==='home') {cam=home(); draw(); return;}
      if(act==='normal'&&done()) {cam=[...shape.view]; draw(); return;}
      if(act==='in'||act==='out') {
        cam[2]=Math.max(0.65,Math.min(1.5,cam[2]+(act==='in'?0.1:-0.1)));
        draw();
        return;
      }
      if(act==='retry'&&edit&&problem&&!pending&&problem!=='conflict') {
        const onlyResult=problem==='result';
        showProblem('');
        await save(data.submitted,onlyResult);
        return;
      }
      if(act==='reload'&&problem==='conflict'&&!pending) {load(shape.id); return;}
      if(problem) { notice.querySelector('button')?.focus(); return; }
      if(Object.hasOwn(models,act)||act==='study') {
        while(pending) await queue;
        if(!live||problem) return;
        if(act==='study') { if(edit&&solved()) api.go('study',{skill:10}); return; }
        if(act===shape.id) return;
        cam=home();
        load(act);
        return;
      }
      if(!edit||reporting) return;
      if(act==='again') {cam=home(); change([]); return;}
      if(done()) return;
      if(act==='check') checkPath();
      if(act==='hint') {
        hint=true;
        render();
        const check=inspect(shape,data.path);
        announce(check.ok?'Все вершины выбраны. Проверьте сечение.':check.text+' '+advice(shape,check));
      }
      if(act==='fix') {
        const check=inspect(shape,data.path);
        if(check.bad!=null) {
          change(data.path.slice(0,check.bad),true);
          if(check.next!=null) q('[data-act="edge-'+check.next+'"]')?.focus({preventScroll:true});
        }
      }
      if(act==='clear') change([]);
      if(act==='undo') change(data.path.slice(0,-1));
      if(act.startsWith('edge-')) choose(+act.slice(5));
    }

    function onInput(e) {
      if(e.target!==q('input')||!edit||problem||reporting||!done()||solved()) return;
      data.answer=e.target.value.slice(0,24);
      data.submitted=false;
      data.attempt='';
      q('.sp-feedback').textContent='';
      save();
    }
    async function submit(e) {
      e.preventDefault();
      if(!edit||problem||reporting||!done()||solved()) return;
      const field=q('input'), value=field.value.trim().slice(0,24);
      if(!Number.isFinite(numberInput(value))) {
        q('.sp-feedback').textContent='Введите число в кПа. Дробную часть можно отделить запятой или точкой.';
        field.focus();
        return;
      }
      if(data.submitted&&data.answer===value) { field.focus(); return; }
      data.answer=value;
      data.submitted=true;
      data.attempt=api.uid();
      render();
      announce(solved()?'Давление найдено верно.':'Проверьте единицы площади и давления.');
      if(!solved()) q('input')?.focus({preventScroll:true});
      else q('[data-act="study"]')?.focus({preventScroll:true});
      await save(true);
    }

    function start(e) {
      if(e.button!==0||drag) return;
      const edge=e.target.closest('[data-edge]')?.dataset.edge;
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,edge,pan:e.shiftKey,cam:[...cam]};
      svg.setPointerCapture(e.pointerId);
    }
    function pose(initial,dx,dy,pan) {
      if(pan) {
        const factor=480/Math.max(1,svg.clientWidth);
        cam[3]=Math.max(-180,Math.min(180,initial[3]+dx*factor));
        cam[4]=Math.max(-160,Math.min(160,initial[4]+dy*factor));
      } else {
        cam[0]=initial[0]-dx/100;
        cam[1]=initial[1]+dy/100;
      }
      draw();
    }
    function move(e) {
      if(drag?.id!==e.pointerId) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5) return;
      drag.moved=true;
      pose(drag.cam,dx,dy,drag.pan);
    }
    function end(e) {
      if(drag?.id!==e.pointerId) return;
      const d=drag;
      if(e.type==='pointerup') move(e);
      drag=null;
      if(e.type==='pointerup'&&!d.pan&&!d.moved&&d.edge!=null) choose(+d.edge);
    }
    function key(e) {
      const delta={ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]};
      if(!Object.hasOwn(delta,e.key)) return;
      e.preventDefault();
      pose(cam,...delta[e.key],e.shiftKey);
    }
    function highlight(e) {
      const act=e.target.closest('[data-act]')?.dataset.act;
      if(!act?.startsWith('edge-')) return;
      q('[data-point="'+Number(act.slice(5))+'"]')?.classList.toggle('sp-highlight',e.type==='focusin'||e.type==='pointerover');
    }
    const events=[[root,'click',click],[root,'submit',submit],[root,'input',onInput],
      [svg,'pointerdown',start],[svg,'pointermove',move],[svg,'pointerup',end],
      [svg,'pointercancel',end],[svg,'lostpointercapture',end],[svg,'keydown',key],
      [panel,'focusin',highlight],[panel,'focusout',highlight],[panel,'pointerover',highlight],[panel,'pointerout',highlight],
      [q('.sp-student'),'change',e=>{
        if(role!=='teacher'||!api.students.some(s=>s.id===e.target.value)) return;
        sid=e.target.value;
        cam=home();
        load();
      }]];
    load(api.params?.shape);
    for(const [el,type,fn] of events) el?.addEventListener(type,fn);
    const unwatch=api.watch(()=>{
      if(!live||pending||problem) return;
      const record=api.get(sid,{});
      if(!edit) reviewStatus(record);
      if(revisionOf(record,shape.id)===revision) return;
      if(edit&&q('input:focus')) {showProblem('conflict'); return;}
      load(shape.id);
    });
    return ()=>{
      live=false;
      unwatch();
      for(const [el,type,fn] of events) el?.removeEventListener(type,fn);
      if(drag&&svg.hasPointerCapture(drag.id)) svg.releasePointerCapture(drag.id);
      drag=null;
    };
  }

  DD.register('space',{mount});
})();
