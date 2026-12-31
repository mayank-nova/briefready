/* BriefReady's own small model. It runs in the browser: no key, no network and no daily limit.
   It never writes anything. It only says what one of the client's sentences is about, and how settled it sounds.
   model/train.mjs makes weights.js with the same `features` function, so training and use cannot drift apart. */
import { WEIGHTS } from "./weights.js";

export const SIZE = 8192, SLOTS = ["features", "pages", "deadline", "budget", "content", "approver", "done", "design"];
const NUMBER = /^(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|do|teen|char|paanch|\d{1,2})$/, MONTH = /^(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|tember|ober|ember)?$/;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) % SIZE; };

/* Words, pairs of words, and pieces of words (so a typo or a new ending still counts). Real numbers and months are swapped for one sign each. */
export function features(text) {
  const words = (text.toLowerCase().replace(/[’‘]/g, "'").match(/[₹$€£]|\d[\d,./-]*|[\p{L}']+|\?/gu) || []).map((w) => (NUMBER.test(w) ? "#" : /^\d/.test(w) ? (/[/-]/.test(w) ? "#date" : "##") : MONTH.test(w) ? "#month" : w));
  const row = ["^", ...words, "$"], out = new Set();
  row.forEach((w, i) => { out.add(hash("w " + w)); if (i) out.add(hash("p " + row[i - 1] + " " + w)); if (w.length > 4) for (let k = 0; k + 4 <= w.length; k++) out.add(hash("c " + w.slice(k, k + 4))); });
  return [...out];
}

/* One row of whole numbers from -127 to 127 for each question, packed as text in weights.js. */
const rows = WEIGHTS && WEIGHTS.rows.map((r) => { const s = atob(r), a = new Int8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; });

/** For one sentence: the chance from 0 to 1 that it is about each detail, and that the client has settled it (`firm`). */
export function read(text) {
  const f = features(text), scale = 1 / Math.sqrt(f.length || 1), score = (k) => 1 / (1 + Math.exp(-(f.reduce((sum, i) => sum + rows[k][i], 0) * WEIGHTS.steps[k] * scale + WEIGHTS.bias[k])));
  return { ...Object.fromEntries(SLOTS.map((s, k) => [s, score(k)])), firm: score(SLOTS.length) };
}
