/* Shared by every page: theme switch, menu, toasts, and small HTML helpers. */
import * as M from "./motion.js"; import { WORD } from "./check.js";
export const { $, $$ } = M;
const root = document.documentElement;

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const st = (s) => `<span class="st st-${s}">${WORD[s]}</span>`;
export const RING = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M58 3C30 0 3 7 3 21c0 12 24 17 50 16 27-1 45-8 44-19C96 7 70 2 40 5"/></svg>';
const GRIP = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="7" cy="4.5" r="1.6"/><circle cx="13" cy="4.5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15.5" r="1.6"/><circle cx="13" cy="15.5" r="1.6"/></svg>';
export const CROSS = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>';

export const brief = (items, show = (x) => esc(x.val)) => `<dl class="brief">${items.map((x) => `<div><dt>${x.name}</dt><dd>${show(x)}</dd><dd class="brief-st">${st(x.s)}</dd></div>`).join("")}</dl>`;
export const counts = (c) => `<div class="counts" role="group" aria-label="Details so far">${["yes", "maybe", "no"].map((s) => `<p><span class="big" data-count="${s}">${M.odo(c[s])}</span>${st(s)}</p>`).join("")}</div>`;
export const rollCounts = (box, c) => $$("[data-count]", box).forEach((n) => { const o = $(".odo", n); if ($("[data-odo-sr]", o).textContent !== String(c[n.dataset.count])) M.roll(o, c[n.dataset.count]); });
export const questionRows = (qs) => qs.map((x) => { const t = esc(x.q);
  return `<li class="row" data-id="${x.id}"><div class="row-clip"><div class="row-act"><button type="button" tabindex="-1" aria-hidden="true">Delete</button></div><div class="row-in"><button type="button" class="grip" aria-label="Move: ${t}. Use the up and down arrow keys.">${GRIP}</button><div class="row-text"><b contenteditable="plaintext-only" role="textbox" aria-label="Edit question" spellcheck="false">${t}</b><span class="row-why">${x.first ? "Ask first. " : ""}${esc(x.why)}</span></div><button type="button" class="x" aria-label="Delete: ${t}">${CROSS}</button></div></div></li>`; }).join("");

/* One list of questions: drag, swipe, edit, delete, bring back. `store` keeps the order, the wording and what was removed. */
export function questionList(box, store, source, changed = () => {}) {
  const ol = $(".rows", box), empty = $(".rows-empty", box), back = $("[data-back]", box);
  const now = () => { const qs = source().filter((q) => !store.gone.includes(q.id)).map((q) => ({ ...q, q: store.text[q.id] || q.q })); return qs.sort((a, b) => { const i = store.order.indexOf(a.id), j = store.order.indexOf(b.id); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); }); };
  const state = () => { const n = now().length; empty.hidden = n > 0; empty.textContent = store.gone.length ? "You deleted every question." : "Nothing left to ask. You can quote on this."; back.hidden = !store.gone.some((id) => source().some((q) => q.id === id)); $$("[data-needs-q]", box).forEach((b) => { b.disabled = !n; }); changed(n); };
  const draw = () => { ol.innerHTML = questionRows(now()); state(); };
  M.list(ol, { onOrder: (o) => { store.order = o; state(); }, onRemove: (id) => { store.gone.push(id); state(); M.toast("Question deleted."); } });
  ol.addEventListener("input", (e) => { const t = e.target.textContent.trim(); if (t) store.text[e.target.closest(".row").dataset.id] = t; changed(now().length); });
  ol.addEventListener("focusout", (e) => { if (e.target.isContentEditable && !e.target.textContent.trim()) draw(); });
  ol.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.isContentEditable) { e.preventDefault(); e.target.blur(); } });
  back.addEventListener("click", () => { store.gone = []; store.text = {}; store.order = []; draw(); M.toast("All the questions are back."); });
  draw(); return { draw, now, text: () => "Thanks for the message. A few quick questions before I can give you a price:\n\n" + now().map((q, i) => `${i + 1}. ${q.q}`).join("\n") };
}

/* Pencil lines from each margin note to the words it is about */
export function leads(desk) {
  const svg = $(".d-leads", desk), letter = $(".d-letter", desk); if (!svg || !letter) return;
  const wide = innerWidth >= 1140, papers = [letter, ...$$("article.reply", desk)], last = { left: -99, right: -99 }; desk.classList.toggle("wide", wide); svg.innerHTML = desk.style.minHeight = "";
  papers.forEach((p) => { p.style.marginBottom = ""; $$(".d-note", p).forEach((n) => { n.style.top = ""; }); }); if (!wide) return;
  papers.forEach((p, i) => { pencil(desk, svg, p, last); const over = Math.max(last.left, last.right) - (p.getBoundingClientRect().bottom - desk.getBoundingClientRect().top); if (i && papers[i + 1] && over > 0) p.style.marginBottom = over + "px"; });
  desk.style.minHeight = Math.max(last.left, last.right) + 60 + "px";
  const o = desk.getBoundingClientRect(); svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
}
/* `last` is how far down each margin is already used, so notes on one sheet never land on notes of the next. */
function pencil(desk, svg, letter, last) {
  const notes = $$(".d-note", letter), o = desk.getBoundingClientRect(), L = letter.getBoundingClientRect();
  const spots = notes.map((n) => ({ n, rects: $(`[data-w~="${n.dataset.n}"]:is(.ring,.loose,.under)`, letter)?.getClientRects() || $(`[data-w~="${n.dataset.n}"]`, letter)?.getClientRects() || [] })).filter((x) => x.rects.length);
  spots.forEach((x) => { if (x.n.dataset.auto === undefined) return; const r = x.rects[0], right = r.left + r.width / 2 > L.left + L.width / 2; x.n.classList.toggle("right", right); x.n.classList.toggle("left", !right); });
  /* Notes about words on one line go half to each side. The outer word comes first, and lines to inner words run lower, so none looks like it points at another word. */
  spots.sort((a, b) => a.rects[0].top - b.rects[0].top); const rows = []; spots.forEach((x) => { const r = rows.at(-1); r && x.rects[0].top - r[0].rects[0].top < 14 ? r.push(x) : rows.push([x]); });
  const order = rows.flatMap((r) => { if (r.length < 2 || r.some((x) => x.n.dataset.auto === undefined)) return r; r.sort((a, b) => a.rects[0].left - b.rects[0].left); const half = Math.ceil(r.length / 2);
    r.forEach((x, i) => { x.n.classList.toggle("left", i < half); x.n.classList.toggle("right", i >= half); x.dip = 8 * (i < half ? i : r.length - 1 - i); }); return [...r.slice(0, half), ...r.slice(half).reverse()]; });
  order.forEach(({ n, rects, dip = 0 }) => {
    const right = n.classList.contains("right"), side = right ? "right" : "left", w = rects[right ? 0 : rects.length - 1];
    const y = Math.max(w.bottom - o.top - n.offsetHeight / 2, last[side] + 22); last[side] = y + n.offsetHeight; n.style.top = y - (L.top - o.top) + "px";
    const r = n.getBoundingClientRect(), x1 = (right ? r.left - 10 : r.right + 10) - o.left, y1 = r.top + r.height / 2 - o.top, edge = (right ? L.right : L.left) - o.left, x2 = (right ? w.right + 6 : w.left - 6) - o.left, y2 = w.bottom - o.top + 1;
    svg.insertAdjacentHTML("beforeend", `<path pathLength="1" class="${n.classList.contains("good") ? "good" : ""}" d="M${x1} ${y1}C${edge} ${y1} ${edge + (right ? 14 : -14)} ${y2 + 3 + dip} ${edge + (right ? -26 : 26)} ${y2 + 2 + dip}${dip ? `L${x2 + (right ? 16 : -16)} ${y2 + 2 + dip}Q${x2 + (right ? 4 : -4)} ${y2 + 2 + dip} ${x2} ${y2 - 4}` : `S${(x2 + edge) / 2} ${y2 + 3} ${x2} ${y2 - 4}`}"/>`);
  });
}
export function watchLeads(desk) { const run = () => leads(desk); new ResizeObserver(run).observe(desk); document.fonts.ready.then(run); addEventListener("resize", run); return run; }

export const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/* ---------- On every page ---------- */
M.wireToasts();
const knob = $("#mode");
const paint = () => { const dark = root.dataset.mode === "dark"; knob?.setAttribute("aria-checked", dark); $('meta[name="theme-color"]')?.setAttribute("content", dark ? "#20130f" : "#fdeae3"); };
knob?.addEventListener("click", () => M.ink(knob, () => { root.dataset.mode = root.dataset.mode === "dark" ? "light" : "dark"; try { localStorage.setItem("br-mode", root.dataset.mode); } catch {} paint(); }));
paint();
$$("[data-year]").forEach((n) => { n.textContent = new Date().getFullYear(); });
$$("[data-mag]").forEach(M.magnetic);
export const settle = () => $$(".glide").forEach((g) => M.glide(g, true));
addEventListener("resize", settle); document.fonts.ready.then(settle);
export const press = (b) => { $$("[aria-pressed]", b.parentElement).forEach((x) => x.setAttribute("aria-pressed", x === b)); M.glide(b.closest(".glide")); };
