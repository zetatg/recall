import { test } from "node:test";
import assert from "node:assert/strict";
import { rng, seedFromString, levelSpec, makePattern, Round, score, shareText } from "../docs/game.js";

test("rng is deterministic and in [0,1)", () => {
  const a = rng(42), b = rng(42);
  for (let i = 0; i < 1000; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
  assert.notEqual(rng(1)(), rng(2)());
  assert.equal(seedFromString("2026-12-02"), seedFromString("2026-12-02"));
});

test("difficulty ramps up and tops out at 10x10", () => {
  const specs = Array.from({ length: 40 }, (_, i) => levelSpec(i + 1));
  assert.equal(specs[0].size, 4);
  assert.equal(specs[39].size, 10);
  for (let i = 1; i < specs.length; i++) {
    assert.ok(specs[i].size >= specs[i - 1].size);
    assert.ok(specs[i].cells >= specs[i - 1].cells);
    assert.ok(specs[i].showMs <= specs[i - 1].showMs);
    assert.ok(specs[i].cells < specs[i].size ** 2);
  }
  assert.ok(levelSpec(99, "sequence").showMs >= 380);
});

test("shapes are distinct, in range and connected", () => {
  const random = rng(7);
  for (let level = 1; level <= 30; level++) {
    const { size, cells } = levelSpec(level);
    const p = makePattern(size, cells, random);
    assert.equal(new Set(p).size, cells);
    assert.ok(p.every((c) => c >= 0 && c < size * size));
    // flood fill from the first cell must reach every cell
    const set = new Set(p), seen = new Set([p[0]]), stack = [p[0]];
    while (stack.length) {
      const c = stack.pop(), r = Math.floor(c / size), k = c % size;
      for (const [dr, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (r + dr) * size + (k + dk);
        if (r + dr >= 0 && r + dr < size && k + dk >= 0 && k + dk < size && set.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
      }
    }
    assert.equal(seen.size, cells, `level ${level} shape is not connected`);
  }
});

test("sequences keep their order and the same seed gives the same daily game", () => {
  const a = makePattern(6, 8, rng(seedFromString("2026-12-02")), "sequence");
  const b = makePattern(6, 8, rng(seedFromString("2026-12-02")), "sequence");
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 8);
});

test("shape rounds accept any order", () => {
  const r = new Round([3, 4, 5]);
  assert.equal(r.pick(5), "hit");
  assert.equal(r.pick(5), "repeat");
  assert.equal(r.pick(3), "hit");
  assert.equal(r.remaining, 1);
  assert.equal(r.pick(4), "done");
  assert.equal(r.pick(9), "repeat");
});

test("a wrong cell ends the round", () => {
  const r = new Round([1, 2]);
  assert.equal(r.pick(7), "miss");
  assert.equal(r.over, true);
});

test("sequence rounds need the right order", () => {
  const r = new Round([9, 2, 6], "sequence");
  assert.equal(r.pick(9), "hit");
  assert.equal(r.pick(6), "miss");
  const ok = new Round([9, 2, 6], "sequence");
  ["hit", "hit", "done"].forEach((want, i) => assert.equal(ok.pick([9, 2, 6][i]), want));
});

test("scoring rewards size, speed and sequence mode", () => {
  const s = levelSpec(5);
  assert.ok(score(s, 500) > score(s, 5000));
  assert.equal(score(s, 999999), s.cells * 10);
  assert.ok(score(levelSpec(10), 3000) > score(levelSpec(2), 3000));
  assert.ok(score(levelSpec(5, "sequence"), 3000) > score(levelSpec(5), 3000));
});

test("share text", () => {
  assert.equal(shareText("2026-12-02", 4, [true, true, false], "shape"), "recall daily 2026-12-02 · level 4\n🟩🟩🟥");
});
