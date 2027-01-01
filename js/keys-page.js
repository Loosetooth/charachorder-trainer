import { FACTORY, HOLD, actionLabel, describe, position } from "./layout.js";
import { drawDevice, pointAt } from "./draw.js";
import { describeCombo, down, empty, layerOf, places, up } from "./held.js";

const $ = (id) => document.getElementById(id);
const trainer = JSON.parse(localStorage.getItem("charachorder-trainer") ?? "{}");
const layout = trainer.layout ?? FACTORY;
const CLICKS = { 562: "L", 563: "R", 564: "M" }; // the press in the middle has room for one letter
let combo = empty(), earlier = [], layer = 0;

const text = (c) => c.pushes.map((p) => p.label).join(" + ");

function drawLayer(next) {
  layer = next;
  for (const shape of document.querySelectorAll("[data-key]")) {
    const i = Number(shape.dataset.key), code = (layout[layer] ?? [])[i] ?? 0;
    const label = position(i).dir === "press" ? CLICKS[code] ?? "" : actionLabel(code);
    shape.nextElementSibling.textContent = label;
    shape.nextElementSibling.setAttribute("class", label.length === 1 ? (CLICKS[code] === label ? "small" : "letter") : label.length > 2 ? "small" : "");
  }
  for (const button of document.querySelectorAll("#layers button")) button.setAttribute("aria-pressed", Number(button.value) === layer);
  const holds = layer ? layout[0].flatMap((code, i) => (HOLD[`layer${layer + 1}`].includes(code) ? [i] : [])) : [];
  $("how").textContent = holds.length ? `Hold one of these: ${holds.map((i) => describe([i]).slice(0, -1).toLowerCase()).join("; ")}.` : layer ? "No key on your layout opens this layer." : "Nothing to hold.";
}

function show() {
  for (const el of document.querySelectorAll(".key")) el.style.transform = "";
  for (const el of document.querySelectorAll("[data-key]")) el.setAttribute("class", "");
  const last = combo.pushes.findLast((p) => p.at.length);
  if (last && layerOf(layout, last.at) !== layer) drawLayer(layerOf(layout, last.at));
  for (const { id, at } of combo.pushes) pointAt(at, combo.held.includes(id) ? "next" : "known");
  if (combo.pushes.length) {
    $("title").textContent = text(combo);
    $("hint").textContent = describeCombo(combo);
  }
  $("earlier").textContent = earlier.length ? `Before: ${earlier.join("   ·   ")}` : "";
}

document.addEventListener("keydown", (event) => {
  const modifier = ["Control", "Shift", "Alt", "Meta"].includes(event.key);
  if (modifier || !(event.ctrlKey || event.altKey || event.metaKey)) event.preventDefault(); // keep browser shortcuts
  if (event.repeat) return;
  const label = event.key === " " ? "Space" : event.key;
  const next = down(combo, event.code || event.key, label, places(layout, event.key, event.location), event.timeStamp);
  if (next.pushes.length === 1 && combo.pushes.length > 1) earlier = [text(combo), ...earlier].slice(0, 6);
  combo = next;
  show();
});
document.addEventListener("keyup", (event) => {
  combo = up(combo, event.code || event.key);
  show();
});
window.addEventListener("blur", () => { combo = { ...combo, held: [] }; show(); });

drawDevice();
drawLayer(0);
$("layers").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  button.blur(); // or Space and Enter would push it again
  combo = empty();
  drawLayer(Number(button.value));
  show();
});
$("source").textContent = `Drawn with ${trainer.source ? `the layout from ${trainer.source}` : "the factory layout"}; you can change that in the trainer.`;
