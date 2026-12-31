/* Design previews only. The check is a prepared sample, not the real product. */
(function () {
  "use strict";
  const M = window.Motion, { $, $$ } = M;
  const root = document.documentElement, stage = $("#stage");

  /* ---------- Sample content ---------- */
  const MSG = "We need a modern website for our dental clinic quickly, ideally before our new branch opens next month. Let patients book appointments online. We have our logo already.";
  const REPLY = "New branch opens 15 Feb. It is a soft launch, not a hard deadline. Keep it to 5 pages. Booking can be a WhatsApp link for now.";
  const WORD = { yes: "Confirmed", maybe: "Unclear", no: "Missing" };
  const TBC = "To be confirmed";
  const FIELDS = [
    { id: "goal", name: "Goal", s: "maybe", val: "A website for a dental clinic", quote: "a modern website for our dental clinic quickly", why: "“Modern” means something different to everyone." },
    { id: "deadline", name: "Deadline", s: "maybe", val: "Before the new branch opens", quote: "ideally before our new branch opens next month", why: "“Ideally” and “next month” are not a date.",
      after: { s: "yes", val: "15 Feb, soft launch", quote: "New branch opens 15 Feb.", why: "The client gave a date in the reply." } },
    { id: "features", name: "Features", s: "yes", val: "Patients book online", quote: "Let patients book appointments online.", why: "A plain request with no maybe in it.",
      after: { s: "yes", val: "Booking by WhatsApp link", quote: "Booking can be a WhatsApp link for now.", why: "Changed in the reply. The first message stays on record." } },
    { id: "content", name: "Content", s: "maybe", val: "The logo is ready", quote: "We have our logo already.", why: "Nobody mentioned the text or the photos." },
    { id: "pages", name: "Pages", s: "no", val: TBC, why: "The message has no page count.",
      after: { s: "yes", val: "5 pages", quote: "Keep it to 5 pages.", why: "The client gave a number in the reply." } },
    { id: "budget", name: "Budget", s: "no", val: TBC, why: "The message has no budget." },
    { id: "revisions", name: "Revisions", s: "no", val: TBC, why: "Nobody said how many rounds of changes." },
    { id: "signoff", name: "Sign-off", s: "no", val: TBC, why: "Nobody said who approves the work." }
  ];
  const QUESTIONS = [
    { id: "deadline", q: "What date does the new branch open, and must the site be live by then?", why: "Deadline is unclear" },
    { id: "pages", q: "How many pages do you need?", why: "Pages are missing" },
    { id: "content", q: "Who will write the text and supply the photos?", why: "Content is unclear" },
    { id: "goal", q: "Can you share 2 or 3 websites that feel modern to you?", why: "Goal is unclear" },
    { id: "budget", q: "What is your budget, how many rounds of changes, and who signs off?", why: "Budget, revisions and sign-off are missing" }
  ];
  const TEAM = ["Mayank Joshi", "Vihaan Garg", "Aditya Kumar", "Shiv Pandey"];

  const TPL = {
    a: { name: "A Spotlight", pal: "1", mode: "dark" }, b: { name: "B Marker", pal: "2", mode: "light" },
    c: { name: "C Scan", pal: "3", mode: "light" }, d: { name: "D Margin notes", pal: "4", mode: "light" },
    e: { name: "E Conversation", pal: "5", mode: "light" }, m: { name: "Animations", pal: "1", mode: "light" }
  };
  const PAL = { 1: ["Bottle", "oklch(.3 .05 176)", "oklch(.87 .1 172)"], 2: ["Marker", "oklch(.9 .165 99)", "oklch(.23 .035 98)"], 3: ["Cobalt", "oklch(.44 .235 264)", "oklch(.965 .013 264)"],
    4: ["Sage", "oklch(.83 .052 128)", "oklch(.47 .165 28)"], 5: ["Coral", "oklch(.66 .18 35)", "oklch(.93 .04 38)"] };

  const S = { tpl: "a", pal: "1", mode: "dark", reply: false, order: QUESTIONS.map((q) => q.id), text: {} };
  let cleanup = [];

  /* ---------- Shared pieces ---------- */
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const st = (s) => `<span class="st st-${s}">${WORD[s]}</span>`;
  const base = (id) => FIELDS.find((f) => f.id === id);
  const field = (id) => { const f = base(id); return S.reply && f.after ? { ...f, ...f.after } : f; };
  const count = (s) => FIELDS.filter((f) => field(f.id).s === s).length;
  const part = (id, p) => {
    const f = field(id);
    if (p === "st") return st(f.s);
    if (p === "quote") return f.quote ? `“${esc(f.quote)}”` : "Nothing to quote yet.";
    if (p === "hand") return S.reply && base(id).after ? `<s>${esc(base(id).val)}</s> <span class="pencil">${esc(f.val)}</span>` : esc(f.val);
    return esc(f[p]);
  };
  const live = (id, p, tag = "span", cls = "") => `<${tag} class="${cls}" data-f="${id}.${p}">${part(id, p)}</${tag}>`;
  const num = (s) => `<span data-count="${s}">${M.odo(count(s))}</span>`;
  const qText = (id) => S.text[id] || QUESTIONS.find((q) => q.id === id).q;
  const questionsText = () => S.order.map((id, i) => `${i + 1}. ${qText(id)}`).join("\n");
  const briefText = () => "Project brief\n" + FIELDS.map((f) => { const x = field(f.id); return `${x.name}: ${x.val}${x.s === "maybe" ? " (unclear)" : ""}`; }).join("\n");
  const hl = (t) => `<span class="hl">${t}</span>`;
  const marked = () => `“We need a ${hl("modern")} website for our dental clinic ${hl("quickly")}, ${hl("ideally")} before our new branch opens ${hl("next month")}. Let patients book appointments online. We have our logo already.”`;

  const btn = (label, attrs = "", cls = "") => `<button type="button" class="btn ${cls}" ${attrs}><span class="lab">${label}</span></button>`;
  const linkBtn = (label, href, cls = "", attrs = "") => `<a class="btn ${cls}" href="${href}" ${attrs}><span class="lab">${label}</span></a>`;
  const replyBtn = (cls = "") => `<button type="button" class="btn prog ${cls}" data-act="reply"><span class="fill"></span><span class="lab" data-reply-label>${S.reply ? "Remove the reply" : "Add the reply"}</span></button>`;

  const LINKS = [["#proof", "How it works"], ["#reply", "Client replies"], ["#questions", "Questions"]];
  const brand = () => `<a class="brand" href="#top" aria-label="BriefReady, back to the top">Brief${hl("Ready")}</a>`;
  const nav = () => `<header class="nav" id="top">${brand()}
    <nav class="nav-links" aria-label="Page sections">${LINKS.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</nav>
    <div class="menu-wrap nav-menu"><button type="button" class="nav-btn" data-menu="navMenu" aria-expanded="false" aria-controls="navMenu">Menu</button>
    <div class="menu" id="navMenu" hidden>${LINKS.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</div></div></header>`;
  const fan = () => `<ul class="fan" tabindex="0" aria-label="Made by ${TEAM.join(", ")}">${TEAM.map((n, i) => `<li style="--i:${i}" title="${n}" aria-hidden="true">${n.split(" ").map((w) => w[0]).join("")}</li>`).join("")}</ul>`;
  const foot = (line) => `<footer class="foot"><div class="wrap">
    <h2 class="foot-line rise">${line}</h2>
    <div class="foot-act" data-zone>${btn("Copy the questions", 'data-act="copy-q" data-mag', "magnetic invert")}</div>
    <div class="foot-row"><div>${brand()}<p>© ${new Date().getFullYear()} BriefReady</p></div>
    <nav aria-label="Footer">${LINKS.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}<a href="#top">Back to top</a></nav>
    <div class="foot-team">${fan()}<p>Made by ${TEAM.slice(0, 3).join(", ")} and ${TEAM[3]}</p></div></div></div></footer>`;

  const GRIP = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="7" cy="4.5" r="1.6"/><circle cx="13" cy="4.5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15.5" r="1.6"/><circle cx="13" cy="15.5" r="1.6"/></svg>';
  const CROSS = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>';
  const LENS = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6"/><path d="M13 13l4 4"/></svg>';
  const rowsHtml = () => S.order.map((id) => { const q = QUESTIONS.find((x) => x.id === id), t = esc(qText(id));
    return `<li class="row" data-id="${id}"><div class="row-clip"><div class="row-act"><button type="button" tabindex="-1" aria-hidden="true">Delete</button></div>
      <div class="row-in"><button type="button" class="grip" aria-label="Move: ${t}. Use the up and down arrow keys.">${GRIP}</button>
      <div class="row-text"><b contenteditable="plaintext-only" role="textbox" aria-label="Edit question" spellcheck="false">${t}</b><span class="row-why">${q.why}</span></div>
      <button type="button" class="x" aria-label="Delete: ${t}">${CROSS}</button></div></div></li>`; }).join("");
  const list = () => `<ol class="rows" data-rows>${rowsHtml()}</ol><p class="rows-empty" ${S.order.length ? "hidden" : ""}>No questions left to send.</p>
    <div class="rows-foot">${btn("Copy questions", 'data-act="copy-q"')}<button type="button" class="link" data-act="restore" ${S.order.length < 5 ? "" : "hidden"}>Bring back all five</button></div>`;

  const hedgeOut = (on) => on
    ? `<b>Instagram ads</b>${st("maybe")}<span>They said maybe, so it becomes a question.</span>`
    : `<b>Instagram ads</b>${st("yes")}<span>The quote is real, but the client never agreed to this.</span>`;
  const hedge = () => `<div class="hedge"><blockquote class="hang hedge-q">“${hl("Maybe")} Instagram ads too, ${hl("if the budget stretches")}.”</blockquote>
    <div class="hedge-side"><button type="button" class="knob" role="switch" aria-checked="true" data-act="hedge"><span class="knob-track" aria-hidden="true"><span class="knob-dot"></span></span><span>Check for maybes</span></button>
    <p class="hedge-out" aria-live="polite">${hedgeOut(true)}</p></div></div>`;

  const briefRows = (p = "val") => `<dl class="brief">${FIELDS.map((f) => `<div><dt>${f.name}</dt><dd>${live(f.id, p)}</dd>${live(f.id, "st", "dd", "brief-st")}</div>`).join("")}</dl>`;
  const counts = () => `<div class="counts">${["yes", "maybe", "no"].map((s) => `<p><span class="big">${num(s)}</span>${st(s)}</p>`).join("")}</div>`;

  /* ---------- A Spotlight ---------- */
  const A = {
    html: () => `<main class="t-a">
      <section class="a-hero">${nav()}
        <div class="a-scene">
          <h1 class="a-h1"><span class="fit"><span class="w">Stop</span> <br><span class="w">guessing</span></span></h1>
          <div class="a-product"><div class="a-ground" aria-hidden="true"></div><div class="a-float"><div class="a-tilt"><div class="a-sheet onpaper" id="aSheet" aria-live="polite"></div></div></div></div>
          <p class="a-offer">Paste a client’s message. See what they confirmed, what is vague and what they left out.</p>
          <ul class="a-spec"><li><b class="code">8</b> details checked</li><li><b class="code">5</b> questions at most</li><li>Every line quotes the client</li></ul>
        </div>
        <div class="a-dock"><div class="glide" role="group" aria-label="What the sheet shows"><span class="glide-pill" aria-hidden="true"></span>
          ${[["message", "Message"], ["brief", "Brief"], ["questions", "Questions"]].map(([k, t]) => `<button type="button" data-sheet="${k}" aria-pressed="${k === "brief"}">${t}</button>`).join("")}</div></div>
      </section>
      <section class="a-proof wrap" id="proof"><h2 class="rise">Point at a detail. See the client’s own words.</h2>
        <ul class="a-index">${FIELDS.map((f, i) => `<li class="${i ? "" : "on"}"><button type="button" data-pick="${f.id}" aria-expanded="${!i}"><span>${f.name}</span>${live(f.id, "st")}</button>
          <div class="a-say"><blockquote class="hang" data-f="${f.id}.quote">${part(f.id, "quote")}</blockquote>${live(f.id, "why", "p")}</div></li>`).join("")}</ul></section>
      <section class="a-reply" id="reply"><div class="wrap"><h2 class="rise">The client replies. The brief catches up.</h2>
        <blockquote class="hang a-replyq">“${REPLY}”</blockquote>${counts()}<div data-zone>${replyBtn()}</div></div></section>
      <section class="a-ask" id="questions"><h2 class="wrap rise">Five questions, ready to send</h2>
        <ul class="depth" data-depth aria-label="Questions">${QUESTIONS.map((q) => `<li><div class="a-card"><p>${q.q}</p><span>${q.why}</span></div></li>`).join("")}</ul>
        <div class="a-step"><button type="button" class="btn plain" data-step="-1"><span class="lab">Back</span></button><span class="code" aria-live="polite" id="stepNow">1 of 5</span><button type="button" class="btn plain" data-step="1"><span class="lab">Next</span></button></div></section>
      ${foot("Ask first. Quote second.")}</main>`,
    sheet: (k) => k === "message" ? `<h2>Sample message</h2><blockquote class="hang a-msg">${marked()}</blockquote>`
      : k === "questions" ? `<h2>Questions to send</h2><ol class="a-qs">${QUESTIONS.map((q) => `<li>${q.q}</li>`).join("")}</ol>`
      : `<h2>Dental clinic website</h2>${briefRows()}`,
    show(k) { const s = $("#aSheet"); s.innerHTML = A.sheet(k) + '<i class="sheen" aria-hidden="true"></i>'; },
    mount() {
      A.show("brief"); cleanup.push(M.fit($(".a-h1")));
      $$(".a-h1 .w").forEach((w) => document.fonts.ready.then(() => w.isConnected && M.scramble(w, 850)));
      const hero = $(".a-hero"), tilt = $(".a-tilt");
      if (matchMedia("(hover:hover)").matches && !M.calm()) hero.addEventListener("pointermove", (e) => {
        tilt.style.setProperty("--ry", ((e.clientX / innerWidth - .5) * 9).toFixed(2) + "deg"); tilt.style.setProperty("--rx", ((.5 - e.clientY / innerHeight) * 7).toFixed(2) + "deg"); });
      const d = M.depth($("[data-depth]"), 2, (i) => { $("#stepNow").textContent = `${i + 1} of 5`; edges(i); });
      const edges = (i) => $$("[data-step]").forEach((b) => { b.disabled = +b.dataset.step < 0 ? i === 0 : i === 4; });
      $("#stepNow").textContent = "3 of 5";
      $$("[data-step]").forEach((b) => b.addEventListener("click", () => d.step(+b.dataset.step)));
      const pick = (li) => { $$(".a-index li").forEach((x) => { x.classList.toggle("on", x === li); $("button", x).setAttribute("aria-expanded", x === li); }); };
      $$(".a-index li").forEach((li) => { li.addEventListener("click", () => pick(li)); $("button", li).addEventListener("focus", () => pick(li)); li.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && pick(li)); });
    }
  };

  /* ---------- B Marker ---------- */
  const vague = (word, id, head) => `<span class="menu-wrap b-wrap"><button type="button" class="b-w" data-menu="v-${id}-${word[0]}" aria-expanded="false" aria-controls="v-${id}-${word[0]}">${word}</button><span class="menu b-pop" id="v-${id}-${word[0]}" hidden><b>${head}</b><span>${QUESTIONS.find((q) => q.id === id).q}</span><button type="button" data-copyq="${id}">Copy this question</button></span></span>`;
  const B = {
    html: () => `<main class="t-b">
      <section class="b-hero">${nav()}
        <blockquote class="b-msg hang">“We need a ${vague("modern", "goal", "Modern how?")} website for our dental clinic ${vague("quickly", "deadline", "How quickly?")}, ${vague("ideally", "deadline", "Ideally, or definitely?")} before our new branch opens ${vague("next month", "deadline", "Which day?")}.”</blockquote>
        <div class="b-under"><div><h1>Four vague words. Tap one to see what to ask.</h1><p>BriefReady marks what you cannot price in a client’s message, then writes the questions to send back.</p></div>
        <div data-zone>${linkBtn("See all five questions", "#questions", "magnetic", "data-mag")}</div></div></section>
      <section class="b-sheet" id="proof"><div class="wrap"><h2 class="rise">What you know, and what you only think you know</h2>
        <div class="unroll" id="finder"><div class="unroll-field"><input type="search" id="findIn" placeholder="Find a detail" aria-label="Find a detail" tabindex="-1"><button type="button" aria-label="Search details" aria-expanded="false" id="findBtn">${LENS}</button></div>
        <div class="unroll-rest glide" role="group" aria-label="Filter by status"><span class="glide-pill" aria-hidden="true"></span>${[["all", "All"], ["yes", "Confirmed"], ["maybe", "Unclear"], ["no", "Missing"]].map(([k, t]) => `<button type="button" data-filter="${k}" aria-pressed="${k === "all"}">${t}</button>`).join("")}</div></div>
        <ul class="b-list">${FIELDS.map((f) => `<li data-id="${f.id}"><b>${f.name}</b><div>${live(f.id, "val", "p")}${live(f.id, "why", "p", "sub")}</div>${live(f.id, "st")}</li>`).join("")}</ul><p class="b-none" hidden></p></div></section>
      <section class="b-hedge wrap"><h2 class="rise">A real quote can still be a wrong claim.</h2>${hedge()}</section>
      <section class="b-reply" id="reply"><div class="wrap"><div><h2 class="rise">Paste the reply. Watch the gaps close.</h2><blockquote class="hang">“${REPLY}”</blockquote><div data-zone>${replyBtn()}</div></div>${counts()}</div></section>
      <section class="b-ask wrap" id="questions"><div class="b-askhead"><h2 class="rise">Five questions. Edit them, reorder them, send them.</h2><p>Drag by the dots. On a phone, swipe left to delete.</p></div><div>${list()}</div></section>
      ${foot("Know before you quote.")}</main>`,
    mount() {
      const u = $("#finder"), inp = $("#findIn"), b = $("#findBtn"); let f = "all";
      const run = () => { const q = inp.value.trim().toLowerCase(); let n = 0;
        $$(".b-list li").forEach((li) => { const x = field(li.dataset.id), ok = (f === "all" || x.s === f) && (x.name + " " + x.val + " " + x.why + " " + WORD[x.s]).toLowerCase().includes(q); li.hidden = !ok; n += ok; });
        const e = $(".b-none"); e.hidden = n > 0; e.textContent = q ? `Nothing matches “${inp.value.trim()}”. Try “budget” or “deadline”.` : "Nothing here right now."; };
      const open = (o) => { u.classList.toggle("open", o); b.setAttribute("aria-expanded", o); inp.tabIndex = o ? 0 : -1; if (o) inp.focus(); else { inp.value = ""; run(); } };
      b.addEventListener("click", () => open(!u.classList.contains("open")));
      inp.addEventListener("input", run); inp.addEventListener("keydown", (e) => { if (e.key === "Escape") { open(false); b.focus(); } });
      $$("[data-filter]").forEach((x) => x.addEventListener("click", () => { f = x.dataset.filter; press(x); run(); }));
      B.run = run;
    }
  };

  /* ---------- C Scan ---------- */
  const PHRASES = [["goal", `We need a ${hl("modern")} website for our dental clinic ${hl("quickly")},`], ["deadline", `${hl("ideally")} before our new branch opens ${hl("next month")}.`], ["features", "Let patients book appointments online."], ["content", "We have our logo already."]];
  const span = (q) => { const i = MSG.indexOf(q); return `characters ${i} to ${i + q.length}`; };
  const CHECKS = {
    quote: ["Quote check", () => `<p class="c-lead">Every line must appear in the message, word for word. If it does not, it cannot be confirmed.</p><blockquote class="hang c-bigq">“… opens next month. ${hl("Let patients book appointments online.")} We have …”</blockquote><p class="code">Features, ${span("Let patients book appointments online.")}</p>`],
    maybe: ["Maybe check", () => `<p class="c-lead">Words like maybe, ideally and if stop a real quote from counting as a yes.</p>${hedge()}`],
    gap: ["Gap check", () => `<p class="c-lead">Eight details decide most quotes. Anything the client skipped stays marked “${TBC}”.</p><ul class="c-gaps">${FIELDS.map((f) => `<li><b>${f.name}</b>${live(f.id, "st")}</li>`).join("")}</ul>`]
  };
  const C = {
    html: () => `<main class="t-c">
      <section class="c-hero"><div class="c-top">${nav()}<div class="c-head"><h1>See what your client actually said.</h1><div><p>BriefReady reads a message phrase by phrase and files each one as confirmed, unclear or missing.</p><div data-zone>${btn("Read it again", 'data-act="scan" data-mag', "magnetic invert")}</div></div></div></div>
        <div class="c-strip" id="strip"><i class="c-beam" aria-hidden="true"></i>${PHRASES.map(([id, t], i) => `<div class="c-col" style="--i:${i}"><p class="c-phrase">${t}</p><div class="c-res"><h2>${base(id).name}</h2>${live(id, "st")}${live(id, "why", "p")}</div></div>`).join("")}</div>
        <div class="c-miss"><p class="c-misshead">Not in the message</p>${FIELDS.slice(4).map((f) => `<div><b>${f.name}</b>${live(f.id, "st")}</div>`).join("")}</div></section>
      <section class="c-checks c-pad" id="proof"><h2 class="rise">Three checks before anything counts</h2><div class="glide c-tabs" role="group" aria-label="Checks"><span class="glide-pill" aria-hidden="true"></span>${Object.entries(CHECKS).map(([k, [t]], i) => `<button type="button" data-check="${k}" aria-pressed="${!i}">${t}</button>`).join("")}</div><div class="c-panel" id="cPanel" aria-live="polite">${CHECKS.quote[1]()}</div></section>
      <section class="c-reply" id="reply"><div class="c-replyside"><h2 class="rise">Add the reply. Keep one brief.</h2><blockquote class="hang">“${REPLY}”</blockquote><div data-zone>${replyBtn("invert")}</div></div>
        <div class="c-brief"><div class="handoff" id="cHand"><div class="sk" aria-hidden="true">${"<i></i>".repeat(9)}</div><div class="real"><h3>Dental clinic website</h3>${briefRows()}</div></div>${counts()}</div></section>
      <section class="c-ask c-pad" id="questions"><h2 class="rise">Send these back</h2><div>${list()}</div></section>
      ${foot("Read it properly, once.")}</main>`,
    scan() { const s = $("#strip"); if (!s) return; s.classList.remove("scan"); s.offsetWidth; s.classList.add("scan"); },
    mount() {
      C.scan();
      $$("[data-check]").forEach((b) => b.addEventListener("click", () => { press(b); const p = $("#cPanel"); p.innerHTML = CHECKS[b.dataset.check][1](); if (!M.calm()) p.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" }); }));
    }
  };

  /* ---------- D Margin notes ---------- */
  const RING = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M58 3C30 0 3 7 3 21c0 12 24 17 50 16 27-1 45-8 44-19C96 7 70 2 40 5"/></svg>';
  const LINE = '<svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M1 5c18-3 34 1 52-1s30-1 46 1"/></svg>';
  const ring = (t, k) => `<span class="ring" data-w="${k}">${t}${RING}</span>`;
  const note = (k, side, t, cls = "") => `<span class="d-note ${side} ${cls}" data-n="${k}">${t}</span>`;
  const D = {
    html: () => `<main class="t-d">
      <section class="d-hero">${nav()}<div class="wrap d-head"><h1>Your client’s message, marked up.</h1><p>BriefReady circles the vague parts, ticks the clear ones and lists what is missing.</p></div>
        <div class="d-desk" id="desk"><svg class="d-leads" id="leads" aria-hidden="true"></svg><article class="d-letter onpaper">
          <span class="d-s">We need a ${ring("modern", "goal")} website for our dental clinic ${ring("quickly", "fast")}, ${note("goal", "left", "Modern how? Ask for 2 or 3 sites they like.")}</span>
          <span class="d-s">${ring("ideally", "ideal")} before our new branch opens ${ring("next month", "deadline")}. ${note("ideal", "right", "Ideally? So is there a real deadline?")}${note("deadline", "left", "Which day does it open?")}</span>
          <span class="d-s"><span class="under" data-w="features">Let patients book appointments online.${LINE}</span> ${note("features", "left", "Clear. This one goes in the brief.", "good")}</span>
          <span class="d-s">We have our ${ring("logo", "content")} already. ${note("content", "right", "Good. Who writes the text and takes the photos?")}</span>
          <p class="d-forgot"><b>They forgot to say:</b> how many pages, the budget, rounds of changes, and who signs off.</p></article></div></section>
      <section class="d-key wrap" id="proof"><h2 class="rise">Three marks. That is the whole system.</h2><dl>
        <div><dt><span class="ring">vague${RING}</span></dt><dd>${st("maybe")}The client said it, but you cannot price it yet.</dd></div>
        <div><dt><span class="under">clear${LINE}</span></dt><dd>${st("yes")}A plain statement you can quote back to them.</dd></div>
        <div><dt><span class="blank">not said</span></dt><dd>${st("no")}Stays “${TBC}” until the client answers.</dd></div></dl></section>
      <section class="d-fix wrap" id="reply"><div class="d-slip onpaper drift" style="--far:26px"><h2>The client’s reply</h2><p>${REPLY}</p></div>
        <div class="d-clean onpaper"><h2>Dental clinic website</h2>${briefRows("hand")}<div class="d-cleanact" data-zone>${replyBtn()}${btn("Copy brief", 'data-act="copy-b"', "plain")}</div></div></section>
      <section class="d-ask wrap" id="questions"><h2 class="rise">Now write back</h2><div class="d-pad onpaper">${list()}</div></section>
      ${foot("Mark it up. Then price it.")}</main>`,
    leads() {
      const desk = $("#desk"), svg = $("#leads"); if (!desk) return;
      const wide = innerWidth >= 1140; desk.classList.toggle("wide", wide); svg.innerHTML = "";
      $$(".d-note", desk).forEach((n) => { n.style.top = ""; }); if (!wide) return;
      const o = desk.getBoundingClientRect(), letter = $(".d-letter", desk).getBoundingClientRect(), last = { left: -99, right: -99 };
      svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
      $$(".d-note", desk).forEach((n) => {
        const rects = $(`[data-w="${n.dataset.n}"]`, desk).getClientRects(), right = n.classList.contains("right"), side = right ? "right" : "left";
        const w = rects[right ? 0 : rects.length - 1], y = Math.max(w.bottom - o.top - n.offsetHeight / 2, last[side] + 22); last[side] = y + n.offsetHeight; n.style.top = y - (letter.top - o.top) + "px";
        const r = n.getBoundingClientRect(), x1 = (right ? r.left - 10 : r.right + 10) - o.left, y1 = r.top + r.height / 2 - o.top, edge = (right ? letter.right : letter.left) - o.left, x2 = (right ? w.right + 6 : w.left - 6) - o.left, y2 = w.bottom - o.top + 1;
        svg.insertAdjacentHTML("beforeend", `<path pathLength="1" class="${n.classList.contains("good") ? "good" : ""}" d="M${x1} ${y1}C${edge} ${y1} ${edge + (right ? 14 : -14)} ${y2 + 3} ${edge + (right ? -26 : 26)} ${y2 + 2}S${(x2 + edge) / 2} ${y2 + 3} ${x2} ${y2 - 4}"/>`);
      });
    },
    mount() { const ro = new ResizeObserver(D.leads); ro.observe($("#desk")); document.fonts.ready.then(D.leads); cleanup.push(() => ro.disconnect()); }
  };

  /* ---------- E Conversation ---------- */
  const E = {
    html: () => `<main class="t-e">${nav()}
      <div class="wrap e-grid"><div class="e-thread">
        <section class="e-open"><h1>Turn a client chat into a brief.</h1><p>Scroll the chat. The brief beside it fills in as the client talks.</p></section>
        <section id="proof" class="e-turn them"><p class="e-who">Client</p><div class="e-bubble swing" data-swing>${MSG}</div></section>
        <p class="e-note">One clear request, three vague ones, and four things they never mentioned.</p>
        <section class="e-turn you" id="questions"><p class="e-who">You</p><div class="e-bubble e-qs"><h2>Thanks! A few quick questions:</h2>${list()}</div></section>
        <section class="e-turn them" id="reply"><p class="e-who">Client</p><div class="e-bubble swing" data-swing data-replyat>${REPLY}</div></section>
        <p class="e-note">Three details changed. The first message stays on record.</p>
        <section class="e-turn you"><p class="e-who">You</p><div class="e-bubble e-done"><h2>Great. Here is the brief so far.</h2><p>Goal, content, budget, revisions and sign-off are still open.</p><div class="e-doneact" data-zone>${btn("Copy brief", 'data-act="copy-b"', "invert")}</div></div></section>
      </div>
      <aside class="e-brief" aria-label="Brief"><div class="e-card"><h2>Dental clinic website</h2><div class="e-counts">${["yes", "maybe", "no"].map((s) => `<p>${num(s)}${st(s)}</p>`).join("")}</div>${briefRows()}</div></aside></div>
      <section class="e-hedge"><div class="wrap"><h2 class="rise">“Maybe” is not a yes.</h2>${hedge()}</div></section>
      ${foot("Chat less. Agree more.")}</main>`,
    mount() {
      const t = $("[data-replyat]");
      const io = new IntersectionObserver(([x]) => { const on = x.isIntersecting || x.boundingClientRect.top < innerHeight * .5; if (on !== S.reply) { S.reply = on; refresh(); } }, { rootMargin: "0px 0px -38% 0px" });
      io.observe(t); cleanup.push(() => io.disconnect());
    }
  };

  /* ---------- The animations on their own ---------- */
  const demo = (name, where, html) => `<li><div class="m-play">${html}</div><h2>${name}</h2><p>${where}</p></li>`;
  const mini = (id, t) => `<li class="row" data-id="${id}"><div class="row-clip"><div class="row-act"><button type="button" tabindex="-1" aria-hidden="true">Delete</button></div><div class="row-in"><button type="button" class="grip" aria-label="Move ${t}. Use the arrow keys.">${GRIP}</button><div class="row-text"><b>${t}</b></div><button type="button" class="x" aria-label="Delete ${t}">${CROSS}</button></div></div></li>`;
  const X = {
    html: () => `<main class="t-m wrap" id="top"><h1>All 20 animations</h1><p class="m-lead">Each one also works in the five templates, where it has a job to do. Try them here with a mouse, a finger or the keyboard.</p><ul class="m-grid">
      ${demo("Dark mode wipe", "The new theme spreads like ink from the switch.", btn("Switch theme", 'data-act="mode"'))}
      ${demo("Number odometer", "Each digit rolls into place.", `<span class="m-big" id="mOdo">${M.odo(28)}</span>${btn("Roll", 'data-m="odo"', "plain")}`)}
      ${demo("Text to code", "Letters scramble, then settle into the headline.", `<span class="m-big" id="mScr">Stop guessing</span>${btn("Scramble", 'data-m="scr"', "plain")}`)}
      ${demo("Drag lift and swipe", "Lift by the dots and the list parts. Drag a row left to swipe.", `<ol class="rows" id="mRows">${mini("1", "Deadline")}${mini("2", "Budget")}${mini("3", "Pages")}</ol>`)}
      ${demo("Delete collapse", "The row folds away and the list closes the gap.", btn("Bring rows back", 'data-m="rows"', "plain") + '<p class="m-hint">Press a cross in the list.</p>')}
      ${demo("Avatar fan", "Faces spread apart when you hover, tap or tab to them.", fan())}
      ${demo("Toast stack", "Messages pile up. Hover the pile to open it.", btn("Add a message", 'data-m="toast"'))}
      ${demo("Checkmark draw", "The circle closes and the tick draws itself.", btn("Copy", 'data-m="copy"'))}
      ${demo("Carousel depth", "Side cards shrink and blur. The middle one stays sharp.", `<ul class="depth m-depth" id="mDepth"><li><div>Goal</div></li><li><div>Deadline</div></li><li><div>Budget</div></li></ul><div class="m-two">${btn("Back", 'data-m="prev"', "plain")}${btn("Next", 'data-m="next"', "plain")}</div>`)}
      ${demo("Stretching switch", "The knob stretches as it slides, then lands round.", '<button type="button" class="knob" role="switch" aria-checked="false" data-act="flip"><span class="knob-track" aria-hidden="true"><span class="knob-dot"></span></span><span>Check for maybes</span></button>')}
      ${demo("Hold to confirm", "Let go early and it drains back.", '<button type="button" class="btn hold" id="mHold"><span class="drain"></span><span class="lab">Hold to clear</span></button>')}
      ${demo("Magnetic button", "It leans to your cursor. The label leans further.", `<div class="m-mag">${btn("Come closer", "data-mag", "magnetic")}</div>`)}
      ${demo("Tab pill glide", "The front edge moves first. The back catches up.", `<div class="glide" role="group" aria-label="Example tabs"><span class="glide-pill" aria-hidden="true"></span>${["Message", "Brief", "Questions"].map((t, i) => `<button type="button" data-act="tab" aria-pressed="${!i}">${t}</button>`).join("")}</div>`)}
      ${demo("Skeleton handoff", "The shimmer itself uncovers the content.", `<div class="handoff" id="mHand"><div class="sk" aria-hidden="true"><i></i><i></i><i></i></div><div class="real"><b>15 Feb, soft launch</b><p>5 pages, with booking by WhatsApp link.</p></div></div>${btn("Load", 'data-m="hand"', "plain")}`)}
      ${demo("Button to progress", "The button becomes the bar, then turns back.", '<button type="button" class="btn prog" data-m="prog"><span class="fill"></span><span class="lab">Check message</span></button>')}
      ${demo("Menu from its button", "It grows out of the button you pressed.", `<div class="menu-wrap">${btn("Copy as", 'data-menu="mMenu" aria-expanded="false" aria-controls="mMenu"')}<div class="menu" id="mMenu" hidden><button type="button" data-m="toast">Plain text</button><button type="button" data-m="toast">Checklist</button></div></div>`)}
      ${demo("Search expand", "The icon unrolls into the field and the rest steps aside.", `<div class="unroll" id="mFind"><div class="unroll-field"><input type="search" placeholder="Find a detail" aria-label="Find a detail" tabindex="-1"><button type="button" aria-label="Open search" aria-expanded="false" data-m="find">${LENS}</button></div><div class="unroll-rest">8 details</div></div>`)}
      ${demo("Velocity tilt", "Drag the bubble. It swings with your speed.", '<div class="e-bubble swing" data-swing>We need it quickly.</div>')}
      ${demo("Liquid heart", "It fills like a glass, sloshes and settles.", `<button type="button" class="heart" aria-pressed="false" data-m="heart">${M.heartArt()}<span>Save</span></button>`)}
      </ul></main>`,
    mount() {
      const rows = $("#mRows"), saved = rows.innerHTML, d = M.depth($("#mDepth"), 1); let n = 28, k = 0;
      M.list(rows, { mouseSwipe: true });
      M.hold($("#mHold"), () => M.toast("Brief cleared."));
      const run = { odo: () => M.roll($("#mOdo .odo"), n = 10 + ((n * 7 + 13) % 89)), scr: () => M.scramble($("#mScr")), rows: () => { rows.innerHTML = saved; },
        toast: () => M.toast(["Questions copied.", "Reply added.", "Brief saved."][k++ % 3]), copy: (b) => M.copied(b, questionsText(), "Copied"), prev: () => d.step(-1), next: () => d.step(1),
        hand: () => M.handoff($("#mHand")), prog: (b) => M.progress(b, 1500, () => M.toast("Message checked.")), heart: (b) => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"),
        find: (b) => { const u = $("#mFind"), o = u.classList.toggle("open"), i = $("input", u); b.setAttribute("aria-expanded", o); i.tabIndex = o ? 0 : -1; if (o) i.focus(); } };
      stage.querySelector(".t-m").addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (b) run[b.dataset.m](b); });
    }
  };
  const VIEWS = { a: A, b: B, c: C, d: D, e: E, m: X };

  /* ---------- Updating ---------- */
  const press = (b) => { $$('[aria-pressed]', b.parentElement).forEach((x) => x.setAttribute("aria-pressed", x === b)); M.glide(b.closest(".glide")); };
  function refresh() {
    $$("[data-f]", stage).forEach((n) => { const [id, p] = n.dataset.f.split("."), h = part(id, p); if ((n._h ?? n.innerHTML) === h) return; n._h = h; n.innerHTML = h;
      if (!M.calm()) n.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }); });
    $$("[data-count]", stage).forEach((n) => M.roll($(".odo", n), count(n.dataset.count)));
    $$("[data-reply-label]", stage).forEach((n) => { n.textContent = S.reply ? "Remove the reply" : "Add the reply"; });
    if (S.tpl === "b") B.run();
  }
  function drawRows() {
    $$("[data-rows]", stage).forEach((r) => { r.innerHTML = rowsHtml(); }); rowState();
  }
  function rowState() {
    const e = $(".rows-empty", stage), b = $('[data-act="restore"]', stage), n = S.order.length; if (!e) return;
    e.hidden = n > 0; b.hidden = n === 5; $$('.rows-foot [data-act="copy-q"]', stage).forEach((x) => { x.disabled = !n; });
  }

  function render() {
    cleanup.forEach((f) => f()); cleanup = []; S.reply = false;
    root.dataset.tpl = S.tpl; stage.innerHTML = VIEWS[S.tpl].html(); VIEWS[S.tpl].mount();
    $$("[data-rows]", stage).forEach((r) => {
      M.list(r, { mouseSwipe: false, onOrder: (o) => { S.order = o; }, onRemove: (id) => { S.order = S.order.filter((x) => x !== id); rowState(); M.toast("Question deleted."); } });
      r.addEventListener("input", (e) => { const row = e.target.closest(".row"); S.text[row.dataset.id] = e.target.textContent.trim(); });
      r.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.isContentEditable) { e.preventDefault(); e.target.blur(); } });
    });
    rowState();
    $$("[data-mag]", stage).forEach(M.magnetic); $$("[data-swing]", stage).forEach(M.swing);
    $$(".glide").forEach((g) => M.glide(g, true));
    document.title = `${TPL[S.tpl].name} | BriefReady design options`;
  }
  function theme() { root.dataset.pal = S.pal; root.dataset.mode = S.mode; }
  function bar() {
    $$("#tplTabs [data-tpl-pick],#barMenu [data-tpl-pick]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tplPick === S.tpl));
    $$("[data-pal-pick]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.palPick === S.pal));
    const t = $("#modeToggle"); t.setAttribute("aria-checked", S.mode === "dark");
    $("#barNow").textContent = TPL[S.tpl].name; $("#saveCombo").setAttribute("aria-pressed", saved().includes(key())); M.glide($("#tplTabs"));
    history.replaceState(null, "", `?t=${S.tpl}&c=${S.pal}&m=${S.mode}${location.hash}`);
  }
  const key = () => `${S.tpl}-${S.pal}-${S.mode}`;
  const saved = () => { try { return JSON.parse(localStorage.getItem("br-saved") || "[]"); } catch { return []; } };
  function goTo(t) {
    if (t === S.tpl) return;
    history.pushState(null, "", `?t=${t}`);
    const act = () => { S.tpl = t; S.pal = TPL[t].pal; S.mode = TPL[t].mode; theme(); render(); scrollTo({ top: 0, behavior: "instant" }); };
    if (!document.startViewTransition || M.calm()) { act(); bar(); return; }
    root.classList.add("swap"); const v = document.startViewTransition(act); bar0(t); v.finished.finally(() => root.classList.remove("swap")); v.updateCallbackDone.then(bar);
  }
  const bar0 = (t) => { $$("#tplTabs [data-tpl-pick]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tplPick === t)); M.glide($("#tplTabs")); };
  const flipMode = (from) => { M.ink(from, () => { S.mode = S.mode === "dark" ? "light" : "dark"; theme(); bar(); }); };

  /* ---------- Clicks ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button,a"); if (!b) return; const d = b.dataset;
    if (d.tplPick) return goTo(d.tplPick);
    if (d.palPick) { if (d.palPick !== S.pal) { M.ink($("#modeToggle").contains(b) ? b : b.offsetWidth ? b : $(".bar-menu-btn"), () => { S.pal = d.palPick; theme(); bar(); }); } return; }
    if (d.sheet) { press(b); A.show(d.sheet); return; }
    if (d.copyq) { copyText(qText(d.copyq)); return; }
    switch (d.act) {
      case "mode": flipMode(b); break;
      case "flip": b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true"); break;
      case "tab": press(b); break;
      case "hedge": { const on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); $(".hedge-out", b.parentElement).innerHTML = hedgeOut(on); break; }
      case "copy-q": S.order.length ? M.copied(b, questionsText(), "Copied") : M.toast("There are no questions to copy. Bring them back first.", false); break;
      case "copy-b": M.copied(b, briefText(), "Copied"); break;
      case "restore": S.order = QUESTIONS.map((q) => q.id); S.text = {}; drawRows(); M.toast("All five questions are back."); break;
      case "scan": C.scan(); break;
      case "reply": M.progress(b, 1200, () => { S.reply = !S.reply; const h = $("#cHand"); if (h) M.handoff(h, 260); refresh(); M.toast(S.reply ? "Reply added. Three details changed." : "Reply removed."); });
    }
  });
  async function copyText(t) { try { await navigator.clipboard.writeText(t); M.toast("Question copied."); } catch { M.toast("Your browser blocked copying. Select the text and copy it by hand.", false); } }

  $("#modeToggle").addEventListener("click", (e) => flipMode(e.currentTarget));
  $("#saveCombo").addEventListener("click", () => { let s = saved(); const on = !s.includes(key()); s = on ? [...s, key()] : s.filter((x) => x !== key());
    try { localStorage.setItem("br-saved", JSON.stringify(s)); } catch { M.toast("Your browser would not save this.", false); return; }
    $("#saveCombo").setAttribute("aria-pressed", on); if (on) M.toast(`Saved ${TPL[S.tpl].name} in ${PAL[S.pal][0]}, ${S.mode}.`); });
  addEventListener("popstate", () => { const t = new URLSearchParams(location.search).get("t") || "a"; if (t !== S.tpl && TPL[t]) { S.tpl = t; S.pal = TPL[t].pal; S.mode = TPL[t].mode; theme(); render(); bar(); } });
  addEventListener("resize", () => $$(".glide").forEach((g) => M.glide(g, true)));

  /* ---------- Start ---------- */
  const palBtn = (k, [n, a, b]) => `<button type="button" class="pal" data-pal-pick="${k}" aria-label="${n} colours" style="--s1:${a};--s2:${b}"><i></i><span>${n}</span></button>`;
  $("#palTabs").innerHTML = Object.entries(PAL).map(([k, v]) => palBtn(k, v)).join("");
  $("#barMenu").innerHTML = '<p class="menu-h">Template</p>' + Object.entries(TPL).map(([k, v]) => `<button type="button" data-tpl-pick="${k}">${v.name}</button>`).join("") + '<p class="menu-h">Colours</p><div class="menu-pals">' + Object.entries(PAL).map(([k, v]) => palBtn(k, v)).join("") + "</div>";
  $("#saveCombo .heart-art").innerHTML = M.heartArt();
  const q = new URLSearchParams(location.search);
  if (TPL[q.get("t")]) S.tpl = q.get("t");
  S.pal = PAL[q.get("c")] ? q.get("c") : TPL[S.tpl].pal; S.mode = ["light", "dark"].includes(q.get("m")) ? q.get("m") : TPL[S.tpl].mode;
  M.wireToasts(); theme(); render(); bar(); document.fonts.ready.then(() => $$(".glide").forEach((g) => M.glide(g, true)));
})();
