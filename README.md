# BriefReady

**Paste a client's message. See what is confirmed, what is unclear and what is missing, with the client's own words as proof.**

**Live site: https://brief-ready.duckdns.org** · no login, works on phones

If that address does not open on your network, use https://briefready-zeta-one.vercel.app. It is the same site.

![A client message with vague words circled and clear details underlined](docs/images/message.png)

## The problem

Freelancers get project requests by chat: *"Build a modern website quickly."* That does not say how many pages, who writes the text, or what "quickly" means. If the freelancer guesses, the client and the builder expect different things.

Asking a chatbot to write the brief makes this worse, because it fills the gaps with details that sound right. BriefReady does the opposite. It shows the gaps, and writes the questions to ask.

## What it does

- **Sorts every detail** into Confirmed, Unclear or Missing, and shows the client's exact words for it.
- **Marks up the message and every reply by hand.** Clear details get a green line. Vague words like "modern", "soon" and "around" get a circle and a note saying what to ask. The last lines say what the client forgot.
- **Builds an editable brief.** Anything not settled says "To be confirmed". The checklist holds confirmed details only.
- **Writes up to five questions**, most important first, ready to copy or open in Email or WhatsApp.
- **Reads the client's replies**, shows what changed, and lists what is still missing.

| After the client replies | The brief | The questions |
|---|---|---|
| ![A reply that settles the budget, pages and date, with a list of what is still missing](docs/images/reply.png) | ![The brief with counts of confirmed, unclear and missing details](docs/images/brief.png) | ![Four questions ready to copy](docs/images/questions.png) |

## Try it in one minute

1. Open the [check page](https://brief-ready.duckdns.org/check/) and paste this made-up message:

   > Hi! We run a small yoga studio and need a website with class timings and online booking. Maybe a blog later. Budget is around 40k and we want it live soon. My sister Meera will approve the design.

2. Look at the circled words, then open **Brief** and **Questions**.
3. Go back to **Message** and add this as the client's reply:

   > Budget is 45,000 rupees. 5 pages is enough. It has to go live on 1 March 2027. I will send all the text and photos.

"Around 40k" and "soon" turn into firm answers, and the old answers stay on record. The AI's wording can differ a little each time. The sample messages on the same page work without AI.

## How it works

```mermaid
flowchart TB
  A[Client's message] --> B[Remove emails, phone numbers<br/>and orders to a computer]
  B --> C[Gemini lists facts<br/>with exact quotes]
  C --> D[Code finds each quote<br/>in the real message]
  D --> E[Code looks for doubt:<br/>maybe, around, not, a question]
  E --> S[A second AI looks for doubt<br/>that the word lists miss]
  S --> F[Code finds the gaps<br/>and writes questions]
  F --> G[Person edits, copies<br/>and sends]
  A -. AI off or busy .-> H[Our own small model and rules,<br/>in the browser] -.-> G
```

**The AI drafts, the code checks, and the person decides.** A detail becomes Confirmed only if all of these are true:

1. The AI says the client was firm about it.
2. The quote is really in the message, character for character.
3. No rule finds doubt around it.
4. The second AI does not doubt it. If that AI is busy, the first three still apply.

The rules and the second AI can only move a detail down to Unclear. They never move one up. For example, "maybe Meta ads" is a real quote, but it is not a yes.

### Main technical decisions

| Decision | Why |
|---|---|
| The AI never gives us positions. Our code finds each quote itself | A made-up quote cannot be found, so it can never be Confirmed |
| The doubt rules are plain code | The same words always give the same result, and each rule can be tested |
| A second AI can only add a doubt | It catches phrasing that no word list has. It can never turn Unclear into Confirmed, so the worst it can do is ask one question too many |
| Three AI models wait in line | Each has its own limit at Google. If one is busy or used up, the next one reads the message |
| No database and no accounts | Client messages are private. The brief stays in the browser and is sent along with each reply |
| Our own small model runs in the browser | It takes over when the AI is busy, used up or switched off, for the first message and for replies, so the work never stops |
| The website is plain HTML, CSS and JavaScript | No build step, so it is quick to load and easy to read. Next.js is used only for the API |
| Website and API are one Vercel project | They are always published together, so they cannot get out of step |

The API is described in [backend/README.md](backend/README.md).

## Our three named improvements

The first version of each one works now. Round 3 finishes them.

| Improvement | Working in Round 2 | Round 3 target |
|---|---|---|
| **1. Grounding Gate**: a quote alone is not enough to be Confirmed | 159 labelled phrases: 90 that must be marked Unclear and 69 that must stay Confirmed. All pass. A second AI looks for doubt that the rules miss. Both are [measured against the AI alone](#briefready-compared-with-the-ai-alone) | Repeat the comparison with real client messages, shared with permission |
| **2. Locked Reply Diff**: a reply never silently overwrites anything | Tests check that your own edits always win, that old answers stay on record, and that two different answers become a question | Measure how often a reply is read correctly, with labelled replies |
| **3. Span Test Harness**: every quote is checked by position | Tests cut each quote out of the message by its position and compare it. They also do this in 10,000 random conversations with a careless pretend AI | Run every test automatically on each push to GitHub |

### BriefReady compared with the AI alone

With Claude Code's help we wrote 30 client messages, and set the right answer for 93 details in them before the first run. Each detail is either firm, or something to ask about first. The AI's own answer and our final answer come from the same request.

| Measured on 1 January 2027 | AI alone | BriefReady |
|---|---|---|
| Needed a question, but was marked Confirmed (lower is better) | 6 of 37 | **1 of 37** |
| Firm, and kept as Confirmed (higher is better) | 54 of 55 | 54 of 55 |

For example, the AI alone accepted "by Friday", "in three weeks" and "in Q2" as confirmed deadlines. BriefReady asks for the exact date.

- **What it got wrong:** it accepted "the committee will approve it" as a named approver. We fixed that afterwards and left the numbers as first measured.
- **Limits of this test:** the messages are made up, and they were written by the same side that built the checks. "AI alone" already has our careful instructions. The AI did not list one of the 93 details at all, so it is not counted.

**Second test, for the second AI.** That mistake showed the limit of word lists, so we added a second AI check. We wrote 24 new messages that avoid the words in our lists, and saved them before building it. We chose its cut-off on the first set only, then ran the new set once.

| Measured on 1 January 2027 | AI alone | With our rules | With the second AI too |
|---|---|---|---|
| Needed a question, but was marked Confirmed (lower is better) | 2 of 21 | 2 of 21 | **0 of 21** |
| Firm, and kept as Confirmed (higher is better) | 47 of 47 | 47 of 47 | 46 of 47 |

- **What it cost:** one firm budget, "70,000", became a question the client did not need. Trying replies then showed the same with clear page counts such as "Six pages". So the second AI is no longer asked about page counts and budgets, which our own code checks. The numbers above are as first measured.
- **What this shows:** the rules miss phrasing nobody listed, such as "it would be a shame to miss it", and the second AI caught both cases. These are small numbers. The AI also left out one of the 69 details, so it is not counted.

Every message, answer and result is in [`tests/compare/`](tests/compare).

### Working without any AI service

An AI service has limits, and its cost grows with every visitor. So we trained a small model of our own that runs in the visitor's browser.

- **What it does:** it reads one sentence at a time and says what it is about, and how settled it sounds. It never writes text, so it cannot invent a detail.
- **What it needs:** no key, no network call and no daily limit. It is about 41 KB when sent.
- **How it was made:** we wrote 469 sentence patterns in [`model/sentences.mjs`](model/sentences.mjs). `node model/train.mjs` turns them into about 8,400 sentences and trains the model in a few seconds. It is logistic regression, written by us without a library.
- **What it may not do:** it never confirms a page count, a budget, a date or who supplies what. Exact rules do that.

| Measured on 1 January 2027 | Rules alone | Rules and our model | With the AI on |
|---|---|---|---|
| First set, used to choose the cut-offs: details found | 59 of 93 | 77 of 93 | 92 of 93 |
| Second set, run once: details found | 38 of 69 | **56 of 69** | 68 of 69 |
| Second set: needed a question, but was marked Confirmed | 5 of 9 found | **4 of 16 found** | 0 of 21 found |

The AI is still clearly better, so it stays the main reader. Our model is the safety net. A test checks that no training pattern shares five words in a row with a test message. We wrote both, so real client messages will be the true test. You can repeat this in a second, without a key: `node tests/compare/no-ai.mjs`.

### The plan, and what is done

| Planned in Round 1 | Now |
|---|---|
| Sort each detail into Confirmed, Unclear or Missing, with the exact quote | Done |
| An editable brief that says "To be confirmed" when something is not settled | Done |
| Up to five questions, most important first | Done |
| Add the client's reply and see what changed, without losing your own edits | Done |
| Code that checks for doubt, "no", numbers and conflicting answers | Done |
| 25 to 30 labelled test phrases | Done, with 159 |
| A comparison with the AI alone | Done, with 162 labelled details in 54 messages |
| Real freelancers try it: 4 of 5 would send the questions with small edits | **Not done yet.** This is our next step |

We also added three things that were not in the plan: a second AI that looks for doubt, our own model for when the AI is down, and the notes drawn on each message.

**What we changed:**

- **AI:** the plan named the Claude API. We use Google Gemini, which has a free plan.
- **Checklist:** the API covers the eight planned details. The website adds two more, the goal and the rounds of changes.
- **Locking:** there is no separate lock button. Any line you edit is kept as you wrote it.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer (22, 24 or 26).

```bash
git clone https://github.com/mayank-nova/briefready.git
cd briefready/backend
npm install
npm run dev
```

In a second terminal, from the `briefready` folder:

```bash
node tests/serve.mjs
```

Open http://127.0.0.1:4190. The samples, our own model and the built-in rules work straight away.

To use the AI as well, copy `backend/.env.example` to `backend/.env.local`, add a free Gemini key from [Google AI Studio](https://aistudio.google.com), and start `npm run dev` again. Never commit that file.

### Tests

| From | Command | Checks |
|---|---|---|
| `backend` | `npm test` | 238 tests of the quote finder, the doubt rules, the second AI check, replies and the API. Four of them play 10,000 random conversations |
| `briefready` | `node --test tests/*.test.mjs` | 79 tests of the browser rules, the marks on the page, our own model, and the website together with the real API code, also when the AI is down |

No key is needed. Run `npm install` in `backend` first.

`node tests/compare/compare.mjs` repeats the first comparison above on the live site, and `node tests/compare/compare.mjs 2` the second. Each takes about 4 minutes. They replace the saved results, and the first one now includes the second AI check.

## Privacy, safety and access

- **Before the AI sees anything**, emails, phone numbers and lines that give orders to a computer are removed. Names and other text are sent.
- **Nothing is stored on our server**, and we ask Google not to keep the conversation where it offers that choice. On Google's free plan, Google may use what is sent to improve its products. For private messages, switch off "Read with AI" and the text stays in the browser.
- **Nothing is sent to the client automatically.** The person copies or sends the questions.
- **Copied text hides emails and phone numbers** unless the person turns that off.
- **The API key stays on the server.** Requests have a size limit and a limit of 10 a minute per visitor.
- **Status is a word and a symbol, not only a colour.** Keyboard focus is always visible, and people who turn off motion on their device get no big animations.

The full text is on the [privacy page](https://brief-ready.duckdns.org/privacy/).

## Known limits

- The AI can read the same message slightly differently each time.
- The doubt rules are word lists in English and some Hindi in English letters, so they miss unusual phrasing.
- The free Gemini plan has a daily limit for each model. When all three are used up, our own model takes over. It finds fewer details than the AI.
- The second AI sometimes doubts a clear detail, so the client may get a question they already answered.
- The request limit is counted on each server copy, so it only slows down casual misuse.

**Left out on purpose:** prices, contracts, file uploads, accounts and links to other tools. BriefReady does one job, before the quote.

## What comes next

The three Round 3 targets are in [the table above](#our-three-named-improvements). After those:

1. Watch freelancers use it on their own client messages, and fix what slows them down.
2. Add more phrases and languages to the doubt rules.

## What we used

| Kind | Used |
|---|---|
| AI model in the product | Google Gemini: `gemini-3.5-flash-lite` reads the message, with `gemini-3.1-flash-lite` and `gemini-helium` as backups. `gemini-decision-2` does the second check |
| Libraries | Next.js, React, Zod, `@google/genai`. For tests and types: Vitest, TypeScript |
| Services | Vercel (hosting), DuckDNS (web address), Google Fonts (Archivo, Literata, Shantell Sans, JetBrains Mono) |
| Datasets | None from outside. We wrote the sentences that train our own model, and all example messages are made up |
| Website template | None |
| AI help while building | Claude Code helped write the website, the API, the tests and this page. Those commits carry a `Co-Authored-By` line |

## Project layout

| Folder | What is inside |
|---|---|
| [`site/`](site) | The website |
| [`backend/`](backend) | The API: the AI call, the quote finder and the doubt rules |
| [`model/`](model) | The sentences and the script that train our own model |
| [`tests/`](tests) | Website tests, the comparison with the AI alone, and a small server that runs both parts locally |
| [`docs/early-designs/`](docs/early-designs) | Design ideas we tried first. Not part of the product |

## Team

| Member | Did |
|---|---|
| Mayank Joshi | Website design and interface |
| Aditya Kumar | Backend |
| Vihaan Garg | Research and development |
| Shiv Pandey | Ideas, testing and reviews |
