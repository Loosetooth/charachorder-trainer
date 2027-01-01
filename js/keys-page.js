import { FACTORY, actionLabel, position } from "./layout.js";
import { drawDevice, pointAt } from "./draw.js";
import { describeCombo, down, empty, places, up } from "./held.js";

const $ = (id) => document.getElementById(id);
const trainer = JSON.parse(localStorage.getItem("charachorder-trainer") ?? "{}");
const layout = trainer.layout ?? FACTORY;
let combo = empty(), earlier = [];

const text = (c) => c.pushes.map((p) => p.label).join(" + ");

function show() {
  for (const el of document.querySelectorAll(".key")) el.style.transform = "";
  for (const el of document.querySelectorAll("[data-key]")) el.setAttribute("class", "");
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
for (const shape of document.querySelectorAll("[data-key]")) {
  const i = Number(shape.dataset.key);
  const label = position(i).dir === "press" ? "" : actionLabel(layout[0][i]);
  shape.nextElementSibling.textContent = label;
  shape.nextElementSibling.setAttribute("class", label.length === 1 ? "letter" : label.length > 2 ? "small" : "");
}
$("source").textContent = `Drawn with ${trainer.source ? `the layout from ${trainer.source}` : "the factory layout"}; you can change that in the trainer.`;
