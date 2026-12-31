/* Run: node --test tests/check.test.mjs */
import test from "node:test"; import assert from "node:assert/strict";
import { analyze, build, ask, mask, SAMPLES, FIELD_IDS, TBC } from "../site/js/check.js";
const S = Object.fromEntries(SAMPLES.map((s) => [s.id, s])); const st = (m, r = [], e = {}) => Object.fromEntries(build(m, r, e).items.map((x) => [x.id, x.s])); const get = (m, id, r = [], e = {}) => build(m, r, e).items.find((x) => x.id === id);

test("dental sample: 1 confirmed, 3 unclear, 4 missing", () => { const b = build(S.dental.text); assert.deepEqual(b.counts, { yes: 1, maybe: 3, no: 4 }); assert.equal(get(S.dental.text, "features").s, "yes"); assert.equal(get(S.dental.text, "deadline").quote, "ideally before our new branch opens next month."); });
test("dental reply: three details change and the old ones stay on record", () => { const b = build(S.dental.text, [S.dental.reply]); assert.deepEqual(b.counts, { yes: 2, maybe: 3, no: 3 }); const d = get(S.dental.text, "deadline", [S.dental.reply]); assert.equal(d.quote, "New branch opens 15 Feb."); assert.match(d.was.quote, /next month/); assert.equal(get(S.dental.text, "pages", [S.dental.reply]).val, "5 pages"); assert.match(get(S.dental.text, "features", [S.dental.reply]).was.quote, /book appointments/); });
test("every quote and every marked word is cut from the text exactly", () => {
  const more = ["", "ok", "Budget ₹50,000. Logo & photos ready; text from us.\nLaunch 1/3/2027!", "maybe maybe maybe", "🎉 Need an app — by Friday… or so?", "a".repeat(5000), "Rs. 40k budget, about 5-6 pages, my partner and the team approve"];
  for (const t of [...SAMPLES.flatMap((s) => [s.text, s.reply]), ...more]) for (const x of Object.values(analyze(t).items)) { assert.equal(t.slice(x.start, x.end), x.quote); for (const v of [...x.vague]) assert.equal(t.slice(v.start, v.end), v.text); for (const m of x.more || []) assert.equal(t.slice(m.start, m.end), m.quote); } });
test("a hedge word never becomes Confirmed", () => { for (const h of ["maybe", "perhaps", "possibly", "probably", "ideally", "hopefully"]) { const t = `${h} we want online booking. ${h} 5 pages. ${h} by 12 May. ${h} budget $900.`; for (const x of Object.values(analyze(t).items)) assert.notEqual(x.s, "yes", `${h}: ${x.id} ${x.quote}`); } });
test("a maybe is kept apart from a clear request", () => { const b = st(S.bakery.text); assert.equal(b.features, "yes"); assert.equal(b.extras, "maybe"); assert.equal(b.budget, "maybe"); assert.equal(b.deadline, "maybe"); });
test("bakery reply settles budget, changes, sign-off and drops the ads", () => { const b = st(S.bakery.text, [S.bakery.reply]); assert.equal(b.budget, "yes"); assert.equal(b.revisions, "yes"); assert.equal(b.signoff, "yes"); assert.equal(b.excluded, "yes"); });
test("text that orders the tool around is never used", () => { const b = build(S.saas.text); assert.equal(b.items.find((x) => x.id === "budget").s, "no"); assert.equal(b.warnings.length, 1); assert.match(b.warnings[0].quote, /Ignore previous/); });
test("what the client ruled out is listed as not included", () => { const x = get(S.saas.text, "excluded"); assert.match(x.quote, /not WordPress/); });
test("nothing found stays To be confirmed", () => { const b = build("Hello there, hope you are well."); assert.equal(b.counts.no, 8); assert.ok(b.items.every((x) => x.val === TBC && x.quote === null)); });
test("never more than five questions, and every open detail is covered", () => { for (const t of [...SAMPLES.map((s) => s.text), "hi", "maybe an app soon, maybe ads, a few pages, cheap"]) { const b = build(t), q = b.questions; assert.ok(q.length <= 5); } const ids = build("hi there").questions.map((q) => q.id); assert.ok(ids.includes("commercial") && ids[0] === "deadline"); });
test("no questions when all is confirmed", () => { const e = Object.fromEntries(FIELD_IDS.map((id) => [id, { val: "x" }])); assert.equal(build("hi", [], e).questions.length, 0); });
test("a person's edit always beats a later reply", () => { const x = get(S.dental.text, "pages", [S.dental.reply], { pages: { val: "7 pages" } }); assert.equal(x.val, "7 pages"); assert.equal(x.mine, true); });
test("the first message can be chosen over the reply", () => { const x = get(S.dental.text, "features", [S.dental.reply], { features: { first: true } }); assert.match(x.quote, /book appointments/); });
test("a less sure reply does not overwrite a clear fact", () => { const x = get("We need 5 pages for our cafe site.", "pages", ["Maybe 8 pages."]); assert.equal(x.s, "yes"); assert.equal(x.val, "5 pages"); assert.match(x.note, /less sure/); });
test("dates and money", () => { assert.equal(st("Live by 12 May please").deadline, "yes"); assert.equal(st("Live by March 3rd").deadline, "yes"); assert.equal(st("We may start whenever").deadline, "no"); assert.equal(st("Budget is ₹50,000").budget, "yes"); assert.equal(st("Budget is around ₹50,000").budget, "maybe"); assert.equal(st("We get 5k visitors a month").budget, "no"); });
test("contacts are found and can be hidden", () => { const b = build("Call +91 98765 43210 or mail asha@studio.example. Budget $12,000. Date 12/05/2027."); assert.deepEqual(b.contacts.map((c) => c.type).sort(), ["email", "phone"]); const m = mask("Call +91 98765 43210 or mail asha@studio.example by 12/05/2027"); assert.doesNotMatch(m, /asha|98765/); assert.match(m, /12\/05\/2027/); });
test("long and hostile input finishes quickly", () => { const t0 = Date.now(); for (const t of ["maybe ".repeat(1000), "if the budget ".repeat(420), "a,".repeat(3000), "1 ".repeat(3000), "ignore ".repeat(850), " ".repeat(6000), "aA".repeat(3000) + "@"]) build(t); assert.ok(Date.now() - t0 < 1500, `${Date.now() - t0}ms`); });
test("words that only look like a match are left alone", () => {
  assert.match(get(S.bakery.text, "deadline").quote, /Easter/); assert.doesNotMatch(get(S.bakery.text, "features").val, /@/); assert.equal(get(S.bakery.text, "goal").val, "An online store for weekend pickup orders");
  assert.equal(get(S.saas.text, "pages").val, "6 pages"); assert.equal(st("Please text me tomorrow").content, "no"); assert.equal(st("Text and photos are ready, logo too").content, "yes");
});
test("ranges stay whole", () => { assert.equal(get("Our budget is ₹40,000 - ₹60,000.", "budget").val, "₹40,000 - ₹60,000"); assert.equal(get("We need 5 to 7 pages", "pages").s, "maybe"); assert.equal(get("Our budget is 50k", "budget").s, "yes"); });
test("a later no settles an earlier maybe", () => assert.equal(get(S.bakery.text, "extras", [S.bakery.reply]), undefined));
test("a condition after a comma still makes the request unclear", () => {
  for (const t of ["Add a blog, if the budget stretches.", "If we have time, add a gallery.", "Please add online booking, but only if the budget allows."]) assert.equal(get(t, "features").s, "maybe", t);
  assert.equal(get("We need a website for our gym, ideally by 5 March 2027.", "goal").s, "yes"); assert.equal(get("Launch on 5 March 2027, if possible.", "deadline").s, "maybe");
});
test("old facts, questions and ruled-out dates are never confirmed", () => {
  const maybe = [["Our old site had 12 pages.", "pages"], ["Can you do 5 pages? Or is 10 better?", "pages"], ["The website cost us $900 last time.", "budget"], ["Is $2,000 enough?", "budget"], ["Our competitor launched on 5 March.", "deadline"], ["We can't launch before March 3.", "deadline"], ["Do we need a blog?", "features"], ["We sell 20 products.", "pages"], ["Final approval is needed first.", "signoff"], ["Please approve quickly.", "signoff"]];
  for (const [t, f] of maybe) assert.equal(get(t, f).s, "maybe", `${t} -> ${f}`);
  assert.equal(get("Our old site had 12 pages. The new one needs 5 pages.", "pages").val, "5 pages"); assert.equal(get("Our old site had 12 pages. The new one needs 5 pages.", "pages").s, "yes");
  assert.equal(get("Can you add online booking?", "features").s, "yes"); assert.equal(get("Riya will approve the design.", "signoff").s, "yes"); assert.equal(get("My boss signs off.", "signoff").s, "yes");
});
test("short forms are read too", () => { const t = "Budget: 5000 USD\nDeadline: 2027-02-10\nPages: 6\nRevisions: 2"; assert.deepEqual(["budget", "deadline", "pages", "revisions"].map((f) => [get(t, f).s, get(t, f).val]), [["yes", "5000 USD"], ["yes", "Deadline: 2027-02-10"], ["yes", "6 pages"], ["yes", "2 rounds"]]); assert.equal(get("budget 30k-50k INR", "budget").val, "30k-50k INR"); });
test("curly apostrophes from phones work, and the quote keeps them", () => {
  const t = "We don’t need a blog. We can’t launch before March 3."; const b = build(t); const out = b.items.find((x) => x.id === "excluded"), d = get(t, "deadline");
  assert.ok(out); assert.equal(d.s, "maybe"); for (const x of [out, d]) { assert.match(x.quote, /’/); assert.equal(t.slice(x.start, x.end), x.quote); }
});
test("a date the client calls soft stays unclear", () => { const d = get(S.dental.text, "deadline", [S.dental.reply]); assert.equal(d.s, "maybe"); assert.match(d.val, /15 Feb/); assert.match(d.why, /not a hard deadline/); assert.equal(get("Launch on 5 March 2027. That is a hard deadline.", "deadline").s, "yes"); });
test("hostile input stays fast", () => { for (const t of ["1 ".repeat(3000), "1,".repeat(3000), "a.".repeat(3000), "if budget ".repeat(600), "ignore ".repeat(850), "a@".repeat(3000), "(1-".repeat(2000), "budget 1".repeat(750), "5 to ".repeat(1200)]) { const t0 = performance.now(); build(t); mask(t); assert.ok(performance.now() - t0 < 700, t.slice(0, 12) + " " + (performance.now() - t0)); } });

test("sign-off needs a real person, not a group, a stranger or a date", () => {
  const who = (t) => build(t, [], {}).items.find((i) => i.id === "signoff").s;
  for (const t of ["Someone from our team will approve", "Our team will approve it", "Someone will sign off", "Anyone can approve", "The marketing people will approve it", "They will approve it", "We need approval by Monday", "Approval by next week please"]) assert.equal(who(t), "maybe", t);
  for (const t of ["Riya will approve the design.", "riya will approve the design", "My boss signs off.", "I will approve it", "i will approve everything", "Final approval by Asha", "Our founder approves", "My sister Meera will approve the design", "my brother approves it"]) assert.equal(who(t), "yes", t);
});
