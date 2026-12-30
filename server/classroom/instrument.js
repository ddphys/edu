
const instrumentPage = (() => {
  const gravity = 9.81;
  const interval = 0.2;
  const initial = { speed: 18, angle: 42, height: 2 };
  const number = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false
  });
  const format = value => number.format(value);
  const instances = new WeakMap();
  const controls = [
    { name: 'speed', symbol: 'v₀', label: 'Начальная скорость', unit: 'м/с', max: 32, step: 0.5 },
    { name: 'angle', symbol: 'α', label: 'Угол к горизонту', unit: '°', max: 90, step: 1 },
    { name: 'height', symbol: 'h₀', label: 'Начальная высота', unit: 'м', max: 20, step: 0.5 }
  ];

  function flight({ speed, angle, height }) {
    const radians = angle * Math.PI / 180;
    const vx = angle === 90 ? 0 : speed * Math.cos(radians);
    const vy = speed * Math.sin(radians);
    const apex = vy / gravity;
    const duration = (vy + Math.sqrt(vy ** 2 + 2 * gravity * height)) / gravity;
    const peak = height + vy ** 2 / (2 * gravity);
    const distance = vx * duration;
    const position = time => ({
      x: vx * time,
      y: time >= duration ? 0 : Math.max(0, height + vy * time - gravity * time ** 2 / 2)
    });
    return { apex, peak, distance, duration, position };
  }

  function axisStep(extent, divisions) {
    const target = extent / divisions;
    const power = 10 ** Math.floor(Math.log10(target));
    return [1, 2, 2.5, 5, 10].find(value => value * power >= target) * power;
  }

  function grid(extent, divisions) {
    const step = axisStep(extent * 1.10, divisions);
    const count = Math.ceil(extent * 1.10 / step);
    return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
  }

  function drawPlot(state, width, height) {
    const { plot, model } = state;
    if (!width || !height) return;
    const left = width < 440 ? 38 : 49;
    const top = 25;
    const right = width - 21;
    const ground = height - 34;
    const xGrid = grid(Math.max(model.distance, 5), width < 440 ? 4 : 7);
    const yGrid = grid(Math.max(model.peak, 3), width < 440 ? 4 : 5);
    const x = value => left + value / xGrid.max * (right - left);
    const y = value => ground - value / yGrid.max * (ground - top);
    const xTick = (value, label) => {
      const a = x(value);
      return `<path class="inst-grid-line" d="M${a} ${top}V${ground + 4}"/><text x="${a}" y="${ground + 18}" text-anchor="middle">${label}</text>`;
    };
    const yTick = (value, label) => {
      const b = y(value);
      return `<path class="inst-grid-line" d="M${left - 4} ${b}H${right}"/><text x="${left - 8}" y="${b + 4}" text-anchor="end">${label}</text>`;
    };
    const tick = value => String(Number(value.toPrecision(6))).replace('.', ',');
    const minorX = [];
    const minorY = [];
    for (let index = 1; index < xGrid.ticks.length * 4 - 4; index++) {
      if (index % 4) minorX.push(`M${x(index * xGrid.ticks[1] / 4)} ${top}V${ground}`);
    }
    for (let index = 1; index < yGrid.ticks.length * 4 - 4; index++) {
      if (index % 4) minorY.push(`M${left} ${y(index * yGrid.ticks[1] / 4)}H${right}`);
    }

    const point = time => {
      const position = model.position(time);
      return [x(position.x), y(position.y)];
    };
    const path = end => {
      if (end <= 0) return '';
      const start = point(0);
      const finish = point(end);
      const mid = point(end / 2);
      const controlX = 2 * mid[0] - (start[0] + finish[0]) / 2;
      const controlY = 2 * mid[1] - (start[1] + finish[1]) / 2;
      return `M${start.join(' ')}Q${controlX} ${controlY} ${finish.join(' ')}`;
    };

    const dots = [];
    for (let index = 0; index * interval < model.duration; index++) {
      const time = index * interval;
      const [cx, cy] = point(time);
      dots.push(`<circle class="inst-strobe${time > model.apex ? ' inst-strobe-falling' : ''}" cx="${cx}" cy="${cy}" r="2.55"/>`);
    }
    const [apexX, apexY] = point(model.apex);
    const groundTicks = Array.from({ length: 60 }, (_, i) => {
      const at = left + i * (right - left) / 60;
      return `M${at} ${ground}l-4 6`;
    }).join('');
    plot.setAttribute('viewBox', `0 0 ${width} ${height}`);
    plot.innerHTML = `
      <g class="inst-grid">
        <path class="inst-grid-minor" d="${minorX.join('')}${minorY.join('')}"/>
        ${xGrid.ticks.map((value, index) => xTick(value, index ? tick(value) : '')).join('')}
        ${yGrid.ticks.map(value => yTick(value, tick(value))).join('')}
        <path class="inst-ground" d="M${left} ${top}V${ground}H${right}"/>
        <path class="inst-ground-marks" d="${groundTicks}"/>
        <text x="${left}" y="14">Высота, м</text>
        <text x="${right}" y="${height - 1}" text-anchor="end">Расстояние, м</text>
      </g>
      <path class="inst-apex" d="M${left} ${apexY}H${apexX}V${ground}"/>
      <path class="inst-forecast" d="${path(model.duration)}"/>
      <path class="inst-trace-halo"/><path class="inst-trace"/>
      ${dots.join('')}
      <circle class="inst-cursor-ring" r="8"/>
      <circle class="inst-cursor-dot" r="3"/>
    `;
    state.chart = {
      point,
      path,
      dots: plot.querySelectorAll('.inst-strobe'),
      halo: plot.querySelector('.inst-trace-halo'),
      trace: plot.querySelector('.inst-trace'),
      rings: plot.querySelectorAll('.inst-cursor-ring, .inst-cursor-dot')
    };
    updatePlot(state);
  }

  function updatePlot({ chart, time }) {
    if (!chart) return;
    const trace = chart.path(time);
    chart.trace.setAttribute('d', trace);
    chart.halo.setAttribute('d', trace);
    chart.dots.forEach((dot, i) => dot.classList.toggle('inst-exposed', i * interval <= time));
    const [x, y] = chart.point(time);
    chart.rings.forEach(ring => {
      ring.setAttribute('cx', x);
      ring.setAttribute('cy', y);
    });
  }

  function update(state) {
    const { root, model, time, timeline, play, outputs } = state;
    const { x, y } = model.position(time);
    timeline.value = model.duration ? String(time / model.duration * 1000) : '0';
    timeline.style.setProperty('--inst-fill', `${Number(timeline.value) / 10}%`);
    timeline.setAttribute('aria-valuetext', `${format(time)} с из ${format(model.duration)} с`);
    outputs.time.textContent = format(time);
    outputs.x.textContent = format(x);
    outputs.y.textContent = format(y);
    outputs.elapsed.textContent = `${format(time)} с`;
    const action = state.frame !== null ? 'pause' : time > 0 && time < model.duration ? 'resume' : 'play';
    const label = play.querySelector('.inst-play-label');
    if (play.dataset.instMode !== action) label.textContent = { pause: 'Пауза', resume: 'Продолжить', play: 'Пуск' }[action];
    play.dataset.instMode = action;
    root.dataset.instRunning = String(state.frame !== null);
    updatePlot(state);
  }

  function stop(state) {
    if (state.frame !== null) cancelAnimationFrame(state.frame);
    state.frame = null;
  }

  function resetModel(state, preview) {
    stop(state);
    const { root, outputs, timeline, play } = state;
    const values = {};
    controls.forEach(({ name, unit, max }) => {
      const slider = root.querySelector(`[data-inst-param="${name}"]`);
      values[name] = Number(slider.value);
      slider.style.setProperty('--inst-fill', `${values[name] / max * 100}%`);
      slider.setAttribute('aria-valuetext', `${values[name].toLocaleString('ru-RU')}${unit === '°' ? '' : ' '}${unit}`);
      outputs[name].textContent = slider.getAttribute('aria-valuetext');
    });
    state.model = flight(values);
    const { duration, distance, peak } = state.model;
    state.time = preview ? duration : 0;
    timeline.disabled = play.disabled = duration === 0;
    outputs.duration.textContent = format(duration);
    outputs.distance.textContent = format(distance);
    outputs.peak.textContent = format(peak);
    outputs.total.textContent = `${format(duration)} с`;
    drawPlot(state, state.plot.clientWidth, state.plot.clientHeight);
    update(state);
  }

  function playFlight(state) {
    if (!state.model.duration) return;
    if (state.time >= state.model.duration) state.time = 0;
    const start = performance.now() - state.time * 1000;
    function frame(now) {
      if (!state.root.isConnected) {
        state.frame = null;
        return;
      }
      state.time = Math.min(state.model.duration, Math.max(0, (now - start) / 1000));
      state.frame = state.time < state.model.duration ? requestAnimationFrame(frame) : null;
      update(state);
    }
    state.frame = requestAnimationFrame(frame);
    update(state);
  }

  function mount(root) {
    if (instances.has(root)) return instances.get(root);
    const state = {
      root,
      plot: root.querySelector('.inst-plot'),
      timeline: root.querySelector('.inst-timeline'),
      play: root.querySelector('[data-inst-action="play"]'),
      outputs: Object.fromEntries(Array.from(root.querySelectorAll('[data-inst-out]'), node => [node.dataset.instOut, node])),
      frame: null
    };
    instances.set(root, state);
    state.resize = new ResizeObserver(([{ contentRect }]) => drawPlot(state, contentRect.width, contentRect.height));
    state.resize.observe(state.plot);
    resetModel(state, true);
    return state;
  }

  function unmount(root) {
    const state = instances.get(root);
    if (!state || root.isConnected) return;
    stop(state);
    state.resize.disconnect();
    instances.delete(root);
  }

  function visit(node, callback) {
    if (node.nodeType !== 1) return;
    if (node.matches('.inst-recorder')) callback(node);
    else node.querySelectorAll('.inst-recorder').forEach(callback);
  }

  new MutationObserver(records => {
    for (const { target, addedNodes, removedNodes } of records) {
      if (target.nodeType === 1 && target.closest('.inst-recorder')) continue;
      removedNodes.forEach(node => visit(node, unmount));
      addedNodes.forEach(node => visit(node, root => { if (root.isConnected) mount(root); }));
    }
  }).observe(document, { childList: true, subtree: true });
  document.querySelectorAll('.inst-recorder').forEach(mount);

  document.addEventListener('input', ({ target }) => {
    if (!target.matches?.('.inst-timeline, [data-inst-param]')) return;
    const root = target.closest('.inst-recorder');
    if (!root) return;
    const state = mount(root);
    if (target === state.timeline) {
      stop(state);
      state.time = Number(target.value) / 1000 * state.model.duration;
      update(state);
    } else {
      resetModel(state, true);
    }
  });

  document.addEventListener('click', ({ target }) => {
    const button = target.closest?.('[data-inst-action]');
    const root = button?.closest('.inst-recorder');
    if (!root) return;
    const state = mount(root);
    if (button === state.play && state.frame === null) {
      playFlight(state);
      return;
    }
    stop(state);
    if (button.dataset.instAction === 'rewind') state.time = 0;
    update(state);
  });

  const playIcon = `<svg class="inst-play-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l9 6-9 6z"/></svg>
    <svg class="inst-pause-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zm5 0h3v12h-3z"/></svg>`;
  const rewindIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5h2v10H5zm3 5 7-5v10z"/></svg>';
  const readout = (name, label, unit) => `<div><dt>${label}</dt><dd><b data-inst-out="${name}">0,00</b> <span>${unit}</span></dd></div>`;
  const parameter = ({ name, symbol, label, unit, max, step }) => `
    <label class="inst-parameter">
      <span class="inst-parameter-head"><span><i>${symbol}</i> ${label}</span><b data-inst-out="${name}"></b></span>
      <input type="range" data-inst-param="${name}" min="0" max="${max}" step="${step}" value="${initial[name]}" aria-label="${label}">
      <span class="inst-limits" aria-hidden="true"><span>0</span><span>${max}${unit === '°' ? '' : ' '}${unit}</span></span>
    </label>`;

  return function instrumentPage() {
    return `<section class="inst-recorder" lang="ru" aria-label="Регистратор траектории">
      <header class="inst-heading">
        <h1>Регистратор траектории</h1>
        <p>Измените параметры броска и проследите, как тело летит и падает.</p>
      </header>
      <div class="inst-chassis">
        <div class="inst-screen">
          <div class="inst-screen-head">
            <h2>Траектория полёта</h2>
            <span class="inst-strobe-key">Метки через 0,2 с</span>
          </div>
          <figure class="inst-figure" aria-label="График высоты над землёй в зависимости от расстояния">
            <svg class="inst-plot" aria-hidden="true"></svg>
          </figure>
          <dl class="inst-position" aria-label="Текущее положение">
            ${readout('time', 'Время', 'с')}
            ${readout('x', 'Расстояние', 'м')}
            ${readout('y', 'Высота', 'м')}
          </dl>
        </div>
        <div class="inst-transport">
          <button class="inst-play" type="button" data-inst-action="play">${playIcon}<span class="inst-play-label">Пуск</span></button>
          <button class="inst-rewind" type="button" data-inst-action="rewind" aria-label="В начало" title="В начало">${rewindIcon}</button>
          <div class="inst-timeline-box">
            <input class="inst-timeline" type="range" min="0" max="1000" step="1" value="1000" aria-label="Время полёта">
            <div class="inst-limits" aria-hidden="true"><span data-inst-out="elapsed">0,00 с</span><span data-inst-out="total">0,00 с</span></div>
          </div>
        </div>
        <aside class="inst-settings" aria-label="Параметры и результаты">
          <h2>Параметры броска</h2>
          <div class="inst-parameters">${controls.map(parameter).join('')}</div>
          <h2 class="inst-results-title">Результаты полёта</h2>
          <dl class="inst-results">
            ${readout('distance', 'Дальность', 'м')}
            ${readout('peak', 'Наибольшая высота', 'м')}
            ${readout('duration', 'Время до падения', 'с')}
          </dl>
        </aside>
      </div>
      <p class="inst-assumptions">Модель без сопротивления воздуха <span aria-hidden="true">·</span> <span>g = 9,81 м/с²</span></p>
    </section>`;
  };
})();

export { instrumentPage }
