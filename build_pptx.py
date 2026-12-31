"""
Generate BriefReady-Round1.pptx strictly following the user's visual design spec:
  - Canvas: 13.333 x 7.5 in (16:9 widescreen)
  - Palette:
      Light bg: #F7F5F0   |  Text / Dark bg: #14171F
      Accent (highlight ONLY behind words or thin bars): #FFD84D
      Status ONLY (always paired with word):
        Confirmed #1E7B4F  |  Unclear #9A5B00  |  Missing #B3261E
  - Fonts: Inter Bold (36-44 pt headlines), Inter (16-20 pt body), JetBrains Mono (12-16 pt quotes/labels)
  - Hard floor: 12 pt minimum everywhere
  - Margins: 0.75 in left/right, 0.60 in top/bottom, 0.30 in card gap
  - Contrast dark slides: ONLY Slides 6 and 12
  - Left-aligned, ~1/3 empty space, <= ~90 words per slide, extra detail in Speaker Notes
"""

from pathlib import Path
from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

# ---- Strict Palette ----
BG_LIGHT = RGBColor(0xF7, 0xF5, 0xF0)
INK = RGBColor(0x14, 0x17, 0x1F)
CARD_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
CARD_DARK = RGBColor(0x1E, 0x22, 0x2D)
RULE_LIGHT = RGBColor(0xD8, 0xD4, 0xC9)
RULE_DARK = RGBColor(0x32, 0x38, 0x48)
MUTED_LIGHT = RGBColor(0x4E, 0x52, 0x5E)
MUTED_DARK = RGBColor(0xCC, 0xC9, 0xC1)
YELLOW = RGBColor(0xFF, 0xD8, 0x4D)
GREEN = RGBColor(0x1E, 0x7B, 0x4F)
AMBER = RGBColor(0x9A, 0x5B, 0x00)
RED = RGBColor(0xB3, 0x26, 0x1E)

FONT_SANS = "Inter"
FONT_MONO = "JetBrains Mono"

# ---- Geometry (inches) ----
SLIDE_W = 13.333
SLIDE_H = 7.500
MX = 0.75
MY = 0.60
CW = SLIDE_W - 2 * MX   # 11.833
CH = SLIDE_H - 2 * MY   # 6.300
GAP = 0.30

A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main"


def set_highlight(run, hex_val="FFD84D"):
    """Insert valid OOXML <a:highlight> on a text run so PowerPoint/Slides/Impress render exact word highlights."""
    rPr = run._r.get_or_add_rPr()
    for old in rPr.findall(f"{{{A_NS}}}highlight"):
        rPr.remove(old)
    hl = etree.Element(f"{{{A_NS}}}highlight")
    srgb = etree.SubElement(hl, f"{{{A_NS}}}srgbClr")
    srgb.set("val", hex_val)
    # Place before latin/ea/cs/sym/hlinkClick per CT_TextCharacterProperties sequence
    before_tags = {f"{{{A_NS}}}{t}" for t in (
        "uLnTx", "uLn", "uFillTx", "uFill", "latin", "ea", "cs", "sym", "hlinkClick", "hlinkMouseOver", "rtl", "extLst"
    )}
    inserted = False
    for idx, child in enumerate(list(rPr)):
        if child.tag in before_tags:
            rPr.insert(idx, hl)
            inserted = True
            break
    if not inserted:
        rPr.append(hl)


def set_slide_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, x, y, w, h, fill=None, line_color=None, line_pt=1.0, rounded=False, radius=0.04):
    stype = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(stype, Inches(x), Inches(y), Inches(w), Inches(h))
    if rounded and shp.adjustments:
        shp.adjustments[0] = radius
    if fill is not None:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    else:
        shp.fill.background()
    if line_color is not None:
        shp.line.color.rgb = line_color
        shp.line.width = Pt(line_pt)
    else:
        shp.line.fill.background()
    shp.shadow.inherit = False
    return shp


def add_textbox(slide, x, y, w, h, anchor=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0)
    tf.margin_right = Inches(0)
    tf.margin_top = Inches(0)
    tf.margin_bottom = Inches(0)
    tf.vertical_anchor = anchor
    return tf


def add_run(p, text, font=FONT_SANS, size=16, bold=False, italic=False, color=INK, highlight=None):
    r = p.add_run()
    r.text = text
    r.font.name = font
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.italic = italic
    r.font.color.rgb = color
    if highlight:
        set_highlight(r, highlight)
    return r


def add_header(slide, num, label, headline, dark=False):
    text_col = BG_LIGHT if dark else INK
    lbl_col = MUTED_DARK if dark else MUTED_LIGHT
    # Top mono label + slide number (12 pt exact floor)
    tf_lbl = add_textbox(slide, MX, MY, CW - 1.2, 0.30)
    p = tf_lbl.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    add_run(p, label.upper(), FONT_MONO, 12, bold=True, color=lbl_col)

    tf_num = add_textbox(slide, SLIDE_W - MX - 1.0, MY, 1.0, 0.30)
    pn = tf_num.paragraphs[0]
    pn.alignment = PP_ALIGN.RIGHT
    add_run(pn, f"{num:02d} / 12", FONT_MONO, 12, color=lbl_col)

    # Full-claim headline (Inter Bold 36-44 pt)
    tf_h = add_textbox(slide, MX, MY + 0.38, CW, 0.92)
    ph = tf_h.paragraphs[0]
    ph.alignment = PP_ALIGN.LEFT
    ph.line_spacing = 1.08
    add_run(ph, headline, FONT_SANS, 38, bold=True, color=text_col)

    # Thin highlighter accent rule (short, left-aligned)
    add_rect(slide, MX, MY + 1.26, 0.95, 0.06, fill=YELLOW)


def add_notes(slide, text):
    ns = slide.notes_slide
    ns.notes_text_frame.text = text.strip()


def add_table_cell(cell, text, font=FONT_SANS, size=14, bold=False, color=INK, fill=None, align=PP_ALIGN.LEFT, pad_lr=0.14, pad_tb=0.09):
    cell.margin_left = Inches(pad_lr)
    cell.margin_right = Inches(pad_lr)
    cell.margin_top = Inches(pad_tb)
    cell.margin_bottom = Inches(pad_tb)
    cell.vertical_anchor = MSO_ANCHOR.MIDDLE
    if fill is not None:
        cell.fill.solid()
        cell.fill.fore_color.rgb = fill
    else:
        cell.fill.background()
    tf = cell.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    add_run(p, text, font, size, bold=bold, color=color)


def set_cell_borders(cell, top=None, bottom=None, left=None, right=None, w_pt=1.0):
    tcPr = cell._tc.get_or_add_tcPr()
    emu = str(int(w_pt * 12700))
    for side, col in (("lnL", left), ("lnR", right), ("lnT", top), ("lnB", bottom)):
        for old in tcPr.findall(f"{{{A_NS}}}{side}"):
            tcPr.remove(old)
        ln = etree.SubElement(tcPr, f"{{{A_NS}}}{side}")
        ln.set("w", emu)
        ln.set("cap", "flat")
        ln.set("cmpd", "sng")
        ln.set("algn", "ctr")
        if col is None:
            etree.SubElement(ln, f"{{{A_NS}}}noFill")
        else:
            sf = etree.SubElement(ln, f"{{{A_NS}}}solidFill")
            sc = etree.SubElement(sf, f"{{{A_NS}}}srgbClr")
            sc.set("val", f"{col[0]:02X}{col[1]:02X}{col[2]:02X}")


def build_deck(out_path: Path):
    prs = Presentation()
    prs.slide_width = Inches(SLIDE_W)
    prs.slide_height = Inches(SLIDE_H)
    blank = prs.slide_layouts[6]

    # =========================================================
    # SLIDE 1 — TITLE (Light, large name left, 1 highlight)
    # =========================================================
    s1 = prs.slides.add_slide(blank)
    set_slide_bg(s1, BG_LIGHT)

    tf = add_textbox(s1, MX, MY + 0.1, CW, 0.35)
    add_run(tf.paragraphs[0], "ROUND 1 · THE PLAN", FONT_MONO, 13, bold=True, color=MUTED_LIGHT)

    # Large brand name left
    tf = add_textbox(s1, MX, 1.85, 9.8, 1.25)
    add_run(tf.paragraphs[0], "BriefReady", FONT_SANS, 72, bold=True, color=INK)

    # Single yellow-highlighted phrase
    tf = add_textbox(s1, MX, 3.22, 9.4, 0.95)
    p = tf.paragraphs[0]
    p.line_spacing = 1.2
    add_run(p, "Every line has a ", FONT_SANS, 26, bold=True, color=INK)
    add_run(p, " source span ", FONT_SANS, 26, bold=True, color=INK, highlight="FFD84D")
    add_run(p, " — or says “To be confirmed.”", FONT_SANS, 26, bold=True, color=INK)

    tf = add_textbox(s1, MX, 4.30, 8.2, 0.8)
    p = tf.paragraphs[0]
    p.line_spacing = 1.35
    add_run(p, "Turns one messy client message into a brief you can trust before you quote.", FONT_SANS, 19, color=MUTED_LIGHT)

    # Subtle bottom rule + meta
    add_rect(s1, MX, SLIDE_H - MY - 0.62, CW, 0.015, fill=RULE_LIGHT)
    tf = add_textbox(s1, MX, SLIDE_H - MY - 0.42, CW, 0.38)
    add_run(tf.paragraphs[0], "Team [Name]   ·   [Members]   ·   [Event]   ·   [Date]", FONT_MONO, 13, color=MUTED_LIGHT)

    add_notes(s1, """
SPEAKER NOTES (~20s):
Introduce BriefReady as our Round 1 plan. State the single core contract clearly: every confirmed line must point to a live character span in the client's message — otherwise it says "To be confirmed."
BEFORE SUBMITTING (Rule 17): Replace Team [Name], [Members], [Event], and [Date] with real information.
""")

    # =========================================================
    # SLIDE 2 — PROBLEM (Huge client message, vague highlighted)
    # =========================================================
    s2 = prs.slides.add_slide(blank)
    set_slide_bg(s2, BG_LIGHT)
    add_header(s2, 2, "Problem", "One vague request hides five costly gaps.")

    # Huge client quote card with yellow highlighter behind vague words
    add_rect(s2, MX, 2.25, CW, 1.55, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
    add_rect(s2, MX, 2.25, 0.09, 1.55, fill=YELLOW)

    tf_m = add_textbox(s2, MX + 0.40, 2.48, CW - 0.80, 0.32)
    add_run(tf_m.paragraphs[0], "INCOMING MESSAGE · WHATSAPP / EMAIL", FONT_MONO, 12, color=MUTED_LIGHT)

    tf_q = add_textbox(s2, MX + 0.40, 2.84, CW - 0.80, 0.78)
    pq = tf_q.paragraphs[0]
    add_run(pq, "“Build a ", FONT_MONO, 32, bold=True, color=INK)
    add_run(pq, " modern ", FONT_MONO, 32, bold=True, color=INK, highlight="FFD84D")
    add_run(pq, " website ", FONT_MONO, 32, bold=True, color=INK)
    add_run(pq, " quickly ", FONT_MONO, 32, bold=True, color=INK, highlight="FFD84D")
    add_run(pq, ".”", FONT_MONO, 32, bold=True, color=INK)

    # Five short assumptions row (left-aligned, status word + colour)
    gaps = [
        ("MISSING", RED, "Pages", "How many?"),
        ("MISSING", RED, "Scope", "What must it do?"),
        ("MISSING", RED, "Content", "Who supplies it?"),
        ("UNCLEAR", AMBER, "Date", "What is “quickly”?"),
        ("MISSING", RED, "Done", "What counts as finished?"),
    ]
    gw = (CW - 4 * GAP) / 5
    gy = 4.25
    for i, (status, scol, title, sub) in enumerate(gaps):
        gx = MX + i * (gw + GAP)
        add_rect(s2, gx, gy, gw, 1.56, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.05)
        add_rect(s2, gx, gy, gw, 0.06, fill=scol)
        tf = add_textbox(s2, gx + 0.18, gy + 0.22, gw - 0.36, 1.22)
        p0 = tf.paragraphs[0]
        add_run(p0, status, FONT_MONO, 12, bold=True, color=scol)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(8)
        add_run(p1, title, FONT_SANS, 18, bold=True, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(4)
        add_run(p2, sub, FONT_SANS, 16, color=MUTED_LIGHT)

    # Bottom takeaway
    add_rect(s2, MX, 6.18, 0.09, 0.42, fill=YELLOW)
    tf = add_textbox(s2, MX + 0.24, 6.18, CW - 0.3, 0.42, anchor=MSO_ANCHOR.MIDDLE)
    add_run(tf.paragraphs[0], "Guessing silently leads to rework, unpaid hours, and client disputes.", FONT_SANS, 18, bold=True, color=INK)

    add_notes(s2, """
SPEAKER NOTES (~30s):
Freelancers receive informal messages like this by WhatsApp or email — not neat PRDs. Six words, zero settled decisions: 1-page landing vs. 10-page site, static brochure vs. booking/CMS/payments, who provides copy/photos/logo/hosting, hard launch date vs. flexible week, and revision cap/approver/handover.
Even general AI chatbots make this worse when they sound confident while silently inventing missing details.
""")

    # =========================================================
    # SLIDE 3 — EVIDENCE (Four big numbers, sources underneath)
    # =========================================================
    s3 = prs.slides.add_slide(blank)
    set_slide_bg(s3, BG_LIGHT)
    add_header(s3, 3, "Evidence", "Weak briefs waste budgets and drive unpaid work.")

    stats = [
        ("79% vs 6%", "Marketers vs agencies saying briefs are good", "BetterBriefs, 2025 (n=1,034)"),
        ("~1/3", "Marketing budget wasted on poor briefs", "BetterBriefs/IPA, 2021 (n=1,700+)"),
        ("57%", "Agencies losing $1K–$5K/mo to unbilled work", "Ignition, May 2025 (n=273)"),
        ("42%", "Self-employed working 5+ unpaid hrs/week", "Accountancy Partnership, 2025 (n=1,060)"),
    ]
    cw2 = (CW - GAP) / 2
    ch2 = 1.65
    for idx, (num_txt, desc, src) in enumerate(stats):
        col = idx % 2
        row = idx // 2
        sx = MX + col * (cw2 + GAP)
        sy = 2.25 + row * (ch2 + GAP)
        add_rect(s3, sx, sy, cw2, ch2, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
        tf = add_textbox(s3, sx + 0.30, sy + 0.22, cw2 - 0.60, ch2 - 0.36)
        p0 = tf.paragraphs[0]
        add_run(p0, num_txt, FONT_SANS, 42, bold=True, color=INK)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(4)
        add_run(p1, desc, FONT_SANS, 16, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(6)
        add_run(p2, src, FONT_MONO, 12, color=MUTED_LIGHT)

    # Interview placeholder strip + short caveat
    add_rect(s3, MX, 6.08, 0.09, 0.44, fill=YELLOW)
    tf = add_textbox(s3, MX + 0.24, 6.05, CW - 0.24, 0.48, anchor=MSO_ANCHOR.MIDDLE)
    p = tf.paragraphs[0]
    add_run(p, "Interviews: ", FONT_MONO, 13, bold=True, color=INK)
    add_run(p, "[N] freelancers, [X of N] unpaid rework. “[Real quote]”", FONT_MONO, 13, color=INK)
    tf_c = add_textbox(s3, MX, 6.56, CW, 0.30)
    add_run(tf_c.paragraphs[0], "Caveat: macro surveys show context, not solo causation.", FONT_MONO, 12, color=MUTED_LIGHT)

    add_notes(s3, """
SPEAKER NOTES (~40s) — ALL VERIFIED PRIMARY SOURCES:
1. BetterBriefs / BetterIdeas 2025 (n=1,034 across 54 countries): 79% of marketers think they write good briefs vs only 6% of creative agencies. Also >80% vs 7% on clear & concise language; 9 in 10 marketers admit briefs change post-briefing; 69% of marketers and 73% of agencies say re-briefs happen too often; 30% global wasted budget (37% APAC). Source: https://www.marketing-interactive.com/survey-marketers-feel-good-about-writing-briefs-only-6-of-agencies-agree
2. BetterBriefs / IPA 2021 (1,700+ across 70+ countries): 80% marketers vs 10% agencies; ~33% (one-third) of marketing budget estimated wasted. Source: https://ipa.co.uk/news/betterbriefs
3. Ignition 2025 Agency Pricing & Cash Flow Report (May 22, 2025; n=273 US agency leaders): 57% lose $1,000–$5,000/mo on unbilled work, and another 30% lose >$5,000/mo; 78% rarely or only sometimes charge for out-of-scope work. Source: https://www.ignitionapp.com/news/2025-agency-pricing-cashflow-report
4. The Accountancy Partnership "Industry Frustration Report" (2025 data, published 20 Apr 2026; n=1,060 UK self-employed): 42% work 5+ unpaid hrs/wk. In creative & digital specifically, nearly half do 5+ unpaid hrs/wk and 53.8% of those work 10+ hrs/wk; 16.2% lost clients due to unclear communication. Source: https://www.theaccountancy.co.uk/business-news/the-industry-frustration-report-335854.html
5. Additional context: PMI Pulse of the Profession 2026 reports 31% of complex projects miss full scope of intended benefits (up from 12% in 2024).
6. Note on untraceable stats avoided: we intentionally excluded the widely circulated blog figure "67% of freelancers absorb scope creep" and stale PMI 2018 "52%".
RULE 17: Fill [N], [X of N], and [Real quote] with genuine interview data before submitting!
""")

    # =========================================================
    # SLIDE 4 — USERS (Two user cards, needs listed below)
    # =========================================================
    s4 = prs.slides.add_slide(blank)
    set_slide_bg(s4, BG_LIGHT)
    add_header(s4, 4, "Target users", "Built for quoting fast — with zero PM setup.")

    ucw = (CW - GAP) / 2
    users = [
        ("PRIMARY", "Freelance web devs & designers", "First requests arrive via WhatsApp, email, or Slack — before any proposal or contract exists."),
        ("SECONDARY", "Small studios (2–10, no PM)", "Founder chats and quotes; a teammate builds. Informal handoffs multiply unspoken assumptions."),
    ]
    for i, (tag, title, body) in enumerate(users):
        ux = MX + i * (ucw + GAP)
        add_rect(s4, ux, 2.30, ucw, 2.05, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
        add_rect(s4, ux, 2.30, ucw, 0.07, fill=YELLOW if i == 0 else INK)
        tf = add_textbox(s4, ux + 0.30, 2.58, ucw - 0.60, 1.55)
        add_run(tf.paragraphs[0], tag, FONT_MONO, 12, bold=True, color=MUTED_LIGHT)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(10)
        add_run(p1, title, FONT_SANS, 22, bold=True, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(10)
        p2.line_spacing = 1.3
        add_run(p2, body, FONT_SANS, 17, color=MUTED_LIGHT)

    # Needs listed below (thin rule + left-aligned list)
    add_rect(s4, MX, 4.78, CW, 0.015, fill=RULE_LIGHT)
    tf_nl = add_textbox(s4, MX, 4.94, CW, 0.30)
    add_run(tf_nl.paragraphs[0], "PRE-QUOTE NEEDS", FONT_MONO, 12, bold=True, color=MUTED_LIGHT)

    needs = [
        ("01", "Know what is actually agreed — before quoting."),
        ("02", "Spot missing pages, content, dates, and budget."),
        ("03", "Ask politely without sounding difficult."),
        ("04", "Finish in under 2 minutes, no login."),
    ]
    for i, (idx_s, text) in enumerate(needs):
        col = i % 2
        row = i // 2
        nx = MX + col * (ucw + GAP)
        ny = 5.38 + row * 0.66
        tf = add_textbox(s4, nx, ny, ucw, 0.52, anchor=MSO_ANCHOR.MIDDLE)
        p = tf.paragraphs[0]
        add_run(p, f"{idx_s} ", FONT_MONO, 14, bold=True, color=INK, highlight="FFD84D")
        add_run(p, f" {text}", FONT_SANS, 17, color=INK)

    add_notes(s4, """
SPEAKER NOTES (~25s):
Organisational setting (explicit Round 1 requirement): BriefReady lives inside the fragile 10-minute pre-quote window — after the first informal client message arrives and before any proposal, contract, invoice, or project management board exists. There is no dedicated PM, no ticketing tool, and no client portal setup yet.
For small 2–10 person studios, scoping ambiguity hits twice: once when the founder replies hastily, and again when the builder inherits the message.
""")

    # =========================================================
    # SLIDE 5 — SOLUTION (Four equal cards)
    # =========================================================
    s5 = prs.slides.add_slide(blank)
    set_slide_bg(s5, BG_LIGHT)
    add_header(s5, 5, "Solution", "Paste one message. Get four auditable outputs.")

    sol_w = (CW - 3 * GAP) / 4
    cards = [
        ("01", "Review", "Every point labeled Confirmed, Unclear, or Missing beside the original message."),
        ("02", "Proof", "Click any line to highlight the client’s exact quoted character span."),
        ("03", "Editable brief", "Confirmed facts only. Unresolved fields stay marked To be confirmed."),
        ("04", "≤5 questions", "Ranked blockers first, ready to copy and send in your own chat."),
    ]
    for i, (k, title, body) in enumerate(cards):
        cx = MX + i * (sol_w + GAP)
        add_rect(s5, cx, 2.35, sol_w, 3.10, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
        add_rect(s5, cx, 2.35, sol_w, 0.08, fill=YELLOW if i == 1 else INK)
        tf = add_textbox(s5, cx + 0.24, 2.66, sol_w - 0.48, 2.55)
        add_run(tf.paragraphs[0], k, FONT_MONO, 13, bold=True, color=MUTED_LIGHT)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(14)
        add_run(p1, title, FONT_SANS, 22, bold=True, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(12)
        p2.line_spacing = 1.35
        add_run(p2, body, FONT_SANS, 16, color=MUTED_LIGHT)

    # Bottom value line with yellow highlight
    tf = add_textbox(s5, MX, 5.95, CW, 0.55, anchor=MSO_ANCHOR.MIDDLE)
    p = tf.paragraphs[0]
    add_run(p, "Quote from ", FONT_SANS, 20, bold=True, color=INK)
    add_run(p, " agreed facts ", FONT_SANS, 20, bold=True, color=INK, highlight="FFD84D")
    add_run(p, " — not polite guesses.", FONT_SANS, 20, bold=True, color=INK)

    add_notes(s5, """
SPEAKER NOTES (~25s):
Why cap questions at 5 when 6+ checklist fields might be missing? Because sending a 15-question form causes client reply fatigue and delays quoting. Internally, our 8-slot checklist keeps every missing field visible as "To be confirmed" — while the copyable message groups related questions and sends only the top 5 quoting blockers first (deadline/scope before nice-to-haves).
""")

    # =========================================================
    # SLIDE 6 — DIFFERENCE (DARK #14171F)
    # =========================================================
    s6 = prs.slides.add_slide(blank)
    set_slide_bg(s6, INK)
    add_header(s6, 6, "Difference", "A real quote can still be a wrong claim.", dark=True)

    # Yellow-highlighted trap quote
    add_rect(s6, MX, 2.22, CW, 0.92, fill=CARD_DARK, line_color=RULE_DARK, line_pt=1.0, rounded=True, radius=0.04)
    tf = add_textbox(s6, MX + 0.30, 2.22, CW - 0.60, 0.92, anchor=MSO_ANCHOR.MIDDLE)
    p = tf.paragraphs[0]
    add_run(p, "Client wrote: “", FONT_MONO, 20, color=BG_LIGHT)
    add_run(p, " maybe Meta ads ", FONT_MONO, 20, bold=True, color=INK, highlight="FFD84D")
    add_run(p, "”  →  Verbatim quote, still NOT Confirmed.", FONT_MONO, 19, color=BG_LIGHT)

    # Compact 4x5 comparison table
    tbl_shape = s6.shapes.add_table(5, 4, Inches(MX), Inches(3.48), Inches(CW), Inches(2.55))
    tbl = tbl_shape.table
    widths = [3.55, 2.55, 2.95, 2.783]
    for ci, w in enumerate(widths):
        tbl.columns[ci].width = Inches(w)
    headers = ["Capability", "Chatbots", "PM / Brief tools", "BriefReady"]
    for ci, htxt in enumerate(headers):
        cell = tbl.cell(0, ci)
        is_ours = ci == 3
        add_table_cell(
            cell, htxt, FONT_MONO, 13, bold=True,
            color=INK if is_ours else MUTED_DARK,
            fill=YELLOW if is_ours else CARD_DARK,
            pad_lr=0.18, pad_tb=0.10
        )
        set_cell_borders(cell, top=None, left=None, right=None, bottom=RULE_DARK, w_pt=1.0)

    rows = [
        ("Zero login setup", "Account", "Suite / login", "Yes — paste & go"),
        ("Code-checked span", "Only prompted", "Not stated", "Yes — exact offsets"),
        ("Hedge & reply diff", "Manual", "Approval link", "Yes — locked edits"),
        ("Eval report", "None", "None", "Vitest ablation"),
    ]
    for ri, rdata in enumerate(rows, start=1):
        for ci, val in enumerate(rdata):
            cell = tbl.cell(ri, ci)
            is_ours = ci == 3
            add_table_cell(
                cell, val, FONT_SANS, 16, bold=(ci == 0 or is_ours),
                color=BG_LIGHT if (ci == 0 or is_ours) else MUTED_DARK,
                fill=CARD_DARK if is_ours else None,
                pad_lr=0.18, pad_tb=0.10
            )
            set_cell_borders(cell, top=None, left=None, right=None, bottom=RULE_DARK, w_pt=1.0)

    tf_f = add_textbox(s6, MX, 6.26, CW, 0.56)
    p = tf_f.paragraphs[0]
    p.line_spacing = 1.25
    add_run(
        p,
        "Public descriptions only. Other BriefReady repos exist; our edge is offset spans, locked edits, and ablation.",
        FONT_MONO, 12, color=MUTED_DARK
    )

    add_notes(s6, """
SPEAKER NOTES (~35s) — HONEST COMPETITIVE AUDIT:
Be upfront! Judges searching "BriefReady" will find multiple public GitHub/event builds:
- ShreyaSingh0210/BriefReady (quote checks, conflict flags, natural-language replies, demo/live mode)
- Parshv-collab/BriefReady (guided 1-question-at-a-time client interview, contradiction detection, provenance)
- aryantyagi2211/briefready (English/Hinglish chats, masks emails & phones before AI call)
- Nikhi00718/briefready (deterministic Quote Lock, Number Guard, slot keyword cue check)
- Paid/suite comparables: HoneyBook ($19–$66/mo), Bonsai ($17–$52/mo), Wethos (proposals/contracts/invoicing, login & setup).
- Briefly (Contra post, Oct 21, 2026, Base44 app): authenticated workspace, AI brief analysis, saved plans, client review/approval links — no mention of exact quote spans, hedge guard, or reply diffs.

Why our wedge is distinct: combining (1) character-offset provenance {messageId, start, end, origin}, (2) a non-destructive downgrade/edit-lock state machine where manual edits are never silently overwritten by client replies, and (3) a reproducible raw-LLM vs. gated Vitest ablation benchmark. (Zero code copied from other repos — Rule 9.)
""")

    # =========================================================
    # SLIDE 7 — EXAMPLE (Message left, labelled results right)
    # =========================================================
    s7 = prs.slides.add_slide(blank)
    set_slide_bg(s7, BG_LIGHT)
    add_header(s7, 7, "Worked example", "Dental clinic demo: every claim linked to words.")

    left_w = 5.30
    right_x = MX + left_w + GAP
    right_w = CW - left_w - GAP  # 6.233

    # Left: Original message card with yellow highlights
    add_rect(s7, MX, 2.25, left_w, 2.65, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
    add_rect(s7, MX, 2.25, 0.08, 2.65, fill=YELLOW)
    tf = add_textbox(s7, MX + 0.28, 2.48, left_w - 0.50, 2.25)
    add_run(tf.paragraphs[0], "CLIENT MESSAGE · msg_1", FONT_MONO, 12, bold=True, color=MUTED_LIGHT)
    pm = tf.add_paragraph()
    pm.space_before = Pt(12)
    pm.line_spacing = 1.42
    add_run(pm, "“We need a ", FONT_MONO, 15, color=INK)
    add_run(pm, "modern", FONT_MONO, 15, bold=True, color=INK, highlight="FFD84D")
    add_run(pm, " website for our dental clinic ", FONT_MONO, 15, color=INK)
    add_run(pm, "quickly, ideally before our new branch opens next month", FONT_MONO, 15, bold=True, color=INK, highlight="FFD84D")
    add_run(pm, ". Let patients book appointments online. We have our logo already.”", FONT_MONO, 15, color=INK)

    # Compact Reply card under msg_1
    add_rect(s7, MX, 5.15, left_w, 0.92, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
    add_rect(s7, MX, 5.15, 0.08, 0.92, fill=AMBER)
    tf = add_textbox(s7, MX + 0.28, 5.27, left_w - 0.50, 0.72)
    add_run(tf.paragraphs[0], "CLIENT REPLY · msg_2", FONT_MONO, 12, bold=True, color=AMBER)
    pr = tf.add_paragraph()
    pr.space_before = Pt(4)
    add_run(pr, "“15 Feb soft launch. 5 pages. WhatsApp link v1.”", FONT_MONO, 13, color=INK)

    # Right: Labelled status results (4 crisp rows)
    ex_rows = [
        ("CONFIRMED", GREEN, "Online booking; has logo"),
        ("UNCLEAR", AMBER, "“modern” · “ideally next month”"),
        ("MISSING", RED, "Pages, content, budget, approver"),
        ("REPLY DIFF", INK, "15 Feb updated · booking conflict"),
    ]
    ry = 2.25
    rh = 0.85
    rgap = 0.14
    for i, (lbl, col, text) in enumerate(ex_rows):
        y = ry + i * (rh + rgap)
        add_rect(s7, right_x, y, right_w, rh, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
        add_rect(s7, right_x, y, 0.09, rh, fill=YELLOW if i == 3 else col)
        tf = add_textbox(s7, right_x + 0.26, y, 1.55, rh, anchor=MSO_ANCHOR.MIDDLE)
        add_run(tf.paragraphs[0], lbl, FONT_MONO, 12, bold=True, color=col)
        tf2 = add_textbox(s7, right_x + 1.80, y, right_w - 2.02, rh, anchor=MSO_ANCHOR.MIDDLE)
        add_run(tf2.paragraphs[0], text, FONT_SANS, 16, bold=(i == 3), color=INK)

    # Bottom Q1 bar
    add_rect(s7, MX, 6.26, CW, 0.54, fill=INK, rounded=True, radius=0.06)
    tf = add_textbox(s7, MX + 0.24, 6.26, CW - 0.48, 0.54, anchor=MSO_ANCHOR.MIDDLE)
    p = tf.paragraphs[0]
    add_run(p, " Q1 ", FONT_MONO, 12, bold=True, color=INK, highlight="FFD84D")
    add_run(p, " “Branch opening date — hard or soft launch?”", FONT_MONO, 13, color=BG_LIGHT)

    add_notes(s7, """
SPEAKER NOTES (~40s) — EXACT OFFSETS & FULL RANKED Q1–Q5:
Verified character offsets on msg_1 (len 168):
- "modern" -> msg_1 [10:16] (Unclear: subjective style)
- "quickly, ideally before our new branch opens next month" -> msg_1 [47:102] (Unclear: hedge "ideally" + relative date)
- "Let patients book appointments online." -> msg_1 [104:142] (Confirmed initially -> Conflicted after msg_2 says "WhatsApp link for v1")
- "We have our logo already." -> msg_1 [143:168] (Confirmed; can be User-Locked with manual note "SVG supplied")

Full msg_2 reply (len 148): "New branch opens 15 Feb — soft launch, not a hard deadline. Keep it to 5 pages. Actually booking can be a WhatsApp link for v1, not a custom portal."
- Deadline upgraded Unclear -> Confirmed (msg_2 [0:59]); prior msg_1 hedge kept as Superseded in trail.
- Pages resolved Missing -> Confirmed (msg_2 [60:79]).
- Booking flagged Conflict (msg_1 [104:142] vs msg_2 [80:148]).

All 5 prioritised questions (capped at 5, blockers first):
Q1. What date does the new branch open, and is 15 Feb a hard deadline or soft launch?
Q2. How many pages do you need, and should booking be a custom portal or an embedded/WhatsApp link?
Q3. Beyond your logo, who provides the written copy and clinic photos?
Q4. Could you share 2–3 websites that feel "modern" to you, and what counts as launch-ready?
Q5. What is your target budget, how many revision rounds are included, and who gives final sign-off?
""")

    # =========================================================
    # SLIDE 8 — WORKFLOW (One row of steps with arrows)
    # =========================================================
    s8 = prs.slides.add_slide(blank)
    set_slide_bg(s8, BG_LIGHT)
    add_header(s8, 8, "Workflow", "AI drafts. Code checks. Humans decide.")

    steps = [
        ("01", "Paste", "Raw message", INK),
        ("02", "Extract", "Claude JSON", YELLOW),
        ("03", "Check", "Spans & hedges", GREEN),
        ("04", "Review", "Edit or lock", INK),
        ("05", "Reply diff", "Paste answer", GREEN),
        ("06", "Copy", "Q1–Q5 / brief", INK),
    ]
    arrow_w = 0.28
    step_w = (CW - 5 * arrow_w) / 6   # ~1.739 in each
    sy = 2.90
    sh = 1.95
    for i, (num_s, title, sub, top_col) in enumerate(steps):
        sx = MX + i * (step_w + arrow_w)
        add_rect(s8, sx, sy, step_w, sh, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.05)
        add_rect(s8, sx, sy, step_w, 0.08, fill=top_col)
        tf = add_textbox(s8, sx + 0.16, sy + 0.24, step_w - 0.32, sh - 0.36)
        add_run(tf.paragraphs[0], num_s, FONT_MONO, 12, bold=True, color=MUTED_LIGHT)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(14)
        add_run(p1, title, FONT_SANS, 18, bold=True, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(8)
        add_run(p2, sub, FONT_SANS, 16, color=MUTED_LIGHT)

        if i < len(steps) - 1:
            ax = sx + step_w
            tf_a = add_textbox(s8, ax, sy, arrow_w, sh, anchor=MSO_ANCHOR.MIDDLE)
            pa = tf_a.paragraphs[0]
            pa.alignment = PP_ALIGN.CENTER
            add_run(pa, "→", FONT_SANS, 20, bold=True, color=INK)

    # Color key line (mono 12 pt)
    tf_k = add_textbox(s8, MX, 5.20, CW, 0.32)
    pk = tf_k.paragraphs[0]
    add_run(pk, "YELLOW BAR = AI STEP    ·    GREEN BAR = DETERMINISTIC CODE    ·    DARK BAR = HUMAN ACTION", FONT_MONO, 12, color=MUTED_LIGHT)

    add_rect(s8, MX, 5.95, 0.09, 0.50, fill=YELLOW)
    tf = add_textbox(s8, MX + 0.24, 5.95, CW - 0.30, 0.50, anchor=MSO_ANCHOR.MIDDLE)
    add_run(tf.paragraphs[0], "Nothing is sent automatically. Manual edits stay locked when client replies arrive.", FONT_SANS, 18, bold=True, color=INK)

    add_notes(s8, """
SPEAKER NOTES (~20s):
Walk left to right across the single-row loop:
1. Paste raw WhatsApp/email/Slack text (optional local email/phone mask before API call).
2. Claude returns structured quote-first JSON.
3. Deterministic code checks offsets, hedges, negation, numbers, conflicts, and 8-slot gaps.
4. Human reviews, edits, reclassifies, deletes, or locks items confirmed by phone.
5. Paste the client's reply — diff engine updates open slots and flags contradictions without overwriting locked edits.
6. Copy ranked Q1–Q5 or the final editable brief. Nothing ever sends automatically.
""")

    # =========================================================
    # SLIDE 9 — TECHNICAL PLAN (4-step diagram + thin stack strip)
    # =========================================================
    s9 = prs.slides.add_slide(blank)
    set_slide_bg(s9, BG_LIGHT)
    add_header(s9, 9, "Technical plan", "Deterministic code catches what LLMs guess.")

    stages = [
        ("01 · AI", YELLOW, "Extract", "Quote-first JSON via Zod v4 schema."),
        ("02 · CODE", GREEN, "Verify", "Exact character-offset match in input."),
        ("03 · CODE", GREEN, "Guard", "Hedge, negation, number & conflict checks."),
        ("04 · CODE", GREEN, "Diff & gaps", "8-slot checklist + locked reply merge."),
    ]
    sw = (CW - 3 * GAP) / 4
    sy = 2.34
    sh = 2.34
    for i, (tag, top_col, title, body) in enumerate(stages):
        sx = MX + i * (sw + GAP)
        add_rect(s9, sx, sy, sw, sh, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
        add_rect(s9, sx, sy, sw, 0.08, fill=top_col)
        tf = add_textbox(s9, sx + 0.22, sy + 0.24, sw - 0.44, sh - 0.34)
        add_run(tf.paragraphs[0], tag, FONT_MONO, 12, bold=True, color=GREEN if top_col == GREEN else INK)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(12)
        add_run(p1, title, FONT_SANS, 22, bold=True, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(10)
        p2.line_spacing = 1.32
        add_run(p2, body, FONT_SANS, 16, color=MUTED_LIGHT)
        if i < 3:
            tf_a = add_textbox(s9, sx + sw, sy, GAP, sh, anchor=MSO_ANCHOR.MIDDLE)
            pa = tf_a.paragraphs[0]
            pa.alignment = PP_ALIGN.CENTER
            add_run(pa, "→", FONT_SANS, 20, bold=True, color=INK)

    # Thin tech stack strip
    add_rect(s9, MX, 5.08, CW, 0.62, fill=INK, rounded=True, radius=0.06)
    tf = add_textbox(s9, MX + 0.24, 5.08, CW - 0.48, 0.62, anchor=MSO_ANCHOR.MIDDLE)
    p = tf.paragraphs[0]
    add_run(p, " STACK ", FONT_MONO, 12, bold=True, color=INK, highlight="FFD84D")
    add_run(p, "   Next.js · TypeScript · Zod v4 · Claude API · Vitest · Vercel · No DB", FONT_MONO, 13, color=BG_LIGHT)

    # Concise research citation line
    tf_r = add_textbox(s9, MX, 6.02, CW, 0.62)
    p = tf_r.paragraphs[0]
    p.line_spacing = 1.32
    add_run(p, "Why hybrid? ", FONT_SANS, 16, bold=True, color=INK)
    add_run(
        p,
        "LLMs guess (Kalai 2025); rules alone miss nuance (Femmer 2016: 59%P/82%R).",
        FONT_SANS, 16, color=MUTED_LIGHT
    )

    add_notes(s9, """
SPEAKER NOTES (~40s) — FULL TECHNICAL CONTRACT:
- Claude API (2026 GA structured outputs): output_config.format with zodOutputFormat(schema) from @anthropic-ai/sdk/helpers/zod (requires Zod v4+) via client.messages.parse().
- Fixed 8-slot checklist: Goal, Quantities/Pages, Core Features, Content Owner, Deadline, Budget, Revisions, Approver & Done.
- Integrations: None required (no Gmail/Slack OAuth, no auth, no user-data DB).
- Data sources: user-pasted text + team-authored 8-slot checklist + 25–30 original, labeled synthetic/anonymised test cases (clean, hedged, negated, numeric-approx, conflicted, multi-turn reply, prompt-injection).
- Reliability & Vercel serverless guardrails: server-only API key, stateless Vercel WAF/KV IP rate limit (avoids in-memory reset across isolates), MAX_INPUT_CHARS & max_tokens cap, timeout + retry, degraded rule-only fallback notice on 429/529 so live demos never crash.
- Citations:
  1) Kalai, Nachum, Vempala & Zhang (Sep 4, 2025, arXiv:2509.04664), "Why Language Models Hallucinate" — training & benchmark grading reward guessing over admitting uncertainty.
  2) Femmer, Méndez Fernández, Wagner & Eder (Nov 27, 2016, arXiv:1611.08847), "Rapid quality assurance with Requirements Smells" — automatic static smell detection on industrial software specs averaged 59% precision and 82% recall with high variation.
""")

    # =========================================================
    # SLIDE 10 — RESPONSIBLE DESIGN (5 short rows + hairlines)
    # =========================================================
    s10 = prs.slides.add_slide(blank)
    set_slide_bg(s10, BG_LIGHT)
    add_header(s10, 10, "Responsible design", "Five guardrails keep data safe and claims honest.")

    rd_rows = [
        ("PRIVACY", "No DB stores messages; optional email/phone masking before send."),
        ("SECURITY", "Server key, edge rate limits; pasted text treated as data."),
        ("OVERSIGHT", "Edit, reclassify, delete, or lock any line; zero auto-send."),
        ("HONESTY", "No fake confidence scores; failed checks stay visible."),
        ("ACCESSIBILITY", "Keyboard support, AA contrast, status word plus colour."),
    ]
    start_y = 2.22
    row_h = 0.72
    for i, (lbl, txt) in enumerate(rd_rows):
        y = start_y + i * row_h
        if i > 0:
            add_rect(s10, MX, y, CW, 0.015, fill=RULE_LIGHT)
        tf_l = add_textbox(s10, MX, y, 2.55, row_h, anchor=MSO_ANCHOR.MIDDLE)
        add_run(tf_l.paragraphs[0], lbl, FONT_MONO, 13, bold=True, color=INK)
        tf_r = add_textbox(s10, MX + 2.75, y, CW - 2.75, row_h, anchor=MSO_ANCHOR.MIDDLE)
        add_run(tf_r.paragraphs[0], txt, FONT_SANS, 18, color=INK)

    # Bottom dividing line + Submission Integrity disclosure
    add_rect(s10, MX, start_y + 5 * row_h + 0.08, CW, 0.02, fill=INK)
    tf_d = add_textbox(s10, MX, start_y + 5 * row_h + 0.24, CW, 0.56)
    p = tf_d.paragraphs[0]
    add_run(p, "DISCLOSURES ", FONT_MONO, 12, bold=True, color=INK, highlight="FFD84D")
    add_run(p, "  Runtime: Claude API · Stack: open-source · Build AI: [tools] · Original code.", FONT_MONO, 12, color=MUTED_LIGHT)

    add_notes(s10, """
SPEAKER NOTES (~25s) — SUBMISSION INTEGRITY (RULES 6, 7 & 9):
- Privacy: Clear pre-submit notice states pasted text goes to Anthropic's Claude API (link provider retention policy). Local email/phone redaction toggle runs client-side before sending — part of baseline responsible design (no contradiction with Slide 11).
- Security: In-memory rate limits break across Vercel serverless isolates, so we use stateless WAF/KV rate limits. Untrusted client text is delimited as data + React plain-text escaping (XSS-safe).
- Honesty: Explicitly disclose where lexical rules fail (implicit hedging, sarcasm, indirect phrasing).
- Build-time AI assistance: Replace [tools] with exact AI tools used during the official build window. Zero code copied from public BriefReady repositories.
""")

    # =========================================================
    # SLIDE 11 — PLAN (Timeline on top, 3 improvements below)
    # =========================================================
    s11 = prs.slides.add_slide(blank)
    set_slide_bg(s11, BG_LIGHT)
    add_header(s11, 11, "Plan & scope", "Core MVP ships first; three upgrades prove rigor.")

    # Timeline bar on TOP (strict palette: INK, YELLOW, GREEN, AMBER)
    tf_tl = add_textbox(s11, MX, 2.22, CW, 0.28)
    add_run(tf_tl.paragraphs[0], "DEVELOPMENT TIMELINE", FONT_MONO, 12, bold=True, color=MUTED_LIGHT)

    phases = [
        (0.40, INK, BG_LIGHT, "40% · Core E2E", "[R2−X]"),
        (0.25, YELLOW, INK, "25% · Gate & eval", "25–30 cases"),
        (0.25, GREEN, BG_LIGHT, "25% · 3 upgrades", "[R2 Date]"),
        (0.10, AMBER, BG_LIGHT, "10% · QA", "[R3 Date]"),
    ]
    px = MX
    py = 2.58
    ph = 0.72
    for frac, fill_c, txt_c, label, date_lbl in phases:
        pw = CW * frac
        add_rect(s11, px, py, pw - 0.04, ph, fill=fill_c, rounded=True, radius=0.05)
        tf_p = add_textbox(s11, px + 0.12, py, pw - 0.28, ph, anchor=MSO_ANCHOR.MIDDLE)
        add_run(tf_p.paragraphs[0], label, FONT_MONO, 12, bold=True, color=txt_c)
        tf_m = add_textbox(s11, px + 0.04, py + ph + 0.08, pw - 0.12, 0.30)
        add_run(tf_m.paragraphs[0], date_lbl, FONT_MONO, 12, color=MUTED_LIGHT)
        px += pw

    # Three improvement cards BELOW
    tf_il = add_textbox(s11, MX, 3.92, CW, 0.28)
    add_run(tf_il.paragraphs[0], "THREE NAMED IMPROVEMENTS (R2: 15 · R3: 20 PTS)", FONT_MONO, 12, bold=True, color=MUTED_LIGHT)

    imps = [
        ("01", "Grounding Gate", "False-confirm & false-downgrade % vs raw LLM."),
        ("02", "Locked Reply Diff", "Reply accuracy; 0 silent overwrites."),
        ("03", "Span Test Harness", "100% Confirmed match valid offsets."),
    ]
    iw = (CW - 2 * GAP) / 3
    iy = 4.24
    ih = 1.82
    for i, (num_s, title, metric) in enumerate(imps):
        ix = MX + i * (iw + GAP)
        add_rect(s11, ix, iy, iw, ih, fill=CARD_WHITE, line_color=RULE_LIGHT, line_pt=1.0, rounded=True, radius=0.04)
        add_rect(s11, ix, iy, iw, 0.07, fill=YELLOW)
        tf = add_textbox(s11, ix + 0.24, iy + 0.22, iw - 0.48, ih - 0.32)
        add_run(tf.paragraphs[0], f"IMPROVEMENT {num_s}", FONT_MONO, 12, bold=True, color=MUTED_LIGHT)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(8)
        add_run(p1, title, FONT_SANS, 19, bold=True, color=INK)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(8)
        p2.line_spacing = 1.3
        add_run(p2, metric, FONT_SANS, 16, color=MUTED_LIGHT)

    # Roles footer
    tf_rf = add_textbox(s11, MX, 6.26, CW, 0.40, anchor=MSO_ANCHOR.MIDDLE)
    add_run(tf_rf.paragraphs[0], "Roles: [Name] AI/checks · [Name] UI · [Name] Research/QA", FONT_MONO, 13, color=INK)

    add_notes(s11, """
SPEAKER NOTES (~30s):
- Core MVP: paste, side-by-side review, verified offsets, editable brief & 8-slot checklist, copy ≤5 questions, local email/phone masking notice, degraded 429/529 fallback.
- Explicit non-goals (Out of scope): Gmail/Slack OAuth, user accounts/DB, payments, contracts, file uploads.
- Why these 3 atomic improvements? Each is single-purpose, independently shippable, and Vitest-measurable (avoiding the trap of bundling unrelated features or spending a 20-pt slot on simple email regex masking).
- Cutline: If behind schedule, cut visual polish — never cut the 3 named improvements or the Vitest suite.
- Fill [R2 Date], [R3 Date], and team member [Name]s before submitting!
""")

    # =========================================================
    # SLIDE 12 — IMPACT (DARK #14171F · Big numbers + closer)
    # =========================================================
    s12 = prs.slides.add_slide(blank)
    set_slide_bg(s12, INK)
    add_header(s12, 12, "Expected impact", "Four testable targets — not claimed results.", dark=True)

    targets = [
        ("0", "Unquoted Confirmed items"),
        ("↓ %", "False-confirms vs raw LLM"),
        ("< 2m", "Paste to copyable Q1–Q5"),
        ("4 / 5", "Would send with minor edits"),
    ]
    tw = (CW - 3 * GAP) / 4
    ty = 2.40
    th = 2.05
    for i, (big, desc) in enumerate(targets):
        tx = MX + i * (tw + GAP)
        add_rect(s12, tx, ty, tw, th, fill=CARD_DARK, line_color=RULE_DARK, line_pt=1.0, rounded=True, radius=0.04)
        add_rect(s12, tx, ty, tw, 0.07, fill=YELLOW if i == 0 else MUTED_DARK)
        tf = add_textbox(s12, tx + 0.24, ty + 0.28, tw - 0.48, th - 0.42)
        add_run(tf.paragraphs[0], big, FONT_SANS, 48, bold=True, color=BG_LIGHT)
        p1 = tf.add_paragraph()
        p1.space_before = Pt(12)
        p1.line_spacing = 1.25
        add_run(p1, desc, FONT_SANS, 16, color=MUTED_DARK)

    # Closing line with yellow highlighter behind punchline
    add_rect(s12, MX, 4.82, CW, 0.015, fill=RULE_DARK)
    tf_cl = add_textbox(s12, MX, 5.08, CW, 1.12)
    p = tf_cl.paragraphs[0]
    p.line_spacing = 1.24
    add_run(p, "Other tools fill in the blanks.\nBriefReady ", FONT_SANS, 30, bold=True, color=BG_LIGHT)
    add_run(p, " shows you where they are. ", FONT_SANS, 30, bold=True, color=INK, highlight="FFD84D")

    tf_ft = add_textbox(s12, MX, 6.50, CW, 0.34)
    add_run(tf_ft.paragraphs[0], "Targets audited with raw test logs in Rounds 2 & 3  ·  [Repo URL]", FONT_MONO, 12, color=MUTED_DARK)

    add_notes(s12, """
SPEAKER NOTES (~25s):
Emphasize integrity: these are pass/fail TARGETS for Rounds 2 and 3, never claimed results.
We intentionally replaced "0 invented facts" (impossible to guarantee with an LLM) with "0 unquoted Confirmed items" (deterministically enforceable by code) — and we will publish BOTH false-confirmed % and false-downgrade % from our 25–30 labeled Vitest ablation set.
End firmly on the closing line and invite judge questions!
""")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out_path))

    # ---- Automated Audit: Word Counts & Min Font Size ----
    print(f"Saved: {out_path} ({out_path.stat().st_size:,} bytes)")
    print("\nSlide Audit (visible text words & min font size):")
    for idx, slide in enumerate(prs.slides, start=1):
        words = 0
        min_pt = 999.0
        for shp in slide.shapes:
            if shp.has_text_frame:
                for p in shp.text_frame.paragraphs:
                    txt = p.text.strip()
                    if txt:
                        words += len(txt.split())
                    for r in p.runs:
                        if r.font.size:
                            min_pt = min(min_pt, r.font.size.pt)
            if shp.has_table:
                for row in shp.table.rows:
                    for cell in row.cells:
                        for p in cell.text_frame.paragraphs:
                            txt = p.text.strip()
                            if txt:
                                words += len(txt.split())
                            for r in p.runs:
                                if r.font.size:
                                    min_pt = min(min_pt, r.font.size.pt)
        flag = "OK" if (words <= 95 and min_pt >= 12.0) else "CHECK!"
        print(f"  Slide {idx:02d}: {words:3d} words | min {min_pt:.0f} pt | {flag}")


if __name__ == "__main__":
    build_deck(Path(r"C:\Users\mayan\.gemini\antigravity\scratch\briefready-round1\BriefReady-Round1.pptx"))
