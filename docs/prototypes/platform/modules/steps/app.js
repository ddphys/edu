(() => {
  'use strict';

  const tasks = [
    {
      id: 'walk', skill: 1, title: 'Встреча на дорожке', variable: 't', unit: 'с', goal: 'время t в секундах',
      story: 'Первый робот движется со скоростью 4 м/с. Второй стартует на 12 м впереди и едет в ту же сторону со скоростью 2 м/с. Через сколько секунд первый догонит второго?',
      start: '4t = 12 + 2t', answer: [6, 1],
      hints: ['Если из обеих частей вычесть 2t, какой коэффициент останется перед t?', 'На какое число нужно разделить обе части, чтобы получить t?'],
      why: 'Роботы сближаются на 2 м за секунду. На 12 м им нужно 6 с.'
    },
    {
      id: 'force', skill: 3, title: 'Тяга тележки', variable: 'F', unit: 'Н', goal: 'силу F в ньютонах',
      story: 'Тележку массой 4 кг тянут по горизонтали с ускорением 3 м/с². Сила трения равна 5 Н. Найди силу тяги.',
      start: '(F - 5) / 4 = 3', answer: [17, 1],
      hints: ['На какое число умножить обе части, чтобы убрать знаменатель?', 'Слева из силы тяги вычитают 5 Н. Что прибавить к обеим частям?'],
      why: 'На разгон нужно 12 Н. Ещё 5 Н компенсируют трение.'
    },
    {
      id: 'current', skill: 18, title: 'Ток в цепи', variable: 'I', unit: 'А', goal: 'силу тока I в амперах',
      story: 'Два резистора сопротивлением 4 Ом и 8 Ом соединены последовательно. Напряжение на участке равно 6 В. Найди силу тока.',
      start: '4I + 8I = 6', answer: [1, 2],
      hints: ['Какой множитель останется перед I, если сложить сопротивления?', 'Что на что нужно разделить, чтобы получить силу тока?'],
      why: 'Общее сопротивление равно 12 Ом. При напряжении 6 В ток равен 0,5 А.'
    },
    {
      id: 'speed', skill: 7, title: 'Скорость мяча', variable: 'v', unit: 'м/с', goal: 'модуль скорости v в метрах в секунду',
      story: 'Мяч массой 2 кг летит с кинетической энергией 25 Дж. Найди модуль скорости.',
      start: '2v² / 2 = 25', answer: [5, 1],
      hints: ['Какие множители можно сократить перед квадратом скорости?', 'Как получить модуль скорости, если известен его квадрат?'],
      why: 'Квадрат скорости равен 25 м²/с². Модуль скорости равен 5 м/с.'
    }
  ];
  const MAX_LENGTH = 120, MAX_LINES = 16;
  function fail(message, kind = 'syntax') {
    throw Object.assign(new Error(message), { kind });
  }
  function rational(n, d = 1n) {
    if (!d) fail('На ноль делить нельзя. Проверь знаменатель.');
    if (d < 0n) { n = -n; d = -d; }
    let a = n < 0n ? -n : n, b = d;
    while (b) [a, b] = [b, a % b];
    if (n.toString().length + d.toString().length > 200) fail('Числа слишком велики. Сократи выражение.', 'unsupported');
    return { n: n / a, d: d / a };
  }
  const zero = rational(0n), one = rational(1n);
  const plus = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
  const times = (a, b) => rational(a.n * b.n, a.d * b.d);
  const divide = (a, b) => rational(a.n * b.d, a.d * b.n);
  const minus = a => rational(-a.n, a.d);
  const equal = (a, b) => a.n === b.n && a.d === b.d;
  const show = a => a.d === 1n ? String(a.n) : a.n + '/' + a.d;
  function squareRoot(n) {
    if (n < 0n) fail('Под корнем отрицательное число. Проверь знак.');
    let x = n;
    while (x * x > n) x = (x + n / x) / 2n;
    if (x * x !== n) fail('Получается иррациональное число. Здесь можно извлекать только точные рациональные корни.', 'unsupported');
    return x;
  }

  // Coefficients in ascending order, with the zero polynomial represented by [zero].
  function trim(p) {
    while (p.length > 1 && !p.at(-1).n) p.pop();
    return p;
  }
  function sum(p, q) {
    return trim(Array.from({length: Math.max(p.length, q.length)}, (_, i) => plus(p[i] || zero, q[i] || zero)));
  }
  function product(p, q) {
    if (p.length + q.length > 4) fail('Поддерживаются степени неизвестной не выше второй.', 'unsupported');
    const out = Array(p.length + q.length - 1).fill(zero);
    p.forEach((a, i) => q.forEach((b, j) => { out[i+j] = plus(out[i+j], times(a,b)); }));
    return trim(out);
  }
  function constant(p) {
    if (p.length !== 1) fail('Деление на выражение с неизвестной может исключить корень. Оставь в знаменателе только число.', 'unsupported');
    return p[0];
  }
  function parse(line, variable) {
    if (line.length > MAX_LENGTH) fail('Сократи строку до 120 знаков.');
    const source = line.replace(/[−–]/g, '-').replace(/[·⋅×]/g, '*').replace(/[÷:]/g, '/')
      .replace(/,/g, '.').replace(/²/g, '^2').replace(/³/g, '^3').replace(/sqrt/gi, '√');
    const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[^\s]/gu) || [];
    if (tokens.filter(t => t === '=').length !== 1) fail('В строке нужно одно равенство с двумя частями.');
    let i = 0;
    const peek = () => tokens[i];
    function take(t) {
      if (peek() !== t) return false;
      i++;
      return true;
    }
    const number = t => t && /^[.\d]/.test(t) && t !== '.';
    function atom() {
      const t = peek();
      if (take('(')) {
        const p = expression();
        if (!take(')')) fail('Проверь скобки. Нужна закрывающая скобка.');
        return p;
      }
      if (take('√')) {
        const p = atom();
        if (p.length > 1) {
          if (p.length === 3 && !p[0].n && !p[1].n) return [zero, rational(squareRoot(p[2].n), squareRoot(p[2].d))];
          fail('Под корнем можно записать число или квадрат неизвестной.', 'unsupported');
        }
        return [rational(squareRoot(p[0].n), squareRoot(p[0].d))];
      }
      if (take(variable)) return [zero, one];
      if (number(t)) {
        i++;
        const places = (t.split('.')[1] || '').length;
        return [rational(BigInt(t.replace('.', '')), 10n ** BigInt(places))];
      }
      if (!t || /[=)+*/^]/.test(t)) fail('Не хватает числа или неизвестной. Проверь знаки и скобки.');
      fail('Используй только ' + variable + ', числа и математические знаки. Единицы писать не нужно.');
    }
    function factor() {
      if (take('-')) return factor().map(minus);
      if (take('+')) return factor();
      let p = atom();
      if (take('^')) {
        const paren = take('(');
        const neg = take('-');
        const t = tokens[i++];
        if (!/^[0-8]$/.test(t) || (paren && !take(')'))) fail('Показатель степени должен быть целым числом от −8 до 8.', 'unsupported');
        if (t === '0' && (p.length > 1 || !p[0].n)) fail('Для нулевой степени основание должно быть заведомо ненулевым.');
        if (neg) p = [divide(one, constant(p))];
        let out = [one];
        for (let k = 0; k < Number(t); k++) out = product(out, p);
        p = out;
      }
      return p;
    }
    function term() {
      let p = factor();
      for (;;) {
        if (take('/')) {
          const d = constant(factor());
          p = p.map(a => divide(a,d));
        } else if (take('*') || peek() === variable || peek() === '(' || peek() === '√') {
          p = product(p, factor());
        } else return p;
      }
    }
    function expression() {
      let p = term();
      while (peek() === '+' || peek() === '-') {
        const neg = tokens[i++] === '-';
        const q = term();
        p = sum(p, neg ? q.map(minus) : q);
      }
      return p;
    }
    const left = expression();
    if (!take('=')) fail('Проверь левую часть. Между числами ставь знак операции.');
    const split = i - 1;
    const right = expression();
    if (i !== tokens.length) fail('Проверь правую часть. Лишний знак или пропущена операция.');
    const ends = [tokens.slice(0, split).join(''), tokens.slice(split + 1).join('')];
    const solved = ends.some((side, k) => side === variable && !ends[1-k].includes(variable));
    return { left, right, solved, text: ends.join('='), diff: sum(left, right.map(minus)) };
  }

  function value(p, x) {
    return p.reduceRight((s, a) => plus(times(s, x), a), zero);
  }

  function nextHint(task, prev) {
    if (prev.solved) return 'Подставь полученное число в исходное равенство. Совпали ли части?';
    if (prev.text === parse(task.start, task.variable).text) return task.hints[0];
    const { left, right, diff } = prev;
    if (left.length > 1 && right.length > 1) return 'Что вычесть из обеих частей, чтобы собрать неизвестные с одной стороны?';
    const side = left.length > 1 ? left : right;
    if (diff.length === 3) {
      if (side[1].n) return 'Можно ли вернуться к уравнению первой степени без потери корней?';
      if (side[0].n) return 'Как перенести свободное слагаемое, чтобы оставить только квадрат неизвестной?';
      return 'Как получить неотрицательное число, если известен его квадрат?';
    }
    if (side[0].n) {
      if (task.id === 'force' && equal(side[0], rational(-5n))) return task.hints[1];
      return 'Какое число нужно вычесть из обеих частей, чтобы остался только член с ' + task.variable + '?';
    }
    if (task.id === 'current' || task.id === 'walk') return task.hints[1];
    return 'Что получится, если обе части разделить на коэффициент при ' + task.variable + '?';
  }

  function wrongStep(task, prev, next, x) {
    const dl = sum(next.left, prev.left.map(minus));
    const dr = sum(next.right, prev.right.map(minus));
    if (dl.length === dr.length && dl.every((a, i) => equal(a, minus(dr[i])))) {
      if (task.id === 'walk' && prev.text === '4t=12+2t' && next.text === '6t=12') {
        return ['Ошибка при переносе слагаемого.', 'Какой знак будет перед 2t после переноса влево?'];
      }
      return ['К одной части прибавлено то, что вычтено из другой.', 'Как изменится знак слагаемого при переносе через знак равенства?'];
    }
    if (next.solved) {
      const answer = next.left.length === 1 ? next.left[0] : next.right[0];
      if (task.id === 'walk' && prev.text === '2t=12' && next.text === 't=-6') {
        return ['После деления изменился знак.', 'Изменится ли знак при делении на 2?'];
      }
      if (answer.n < 0n) return ['Ответ вне допустимой области.', 'Проверь знак. Может ли ' + task.variable + ' быть меньше нуля?'];
      if (task.id === 'speed' && equal(answer, times(x, x))) {
        return ['Найден квадрат скорости.', 'Как перейти от квадрата скорости к её модулю?'];
      }
      if (equal(times(answer, x), one)) {
        return ['Получилась обратная дробь.', 'Что должно стоять в числителе, если разделить обе части на коэффициент при ' + task.variable + '?'];
      }
    }
    if ((dl.length === 1 && !dl[0].n) || (dr.length === 1 && !dr[0].n)) {
      const unchanged = dl.length === 1 && !dl[0].n ? 'левая' : 'правая';
      return ['Изменилось значение только одной части равенства.', 'Какую операцию нужно повторить, чтобы изменилась и ' + unchanged + ' часть?'];
    }
    return ['Исходное решение больше не подходит.', nextHint(task, prev)];
  }

  // The given equation has a single nonnegative solution x. For each successor
  // prove x is a root, then exclude every distinct second root on the domain.
  function check(task, lines) {
    if (lines.length > MAX_LINES) {
      return {type: 'unsupported', at: MAX_LINES, overLimit: true,
        message: 'Сохранено строк решения: ' + lines.length + '. Удали лишние строки. Можно оставить до ' + MAX_LINES + '.'};
    }
    const x = rational(...task.answer.map(BigInt));
    let prev = parse(task.start, task.variable);
    let unchanged = false;
    for (let i = 0; i < lines.length; i++) {
      const wrong = (message, hint) => ({ type: 'wrong', at: i, message, hint });
      if (typeof lines[i] !== 'string' || !lines[i].trim()) return { type: 'incomplete', at: i, message: 'Заполни строку или убери её.', hint: nextHint(task, prev) };
      try {
        const next = parse(lines[i], task.variable);
        const p = next.diff;
        if (p.length === 1) {
          return p[0].n
            ? wrong('Неизвестная исчезла, а равенство неверно.', 'Все ли слагаемые с неизвестной действительно можно сократить?')
            : wrong('Получилось тождество. Теперь подходит любое число.', 'Какое действие уничтожило условие на неизвестную?');
        }
        if (value(p, x).n) return wrong(...wrongStep(task, prev, next, x));
        if (p.length === 3) {
          const other = plus(minus(divide(p[1], p[2])), minus(x));
          if (other.n >= 0n && !equal(other, x)) {
            return wrong('Появился лишний корень ' + show(other) + '.', 'Подходит ли этот корень для предыдущей строки? Проверь умножение и возведение в квадрат.');
          }
        }
        unchanged = next.text === prev.text;
        prev = next;
      } catch (e) {
        if (!e.kind) throw e;
        return { type: e.kind, at: i, message: e.message, hint: nextHint(task, prev) };
      }
    }
    if (prev.solved) return { type: 'solved', message: task.why };
    const message = unchanged ? 'Строка повторяет предыдущую. Запиши следующее преобразование.'
      : 'Оставь ' + task.variable + ' отдельно в одной части равенства.';
    return { type: 'next', unchanged, message, hint: nextHint(task, prev) };
  }

  function insertKey(text, a, b, key) {
    const selected = text.slice(a,b);
    if (key === 'left') return {pos: Math.max(0, a === b ? a-1 : a)};
    if (key === 'right') return {pos: Math.min(text.length, a === b ? b+1 : b)};
    let replacement = key, offset = key.length;
    if (key === 'back') {
      if (a === b) a = Math.max(0, a-1);
      replacement = ''; offset = 0;
    } else if (key === 'fraction') {
      replacement = '(' + selected + ')/()'; offset = selected ? replacement.length-1 : 1;
    } else if (key === 'root') {
      replacement = '√(' + selected + ')'; offset = selected ? replacement.length : 2;
    } else if (selected && (key === '²' || key === '^')) {
      replacement = '(' + selected + ')' + key; offset = replacement.length;
    }
    if (text.length + replacement.length - (b-a) > MAX_LENGTH && replacement.length >= b-a) return {full: true};
    return {a, b, replacement, pos: a+offset};
  }

  DD.register('steps', { mount });
  function mount(root, api) {
    const { esc } = api;
    const student = api.user.role === 'student';
    const teacher = api.user.role === 'teacher';
    const visible = api.students;
    if ((!student && !teacher && api.user.role !== 'parent') || !visible.length) {
      root.textContent = api.user.role === 'assistant' ? 'Тетрадь доступна ученику, его родителю и учителю.' : 'Нет доступных учеников.';
      return () => {};
    }
    let sid = student ? api.user.id : api.user.role === 'parent' ? api.user.child
      : visible.some(s => s.id === api.params?.studentId) ? api.params.studentId : api.studentId;
    if (!visible.some(s => s.id === sid)) {
      root.textContent = 'Тетрадь ученика недоступна.';
      return () => {};
    }
    let task = tasks.find(t => t.id === api.params?.taskId) ||
      tasks.find(t => String(t.skill) === String(api.params?.skill)) || tasks[0];
    let padOpen = true, hintOpen = false;
    let lines, mode, checked, attempts, revision, feedback, pending;
    let active = 0, alive = true, saving = false, dirty = false, busy = false, conflict = false;
    const $ = s => root.querySelector(s);
    const inputs = () => Array.from(root.querySelectorAll('[data-line]'));
    const read = () => api.get(sid, {}).books || {};
    function limitWarning() {
      if (lines.length > MAX_LINES) {
        const more = lines.length > MAX_LINES+1 ? ' Показаны первые 17. Остальные появятся после удаления лишних строк.' : '';
        return 'Строк в решении — ' + lines.length + '. Для проверки допустимо не больше ' + MAX_LINES + '.' + more;
      }
      const at = lines.findIndex(line => line.length > MAX_LENGTH);
      return at < 0 ? '' : 'Строка ' + (at+2) + ' длиннее ' + MAX_LENGTH + ' знаков. Сократи её для проверки.';
    }
    function load() {
      hintOpen = false;
      const book = read()[task.id] || {};
      // Never grade a clipped prefix. A previously saved record can exceed the
      // editor limits. Keep every line until the pupil explicitly edits it.
      lines = Array.isArray(book.lines) ? book.lines.map(l => typeof l === 'string' ? l : '') : [];
      mode = book.mode === 'solo' || (!book.mode && tasks.indexOf(task) > 1) ? 'solo' : 'guide';
      checked = !!book.checked;
      attempts = Number.isSafeInteger(book.attempts) ? book.attempts : 0;
      pending = Array.isArray(book.pending) ? book.pending.filter(n => Number.isSafeInteger(n) && n >= 0 && n <= attempts) : [];
      revision = book.revision;
      active = Math.max(0, Math.min(MAX_LINES, lines.length - 1));
      feedback = checked ? check(task, lines) : null;
      if (!book.pending && book.resultPending && ['wrong', 'solved'].includes(feedback?.type)) pending = [feedback.type === 'solved' ? 0 : attempts];
      conflict = dirty = false;
    }
    function field(label, key, title) {
      return `<button type="button" data-key="${esc(key)}" aria-label="${esc(title || label)}" title="${esc(title || label)}">${esc(label)}</button>`;
    }
    function keyboard() {
      return `<details class="st-pad" ${padOpen ? 'open' : ''}><summary>Клавиатура</summary>
        <div class="st-keys" role="group" aria-label="Математическая клавиатура">${[
        [task.variable, task.variable], ['(', '('], [')', ')'], ['=', '='], ['⌫', 'back', 'Стереть символ'],
        ['7','7'],['8','8'],['9','9'], ['÷','/'], ['a/b','fraction','Дробь со скобками'],
        ['4','4'],['5','5'],['6','6'], ['×','*'], ['x²','²','Квадрат'],
        ['1','1'],['2','2'],['3','3'], ['−','-'], ['xⁿ','^','Степень'],
        ['0','0'], [',',','], ['+','+'], ['√','root','Квадратный корень']
      ].map(a => field(...a)).join('')}</div>
      <div class="st-arrows">${field('←','left','Курсор влево')}${field('→','right','Курсор вправо')}</div></details>`;
    }
    function notation() {
      return `<details class="st-help"><summary>Как записать формулу</summary>
        <p>Пиши по одному равенству в строке, без единиц. Примеры записи — 2${task.variable}, (1+2)/3, ${task.variable}^2, √(9) или sqrt(9). Выдели выражение, чтобы поместить его в числитель дроби, возвести в степень или взять корень.</p>
        <p>Умножение и деление выполняются слева направо. Знаменатель — ненулевое число. Показатель степени — целое число от −8 до 8. Степень неизвестной не выше второй. Под корнем — полный квадрат числа или неизвестной.</p>
        <p>До ${MAX_LINES} строк решения по ${MAX_LENGTH} знаков. Проверка останавливается на первом переходе, где изменились допустимые решения или запись нельзя разобрать.</p>
      </details>`;
    }
    function progress(t, record) {
      if (record?.checked && Array.isArray(record.lines) &&
          check(t, record.lines).type === 'solved') return 'Решено';
      return record?.lines?.length ? 'В работе' : 'Не начато';
    }
    function render() {
      const books = read();
      const who = visible.find(s => s.id === sid);
      root.innerHTML = `<div class="st-shell">
        <div class="st-toolbar row">
          ${teacher ? `<label>Тетрадь <select data-pupil>${visible.map(s => `<option value="${esc(s.id)}" ${sid === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
          ${!student ? `<span class="muted">${esc(who?.name || '')} · только просмотр</span>` : ''}
          <span class="muted" data-status role="status"></span>
        </div>
        <div data-issue role="alert"></div>
        <div data-limits role="alert"></div>
        <div class="st-tasks" role="group" aria-label="Задачи">${tasks.map((t,i) => {
          return `<button data-task="${t.id}" aria-pressed="${t === task}"><span>0${i+1}</span> ${t.title}<small>${progress(t, books[t.id])}</small></button>`;
        }).join('')}</div>
        <section class="st-problem"><div class="eyebrow">Задача 0${tasks.indexOf(task)+1} · ${task.title}</div>
          <p>${task.story}</p><span class="muted">Ищем ${task.goal}, ${task.variable} ≥ 0.</span>
        </section>
        <div class="st-mode row">${student ? `<label>Режим <select data-mode>
          <option value="guide" ${mode === 'guide' ? 'selected' : ''}>С подсказками</option>
          <option value="solo" ${mode === 'solo' ? 'selected' : ''}>Самостоятельно</option>
          </select></label>` : mode === 'guide' ? 'С подсказками' : 'Самостоятельно'}
          <span class="muted" data-count>Проверок · ${attempts}</span></div>
        <div class="st-layout ${student ? '' : 'st-review'}">
          <section class="st-sheet" aria-label="Преобразования">
            <div class="st-line st-given"><span>1</span><strong>${task.start}</strong><small>Дано</small></div>
            <div data-lines></div>
            ${student ? `<div class="row st-actions">
              <button data-action="copy">+ Новая строка</button>
              <button data-action="empty" class="quiet">Пустая</button>
              <button data-action="check" class="primary" aria-keyshortcuts="Control+Enter" title="Ctrl+Enter">Проверить</button>
            </div><small class="muted st-shortcuts">Enter копирует последнюю строку. Ctrl+Enter проверяет решение.</small>` : ''}
            <div data-feedback aria-live="polite"></div>
            <div data-guide></div>
          </section>
          ${student ? `<aside class="st-tools">${keyboard()}${notation()}</aside>` : ''}
        </div>
      </div>`;
      renderLines();
      status();
    }
    function renderLines() {
      $('[data-lines]').innerHTML = lines.slice(0, MAX_LINES + 1).map((l, i) => `<div class="st-entry">
        <div class="st-line">
          <span>${i+2}</span>
          ${student ? `<input type="text" aria-label="Строка ${i+2}" data-line="${i}" maxlength="${MAX_LENGTH}" spellcheck="false" autocomplete="off" autocapitalize="off" value="${esc(l)}">` : `<code>${esc(l)}</code>`}
          ${student ? `<button class="quiet" data-remove="${i}" aria-label="Удалить строку ${i+2}">×</button>` : ''}
        </div>
        <div class="st-note" id="steps-note-${i}"></div>
      </div>`).join('');
      updateFeedback();
    }
    function hintHtml(hint) {
      if (!hint) return '';
      if (mode === 'guide') return `<strong>Подсказка</strong> ${esc(hint)}`;
      return student ? `<details data-hint ${hintOpen ? 'open' : ''}><summary>Подсказка</summary>${esc(hint)}</details>` : '';
    }
    function markActive() {
      root.querySelectorAll('.st-entry').forEach((entry, i) => entry.classList.toggle('st-active', i === active));
    }
    function updateFeedback() {
      const res = feedback;
      const limits = $('[data-limits]');
      const warning = limitWarning();
      if (limits.textContent !== warning) limits.textContent = warning;
      const bad = res?.at !== undefined;
      const currentHint = $('[data-hint]');
      if (currentHint) hintOpen = currentHint.open;
      markActive();
      root.querySelectorAll('.st-entry').forEach((entry,i) => {
        const error = bad && i === res.at;
        const row = entry.querySelector('.st-line');
        row.classList.toggle('st-error', error);
        row.classList.toggle('st-valid', !!res && !res.overLimit && (!bad || i < res.at));
        const note = entry.querySelector('.st-note');
        note.className = error ? 'st-note st-wrong' : 'st-note muted';
        if (error) {
          const alerts = {syntax: 'Проверь запись', unsupported: 'Не могу проверить', incomplete: 'Пустая строка', wrong: 'Ошибка в переходе'};
          note.innerHTML = `<strong>${res.overLimit ? 'Превышен лимит строк' : alerts[res.type] + ' ' + (i+1) + ' → ' + (i+2)}</strong>
            <p>${esc(res.message)}</p>${hintHtml(res.hint)}`;
        } else note.textContent = bad && i > res.at ? 'Пока не проверено' : '';
        const input = entry.querySelector('input');
        if (input) {
          input.setAttribute('aria-invalid', String(error));
          if (note.textContent) input.setAttribute('aria-describedby', note.id);
          else input.removeAttribute('aria-describedby');
        }
      });
      const panel = $('[data-feedback]');
      panel.className = res && !bad && !res.unchanged ? 'st-correct' : 'muted';
      if (res && !bad) {
        const heading = res.type === 'solved'
          ? 'Верно · ' + task.variable + ' = ' + show(rational(...task.answer.map(BigInt))) + ' ' + task.unit
          : res.unchanged ? 'Повтор строки' : 'Все переходы верны';
        panel.innerHTML = `<strong>${esc(heading)}</strong><p>${esc(res.message)}</p>`;
      } else panel.textContent = student || bad ? '' :
        lines.length ? 'Черновик. Ученик ещё не проверил эти строки.' : 'Ученик ещё не записал решение.';
      const guide = $('[data-guide]');
      if (student && !bad && res?.type !== 'solved') {
        const hint = lines.length > MAX_LINES ? 'Сохрани не больше 16 строк решения. Лишние строки можно удалить по одной.'
          : res?.hint || (lines.length > 1 ? check(task,lines.slice(0,-1)).hint : task.hints[0]);
        const html = hintHtml(hint);
        if (guide.dataset.html !== html) {
          guide.innerHTML = html;
          guide.dataset.html = html;
        }
      } else {
        guide.textContent = '';
        delete guide.dataset.html;
      }
      $('[data-count]').textContent = 'Проверок · ' + attempts;
      if (student) {
        $('[data-action="copy"]').disabled = $('[data-action="empty"]').disabled = lines.length >= MAX_LINES;
        $('[data-action="check"]').disabled = !lines.length;
        $('[data-task][aria-pressed="true"] small').textContent = res?.type === 'solved' ? 'Решено' : lines.length ? 'В работе' : 'Не начато';
      }
    }
    function status() {
      if (!alive) return;
      $('[data-status]').textContent = saving ? 'Сохраняю…' : dirty ? 'Не сохранено' : revision ? 'Сохранено' : '';
      const issue = $('[data-issue]');
      issue.innerHTML = conflict ? 'В другой вкладке изменили эту задачу. Здесь остался твой черновик. <button data-action="reload">Загрузить другую версию</button> <button data-action="keep">Сохранить мою версию</button>'
        : !saving && dirty ? 'Не удалось сохранить строки. <button data-action="retry">Повторить сохранение</button>'
        : !saving && pending.length && student && !busy ? 'Решение сохранено. Результат ещё не передан. <button data-action="post">Передать результат</button>' : '';
    }
    let writes = Promise.resolve(true);
    function save() {
      dirty = true;
      if (conflict) { status(); return Promise.resolve(false); }
      if (saving) return writes;
      saving = true;
      status();
      writes = (async () => {
        try {
          while (dirty) {
            dirty = false;
            const entry = { lines: lines.slice(), attempts, mode, checked, pending: pending.slice(), resultPending: pending.length > 0, revision: api.uid() };
            const id = task.id, base = revision;
            const updated = await api.update(sid, old => {
              if (old?.books?.[id]?.revision !== base) return old || {};
              return { ...old, books: { ...old?.books, [id]: entry } };
            });
            if (updated.books?.[id]?.revision !== entry.revision) {
              conflict = dirty = true;
              return false;
            }
            revision = entry.revision;
          }
          return true;
        } catch {
          dirty = true;
          return false;
        } finally {
          saving = false;
          status();
        }
      })();
      return writes;
    }
    function focus(pos) {
      const input = inputs()[active];
      if (input) {
        input.focus();
        const at = pos ?? input.value.length;
        input.setSelectionRange(at,at);
      }
    }
    function changed() {
      checked = false;
      feedback = null;
      updateFeedback();
      save();
    }
    function append(copy) {
      if (lines.length >= MAX_LINES) return;
      lines.push(copy ? lines.at(-1) ?? task.start : '');
      active = lines.length - 1;
      renderLines();
      changed();
      focus();
    }
    function keypress(key) {
      if (!lines.length) append(false);
      const input = inputs()[active];
      const edit = insertKey(input.value, input.selectionStart, input.selectionEnd, key);
      if (edit.full) return api.toast('В строке не больше 120 знаков.');
      if (edit.replacement === undefined) return focus(edit.pos);
      input.setRangeText(edit.replacement, edit.a, edit.b, 'end');
      lines[active] = input.value;
      changed();
      focus(edit.pos);
    }
    async function submit(retry = false) {
      if (conflict || busy || (!retry && !lines.length)) return;
      if (limitWarning()) {
        feedback = check(task, lines);
        updateFeedback();
        if (feedback.at !== undefined) { active = feedback.at; focus(); }
        return;
      }
      busy = true;
      $('.st-shell').inert = true;
      try {
        if (!retry && !checked) {
          feedback = check(task, lines);
          checked = true;
          attempts++;
          // Zero is the per-task completion. Positive values identify individual
          // failed checks. Keep undelivered outcomes across edits and reloads.
          if (feedback.type === 'wrong') pending.push(attempts);
          if (feedback.type === 'solved' && !pending.includes(0)) pending.push(0);
          if (!await save()) return;
        } else if ((dirty || saving) && !await save()) return;
        while (pending.length) {
          const number = pending[0], correct = number === 0;
          await api.result({id: 'steps-' + sid + '-' + task.id + '-' + (correct ? 'done' : number),
            studentId: sid, skill: task.skill, correct, label: task.title,
            detail: correct ? task.why : task.hints[0], points: correct ? 1 : 0});
          pending.shift();
          if (!await save()) return;
        }
      } catch {
        if (alive) api.toast('Не удалось передать результат. Повтори отправку.');
      } finally {
        busy = false;
        if (alive) {
          $('.st-shell').inert = false;
          status();
          updateFeedback();
          if (!retry && feedback?.at !== undefined) { active = feedback.at; focus(); }
        }
      }
    }
    async function switchTo(t, pupil) {
      if (busy || conflict || (dirty && !saving)) return;
      busy = true;
      $('.st-shell').inert = true;
      if (!saving || await writes) {
        if (!alive) return;
        sid = pupil; task = t; load(); render();
      }
      if (alive) $('.st-shell').inert = false;
      busy = false;
    }
    function click(e) {
      const btn = e.target.closest('button');
      if (!btn || busy) return;
      if ($('.st-pad')) padOpen = $('.st-pad').open;
      const d = btn.dataset;
      if (d.task) {
        const next = tasks.find(t => t.id === d.task);
        if (next) switchTo(next, sid);
        return;
      }
      if (!student) return;
      if (d.key) return keypress(d.key);
      if (d.remove !== undefined) {
        lines.splice(Number(d.remove), 1);
        active = Math.max(0, Math.min(Number(d.remove), lines.length-1));
        renderLines(); changed(); focus(); return;
      }
      switch (d.action) {
        case 'copy': return append(true);
        case 'empty': return append(false);
        case 'check': return submit();
        case 'post': return submit(true);
        case 'retry': return save();
        case 'reload': load(); render(); return;
        case 'keep': {
          if (!conflict) return;
          const savedLines = lines, savedMode = mode;
          load();
          lines = savedLines;
          mode = savedMode;
          active = Math.max(0, Math.min(MAX_LINES, lines.length-1));
          renderLines();
          changed();
          return writes;
        }
      }
    }
    function input(e) {
      if (!student || busy || !e.target.matches('[data-line]')) return;
      active = Number(e.target.dataset.line);
      lines[active] = e.target.value; changed();
    }
    function change(e) {
      if (busy) return;
      if (e.target.matches('[data-pupil]') && teacher && visible.some(s => s.id === e.target.value)) switchTo(task, e.target.value);
      if (e.target.matches('[data-mode]') && student) {
        mode = e.target.value; updateFeedback(); save();
      }
    }
    function focusIn(e) {
      if (e.target.matches('[data-line]')) {
        active = Number(e.target.dataset.line);
        markActive();
      }
    }
    function keydown(e) {
      if (student && !busy && e.key === 'Enter' && !e.isComposing && e.target.matches('[data-line]')) {
        e.preventDefault();
        if (e.ctrlKey) submit(); else append(true);
      }
    }
    function pointer(e) { if (e.target.closest('[data-key]')) e.preventDefault(); }
    load(); render();
    const events = {click, input, change, focusin: focusIn, keydown, pointerdown: pointer};
    for (const [name, fn] of Object.entries(events)) root.addEventListener(name,fn);
    const stop = api.watch(() => {
      if (!alive || saving || busy || dirty || conflict) return;
      const books = read();
      if (books[task.id]?.revision === revision) {
        for (const t of tasks) {
          if (t === task) continue;
          $('[data-task="' + t.id + '"] small').textContent = progress(t, books[t.id]);
        }
        return;
      }
      if (student && root.contains(document.activeElement)) {
        conflict = true; status();
      } else { load(); render(); }
    });
    return () => {
      alive = false; stop();
      for (const [name, fn] of Object.entries(events)) root.removeEventListener(name,fn);
    };
  }
})();
