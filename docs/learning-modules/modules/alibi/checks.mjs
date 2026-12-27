import test from "node:test";
import assert from "node:assert/strict";
import { mount, readNumber, newCase, predict, inspect, sample, save, paired, complete, checkMinute } from "./index.mjs";

test("decimal input distinguishes zero from absent, ambiguous and out-of-grid readings", () => {
  for (const raw of ["", " ", null, undefined, "1,2.0", "1.1.1", "3e0", "-1", "10 m/s", "20.1", "9.99", Infinity, NaN]) {
    assert.equal(readNumber(raw, 20, 1), null);
  }
  for (const [raw, value] of [["0", 0], ["+0,5", 0.5], [".1", 0.1], [" 20.00 ", 20]]) {
    assert.equal(readNumber(raw, 20, 1), value);
  }
  assert.equal(readNumber("100,1", 200, 0), null);
});

test("same camera record requires a prediction, two opposite verdicts and immutable snapshots", () => {
  const s = newCase(0);
  s.raw = ["10", "10", "10"];
  assert.equal(save(s).ok, false);
  assert.equal(predict(s, 4), false);
  assert.equal(predict(s, 0), true);
  assert.equal(predict(s, 2), false);
  assert.equal(save(s).ok, true);
  assert.equal(complete(s), false);
  s.raw[0] = "8";
  s.raw[2] = "12";
  assert.equal(inspect(s).slot, 0);
  assert.equal(save(s).ok, false);
  assert.deepEqual(s.saved[0].rates, [10, 10, 10]);
  s.raw = ["7,9", "10", "12.1"];
  assert.equal(save(s).ok, true);
  assert.equal(complete(s), true);
  assert.deepEqual(s.saved.map(item => item.area), [60, 60]);
  assert.equal(save(s).ok, false);
  const fresh = newCase(0);
  assert.equal(fresh.prediction, null);
  assert.deepEqual(fresh.saved, [null, null]);
  assert.equal(inspect(fresh).area, 48);
});

test("integrals across knots and partial intervals distinguish average from instantaneous speed", () => {
  const t = [0, 3, 6], v = [5, 10, 15];
  assert.deepEqual(sample(t, v, 0), { rate: 5, area: 0 });
  assert.deepEqual(sample(t, v, 3), { rate: 10, area: 22.5 });
  assert.deepEqual(sample(t, v, 4.2), { rate: 12, area: 35.7 });
  assert.deepEqual(sample(t, v, 6), { rate: 15, area: 60 });
  for (const time of [-1, 6.01, NaN]) assert.throws(() => sample(t, v, time), RangeError);
});

test("a point above the limit never excuses a distance error", () => {
  const s = newCase(0);
  predict(s, 1);
  for (const [end, gap] of [["14.9", -0.15], ["15.1", 0.15]]) {
    s.raw = ["5", "10", end];
    assert.equal(inspect(s).gap, gap);
    assert.equal(save(s).ok, false);
  }
  s.raw = ["", "20", "0"];
  assert.equal(inspect(s).invalid, 0);
  assert.equal(save(s).ok, false);
  s.raw[0] = "0";
  assert.equal(save(s).ok, true);
  assert.equal(s.saved[1].peak, 20);
  assert.equal(paired(s), false);
});

test("each additional speed reading allows a distinct longer history under identical observations", () => {
  assert.throws(() => newCase(1, 4), RangeError);
  for (const checkpoint of [1, 2, 3]) {
    const s = newCase(1, checkpoint);
    predict(s, 1);
    assert.equal(s.times[2], checkpoint);
    s.raw[2] = "3";
    assert.equal(save(s).ok, false);
    s.raw[2] = "2";
    s.raw[1] = "1.9";
    assert.equal(save(s).ok, false);
    s.raw[1] = "2.1";
    assert.equal(save(s).ok, true);
    assert.equal(s.saved[1].area, 8 + checkpoint / 20);
    s.raw[1] = "2";
    assert.equal(save(s).ok, true);
    assert.equal(complete(s), true);
    for (const record of s.saved) {
      for (const t of [0, checkpoint, 4]) assert.equal(sample(s.times, record.rates, t).rate, 2);
    }
  }
});

test("heater needs the exact budget, correct classification and a new counterexample", () => {
  const s = newCase(2);
  assert.equal(checkMinute(s, "0", "3").ok, false);
  s.raw = ["20", "60", "100"];
  assert.equal(save(s, 1).ok, false);
  assert.equal(save(s, 0).ok, true);
  s.raw = ["0", "10", "200"];
  assert.equal(save(s, 1).ok, false);
  s.raw[1] = "20";
  assert.equal(save(s, 0).ok, false);
  assert.equal(save(s, 1).ok, true);
  assert.equal(paired(s), true);
  assert.equal(complete(s), false);
  for (const [power, kJ] of [["", 3], [100, 6], [101, 6], [200, 6], [0, ""], [201, 9], [80, "5.401"]]) {
    assert.equal(checkMinute(s, power, kJ).ok, false);
  }
  for (const [power, kJ] of [[0, 3], [101, "6,03"], [200, 9]]) assert.equal(checkMinute(s, power, kJ).ok, true);
  assert.equal(complete(s), true);
});

// Only the host surface used by mount. Match actual data attributes in the rendered markup.
function host() {
  const nodes = new Map(), events = new Map();
  function parse(html) {
    for (const [tag] of html.matchAll(/<[a-z][^>]*>/g)) {
      const el = {
        dataset: {}, attributes: {}, focus() {}, setPointerCapture() {},
        closest() { return this; },
        getBoundingClientRect() { return { top: 0, height: 266 }; },
        setAttribute(name, value) { this.attributes[name] = value; },
        set innerHTML(content) { parse(content); }
      };
      if (tag.startsWith("<h3")) nodes.set("h3", el);
      for (const [attr, key, value] of tag.matchAll(/data-([a-z]+)(?:="([^"]*)")?/g)) {
        el.dataset[key] = value ?? "";
        nodes.set("[" + attr + "]", el);
      }
    }
  }
  const get = selector => nodes.get(selector);
  const root = {
    set innerHTML(html) { nodes.clear(); parse(html); },
    querySelector: get,
    contains: el => [...nodes.values()].includes(el),
    addEventListener(name, fn, { signal }) {
      events.set(name, fn);
      signal.addEventListener("abort", () => events.delete(name));
    }
  };
  const send = (name, selector, extra) => {
    const target = get(selector);
    assert.ok(target, selector);
    events.get(name)?.({ target, preventDefault() {}, ...extra });
  };
  const input = (selector, value) => {
    get(selector).value = value;
    send("input", selector);
  };
  return { root, get, send, input, click: selector => send("click", selector) };
}

test("mounted workflow gates stages, supports replay, drag, reset, transfer and host abort", async () => {
  const { root, get, send, input, click } = host();
  const controller = new AbortController();
  await mount(root, { signal: controller.signal });
  const enter = (...values) => values.forEach((v, i) => input('[data-value="' + i + '"]', String(v)));
  assert.equal(get('[data-case="1"]').disabled, true);
  click('[data-predict="0"]');
  const field = get('[data-value="0"]');
  send("pointerdown", '[data-handle="0"]', { pointerId: 7, button: 0 });
  send("pointermove", "[data-graph]", { pointerId: 7, clientY: 126 });
  send("pointerup", "[data-graph]", { pointerId: 7 });
  assert.equal(field.value, "10");
  assert.equal(get('[data-value="0"]'), field);
  send("keydown", '[data-value="0"]', { key: "ArrowUp" });
  assert.equal(field.value, "10.1");
  enter("", 10, 10);
  assert.equal(get("[data-trace]").attributes.d, "");
  enter(10, 10, 10);
  click('[data-save=""]');
  assert.equal(get('[data-case="1"]').disabled, true);
  enter(5, 10, 15);
  assert.ok(get("[data-excess]").attributes.d);
  assert.equal(get("[data-calculation]").textContent, "22,5 м + 37,5 м = 60 м");
  click('[data-save=""]');
  input("[data-time]", "3");
  assert.equal(get('[data-reading="1"]').textContent, "22,5 м · 10 м/с");
  assert.equal(get('[data-case="1"]').disabled, false);
  click("[data-next]");
  get("[data-checkpoint]").value = "1";
  click('[data-predict="1"]');
  click('[data-save=""]');
  click("[data-restart]");
  assert.ok(get("[data-checkpoint]"));
  get("[data-checkpoint]").value = "3";
  click('[data-predict="0"]');
  click('[data-save=""]');
  input('[data-value="3"]', "4");
  click('[data-save=""]');
  assert.equal(get('[data-case="2"]').disabled, false);
  click("[data-next]");
  enter(60, 60, 60);
  click('[data-save="0"]');
  enter(0, 120, 0);
  click('[data-save="1"]');
  input("[data-power]", "80");
  input("[data-energy]", "5,4");
  click("[data-minute]");
  assert.equal(get("[data-result]").dataset.tone, "ok");
  assert.match(get('[data-case="2"]').textContent, /✓/);
  click('[data-case="0"]');
  assert.ok(get("[data-time]"));
  click('[data-case="2"]');
  assert.equal(get("[data-energy]").value, "5,4");
  input("[data-energy]", "5");
  assert.doesNotMatch(get('[data-case="2"]').textContent, /✓/);
  click("[data-minute]");
  assert.equal(get("[data-result]").dataset.tone, "retry");
  controller.abort();
  click("[data-restart]");
  assert.ok(get("[data-result]"));
});
