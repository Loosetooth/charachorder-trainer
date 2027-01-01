// The 90 inputs of a CharaChorder One: 18 switches, 5 directions each.
// A layout is three layers of 90 action codes, as the device stores them.

const NAMES = ["thumb3", "thumb2", "thumb1", "index", "middle", "ring", "pinky", "middle2", "ring2"];
const LABELS = {
  thumb3: "thumb, lowest switch", thumb2: "thumb, middle switch", thumb1: "thumb, top switch",
  index: "index finger", middle: "middle finger", ring: "ring finger", pinky: "little finger",
  middle2: "middle finger, lower switch", ring2: "ring finger, lower switch",
};
const SPACE_RIGHT = 544;
export const HOLD = { shift: [513, 517], layer2: [550, 551], layer3: [552, 553] };
const SHIFTED = Object.fromEntries(
  [...'!1@2#3$4%5^6&7*8(9)0_-+={[}]|\\:;"\'<,>.?/~`'].reduce((out, c, i, all) => (i % 2 ? out : [...out, [c, all[i + 1]]]), []),
);

/** Keys that type nothing: the label we show, the browser's name and the action code. */
export const SPECIAL = {
  Esc: ["Escape", 297], Tab: ["Tab", 299], "⏎": ["Enter", 296], "⌫": ["Backspace", 298], Del: ["Delete", 127],
  "←": ["ArrowLeft", 336], "↓": ["ArrowDown", 337], "↑": ["ArrowUp", 338], "→": ["ArrowRight", 335],
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, [`F${i + 1}`, 314 + i]])),
};

export const isLetter = (ch) => /^[a-z]$/.test(ch);

/** Index 0-89 to hand, switch and direction (press, n, e, s, w). */
export function position(i) {
  const hand = i < 45 ? "left" : "right";
  const dirs = hand === "left" ? ["press", "e", "n", "w", "s"] : ["press", "w", "n", "e", "s"];
  return { hand, name: NAMES[Math.floor((i % 45) / 5)], dir: dirs[i % 5] };
}

export function indexOf(hand, name, dir) {
  for (let i = hand === "left" ? 0 : 45; ; i++) {
    const p = position(i);
    if (p.name === name && p.dir === dir) return i;
  }
}

const find = (layer, codes) => layer.flatMap((code, i) => (codes.includes(code) ? [i] : []));

/** Every way to type a character or special key; each way lists the keys to hold, then the key to push. */
function ways(layout, ch) {
  const codes = ch === " " ? [32, SPACE_RIGHT] : [SPECIAL[ch]?.[1] ?? ch.charCodeAt(0)];
  const base = /^[A-Z]$/.test(ch) ? ch.toLowerCase() : SHIFTED[ch];
  const out = [];
  const add = (wanted, holds) => {
    for (const [layer, extra] of [[0, []], [1, [HOLD.layer2]], [2, [HOLD.layer3]]]) {
      if (!layout[layer]) continue;
      for (const key of find(layout[layer], wanted)) {
        // Hold the layer key with the other hand. Shift then goes to a switch that is still free: one switch cannot go two ways.
        const held = [];
        for (const pair of [...extra, ...holds]) {
          const free = find(layout[0], pair).filter((i) => ![key, ...held].some((k) => Math.floor(k / 5) === Math.floor(i / 5)));
          held.push(free.find((i) => position(i).hand !== position(key).hand) ?? free[0]);
        }
        if (!held.includes(undefined)) out.push([...held, key]);
      }
    }
  };
  add(codes, []);
  if (base) add([base.charCodeAt(0)], [HOLD.shift]);
  return out;
}

/** The best way to type `ch`: fewest keys, if possible not on the lowest thumb switch, then the hand that did not type the previous character. */
export function keysFor(layout, ch, previousHand) {
  const all = ways(layout, ch);
  const cost = (keys) => keys.length * 2 + (position(keys.at(-1)).name === "thumb3" ? 3 : 0) + (position(keys.at(-1)).hand === previousHand ? 1 : 0);
  return all.sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

const PUSH = { n: "push away from you", s: "pull toward you", e: "push right", w: "push left", press: "press down" };

export function describe(keys) {
  const parts = keys.map((i) => {
    const p = position(i);
    return `${p.hand} ${LABELS[p.name]}, ${PUSH[p.dir]}`;
  });
  const last = parts.pop();
  return parts.length ? `Hold ${parts.join(" and ")}. Then ${last}.` : `${last[0].toUpperCase()}${last.slice(1)}.`;
}

const ACTION_LABELS = {
  32: "␣", 544: "␣", 127: "Del", 296: "⏎", 297: "Esc", 298: "⌫", 299: "Tab", 335: "→", 336: "←", 337: "↓", 338: "↑",
  512: "Ctrl", 516: "Ctrl", 513: "Shift", 517: "Shift", 514: "Alt", 518: "Alt", 515: "Super", 519: "Super",
  536: "Dup", 540: "Mirror", 542: "Mirror", 550: "Num", 551: "Num", 552: "Fn", 553: "Fn", 562: "Click", 563: "R-click",
  565: "⇨", 566: "⇦", 567: "⇩", 568: "⇧", 569: "⇉", 570: "⇇", 571: "⇊", 572: "⇈", // mouse pointer, then scrolling
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [314 + i, `F${i + 1}`])),
};
export function actionLabel(code) {
  return ACTION_LABELS[code] ?? (code > 32 && code < 127 ? String.fromCharCode(code) : "");
}

/** Accepts a layout file or a full backup from the CharaChorder Device Manager. */
export function parseLayoutFile(text) {
  let data = JSON.parse(text);
  if (data?.type === "backup") data = data.history?.[0]?.find((part) => part.type === "layout");
  if (data?.type !== "layout") throw new Error("This file has no layout in it.");
  return checkLayout(data.layout);
}

export function checkLayout(layout) {
  const ok = Array.isArray(layout) && layout.length >= 1 &&
    layout.every((layer) => Array.isArray(layer) && layer.length === 90 && layer.every(Number.isInteger));
  if (!ok) throw new Error("This is not a layout for a CharaChorder One (90 keys per layer).");
  return layout;
}

export const FACTORY = [
  [600, 47, 45, 515, 297, 601, 119, 562, 103, 122, 602, 107, 118, 109, 99, 603, 114, 298, 32, 101, 604, 105, 127, 46, 111,
    605, 39, 512, 44, 117, 552, 513, 514, 550, 540, 607, 335, 338, 336, 337, 608, 565, 568, 566, 567,
    609, 563, 63, 519, 297, 610, 98, 120, 536, 113, 611, 102, 112, 104, 100, 612, 97, 296, 544, 116, 613, 108, 299, 106, 110,
    614, 121, 516, 59, 115, 553, 517, 518, 551, 542, 616, 336, 338, 335, 337, 617, 566, 568, 565, 567],
  [0, 92, 45, 515, 297, 0, 119, 562, 91, 93, 0, 55, 56, 57, 48, 0, 49, 298, 51, 50, 0, 52, 127, 54, 53,
    0, 96, 512, 61, 124, 0, 513, 514, 550, 540, 0, 569, 572, 570, 571, 0, 565, 568, 566, 567,
    0, 563, 63, 519, 297, 0, 98, 120, 91, 93, 0, 55, 56, 57, 48, 0, 49, 296, 51, 50, 0, 52, 299, 54, 53,
    0, 61, 516, 59, 115, 0, 517, 518, 551, 542, 0, 570, 572, 569, 571, 0, 566, 568, 565, 567],
  [0, 47, 45, 515, 297, 0, 119, 324, 325, 122, 0, 320, 321, 322, 323, 0, 314, 298, 316, 315, 0, 317, 127, 319, 318, 0, 39, 512,
    44, 117, 552, 513, 514, 0, 540, 0, 335, 338, 336, 337, 0, 569, 572, 570, 571, 0, 563, 63, 519, 297, 0, 98, 324, 325, 113, 0,
    320, 321, 322, 323, 0, 314, 296, 316, 315, 0, 317, 299, 319, 318, 0, 121, 516, 59, 115, 553, 517, 518, 0, 542, 0, 336, 338, 335,
    337, 0, 570, 572, 569, 571],
];
