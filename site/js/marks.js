/* What gets circled on the paper, what is pencilled beside it, and the three lines at the bottom.
   Nothing here touches the page, so tests/marks.test.mjs can check it. */
import { hedgeIn, styleIn, uncovered } from "./check.js"; import { hasExactDate, namesExample } from "./brief.js";

const MONTHS = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\\p{L}*", LIKE = /\blike\s+(?:the\s+)?\p{Lu}[\p{L}\p{N}.]+/u;
const LONGEST = 22; /* A circle never breaks over two lines, so it must fit on a small phone. */
const MAKES = { logo: "makes the logo", text: "writes the text", photos: "takes the photos" };
/* The words that carry the doubt, by subject. The first pattern that fits wins. */
const POINT = {
  goal: [/\b(?:web ?sites?|web ?page|landing page|site|online (?:store|shop)|shop|store|app|platform|portal|blog|logo|brochure|poster|video|reels?|newsletter)\b/iu],
  deadline: [new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTHS}|${MONTHS}\\.? \\d{1,2}(?:st|nd|rd|th)?\\b)(?:,? \\d{4})?`, "iu"), /\b(?:before|by|until) (?:that|then)\b/iu, /\b(?:next|this|early|mid|late)\s+\p{L}+/iu, /\b(?:asap|soon|quickly|urgent(?:ly)?|jaldi)\b/iu, /(?<=\b(?:before|by|until|after|in|for|around)\s+(?:the\s+|our\s+|my\s+)?)(?!the\b|our\b|my\b)\p{L}+\s+\p{L}+/iu, /(?<=\b(?:before|by|until|after|in|around)\s+(?:the\s+|our\s+|my\s+)?)(?!the\b|our\b|my\b)\p{L}+/iu],
  content: [/\b(?:some\s+|the\s+|our\s+|my\s+)?(?:logo|photo\w*|pictures?|images?|text|copy|content)\b/iu],
  signoff: [/\b(?:partner|husband|wife|boss|manager|sister|brother|son|daughter|father|mother)\s+(?!and\b|will\b|has\b|is\b)\p{Lu}\p{L}+/u, /\b(?:both|everyone|everybody|all of us)\b/iu, /\b(?:my|our|the)\s+\p{L}+/iu, /\bwe\b/iu],
  budget: [/(?:[₹$€£]|\brs\.?\s*)?\d[\d,.]*\d?\s*(?:k|lakhs?|thousand|rupees|dollars|inr|usd)?\b(?:\s*(?:-|–|to|or)\s*[₹$€£]?\d[\d,.]*\s*k?\b)?/iu],
  pages: [/(?:[\p{L}\d]+\s+)?pages?\b/iu],
  revisions: [/(?:[\p{L}\d]+\s+)?(?:rounds?|revisions?|changes)\b/iu],
  features: [/\b(?:don['’]?t|do not|doesn['’]?t|no longer)\s+\p{L}+/iu, /\b(?:skip|without|drop|remove|no)\s+(?:the\s+)?\p{L}+/iu]
};
const SMALL = /^(?:but|some|something|very|really|more|a|an|the|to|of|on|in|it|for|and|or|is|are|be|at|with|by|too|also|this|that|our|my|we|i|you|if|so|as|already|please)$/i;

const kindOf = (x) => ({ extras: "features", excluded: "features" }[x.kind || x.id] || x.kind || x.id);
const cap = (t) => t[0].toUpperCase() + t.slice(1), join = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0]);
const cut = (t, n = 34) => (t.length > n ? t.slice(0, n).trimEnd() + "…" : t);

/* Shrinks a long doubtful sentence to the few words worth circling. */
function point(text, a, b, kind) {
  while (b > a + 1 && /[\s.,;:!?]/.test(text[b - 1])) b--;
  const s = text.slice(a, b), at = (i, n) => ({ start: a + i, end: a + i + n, text: s.slice(i, i + n) });
  const look = kind === "goal" || kind === "design" ? s.match(LIKE)?.[0] || styleIn(s) : ""; if (look && look.length <= LONGEST) return at(s.indexOf(look), look.length);
  if (s.length <= LONGEST && !/\n/.test(s)) return at(0, s.length);
  for (const r of POINT[kind] || []) { const m = r.exec(s), t = m?.[0].trimEnd(); if (t && t.length <= LONGEST && !/\n/.test(t)) return at(m.index, t.length); }
  const words = [...s.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’&-]*/gu)]; while (words.length > 1 && SMALL.test(words.at(-1)[0])) words.pop(); if (!words.length) return at(0, s.length);
  const last = words.at(-1), before = words.at(-2), end = last.index + last[0].length, pair = before && !SMALL.test(before[0]) && end - before.index <= LONGEST && /^\s$/.test(s.slice(before.index + before[0].length, last.index));
  return at(pair ? before.index : last.index, end - (pair ? before.index : last.index));
}
/* The words to circle for an unclear detail. A clear one has none: it gets a green line. */
export function circles(x, text) {
  if (x.s !== "maybe" || x.isGoal || x.start === undefined) return [];
  const from = x.vague?.length ? x.vague : [x], all = from.map((v) => point(text, v.start, v.end, kindOf(x)));
  return all.filter((c, i) => !all.slice(0, i).some((d) => d.start < c.end && c.start < d.end));
}
export const fits = (c) => c.end - c.start <= LONGEST;

/* Why the AI doubts it. "Maybe" and "around" speak for themselves, but "1rs" or "a wishlist" need a word on what is wrong. */
const RESTATED = /\b(?:exact|specif\p{L}+|rough|ranges?|vague|unclear|unsure|not sure|uncertain|not decided|preference)\b/iu;
const PLAINLY = /^(?:around|about|approx\w*|roughly|almost|nearly|soon|asap|quickly|or so)$/i;
function issue(x, said) {
  const also = x.reasons?.map((r) => /^also said: [“"](.+)[”"]$/.exec(r)?.[1]).find(Boolean); if (also && !(said && also.toLowerCase().includes(said.toLowerCase()))) return `They also said “${cut(also, 30)}”. `;
  const t = x.reasons?.find((r) => !/^(?:(?:unsure|vague) word|also said): /.test(r) && !RESTATED.test(r) && r.length < 64); if (!t || !said || hedgeIn(said) || styleIn(said) || PLAINLY.test(said)) return "";
  return /second AI|not sure about this/.test(t) ? "Not settled yet. " : cap(t).replace(/[.!?]*$/, ". ");
}
/* `echo` repeats the circled words, the way a person would write it in the margin. */
/* `kept` is a firm answer from before that a less sure reply does not replace. */
export function unclear(x, text, { kept, website = true } = {}) {
  const kind = kindOf(x), c = circles(x, text)[0], said = c && fits(c) ? cap(c.text) : "", echo = said ? `${said}?` : "", quote = x.quote || "";
  if (x.isGoal) return { echo: "", say: "The goal is clear. What should people do on the site?" };
  if (kept) return { echo, say: `You already have “${cut(kept)}”. Ask if that changed.` };
  if (x.against) return { echo: "", say: `This clashes with “${cut(x.against)}”. Which one is right?` };
  const examples = `Ask for 2 or 3 ${website ? "sites" : "examples"} they like.`;
  if (kind === "design" && namesExample(quote)) return { echo, say: "What do they like most about it?" };
  if (kind === "goal" || kind === "design") return said && styleIn(said) ? { echo: `${said} how?`, say: examples } : { echo, say: kind === "goal" ? (website ? "What is the site for?" : "What is it for?") : examples };
  if (kind === "deadline" && hasExactDate(quote)) return { echo, say: `${x.reasons?.some((r) => r.startsWith("also said")) ? issue(x, said) : ""}Is this date fixed?` };
  if (kind === "deadline") return { echo, say: said && hedgeIn(said) ? "So is there a real deadline?" : `${/\d/.test(said) ? issue(x, said) : ""}Which date exactly?` };
  if (kind === "features") return { echo, say: issue(x, said) + (x.more?.length ? "Are these in or out?" : "Is this in or out?") };
  if (kind === "content") {
    const lack = x.lack || uncovered(quote), have = lack.length < 3 && !hedgeIn(quote);
    return lack.length ? { echo: have ? "Good." : echo, say: `Who ${join(["logo", "text", "photos"].filter((k) => lack.includes(k)).map((k) => MAKES[k]))}?` } : { echo, say: "Who sends this, and when?" };
  }
  return { echo, say: (kind === "signoff" ? "" : issue(x, said)) + ({ pages: x.other ? "How many pages is that?" : "How many exactly?", budget: "What is the most they can spend?", revisions: "How many rounds of changes?", signoff: "Who has the final say?", done: "What must be ready to call it finished?" }[kind] || "Ask your client about this.") };
}

const NO = /\b(?:no|not|don['’]?t|skip|without|drop|remove|instead of)\b/i;
const GOOD = { goal: "That is the goal.", features: "This goes in the brief.", deadline: "That is the date.", budget: "That is the budget.", pages: "That is the page count.", content: "That settles the content.", signoff: "You know who decides.", design: "You know the look they want.", done: "You know when it is finished.", revisions: "That is the limit on changes." };
/* `was` is the older answer, `forgot` means nobody had said it before, `seen` holds the notes already on this paper.
   `group` is the number of clear features that share one note, `lack` is the content nobody has mentioned,
   and `part` means another part of the content is still open. */
export function clear(x, { was, forgot, goal, group, part, lack = [], seen = new Set() } = {}) {
  if (group) return forgot ? `Clear now. These ${group} were missing.` : `Clear. These ${group} go in the brief.`;
  if (part && !was && !forgot) return "Clear. That part is settled.";
  if (lack.length) return `Clear${was || forgot ? " now" : ""}. Still ask who ${join(lack.map((k) => MAKES[k]))}.`;
  if (was) return `Clear now. It was “${cut(was)}”.`;
  if (forgot) return "Clear now. This was missing.";
  const out = kindOf(x) === "features" && rulesOut(x), t = goal ? "That is the goal, and it goes in the brief." : out ? "This stays out." : x.more?.length && kindOf(x) === "features" ? "These go in the brief." : GOOD[kindOf(x)] || "This goes in the brief.";
  const again = seen.has(t); seen.add(t); return `Clear. ${again ? (out ? "This stays out too." : "This goes in too.") : t}`;
}

/* The same doubt, asked the way the client should read it. */
export const toClient = (x, website = true) => ({ goal: website ? "What is the main thing people should do on the site?" : "What is it for?", deadline: hasExactDate(x.quote || "") ? "Is that date fixed?" : "Which date exactly?", features: "Should I include this?", content: x.lack?.length ? `Who will supply the ${join(x.lack)}?` : "Who will supply the logo, text and photos?", pages: "How many pages exactly?", budget: "What is the most you can spend?", revisions: "How many rounds of changes do you expect?", signoff: "Who has the final say?", design: `Could you share 2 or 3 ${website ? "sites" : "examples"} you like?`, done: "What must be ready for you to call it finished?" })[kindOf(x)] || "Could you tell me more?";

/* `x.quote` rules something out. */
export const rulesOut = (x) => x.id === "excluded" || NO.test(x.quote || x.val);
export const called = (x) => (x.id === "excluded" ? "what stays out" : x.name.toLowerCase());
/* What is good, what is unclear and what is missing, by name. Some features can be clear while others are not, so those are counted. */
export function sum(items) {
  const by = (s) => items.filter((x) => x.s === s), mixed = ["yes", "maybe"].every((s) => by(s).some((x) => x.kind === "features"));
  const names = (l) => { const n = l.filter((x) => x.kind === "features").length; return [...new Set(l.map((x) => (mixed && x.kind === "features" ? `${n} ${n === 1 ? "feature" : "features"}` : called(x))))]; };
  const maybe = names(by("maybe")); return { yes: names(by("yes")).filter((n) => /^\d/.test(n) || !maybe.includes(n)), maybe, no: names(by("no")) };
}
