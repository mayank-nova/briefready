/* Joins the page to the backend in /backend. It sends the text, then turns the backend's brief into the shape this page draws.
   history = one backend brief per text: [after the message, after reply 1, ...]. A person's edits are laid on top and never sent. */
import { addMessage, editItem, isWebsite, SINGLE_SLOTS } from "./brief.js"; import { analyze, answer, ask, ASK, build, hedgeIn, styleIn, TBC, uncovered, WORD } from "./check.js";

const SLOT = { features: ["features", "Features"], pages: ["pages", "Pages"], deadline: ["deadline", "Deadline"], budget: ["budget", "Budget"], content: ["content", "Content"], approver: ["signoff", "Sign-off"], done: ["done", "What counts as finished"], design: ["design", "Design"] };
const STATUS = { confirmed: "yes", unclear: "maybe", missing: "no" };
const curly = (t) => t.replace(/"([^"]*)"/g, "“$1”"), low = (t) => t.toLowerCase(), cap = (t) => t[0].toUpperCase() + t.slice(1);

/* Emails, phone numbers and lines that give orders to a computer are blanked out before anything is sent.
   Blanks have the same length, so every position the backend returns still fits the real text. */
export function safeToSend(text) {
  const { warnings, contacts } = analyze(text);
  return [...warnings, ...contacts].reduce((t, c) => t.slice(0, c.start) + " ".repeat(c.end - c.start) + t.slice(c.end), text);
}

async function post(path, body) {
  let r, data;
  try { r = await fetch("/api/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) }); data = await r.json(); } catch { /* handled below */ }
  if (r?.ok && Array.isArray(data?.items)) return data;
  /* 413, 429 and 5xx gateway texts are written for users. A 500 is about setup, so visitors get a plain line instead. */
  throw Object.assign(new Error([413, 429, 502, 504].includes(r?.status) && data?.error ? data.error : "The AI reader is not available right now."), { full: r?.status === 413 });
}

/* When the AI cannot read a reply, the browser's own checker reads it, so the work never stops. Its findings go through
   the same merge code as the AI's: an edit still wins, and two different answers still become a question. */
const KEY = /(?!(?:want|need|have|please|site|website|page|pages|should|must|able|online|customers|people|users|visitors|with|that|this|from|they|their|would|could|maybe|also|include|definitely)\b)\p{L}{4,}/giu, keys = (t) => (low(t || "").match(KEY) || []).map((w) => w.replace(/s$/, ""));
const REFUSAL = /\b(?:no|not|don['’]?t|without|skip|drop|remove|cancel|instead of|nahi|nahin|mat)\b/i;
function readHere(last, text) {
  const facts = Object.values(analyze(text).items).filter((x) => x.id !== "goal" && x.id !== "revisions").flatMap((x) => [x, ...(x.more || [])].map((c) => {
    const slot = { signoff: "approver", extras: "features", excluded: "features" }[x.id] || x.id, status = x.s === "yes" ? "confirmed" : "unclear", said = keys(c.quote);
    const open = last.items.filter((i) => i.slot === slot && i.status === "unclear" && i.value), out = x.id === "excluded", about = (i) => keys(i.value).some((w) => said.includes(w));
    /* A yes and a later no about the same thing are two answers, also when the first one was Confirmed. */
    const turned = slot === "features" && status === "confirmed" ? last.items.find((i) => i.slot === slot && i.value && REFUSAL.test(i.value) !== out && about(i)) : null;
    const old = turned || (slot === "features" ? open.find(about) : status === "confirmed" && !SINGLE_SLOTS.includes(slot) && open.length === 1 ? open[0] : null);
    return { slot, value: x.more ? c.quote.replace(/[.!]+$/, "") : x.val, quote: c.quote, status, note: status === "unclear" ? x.why.replace(/[.]$/, "") : null, relatesTo: old?.id ?? null, relation: !old ? "none" : out || slot !== "features" || REFUSAL.test(old.value) ? "changes" : "same" };
  }));
  /* The logo in the message and the text in a reply add up, and "Shop is a yes" settles the shop. */
  const had = last.items.find((i) => i.slot === "content" && i.source); for (const f of facts) if (had && f.slot === "content" && f.status === "unclear" && !hedgeIn(f.quote) && !uncovered(had.source.quote, ...facts.filter((x) => x.slot === "content").map((x) => x.quote)).length) Object.assign(f, { status: "confirmed", note: null, ...(had.status === "unclear" && { relatesTo: had.id, relation: "changes" }) });
  for (const i of last.items) if (i.slot === "features" && i.status === "unclear" && i.value && !facts.some((f) => f.relatesTo === i.id)) { const a = answer(`${i.value} ${i.source?.quote || ""}`, text); if (a && !facts.some((f) => f.slot === "features" && f.quote.includes(a.quote))) facts.push({ slot: "features", value: a.yes ? i.value : a.quote.replace(/[.!]+$/, ""), quote: a.quote, status: "confirmed", note: null, relatesTo: i.id, relation: a.yes ? "same" : "changes" }); }
  const next = addMessage(last, text, facts), id = next.messages.at(-1).id;
  return { ...next, here: true, items: next.items.map((i) => (i.source?.messageId === id && i.aiStatus === "confirmed" ? { ...i, aiStatus: i.status } : i)) };
}

/* Reads every text that `history` does not cover yet, in order. */
export async function readAI(texts, edits = {}, history = []) {
  const all = [...history];
  for (const t of texts.slice(all.length)) {
    const text = safeToSend(t), last = all.at(-1);
    if (!last) { all.push(await post("analyze", { text })); continue; }
    const { here, ...brief } = { ...last, questions: withEdits(last, edits).brief.questions };
    all.push(await post("reply", { brief, reply: text }).catch((x) => { if (x.full) throw x; return readHere(brief, text); }));
  }
  return all;
}
export const foundAny = (history) => history[0].items.some((i) => i.value !== null);

const latest = (brief, item) => brief.conflicts.find((c) => c.itemId === item.id)?.newValue ?? item.value;

/* An edit is { val, slot, saw }: `saw` is the client's answer at the time, so a newer one can be pointed out. */
function withEdits(base, edits) {
  let brief = base; const mine = {};
  for (const [key, e] of Object.entries(edits)) {
    if (!e.slot) continue;
    let item = base.items.find((i) => i.id === key) || (SINGLE_SLOTS.includes(e.slot) && base.items.find((i) => i.slot === e.slot));
    if (!item) { item = { id: key, slot: e.slot, value: null, aiStatus: "missing", status: "missing", reasons: [], source: null, locked: false, editedByYou: false }; brief = { ...brief, items: [...brief.items, item] }; }
    brief = editItem(brief, item.id, e.val);
    mine[item.id.startsWith("missing_") ? "you_" + e.slot : item.id] = { key, item, now: latest(base, item), saw: e.saw ?? null };
  }
  return { brief, mine };
}

/* When a text is read again the backend hands out new ids, so an edit is then kept by what it is about.
   Edits made on a rules-only brief are moved over the same way. */
export const carry = (edits, brief) => Object.fromEntries(Object.entries(edits).flatMap(([id, e], n) => {
  if (id === "goal" || id === "revisions") return [[id, e]];
  if (!e.val) return [];
  const slot = e.slot || { signoff: "approver", extras: "features", excluded: "features" }[id] || id;
  return [[id.startsWith("missing_") || brief?.items.some((i) => i.id === id) ? id : `kept_${n}_${slot}`, { ...e, slot }]];
}));
export const toRules = (edits) => Object.entries(edits).reduce((out, [id, e]) => { const k = e.slot ? SLOT[e.slot][0] : id; out[k] = e.slot ? { val: out[k]?.val ? `${out[k].val}; ${e.val}` : e.val } : e; return out; }, {});

/* The words a check tripped over, found again near the quote so the page can circle them. */
function vagueWords(item, text, at) {
  const from = Math.max(0, at.start - 60), near = low(text.slice(from, at.end + 60).replace(/[’‘]/g, "'"));
  const hits = item.reasons.map((r) => /^(?:unsure|vague) word: "(.+)"$/.exec(r)?.[1]).filter(Boolean).map((w) => ({ i: near.indexOf(low(w)), n: w.length })).filter((h) => h.i >= 0)
    .map((h) => ({ start: from + h.i, end: from + h.i + h.n })).sort((a, b) => a.start - b.start);
  return (hits.length ? hits : [at]).map((h) => ({ ...h, text: text.slice(h.start, h.end) }));
}
function why(item, here) {
  const said = curly(item.reasons.join("; ")), dot = (t) => cap(t) + (/[.!?”]$/.test(t) ? "" : ".");
  if (item.status === "missing") return "The client has not mentioned this.";
  if (item.status === "confirmed" && here) return "Our own model found this, and the quote matches the message." + (said ? " " + dot(said) : "");
  if (item.status === "confirmed") return (item.sure === undefined ? "The AI found this, and the quote matches the message." : "Two AI checks agree, and the quote matches the message.") + (said ? " " + dot(said) : "");
  if (said.startsWith("a second AI")) return `One AI called this confirmed, but ${said}.`;
  return item.aiStatus === "confirmed" ? `The AI called this confirmed. Our check did not: ${said}.` : dot(said);
}

function line(item, texts, history) {
  const [kind, name] = SLOT[item.slot], source = item.source ? Number(item.source.messageId.slice(4)) - 1 : undefined, text = texts[source], s = STATUS[item.status];
  /* The page only shows a quote it can cut out of the real text itself. */
  const at = item.source && text?.slice(item.source.start, item.source.end) === item.source.quote ? { start: item.source.start, end: item.source.end } : null;
  return { id: item.id, slot: item.slot, kind, name, s, val: item.value ? cap(item.value) : TBC, why: why(item, history?.[source]?.here), reasons: item.reasons.map(curly), vague: at && s === "maybe" ? vagueWords(item, text, at) : [], quote: at ? item.source.quote : null, ...(at && { ...at, source }) };
}

/* A reply can disagree with an older answer. The backend keeps the older one, so the words that clash are found here to be circled. */
function clashes(history, i, texts) {
  const seen = history[i - 1]?.conflicts || [];
  return i ? history[i].conflicts.filter((c) => !seen.some((s) => s.itemId === c.itemId && s.newValue === c.newValue)).flatMap((c) => {
    const start = low(texts[i]).indexOf(low(c.newValue)), item = history[i].items.find((x) => x.id === c.itemId); if (start < 0 || !item) return [];
    const at = { start, end: start + c.newValue.length }, quote = texts[i].slice(at.start, at.end); return [{ ...line(item, texts, history), ...at, source: i, s: "maybe", quote, vague: [{ ...at, text: quote }], against: c.oldValue }];
  }) : [];
}
/* Sometimes the AI lists the project itself as a feature. Then the goal is known and the features are still to be asked for. */
const isGoal = (x, goal) => x.kind === "features" && x.s === "maybe" && goal?.s === "yes" && x.source === goal.source && Math.min(x.end, goal.end) - Math.max(x.start, goal.start) >= (goal.end - goal.start) / 2;

/* What nobody has mentioned yet, out of the logo, the text and the photos. "We will send all the content" covers everything. */
const ALL_OF_IT = /\b(?:content|material|everything|data)\b/i, PART = { text: "writes the text", photos: "takes the photos" };
function stillOpen(items, texts) {
  const said = items.filter((i) => i.source && (i.slot === "content" || i.slot === "design")).map((i) => i.source.quote);
  return !isWebsite(texts) || items.some((i) => i.slot === "content" && i.source && ALL_OF_IT.test(i.source.quote)) ? [] : uncovered(...said);
}
/* "We give the photos" is a firm answer, but the text is then still missing, so it gets a line of its own. */
function rest(items, texts) {
  const own = items.filter((i) => i.slot === "content"), lack = own.length && own.every((i) => i.status === "confirmed" && !i.editedByYou) ? stillOpen(items, texts).filter((k) => PART[k]) : []; if (!lack.length) return [];
  const who = lack.map((k) => PART[k]).join(" and "); return [{ id: "rest", slot: "content", kind: "rest", name: lack.length > 1 ? "Text and photos" : cap(lack[0]), s: "no", val: TBC, why: `Nobody said who ${who}.`, ask: `Who ${who}?`, reasons: [], vague: [], quote: null }];
}

/* The backend has no place for the goal or for rounds of changes, so those two lines still come from the built-in rules. */
export function show(history, texts, edits) {
  const base = history.at(-1), { brief, mine } = withEdits(base, edits), rules = build(texts[0], texts.slice(1), edits), rule = (id) => rules.items.find((x) => x.id === id), look = brief.items.find((i) => i.slot === "design");
  /* "Modern" is settled once the look is. */
  if (rule("goal").s === "maybe" && look?.status === "confirmed" && rule("goal").vague.length && rule("goal").vague.every((v) => styleIn(v.text))) Object.assign(rule("goal"), { s: "yes", vague: [], why: "They showed what they mean in a reply." });
  const items = brief.items.map((item) => {
    const m = mine[item.id];
    if (m) return { ...line(m.item, texts, history), id: m.key, val: item.value, s: "yes", mine: true, vague: [], latest: m.now, why: "You filled this in.", ...(m.now !== null && m.now !== m.saw && { note: `The client’s latest answer is “${m.now}”.`, clash: m.now }) };
    const x = { ...line(item, texts, history), latest: latest(base, item) }, clash = base.conflicts.find((c) => c.itemId === item.id), was = history.map((b) => b.items.find((i) => i.id === item.id)?.value).findLast((v) => v && v !== item.value);
    return { ...x, ...(clash && { clash: clash.newValue }), ...(was && { was: { val: was } }) };
  });
  const goal = rule("goal").s === "no" ? [] : [rule("goal")], more = rest(brief.items, texts), at = items.findLastIndex((x) => x.slot === "content") + 1, all = [...goal, ...items.slice(0, at), ...more, ...items.slice(at), rule("revisions")], num = (s) => all.filter((x) => x.s === s).length;
  /* "Modern" is one doubt, not two: where the backend already asks about the look, the goal is not asked about again. */
  const extra = ask([...(brief.questions.some((q) => q.slot === "design") ? [] : goal), rule("revisions")]);
  const asked = brief.questions.map((q) => { const open = brief.items.find((i) => i.slot === q.slot && i.status !== "confirmed"), name = SLOT[q.slot][1];
    return { id: q.slot, q: items.some((x) => x.slot === q.slot && isGoal(x, rule("goal"))) ? ASK.features : curly(q.text), why: brief.conflicts.some((c) => c.slot === q.slot) ? `Two answers for ${low(name)}` : `${name} ${name === "Features" || name === "Pages" ? "are" : "is"} ${low(WORD[STATUS[open?.status] || "maybe"])}` }; });
  const runs = texts.map((_, i) => { const own = rules.runs[i], lack = stillOpen(history[i].items, texts), mark = history[i].items.map((x) => line(x, texts, history)).filter((x) => x.source === i).map((x) => (x.slot === "content" ? { ...x, lack } : x)).map((x) => (isGoal(x, own.items.goal) ? { ...x, isGoal: true } : x)), odd = clashes(history, i, texts);
    return { ...own, items: Object.fromEntries([...["goal", "revisions"].map((id) => own.items[id]).filter(Boolean), ...mark, ...odd].map((x) => [x.id, x])) }; });
  return { items: all, texts, runs, warnings: rules.warnings, contacts: rules.contacts, counts: { yes: num("yes"), maybe: num("maybe"), no: num("no") },
    forgot: [...history[0].items.filter((i) => i.status === "missing").map((i) => low(SLOT[i.slot][1])), ...(rules.runs[0].items.revisions ? [] : ["revisions"])],
    questions: [...asked, ...more.map((x) => ({ id: x.id, q: x.ask, why: `${x.name} ${x.name.endsWith("s") ? "are" : "is"} missing` })), ...extra].slice(0, 5).map((x, i) => ({ ...x, first: i < 3 })) };
}
