import test from "node:test";
import assert from "node:assert/strict";
import { signalAt, coverage, replay, attack, census, initial, transition, gradeBeacon, mount } from "./index.mjs";

const days = Array.from({ length: 12 }, (_, i) => i + 1);
const choose = (id, times) => times.reduce((s, t) => transition(s, "pick", t), initial(id));
const lock = times => transition(choose("orbit", times), "lock");
const answer = (s, periods) => transition(periods.reduce((x, p) => transition(x, "choose", p), s), "check");

test("exact periodic events, inclusive endpoints and invalid data", () => {
  for (const p of [2, 3, 4, 6]) {
    assert.equal(signalAt(p, 0), true);
    assert.equal(signalAt(p, 1), false);
    assert.equal(signalAt(p, 12), true);
  }
  for (const p of [0, -1, 2.5, "", null, Infinity]) assert.throws(() => signalAt(p, 1), RangeError);
  for (const t of [-1, 1.5, "2", null, NaN]) assert.throws(() => signalAt(2, t), RangeError);
  for (const t of [[0], [13], [1,1], [1.1], [""], [null], ["4"], Array(1), undefined]) {
    assert.throws(() => coverage("orbit", t), RangeError);
  }
  assert.throws(() => initial("unknown"), RangeError);
  assert.throws(() => attack("orbit", []), RangeError);
  assert.throws(() => replay("orbit", [1], 2, 2), RangeError);
  assert.throws(() => replay("orbit", [1], 1, 4), RangeError);
  assert.equal(coverage("orbit", []).safe, false);
});

test("a missing record is unknown, even when every surviving image is blank", () => {
  assert.deepEqual(attack("orbit", [1]).fits, [2,3,6]);
  assert.deepEqual(attack("orbit", [6,12]).fits, [2,3,6]);
  const result = attack("orbit", [4,2,3]);
  assert.equal(result.lost, 3);
  assert.deepEqual(result.readings, [false, null, false]);
  assert.deepEqual(result.fits, [3,6]);
  assert.deepEqual(replay("orbit", [2,3,4], 4, 3).fits, [3]);
  assert.deepEqual(replay("orbit", [2,3,4,9], 2, 6).readings, [null,false,false,false]);
  assert.deepEqual(replay("orbit", [2,3,4,9], 2, 6).fits, [6]);
  assert.deepEqual(coverage("orbit", days).compared.map(p => p.differences),
    [[2,3,4,8,9,10], [2,4,8,10], [3,9]]);
});

// Independent oracle. Generate events by repeated addition, delete a slot,
// group identical records and check every true period for every schedule.
for (const [id, periods, minimum, n] of [
  ["orbit", [2,3,6], 4, 6], ["practice", [2,4], 2, 3], ["beacon", [4,6], 2, 3]
]) {
  test(id + " · brute-force all possible losses and periods", () => {
    const events = periods.map(p => {
      const row = Array(13).fill("0");
      for (let t = 0; t <= 12; t += p) row[t] = "1";
      return row;
    });
    const stats = census(id);
    assert.equal(stats.minimum, minimum);
    assert.equal(stats.examples.length, n);
    const counts = Array.from({ length: 13 }, () => ({ tried: 0, safe: 0 }));
    const best = [];
    counts[0].tried++;
    for (let mask = 1; mask < 4096; mask++) {
      const times = days.filter(t => (mask >> (t - 1)) & 1);
      const trial = attack(id, times);
      let worst = 0;
      for (const lost of times) {
        const signatures = events.map(row => times.map(t => t === lost ? "x" : row[t]).join(""));
        for (const [i, record] of signatures.entries()) {
          const fits = periods.filter((p, j) => signatures[j] === record);
          worst = Math.max(worst, fits.length);
          if (lost === trial.lost && periods[i] === trial.truth) {
            assert.deepEqual(trial.fits, fits);
            assert.equal(trial.readings.map(x => x === null ? "x" : Number(x)).join(""), record);
          }
        }
      }
      assert.ok(times.includes(trial.lost) && periods.includes(trial.truth));
      assert.equal(trial.fits.length, worst);
      assert.equal(coverage(id, times).safe, worst === 1);
      counts[times.length].tried++;
      if (worst === 1) {
        counts[times.length].safe++;
        if (times.length === minimum) best.push(times);
        assert.ok(times.length >= minimum);
      }
    }
    assert.deepEqual(stats.counts, counts);
    assert.deepEqual(stats.examples, best);
  });
}

test("edit, lock, incomplete and inconsistent guesses, retry, replay and reset", () => {
  let s = initial();
  assert.equal(transition(s, "lock"), s);
  s = choose("orbit", [12,2,3,4,12]);
  assert.deepEqual(s.times, [2,3,4]);
  s = transition(s, "lock");
  assert.equal(s.phase, "identify");
  assert.equal(transition(s, "pick", 9), s);
  assert.equal(transition(s, "check"), s);
  assert.equal(transition(s, "choose", 4), s);
  s = answer(s, [2]);
  assert.equal(s.phase, "identify");
  assert.ok(s.checked);
  s = answer(s, [2,3]);
  assert.equal(s.phase, "identify");
  s = answer(s, [6]);
  assert.equal(s.phase, "report");
  assert.equal(transition(s, "loss", 12), s);
  const replayed = transition(s, "loss", 4);
  assert.equal(replayed.loss, 4);
  assert.equal(replayed.trial.lost, 3);
  s = transition(replayed, "edit");
  assert.deepEqual(s, choose("orbit", [2,3,4]));
  s = transition(transition(s, "pick", 9), "lock");
  assert.equal(s.trial.fits.length, 1);
  assert.equal(answer(s, s.trial.fits).phase, "report");
  assert.deepEqual(transition(s, "reset"), initial());
  assert.deepEqual(transition(s, "switch", "practice"), initial("practice"));
  assert.equal(answer(lock([12]), [2,3,6]).phase, "report");
});

test("new overbooked case and a practice trap with a common multiple", () => {
  assert.equal(coverage("orbit", [3,6,8,9,10,11]).safe, true);
  assert.equal(coverage("practice", [4,6]).safe, false);
  assert.deepEqual(attack("practice", [4,6]).fits, [2,4]);
  assert.equal(coverage("practice", [6,10]).safe, true);
  assert.deepEqual(transition(choose("practice", [6,10]), "reset"), initial("practice"));
});

test("beacon requires two independent times, both predictions and a valid explanation", () => {
  assert.deepEqual(census("beacon").examples, [[4,6],[4,8],[6,8]]);
  assert.ok(gradeBeacon([4,8], [0,0], 0).correct);
  assert.ok(gradeBeacon([6,4], [1,0], 0).correct);
  assert.ok(!gradeBeacon([6,8], [1,0], 2).correct);
  assert.deepEqual(gradeBeacon([6,8], [0,1], 0).wrong, [6,8]);
  assert.equal(gradeBeacon([1,12], [3,2], 0).correct, false);
  assert.equal(gradeBeacon([4,12], [0,2], 0).safe, false);
  for (const args of [[[4], [0], 0], [[4,4],[0,0],0], [[4,6], [0,""],0],
    [[4,6],[0,1],null], [[4,6],[0,1],4], [[4,6],[0,1,1],0]]) {
    assert.throws(() => gradeBeacon(...args), RangeError);
  }
  let s = choose("beacon", [8,6,12]);
  assert.deepEqual(s.times, [6,8]);
  s = transition(s, "predict", {time: 8, answer: 0});
  s = transition(s, "reason", 0);
  assert.equal(transition(s, "test"), s);
  s = transition(s, "predict", {time: 6, answer: 1});
  s = transition(s, "test");
  assert.ok(s.review.correct);
  s = transition(s, "predict", {time: 8, answer: null});
  assert.equal(s.review, null);
  assert.equal(transition(s, "test"), s);
  assert.deepEqual(transition(s, "pick", 8), choose("beacon", [6]));
  assert.deepEqual(transition(s, "reset"), initial("beacon"));
});

test("mount connects the planner, feedback, replay and transfer to scoped events", async () => {
  // Small host double for render paths and listener lifetime. No layout engine.
  const controller = new AbortController();
  const handlers = new Map();
  const fields = new Map();
  const slots = days.map(t => ({
    dataset: { n: String(t) }, classList: { toggle() {} },
    setAttribute(key, value) { this[key] = value; }, querySelector() { return {}; }
  }));
  function field(key) {
    if (!fields.has(key)) fields.set(key, { focus() {} });
    return fields.get(key);
  }
  const root = {
    querySelector: field,
    querySelectorAll: key => key === "[data-act=pick]" ? slots : [],
    contains: () => true,
    addEventListener(type, fn, {signal}) {
      assert.equal(signal, controller.signal);
      handlers.set(type, fn);
      signal.addEventListener("abort", () => handlers.delete(type));
    }
  };
  await mount(root, { signal: controller.signal });
  const click = (act, n, id) => handlers.get("click")({
    target: { closest: () => ({ dataset: { act, n, id } }) }, preventDefault() {}
  });
  const change = (dataset, value = "") => handlers.get("change")({ target: {dataset, value} });
  const panel = () => field("[data-body]").innerHTML;
  assert.equal(root.innerHTML.match(/data-act="pick"/g).length, 12);
  for (const n of [2,3,4]) click("pick", n);
  assert.equal(slots[1]["aria-pressed"], "true");
  click("lock");
  assert.match(panel(), /Снимок за ночь 3 потерян/);
  change({ choice: "2" });
  click("check");
  assert.match(field("[data-error]").textContent, /исключает период 2 сут/);
  for (const choice of ["2","3","6"]) change({ choice });
  click("check");
  assert.match(panel(), /План может подвести/);
  assert.match(panel(), /Почему нужно не меньше 4 ночей/);
  change({loss: ""}, "4");
  assert.match(field("[data-replay]").innerHTML, /Без снимка за ночь 4/);
  click("switch", 0, "practice");
  for (const n of [2,6]) click("pick", n);
  click("lock");
  change({choice: String(attack("practice",[2,6]).truth)});
  click("check");
  assert.match(panel(), /Минимум достигнут/);
  click("switch", 0, "beacon");
  for (const n of [4,8]) click("pick", n);
  assert.match(panel(), /data-predict="8"/);
  for (const predict of ["4","8"]) change({predict}, "0");
  change({reason: "3"});
  click("test");
  assert.match(field("[data-review]").innerHTML, /Выбери другое объяснение/);
  change({reason: "0"});
  click("test");
  assert.match(field("[data-review]").innerHTML, /Достаточно любого снимка/);
  click("reset");
  assert.equal(slots[3]["aria-pressed"], "false");
  controller.abort();
  assert.equal(handlers.size, 0);
});
