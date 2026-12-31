# BriefReady

Every line has a source span — or says **“To be confirmed.”**

BriefReady turns one messy client message (WhatsApp, email, or Slack) into an auditable pre-quote brief where every extracted claim links to an exact character span in the client's original words.

## What's Inside

- **`frontend-preview/`** — Interactive zero-login frontend workbench preview (`Obsidian`, `Swiss`, `Paper`, `Blueprint`, and `Espresso` themes + 6 proof accents, typography & corner controls):
  - **Workspace:** Source message proof viewer (`msg_1`), bi-directional click-to-prove highlighting (`[start:end]` offsets), inline editing, row locking, follow-up reply diff (`msg_2`) with conflict resolution, ranked top-5 blocker questions, confirmed-only brief summary, and PII masking preview.
  - **AI vs BriefReady Demo:** Side-by-side comparison showing silent LLM guesses and missed hedges (`"maybe Meta ads"`) against offset-verified BriefReady outputs.
- **`index.html`** — Round 1 interactive pitch deck (12 slides, keyboard navigation, speaker notes, print-to-PDF).
- **`BriefReady-Round1.pdf`** / **`BriefReady-Round1.pptx`** — Exported Round 1 pitch deck.
- **`build_pptx.py`** — Script that generates `BriefReady-Round1.pptx`.

## Run Locally

No build step required for the preview:

```bash
python -m http.server 4177 --directory frontend-preview
```

Then open `http://127.0.0.1:4177/` (or open `frontend-preview/index.html` directly in a browser).

## Team

- Mayank Joshi
- Vihaan Garg
- Aditya Kumar
- Shiv Pandey
