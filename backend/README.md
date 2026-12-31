# BriefReady backend

The AI, the checker and the API. It reads a client's message and returns what is confirmed, unclear and missing, with the client's exact words as proof.

message -> AI lists facts with quotes -> second AI scores the confirmed ones -> code checks each quote -> code finds the gaps -> brief + questions

## Run it

1. `cd backend`, then `npm install`
2. Copy `.env.example` to `.env.local` and add a free Gemini key from https://aistudio.google.com
3. `npm run dev`. The API runs at http://localhost:3000/api

`GET /api/sample` and `npm test` work without a key. Never commit `.env.local`.

## API

| Request | Send | Get back |
|---|---|---|
| `GET /api/sample` | nothing | `{ brief, afterReply }`, the dental example |
| `POST /api/analyze` | `{ text }` | a `Brief` |
| `POST /api/reply` | `{ brief, reply }` | the updated `Brief` |

- The shape of a `Brief` is in `lib/types.ts`.
- Errors return `{ error }`, already written for users to read.
- To highlight a quote, use `item.source.start` and `item.source.end` on the message with id `item.source.messageId`.
- `item.aiStatus` is what the AI said. `item.status` is the answer after our checks.
- `item.sure` is the second AI's score, from 0 to 1. Below 0.4 the item becomes unclear. It is not there for pages and budget, which our own code checks, or if the second AI did not run.
- Nothing is stored. The page keeps the brief and sends it back with each reply.

## Files

| File | Job |
|---|---|
| `lib/extract.ts` | Asks Gemini for the facts. Tries three models in order |
| `lib/second.ts` | Asks a second AI how sure it is about each confirmed fact. It can only add a doubt |
| `lib/verify.ts` | Finds each quote in the real message |
| `lib/guard.ts` | Catches "maybe", "no", vague words, questions and invented numbers |
| `lib/gaps.ts` | Finds what is missing and writes up to 5 questions |
| `lib/project.ts` | Tells a website from other work, so nobody is asked how many pages a logo needs |
| `lib/merge.ts` | Builds the brief and adds client replies. Locked items never change |
| `lib/brief.ts` | Edit, lock, delete and copy. Safe to use in the browser |
| `lib/http.ts` | Request size limit, rate limit and clean errors |

## How the website uses it

`site/js/reader.js` calls this API. The API covers `features`, `pages`, `deadline`, `budget`, `content`, `approver`, `done` and `design`. The website adds `goal` and `revisions` with its own rules, and hides emails and phone numbers before it sends anything.

## Going live on Vercel

The `vercel.json` in the main folder publishes the website and this API as one project. Publish from the main folder and add `GEMINI_API_KEY` in Vercel's settings.

## Known limits

- The rules in `lib/guard.ts` are word lists, so they miss unusual phrasing.
- Gemini's free tier has a request limit for each model in the Google project, and Google can use what you send to improve its products. Use made-up messages only.
- The rate limit is per server copy, so it only slows down casual abuse.
