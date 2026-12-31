import * as M from "./motion.js"; import { build, SAMPLES } from "./check.js";
import { $, $$, esc, st, brief, counts, rollCounts, questionList, watchLeads, press, settle } from "./ui.js";

const S = SAMPLES[0]; let replied = false;
const now = () => build(S.text, replied ? [S.reply] : []);
const first = build(S.text);

/* The letter */
watchLeads($("#desk"));

/* The stage */
const sheet = $("#aSheet");
const mark = (t) => { const v = first.items.flatMap((x) => x.vague || []).filter((x, i, a) => a.findIndex((y) => y.start === x.start) === i).sort((a, b) => a.start - b.start); let o = "", at = 0; v.forEach((x) => { o += esc(t.slice(at, x.start)) + `<span class="hl">${esc(x.text)}</span>`; at = x.end; }); return o + esc(t.slice(at)); };
const show = (k) => { sheet.innerHTML = (k === "message" ? `<h3>Sample message</h3><blockquote class="hang a-msg">“${mark(S.text)}”</blockquote>`
  : k === "questions" ? `<h3>Questions to send</h3><ol class="a-qs">${first.questions.map((q) => `<li>${esc(q.q)}</li>`).join("")}</ol>` : `<h3>${S.name}</h3>${brief(first.items)}`) + '<i class="sheen" aria-hidden="true"></i>'; };
show("brief"); M.fit($(".a-h1"));
$$("[data-sheet]").forEach((b) => b.addEventListener("click", () => { press(b); show(b.dataset.sheet); }));
const stage = $(".stage"), tilt = $(".a-tilt");
new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); $$(".a-h1 .w").forEach((w) => M.scramble(w, 850)); }, { threshold: .3 }).observe(stage);
if (matchMedia("(hover:hover)").matches && !M.calm()) stage.addEventListener("pointermove", (e) => { const r = stage.getBoundingClientRect(); tilt.style.setProperty("--ry", (((e.clientX - r.left) / r.width - .5) * 9).toFixed(2) + "deg"); tilt.style.setProperty("--rx", ((.5 - (e.clientY - r.top) / r.height) * 7).toFixed(2) + "deg"); });

/* Point at a detail */
$("#index").innerHTML = first.items.map((x, i) => `<li class="${i ? "" : "on"}"><button type="button" aria-expanded="${!i}"><span>${x.name}</span>${st(x.s)}</button><div class="a-say">${x.quote ? `<blockquote class="hang">“${esc(x.quote)}”</blockquote><p class="code">Characters ${x.start} to ${x.end} of the message</p>` : "<blockquote>Nothing to quote yet.</blockquote>"}<p>${esc(x.why)}</p></div></li>`).join("");
const rows = $$("#index li"), pick = (li) => rows.forEach((x) => { x.classList.toggle("on", x === li); $("button", x).setAttribute("aria-expanded", x === li); });
rows.forEach((li) => { $("button", li).addEventListener("click", () => pick(li)); $("button", li).addEventListener("focus", () => pick(li)); li.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pick(li); }); });

/* Maybe is not a yes */
const hedge = $("#hedge"), says = (on) => { $("#hedgeOut").innerHTML = on ? `<b>Instagram ads</b>${st("maybe")}<span>They said maybe, so it becomes a question.</span>` : `<b>Instagram ads</b>${st("yes")}<span>The quote is real, but the client never agreed to this.</span>`; };
says(true); hedge.addEventListener("click", () => { const on = hedge.getAttribute("aria-checked") !== "true"; hedge.setAttribute("aria-checked", on); says(on); });

/* The reply */
const add = $("#addReply"), clean = $("#clean");
$("#slipText").textContent = S.reply; $("#homeCounts").innerHTML = counts(first.counts);
const drawBrief = () => { $("#cleanBrief").innerHTML = brief(now().items, (x) => (x.was ? `<s>${esc(x.was.val)}</s> <span class="pencil">${esc(x.val)}</span>` : x.source ? `<span class="pencil">${esc(x.val)}</span>` : esc(x.val))); };
drawBrief();
const list = questionList($("#pad"), { order: [], gone: [], text: {} }, () => now().questions);
const flip = () => M.progress(add, 1100, () => { replied = !replied; drawBrief(); rollCounts($("#homeCounts"), now().counts); list.draw(); $(".lab", add).textContent = replied ? "Remove the reply" : "Add the reply"; $("#dragHint").hidden = replied || !drag;
  if (!M.calm()) $$("#cleanBrief .pencil").forEach((n, i) => n.animate([{ opacity: 0, transform: "translateY(8px) rotate(-1deg)" }, { opacity: 1, transform: "rotate(-1deg)" }], { duration: 420, delay: i * 120, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
  M.toast(replied ? "Reply added. Three details changed." : "Reply removed."); });
add.addEventListener("click", flip);
const drag = matchMedia("(hover:hover) and (pointer:fine) and (min-width:941px)").matches && !M.calm();
if (drag) { const slip = $("#slip"); slip.classList.add("swing"); $("#dragHint").hidden = false;
  const over = (r) => { const c = clean.getBoundingClientRect(); return r.left + r.width / 2 > c.left; };
  slip.addEventListener("pointermove", () => clean.classList.toggle("drop", !replied && over(slip.getBoundingClientRect()) && slip.matches(":active")));
  M.swing(slip, { reach: [620, 220], drop: (r) => { clean.classList.remove("drop"); if (!replied && over(r)) flip(); } }); }
$("#copyQ").addEventListener("click", (e) => M.copied(e.currentTarget, list.text(), "Copied"));

/* Samples */
$("#cards").innerHTML = SAMPLES.map((s) => `<li><article class="a-card"><h3>${s.name}</h3><p>${esc(s.text)}</p><div class="acts"><a class="btn" href="/check/?sample=${s.id}"><span class="lab">Check this one</span></a></div></article></li>`).join("");
const steps = $$("[data-step]"), say = (i) => { $("#stepNow").textContent = `${i + 1} of ${SAMPLES.length}`; steps.forEach((b) => { b.disabled = +b.dataset.step < 0 ? i === 0 : i === SAMPLES.length - 1; }); };
const car = M.depth($("#cards"), 1, say); say(1); steps.forEach((b) => b.addEventListener("click", () => car.step(+b.dataset.step)));
settle();
