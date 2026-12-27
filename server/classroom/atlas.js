import { esc } from './utils.js'
function atlasPage(items) {
 const curves = Array.from({length: 15}, (_, index) => {
  const height = 224 - index * 14;
  const end = 490 - index * 19;
  return `<path d="M46 220 Q${(46 + end) / 2} ${220 - height * 1.75} ${end} 220"/>`;
 }).join('');
 const arrow = '<svg class="atl-arrow" width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.6"/></svg>';
 const rows = items.map(({id, title, count, done, due, xp}, index) => {
  const total = Number(count);
  const solved = Number(done);
  const progress = total > 0 && Number.isFinite(total) && Number.isFinite(solved)
   ? Math.round(100 * Math.max(0, Math.min(1, solved / total)))
   : 0;
  return `<li class="atl-entry">
   <button type="button" class="atl-open" data-atlas-id="${esc(id)}">
    <span class="atl-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
    <span class="atl-name">
     <strong>${esc(title)}</strong>
     ${due ? `<span class="atl-due">Сдать до ${esc(due)}</span>` : ''}
    </span>
    <span class="atl-progress">
     <span>Решено ${esc(done)} из ${esc(count)}</span>
     <span class="atl-track" aria-hidden="true"><span style="--atl-progress:${progress}%"></span></span>
    </span>
    <span class="atl-xp">Баллы опыта · <strong>${esc(xp)}</strong></span>
    <span class="atl-action">${arrow}</span>
   </button>
  </li>`;
 }).join('');

 return `<section class="atl-archive" lang="ru">
  <header class="atl-hero">
   <div class="atl-heading">
    <h1>Атлас<br>физики</h1>
    <p>Выбери домашнюю работу</p>
   </div>
   <svg class="atl-figure" viewBox="0 0 520 260" fill="none" aria-hidden="true" focusable="false">
    <path class="atl-grid" d="M46 28v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192m37-192v192M46 28h444M46 60h444M46 92h444M46 124h444M46 156h444M46 188h444"/>
    <path class="atl-axes" d="M46 17v203h455m-460-198 5-5 5 5m445 193 5 5-5 5m-450-5v10m74-10v6m74-6v6m74-6v6m74-6v6m74-6v6m74-6v10"/>
    <g class="atl-curves">${curves}</g>
    <path class="atl-trace" d="M46 220 Q268 -172 490 220" pathLength="1"/>
    <path class="atl-guide" d="M268 24v196M46 24h222"/>
    <g class="atl-samples"><circle cx="46" cy="220" r="3"/><circle cx="157" cy="73" r="3"/><circle cx="268" cy="24" r="5"/><circle cx="379" cy="73" r="3"/><circle cx="490" cy="220" r="3"/></g>
    <circle class="atl-pulse" cx="268" cy="24" r="12"/>
   </svg>
  </header>
  ${rows ? `<ol class="atl-index" role="list">${rows}</ol>` : '<p class="atl-empty">Домашних работ пока нет.</p>'}
 </section>`;
}

export { atlasPage }
