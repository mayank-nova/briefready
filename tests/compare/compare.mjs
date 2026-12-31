/* Compares the AI on its own with the AI plus BriefReady's checks. Run: node tests/compare/compare.mjs [address]
   The API returns both answers for every detail: aiStatus is the AI's own, status is after the checks.
   It makes 30 AI calls and waits between them, because the API allows 10 a minute. About 4 minutes. */
import { writeFileSync } from "node:fs"; import { MESSAGES } from "./messages.mjs";
const site = process.argv[2] || "https://brief-ready.duckdns.org", rows = [], low = (t) => (t || "").toLowerCase(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const n = { ask: 0, askFound: 0, aiWrong: 0, ourWrong: 0, firm: 0, firmFound: 0, aiKept: 0, ourKept: 0, items: 0, badQuotes: 0, shownBadQuotes: 0 };
for (const [i, [text, details]] of MESSAGES.entries()) {
  let brief; for (let tries = 0; !brief && tries < 4; tries++) {
    const started = Date.now(), r = await fetch(site + "/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    if (r?.ok) brief = await r.json(); await wait(Math.max(0, (r?.ok ? 6500 : 20000) - (Date.now() - started)));
  }
  if (!brief) { rows.push({ message: i + 1, error: "no answer" }); continue; }
  const found = brief.items.filter((x) => x.value !== null); n.items += found.length;
  n.badQuotes += found.filter((x) => !x.source).length; n.shownBadQuotes += found.filter((x) => x.source && text.slice(x.source.start, x.source.end) !== x.source.quote).length;
  for (const [slot, words, answer] of details) {
    const x = found.find((x) => x.slot === slot && (low(x.source?.quote).includes(low(words)) || low(x.value).includes(low(words)) || (x.source && low(words).includes(low(x.source.quote))))); n[answer]++;
    rows.push({ message: i + 1, slot, words, answer, ai: x?.aiStatus ?? "not found", briefready: x?.status ?? "not found", why: x?.reasons ?? [] }); if (!x) continue;
    n[answer + "Found"]++; if (answer === "ask") { n.aiWrong += x.aiStatus === "confirmed"; n.ourWrong += x.status === "confirmed"; } else { n.aiKept += x.aiStatus === "confirmed"; n.ourKept += x.status === "confirmed"; }
  }
}
writeFileSync(new URL("results.json", import.meta.url), JSON.stringify({ ran: new Date().toISOString().slice(0, 10), site, totals: n, rows }, null, 1) + "\n");
console.log(n); for (const r of rows) if (r.error || r.ai === "not found" || (r.answer === "ask") === (r.briefready === "confirmed") || r.ai !== r.briefready) console.log(JSON.stringify(r));
