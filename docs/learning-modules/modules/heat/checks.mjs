import test from 'node:test';
import assert from 'node:assert/strict';
import { balance, boundary, mount, readNumber, start, step } from './index.mjs';

function play(id, choice, guess, mass) {
  let round = start(id);
  if (mass !== undefined) round = step(round, 'mass', mass);
  round = step(round, 'choice', choice);
  round = step(round, 'guess', guess);
  return step(round, 'check');
}

test('Decimal points and commas work. Missing and ambiguous values stay distinct from zero', () => {
  for (const raw of [null, undefined, '', '  ', '1,2.3', '3 0', '50°C', '1e2', 'Infinity', '-1', '12.', '0x10']) {
    assert.equal(readNumber(raw), null);
  }
  assert.equal(readNumber(' 46,7 '), 46.7);
  assert.equal(readNumber('.5'), 0.5);
  assert.equal(readNumber('0'), 0);
  assert.equal(play('duel', '30', '', '150').error.field, 'guess');
  assert.equal(play('duel', '30', '0', '150').result.accurate, false);
  assert.equal(play('duel', '', '50', '150').error.field, 'choice');
  for (const m of ['', '0', '1.2', '301', '20,0,0']) {
    assert.equal(play('duel', '30', '50', m).error.field, 'mass');
  }
  assert.equal(play('swap', 'capacity', '101').error.field, 'guess');
  assert.equal(play('blocks', '>', '').error.field, 'guess');
  assert.equal(play('alloy', '=', '210').error.field, 'choice');
  assert.throws(() => balance('duel', 1, 31), RangeError);
  assert.throws(() => balance('duel', 0, 30), RangeError);
});

test('For all 300 choices, the warmest cold water maximizes the final temperature', () => {
  for (let m = 1; m <= 300; m++) {
    let previous = -Infinity;
    for (let t = 10; t <= 30; t++) {
      const r = balance('duel', m, t);
      assert.ok(t < r.temp && r.temp < 80);
      assert.ok(r.temp > previous);
      assert.ok(Math.abs(100 * (80 - r.temp) - m * (r.temp - t)) < 1e-8);
      assert.equal(r.below, r.temp < 50);
      previous = r.temp;
    }
    assert.equal(previous < 50, m > 150);
  }
  assert.equal(balance('duel', 300, 20).temp, 35);
  assert.equal(balance('duel', 200, 30).temp.toFixed(1), '46.7');
});

test('A correct forecast can still lose. Equality goes to the tutor', () => {
  assert.deepEqual(boundary('duel'), { limit: 150, minimum: 151 });
  const tie = play('duel', '30', '50', '150').result;
  assert.ok(tie.tie && tie.accurate && !tie.below && !tie.pass);
  assert.ok(play('duel', '30', '49.9', '151').result.pass);
  assert.ok(play('duel', '30', '46,7', '200').result.pass);
  assert.equal(play('duel', '30', '46.6', '200').result.pass, false);
  assert.equal(play('duel', '10', '46.7', '200').result.model, false);
  assert.equal(play('duel', '30', '50.1', '149').result.below, false);
});

test('Replay never changes the verdict. Retry unlocks the decision and reset clears it', () => {
  const submitted = play('duel', '30', '50', '150');
  assert.equal(step(submitted, 'mass', '200'), submitted);
  assert.equal(step(submitted, 'reply', 9), submitted);
  const replay = step(submitted, 'reply', 10);
  assert.equal(replay.result, submitted.result);
  assert.ok(balance('duel', 150, replay.reply).below);
  const retry = step(replay, 'retry');
  assert.equal(retry.result, null);
  assert.equal(retry.mass, '150');
  assert.equal(retry.reply, 30);
  assert.ok(step(step(step(retry, 'mass', '200'), 'guess', '46.7'), 'check').result.pass);
  for (const state of [replay, play('swap', 'mass', '35'), play('blocks', '>', '250'), play('alloy', '<', '0')]) {
    assert.deepEqual(step(state, 'reset'), start(state.id));
  }
});

test('Copper requires capacity weights and a matching forecast', () => {
  const r = play('swap', 'capacity', '66,9').result;
  assert.equal(r.hot, 420);
  assert.equal(r.cold, 117);
  assert.ok(Math.abs(r.hot * (80 - r.temp) - r.cold * (r.temp - 20)) < 1e-9);
  assert.ok(r.pass);
  assert.equal(play('swap', 'mass', '66.9').result.pass, false);
  assert.equal(play('swap', 'capacity', '35').result.pass, false);
  assert.equal(step(start('swap'), 'mass', '200').mass, '300');
});

test('Blind cases require the exact strict bound, independently of integer rounding', () => {
  for (const [id, limit, reply] of [['blocks', 250, 30], ['alloy', 210, 15]]) {
    assert.deepEqual(boundary(id), { limit, minimum: limit + 1 });
    assert.ok(balance(id, limit, reply).tie);
    assert.ok(balance(id, limit + 1, reply).below);
    assert.equal(balance(id, limit - 1, reply).below, false);
    assert.ok(play(id, '>', String(limit)).result.pass);
    for (const sign of ['<', '<=', '>=']) assert.equal(play(id, sign, String(limit)).result.pass, false);
    assert.equal(play(id, '>', String(limit + 1)).result.pass, false);
    assert.equal(play(id, '>', String(limit - 1)).result.pass, false);
  }
  assert.ok(balance('alloy', 210, 5).below);
});

// Minimal event fixture for mount, host abort and reopening. No layout engine.
test('Mount binds the supplied controls, navigates both modes and stops on abort', async () => {
  class Element extends EventTarget {
    attrs = {};
    setAttribute(name, value) { this.attrs[name] = value; }
    querySelector() { return new Element(); }
    focus() { this.focused = true; }
    fire(type) { this.dispatchEvent(new Event(type)); }
  }
  const form = new Element();
  const replay = new Element();
  const ui = {};
  const buttons = [];
  const root = {
    set innerHTML(html) {
      for (const [, key] of html.matchAll(/data-ui="(\w+)"/g)) {
        ui[key] = Object.assign(new Element(), { dataset: { ui: key } });
      }
      for (const [, id] of html.matchAll(/data-case="(\w+)"/g)) {
        buttons.push(Object.assign(new Element(), { dataset: { case: id } }));
      }
      form.elements = {};
      for (const [, key] of html.matchAll(/name="(\w+)"/g)) {
        const input = Object.assign(new Element(), { name: key });
        if (key === 'temp' || key === 'weight') (form.elements[key] ??= []).push(input);
        else form.elements[key] = input;
      }
    },
    querySelector: key => key === 'form' ? form : replay,
    querySelectorAll: key => key === '[data-ui]' ? Object.values(ui) : buttons
  };
  form.reset = () => { form.elements.guess.value = ''; };
  const enter = (name, value) => {
    const event = new Event('input');
    Object.defineProperty(event, 'target', { value: { name, value } });
    form.dispatchEvent(event);
  };
  const controller = new AbortController();
  await mount(root, { signal: controller.signal });
  assert.equal(ui.why.hidden, true);
  form.fire('submit');
  assert.equal(ui.error.hidden, false);
  enter('slider', '200');
  assert.equal(form.elements.mass.value, '200');
  enter('temp', '30');
  enter('guess', '46,7');
  assert.equal(ui.why.hidden, true);
  form.fire('submit');
  assert.equal(ui.verdict.dataset.pass, 'true');
  replay.value = '10';
  replay.fire('input');
  assert.match(ui.live.textContent, /33\.3/);
  ui.retry.fire('click');
  assert.equal(form.hidden, false);
  form.fire('submit');
  ui.next.fire('click');
  assert.equal(ui.models.hidden, false);
  enter('weight', 'capacity');
  assert.equal(ui.coldValue.textContent, '117 Дж/К');
  enter('guess', '66.9');
  form.fire('submit');
  assert.equal(ui.verdict.dataset.pass, 'true');
  ui.next.fire('click');
  assert.equal(ui.figure.hidden, true);
  enter('sign', '>');
  enter('guess', '250');
  form.fire('submit');
  assert.equal(ui.verdict.dataset.pass, 'true');
  ui.next.fire('click');
  assert.match(ui.title.textContent, /алюминием/);
  controller.abort();
  buttons[0].fire('click');
  assert.match(ui.title.textContent, /алюминием/);
  const reopened = new AbortController();
  await mount(root, { signal: reopened.signal });
  assert.equal(form.elements.mass.value, '120');
  assert.equal(form.elements.guess.value, '');
  assert.equal(ui.why.hidden, true);
  reopened.abort();
});
