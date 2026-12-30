import { FACTORY, describe } from "./layout.js";
import { drawDevice, pointAt } from "./draw.js";
import { finished, heard, inputs, plan, push, startTrial, summary, target, toFile } from "./pushes.js";

const $ = (id) => document.getElementById(id);
const STORE = "charachorder-push-test";
const trainer = JSON.parse(localStorage.getItem("charachorder-trainer") ?? "{}");

// { layout, trials, results, awkward }: kept after every trial, so the test survives a reload
let test = JSON.parse(localStorage.getItem(STORE) ?? "null");
let run = null, strays = 0, recent = [];
const save = () => localStorage.setItem(STORE, JSON.stringify(test));
const complete = () => test && test.results.length === test.trials.length;

function notice(text) {
  $("notice").textContent = text;
  $("notice").hidden = !text;
}

function clearDevice() {
  for (const el of document.querySelectorAll(".key")) el.style.transform = "";
  for (const el of document.querySelectorAll("[data-key]")) {
    el.setAttribute("class", "");
    el.nextElementSibling.textContent = "";
  }
}

function showIntro() {
  clearDevice();
  $("title").textContent = test ? "Continue where you stopped" : "Which pushes are easy for your hands?";
  $("hint").textContent = "Push the lit switch the way it moves, as fast as feels natural. First one push six times, later two pushes back and forth. "
    + "Finding the switch is not timed, so rest whenever you like. It takes about 10 minutes. "
    + `Turn chording off on your device first. The test expects ${trainer.source ? `the layout from ${trainer.source}` : "the factory layout"} on the device; you can change that in the trainer.`;
  $("start").textContent = test ? "Continue" : "Start";
  $("again").hidden = !test;
}

function next() {
  strays = 0;
  if (complete()) return showResults();
  run = startTrial(test.trials[test.results.length]);
  show();
}

function show() {
  clearDevice();
  const now = target(run), other = run.keys.find((i) => i !== now);
  if (other !== undefined) pointAt([other], "known");
  pointAt([now], "next");
  $("title").textContent = run.keys.length > 1 ? "Back and forth" : "Same push, six times";
  $("dots").textContent = "●".repeat(run.done) + "○".repeat(run.count - run.done);
  $("hint").textContent = run.keys.map((i) => describe([i])).join(" ⇄ ");
  $("part").value = test.results.length / test.trials.length;
  for (const id of ["start", "save", "again"]) $(id).hidden = true;
  $("skip").hidden = false;
  $("redo").hidden = !test.results.length;
}

function end(skipped) {
  test.results.push({ ...run, skipped });
  save();
  next();
}

function showResults() {
  run = null;
  clearDevice();
  $("title").textContent = "Done";
  $("dots").textContent = "";
  $("part").value = 1;
  $("hint").textContent = "The numbers are your times between pushes, in milliseconds. Now click every push that felt awkward, then save the results.";
  $("start").hidden = $("skip").hidden = true;
  $("save").hidden = $("redo").hidden = $("again").hidden = false;
  for (const [i, { ms }] of summary(test.results)) {
    const shape = document.querySelector(`[data-key="${i}"]`);
    shape.classList.add("known", "markable");
    shape.classList.toggle("wrong", test.awkward.includes(i));
    shape.nextElementSibling.textContent = ms ?? "–";
  }
}

document.addEventListener("keydown", (event) => {
  if (!run || event.repeat || event.ctrlKey || event.metaKey || event.altKey || /^(Shift|Control|Alt|Meta)/.test(event.code)) return;
  event.preventDefault();
  recent = [...recent, event.timeStamp].slice(-4);
  const chord = recent.length === 4 && event.timeStamp - recent[0] < 40;
  if (chord) {
    notice("Your device just typed a whole word: chording is on. Turn it off for this test (Device Manager, Settings, Chording).");
  }
  if (push(run, test.layout, heard(event), event.timeStamp)) {
    strays = 0;
    if (finished(run)) { notice(""); end(false); } else show();
  } else {
    strays++;
    if (strays === 4 && !chord) notice("That is not what this push should send. If you did push the lit switch, your device has another layout: load it in the trainer, then start over.");
    $("dots").classList.add("miss");
    setTimeout(() => $("dots").classList.remove("miss"), 250);
  }
});

$("start").onclick = () => {
  $("start").blur();
  notice("");
  if (!test) {
    const layout = trainer.layout ?? FACTORY;
    test = { layout, trials: plan(layout), results: [], awkward: [] };
    save();
  }
  next();
};
$("skip").onclick = () => { $("skip").blur(); end(true); };
$("redo").onclick = () => { $("redo").blur(); test.results.pop(); save(); next(); };
let armed;
$("again").onclick = () => {
  if (!armed) {
    $("again").textContent = "Click again to erase";
    armed = setTimeout(() => { armed = null; $("again").textContent = "Erase and start over"; }, 3000);
    return;
  }
  localStorage.removeItem(STORE);
  location.reload();
};
$("save").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(toFile(test.layout, test.results, test.awkward), null, 1)], { type: "application/json" }));
  link.download = `push-test-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
};
document.querySelector(".stage").onclick = (event) => {
  const i = Number(event.target.closest?.("[data-key]")?.dataset.key);
  if (!complete() || run || !inputs(test.layout).includes(i)) return;
  test.awkward = test.awkward.includes(i) ? test.awkward.filter((k) => k !== i) : [...test.awkward, i];
  save();
  showResults();
};

drawDevice();
if (complete()) showResults(); else showIntro();
