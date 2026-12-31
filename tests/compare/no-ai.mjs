/* Measures BriefReady with no AI service at all, on the same labelled messages as compare.mjs.
   First the word rules alone, then the rules with our own model. Run: node tests/compare/no-ai.mjs [1|2] [details] */
import { build, useModel } from "../../site/js/check.js"; import { read } from "../../site/js/model.js";
const LINES = { approver: ["signoff"], features: ["features", "extras", "excluded"] }, low = (t) => (t || "").toLowerCase();

export async function measure(set, withModel) {
  const { MESSAGES } = await import(`./messages${set === 2 ? "-2" : ""}.mjs`), n = { details: 0, found: 0, ask: 0, askFound: 0, wrong: 0, firm: 0, firmFound: 0, kept: 0 }, notes = { missed: [], wrong: [], asked: [] };
  useModel(withModel ? read : null);
  for (const [text, details] of MESSAGES) { const items = build(text).runs[0].items;
    for (const [slot, words, answer] of details) {
      const x = (LINES[slot] || [slot]).map((id) => items[id]).find((i) => i && [i.quote, i.val, ...(i.more || []).map((m) => m.quote)].some((q) => low(q).includes(low(words)))); n.details++; n[answer]++;
      if (!x) { notes.missed.push(`${slot}: ${words}`); continue; } n.found++; n[answer + "Found"]++;
      if (x.s === "yes") answer === "ask" ? (n.wrong++, notes.wrong.push(words)) : n.kept++; else if (answer === "firm") notes.asked.push(words); } }
  useModel(null); return { n, notes };
}
if (process.argv[1]?.endsWith("no-ai.mjs")) for (const set of process.argv[2] ? [+process.argv[2]] : [1, 2]) for (const withModel of [false, true]) {
  const { n, notes } = await measure(set, withModel);
  console.log(`set ${set}, ${withModel ? "rules + our model" : "rules alone"}: found ${n.found} of ${n.details}, wrongly Confirmed ${n.wrong} of ${n.askFound}, firm kept ${n.kept} of ${n.firmFound}`); if (process.argv[3]) console.log(notes);
}
