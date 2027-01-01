import assert from "node:assert/strict";
import { test } from "node:test";
import { FACTORY, actionLabel, position } from "../js/layout.js";
import { describeCombo, down, empty, layerOf, places, up } from "../js/held.js";

const press = (combo, key, time) => down(combo, key, key, [], time);

test("keys are found on the device", () => {
  for (const ch of "abcdefghijklmnopqrstuvwxyz") assert.equal(actionLabel(FACTORY[0][places(FACTORY, ch)[0]]), ch);
  assert.deepEqual(places(FACTORY, "T"), places(FACTORY, "t"));
  assert.equal(places(FACTORY, " ").length, 2);
  assert.equal(position(places(FACTORY, "Control", 1)[0]).hand, "left");
  assert.equal(position(places(FACTORY, "Control", 2)[0]).hand, "right");
  assert.deepEqual(places(FACTORY, "F13"), []);
});

test("keys held together are one combination", () => {
  let c = press(press(press(empty(), "t", 1000), "h", 1030), "e", 1045);
  assert.equal(c.held.length, 3);
  for (const key of "the") c = up(c, key);
  assert.equal(describeCombo(c), "3 keys at the same time, 45 ms between the first and the last.");
  assert.equal(press(c, "x", 2000).pushes.length, 1, "a later push starts a new combination");
});

test("quick pushes one after the other are not called simultaneous", () => {
  let c = up(press(empty(), "t", 1000), "t");
  c = up(press(c, "h", 1080), "h");
  assert.match(describeCombo(c), /at most 1 of these 2/);
});

test("a key on another layer shows that layer and the key to hold", () => {
  const names = (at) => at.map((i) => `${position(i).hand} ${position(i).name}`);
  const five = places(FACTORY, "5");
  assert.equal(layerOf(FACTORY, five), 1);
  assert.ok(names(five).some((name) => name.endsWith("pinky")));
  assert.equal(layerOf(FACTORY, places(FACTORY, "%")), 1, "Shift is left out, Num is not");
  assert.equal(places(FACTORY, "%").length, 4, "two Num keys and a 5 on each hand");
  assert.equal(layerOf(FACTORY, places(FACTORY, "F5")), 2);
  assert.equal(layerOf(FACTORY, places(FACTORY, "t")), 0);
});

test("a symbol that is also on Num is not shown on the lowest thumb switch", () => {
  const layout = FACTORY.map((layer) => [...layer]);
  assert.equal(position(places(layout, "-").at(-1)).name, "thumb3");
  const ring = layout[0].findIndex((_, i) => position(i).hand === "right" && position(i).name === "ring" && position(i).dir === "s");
  layout[1][ring] = 45;
  assert.equal(places(layout, "-").at(-1), ring);
  assert.equal(layerOf(layout, places(layout, "-")), 1);
});
