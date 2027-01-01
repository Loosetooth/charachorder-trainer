import assert from "node:assert/strict";
import { test } from "node:test";
import { FACTORY, actionLabel, position } from "../js/layout.js";
import { describeCombo, down, empty, places, up } from "../js/held.js";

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
