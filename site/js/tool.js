/* The checker page. One state object is drawn as three views: Message, Brief and Questions.
   S.ai holds the backend's briefs when AI read the text. Without it the built-in rules and our own small model do the whole check. */
import * as M from "./motion.js"; import { build, mask, SAMPLES, MAX, TBC, WORD, ASK, useModel } from "./check.js"; import { read as ownModel } from "./model.js"; import { carry, foundAny, readAI, show as fromAI, toRules } from "./reader.js";
import { isWebsite } from "./brief.js"; import { called, circles, clear, fits, rulesOut, sum, toClient, unclear } from "./marks.js"; import { $, $$, esc, st, RING, CROSS, counts, rollCounts, questionList, watchLeads, press, settle, read, write } from "./ui.js"; useModel(ownModel);

const NOW = "br-now", SAVED = "br-saved", AI = "br-ai", VIEWS = ["message", "brief", "questions"];
const blank = () => ({ id: Date.now().toString(36), msg: "", replies: [], edits: {}, title: "", ticks: [], sample: "", ai: null });
const store = { order: [], gone: [], text: {} };
let S = null, B = null, view = "message", filter = "all", query = "", editing = "", editingMsg = false, car;

const snap = () => ({ ...S, q: structuredClone(store) });
const saved = () => { const l = read(SAVED, []); return Array.isArray(l) ? l.filter((x) => x && typeof x.msg === "string") : []; };
const name = () => S.title || (B.items.find((x) => x.id === "goal")?.val ?? TBC).replace(TBC, "Untitled brief");
const hiding = () => $("#hide").getAttribute("aria-checked") === "true", out = (t) => (hiding() ? mask(t) : t);
function keep() { write(NOW, S ? snap() : null); if (S && saved().some((x) => x.id === S.id)) write(SAVED, saved().map((x) => (x.id === S.id ? { ...snap(), title: name() } : x))); }
function use(x) { S = { ...blank(), ...x }; const q = x.q || {}; store.order = q.order || []; store.gone = q.gone || []; store.text = q.text || {}; delete S.q; editing = ""; refresh(); }
const refresh = () => { B = S && (S.ai ? fromAI(S.ai, [S.msg, ...S.replies], S.edits) : build(S.msg, S.replies, S.edits)); };
/* The brief as it stood after the first n replies */
const after = (n) => (S.ai ? fromAI(S.ai.slice(0, n + 1), [S.msg, ...S.replies.slice(0, n)], S.edits) : build(S.msg, S.replies.slice(0, n), S.edits));
const useAI = () => $("#ai").getAttribute("aria-checked") === "true";

/* ---------- Marked-up text ---------- */
function marked(i) {
  const text = B.texts[i], items = Object.values(B.runs[i].items), cuts = [];
  B.runs[i].warnings.forEach((w) => cuts.push({ start: w.start, end: w.end, k: "warned", p: 3 }));
  items.forEach((x) => { circles(x, text).forEach((v) => { const on = cuts.find((c) => c.p === 2 && c.start < v.end && v.start < c.end) || v; cuts.push({ start: on.start, end: on.end, k: fits(on) ? "ring" : "loose", id: x.id, p: 2 }); }); [x, ...(x.more || [])].forEach((c) => cuts.push({ start: c.start, end: c.end, k: x.s === "yes" ? "under" : "", id: x.id, p: x.s === "yes" ? 1 : 0 })); });
  const at = [...new Set([0, text.length, ...cuts.flatMap((c) => [c.start, c.end])])].sort((a, b) => a - b);
  return at.slice(0, -1).map((a, n) => {
    const b = at[n + 1], over = cuts.filter((c) => c.start <= a && c.end >= b).sort((x, y) => y.p - x.p), t = esc(text.slice(a, b)); if (!over.length) return t;
    const ids = [...new Set(over.map((c) => c.id).filter(Boolean))].join(" "); return `<span class="${over[0].k}" data-w="${ids}" data-at="${a}">${t}${over[0].k === "ring" ? RING : ""}</span>`;
  }).join("");
}
/* One pencilled note for every mark: the open ones first, then what is clear. */
function notes(i) {
  const text = B.texts[i], goal = B.runs[i].items.goal, covers = (x) => goal?.s === "yes" && x !== goal && Math.min(x.end, goal.end) - Math.max(x.start, goal.start) >= (goal.end - goal.start) / 2;
  const found = Object.values(B.runs[i].items), both = found.find((x) => covers(x)), all = found.filter((x) => x !== (both && goal)).filter((x) => x.kind !== "design" || !goal?.vague[0] || goal.vague[0].start !== x.vague[0]?.start), pick = [...all.filter((x) => x.s === "maybe"), ...all.filter((x) => x.s === "yes").sort((a, b) => a.start - b.start)].slice(0, 12);
  const gaps = i ? after(i - 1).items.filter((x) => x.s === "no").map((x) => x.kind || x.id) : [], seen = new Set(), now = i && !S.ai ? after(i).items : [], website = isWebsite(B.texts);
  /* A long list of plain requests shares one note, so the page does not repeat itself. */
  const plain = S.ai ? pick.filter((x) => x.kind === "features" && x.s === "yes" && x !== both && !rulesOut(x) && !B.runs.slice(0, i).some((r) => r.items[x.id])) : [], group = plain.length > 3 ? plain : [];
  return pick.filter((x) => !group.includes(x) || x === group[0]).map((x) => {
    const good = x.s === "yes", words = circles(x, text)[0] || x, old = B.runs.slice(0, i).map((r) => r.items[x.id]).findLast(Boolean), was = !S.ai && ["features", "extras", "excluded"].includes(x.id) ? x.old || x.more?.find((m) => m.old)?.old : old && old.val !== x.val ? old.val : "";
    const { echo, say } = good ? { say: clear(x, { was, forgot: gaps.includes(x.kind || x.id), goal: x === both, seen, group: x === group[0] ? group.length : 0, part: x.slot === "content" && found.some((y) => y.slot === "content" && y.s === "maybe"), lack: x.lack?.filter((k) => k !== "logo") }) } : unclear(x, text, { website, kept: now.find((y) => y.id === x.id && y.s === "yes" && y.source !== i && !["features", "extras", "excluded"].includes(y.id))?.val });
    return `<span class="d-note ${good ? "good" : ""}" data-n="${x.id}" data-auto>${x === group[0] ? "" : `<span class="near">“${esc((words.text || x.quote).slice(0, 46))}” </span>`}${echo ? `<span class="echo">${esc(echo)} </span>` : ""}${esc(say)}</span>`;
  }).join("");
}
/* The three lines at the bottom of each paper. Their labels carry the same marks as the text. */
function verdict(n) {
  const said = n ? after(n).items : (S.ai ? fromAI(S.ai.slice(0, 1), [S.msg], {}) : build(S.msg, [], {})).items, { yes, maybe, no } = sum(said), row = (c, label, l) => (l.length ? `<p class="d-forgot ${c}"><b>${label}</b> ${l.join(", ")}.</p>` : "");
  return `<div class="d-sum">${row("good", `<span class="under">${n ? "Clear so far" : "Clear"}</span>:`, yes)}${row("", `<span class="ring">${n ? "Still unclear" : "Unclear"}${RING}</span>:`, maybe)}${no.length ? row("", n ? "Still missing:" : "They forgot to say:", no) : `<p class="d-forgot good"><b>Nothing is missing${n ? " now" : ""}.</b></p>`}</div>`;
}

/* ---------- Draw ---------- */
const lines = watchLeads($("#desk"));
function drawMessage() {
  $("#paste").hidden = !!S; if (S) editingMsg = false; $("#keepMsg").hidden = true; $("#letterBox").hidden = $("#below").hidden = !S; if (!S) { $("#letter").innerHTML = ""; return; }
  const warn = B.runs[0].warnings.length;
  $("#letter").innerHTML = `<p class="readby">${S.ai ? "Read by AI. Every quote is checked against the message." : "Checked in your browser by our own small model and rules."}</p><div class="letter-text raw" data-src="0">${marked(0)}</div><div class="notes">${notes(0)}</div>${warn ? `<p class="warnbox">The crossed-out line gives orders to a computer, so it is not in your brief. Ask your client about it.</p>` : ""}${verdict(0)}<div class="acts"><button type="button" class="btn plain" data-new><span class="lab">New message</span></button><button type="button" class="link" data-edit-msg>Edit the message</button></div>`;
  const s = SAMPLES.find((x) => x.id === S.sample);
  $("#below").innerHTML = S.replies.map((_, i) => `<article class="reply onpaper"><div class="slip-top"><h3>${S.replies.length > 1 ? `Reply ${i + 1}` : "The client’s reply"}</h3><button type="button" class="x" data-drop="${i}" aria-label="Remove reply ${i + 1}">${CROSS}</button></div><div class="letter-text raw" data-src="${i + 1}">${marked(i + 1)}</div><div class="notes">${notes(i + 1)}</div>${verdict(i + 1)}</article>`).join("")
    + `<section class="reply onpaper next" id="next" aria-labelledby="nexth"></section>`
    + `<form class="reply onpaper" id="reply" novalidate><h2><label for="rep">${S.replies.length ? "Another reply?" : "Did the client reply?"}</label></h2><textarea id="rep" spellcheck="false" aria-describedby="repErr" placeholder="Paste the reply here"></textarea><p class="err" id="repErr" role="alert" hidden></p><div class="acts"><button type="submit" class="btn prog"><span class="fill"></span><span class="lab">Add the reply</span></button>${s && !S.replies.length ? '<button type="button" class="link" data-sample-reply>Use a sample reply</button>' : ""}<button type="button" class="link" data-new>Start a new message</button></div></form>`;
  drawNext(); lines();
}
const spell = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0]), names = (l) => [...new Set(l.map(called))];
/* What the newest reply did to the brief */
function moved() {
  if (!S.replies.length) return []; const old = after(S.replies.length - 1).items, about = (x) => x.kind || x.id;
  return B.items.flatMap((x) => { const y = old.find((o) => o.id === x.id) || old.find((o) => about(o) === about(x) && o.s === "no"); return y && y.val + y.s === x.val + x.s ? [] : [{ ...x, from: y }]; });
}
const answers = (q, x) => q.id === x.id || q.id === x.slot || (q.id === "commercial" && ["budget", "revisions", "signoff"].includes(x.id));
/* The next step, right where the person is: every open detail with the question to ask, and one button to copy them. */
function drawNext() {
  const box = $("#next"); if (!box) return;
  const qs = list.now(), open = B.items.filter((x) => x.s !== "yes"), no = open.filter((x) => x.s === "no").length, some = open.length - no, n = qs.length, count = `${n} ${n === 1 ? "question" : "questions"}`, replied = S.replies.length > 0;
  const did = moved(), stuck = names(open), clear = names(did.filter((x) => x.s === "yes")).filter((x) => !stuck.includes(x)), used = new Set();
  const asks = (x) => { const q = qs.find((y) => !used.has(y.id) && answers(y, x) && y.id !== "commercial"); if (q) { used.add(q.id); return q.q; } return x.s === "no" ? x.ask || ASK[x.kind || x.id] : `You said “${(x.quote || x.val).replace(/[.!?]+$/, "")}”. ${toClient(x, isWebsite(B.texts))}`; };
  const rows = replied ? open.map((x) => `<li><b>${x.name}</b>${st(x.s)}<span>${esc(asks(x))}</span></li>`).join("") : "", left = open.some((x) => !qs.some((q) => answers(q, x)));
  box.innerHTML = `<h2 id="nexth" tabindex="-1">${!open.length ? "Everything is clear." : !replied ? "Next, ask your client." : [no && `${no} still missing`, some && `${some} ${no ? "" : "still "}unclear`].filter(Boolean).join(", ") + "."}</h2>
    <p>${replied ? (clear.length ? `The last reply cleared up ${esc(spell(clear))}. ` : "The last reply did not clear up anything. ") + (open.length ? "Ask your client for these:" : "You can price this now.") : open.length ? `${n ? `${count} ${n === 1 ? "is" : "are"} ready for what is unclear or missing. ` : ""}When your client answers, paste the reply below.` : "You can price this now."}</p>
    ${rows ? `<ul class="todo">${rows}</ul>` : ""}<div class="acts">${open.length && n ? `<button type="button" class="btn" data-copy-next><span class="lab">Copy ${count}</span></button><button type="button" class="btn plain" data-to="questions"><span class="lab">Edit or send</span></button>` : ""}<button type="button" class="${open.length && n ? "link" : "btn"}" data-to="brief">${open.length && n ? "See the brief" : '<span class="lab">See the brief</span>'}</button></div>
    ${replied && n && left ? '<p class="hint">Copying takes the most important questions, five at most. The others move up once these are answered.</p>' : ""}`;
}
const where = (src) => (src ? (S.replies.length > 1 ? `reply ${src}` : "the reply") : "the message");
function row(x) {
  const was = x.was && !x.mine, can = x.source !== undefined && x.quote && !x.mine;
  return `<li class="item" data-id="${x.id}"><h3>${x.name}</h3><div>${editing === x.id
    ? `<form novalidate><input aria-label="${x.name}" maxlength="300" value="${x.val === TBC ? "" : esc(x.val)}" placeholder="Type what the client agreed"><button type="submit" class="btn"><span class="lab">Save</span></button><button type="button" class="btn plain" data-act="cancel"><span class="lab">Cancel</span></button><p class="err" role="alert" hidden></p></form>`
    : `<p class="val">${esc(x.val)}</p>`}${was ? `<p>Changed by ${where(x.by ?? x.source)}. It was <s>${esc(x.was.val)}</s></p>` : ""}${can ? [x, ...(x.more || [])].map((p) => `<p class="said hang">“${esc(p.quote)}”</p>`).join("") : ""}<p class="why">${esc(x.why)}${x.note ? " " + esc(x.note) : ""}</p>
    <div class="tools">${editing === x.id ? "" : `<button type="button" class="link" data-act="edit">Edit<span class="sr"> ${x.name}</span></button>`}${x.mine ? '<button type="button" class="link" data-act="undo">Undo my edit</button>' : ""}${was ? '<button type="button" class="link" data-act="first">Use the earlier answer</button>' : ""}${x.swapped ? '<button type="button" class="link" data-act="undo">Use the reply</button>' : ""}${x.clash && !x.mine ? '<button type="button" class="link" data-act="keep">Keep the first</button>' : ""}${x.clash ? '<button type="button" class="link" data-act="take">Use the newer answer</button>' : ""}${can ? `<button type="button" class="link" data-act="show">Show in ${where(x.source)}</button>` : ""}</div></div>${st(x.s)}</li>`;
}
function drawItems() {
  const q = query.trim().toLowerCase(), hits = B.items.filter((x) => (filter === "all" || x.s === filter) && (!q || [x.name, x.val, x.quote, WORD[x.s]].join(" ").toLowerCase().includes(q)));
  $("#items").innerHTML = hits.map(row).join(""); $("#none").hidden = hits.length > 0;
  $("#none").textContent = q ? `Nothing matches “${query.trim()}”.` : filter === "maybe" ? "Nothing is unclear." : filter === "no" ? "Nothing is missing." : "Nothing is confirmed yet.";
}
const safe = () => B.items.filter((x) => x.s === "yes").flatMap((x) => (x.id === "features" && !x.mine ? x.val.split("; ") : [x.val]).map((v) => `${x.name}: ${v}`));
function drawBrief() {
  const box = $("#toolCounts"); if ($(".counts", box)) rollCounts(box, B.counts); else box.innerHTML = counts(B.counts);
  if (document.activeElement !== $("#title")) $("#title").value = name(); drawItems();
  const list = safe(); $("#checks").innerHTML = list.length ? list.map((t) => { const on = S.ticks.includes(t); return `<li><button type="button" role="checkbox" aria-checked="${on}" data-tick="${esc(t)}">${on ? M.TICK.replace('"tick"', '"tick on"') : M.TICK}<span>${esc(t)}</span></button></li>`; }).join("") : "<li>Nothing yet. Send your questions first.</li>";
  const c = B.contacts.filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i); $("#reach").hidden = !c.length;
  $("#reach").innerHTML = "<h2>Contact details in the message</h2>" + c.map((x) => `<a href="${x.type === "email" ? "mailto:" + esc(x.text) : "tel:" + x.text.replace(/[^\d+]/g, "")}">${esc(x.text)}</a>`).join("");
  $("#heart").setAttribute("aria-pressed", saved().some((x) => x.id === S.id)); $(".heart-label").textContent = saved().some((x) => x.id === S.id) ? "Saved" : "Save";
}
const list = questionList($("#pad"), store, () => (B ? B.questions : []), () => { if (S) { links(); keep(); heads(); drawNext(); } });
function links() { const t = out(list ? list.text() : ""); $("#viaMail").href = `mailto:?subject=${encodeURIComponent("Questions about your project")}&body=${encodeURIComponent(t)}`; $("#viaWa").href = "https://wa.me/?text=" + encodeURIComponent(t); }
function heads() {
  const n = list ? list.now().length : 0, c = B?.counts;
  const [h, p] = !S ? ["Check a client’s message.", useAI() ? "Paste it below. AI reads it, then every quote is checked." : "Paste it below. The text stays in your browser."] : view === "brief" ? ["The brief so far.", "Edit any line. Your wording always wins."] : view === "questions" ? [`${n} ${n === 1 ? "question" : "questions"} to send.`, "“Ask first” marks the answers you need before you price it."] : [`${c.yes} of ${c.yes + c.maybe + c.no} details are clear.`, c.maybe ? "The circled words need an answer from your client." : c.no ? "Nothing is unclear. Ask your client for what is missing." : "Nothing is left to ask. You can price this now."];
  $("#toolh").textContent = h; $("#tooll").textContent = p; document.title = (S ? { message: "Message", brief: "Brief", questions: "Questions" }[view] + ": " + name() : "Check a client message") + " | BriefReady";
}
function draw() { if (S) { drawBrief(); list.draw(); links(); } drawMessage(); show(view); keep(); }
/* The bar would cover the buttons under a message being edited. */
const dock = () => { $("#dock").hidden = !S || (editingMsg && view === "message"); };

function show(v, move) {
  view = S && VIEWS.includes(v) ? v : "message"; VIEWS.forEach((x) => { $("#view-" + x).hidden = x !== view; }); heads(); dock(); press($(`[data-view=${view}]`)); settle(); if (view === "message") lines();
  if (move) scrollTo({ top: Math.min(scrollY, $(".tool .d-head").offsetTop), behavior: "instant" });
}
const go = (v) => { if (location.hash.slice(1) !== v) history.pushState(null, "", "#" + v); show(v, true); };
["popstate", "hashchange"].forEach((e) => addEventListener(e, () => { const h = location.hash.slice(1); if (!h || VIEWS.includes(h)) show(h, true); }));
$$("[data-view]").forEach((b) => b.addEventListener("click", () => go(b.dataset.view)));

/* ---------- Checking ---------- */
const problem = (field, box, msg) => { box.textContent = msg; box.hidden = !msg; field.setAttribute("aria-invalid", !!msg); if (msg) field.focus(); return !!msg; };
const wrong = (t) => (!t ? "Paste your client’s message first." : t.length > MAX ? `That is ${t.length.toLocaleString("en")} characters. Cut it to ${MAX.toLocaleString("en")} or fewer.` : t.split(/\s+/).length < 3 ? "That is too short to check. Paste the whole message." : "");
const tally = () => `${B.counts.yes} confirmed, ${B.counts.maybe} unclear, ${B.counts.no} missing.`;
/* Work that is not saved yet is put with the saved briefs before something else takes its place. False means the browser blocked it. */
function park() { if (!S || S.sample || saved().some((x) => x.id === S.id)) return true; const ok = write(SAVED, [{ ...snap(), title: name() }, ...saved()]); if (ok) M.toast("Your last brief is saved at the bottom of the page."); return ok; }
function open(x, say) { use(x); draw(); drawCards(); $("#view-message").focus({ preventScroll: true }); scrollTo({ top: 0, behavior: "instant" }); M.handoff($("#letterBox"), 500).then(lines); if (say) M.toast(say); }
const NOTHING = "There are no project details in that. Paste the part about the work.";
$("#paste").addEventListener("submit", (e) => {
  e.preventDefault(); const f = $("#msg"), box = $("#msgErr"), text = f.value.trim(), ai = useAI(), was = S, again = editingMsg && S, nothing = () => (build(text).runs[0].found ? "" : NOTHING);
  if ($("#go").classList.contains("busy") || problem(f, box, wrong(text) || (ai ? "" : nothing()))) return;
  f.readOnly = true; if (ai) M.toast("Reading the message. This can take a few seconds.");
  M.progress($("#go"), 1100, (got) => {
    f.readOnly = false; if (S !== was || (again && !editingMsg)) return; /* they opened something else while waiting */
    const failed = got?.error;
    if (problem(f, box, ai && !failed && foundAny(got) ? "" : nothing())) return;
    const old = again ? snap() : null, s = SAMPLES.find((x) => x.text === text); editingMsg = false; if (old?.sample && !s) old.title = ""; if (!old) { store.order = []; store.gone = []; store.text = {}; }
    if (old) old.edits = ai && !failed ? carry(old.edits) : toRules(old.edits);
    go("message"); open({ ...(old || {}), msg: text, sample: s ? s.id : "", ai: ai && !failed ? got : null });
    M.toast(failed ? `${failed} Our own model checked it instead.` : "Checked. " + tally(), !failed);
  }, ai ? readAI([text, ...(again ? S.replies : [])]).catch((x) => ({ error: x.message })) : null);
});
$("#msg").addEventListener("input", () => { if (!$("#msgErr").hidden) problem($("#msg"), $("#msgErr"), ""); });
const load = (id) => { const s = SAMPLES.find((x) => x.id === id); if (!s) return; park(); go("message"); open({ msg: s.text, title: s.name, sample: s.id }, "Sample opened."); };
$("#sampleMenu").innerHTML = SAMPLES.map((s) => `<button type="button" data-id="${s.id}">${s.name}</button>`).join("");
$("#sampleMenu").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (!b) return; M.closeMenu($("#sampleMenu")); $("#msg").value = SAMPLES.find((s) => s.id === b.dataset.id).text; problem($("#msg"), $("#msgErr"), ""); $("#go").focus(); });

$("#view-message").addEventListener("click", (e) => {
  if (e.target.closest("[data-edit-msg]") && !$("#below .busy")) { const f = $("#paste"); editingMsg = true; $("#msg").value = S.msg; f.hidden = $("#keepMsg").hidden = false; $("#letterBox").hidden = $("#below").hidden = true; $("#msg").focus(); dock(); lines(); }
  const d = e.target.closest("[data-drop]"); if (d && !$("#below .busy")) dropReply(+d.dataset.drop);
  const to = e.target.closest("[data-to]"), copy = e.target.closest("[data-copy-next]"); if (to) go(to.dataset.to); if (copy) M.copied(copy, out(list.text()), "Copied");
  if (e.target.closest("[data-sample-reply]")) { $("#rep").value = SAMPLES.find((x) => x.id === S.sample).reply; $("#reply").requestSubmit(); }
});
/* Later replies were read with this one in mind, so the AI reads them again. */
async function dropReply(n) {
  const was = S, had = S.replies, left = had.filter((_, i) => i !== n); if (S.ai && n < left.length) M.toast("Reading the later replies again.");
  if (S.ai) { const kept = S.ai.slice(0, n + 1); let got; try { got = await readAI([S.msg, ...left], S.edits, kept); } catch (x) { return M.toast(`${x.message} The reply is still there.`, false); } if (S !== was || S.replies !== had) return; S.ai = got; S.edits = carry(S.edits, kept.at(-1)); }
  S.replies = left; refresh(); draw(); M.toast("Reply removed. " + tally()); $("#rep").focus();
}
$("#below").addEventListener("submit", (e) => {
  e.preventDefault(); const f = $("#rep"), btn = $(".prog", e.target), text = f.value.trim(), was = S, had = S.replies, bad = !text ? "Paste the reply first." : text.length > MAX ? wrong(text) : ""; if (btn.classList.contains("busy") || problem(f, $("#repErr"), bad)) return;
  f.readOnly = true; if (S.ai) M.toast("Reading the reply. This can take a few seconds.");
  M.progress(btn, 900, (got) => {
    f.readOnly = false; if (S !== was || S.replies !== had) return;
    if (got?.error) { $("#rep").value = text; problem($("#rep"), $("#repErr"), `${got.error} Nothing was changed.`); return; }
    S.replies = [...had, text]; if (got) S.ai = got; refresh(); draw(); const n = moved().length;
    const say = got?.at(-1).here ? "The AI was not available, so our own model read this reply. " : "Reply added. "; M.toast(n ? `${say}${n} ${n === 1 ? "detail" : "details"} changed.` : `${say}It changed nothing in the brief.`); $("#nexth").focus({ preventScroll: true }); $("#below article:last-of-type").scrollIntoView({ block: "start", behavior: M.calm() ? "instant" : "smooth" });
  }, S.ai ? readAI([S.msg, ...had, text], S.edits, S.ai).catch((x) => ({ error: x.message })) : null);
});

/* AI on or off. Off means the text never leaves the browser. */
const paintAI = (on) => { $("#ai").setAttribute("aria-checked", on); $("#aiHint").textContent = on ? "Your message goes to Google’s Gemini, without its emails and phone numbers. Google may use it to improve its products, so switch this off for private messages." : "Our own small model checks it in your browser. Nothing is sent."; };
$("#ai").addEventListener("click", () => { const on = !useAI(); paintAI(on); write(AI, on); heads(); });

$("#keepMsg").addEventListener("click", () => { editingMsg = false; problem($("#keepMsg"), $("#msgErr"), ""); drawMessage(); dock(); settle(); $("[data-edit-msg]").focus(); });

/* ---------- Brief ---------- */
const mine = (x, val) => (x.slot ? { val, slot: x.slot, saw: x.latest ?? null } : { val });
$("#title").addEventListener("input", (e) => { S.title = e.target.value.trim(); keep(); heads(); });
$("#items").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return; const id = b.closest(".item").dataset.id, x = B.items.find((y) => y.id === id), a = b.dataset.act;
  if (a === "show") { go("message"); const box = $(`[data-src="${x.source}"]`), hit = $$("[data-at]", box).filter((n) => +n.dataset.at >= x.start && +n.dataset.at < x.end); hit[0]?.scrollIntoView({ block: "center", behavior: M.calm() ? "instant" : "smooth" }); hit.forEach((n) => { n.classList.remove("flash"); n.offsetWidth; n.classList.add("flash"); }); return; }
  if (a === "edit") { editing = id; drawItems(); const f = $("#items form input"); f.focus(); f.select(); return; }
  if (a === "cancel") editing = ""; if (a === "undo") delete S.edits[id]; if (a === "first") S.edits[id] = x.slot ? mine(x, x.was.val) : { first: true }; if (a === "keep") S.edits[id] = mine(x, x.val); if (a === "take") S.edits[id] = mine(x, x.clash);
  refresh(); draw(); if (a !== "cancel") M.toast({ first: "Using the earlier answer.", keep: "Keeping the first answer.", take: "Using the newer answer." }[a] || "Back to the client’s words."); $(`.item[data-id=${id}] [data-act=edit]`)?.focus();
});
$("#items").addEventListener("submit", (e) => { e.preventDefault(); const f = $("input", e.target), id = e.target.closest(".item").dataset.id, v = f.value.trim(); if (problem(f, $(".err", e.target), v ? "" : "Type a value, or press Cancel.")) return; S.edits[id] = mine(B.items.find((x) => x.id === id), v); editing = ""; refresh(); draw(); M.toast("Saved. This line is now confirmed."); $(`.item[data-id=${id}] [data-act=edit]`)?.focus(); });
$("#items").addEventListener("keydown", (e) => { if (e.key === "Escape" && editing) $("[data-act=cancel]").click(); });
$$("[data-filter]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.filter; press(b); drawItems(); }));
const finder = $("#finder"), find = $("#findIn"), openFind = (on) => { finder.classList.toggle("open", on); find.tabIndex = on ? 0 : -1; $("#findBtn").setAttribute("aria-expanded", on); if (on) find.focus(); else { find.value = query = ""; drawItems(); } };
$("#findBtn").addEventListener("click", () => openFind(!finder.classList.contains("open"))); find.addEventListener("input", () => { query = find.value; drawItems(); });
find.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); openFind(false); $("#findBtn").focus(); } });
$("#checks").addEventListener("click", (e) => { const b = e.target.closest("[data-tick]"); if (!b) return; const t = b.dataset.tick, on = !S.ticks.includes(t); S.ticks = on ? [...S.ticks, t] : S.ticks.filter((x) => x !== t); b.setAttribute("aria-checked", on); $(".tick", b).classList.toggle("on", on); keep(); });

const asText = () => `${name()}\n\n` + B.items.map((x) => `${x.name}: ${x.val} (${WORD[x.s]})`).join("\n") + (list.now().length ? "\n\nQuestions for the client\n" + list.now().map((q, i) => `${i + 1}. ${q.q}`).join("\n") : "");
const asMd = () => `# ${name()}\n\n| Detail | Value | Status |\n| --- | --- | --- |\n` + B.items.map((x) => `| ${x.name} | ${x.val.replace(/\|/g, "\\|").replace(/\s+/g, " ")} | ${WORD[x.s]} |`).join("\n") + (list.now().length ? "\n\n## Questions for the client\n\n" + list.now().map((q, i) => `${i + 1}. ${q.q}`).join("\n") : "") + "\n";
$("#copyB").addEventListener("click", (e) => M.copied(e.currentTarget, out(asText()), "Copied"));
$("#moreMenu").addEventListener("click", (e) => { const a = e.target.closest("[data-do]")?.dataset.do; if (!a) return; M.closeMenu($("#moreMenu"), true);
  if (a === "print") return print(); if (a === "md") return M.copied($("[data-menu=moreMenu]"), out(asMd()), "Copied");
  const l = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([out(asText())], { type: "text/plain" })), download: (out(name()).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "brief") + ".txt" }); l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 2000); M.toast("Text file downloaded."); });
$("#hide").addEventListener("click", (e) => { const b = e.currentTarget, on = !hiding(); b.setAttribute("aria-checked", on); links(); M.toast(on ? "Emails and phone numbers stay hidden in copies." : "Copies now include emails and phone numbers."); });
$("#copyQ").addEventListener("click", (e) => M.copied(e.currentTarget, out(list.text()), "Copied"));
$("#sendMenu").addEventListener("click", () => M.closeMenu($("#sendMenu")));
$(".heart-art").innerHTML = M.heartArt();
$("#heart").addEventListener("click", () => { const had = saved().some((x) => x.id === S.id), ok = write(SAVED, had ? saved().filter((x) => x.id !== S.id) : [{ ...snap(), title: name() }, ...saved()]);
  if (!ok) return M.toast("Your browser blocked saving. Copy the brief instead.", false); drawBrief(); drawCards(); M.toast(had ? "Removed from saved briefs." : "Saved on this device."); });
const startOver = (say) => { S = B = null; $("#msg").value = ""; problem($("#msg"), $("#msgErr"), ""); editingMsg = false; history.replaceState(null, "", location.pathname); draw(); drawCards(); scrollTo({ top: 0, behavior: "instant" }); $("#msg").focus({ preventScroll: true }); if (say) M.toast(say); };
const CLEARED = "Cleared. Paste the next message.";
M.hold($("#clear"), () => startOver(CLEARED));
/* A screen reader sends a click with no press to hold, so it gets a plain question instead. */
$("#clear").addEventListener("click", (e) => { if (e.detail) $("#clear").title = "Keep holding for one second"; else if (confirm("Clear this message and its brief?")) startOver(CLEARED); });
/* A new message keeps the old brief. The page's own "Check a message" links do the same, since they would only reload the old one. */
document.addEventListener("click", (e) => {
  const b = e.target.closest('[data-new], a[href="/check/"]'); if (!b || !S || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); M.closeMenu($("#navMenu"));
  if ($("#view-message .busy")) return M.toast("One moment. The last text is still being read.");
  if (park() || confirm("Your browser blocked saving, so this brief will be lost. Start a new message?")) startOver();
});

/* ---------- Saved briefs and samples ---------- */
function drawCards() {
  const old = $("#cards"), ul = old.cloneNode(false), mine = saved(); old.replaceWith(ul);
  ul.innerHTML = mine.map((x) => `<li><article class="a-card"><h3>${esc(x.title || "Untitled brief")}</h3><p>${esc(x.msg)}</p><div class="acts"><button type="button" class="btn" data-open="${esc(x.id)}"><span class="lab">Open</span></button><button type="button" class="btn plain" data-kill="${esc(x.id)}"><span class="lab">Delete</span></button></div></article></li>`).join("")
    + SAMPLES.map((s) => `<li><article class="a-card"><h3>${s.name}</h3><p>${esc(s.text)}</p><div class="acts"><button type="button" class="btn" data-load="${s.id}"><span class="lab">Try this sample</span></button></div></article></li>`).join("");
  $("#starth").textContent = mine.length ? "Your saved briefs, then samples" : "Or start from one of these";
  const n = ul.children.length, say = (i) => { $("#stepNow").textContent = `${i + 1} of ${n}`; $$("[data-step]").forEach((b) => { b.disabled = +b.dataset.step < 0 ? i === 0 : i === n - 1; }); }, at = mine.length ? 0 : 1; car = M.depth(ul, at, say); say(at);
  ul.addEventListener("click", (e) => { const o = e.target.closest("[data-open]"), k = e.target.closest("[data-kill]"), l = e.target.closest("[data-load]");
    if (l) load(l.dataset.load); if (o) { const x = saved().find((y) => y.id === o.dataset.open); if (x) { if (S?.id !== x.id) park(); go("message"); open(x, "Opened."); } }
    if (k) { write(SAVED, saved().filter((y) => y.id !== k.dataset.kill)); if (S) drawBrief(); drawCards(); M.toast("Saved brief deleted."); } });
}
$$("[data-step]").forEach((b) => b.addEventListener("click", () => car.step(+b.dataset.step)));

/* ---------- Start ---------- */
paintAI(read(AI, true) !== false);
const want = new URLSearchParams(location.search).get("sample"), last = read(NOW, null);
if (last && typeof last.msg === "string" && last.msg) use(last);
view = location.hash.slice(1) || "message";
if (want) { history.replaceState(null, "", location.pathname); if (SAMPLES.some((s) => s.id === want)) load(want); else { draw(); M.toast("That sample does not exist.", false); } } else draw();
drawCards(); settle();
