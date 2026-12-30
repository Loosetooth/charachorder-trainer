import { FACTORY, actionLabel, describe, isLetter, keysFor, parseLayoutFile, position } from "./layout.js";
import { CAPITALS, buildSteps, makeLine, measure, record, statKey, stepPassed } from "./lessons.js";
import { readDevice, supported } from "./device.js";

const $ = (id) => document.getElementById(id);
const STORE = "charachorder-trainer";
const HINT_DELAY = 1500; // how long to wait before helping with a character you have practised
const PAUSE = 5000; // a longer gap is a break, not a slow key

const state = {
  layout: null, source: null, // null means the factory layout
  stats: {}, step: 0, goal: 20, hints: "auto",
  ...JSON.parse(localStorage.getItem(STORE) ?? "{}"),
};
const save = () => localStorage.setItem(STORE, JSON.stringify(state));
const layout = () => state.layout ?? FACTORY;

let steps = buildSteps(layout());
let line = "", at = 0, missed = new Set(), lastTime = null, previousHand = null;
let hintTimer, session = [], recentKeys = [];

// ---- The device -----------------------------------------------------------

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

function drawDevice() {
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

function labelDevice(layer) {
  const active = new Set(steps.slice(0, state.step + 1).flatMap((s) => s.chars));
  for (const shape of document.querySelectorAll("[data-key]")) {
    const code = layout()[layer][shape.dataset.key] || 0;
    const label = position(+shape.dataset.key).dir === "press" ? "" : actionLabel(code);
    const text = shape.nextElementSibling;
    text.textContent = label;
    text.setAttribute("class", label.length === 1 ? "letter" : label.length > 2 ? "small" : "");
    const ch = code === 544 ? " " : String.fromCharCode(code);
    shape.setAttribute("class", active.has(ch) ? "known" : "");
  }
}

function pointAt(keys, className) {
  for (const i of keys) {
    document.querySelector(`[data-key="${i}"]`).classList.add(className);
    if (className === "next") $(`switch${Math.floor(i / 5)}`).style.transform = `translate(${MOVE[position(i).dir].map((n) => `${n}px`)})`;
  }
}

// ---- Practice -------------------------------------------------------------

function newLine() {
  line = makeLine(steps, state.step, state.stats, state.goal);
  at = 0;
  missed = new Set();
}

function show() {
  $("line").replaceChildren(...[...line].map((ch, i) => {
    const span = document.createElement("span");
    span.textContent = ch === " " && i === at ? "␣" : ch;
    if (i < at) span.className = missed.has(i) ? "missed" : "done";
    if (i === at) span.className = missed.has(i) ? "now bad" : "now";
    return span;
  }));
  showHint();
}

function showHint() {
  clearTimeout(hintTimer);
  const ch = line[at];
  const keys = keysFor(layout(), ch, previousHand);
  for (const el of document.querySelectorAll(".key")) el.style.transform = "";
  labelDevice(0);
  $("hint").textContent = "";
  const reveal = () => {
    // Characters from the second layer are only visible while the Num switch is held, so show that layer.
    const last = layout()[0][keys.at(-1)];
    const onBase = [ch.charCodeAt(0), ch.toLowerCase().charCodeAt(0)].includes(last) || (ch === " " && last === 544);
    if (!onBase && layout()[1]) labelDevice(1);
    pointAt(keys, "next");
    $("hint").textContent = `${ch === " " ? "Space" : ch}: ${describe(keys)}`;
  };
  const s = state.stats[statKey(ch)];
  const learning = (s?.recent.length ?? 0) < 12 || missed.has(at);
  if (state.hints === "on" || (state.hints === "auto" && learning)) reveal();
  else if (state.hints === "auto") hintTimer = setTimeout(reveal, HINT_DELAY);
}

function showProgress() {
  const timed = session.filter((s) => s.ms > 0);
  const total = timed.reduce((sum, s) => sum + s.ms, 0);
  $("wpm").textContent = timed.length > 4 ? Math.round((timed.length / 5) / (total / 60000)) : "–";
  $("accuracy").textContent = session.length > 4 ? `${Math.round((100 * session.filter((s) => s.correct).length) / session.length)}%` : "–";
  $("explain").textContent = `A character is learned after 20 tries at ${state.goal} WPM with at most one mistake. The next step opens when all of them are.`;
  $("steps").replaceChildren(...steps.map((step, i) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    if (i === state.step) button.setAttribute("aria-current", "step");
    button.append(step.title);
    const chars = document.createElement("div");
    chars.className = "chars";
    for (const ch of step.chars) {
      const span = document.createElement("span");
      span.textContent = ch === " " ? "␣" : ch;
      span.style.setProperty("--p", `${measure(state.stats[ch], state.goal).progress * 100}%`);
      if (state.stats[ch]?.passed) span.className = "passed";
      chars.append(span);
    }
    button.append(chars);
    button.onclick = () => { button.blur(); goTo(i); };
    li.append(button);
    return li;
  }));
}

function goTo(step) {
  state.step = step;
  save();
  lastTime = null;
  newLine();
  show();
  showProgress();
}

/** A chord types a whole word at once, far faster than anyone can push switches one by one. */
function looksLikeChord(now) {
  recentKeys = [...recentKeys, now].slice(-4);
  return recentKeys.length === 4 && now - recentKeys[0] < 40;
}

document.addEventListener("keydown", (event) => {
  if ($("layout-dialog").open || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target.closest?.("button, select") && [" ", "Enter"].includes(event.key)) return;
  if (looksLikeChord(event.timeStamp)) {
    notice("Your device just typed a whole word: chording is on. Turn it off while you learn the letters (Device Manager, Settings, Chording).");
  }
  if (event.key.length !== 1) return;
  event.preventDefault();

  const expected = line[at];
  const correct = event.key === expected;
  if (!missed.has(at)) {
    const gap = lastTime === null ? null : event.timeStamp - lastTime;
    const ms = correct && gap !== null && gap < PAUSE ? gap : null;
    record(state.stats, expected, correct, ms, state.goal);
    session = [...session, { correct, ms }].slice(-100);
  }
  if (!correct) {
    missed.add(at);
    show();
    const pressed = keysFor(layout(), event.key);
    if (pressed) {
      pointAt(pressed.slice(-1), "wrong");
      setTimeout(show, 500);
    }
  } else {
    lastTime = event.timeStamp;
    previousHand = position(keysFor(layout(), expected, previousHand).at(-1)).hand;
    at++;
    if (at === line.length) {
      if (state.step < steps.length - 1 && steps.slice(0, state.step + 1).every((s) => stepPassed(s, state.stats))) {
        state.step++;
        notice(`New step: ${steps[state.step].title.toLowerCase()} (${steps[state.step].chars.join(" ")}).`);
      }
      newLine();
    }
    show();
  }
  showProgress();
  save();
});

// ---- Layout and settings --------------------------------------------------

function notice(text, action) {
  $("notice").replaceChildren(text);
  if (action) $("notice").append(action);
  $("notice").hidden = !text;
}

function useLayout(next, source) {
  // Forget what was learned about characters that now sit somewhere else.
  const place = (which, ch) => String(keysFor(which, ch === CAPITALS ? "E" : ch));
  for (const ch of Object.keys(state.stats)) {
    if (place(layout(), ch) !== place(next ?? FACTORY, ch)) delete state.stats[ch];
  }
  state.layout = next;
  state.source = source;
  steps = buildSteps(layout());
  const open = steps.findIndex((s) => !stepPassed(s, state.stats));
  state.step = Math.min(state.step, open < 0 ? steps.length - 1 : open);
  showLayoutState();
  goTo(state.step);
}

function showLayoutState() {
  $("layout-state").textContent = state.source ? `In use: ${state.source}.` : "In use: the factory layout.";
  $("connect").disabled = !supported();
  if (!supported()) $("layout-error").textContent = "This browser cannot talk to the device. Use Chromium or Chrome, or open a file.";
}

$("open-layout").onclick = () => { $("layout-error").textContent = ""; showLayoutState(); $("layout-dialog").showModal(); };
$("close-layout").onclick = () => $("layout-dialog").close();
$("layout-dialog").onclose = () => document.activeElement?.blur();
$("factory").onclick = () => useLayout(null, null);
$("import").onclick = () => $("file").click();
$("file").onchange = async (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  try {
    useLayout(parseLayoutFile(await file.text()), `the file ${file.name}`);
    $("layout-error").textContent = "";
  } catch (error) {
    $("layout-error").textContent = error instanceof SyntaxError ? "This is not a JSON file." : error.message;
  }
};
$("connect").onclick = async () => {
  $("layout-error").textContent = "";
  $("connect").disabled = true;
  try {
    const device = await readDevice((part) => { $("reading").hidden = false; $("reading").value = part; });
    useLayout(device.layout, `your CharaChorder ${device.model} (firmware ${device.version}), read ${new Date().toLocaleDateString()}`);
    $("layout-dialog").close();
    notice(device.chording ? "Layout loaded. Chording is on: turn it off while you learn the letters (Device Manager, Settings, Chording), or fast letters may turn into words." : "Layout loaded.");
  } catch (error) {
    if (error.name !== "NotFoundError") { // the person closed the port picker
      $("layout-error").textContent = error.name === "NetworkError" || error.name === "InvalidStateError"
        ? "Could not open the device. Close the Device Manager, and on Linux check that you may use the serial port." : error.message;
    }
  } finally {
    $("connect").disabled = false;
    $("reading").hidden = true;
  }
};
let armed;
$("reset").onclick = () => {
  if (!armed) {
    $("reset").textContent = "Click again to erase";
    armed = setTimeout(() => { armed = null; $("reset").textContent = "Erase my progress"; }, 3000);
    return;
  }
  clearTimeout(armed);
  armed = null;
  $("reset").textContent = "Progress erased";
  state.stats = {};
  session = [];
  goTo(0);
};
for (const id of ["goal", "hints"]) {
  $(id).value = state[id];
  $(id).onchange = () => {
    state[id] = id === "goal" ? Number($(id).value) : $(id).value;
    $(id).blur();
    save();
    show();
    showProgress();
  };
}

state.step = Math.min(state.step, steps.length - 1);
drawDevice();
goTo(state.step);
if (!state.source) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Load my layout";
  button.onclick = () => { notice(""); $("open-layout").click(); };
  notice("This is the factory layout.", button);
}
