/* Small, dependency-free motion pieces. Each one works with mouse, touch and keyboard. */
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, calm() ? 0 : ms));
const TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1" transform="rotate(-90 12 12)"/><path d="M7.5 12.4l3 3 6-6.6" pathLength="1"/></svg>';

/* Frame guard: while you scroll or click, count frames. Two slow seconds in a row turn the heavy effects off. */
const root = document.documentElement; let until = 0, on = false, last = 0, sum = 0, n = 0, slow = 0;
function tick(t) {
  const gap = t - last; last = t;
  if (gap < 1000) { sum += gap; n++; }
  if (sum > 1000) { slow = (n / sum) * 1000 < 30 ? slow + 1 : 0; sum = n = 0; if (slow > 1) root.classList.add("lite"); }
  if (t < until && !root.classList.contains("lite")) requestAnimationFrame(tick); else on = false;
}
const wake = () => { until = performance.now() + 1500; if (!on && !root.classList.contains("lite")) { on = true; last = -9999; requestAnimationFrame(tick); } };
["scroll", "click"].forEach((e) => addEventListener(e, wake, { passive: true }));

/* 1 Dark mode wipe: an uneven ink edge grows out of the control you pressed */
function ink(from, change) {
  const el = root;
  if (!document.startViewTransition || calm()) return change();
  if (el.classList.contains("lite")) { document.startViewTransition(change); return; }
  const b = from.getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.16;
  const N = 48, seed = Math.random() * 6;
  const shape = (r, wob) => "polygon(" + Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    const k = 1 + wob * (Math.sin(a * 3 + seed) * .5 + Math.sin(a * 7 + seed * 2) * .3 + Math.sin(a * 13 + seed) * .16);
    return `${(x + Math.cos(a) * r * k).toFixed(1)}px ${(y + Math.sin(a) * r * k).toFixed(1)}px`;
  }).join(",") + ")";
  el.classList.add("ink");
  const t = document.startViewTransition(change);
  t.ready.then(() => el.animate(
    { clipPath: [shape(0, .3), shape(R * .3, .24), shape(R * .72, .13), shape(R * 1.05, .02)] },
    { duration: 780, easing: "cubic-bezier(.45,.05,.3,1)", pseudoElement: "::view-transition-new(root)", fill: "both" }
  )).catch(() => {});
  t.finished.finally(() => el.classList.remove("ink"));
}

/* 2 Odometer */
const odo = (n) => `<span class="odo"><span class="sr" data-odo-sr>${n}</span>` + String(n).split("").map((d) =>
  `<span class="odo-strip" aria-hidden="true" style="--n:${d}">${"0123456789".split("").map((c) => `<i>${c}</i>`).join("")}</span>`).join("") + "</span>";
function roll(el, n) {
  const strips = $$(".odo-strip", el), s = String(n).padStart(strips.length, "0");
  if (s.length !== strips.length) { el.outerHTML = odo(n); return; }
  $("[data-odo-sr]", el).textContent = n;
  strips.forEach((d, i) => { d.style.transitionDelay = i * 60 + "ms"; d.style.setProperty("--n", s[i]); });
}

/* 3 Letters scramble, then resolve. Every letter keeps its own width, so nothing jumps. */
function scramble(el, time = 900) {
  if (calm() || el.dataset.busy) return;
  const text = el.textContent.trim(), html = el.innerHTML;
  el.dataset.busy = 1;
  el.setAttribute("aria-label", text);
  el.innerHTML = text.split(/\s+/).map((w) => `<span class="scr-w" aria-hidden="true">${[...w].map((c) => `<span class="scr-c">${c}</span>`).join("")}</span>`).join(" ");
  const cs = $$(".scr-c", el), pool = "abcdeghknopqsuvxyz0123456789";
  cs.forEach((c) => { c.style.width = c.getBoundingClientRect().width + "px"; c.dataset.c = c.textContent; });
  /* A timer, not frames: it still finishes on time in a hidden tab or on a slow computer. */
  const t0 = performance.now(), timer = setInterval(() => {
    const k = (performance.now() - t0) / time;
    if (k < 1 && el.isConnected) { cs.forEach((c, i) => { c.textContent = k >= .25 + .75 * (i / cs.length) ? c.dataset.c : pool[(Math.random() * pool.length) | 0]; }); return; }
    clearInterval(timer); el.innerHTML = html; el.removeAttribute("aria-label"); delete el.dataset.busy;
  }, 45);
}

/* 4 Tab pill */
function glide(box, now) {
  const pill = $(".glide-pill", box), on = $('[aria-pressed="true"]', box);
  if (!pill) return;
  if (!on || !box.offsetWidth) { pill.style.visibility = "hidden"; return; }
  pill.style.visibility = "";
  const l = on.offsetLeft, r = box.clientWidth - on.offsetLeft - on.offsetWidth, was = parseFloat(pill.dataset.l);
  pill.classList.remove("fwd", "back", "still");
  pill.classList.add(now || Number.isNaN(was) ? "still" : l > was ? "fwd" : "back");
  pill.dataset.l = l; pill.style.setProperty("--l", l + "px"); pill.style.setProperty("--r", r + "px");
}

/* 5 Toasts */
const timers = new WeakMap();
function stack() {
  const box = $("#toasts"); let up = 0;
  $$(".toast:not(.out)", box).reverse().forEach((t, i) => {
    t.style.setProperty("--i", i); t.style.setProperty("--up", up); t.style.zIndex = 20 - i; up += t.offsetHeight + 10;
  });
  box.style.height = box.classList.contains("fan") ? up + "px" : "";
}
function drop(t) { if (!t.isConnected) return; t.classList.add("out"); stack(); setTimeout(() => t.remove(), 320); }
function arm(t, ms) { clearTimeout(timers.get(t)); timers.set(t, setTimeout(() => drop(t), ms)); }
function toast(msg, ok = true) {
  const box = $("#toasts"), t = document.createElement("div");
  t.className = "toast in"; t.innerHTML = (ok ? TICK : "") + "<span></span>"; $("span", t).textContent = msg;
  box.append(t); t.offsetHeight; stack();
  requestAnimationFrame(() => { t.classList.remove("in"); $(".tick", t)?.classList.add("on"); });
  const live = $$(".toast:not(.out)", box); if (live.length > 4) drop(live[0]);
  arm(t, 5200);
}
function wireToasts() {
  const box = $("#toasts");
  box.addEventListener("pointerover", () => { box.classList.add("fan"); stack(); $$(".toast", box).forEach((t) => clearTimeout(timers.get(t))); });
  box.addEventListener("pointerleave", () => { box.classList.remove("fan"); stack(); $$(".toast", box).forEach((t) => arm(t, 2600)); });
}

/* 6 Origin-aware menu */
function openMenu(btn, menu) {
  menu.hidden = true; menu.style.visibility = "hidden"; menu.style.translate = menu.style.top = menu.style.bottom = ""; menu.hidden = false;
  const b = btn.getBoundingClientRect(), m = { left: 0, top: 0 };
  let n = menu; const host = menu.offsetParent?.getBoundingClientRect() || m;
  m.left = host.left + n.offsetLeft; m.top = host.top + n.offsetTop;
  /* Open towards the side that has room for it. */
  const end = innerHeight - 12, up = m.top < 12 ? false : m.top + menu.offsetHeight > end ? b.top - 8 - menu.offsetHeight >= 12 : null;
  if (up !== null) { menu.style.top = up ? "auto" : "calc(100% + 8px)"; menu.style.bottom = up ? "calc(100% + 8px)" : "auto"; m.top = host.top + menu.offsetTop; }
  const over = m.left + menu.offsetWidth - (document.documentElement.clientWidth - 12); if (over > 0) { menu.style.marginRight = "0"; menu.style.translate = -over + "px"; m.left -= over; } else if (m.left < 12) { menu.style.translate = 12 - m.left + "px"; m.left = 12; }
  menu.style.setProperty("--ox", b.left + b.width / 2 - m.left + "px");
  menu.style.setProperty("--oy", b.top + b.height / 2 - m.top + "px");
  menu.hidden = true; menu.offsetHeight; menu.style.visibility = ""; menu.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  $("button,a", menu)?.focus({ preventScroll: true });
}
function closeMenu(menu, back) {
  if (!menu || menu.hidden) return;
  const btn = $(`[data-menu="${menu.id}"]`);
  menu.hidden = true; btn?.setAttribute("aria-expanded", "false"); if (back) btn?.focus();
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-menu]"), open = $$(".menu:not([hidden])");
  if (btn) { const m = document.getElementById(btn.dataset.menu); const was = !m.hidden; open.forEach((o) => closeMenu(o)); if (!was) openMenu(btn, m); return; }
  open.forEach((o) => { if (!o.contains(e.target) || e.target.closest("a,button")) closeMenu(o, o.contains(e.target) && !e.target.closest("a")); });
});
document.addEventListener("keydown", (e) => {
  const m = $(".menu:not([hidden])"); if (!m) return;
  if (e.key === "Escape") { closeMenu(m, true); return; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault(); const f = $$("button,a", m), i = f.indexOf(document.activeElement);
    f[(i + (e.key === "ArrowDown" ? 1 : -1) + f.length) % f.length].focus();
  }
});
document.addEventListener("focusin", (e) => $$(".menu:not([hidden])").forEach((m) => { if (!m.contains(e.target) && !e.target.closest("[data-menu]")) closeMenu(m); }));

/* 7 Magnetic button */
function magnetic(el) {
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches || calm()) return;
  const zone = el.parentElement; let box;
  const move = (e) => {
    box = box || el.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
    if (Math.abs(dx) > box.width / 2 + 46 || Math.abs(dy) > box.height / 2 + 46) return leave();
    el.classList.add("pull"); el.style.setProperty("--mx", dx * .22 + "px"); el.style.setProperty("--my", dy * .3 + "px");
  };
  const leave = () => { box = null; el.classList.remove("pull"); el.style.setProperty("--mx", "0px"); el.style.setProperty("--my", "0px"); };
  zone.addEventListener("pointermove", move); zone.addEventListener("pointerleave", leave);
}

/* 8 Button to progress */
async function progress(btn, ms, done, job) { /* with a job (a promise) the bar runs until the answer is in */
  if (btn.classList.contains("busy")) return;
  btn.style.setProperty("--dur", job ? "9s" : ms - 250 + "ms"); btn.classList.add("busy"); btn.setAttribute("aria-busy", "true");
  const [answer] = await Promise.all([job, wait(ms)]); btn.classList.remove("busy"); btn.removeAttribute("aria-busy"); done && done(answer);
}

/* 9 Hold to confirm */
function hold(btn, done) {
  let t;
  const go = () => { if (btn.classList.contains("on")) return; btn.classList.add("on"); t = setTimeout(() => { stop(); done(); }, 1000); };
  const stop = () => { clearTimeout(t); btn.classList.remove("on"); };
  btn.addEventListener("pointerdown", (e) => { if (e.button === 0) go(); });
  ["pointerup", "pointerleave", "pointercancel", "blur"].forEach((n) => btn.addEventListener(n, stop));
  btn.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) go(); } });
  btn.addEventListener("keyup", (e) => { e.preventDefault(); stop(); }); btn.addEventListener("contextmenu", (e) => e.preventDefault());
}

/* 10 Copy with a tick that draws itself */
async function copied(btn, text, label) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text }); ta.style.cssText = "position:fixed;opacity:0";
    document.body.append(ta); ta.select(); try { ok = document.execCommand("copy"); } catch { ok = false; } ta.remove(); btn.focus();
  }
  const lab = $(".lab", btn), was = btn.dataset.lab || (btn.dataset.lab = lab.innerHTML);
  if (!ok) { toast("Your browser blocked copying. Select the text and copy it by hand.", false); return; }
  btn.style.minWidth = btn.offsetWidth + "px"; lab.innerHTML = TICK + label; $(".tick", lab).classList.add("on");
  clearTimeout(btn._t); btn._t = setTimeout(() => { lab.innerHTML = was; }, 2200);
}

/* 11 List: drag lift, swipe, collapse */
function list(box, { onOrder, onRemove, mouseSwipe }) {
  const rows = () => $$(".row:not(.gone)", box);
  const remove = (row) => {
    if (row.classList.contains("gone")) return;
    const all = rows(), i = all.indexOf(row), next = all[i + 1] || all[i - 1];
    row.classList.add("gone"); row.inert = true;
    (next ? $(".x", next) : null)?.focus({ preventScroll: true });
    setTimeout(() => { row.remove(); onRemove && onRemove(row.dataset.id, next); }, calm() ? 0 : 390);
  };
  box.addEventListener("click", (e) => { const x = e.target.closest(".x,.row-act button"); if (x) remove(x.closest(".row")); });
  box.addEventListener("keydown", (e) => {
    const g = e.target.closest(".grip"); if (!g || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault(); const row = g.closest(".row"), all = rows(), i = all.indexOf(row), j = i + (e.key === "ArrowDown" ? 1 : -1);
    if (j < 0 || j >= all.length) return;
    flip(all, () => (j > i ? all[j].after(row) : all[j].before(row))); g.focus(); onOrder && onOrder(rows().map((r) => r.dataset.id));
  });
  const flip = (els, act) => {
    const a = els.map((r) => r.getBoundingClientRect().top); act();
    if (!calm()) els.forEach((r, i) => { const d = a[i] - r.getBoundingClientRect().top; if (d) r.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" }); });
  };
  box.addEventListener("pointerdown", (e) => {
    const g = e.target.closest(".grip"); if (g && e.button === 0) return lift(e, g.closest(".row"), g);
    const inn = e.target.closest(".row-in");
    if (inn && !e.target.closest("button,[contenteditable]:focus") && (mouseSwipe || e.pointerType !== "mouse")) swipe(e, inn);
  });
  function lift(e, row, g) {
    e.preventDefault(); g.focus({ preventScroll: true }); g.setPointerCapture(e.pointerId);
    const all = rows(); all.forEach((x) => x.getAnimations().forEach((m) => m.finish())); /* a row may still be sliding from the last move */
    const from = all.indexOf(row), r = all.map((x) => x.getBoundingClientRect()), h = r[from].height, y0 = e.clientY; let to = from;
    all.forEach((x) => x !== row && x.classList.add("shift")); row.classList.add("drag");
    const move = (ev) => {
      const dy = Math.max(r[0].top - r[from].top - 14, Math.min(r.at(-1).bottom - r[from].bottom + 14, ev.clientY - y0));
      row.style.transform = `translateY(${dy}px)`;
      const top = r[from].top + dy; to = from;
      all.forEach((_, i) => { const c = r[i].top + r[i].height / 2; if (i < from && top < c) to = Math.min(to, i); if (i > from && top + h > c) to = Math.max(to, i); });
      all.forEach((x, i) => { if (x !== row) x.style.transform = i > from && i <= to ? `translateY(${-h}px)` : i < from && i >= to ? `translateY(${h}px)` : ""; });
    };
    const end = () => {
      g.removeEventListener("pointermove", move); g.removeEventListener("pointerup", end); g.removeEventListener("pointercancel", end);
      const top = row.getBoundingClientRect().top;
      all.forEach((x) => { x.classList.remove("shift"); x.style.transform = ""; });
      if (to !== from) { to > from ? all[to].after(row) : all[to].before(row); }
      const d = top - row.getBoundingClientRect().top; row.classList.remove("drag");
      if (!calm()) row.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" });
      g.focus({ preventScroll: true }); if (to !== from) onOrder && onOrder(rows().map((x) => x.dataset.id));
    };
    g.addEventListener("pointermove", move); g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
  }
  function swipe(e, inn) {
    const row = inn.closest(".row"), x0 = e.clientX, y0 = e.clientY, base = row.classList.contains("open") ? -104 : 0, w = inn.offsetWidth; let live = false, sx = base;
    const move = (ev) => {
      const dx = ev.clientX - x0;
      if (!live) { if (Math.abs(dx) < 8 || Math.abs(ev.clientY - y0) > Math.abs(dx)) return; live = true; inn.setPointerCapture(ev.pointerId); inn.classList.add("live"); row.classList.add("swiping"); }
      sx = Math.min(0, base + dx); row.style.setProperty("--sx", sx + "px");
    };
    const end = (ev) => {
      inn.removeEventListener("pointermove", move); inn.removeEventListener("pointerup", end); inn.removeEventListener("pointercancel", end);
      if (!live) return; inn.classList.remove("live");
      if (ev.type === "pointerup" && sx < -w * .55) { row.style.setProperty("--sx", -w + "px"); return setTimeout(() => remove(row), calm() ? 0 : 180); }
      const open = sx < -52; row.classList.toggle("open", open); row.style.setProperty("--sx", open ? "-104px" : "0px");
      setTimeout(() => row.classList.remove("swiping"), 380);
    };
    inn.addEventListener("pointermove", move); inn.addEventListener("pointerup", end); inn.addEventListener("pointercancel", end);
  }
  return { remove, rows };
}

/* 12 Carousel depth */
function depth(box, start, changed) {
  const cards = $$(":scope>li", box); let at = start;
  const lay = () => cards.forEach((c, i) => {
    const o = i - at, d = Math.abs(o);
    c.style.setProperty("--o", o); c.style.setProperty("--d", Math.min(d, 2)); c.classList.toggle("far", d > 2); c.inert = d > 0;
  });
  const go = (i) => { const n = Math.max(0, Math.min(cards.length - 1, i)); if (n === at) return; at = n; lay(); changed && changed(at); };
  let x0 = null;
  box.addEventListener("pointerdown", (e) => { if (!e.target.closest("button,a,input,textarea")) x0 = e.clientX; });
  box.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 42) go(at + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  box.addEventListener("pointercancel", () => { x0 = null; });
  lay(); return { go, step: (d) => go(at + d), at: () => at };
}

/* 13 Velocity tilt */
function swing(el, { drop, reach = [130, 90] } = {}) {
  let x = 0, y = 0, rot = 0, vr = 0, vx = 0, vy = 0, hold = null, raf = 0, speed = 0, lt = 0;
  const paint = () => { el.style.setProperty("--dx", x.toFixed(1) + "px"); el.style.setProperty("--dy", y.toFixed(1) + "px"); el.style.setProperty("--rot", rot.toFixed(2) + "deg"); };
  const tick = () => {
    const aim = Math.max(-22, Math.min(22, speed * 1.15)); speed *= .86;
    vr += (aim - rot) * .16; vr *= .78; rot += vr;
    if (!hold) { vx += -x * .09; vx *= .8; x += vx; vy += -y * .09; vy *= .8; y += vy; }
    paint();
    if (hold || Math.abs(x) + Math.abs(y) + Math.abs(rot) + Math.abs(vr) > .25) raf = requestAnimationFrame(tick); else { x = y = rot = 0; paint(); raf = 0; }
  };
  el.addEventListener("pointerdown", (e) => { if (calm() || e.button) return; el.setPointerCapture(e.pointerId); hold = { x: e.clientX - x, y: e.clientY - y, px: e.clientX }; lt = e.timeStamp; if (!raf) raf = requestAnimationFrame(tick); });
  el.addEventListener("pointermove", (e) => {
    if (!hold) return; const dt = Math.max(8, e.timeStamp - lt); speed = ((e.clientX - hold.px) / dt) * 16; lt = e.timeStamp; hold.px = e.clientX;
    x = Math.max(-reach[0], Math.min(reach[0], e.clientX - hold.x)); y = Math.max(-reach[1], Math.min(reach[1], e.clientY - hold.y));
  });
  ["pointerup", "pointercancel"].forEach((n) => el.addEventListener(n, () => { if (hold && drop) drop(el.getBoundingClientRect()); hold = null; vx = vy = 0; }));
}

/* 14 Skeleton hand-off */
async function handoff(el, ms = 700) {
  if (calm()) return;
  el.classList.remove("go"); el.classList.add("load"); await wait(ms); if (!el.isConnected) return;
  el.classList.add("go"); el.classList.remove("load"); await wait(1180); el.classList.remove("go");
}

/* 15 Heart */
let hid = 0;
const heartArt = () => { const id = "h" + ++hid, d = "M12 21S2.6 15.2 2.6 8.7A5.1 5.1 0 0 1 12 6a5.1 5.1 0 0 1 9.4 2.7C21.4 15.2 12 21 12 21Z";
  return `<svg viewBox="0 0 24 24" fill="none"><clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><g class="wave"><path fill="#ff5a6e" d="M0 3q4-3 8 0t8 0 8 0 8 0 8 0 8 0V34H0Z" style="transform:translateX(-10px)"/></g></g><path d="${d}" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`; };

/* Fit a line of type to the full width */
function fit(el) {
  const run = () => { const line = $$(".fit", el); if (!line.length) return; el.style.fontSize = "100px";
    const w = Math.max(...line.map((l) => l.getBoundingClientRect().width)); el.style.fontSize = (100 * el.clientWidth) / w + "px"; };
  run(); document.fonts?.ready.then(run); const ro = new ResizeObserver(run); ro.observe(el.parentElement); return () => ro.disconnect();
}

export { $, $$, calm, wait, TICK, ink, odo, roll, scramble, glide, toast, wireToasts, magnetic, progress, hold, copied, list, depth, swing, handoff, heartArt, fit, closeMenu };
