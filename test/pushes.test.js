import test from "node:test";
import assert from "node:assert/strict";
import { FACTORY, indexOf, position } from "../js/layout.js";
import { finished, inputs, plan, push, signal, startTrial, summary, target, toFile } from "../js/pushes.js";

let seed = 1;
const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test("the test covers every letter and leaves out what the browser cannot see", () => {
  const all = inputs(FACTORY);
  const letters = all.filter((i) => /^Key/.test(signal(FACTORY, i)));
  assert.equal(new Set(letters.map((i) => signal(FACTORY, i))).size, 26);
  assert.ok(all.includes(indexOf("left", "index", "n")), "Backspace");
  assert.ok(!all.includes(indexOf("left", "thumb2", "n")), "mouse click");
  assert.ok(!all.includes(indexOf("right", "thumb2", "e")), "Dup");
  assert.ok(all.every((i) => !["pinky", "middle2", "ring2"].includes(position(i).name)));
});

test("every input comes twice, and pairs can be told apart", () => {
  const trials = plan(FACTORY, rng);
  const singles = trials.filter((t) => t.kind === "single");
  assert.equal(singles.length, 2 * inputs(FACTORY).length);
  for (const round of [1, 2]) assert.equal(new Set(singles.filter((t) => t.round === round).map((t) => t.keys[0])).size, inputs(FACTORY).length);
  const pairs = trials.filter((t) => t.kind !== "single");
  for (const p of pairs) assert.notEqual(signal(FACTORY, p.keys[0]), signal(FACTORY, p.keys[1]));
  for (const kind of ["same switch", "same switch, opposite", "thumb1 to thumb2", "thumb1 to thumb3", "thumb2 to thumb3", "other hand", "same hand"]) {
    assert.ok(pairs.some((p) => p.kind === kind), kind);
  }
  assert.ok(pairs.filter((p) => p.kind.startsWith("same switch")).every((p) => Math.floor(p.keys[0] / 5) === Math.floor(p.keys[1] / 5)));
});

test("finding the switch and recovering from a mistake are not timed", () => {
  const e = indexOf("left", "index", "s");
  const run = startTrial({ kind: "single", round: 1, keys: [e], count: 4 });
  assert.ok(push(run, FACTORY, "KeyE", 5000));
  assert.ok(push(run, FACTORY, "KeyE", 5200));
  assert.ok(!push(run, FACTORY, "KeyR", 5300));
  assert.ok(push(run, FACTORY, "KeyE", 9000));
  assert.ok(!finished(run));
  assert.ok(push(run, FACTORY, "KeyE", 9180));
  assert.ok(finished(run));
  assert.deepEqual(run.ms, [200, 180]);
  assert.deepEqual(run.wrong, ["KeyR"]);
  assert.deepEqual(summary([run]).get(e), { ms: 190, wrong: 1 });
  const file = toFile(FACTORY, [run], [e]);
  assert.deepEqual(file.trials[0].names, ["left index s"]);
  assert.equal(file.awkward[0].name, "left index s");
});

test("a pair alternates", () => {
  const keys = [indexOf("left", "index", "s"), indexOf("right", "index", "s")];
  const run = startTrial({ kind: "other hand", keys, count: 3 });
  assert.equal(target(run), keys[0]);
  assert.ok(push(run, FACTORY, "KeyE", 0));
  assert.equal(target(run), keys[1]);
  assert.ok(!push(run, FACTORY, "KeyE", 100));
  assert.ok(push(run, FACTORY, "KeyT", 200));
});
