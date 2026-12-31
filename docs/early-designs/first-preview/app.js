/* =========================================================================
   BriefReady v2 — Precision Workbench Controller
   Open mid-task · Inline row editing · Exact [start:end] proof highlights
   ========================================================================= */

(function () {
  "use strict";

  const Data = window.BriefReadyData;
  const THEME_META = {
    obsidian:  { name: "Obsidian",  mode: "Dark" },
    swiss:     { name: "Swiss",     mode: "Light" },
    paper:     { name: "Paper",     mode: "Light" },
    blueprint: { name: "Blueprint", mode: "Light" },
    espresso:  { name: "Espresso",  mode: "Dark" },
  };
  const ACCENT_NAMES = {
    yellow:  "Yellow",
    ink:     "Neutral",
    blue:    "Blue",
    emerald: "Emerald",
    coral:   "Coral",
    amber:   "Amber",
  };
  const STORAGE_KEY = "briefready_v2_prefs";

  const state = {
    view: "workspace",
    rightTab: "checklist",
    editingSource: false,
    replyOpen: false,
    replyApplied: false,
    analysis: Data.hydratePreset("dental"),
    selectedSlot: "deadline",
    editingSlot: null,
    filter: "all",
    maskPII: false,
    demoId: "dental",
    demoSelectedId: "d_2",
    style: {
      theme: "obsidian",
      accent: "yellow",
      status: "refined",
      font: "sans",
      radius: "mid",
    },
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function slotLabel(key) {
    const s = Data.SLOTS.find((x) => x.key === key);
    return s ? s.label : key;
  }

  function statusWord(status) {
    if (status === "confirmed") return "Confirmed";
    if (status === "unclear") return "Unclear";
    return "Missing";
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2400);
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("fallback");
      }
      showToast(okMsg);
      return true;
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(ok ? okMsg : "Could not copy automatically.");
      return ok;
    }
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && THEME_META[parsed.theme]) {
          Object.assign(state.style, parsed);
        }
      }
    } catch (_) { /* ignore */ }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.style));
    } catch (_) { /* ignore */ }
  }

  /* -----------------------------------------------------------------------
     SPAN HIGHLIGHTER
     ----------------------------------------------------------------------- */
  function buildHighlightedHtml(text, spans, activeKey) {
    if (!text) return "";
    const targetText = state.maskPII ? Data.maskPII(text) : text;
    const mapped = state.maskPII
      ? spans
          .map((sp) => {
            const idx = targetText.indexOf(sp.quote);
            return idx === -1 ? null : { ...sp, start: idx, end: idx + sp.quote.length };
          })
          .filter(Boolean)
      : spans;

    const valid = mapped
      .filter((s) => s && s.start >= 0 && s.end > s.start && s.end <= targetText.length)
      .sort((a, b) => (a.start - b.start) || (b.end - a.end));

    const chosen = [];
    const overlaps = (c) => chosen.some((x) => c.start < x.end && c.end > x.start);
    valid.filter((s) => s.key === activeKey).forEach((s) => { if (!overlaps(s)) chosen.push(s); });
    valid.filter((s) => s.key !== activeKey).forEach((s) => { if (!overlaps(s)) chosen.push(s); });
    chosen.sort((a, b) => a.start - b.start);

    let html = "";
    let cursor = 0;
    for (const sp of chosen) {
      if (sp.start > cursor) html += esc(targetText.slice(cursor, sp.start));
      const lit = sp.key === activeKey ? " lit" : "";
      html += `<mark class="proof-span tone-${sp.tone}${lit}" data-span-key="${esc(sp.key)}" title="${esc(sp.label || sp.key)} [${sp.start}:${sp.end}]">${esc(targetText.slice(sp.start, sp.end))}</mark>`;
      cursor = sp.end;
    }
    if (cursor < targetText.length) html += esc(targetText.slice(cursor));
    return html;
  }

  /* -----------------------------------------------------------------------
     RENDER: WORKSPACE
     ----------------------------------------------------------------------- */
  function renderWorkspace() {
    const a = state.analysis;
    if (a.presetId !== "custom") {
      $("#presetSelect").value = a.presetId;
    }

    $("#sourceMeta").textContent = `${a.messageText.length} chars · ${a.presetId === "custom" ? "Local check" : "Verified sample"}`;
    $("#charCounter").textContent = `${$("#messageInput").value.length} / 2000`;

    // Counts
    const counts = {
      all: a.items.length,
      confirmed: a.items.filter((i) => i.status === "confirmed").length,
      unclear: a.items.filter((i) => i.status === "unclear").length,
      missing: a.items.filter((i) => i.status === "missing").length,
      conflict: a.items.filter((i) => Boolean(i.conflict)).length,
      locked: a.items.filter((i) => i.locked).length,
    };

    const qCount = a.questions.filter((q) => q.included && q.text.trim()).length;
    $("#tabCountAll").textContent = counts.all;
    $("#tabCountQ").textContent = a.questions.length;
    $("#countConfirmed").textContent = counts.confirmed;
    $("#countUnclear").textContent = counts.unclear;
    $("#countMissing").textContent = counts.missing;
    $("#countConflict").textContent = counts.conflict;
    $("#countLocked").textContent = counts.locked;
    $("#conflictFilterBtn").hidden = counts.conflict === 0;

    $("#copyQuestionsLabel").textContent = qCount === 1 ? "Copy 1 question" : `Copy ${qCount} questions`;

    const summaryParts = [
      `${counts.confirmed} confirmed`,
      `${counts.unclear} unclear`,
      `${counts.missing} to be confirmed`,
    ];
    if (counts.conflict) summaryParts.push(`${counts.conflict} conflict${counts.conflict > 1 ? "s" : ""}`);
    if (counts.locked) summaryParts.push(`${counts.locked} locked`);
    $("#dockSummary").textContent = summaryParts.join(" · ");

    $$(".f-btn").forEach((b) => b.classList.toggle("active", b.dataset.filter === state.filter));
    $("#filterStrip").hidden = state.rightTab !== "checklist";

    // Right pane sub-tab panels
    $$(".sub-tab").forEach((t) => {
      const on = t.dataset.rtab === state.rightTab;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
    $("#panelChecklist").hidden = state.rightTab !== "checklist";
    $("#panelQuestions").hidden = state.rightTab !== "questions";
    $("#panelBrief").hidden = state.rightTab !== "brief";

    // Source pane mode (Proof vs Edit)
    $("#proofViewWrap").hidden = state.editingSource;
    $("#editSourceWrap").hidden = !state.editingSource;
    $("#toggleEditSourceBtn").textContent = state.editingSource ? "Back to proof" : "Edit / Paste";

    renderSource();
    renderChecklist();
    renderQuestions();
    renderBrief();
  }

  function renderSource() {
    const a = state.analysis;
    const msg1Spans = a.items
      .filter((i) => i.span && i.span.messageId === "msg_1")
      .map((i) => ({
        key: i.slot,
        label: slotLabel(i.slot),
        start: i.span.start,
        end: i.span.end,
        quote: i.span.quote,
        tone: i.conflict ? "conflict" : i.status,
      }));

    const box = $("#sourceTextDisplay");
    box.innerHTML = buildHighlightedHtml(a.messageText, msg1Spans, state.selectedSlot);
    $$(".proof-span", box).forEach((m) => {
      m.addEventListener("click", () => selectSlot(m.dataset.spanKey, true));
    });

    // Active span inspector
    const sel = a.items.find((i) => i.slot === state.selectedSlot);
    const insp = $("#proofInspector");
    if (!sel) {
      insp.innerHTML = `<p class="proof-reason">Select any row to inspect exact character offsets.</p>`;
    } else if (sel.span) {
      const tone = sel.conflict ? "conflict" : sel.status;
      insp.innerHTML = `
        <div class="proof-detail-top">
          <span class="proof-slot-title">${esc(slotLabel(sel.slot))}</span>
          <span class="status-label is-${tone}"><span class="dot is-${tone}" aria-hidden="true"></span>${sel.conflict ? "Conflict" : statusWord(sel.status)}</span>
          <span class="offset-tag">${esc(sel.span.messageId)} [${sel.span.start}:${sel.span.end}]</span>
        </div>
        <div class="proof-quote-line">“${esc(sel.span.quote)}”</div>
        <p class="proof-reason">${esc(sel.guardNote || "Exact span verified in source text.")}</p>
      `;
    } else {
      insp.innerHTML = `
        <div class="proof-detail-top">
          <span class="proof-slot-title">${esc(slotLabel(sel.slot))}</span>
          <span class="status-label is-missing"><span class="dot is-missing" aria-hidden="true"></span>Missing</span>
          <span class="offset-tag">No span</span>
        </div>
        <p class="proof-reason">No matching wording found in the client message — kept as “To be confirmed.” ${esc(sel.guardNote || "")}</p>
      `;
    }

    // Reply proof block
    const replyWrap = $("#replyProofWrap");
    const sampleBtn = $("#fillSampleReplyBtn");
    sampleBtn.hidden = !a.sampleReply || state.replyApplied;

    if (state.replyApplied && a.replyText) {
      const msg2Spans = a.items
        .filter((i) => i.span && i.span.messageId === "msg_2")
        .map((i) => ({
          key: i.slot,
          label: slotLabel(i.slot),
          start: i.span.start,
          end: i.span.end,
          quote: i.span.quote,
          tone: i.conflict ? "conflict" : i.status,
        }));
      a.items.forEach((i) => {
        if (i.conflict && i.conflict.span) {
          msg2Spans.push({
            key: i.slot,
            label: `${slotLabel(i.slot)} (reply)`,
            start: i.conflict.span.start,
            end: i.conflict.span.end,
            quote: i.conflict.span.quote,
            tone: "conflict",
          });
        }
      });
      const rBox = $("#replyTextDisplay");
      rBox.innerHTML = buildHighlightedHtml(a.replyText, msg2Spans, state.selectedSlot);
      $$(".proof-span", rBox).forEach((m) => {
        m.addEventListener("click", () => selectSlot(m.dataset.spanKey, true));
      });
      replyWrap.hidden = false;
    } else {
      replyWrap.hidden = true;
    }
  }

  function renderChecklist() {
    const a = state.analysis;
    const container = $("#resultsList");
    const rows = a.items.filter((i) => {
      if (state.filter === "all") return true;
      if (state.filter === "conflict") return Boolean(i.conflict);
      if (state.filter === "locked") return i.locked;
      return i.status === state.filter;
    });

    if (!rows.length) {
      container.innerHTML = `<div class="empty-row">No items match this filter.</div>`;
      return;
    }

    container.innerHTML = rows.map((it) => {
      const tone = it.conflict ? "conflict" : it.status;
      const active = state.selectedSlot === it.slot ? " active" : "";
      const isEditing = state.editingSlot === it.slot;

      const metaTags = [];
      if (it.locked) metaTags.push("Locked");
      if (it.edited) metaTags.push("Edited");

      const editSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
      const lockSvg = it.locked
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>`;

      const offsetInfo = it.span
        ? `<span class="row-offset-inline has-span">${esc(it.span.messageId)} [${it.span.start}:${it.span.end}]</span>`
        : `<span class="row-offset-inline">no span</span>`;

      const conflictHtml = it.conflict ? `
        <div class="row-conflict">
          <p><strong>Reply conflict:</strong> msg_2 says “${esc(it.conflict.proposedValue)}”</p>
          <div class="conflict-btns">
            <button type="button" class="btn-quiet btn-sm" data-resolve-keep="${esc(it.slot)}">Keep msg_1</button>
            <button type="button" class="btn-solid btn-sm" data-resolve-accept="${esc(it.slot)}">Use msg_2</button>
          </div>
        </div>
      ` : "";

      const editorHtml = isEditing ? `
        <div class="row-editor" data-editor-for="${esc(it.slot)}">
          <div class="ed-grid">
            <select class="ed-select" data-edit-status aria-label="Status">
              <option value="confirmed" ${it.status === "confirmed" ? "selected" : ""}>Confirmed</option>
              <option value="unclear" ${it.status === "unclear" ? "selected" : ""}>Unclear</option>
              <option value="missing" ${it.status === "missing" ? "selected" : ""}>Missing</option>
            </select>
            <input type="text" class="ed-input" data-edit-value value="${esc(it.value)}" placeholder="Brief statement" aria-label="Extracted claim" />
          </div>
          <input type="text" class="ed-input" data-edit-note value="${esc(it.note || "")}" placeholder="Optional note (e.g. Confirmed by phone)" aria-label="Note" />
          <div class="ed-actions">
            <button type="button" class="btn-quiet btn-sm" data-edit-cancel>Cancel</button>
            <button type="button" class="btn-solid btn-sm" data-edit-save>Save</button>
          </div>
        </div>
      ` : "";

      return `
        <div class="audit-row${active}" role="listitem" tabindex="0" data-slot="${esc(it.slot)}">
          <div class="audit-row-main">
            <div class="row-slot">
              <span>${esc(slotLabel(it.slot))}</span>
              ${metaTags.length ? `<span class="row-meta-tag">${esc(metaTags.join(" · "))}</span>` : ""}
            </div>
            <span class="status-label is-${tone}">
              <span class="dot is-${tone}" aria-hidden="true"></span>
              <span>${it.conflict ? "Conflict" : statusWord(it.status)}</span>
            </span>
            <div class="row-body">
              <p class="row-value ${it.status === "missing" && !it.edited ? "is-tbc" : ""}">${esc(it.value)}</p>${offsetInfo}
              ${it.note ? `<p class="row-note">${esc(it.note)}</p>` : ""}
              ${it.superseded ? `<p class="row-note">Prior: ${esc(it.superseded)}</p>` : ""}
            </div>
            <div class="row-actions">
              <button type="button" class="icon-act" data-edit-btn="${esc(it.slot)}" title="Edit" aria-label="Edit ${esc(slotLabel(it.slot))}">${editSvg}</button>
              <button type="button" class="icon-act${it.locked ? " is-locked" : ""}" data-lock-btn="${esc(it.slot)}" aria-pressed="${it.locked}" title="${it.locked ? "Unlock row" : "Lock against reply overwrites"}" aria-label="${it.locked ? "Unlock" : "Lock"} ${esc(slotLabel(it.slot))}">${lockSvg}</button>
            </div>
          </div>
          ${conflictHtml}
          ${editorHtml}
        </div>
      `;
    }).join("");

    // Bindings
    $$(".audit-row", container).forEach((row) => {
      const slot = row.dataset.slot;
      row.addEventListener("click", (e) => {
        if (e.target.closest("button, input, select, .row-editor, .row-conflict")) return;
        selectSlot(slot, false);
      });
      row.addEventListener("keydown", (e) => {
        if (e.target.closest("input, select, textarea, button")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectSlot(slot, false);
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const idx = rows.findIndex((r) => r.slot === slot);
          const next = rows[(idx + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length].slot;
          selectSlot(next, false);
          $(`.audit-row[data-slot="${next}"]`, container)?.focus();
        }
      });
    });

    $$("[data-edit-btn]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const slot = btn.dataset.editBtn;
        state.editingSlot = state.editingSlot === slot ? null : slot;
        state.selectedSlot = slot;
        renderWorkspace();
        $(`[data-editor-for="${slot}"] [data-edit-value]`)?.focus();
      });
    });

    $$("[data-lock-btn]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const slot = btn.dataset.lockBtn;
        const item = state.analysis.items.find((x) => x.slot === slot);
        if (!item) return;
        item.locked = !item.locked;
        state.selectedSlot = slot;
        showToast(item.locked ? `${slotLabel(slot)} locked` : `${slotLabel(slot)} unlocked`);
        renderWorkspace();
      });
    });

    $$("[data-edit-cancel]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const slot = state.editingSlot;
        state.editingSlot = null;
        renderChecklist();
        $(`[data-edit-btn="${slot}"]`)?.focus();
      });
    });

    $$("[data-edit-save]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const ed = btn.closest(".row-editor");
        const slot = ed.dataset.editorFor;
        const item = state.analysis.items.find((x) => x.slot === slot);
        if (!item) return;
        const newStatus = $("[data-edit-status]", ed).value;
        const newVal = $("[data-edit-value]", ed).value.trim();
        item.status = newStatus;
        item.value = newVal || (newStatus === "missing" ? "To be confirmed" : item.value);
        item.note = $("[data-edit-note]", ed).value.trim();
        item.edited = true;
        state.editingSlot = null;
        renderWorkspace();
        $(`[data-edit-btn="${slot}"]`)?.focus();
        showToast(`Saved ${slotLabel(slot)}`);
      });
    });

    $$("[data-resolve-keep]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const it = state.analysis.items.find((x) => x.slot === btn.dataset.resolveKeep);
        if (!it || !it.conflict) return;
        it.superseded = `Kept msg_1 over msg_2 (“${it.conflict.proposedValue}”)`;
        it.conflict = null;
        renderWorkspace();
      });
    });

    $$("[data-resolve-accept]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const it = state.analysis.items.find((x) => x.slot === btn.dataset.resolveAccept);
        if (!it || !it.conflict) return;
        it.superseded = `${it.value} (${it.span ? `${it.span.messageId} [${it.span.start}:${it.span.end}]` : "prior"})`;
        it.value = it.conflict.proposedValue;
        it.status = "confirmed";
        it.span = it.conflict.span || it.span;
        it.guardNote = "Resolved conflict using msg_2 reply.";
        it.conflict = null;
        renderWorkspace();
      });
    });
  }

  function selectSlot(slot, switchTab) {
    state.selectedSlot = slot;
    if (switchTab && state.rightTab !== "checklist") {
      state.rightTab = "checklist";
      renderWorkspace();
    } else {
      renderSource();
      $$(".audit-row").forEach((r) => r.classList.toggle("active", r.dataset.slot === slot));
    }
    if (switchTab) {
      $(`.audit-row[data-slot="${slot}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function renderQuestions() {
    const qs = state.analysis.questions;
    const el = $("#questionsList");
    if (!qs.length) {
      el.innerHTML = `<div class="empty-row">All slots confirmed — no blocker questions needed.</div>`;
      return;
    }
    el.innerHTML = qs.map((q, idx) => `
      <div class="q-row${q.included ? "" : " excluded"}">
        <input type="checkbox" class="q-check" data-q-check="${esc(q.id)}" ${q.included ? "checked" : ""} aria-label="Include Q${idx + 1}" />
        <span class="q-code">Q${idx + 1}</span>
        <div class="q-edit-wrap">
          <textarea class="q-input" rows="2" data-q-text="${esc(q.id)}" aria-label="Question ${idx + 1}">${esc(q.text)}</textarea>
          <span class="q-meta">${esc(q.priority)} · ${esc(slotLabel(q.slot))}</span>
        </div>
      </div>
    `).join("");

    $$("[data-q-check]", el).forEach((cb) => {
      cb.addEventListener("change", () => {
        const q = state.analysis.questions.find((x) => x.id === cb.dataset.qCheck);
        if (q) {
          q.included = cb.checked;
          renderWorkspace();
        }
      });
    });
    $$("[data-q-text]", el).forEach((ta) => {
      ta.addEventListener("input", () => {
        const q = state.analysis.questions.find((x) => x.id === ta.dataset.qText);
        if (q) q.text = ta.value;
      });
    });
  }

  function renderBrief() {
    $("#briefPreview").innerHTML = state.analysis.items.map((it) => {
      const tone = it.conflict ? "conflict" : it.status;
      const val = it.status === "missing" && !it.edited ? "To be confirmed" : it.value;
      return `
        <div class="brief-row">
          <span class="brief-k">${esc(slotLabel(it.slot))}</span>
          <span class="status-label is-${tone}"><span class="dot is-${tone}" aria-hidden="true"></span>${it.conflict ? "Conflict" : statusWord(it.status)}</span>
          <span class="brief-v${it.status === "missing" && !it.edited ? " is-tbc" : ""}">${esc(val)}${it.locked ? " [Locked]" : ""}</span>
        </div>
      `;
    }).join("");
  }

  /* -----------------------------------------------------------------------
     ANALYZE & REPLY DIFF
     ----------------------------------------------------------------------- */
  function loadPreset(id) {
    state.analysis = Data.hydratePreset(id);
    state.replyApplied = false;
    state.editingSource = false;
    state.editingSlot = null;
    state.filter = "all";
    $("#messageInput").value = state.analysis.messageText;
    $("#replyInput").value = "";
    $("#diffAlert").hidden = true;
    const first = state.analysis.items.find((i) => i.span) || state.analysis.items[0];
    state.selectedSlot = first ? first.slot : null;
    renderWorkspace();
  }

  function runAnalyze() {
    const text = $("#messageInput").value.trim();
    if (!text) {
      showToast("Paste a client message first.");
      $("#messageInput").focus();
      return;
    }
    const rail = $("#progressRail");
    const bar = $("#progressBar");
    rail.hidden = false;
    bar.style.width = "18%";
    $("#analyzeBtn").disabled = true;

    setTimeout(() => { bar.style.width = "62%"; }, 110);
    setTimeout(() => { bar.style.width = "100%"; }, 230);
    setTimeout(() => {
      const matched = Data.PRESET_IDS.find((id) => Data.hydratePreset(id).messageText.trim() === text);
      state.analysis = matched ? Data.hydratePreset(matched) : Data.analyzeCustomMessage(text);
      state.replyApplied = false;
      state.editingSource = false;
      state.editingSlot = null;
      state.filter = "all";
      $("#replyInput").value = "";
      $("#diffAlert").hidden = true;
      const first = state.analysis.items.find((i) => i.span) || state.analysis.items[0];
      state.selectedSlot = first ? first.slot : null;
      rail.hidden = true;
      bar.style.width = "0%";
      $("#analyzeBtn").disabled = false;
      renderWorkspace();
      showToast(matched ? "Loaded verified sample offsets" : "Checked message locally");
    }, 360);
  }

  function setReplyOpen(open) {
    state.replyOpen = open;
    $("#replyComposer").hidden = !open;
    $("#toggleReplyBtn").setAttribute("aria-expanded", String(open));
    if (open) $("#replyInput").focus();
  }

  function applyReplyDiff() {
    const replyText = $("#replyInput").value.trim();
    if (!replyText) {
      showToast("Paste a follow-up reply first.");
      $("#replyInput").focus();
      return;
    }
    const a = state.analysis;
    a.replyText = replyText;
    state.replyApplied = true;
    let updated = 0, conflicts = 0, protectedLocked = 0;

    if (a.replyDiffRules && a.replyDiffRules.length && replyText === a.sampleReply.trim()) {
      for (const rule of a.replyDiffRules) {
        const target = a.items.find((i) => i.slot === rule.slot);
        if (!target) continue;
        if (target.locked) { protectedLocked++; continue; }
        const sp = Data.findSpan(replyText, rule.quote, "msg_2");
        if (rule.action === "update") {
          target.superseded = target.span ? `${target.span.messageId} [${target.span.start}:${target.span.end}]` : "Missing";
          target.status = rule.newStatus;
          target.value = rule.newValue;
          target.span = sp || target.span;
          target.guardNote = rule.guardNote;
          updated++;
        } else if (rule.action === "conflict") {
          target.conflict = { proposedValue: rule.proposedValue, conflictNote: rule.conflictNote, span: sp };
          conflicts++;
        }
      }
    } else {
      const parsed = Data.analyzeCustomMessage(replyText);
      for (const ri of parsed.items) {
        if (ri.status === "missing") continue;
        const target = a.items.find((i) => i.slot === ri.slot);
        if (!target) continue;
        if (target.locked) { protectedLocked++; continue; }
        const sp = ri.span ? { ...ri.span, messageId: "msg_2" } : null;
        if (target.status !== "confirmed") {
          target.superseded = target.span ? `${target.span.messageId} [${target.span.start}:${target.span.end}]` : "Missing";
          target.status = ri.status;
          target.value = ri.value;
          target.span = sp;
          target.guardNote = "Updated from msg_2.";
          updated++;
        } else if (ri.value !== target.value) {
          target.conflict = { proposedValue: ri.value, conflictNote: "Differs from msg_1.", span: sp };
          conflicts++;
        }
      }
    }

    const parts = [];
    if (updated) parts.push(`${updated} updated`);
    if (conflicts) parts.push(`${conflicts} conflict${conflicts > 1 ? "s" : ""}`);
    if (protectedLocked) parts.push(`${protectedLocked} locked untouched`);
    const notice = $("#diffAlert");
    notice.textContent = `msg_2 compared: ${parts.length ? parts.join(" · ") : "no new slot changes"}.`;
    notice.hidden = false;

    const first = a.items.find((i) => i.conflict || (i.span && i.span.messageId === "msg_2"));
    if (first) state.selectedSlot = first.slot;
    setReplyOpen(false);
    renderWorkspace();
  }

  function resetReplyDiff() {
    if (state.analysis.presetId !== "custom") {
      const locks = new Map(state.analysis.items.map((i) => [i.slot, i.locked]));
      state.analysis = Data.hydratePreset(state.analysis.presetId);
      state.analysis.items.forEach((i) => { if (locks.get(i.slot)) i.locked = true; });
    }
    state.replyApplied = false;
    $("#replyInput").value = "";
    $("#diffAlert").hidden = true;
    renderWorkspace();
  }

  /* -----------------------------------------------------------------------
     SIDE-BY-SIDE DEMO
     ----------------------------------------------------------------------- */
  function renderDemo() {
    const d = Data.hydrateDemo(state.demoId);
    $$("[data-demo]").forEach((b) => b.classList.toggle("active", b.dataset.demo === state.demoId));

    const spans = d.gated
      .filter((g) => g.span)
      .map((g) => ({
        key: g.id,
        label: g.slot,
        start: g.span.start,
        end: g.span.end,
        quote: g.span.quote,
        tone: g.status,
      }));
    const box = $("#demoSourceText");
    box.innerHTML = buildHighlightedHtml(d.text, spans, state.demoSelectedId);
    $$(".proof-span", box).forEach((m) => {
      m.addEventListener("click", () => {
        state.demoSelectedId = m.dataset.spanKey;
        renderDemo();
      });
    });

    $("#demoScoreboard").innerHTML = d.metrics.map((m) => `
      <div class="metric-cell">
        <span class="metric-lbl">${esc(m.label)}</span>
        <span class="metric-vals">
          <span class="m-raw">${esc(m.raw)}</span>
          <span class="m-arr">→</span>
          <span class="m-gated">${esc(m.gated)}</span>
        </span>
      </div>
    `).join("");

    $("#demoRawList").innerHTML = d.raw.map((r) => `
      <div class="diff-row diff-row-raw">
        <div class="diff-row-top">
          <span class="diff-slot">${esc(r.slot)}</span>
          <span class="diff-flag">${esc(r.flag)}</span>
        </div>
        <div class="diff-raw-callout">${esc(r.val)}</div>
        <p class="diff-note">${esc(r.note)}</p>
      </div>
    `).join("");

    $("#demoGatedList").innerHTML = d.gated.map((g) => `
      <div class="diff-row diff-row-gated${state.demoSelectedId === g.id ? " active" : ""}" role="button" tabindex="0" data-demo-item="${esc(g.id)}">
        <div class="diff-row-top">
          <span class="diff-slot">${esc(g.slot)}</span>
          <span class="status-label is-${g.status}"><span class="dot is-${g.status}" aria-hidden="true"></span>${statusWord(g.status)}</span>
        </div>
        <p class="diff-val">${esc(g.val)}</p>
        <p class="diff-note">${g.span ? `<span class="row-offset-inline has-span" style="margin-left:0">[${g.span.start}:${g.span.end}]</span> · ` : ""}${esc(g.note)}</p>
      </div>
    `).join("");

    $$("[data-demo-item]").forEach((el) => {
      const go = () => { state.demoSelectedId = el.dataset.demoItem; renderDemo(); };
      el.addEventListener("click", go);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); }
      });
    });
  }

  /* -----------------------------------------------------------------------
     VIEW & THEME CONTROLS
     ----------------------------------------------------------------------- */
  function switchView(view) {
    state.view = view;
    const isWs = view === "workspace";
    $("#viewWorkspace").hidden = !isWs;
    $("#viewDemo").hidden = isWs;
    $("#tabWorkspace").classList.toggle("active", isWs);
    $("#tabWorkspace").setAttribute("aria-selected", String(isWs));
    $("#tabDemo").classList.toggle("active", !isWs);
    $("#tabDemo").setAttribute("aria-selected", String(!isWs));
    if (!isWs) renderDemo();
  }

  function applyStyle() {
    const r = document.documentElement;
    r.setAttribute("data-theme", state.style.theme);
    r.setAttribute("data-accent", state.style.accent);
    r.setAttribute("data-status", state.style.status);
    r.setAttribute("data-font", state.style.font);
    r.setAttribute("data-radius", state.style.radius);

    const meta = THEME_META[state.style.theme] || THEME_META.obsidian;
    $("#themeNameLabel").textContent = meta.name;
    $("#popThemeMode").textContent = meta.mode;
    $("#popAccentName").textContent = ACCENT_NAMES[state.style.accent] || state.style.accent;

    $$("[data-quick-theme]").forEach((b) => b.classList.toggle("active", b.dataset.quickTheme === state.style.theme));
    $$("[data-theme-pick]").forEach((b) => b.classList.toggle("active", b.dataset.themePick === state.style.theme));
    $$("[data-accent-pick]").forEach((b) => b.classList.toggle("active", b.dataset.accentPick === state.style.accent));
    $$("[data-font-pick]").forEach((b) => b.classList.toggle("active", b.dataset.fontPick === state.style.font));
    $$("[data-radius-pick]").forEach((b) => b.classList.toggle("active", b.dataset.radiusPick === state.style.radius));
    $$("[data-status-pick]").forEach((b) => b.classList.toggle("active", b.dataset.statusPick === state.style.status));
    savePrefs();
  }

  function setPopover(open) {
    $("#customizePopover").hidden = !open;
    $("#popoverBackdrop").hidden = !open;
    $("#openCustomize").setAttribute("aria-expanded", String(open));
  }

  function init() {
    loadPrefs();
    applyStyle();
    $("#messageInput").value = state.analysis.messageText;
    renderWorkspace();

    $("#brandHome").addEventListener("click", (e) => { e.preventDefault(); switchView("workspace"); });
    $("#tabWorkspace").addEventListener("click", () => switchView("workspace"));
    $("#tabDemo").addEventListener("click", () => switchView("demo"));

    $("#presetSelect").addEventListener("change", (e) => loadPreset(e.target.value));
    $("#maskToggle").addEventListener("change", (e) => {
      state.maskPII = e.target.checked;
      renderSource();
    });

    $("#toggleEditSourceBtn").addEventListener("click", () => {
      state.editingSource = !state.editingSource;
      renderWorkspace();
      if (state.editingSource) $("#messageInput").focus();
    });
    $("#cancelEditSourceBtn").addEventListener("click", () => {
      state.editingSource = false;
      $("#messageInput").value = state.analysis.messageText;
      renderWorkspace();
    });
    $("#clearInputBtn").addEventListener("click", () => {
      $("#messageInput").value = "";
      $("#charCounter").textContent = "0 / 2000";
      $("#messageInput").focus();
    });
    $("#messageInput").addEventListener("input", () => {
      $("#charCounter").textContent = `${$("#messageInput").value.length} / 2000`;
    });
    $("#analyzeBtn").addEventListener("click", runAnalyze);

    // Reply dock
    $("#toggleReplyBtn").addEventListener("click", () => setReplyOpen(!state.replyOpen));
    $("#fillSampleReplyBtn").addEventListener("click", () => {
      if (!state.analysis.sampleReply) return;
      $("#replyInput").value = state.analysis.sampleReply;
      setReplyOpen(true);
    });
    $("#compareReplyBtn").addEventListener("click", applyReplyDiff);
    $("#resetReplyBtn").addEventListener("click", resetReplyDiff);

    // Right pane tabs & filters
    $$(".sub-tab").forEach((t) => {
      t.addEventListener("click", () => { state.rightTab = t.dataset.rtab; renderWorkspace(); });
    });
    $$(".f-btn").forEach((b) => {
      b.addEventListener("click", () => { state.filter = b.dataset.filter; renderWorkspace(); });
    });

    // Copy buttons
    $("#copyQuestionsBtn").addEventListener("click", async () => {
      const picked = state.analysis.questions.filter((q) => q.included && q.text.trim());
      if (!picked.length) return showToast("Select at least one question.");
      const txt = [
        "Hi — before I share a final quote, could you confirm these points?",
        "",
        ...picked.map((q, i) => `${i + 1}. ${q.text.trim()}`),
      ].join("\n");
      const ok = await copyText(txt, `Copied ${picked.length} questions`);
      if (ok) {
        const lbl = $("#copyQuestionsLabel");
        const prev = lbl.textContent;
        lbl.textContent = "Copied";
        setTimeout(() => { lbl.textContent = prev; }, 1600);
      }
    });

    $("#copyBriefBtn").addEventListener("click", async () => {
      const lines = state.analysis.items.map((it) => {
        const val = it.status === "missing" && !it.edited ? "To be confirmed" : it.value;
        return `- ${slotLabel(it.slot)} [${statusWord(it.status).toUpperCase()}${it.locked ? " · LOCKED" : ""}]: ${val}`;
      });
      await copyText(["# BriefReady Summary", "", ...lines].join("\n"), "Copied brief");
    });

    // Demo scenarios
    $$("[data-demo]").forEach((b) => {
      b.addEventListener("click", () => {
        state.demoId = b.dataset.demo;
        const d = Data.hydrateDemo(state.demoId);
        const first = d.gated.find((g) => g.span) || d.gated[0];
        state.demoSelectedId = first ? first.id : null;
        renderDemo();
      });
    });

    // Theme & customize popover
    $("#openCustomize").addEventListener("click", () => setPopover($("#customizePopover").hidden));
    $("#popoverBackdrop").addEventListener("click", () => setPopover(false));

    $$("[data-quick-theme]").forEach((b) => b.addEventListener("click", () => {
      state.style.theme = b.dataset.quickTheme;
      applyStyle();
    }));
    $$("[data-theme-pick]").forEach((b) => b.addEventListener("click", () => {
      state.style.theme = b.dataset.themePick;
      applyStyle();
    }));
    $$("[data-accent-pick]").forEach((b) => b.addEventListener("click", () => {
      state.style.accent = b.dataset.accentPick;
      applyStyle();
    }));
    $$("[data-font-pick]").forEach((b) => b.addEventListener("click", () => {
      state.style.font = b.dataset.fontPick;
      applyStyle();
    }));
    $$("[data-radius-pick]").forEach((b) => b.addEventListener("click", () => {
      state.style.radius = b.dataset.radiusPick;
      applyStyle();
    }));
    $$("[data-status-pick]").forEach((b) => b.addEventListener("click", () => {
      state.style.status = b.dataset.statusPick;
      applyStyle();
    }));
    $("#resetThemeBtn").addEventListener("click", () => {
      state.style = { theme: "obsidian", accent: "yellow", status: "refined", font: "sans", radius: "mid" };
      applyStyle();
      showToast("Reset to Obsidian default");
    });
    $("#copyTokensBtn").addEventListener("click", () => {
      const cs = getComputedStyle(document.documentElement);
      const css = [
        `:root { /* BriefReady: ${state.style.theme} / ${state.style.accent} */`,
        `  --bg: ${cs.getPropertyValue("--bg").trim()};`,
        `  --bg-rail: ${cs.getPropertyValue("--bg-rail").trim()};`,
        `  --bg-pane: ${cs.getPropertyValue("--bg-pane").trim()};`,
        `  --ink: ${cs.getPropertyValue("--ink").trim()};`,
        `  --border: ${cs.getPropertyValue("--border").trim()};`,
        `  --status-confirmed: ${cs.getPropertyValue("--status-confirmed").trim()};`,
        `  --status-unclear: ${cs.getPropertyValue("--status-unclear").trim()};`,
        `  --status-missing: ${cs.getPropertyValue("--status-missing").trim()};`,
        `  --proof-bg: ${cs.getPropertyValue("--proof-bg").trim()};`,
        `}`,
      ].join("\n");
      copyText(css, "Copied CSS tokens");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#customizePopover").hidden) {
        setPopover(false);
        $("#openCustomize").focus();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
