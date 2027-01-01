// Which pushes belong together as one combination. Pure functions; the page draws the result.
import { keysFor } from "./layout.js";

const GAP = 150; // ms without a new push, with everything released, before a new combination starts
const ACTIONS = { " ": [32, 544], Backspace: [298], Enter: [296], Delete: [127], Tab: [299], Escape: [297],
  ArrowRight: [335], ArrowLeft: [336], ArrowDown: [337], ArrowUp: [338] };
const PAIRS = { Control: [512, 516], Shift: [513, 517], Alt: [514, 518], Meta: [515, 519] }; // left, right

/** Every place on the device that sends this key. Some are in two places, and the computer cannot tell which. */
export function places(layout, key, location = 0) {
  const codes = PAIRS[key] ? [PAIRS[key][location === 2 ? 1 : 0]] : ACTIONS[key];
  if (codes) return layout[0].flatMap((code, i) => (codes.includes(code) ? [i] : []));
  return key.length === 1 ? (keysFor(layout, key.toLowerCase()) ?? []).slice(-1) : [];
}

export const empty = () => ({ pushes: [], held: [], most: 0, last: -Infinity });

/** `id` is the same when the key goes down and up. */
export function down(combo, id, label, at, time) {
  const base = !combo.held.length && time - combo.last > GAP ? empty() : combo;
  const held = base.held.includes(id) ? base.held : [...base.held, id];
  const pushes = base.pushes.some((p) => p.id === id) ? base.pushes : [...base.pushes, { id, label, at, time }];
  return { pushes, held, most: Math.max(base.most, held.length), last: time };
}

export const up = (combo, id) => ({ ...combo, held: combo.held.filter((other) => other !== id) });

export function describeCombo({ pushes, most }) {
  if (pushes.length < 2) return "One key.";
  const spread = Math.round(pushes.at(-1).time - pushes[0].time);
  return most === pushes.length
    ? `${most} keys at the same time, ${spread} ms between the first and the last.`
    : `Not all at the same time: at most ${most} of these ${pushes.length} were down together.`;
}
