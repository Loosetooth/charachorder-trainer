// Which pushes belong together as one combination. Pure functions; the page draws the result.
import { HOLD, keysFor, position } from "./layout.js";

const GAP = 150; // ms without a new push, with everything released, before a new combination starts
const ACTIONS = { " ": [32, 544], Backspace: [298], Enter: [296], Delete: [127], Tab: [299], Escape: [297],
  ArrowRight: [335], ArrowLeft: [336], ArrowDown: [337], ArrowUp: [338] };
const PAIRS = { Control: [512, 516], Shift: [513, 517], Alt: [514, 518], Meta: [515, 519] }; // left, right

const find = (layer, codes) => (layer ?? []).flatMap((code, i) => (codes.includes(code) ? [i] : []));

/** Every place on the device that sends this key, with the layer key to hold. Some keys are in two places, and the computer cannot tell which. */
export function places(layout, key, location = 0) {
  const codes = PAIRS[key] ? [PAIRS[key][location === 2 ? 1 : 0]] : ACTIONS[key];
  if (codes) return find(layout[0], codes);
  if (/^F([1-9]|1[0-2])$/.test(key)) {
    const at = find(layout[2], [313 + Number(key.slice(1))]);
    return at.length ? [...find(layout[0], HOLD.layer3), ...at] : [];
  }
  // Shift lights up by itself, because the computer does see that one.
  const best = key.length === 1 && keysFor(layout, key.toLowerCase());
  if (!best) return [];
  const layer = layerOf(layout, best), same = find(layout[layer], [layout[layer][best.at(-1)]]);
  const near = same.filter((i) => position(i).name !== "thumb3");
  return [...(layer ? find(layout[0], HOLD.layer2) : []), ...(near.length ? near : same)];
}

/** The layer (0, 1 or 2) these places are on, judged by the layer key among them. */
export function layerOf(layout, at) {
  const has = (codes) => at.some((i) => codes.includes(layout[0][i]));
  return has(HOLD.layer2) ? 1 : has(HOLD.layer3) ? 2 : 0;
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
