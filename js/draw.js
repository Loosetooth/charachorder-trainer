// Draws both halves of the device into the svg elements #left and #right.
import { position } from "./layout.js";

const $ = (id) => document.getElementById(id);

const DIALS = {
  pinky: [70, 190, 50], ring: [165, 95, 50], middle: [275, 60, 50], index: [385, 105, 50],
  ring2: [168, 218, 36], middle2: [276, 184, 36], thumb1: [455, 235, 50], thumb2: [425, 345, 50], thumb3: [365, 445, 50],
};
const ANGLE = { e: 0, s: 90, w: 180, n: 270 };
const MOVE = { e: [7, 0], s: [0, 7], w: [-7, 0], n: [0, -7], press: [0, 0] };

function wedge(r, angle) {
  const point = (radius, deg) => `${(radius * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(radius * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  const inner = r * 0.3, a = angle - 42.5, b = angle + 42.5;
  return `M${point(inner, a + 4)}L${point(r, a)}A${r} ${r} 0 0 1 ${point(r, b)}L${point(inner, b - 4)}A${inner} ${inner} 0 0 0 ${point(inner, a + 4)}Z`;
}

export function drawDevice() {
  for (const hand of ["left", "right"]) {
    let html = `<rect class="shell" width="525" height="510" rx="215"/>`;
    const start = hand === "left" ? 0 : 45;
    for (let i = start; i < start + 45; i += 5) {
      const { name } = position(i);
      const [x, y, r] = DIALS[name];
      html += `<g transform="translate(${hand === "left" ? x : 525 - x} ${y})"><g class="key" id="switch${i / 5}"><circle data-key="${i}" r="${r * 0.22}"/><text></text>`;
      for (let k = i + 1; k < i + 5; k++) {
        const angle = ANGLE[position(k).dir];
        html += `<path data-key="${k}" d="${wedge(r, angle)}"/><text x="${r * 0.66 * Math.cos((angle * Math.PI) / 180)}" y="${r * 0.66 * Math.sin((angle * Math.PI) / 180)}"></text>`;
      }
      html += "</g></g>";
    }
    $(hand).innerHTML = html;
  }
}

export function pointAt(keys, className) {
  for (const i of keys) {
    document.querySelector(`[data-key="${i}"]`).classList.add(className);
    if (className === "next") $(`switch${Math.floor(i / 5)}`).style.transform = `translate(${MOVE[position(i).dir].map((n) => `${n}px`)})`;
  }
}
