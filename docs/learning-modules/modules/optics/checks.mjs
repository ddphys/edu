import test from "node:test";
import assert from "node:assert/strict";
import {
  mount, readNumber, positions, bench, adjust, rayHeight, diagram, claim,
  proofCheck, transferCheck, spot, newFilm, filmStep
} from "./index.mjs";

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
}

test("60 cm is impossible, 80 has one solution and 90 has two", () => {
  const b = bench();
  assert.equal(b.v, 60);
  assert.equal(b.blur, 1);
  assert.equal(claim(b, "focus"), false);
  assert.equal(claim(b, "impossible"), true);
  assert.deepEqual(positions(20, 79.9999), []);
  assert.deepEqual(positions(20, 80), [40]);
  assert.equal(positions(20, 80.0001).length, 2);
  assert.deepEqual(positions(20, 90), [30, 60]);
  assert.equal(claim(bench(20, 40, 80), "focus"), true);
  assert.equal(claim(bench(20, 39, 80), "focus"), false);
  assert.equal(claim(bench(20, 29, 90), "impossible"), false);
  assert.equal(claim(bench(), ""), false);
});

test("every slider mark agrees with u(D − u) = fD and with ray separation", () => {
  for (let D = 40; D <= 120; D++) {
    for (let f = 5; f <= 30; f++) {
      const roots = positions(f, D);
      assert.equal(roots.length, D < 4*f ? 0 : D === 4*f ? 1 : 2);
      for (const x of roots) {
        const exact = bench(f, x, D);
        close(x * (D - x), f * D);
        close(exact.v, D - x);
        assert.equal(exact.sharp, true);
        assert.equal(exact.blur, 0);
      }
      for (let u = 5; u <= D - 5; u++) {
        const b = bench(f, u, D);
        assert.equal(b.sharp, u * (D - u) === f * D);
        close(b.blur, Math.abs(rayHeight(b, 1, D) - rayHeight(b, -1, D)));
        assert.equal(b.blur === 0, b.sharp);
      }
    }
  }
});

test("new rail with fractional solutions cannot be dismissed as impossible", () => {
  const b = bench(17, 24, 83);
  assert.equal(b.roots.length, 2);
  assert.equal(claim(b, "impossible"), false);
  for (const x of b.roots) {
    assert.equal(bench(17, Math.round(x), 83).sharp, false);
    assert.ok(bench(17, x, 83).sharp);
  }
  assert.equal(adjust(bench(20, 95, 110), "D", 40).u, 35);
  assert.equal(adjust(bench(), "f", 30).kind, "parallel");
  for (const args of [[0, 20, 60], [20, 56, 60], [20, NaN, 60], [20, 5, Infinity]]) {
    assert.throws(() => bench(...args), RangeError);
  }
  assert.throws(() => adjust(b, "u", 22.2), RangeError);
  assert.throws(() => adjust(b, "v", 10), RangeError);
});

test("focal rays remain parallel and virtual extensions meet behind the lamp", () => {
  const p = bench(20, 20, 90);
  assert.equal(p.kind, "parallel");
  assert.equal(p.v, Infinity);
  assert.equal(p.blur, 2);
  assert.equal(p.sharp, false);
  for (const edge of [-1, 0, 1]) close(rayHeight(p, edge, 40) - edge, -1);
  const virtual = bench(20, 10, 90);
  assert.equal(virtual.kind, "virtual");
  assert.equal(virtual.v, -20);
  assert.equal(virtual.blur, 10);
  assert.equal(claim(virtual, "impossible"), false);
  for (const edge of [-1, 0, 1]) {
    close(rayHeight(virtual, edge, -10), 2);
    close(rayHeight(bench(), edge, 90), -2);
  }
});

test("narrow and wide drawings have finite coordinates and mark off-scale images", () => {
  for (const w of [280, 320, 489, 490, 1080]) {
    for (const b of [bench(), bench(30, 29, 120), bench(30, 31, 120), bench(5, 5, 40),
      bench(20, 10, 90), bench(30, 60, 120), bench(5, 115, 120)]) {
      const pic = diagram(b, w);
      assert.doesNotMatch(pic.svg, /NaN|Infinity|undefined/);
      assert.match(pic.svg, /class="glass"/);
      if (b.kind === "parallel") assert.doesNotMatch(pic.svg, /image-arrow|ghost|outside/);
      else if (!pic.visible) assert.match(pic.svg, /outside/);
      else assert.match(pic.svg, b.kind === "real" ? /image-arrow/ : /ghost/);
    }
  }
});

test("proof and transfer require numbers and sound reasons", () => {
  for (const invalid of ["", " ", "12,2.2", "1e2", "4 cm", "NaN", "Infinity", null]) {
    assert.equal(readNumber(invalid), null);
  }
  assert.equal(readNumber(" 0 "), 0);
  assert.equal(readNumber(",25"), .25);
  assert.equal(proofCheck("maximum", ""), "missing");
  assert.equal(proofCheck("maximum", "0"), "distance");
  assert.equal(proofCheck("strict", "80"), "bound");
  assert.equal(proofCheck("maximum", "80,0"), "proved");
  assert.equal(transferCheck("bench", "25", "near"), "reason");
  assert.equal(transferCheck("bench", "20", "equal"), "length");
  assert.equal(transferCheck("bench", "25.0", "equal"), "passed");
  assert.deepEqual(positions(25, 100), [50]);
  assert.deepEqual(positions(25.01, 100), []);
});

test("one exposure freezes distance even for a point and accepts only supported inferences", () => {
  assert.throws(() => newFilm(12), RangeError);
  for (const secret of [10, 15]) {
    const fresh = newFilm(secret);
    assert.equal(filmStep(fresh, "identify", "either"), fresh);
    assert.equal(filmStep(fresh, "place", 11), fresh);
    for (const d of [10, 12, 15]) {
      const taken = filmStep(filmStep(fresh, "place", d), "expose");
      assert.equal(taken.diameter, d === 12 ? 2.4 : d === secret ? 0 : d === 10 ? 4 : 6);
      assert.equal(filmStep(taken, "place", 10), taken);
      assert.equal(filmStep(taken, "expose"), taken);
      for (const response of ["", "10", "15", "either"]) {
        const next = filmStep(taken, "identify", response);
        assert.equal(next.solved, response === (d === 12 ? "either" : String(secret)));
        assert.equal(filmStep(next, "place", 15), next);
      }
    }
    assert.equal(fresh.diameter, null);
  }
});

test("the mirror transfer needs both widths and the direction argument", () => {
  close(spot(12, 16), 4);
  close(spot(24, 16), 4);
  assert.equal(transferCheck("mirror", "4", "opposite", ""), "missing");
  assert.equal(transferCheck("mirror", "-4", "opposite", "4"), "spots");
  assert.equal(transferCheck("mirror", "4", "point", "4"), "reason");
  assert.equal(transferCheck("mirror", "4,0", "opposite", "4.0"), "passed");
});

// Exercise the actual delegated handlers without a browser or a DOM package.
// This fixture models only the elements and queries used by the module.
function fixture() {
  const handlers = new Map();
  const nodes = [];
  let section;
  const findAll = (selector, scope) => nodes.filter(n => {
    if (scope && n.section !== scope) return false;
    if (selector === ".modes button") return n.tab;
    if (selector === 'input[type="text"], select') return n.tag === "select" || n.attrs.type === "text";
    if (selector.startsWith(".")) return n.attrs.class?.split(" ").includes(selector.slice(1));
    const [, attr, value] = selector.match(/\[([\w-]+)(?:="([^"]+)")?\]/);
    return attr in n.attrs && (value === undefined || n.attrs[attr] === value);
  });
  const root = {
    clientWidth: 320,
    set innerHTML(html) {
      for (const [, tag, raw] of html.matchAll(/<(section|input|select|button|svg|p|b|div)\b([^>]*)>/g)) {
        const attrs = {};
        const dataset = {};
        for (const [, key, value] of raw.matchAll(/([\w-]+)="([^"]*)"/g)) {
          attrs[key] = value;
          if (key.startsWith("data-")) dataset[key.slice(5)] = value;
        }
        const node = {
          attrs, dataset, tag, section, name: attrs.name, value: "", hidden: raw.includes(" hidden"),
          tab: !!dataset.mode && !section, focus() {},
          closest(selector) { return selector === "button" ? this : this.section?.hidden ? this.section : null; },
          setAttribute(key, value) { this.attrs[key] = value; },
          querySelectorAll(selector) { return findAll(selector, this); }
        };
        nodes.push(node);
        if (tag === "section") section = node;
      }
    },
    querySelectorAll: selector => findAll(selector),
    querySelector(selector) {
      const match = findAll(selector)[0];
      assert.ok(match, "Missing " + selector);
      return match;
    },
    contains: target => nodes.includes(target),
    addEventListener: (type, fn) => handlers.set(type, fn),
    removeEventListener: type => handlers.delete(type)
  };
  const lookup = (attr, key) => root.querySelector(`[${attr}="${key}"]`);
  return {
    root, handlers, lookup,
    click(key, attr = "act") { handlers.get("click")({target: lookup("data-" + attr, key)}); },
    input(key, value) {
      const target = lookup("name", key);
      target.value = value;
      handlers.get("input")({target});
    }
  };
}

test("mount, exact position, stage locks, retries, resets and abort", async () => {
  const {root, handlers, lookup, click, input} = fixture();
  const controller = new AbortController();
  const cleanup = await mount(root, {signal: controller.signal});
  const locked = key => lookup("data-unlock", key).hidden;
  const success = key => lookup("data-note", key).dataset.ok === "true";
  click("impossible");
  assert.ok(success("bench"));
  click("90", "rail");
  input("u", "60");
  click("focus");
  assert.ok(success("bench"));
  input("D", "100");
  click("focus");
  assert.ok(!root.querySelector(".exact").hidden);
  click("1", "root");
  assert.ok(success("bench"));
  click("reset-bench");
  assert.equal(lookup("name", "D").value, "60");
  assert.equal(lookup("name", "u").value, "30");
  click("proof", "mode");
  assert.ok(locked("proof"));
  input("minimum", "80");
  input("bound", "strict");
  click("prove");
  assert.ok(locked("proof"));
  input("bound", "maximum");
  click("prove");
  assert.ok(!locked("proof"));
  input("longest", "25");
  input("why", "equal");
  click("apply");
  assert.ok(success("apply"));
  click("reset-proof");
  assert.ok(locked("proof"));
  assert.equal(lookup("name", "longest").value, "");
  click("film", "mode");
  assert.ok(locked("identify"));
  click("expose");
  assert.ok(!locked("identify"));
  assert.ok(lookup("data-distance", "10").disabled);
  input("identity", "10");
  click("identify");
  assert.ok(locked("film"));
  input("identity", "either");
  click("identify");
  assert.ok(!locked("film"));
  input("short", "4");
  input("long", "4");
  input("direction", "opposite");
  click("mirror");
  assert.ok(success("mirror"));
  click("reset-film");
  assert.ok(locked("film") && locked("identify"));
  assert.equal(lookup("name", "identity").value, "");
  assert.equal(lookup("name", "short").value, "");
  assert.ok(!lookup("data-act", "expose").disabled);
  controller.abort();
  assert.equal(handlers.size, 0);
  cleanup();
});
