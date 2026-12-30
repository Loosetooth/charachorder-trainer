// What to practise next. Pure functions; the page keeps the state.
import { indexOf, isLetter, keysFor } from "./layout.js";
import { COMMON, RARER } from "./words.js";

const WINDOW = 20; // attempts that count towards fluency
const INTRO = 8; // attempts in drills before a character appears in words
const MIN_WORDS = 5; // with fewer words to choose from, drills go on
export const CAPITALS = "⇧";

const INWARD = { left: "e", right: "w" };
const OUTWARD = { left: "w", right: "e" };
const STEPS = [
  ["Index fingers", "index", ["s", "in"]],
  ["Middle fingers", "middle", ["s", "in"]],
  ["Ring fingers", "ring", ["s", "in"]],
  ["Top thumb switch, down and out", "thumb1", ["s", "out"]],
  ["Top thumb switch, up and in", "thumb1", ["n", "in"]],
  ["Middle thumb switch", "thumb2", ["s", "in", "out", "n"]],
];

/** Split the characters into steps, one pair of switches at a time, for whatever layout is loaded. */
export function buildSteps(layout) {
  const left = new Set("abcdefghijklmnopqrstuvwxyz");
  const steps = STEPS.map(([title, name, dirs]) => {
    const chars = [];
    for (const dir of dirs) for (const hand of ["left", "right"]) {
      const at = indexOf(hand, name, dir === "in" ? INWARD[hand] : dir === "out" ? OUTWARD[hand] : dir);
      const ch = String.fromCharCode(layout[0][at]);
      if (isLetter(ch) && left.delete(ch)) chars.push(ch);
    }
    return { title, chars };
  }).filter((step) => step.chars.length);
  const typeable = (chars) => [...chars].filter((ch) => keysFor(layout, ch));
  steps.push({ title: "Remaining letters", chars: typeable(left) });
  steps[0].chars.push(" ");
  steps.push({ title: "Punctuation", chars: typeable(".,'?-;/") });
  if (keysFor(layout, "A")) steps.push({ title: "Capitals", chars: [CAPITALS] });
  steps.push({ title: "Numbers", chars: typeable("1234567890") });
  return steps.filter((step) => step.chars.length);
}

export const statKey = (ch) => (/[A-Z]/.test(ch) ? CAPITALS : ch);

/** Attempts are stored as milliseconds, 0 for correct but untimed, -1 for wrong. */
export function record(stats, ch, correct, ms, goalWpm) {
  const key = statKey(ch);
  const s = (stats[key] ??= { recent: [], total: 0, passed: false });
  s.recent = [...s.recent, correct ? Math.round(ms ?? 0) : -1].slice(-WINDOW);
  s.total++;
  if (measure(s, goalWpm).fluent) s.passed = true;
}

export function measure(s, goalWpm) {
  const recent = s?.recent ?? [];
  const timed = recent.filter((ms) => ms > 0).sort((a, b) => a - b);
  const correct = recent.filter((ms) => ms >= 0).length;
  const target = 12000 / goalWpm; // five characters per word
  const ms = timed.length ? timed[timed.length >> 1] : null;
  const accuracy = recent.length ? correct / recent.length : 0;
  const speed = ms ? Math.min(1, target / ms) : 0;
  return {
    accuracy, ms,
    progress: (recent.length / WINDOW) * Math.min(1, accuracy / 0.95) * speed,
    fluent: recent.length === WINDOW && accuracy >= 0.95 && timed.length >= WINDOW / 2 && ms <= target,
  };
}

export const stepPassed = (step, stats) => step.chars.every((ch) => stats[ch]?.passed);

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
function pickWeighted(list, weights, rng) {
  let at = rng() * weights.reduce((a, b) => a + b, 0);
  return list[weights.findIndex((w) => (at -= w) < 0)] ?? list.at(-1);
}

/** Groups of 2 to 4 characters, mostly from `main`. */
const drill = (main, others, rng) => Array.from({ length: 8 }, () =>
  Array.from({ length: 2 + Math.floor(rng() * 3) }, (_, i) => (i === 0 || !others.length || rng() < 0.6 ? pick(main, rng) : pick(others, rng))).join(""),
).join(" ") + " ";

/** One line of practice text for step `step`. New characters are introduced two at a time. */
export function makeLine(steps, step, stats, goalWpm, rng = Math.random) {
  const active = steps.slice(0, step + 1).flatMap((s) => s.chars);
  const seen = (ch) => stats[ch]?.recent.length ?? 0;
  const letters = active.filter(isLetter);
  const extras = active.filter((ch) => !isLetter(ch) && ch !== " ");
  const weakness = Object.fromEntries(active.map((ch) => [ch, 1.15 - measure(stats[ch], goalWpm).progress]));

  const fresh = steps[step].chars.filter((ch) => ch !== " " && ch !== CAPITALS && seen(ch) < INTRO);
  if (fresh.length) {
    const now = fresh.slice(0, 2);
    const known = steps[step].chars.filter((ch) => ch !== " " && !fresh.includes(ch));
    return drill(now, known, rng);
  }

  const allowed = new Set(letters);
  const usable = (word) => [...word].every((ch) => allowed.has(ch));
  let pool = COMMON.filter(usable);
  if (pool.length < 60) pool = pool.concat(RARER.filter(usable));
  if (pool.length < MIN_WORDS) return drill(letters, [], rng); // e.g. only T and L: no words to make
  const scores = pool.map((word) => {
    const w = [...new Set(word)].map((ch) => weakness[ch]);
    return (w.reduce((a, b) => a + b, 0) / w.length) ** 3;
  });
  const words = [];
  while (words.length < 9) {
    const word = pickWeighted(pool, scores, rng);
    if (word !== words.at(-1)) words.push(word);
  }
  if (!extras.length) return words.join(" ") + " ";

  // Beyond the letters: give about half of the words a mark, a capital or replace them with a number.
  return words.map((word) => {
    if (rng() < 0.45) return word;
    const ch = pickWeighted(extras, extras.map((e) => weakness[e]), rng);
    if (ch === CAPITALS) return word[0].toUpperCase() + word.slice(1);
    if (/\d/.test(ch)) {
      const digits = extras.filter((d) => /\d/.test(d));
      return ch + Array.from({ length: Math.floor(rng() * 3) }, () => pick(digits, rng)).join("");
    }
    if (ch === "'") return word + (word.endsWith("s") ? "'" : letters.includes("s") ? "'s" : "'");
    return "-/".includes(ch) ? word + ch + pick(words, rng) : word + ch;
  }).join(" ") + " ";
}
