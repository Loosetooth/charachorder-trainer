import test from "node:test";
import assert from "node:assert/strict";
import { FACTORY, actionLabel, describe, indexOf, keysFor, parseLayoutFile, position } from "../js/layout.js";
import { CAPITALS, buildSteps, makeLine, measure, record, statKey, stepPassed } from "../js/lessons.js";

const swap = (pairs) => pairs.reduce((layout, [a, b]) => {
  const [x, y] = [a.charCodeAt(0), b.charCodeAt(0)];
  return layout.map((layer) => layer.map((k) => (k === x ? y : k === y ? x : k)));
}, FACTORY);
const OURS = swap(["ar", "nt"]);
let seed = 1;
const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const train = (stats, chars, n = 20, ms = 300) => chars.forEach((ch) => { for (let i = 0; i < n; i++) record(stats, ch, true, ms, 20); });

test("factory positions match the printed guide", () => {
  const at = (ch) => { const p = position(keysFor(FACTORY, ch)[0]); return `${p.hand} ${p.name} ${p.dir}`; };
  assert.equal(at("e"), "left index s");
  assert.equal(at("r"), "left index e");
  assert.equal(at("a"), "right index w");
  assert.equal(at("l"), "right middle w");
  assert.equal(at("j"), "right middle e");
  assert.equal(at("m"), "left thumb1 w");
  assert.equal(at("h"), "right thumb1 e");
  assert.equal(at("x"), "right thumb2 n");
});

test("space alternates hands, capitals and digits use holds on the other hand", () => {
  assert.equal(position(keysFor(FACTORY, " ", "left")[0]).hand, "right");
  assert.equal(position(keysFor(FACTORY, " ", "right")[0]).hand, "left");
  const E = keysFor(FACTORY, "E").map(position);
  assert.deepEqual(E.map((p) => `${p.hand} ${p.name}`), ["right pinky", "left index"]);
  const four = keysFor(FACTORY, "4").map(position);
  assert.equal(four.length, 2);
  assert.equal(four[0].name, "pinky");
  assert.notEqual(four[0].hand, four[1].hand);
  assert.equal(keysFor(FACTORY, "?").length, 1);
  assert.equal(keysFor(FACTORY, "é"), null);
  assert.match(describe(keysFor(FACTORY, "e")), /^Left index finger, pull toward you\.$/);
});

test("steps follow the loaded layout and cover every letter once", () => {
  for (const layout of [FACTORY, OURS]) {
    const letters = buildSteps(layout).flatMap((s) => s.chars).filter((c) => /^[a-z]$/.test(c));
    assert.equal(letters.length, 26);
    assert.equal(new Set(letters).size, 26);
  }
  assert.deepEqual(buildSteps(FACTORY)[0].chars, ["e", "t", "r", "a", " "]);
  assert.deepEqual(buildSteps(OURS)[0].chars, ["e", "n", "a", "r", " "]);
  assert.deepEqual(buildSteps(OURS)[1].chars, ["o", "t", "i", "l"]);
});

test("lines only use characters that were unlocked and introduced", () => {
  const steps = buildSteps(OURS);
  const stats = {};
  assert.match(makeLine(steps, 0, stats, 20, rng), /^[en ]+$/, "starts with two characters");
  train(stats, ["e", "n"], 8);
  assert.match(makeLine(steps, 0, stats, 20, rng), /^[enar ]+$/);
  for (let step = 0; step < steps.length; step++) {
    train(stats, steps[step].chars);
    const allowed = new Set(steps.slice(0, step + 1).flatMap((s) => s.chars));
    for (let i = 0; i < 60; i++) {
      const line = makeLine(steps, step, stats, 20, rng);
      assert.ok(Array.isArray(line) || line.endsWith(" "));
      for (const ch of line) assert.ok(allowed.has(statKey(ch)), `"${ch}" in step ${step}: ${line}`);
    }
  }
});

test("a weak letter comes up more often", () => {
  const steps = buildSteps(OURS);
  const stats = {};
  steps.slice(0, 3).forEach((s) => train(stats, s.chars));
  const count = () => { let n = 0, all = 0; for (let i = 0; i < 300; i++) for (const c of makeLine(steps, 2, stats, 20, rng)) { all++; n += c === "u"; } return n / all; };
  const before = count();
  for (let i = 0; i < 10; i++) record(stats, "u", false, null, 20);
  assert.ok(count() > before * 1.4);
});

test("fluency needs enough attempts, accuracy and speed, and stays passed", () => {
  const stats = {};
  train(stats, ["e"], 19);
  assert.equal(stats.e.passed, false);
  train(stats, ["e"], 1);
  assert.equal(stats.e.passed, true);
  record(stats, "e", false, null, 20); record(stats, "e", false, null, 20);
  assert.equal(measure(stats.e, 20).fluent, false);
  assert.equal(stats.e.passed, true);
  train(stats, ["t"], 20, 900);
  assert.equal(stats.t.passed, false, "900 ms is slower than 20 WPM");
  assert.equal(stepPassed({ chars: ["e", "t"] }, stats), false);
  record(stats, "Q", true, 300, 20);
  assert.equal(stats[CAPITALS].total, 1);
});

test("layout files", () => {
  const file = { charaVersion: 1, type: "layout", device: "ONE", layout: OURS };
  assert.deepEqual(parseLayoutFile(JSON.stringify(file)), OURS);
  assert.deepEqual(parseLayoutFile(JSON.stringify({ type: "backup", history: [[{ type: "chords" }, file]] })), OURS);
  assert.throws(() => parseLayoutFile('{"type":"chords"}'));
  assert.throws(() => parseLayoutFile('{"type":"layout","layout":[[1,2]]}'));
  assert.equal(actionLabel(600), "");
});

test("every layout gives a line at every stage, even when the letters make no words", () => {
  const letters = [..."abcdefghijklmnopqrstuvwxyz"].map((c) => c.charCodeAt(0));
  const only = (chars) => { // a layout whose first step has just these letters
    const rest = letters.filter((c) => !chars.includes(String.fromCharCode(c)));
    const layout = FACTORY.map((layer) => layer.map((k) => (letters.includes(k) ? 0 : k)));
    const first = [indexOf("left", "index", "s"), indexOf("right", "index", "s")];
    [...chars].forEach((c, i) => { layout[0][first[i]] = c.charCodeAt(0); });
    layout[0].forEach((k, i) => { if (!k && rest.length && !["index"].includes(position(i).name)) layout[0][i] = rest.shift(); });
    return layout;
  };
  const layouts = [only("tl"), only("t"), only("qz")];
  for (let n = 0; n < 15; n++) {
    const order = [...letters].sort(() => rng() - 0.5);
    layouts.push(FACTORY.map((layer) => layer.map((k) => (letters.includes(k) ? order[k - 97] : k))));
  }
  for (const layout of layouts) {
    const steps = buildSteps(layout);
    for (let step = 0; step < steps.length; step++) {
      for (const tries of [0, 8, 20]) {
        const stats = {};
        steps.slice(0, step).forEach((s) => train(stats, s.chars));
        train(stats, steps[step].chars, tries);
        const line = makeLine(steps, step, stats, 20, rng);
        assert.ok(Array.isArray(line) ? line.length === 12 : line.trim().length >= 8 && line.endsWith(" "), `${steps[step].title}: ${line}`);
      }
    }
  }
});

test("no hint asks one switch to go two ways", () => {
  for (const layout of [FACTORY, OURS]) {
    for (const ch of buildSteps(layout).flatMap((s) => s.chars)) {
      const keys = keysFor(layout, ch === CAPITALS ? "E" : ch);
      assert.equal(new Set(keys.map((i) => Math.floor(i / 5))).size, keys.length, `${ch}: ${describe(keys)}`);
    }
  }
  assert.deepEqual(keysFor(FACTORY, "!").map((i) => position(i).name).slice(0, 2), ["pinky", "pinky"]);
});

test("special keys are found, F-keys on the third layer", () => {
  assert.equal(FACTORY[0][keysFor(FACTORY, "Esc").at(-1)], 297);
  const f5 = keysFor(FACTORY, "F5");
  assert.equal(FACTORY[2][f5.at(-1)], 318);
  assert.ok([552, 553].includes(FACTORY[0][f5[0]]));
  assert.equal(keysFor(FACTORY.slice(0, 2), "F5"), null);
  assert.equal(statKey("F5"), "F5");
  assert.equal(statKey("F"), CAPITALS);
});

test("brackets come in pairs", () => {
  const steps = buildSteps(OURS), stats = {};
  steps.forEach((s) => train(stats, s.chars));
  const at = steps.findIndex((s) => s.chars.includes("("));
  const text = Array.from({ length: 200 }, () => makeLine(steps, at, stats, 20, rng)).join("");
  assert.match(text, /\([a-zA-Z]+\)/);
  assert.equal(text.split("(").length, text.split(")").length);
});
