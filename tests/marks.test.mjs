/* What is circled, what the pencil says, and how replies add up without the AI. Run: node --test tests/marks.test.mjs */
import test from "node:test"; import assert from "node:assert/strict"; import { analyze, build, SAMPLES, useModel } from "../site/js/check.js"; import { read } from "../site/js/model.js"; import { circles, clear, fits, sum, toClient, unclear } from "../site/js/marks.js";
useModel(read); const item = (b, id) => b.items.find((x) => x.id === id), run = (t, id) => build(t).runs[0].items[id];
const HARD = ["Hi! We want a clean website before the festive season. Maybe a blog too. We have some photos already. Budget is around 40k I think. My husband will also want to look at it.",
  "5 or 6 pages. My partner and I both have to like it. We are tempted to add a wishlist. We wait for the kiln to arrive before we launch.", "Need it asap!!! budget tight. some pages, thoda modern look, logo hai", "We\n\nneed a\nsite soon,\nideally in\nMay"];
test("circles are short, exact and never overlap", () => { let n = 0;
  for (const text of [...HARD, ...SAMPLES.flatMap((s) => [s.text, s.reply].filter(Boolean))]) for (const x of Object.values(build(text).runs[0].items)) { const all = circles(x, text); assert.equal(all.length > 0, x.s === "maybe");
    all.forEach((c, i) => { n++; assert.equal(text.slice(c.start, c.end), c.text); assert.ok(fits(c), c.text); assert.doesNotMatch(c.text, /\n|[.,;:!?]$/); assert.ok(all.slice(0, i).every((d) => d.end <= c.start || c.end <= d.start)); }); }
  assert.ok(n > 20);
});
test("the pencil asks about the circled words", () => { const note = (t, id) => { const x = run(t, id), { echo, say } = unclear(x, t); return `${echo} ${say}`.trim(); };
  assert.equal(note("We need a modern website for our clinic.", "goal"), "Modern how? Ask for 2 or 3 sites they like.");
  assert.equal(note(HARD[0], "budget"), "Around? What is the most they can spend?"); assert.match(note(HARD[0], "deadline"), /^Festive season\? Which date exactly\?$/); assert.equal(note(HARD[1], "pages"), "5 or 6 pages? How many exactly?");
  assert.equal(note(HARD[1], "signoff"), "Both? Who has the final say?"); assert.equal(note("We need a shop. We have our logo already.", "content"), "Good. Who writes the text and takes the photos?");
});
test("the note says what is wrong when the circled word does not", () => { const t = "budget 1rs. a wishlist", x = { id: "i1", kind: "budget", s: "maybe", start: 0, end: 10, quote: "budget 1rs", vague: [{ start: 7, end: 10 }], reasons: ["a placeholder amount"] };
  assert.equal(unclear(x, t).say, "A placeholder amount. What is the most they can spend?"); assert.equal(unclear({ ...x, kind: "features", vague: [{ start: 12, end: 22 }], reasons: ["a second AI thinks the client may not have settled this"] }, t).say, "Not settled yet. Is this in or out?");
  const m = "Maybe a blog"; assert.equal(unclear({ id: "i2", kind: "features", s: "maybe", start: 0, end: 12, quote: m, vague: [{ start: 0, end: 5 }], reasons: ["an idea for later"] }, m).say, "Is this in or out?");
});
test("a less sure reply does not hide the firm answer you already have", () => { const t = "Maybe launch by Friday instead.", x = analyze(t, 1).items.deadline;
  assert.equal(unclear(x, t, "1 March 2027").say, "You already have “1 March 2027”. Ask if that changed."); });
test("a clear detail gets a plain note, and a reply says what changed", () => { const x = { id: "pages", s: "yes", val: "5 pages", quote: "5 pages" }, f = { id: "features", s: "yes", val: "A gallery", quote: "Add a gallery" }, seen = new Set();
  assert.equal(clear(x), "Clear. That is the page count."); assert.equal(clear(x, { was: "Around 5" }), "Clear now. It was “Around 5”."); assert.equal(clear(x, { forgot: true }), "Clear now. This was missing.");
  assert.equal(clear(f, { seen }), "Clear. This goes in the brief."); assert.equal(clear(f, { seen }), "Clear. This goes in too."); assert.equal(clear({ id: "excluded", s: "yes", val: "No blog", quote: "No blog" }), "Clear. This stays out.");
});
test("questions for the client never talk about the client", () => { for (const id of ["goal", "deadline", "features", "extras", "content", "pages", "budget", "revisions", "signoff", "design", "done"]) assert.doesNotMatch(toClient({ id, vague: [] }), /\b(they|them|ask for)\b/i); });
test("the summary counts features only when some are clear and some are not", () => { const f = (s) => ({ kind: "features", name: "Features", s }), p = { name: "Pages", s: "no" };
  assert.deepEqual(sum([f("yes"), f("yes"), f("maybe"), p]), { yes: ["2 features"], maybe: ["1 feature"], no: ["pages"] }); assert.deepEqual(sum([f("yes"), f("yes")]).yes, ["features"]);
  const c = (s) => ({ kind: "content", name: "Content", s }); assert.deepEqual(sum([c("yes"), c("maybe"), p]), { yes: [], maybe: ["content"], no: ["pages"] }); assert.deepEqual(sum([f("yes"), f("maybe")]), { yes: ["1 feature"], maybe: ["1 feature"], no: [] });
});

const A = "We need online booking for our clinic. We also want a contact form. Maybe a shop if the budget allows. An events page would be nice to have. No blog please.";
test("a reply adds requests and never drops the earlier ones", () => { const b = build(A, ["Please add a gallery."]), f = item(b, "features"); for (const w of [/booking/i, /contact form/i, /gallery/i]) assert.match(f.val, w); assert.equal(f.s, "yes"); assert.equal(f.was, undefined); assert.match(item(b, "excluded").val, /blog/i); });
test("a later no takes out only what it is about", () => { const b = build(A, ["Actually no contact form."]); assert.match(item(b, "features").val, /booking/i); assert.doesNotMatch(item(b, "features").val, /contact/i); assert.match(item(b, "excluded").val, /blog.*contact form/i); assert.match(item(b, "features").was.val, /contact form/i); });
test("a short yes or no settles only that maybe", () => {
  for (const r of ["Shop is a yes.", "Yes, add the shop."]) { const b = build(A, [r]); assert.match(item(b, "features").val, /shop/i); assert.match(item(b, "extras").val, /events/i); assert.doesNotMatch(item(b, "extras").val, /shop/i); }
  const b = build(A, ["No shop.", "Ok add the blog."]); assert.match(item(b, "excluded").val, /shop/i); assert.doesNotMatch(item(b, "excluded").val, /blog/i); assert.match(item(b, "features").val, /blog/i);
  for (const r of ["Is the shop a yes?", "Not sure about the shop yet.", "Our shop is on MG Road, ok to visit any day this week."]) assert.match(item(build(A, [r]), "extras").val, /shop/i, r);
});
test("answers to our own questions settle them", () => {
  const g = build("We need a modern website for our dental clinic. Let patients book online. We have our logo.", ["Something like stripe.com and linear.app", "We will send the text and photos."]); for (const id of ["goal", "design", "content"]) assert.equal(item(g, id).s, "yes", id);
  assert.equal(item(g, "extras"), undefined); assert.equal(item(build("We need a modern website.", ["Our current site is oldshop.com"]), "goal").s, "maybe");
  assert.equal(item(build("We want a website for our shop. We do not have photos but the logo and text are ready."), "content").s, "maybe");
});
test("every quote in a merged brief is cut from the right text", () => { const b = build(A, ["Please add a gallery. No contact form.", "Shop is a yes. The booking should send an SMS reminder."]); let n = 0; for (const x of b.items) for (const p of [x, ...(x.more || [])]) if (p.quote) { n++; assert.equal(b.texts[p.source ?? x.source].slice(p.start, p.end), p.quote); } assert.ok(n > 4); });
test("a date for sending photos, a quote or a call is not the launch date", () => { const due = (t) => analyze(t).items.deadline?.s;
  for (const t of ["I will send all the text and photos by Friday.", "Photos will reach you by 5 March.", "The logo will be ready by 5 March.", "I'll send the photos soon.", "We will send the website text by Friday.", "Can you send me a quote for the website by 5 March?", "Call me tomorrow."]) assert.equal(due(t), undefined, t);
  for (const t of ["We need the website with photos by 5 March 2027.", "Launch is 5 March and photos will be sent before that.", "It should be ready by 5 March.", "We need you to write the text by 5 March.", "We will give the final photos on 5 March, site opens 20 March."]) assert.equal(due(t), "yes", t);
  assert.equal(due("The site must be live by Friday."), "maybe");
  const b = build("We need a site for our shop.", ["It must be live on 1 March 2027.", "I will send the photos by Friday."]); assert.equal(item(b, "deadline").s, "yes"); assert.equal(b.runs[2].items.deadline, undefined);
});
