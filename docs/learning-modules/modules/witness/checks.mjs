import test from 'node:test';
import assert from 'node:assert/strict';
import { angle, decide, frames, mount, pose, readNumber, start } from './index.mjs';

const choose = decide(start(), 'both');
const inserted = decide(choose, 'insert');
const speeds = decide(inserted, 'check', { seen: '162', speed: 'fast' });
const history = decide(speeds, 'continue');
const trace = decide(history, 'both');
const period = decide(trace, 'check', { extra: '4', period: '2,0' });
const fan = decide(period, 'continue');

function retry(state, action, values) {
  const result = decide(state, action, values);
  assert.equal(result.stage, state.stage);
  assert.ok(result.error);
  return result;
}

test('regular wheel frames agree despite opposite directions', () => {
  assert.deepEqual(frames(start()).map(f => f.angle), [0, 324, 288]);
  retry(start(), 'slow');
  retry(start(), 'fast');
  assert.equal(choose.stage, 'sample');
  const more = decide(choose, 'more');
  assert.equal(more.stage, 'sample');
  assert.equal(frames(more).length, 13);
  assert.equal(decide(more, 'more'), more);
  for (const [i, frame] of frames(more).entries()) {
    assert.equal(frame.angle, angle(-1, i * 100));
    assert.equal(frame.angle, angle(9, i * 100));
    assert.ok(frame.angle >= 0 && frame.angle < 360);
  }
  assert.equal(frames(more)[10].angle, 0);
  assert.deepEqual(frames(decide(more, 'insert')), frames(decide(speeds, 'more')));
});

test('one shot distinguishes a bad reading from a bad inference', () => {
  assert.equal(inserted.stage, 'shot');
  assert.deepEqual(frames(inserted)[1], { time: '50 мс', given: false, angle: 162 });
  assert.equal(angle(-1, 50), 342);
  retry(inserted, 'check');
  retry(inserted, 'check', { seen: '162' });
  const a = retry(inserted, 'check', { seen: '342', speed: 'fast' });
  const b = retry(inserted, 'check', { seen: '162', speed: 'slow' });
  assert.notEqual(a.error, b.error);
  assert.equal(speeds.stage, 'speed');
  assert.equal(decide(start(), 'continue').stage, 'wheel');
});

test('both histories match the photos, only A has consecutive crossings', () => {
  assert.equal(history.stage, 'history');
  retry(history, 'slow');
  retry(history, 'fast');
  assert.deepEqual(frames(history).map(f => f.a.direction), ['right', 'left', 'right']);
  assert.equal(trace.stage, 'trace');
  const list = frames(trace);
  assert.equal(list.length, 13);
  assert.deepEqual(list.filter(f => f.given), frames(history));
  for (const f of frames(history)) {
    assert.deepEqual(f.a, f.b);
    assert.ok(f.a.centre);
  }
  assert.deepEqual(list.filter(f => f.a.centre && !f.given), []);
  assert.deepEqual(list.filter(f => f.b.centre && !f.given).map(f => f.time),
    ['1/3 с', '2/3 с', '4/3 с', '5/3 с']);
  assert.deepEqual(pose(3, 1), { x: 1, direction: 'turning', centre: false });
  assert.equal(pose(1, 9).x, -1);
  retry(trace, 'check', { extra: '', period: '2' });
  retry(trace, 'check', { extra: '2', period: '2' });
  retry(trace, 'check', { extra: '4', period: '1' });
  assert.equal(period.stage, 'period');
});

test('strict decimal input preserves zero and rejects missing or ambiguous values', () => {
  for (const raw of [null, undefined, ' ', '', '1,2.0', '1e2', '1 2', '2s', '0x10', 'Infinity', '.', '1'.repeat(400)]) {
    assert.equal(readNumber(raw), null);
  }
  assert.equal(readNumber('0'), 0);
  assert.equal(readNumber(' +2,0 '), 2);
  assert.equal(readNumber('.5'), 0.5);
  assert.equal(readNumber('−2'), null);
});

test('fan transfer checks two predictions, limits and a different time fraction', () => {
  assert.equal(fan.stage, 'fan');
  assert.deepEqual(frames(fan).map(f => f.angle), [0, 0, 0]);
  for (const [rest, moving] of [['', '180'], ['0', ''], ['1', '180'], ['360', '180'], ['0', '-180'], ['0', '360'], ['0', '0']]) {
    retry(fan, 'check', { rest, moving });
  }
  const done = decide(fan, 'check', { rest: '0,0', moving: '180.0' });
  assert.equal(done.stage, 'finish');
  assert.deepEqual(frames(done)[1], { time: '25 мс', given: false, angle: 180 });
  const again = decide(done, 'another');
  assert.equal(again.stage, 'fan');
  assert.deepEqual(frames(again).map(f => f.time), ['0 мс', '25 мс', '50 мс']);
  retry(again, 'check', { rest: '0', moving: '180' });
  const last = decide(again, 'check', { rest: '0', moving: '270' });
  assert.equal(last.stage, 'finish');
  assert.deepEqual(frames(last)[1], { time: '18,75 мс', given: false, angle: 270 });
  assert.deepEqual(decide(last, 'reset'), start());
});

test('scrubbing is bounded and resets clear added frames and errors', () => {
  for (const state of [start(), inserted, decide(speeds, 'more'), trace, fan]) {
    const n = frames(state).length;
    for (const index of [-1, 0.5, n, NaN]) assert.equal(decide(state, 'scrub', { index }), state);
    for (const index of [0, n - 1]) assert.equal(decide(state, 'scrub', { index }).index, index);
    assert.deepEqual(decide(state, 'reset'), start());
  }
  assert.deepEqual(decide(retry(start(), 'fast'), 'reset'), start());
});

// Minimal host double exercises delegated handlers and abort without a browser.
test('mount, inspect, submit, restart, abort and remount', async () => {
  class Host extends EventTarget {
    set innerHTML(markup) {
      this.markup = markup;
      this.nodes = new Map();
      this.count = (markup.match(/data-row="/g) || []).length;
    }
    querySelector(key) {
      if (!this.nodes.has(key)) this.nodes.set(key, {
        setAttribute(name, value) { this[name] = value; }, focus() {},
        offsetLeft: 0, offsetWidth: 50, clientWidth: 260, scrollLeft: 0
      });
      return this.nodes.get(key);
    }
    querySelectorAll(key) {
      return Array.from({ length: this.count }, (_, i) => this.querySelector(key.slice(0, -1) + '="' + i + '"]'));
    }
    contains(target) { return target === this; }
    closest() { return this; }
    click(action) { this.dataset = { action }; this.dispatchEvent(new Event('click')); }
    submit(values) {
      this.elements = Object.entries(values).map(([name, value]) => ({ name, value }));
      assert.equal(this.dispatchEvent(new Event('submit', { cancelable: true })), false);
    }
  }
  const root = new Host();
  const controller = new AbortController();
  await mount(root, controller);
  assert.equal(root.count, 3);
  const slider = root.querySelector('input[type="range"]');
  root.type = 'range';
  root.valueAsNumber = 0;
  root.dispatchEvent(new Event('input'));
  assert.equal(root.querySelector('input[type="range"]'), slider);
  assert.equal(slider.value, '0');
  root.click('both');
  root.click('more');
  assert.equal(root.count, 13);
  root.click('insert');
  assert.equal(root.count, 14);
  assert.equal(root.querySelector('[data-reading]').textContent, '162°');
  root.submit({ seen: '342', speed: 'fast' });
  assert.ok(root.querySelector('.ws-error').textContent);
  root.submit({ seen: '162', speed: 'fast' });
  root.click('continue');
  root.click('both');
  assert.equal(root.count, 13);
  root.submit({ extra: '4', period: '2' });
  root.click('continue');
  root.submit({ rest: '0', moving: '180' });
  assert.match(root.markup, /Одного кадра достаточно/);
  root.click('another');
  root.click('reset');
  assert.match(root.markup, /Какие скорости/);
  root.click('both');
  controller.abort();
  root.click('insert');
  assert.equal(root.count, 3);
  await mount(root, new AbortController());
  assert.match(root.markup, /Какие скорости/);
});
