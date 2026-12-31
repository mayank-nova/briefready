/* Compares the AI on its own with the AI plus BriefReady's checks. Run: node tests/compare/compare.mjs [set] [address]
   The set is 1 (messages.mjs) or 2 (messages-2.mjs). The API returns both answers for every detail: aiStatus is the
   AI's own, status is after the checks. "rules" is what our code alone would have said, without the second AI.
   It waits between messages, because the API allows 10 a minute. About 4 minutes. */
import { writeFileSync } from "node:fs";
const set = process.argv[2] === "2" ? "-2" : "", { MESSAGES } = await import(`./messages${set}.mjs`), SECOND = /^a second AI check/;
const site = process.argv[3] || "https://brief-ready.duckdns.org", rows = [], low = (t) => (t || "").toLowerCase(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const n = { ask: 0, askFound: 0, aiWrong: 0, rulesWrong: 0, ourWrong: 0, firm: 0, firmFound: 0, aiKept: 0, rulesKept: 0, ourKept: 0, secondRan: 0, items: 0, badQuotes: 0, shownBadQuotes: 0 };
for (const [i, [text, details]] of MESSAGES.entries()) {
  let brief; for (let tries = 0; !brief && tries < 4; tries++) {
    const started = Date.now(), r = await fetch(site + "/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    if (r?.ok) brief = await r.json(); await wait(Math.max(0, (r?.ok ? 6500 : 20000) - (Date.now() - started)));
  }
  if (!brief) { rows.push({ message: i + 1, error: "no answer" }); continue; }
  const found = brief.items.filter((x) => x.value !== null); n.items += found.length;
  n.badQuotes += found.filter((x) => !x.source).length; n.shownBadQuotes += found.filter((x) => x.source && text.slice(x.source.start, x.source.end) !== x.source.quote).length;
  for (const [slot, words, answer] of details) {
    const x = found.find((x) => x.slot === slot && (low(x.source?.quote).includes(low(words)) || low(x.value).includes(low(words)) || (x.source && low(words).includes(low(x.source.quote))))); n[answer]++; const rules = x && (x.status === "confirmed" || (x.reasons.length === 1 && SECOND.test(x.reasons[0]) && x.aiStatus === "confirmed"));
    rows.push({ message: i + 1, slot, words, answer, ai: x?.aiStatus ?? "not found", rules: x ? (rules ? "confirmed" : "unclear") : "not found", briefready: x?.status ?? "not found", sure: x?.sure ?? null, why: x?.reasons ?? [] }); if (!x) continue;
    n[answer + "Found"]++; n.secondRan += x.sure !== undefined; if (answer === "ask") { n.aiWrong += x.aiStatus === "confirmed"; n.ourWrong += x.status === "confirmed"; n.rulesWrong += rules; } else { n.aiKept += x.aiStatus === "confirmed"; n.ourKept += x.status === "confirmed"; n.rulesKept += rules; }
  }
}
writeFileSync(new URL(process.env.OUT || `results${set}.json`, import.meta.url), JSON.stringify({ ran: new Date().toISOString().slice(0, 10), site, totals: n, rows }, null, 1) + "\n");
console.log(n); for (const r of rows) if (r.error || r.ai === "not found" || (r.answer === "ask") === (r.briefready === "confirmed") || r.ai !== r.briefready) console.log(JSON.stringify(r));
