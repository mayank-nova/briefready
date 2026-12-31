/* Trains BriefReady's own model from sentences.mjs and writes site/js/weights.js. Run: node model/train.mjs
   It is logistic regression, one question at a time: is this about pages? about money? is it settled?
   Before the final training it holds back a fifth of the patterns, learns from the rest, and reports how it does on the ones it never saw. */
import { writeFileSync, existsSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { PATTERNS, FILL } from "./sentences.mjs";
const OUT = new URL("../site/js/weights.js", import.meta.url); if (!existsSync(OUT)) writeFileSync(OUT, "export const WEIGHTS = null;\n");
const { features, SIZE, SLOTS } = await import("../site/js/model.js"), HEADS = [...SLOTS, "firm"], EACH = 24;

let seed = 20270101; const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32), pick = (list) => list[Math.floor(next() * list.length)];
const fill = (line) => line.replace(/\{(\w)\}/g, (_, k) => pick(FILL[k])), upper = (t) => t[0].toUpperCase() + t.slice(1);
const lines = Object.entries(PATTERNS).flatMap(([slot, kinds]) => Object.entries(kinds).flatMap(([kind, list]) => list.map((text, i) => ({ slot, kind, text, held: i % 5 === 2 }))));

/** Turns patterns into labelled sentences. Some are two details joined in one sentence, as clients do. */
export function examples(from) {
  const out = [], one = (l) => ({ text: fill(l.text), slots: l.slot === "none" ? [] : [l.slot], firm: l.kind === "none" ? null : +(l.kind === "firm") });
  for (const l of from) for (let i = 0, n = /\{/.test(l.text) ? EACH : EACH / 3; i < n; i++) { const x = one(l); out.push({ ...x, text: next() < 0.6 ? upper(x.text) + pick([".", ".", "!", ""]) : x.text }); }
  for (let i = 0; i < from.length * 2; i++) { const a = one(pick(from)), b = one(pick(from)); if (a.firm === b.firm || a.firm === null || b.firm === null) out.push({ text: `${upper(a.text)} and ${b.text}.`, slots: [...new Set([...a.slots, ...b.slots])], firm: a.firm ?? b.firm }); }
  return out;
}
function learn(data, strength = 2e-5, rounds = 30) {
  const X = data.map((d) => features(d.text)), w = HEADS.map(() => new Float32Array(SIZE)), bias = new Array(HEADS.length).fill(0), order = data.map((_, i) => i);
  for (let r = 0; r < rounds; r++) { const rate = 0.9 / (1 + r * 0.25); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order) { const f = X[i], s = 1 / Math.sqrt(f.length); HEADS.forEach((h, k) => { if (h === "firm" && data[i].firm === null) return; const y = h === "firm" ? data[i].firm : +data[i].slots.includes(h); let z = bias[k]; for (const j of f) z += w[k][j] * s; const g = 1 / (1 + Math.exp(-z)) - y; for (const j of f) w[k][j] -= rate * (g * s + strength * w[k][j]); bias[k] -= rate * g * 0.1; }); } }
  return { w, bias };
}
const guess = ({ w, bias }, text) => { const f = features(text), s = 1 / Math.sqrt(f.length); return HEADS.map((_, k) => 1 / (1 + Math.exp(-(f.reduce((t, j) => t + w[k][j], 0) * s + bias[k])))); };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const trial = learn(examples(lines.filter((l) => !l.held))), unseen = examples(lines.filter((l) => l.held)), t = { right: 0, all: 0, firm: 0, firmAll: 0, falseFirm: 0, asks: 0 };
  for (const x of unseen) { const p = guess(trial, x.text); SLOTS.forEach((s, k) => { t.all++; t.right += (p[k] > 0.5) === x.slots.includes(s); }); if (x.firm !== null) { t.firmAll++; t.firm += (p[8] > 0.5) === !!x.firm; if (!x.firm) { t.asks++; t.falseFirm += p[8] > 0.5; } } }
  console.log(`patterns it never saw: topic right ${(100 * t.right / t.all).toFixed(1)}%, settled or not right ${(100 * t.firm / t.firmAll).toFixed(1)}%, unsettled called settled ${(100 * t.falseFirm / t.asks).toFixed(1)}%`);
  const data = examples(lines), { w, bias } = learn(data), steps = w.map((r) => r.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 127);
  const rows = w.map((r, k) => Buffer.from(Int8Array.from(r, (x) => Math.round(x / steps[k])).buffer).toString("base64"));
  writeFileSync(OUT, `/* Made by model/train.mjs from model/sentences.mjs. Do not edit here. */\nexport const WEIGHTS = ${JSON.stringify({ steps: steps.map((x) => +x.toPrecision(6)), bias: bias.map((x) => +x.toFixed(5)), rows })};\n`);
  console.log(`${lines.length} patterns, ${data.length} sentences, weights.js written`);
}
