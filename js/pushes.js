// The push test without the page: what to push, what the device sends for it, and how a trial is timed.
import { indexOf, position } from "./layout.js";

const CODES = {
  " ": "Space", "'": "Quote", ",": "Comma", ".": "Period", ";": "Semicolon", "/": "Slash", "-": "Minus", "?": "Shift+Slash",
};
const ACTIONS = { 296: "Enter", 298: "Backspace", 544: "Space" };
const SWITCHES = ["index", "middle", "ring", "thumb1", "thumb2", "thumb3"];

/** What the browser sees when input `i` is pushed, or null if the test cannot see it. Key codes do not depend on the computer's keyboard layout. */
export function signal(layout, i) {
  const action = layout[0][i], ch = String.fromCharCode(action);
  return ACTIONS[action] ?? CODES[ch] ?? (/[a-z]/.test(ch) ? `Key${ch.toUpperCase()}` : null);
}

export const heard = (event) => (event.shiftKey ? `Shift+${event.code}` : event.code);

/** Every input the test can see, on the switches where letters may go. */
export function inputs(layout) {
  return ["left", "right"].flatMap((hand) => SWITCHES.flatMap((name) => ["s", "n", "e", "w"].map((dir) => indexOf(hand, name, dir))))
    .filter((i) => signal(layout, i));
}

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Pairs to go back and forth between. "in" is toward the other hand, "out" away from it. */
function pairs(layout) {
  const at = (hand, name, dir) => indexOf(hand, name, { in: hand === "left" ? "e" : "w", out: hand === "left" ? "w" : "e" }[dir] ?? dir);
  const both = (kind, a, b) => ["left", "right"].map((hand) => ({ kind, keys: [at(hand, ...a), at(hand, ...b)] }));
  const across = (name) => ({ kind: "other hand", keys: [at("left", name, "s"), at("right", name, "s")] });
  const thumb3 = ["left", "right"].map((hand) => ["n", "e", "w", "s"].map((d) => indexOf(hand, "thumb3", d)).find((i) => signal(layout, i)));
  const far = (name) => thumb3.map((i, h) => ({ kind: `${name} to thumb3`, keys: [at(["left", "right"][h], name, "s"), i] }));
  return [
    ...["index", "middle", "ring", "thumb1", "thumb2"].flatMap((name) => both("same switch", [name, "s"], [name, "in"])),
    ...["index", "thumb1"].flatMap((name) => both("same switch, opposite", [name, "in"], [name, "out"])),
    ...both("thumb1 to thumb2", ["thumb1", "s"], ["thumb2", "s"]),
    ...both("thumb1 to thumb2", ["thumb1", "in"], ["thumb2", "s"]),
    ...far("thumb1"), ...far("thumb2"),
    ...["index", "middle", "thumb1"].map(across),
    ...both("same hand", ["index", "s"], ["middle", "s"]),
    ...both("same hand", ["index", "s"], ["ring", "s"]),
    ...both("same hand", ["index", "s"], ["thumb1", "s"]),
    ...both("middle and ring, different ways", ["middle", "s"], ["ring", "in"]),
  ].filter((p) => p.keys.every((i) => i !== undefined && signal(layout, i)) && signal(layout, p.keys[0]) !== signal(layout, p.keys[1]));
}

/** Single inputs twice, in a new order each time, then the pairs. `count` is the number of right pushes a trial needs. */
export function plan(layout, rng = Math.random) {
  const singles = (round) => shuffle(inputs(layout), rng).map((i) => ({ kind: "single", round, keys: [i], count: 6 }));
  return [...singles(1), ...singles(2), ...shuffle(pairs(layout), rng).map((p) => ({ ...p, round: 1, count: 9 }))];
}

export function startTrial(trial) {
  return { ...trial, ms: [], wrong: [], done: 0, last: null };
}

export const target = (run) => run.keys[run.done % run.keys.length];

/** Records a push. Finding the switch is not timed, and neither is the push after a mistake. */
export function push(run, layout, code, time) {
  if (code !== signal(layout, target(run))) {
    run.wrong.push(code);
    run.last = null;
    return false;
  }
  if (run.last !== null) run.ms.push(Math.round(time - run.last));
  run.last = time;
  run.done++;
  return true;
}

export const finished = (run) => run.done >= run.count;

const median = (list) => {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Median time between pushes and number of mistakes for every single input. */
export function summary(results) {
  const out = new Map();
  for (const r of results) {
    if (r.kind !== "single") continue;
    const e = out.get(r.keys[0]) ?? { all: [], wrong: 0 };
    e.all.push(...r.ms);
    e.wrong += r.wrong.length;
    out.set(r.keys[0], e);
  }
  return new Map([...out].map(([i, e]) => [i, { ms: e.all.length ? Math.round(median(e.all)) : null, wrong: e.wrong }]));
}

/** The file to save: readable names next to the input numbers. */
export function toFile(layout, results, awkward) {
  const label = (i) => { const p = position(i); return `${p.hand} ${p.name} ${p.dir}`; };
  return {
    type: "push-test", version: 1, date: new Date().toISOString(), layout: layout[0],
    awkward: awkward.map((i) => ({ key: i, name: label(i) })),
    trials: results.map(({ kind, round, keys, ms, wrong, skipped }) => ({ kind, round, keys, names: keys.map(label), ms, wrong, skipped: !!skipped })),
  };
}
