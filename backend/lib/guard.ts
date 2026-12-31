// Plain rules that catch a real quote being treated as a firm "yes".
// They can only downgrade a fact. They never promote one to Confirmed.

import type { Slot } from "./types";
import { normalize } from "./verify";

const HEDGE = [
  "maybe", "may be", "perhaps", "possibly", "probably", "ideally", "hopefully", "preferably",
  "might", "tentative(?:ly)?", "i think", "i guess", "we think", "not sure", "unsure", "not decided",
  "undecided", "don'?t know", "thinking (?:about|of)", "considering", "would be nice", "nice to have",
  "if possible", "if (?:the )?budget allows", "depends", "or so", "tbd", "later on", "in (?:the )?future",
  "may(?= (?:need|want|add|have|also|not|require|get|go|use)\\b)",
  "(?:around|about|approx(?:imately)?\\.?|roughly|nearly|almost|like|lagbhag|kareeb)(?= ?(?:rs\\.? ?|inr ?|[$₹€£] ?)?\\d)",
  "would love", "some ?day", "one day", "eventually", "at some point", "(?:was|were|are|been|just) thinking", "wondering",
  "let'?s see", "we'?ll see", "if (?:needed|required|you can|we can|there'?s time|time allows)", "can stretch", "open to",
  "not (?:convinced|certain|final|fixed)",
  "optional(?:ly)?", "sometime", "something like", "some kind of", "sort of", "would prefer", "we'd prefer", "i'd prefer", "either", "could (?:be|have)", "not a priority",
  "(?:budget|deadline) was", "and see", "aa?s ?paa?s",
  "shayad", "ho sakta", "dekhte", "dekhenge", "dekhna", "sochte", "sochenge", "soch rahe", "pata nahi", "baad mein", "baad me",
].join("|");
const HEDGE_RE = new RegExp(`(?<![\\w'])(?:${HEDGE})(?![\\w'])|\\d ?-?ish\\b`, "i");
const HEDGE_ALONE_AFTER = new RegExp(`^\\s*[,(-]\\s*(${HEDGE})\\s*(?:[.,;!?)\\n]|$)`, "i");
const HEDGE_ALONE_BEFORE = new RegExp(`(?:^|[.,;!?\\n])\\s*(${HEDGE})\\s*,\\s*$`, "i");

const NEGATION_RE =
  /(?<![\w'])(?:no|not|without|never|none|except|excluding|instead of|skip|drop|avoid|remove|leave out|against|no longer|nahi|nahin|bina|cannot|(?:do|does|did|is|are|was|wo|ca|would|should)n'?t)(?![\w'])/i;
// "no more than 5 pages", "no later than 15 Feb" and "we can't go over 50k" are firm limits, not refusals.
const NOT_REALLY_NEGATION =
  /\b(?:(?:no|not)\s+(?:later|more|less|fewer|longer|only|just|problem)|not\s+(?:a|one)\s+(?:single\s+)?(?:day|page|rupee)|without\s+(?:fail|delay)|(?:can(?:no|')?t|can not|must not|should ?n[o']t|will not|won't|do(?:n't| not) want to)\s+(?:exceed|cross|(?:go|spend|pay|be)\s+(?:over|above|beyond|past|more than|higher than)))\b/gi;
const NEGATION_AFTER =
  /\bnahin?\b|(?:not|n'?t|nahi|nahin)\s+(?:be\s+)?(?:needed|required|necessary|important|confirmed|final(?:ised|ized)?|decided|ready|chahiye)\b/i;

const VAGUE_RE =
  /\b(?:modern|quick(?:ly)?|fast|soon|asap|urgent(?:ly)?|nice|clean|professional|simple|premium|cheap|affordable|reasonable|good|great|cool|attractive|unique|jaldi|accha|achha|sasta|user[- ]?friendly|high[- ]quality|eye[- ]?catching|stunning|beautiful|sleek|elegant|stand out|make it pop)\b/i;
const VAGUE_AMOUNT_RE = /\b(?:few|some|several|couple|many|multiple|low|small|tight|flexible|kuch)\b/i;
const VAGUE_DATE_RE =
  /\b(?:(?:next|this|coming|end of(?: the)?) (?:week|month|quarter|year)|month end|year end)\b/i;

/** Words that name no one person, or that nobody can check. */
const VAGUE_IN_SLOT: Partial<Record<Slot, RegExp>> = {
  approver: /\b(?:some(?:one|body)|any(?:one|body)|every(?:one|body)|koi|we all|committee|board|(?:the|our) (?:whole |entire )?team(?! lead))\b/i,
  done: /\b(?:happy|satisfied)\b/i,
  content: /\blater\b/i,
};

/** "Something like stripe.com" answers our question about the look, so it is not a doubt there. */
const SITE_RE = /(?<![\w@.])[\w-]+\.(?:com|in|io|app|org|net|co|design|dev|studio)\b/i;

const MONTH_RE =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;
/** "10 days" and "Q2" have a number in them, but they are not a date. */
const NOT_A_DATE = /\b\d+\s*-?\s*(?:hours?|days?|din|weeks?|haft[ae]|months?|mahin[ae])\b|\bq[1-4]\b/gi;
const LISTS_PAGES = /\b(?:home|about|contact|services?|menu|gallery|shop|blog|faqs?|pricing|team)\b/i;

/** "The budget is fixed" sounds firm, but it does not say how much. */
function whatIsMissing(slot: Slot, said: string): string | undefined {
  // "The one we discussed" is not an amount, but "one lakh" is.
  const sums = said.replace(/\bone\b(?!\s+(?:thousand|hazaa?r|lakh|lac|crore))/gi, "");
  if (slot === "budget" && !numbersIn(sums).length) return "there is no amount";
  if (slot === "pages" && !numbersIn(said).length && !LISTS_PAGES.test(said)) return "there is no page count";
  const dated = said.replace(NOT_A_DATE, "");
  if (slot === "deadline" && !/\d/.test(dated) && !MONTH_RE.test(dated)) return "there is no exact date";
}

/** "I want a chatbot but I am not convinced" */
const DOUBT_AFTER_BUT =
  /^[^.;!?]{0,40}?\b(?:but|lekin|magar)\b[^.;!?]*?\b(not (?:sure|convinced|certain|decided|final)|let'?s see|we'?ll see|depends|no budget)\b/i;

/** A second thought right after the answer: "50k, ideally less", "1 March, but it can slip", "2 lakh. We can stretch a bit". */
const SOFTER_AFTER = /^[^.;!?\d]{0,24}?[,(-]\s*(?:but |and )?(hopefully|ideally|preferably)\b/i;
const NEGOTIABLE = /^\s*(?:[,(-]\s*)?(?:but |and |though )?(?:(?:it'?s|that'?s|is|a|bit|little|somewhat|quite|slightly) )*(flexible|negotiable)\b/i;
const CAN = "(?:can|could|may|might)";
const SLIPS = new RegExp(
  `^(?:[^.;!?]*?(?:[,(-]|\\b(?:but|and|though|lekin)\\b)\\s*(?:but |and )?(?:(?:it|this|that|we|the date) )?|[^.;!?]*[.;!]\\s*(?:but )?(?:it|this|that|the date) )(${CAN} (?:also )?(?:slip|shift|wait|move|be (?:later|pushed|moved|extended|delayed|flexible)))\\b`,
  "i",
);
const STRETCHES = new RegExp(
  `^[^.;!?]*[.;!,(-]?\\s*(?:but |and |though )?(?:we|i|it) (${CAN} (?:also )?(?:stretch|increase (?:it|that|this|the budget)|spend more|go (?:a (?:bit|little) |slightly )?(?:higher|up|over|above|more)|be (?:more|less|higher|lower|negotiated)))\\b`,
  "i",
);
/** "2 lakh, max 2.5 if it is really good" is two amounts. "50k, max 3 rounds" is one. */
const SECOND_AMOUNT =
  /^[^.;!?\d]{0,12}[,(-]\s*(?:but |and |or )?(?:max(?:imum)?|at most|up ?to)\s+(?:rs\.? ?|inr ?|[$₹€£] ?)?\d[\d,.]*\s*(?:k|lakhs?|lacs?|crores?)?\b(?!\s*(?:pages?|rounds?|revisions?|changes|days?|weeks?|months?|products?|people|users?))/i;

const ANSWERS: Slot[] = ["deadline", "budget", "pages", "content", "approver"];
const secondThought = (slot: Slot, rest: string) =>
  !ANSWERS.includes(slot)
    ? undefined
    : (rest.match(SOFTER_AFTER)?.[1] ??
      (slot === "deadline" ? rest.match(SLIPS)?.[1] : undefined) ??
      (slot === "budget" ? rest.match(STRETCHES)?.[1] : undefined) ??
      (slot === "deadline" || slot === "budget" ? rest.match(NEGOTIABLE)?.[1] : undefined));

const NO_ANSWER_RE =
  /\b(?:no|not|without|don'?t|haven'?t|hasn'?t|nahi|koi)\b.*\b(?:date|deadline|budget|limit|idea|figure|number|fixed|set|decided|decide|final|sure)\b|\b(?:date|deadline|budget)\b.*\bnahi\b|\b(?:to be|will be|yet to|need to|still) (?:be )?(?:discuss|decide|agree|confirm|final)/i;

/** "and we need…" starts a fresh commitment, so an earlier "maybe" stops there. */
const FRESH_START = /(?:\b(?:and|aur|so)\s+|:\s*)(?=(?:we|i|it|please|pls|must|need|want|have|let)\b)/gi;

const lastEnd = (re: RegExp, s: string) => {
  let end = 0;
  for (const m of s.matchAll(re)) end = m.index + m[0].length;
  return end;
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, hazar: 1e3, hazaar: 1e3, lakh: 1e5, lac: 1e5, crore: 1e7 };
const SCALES = "thousand|hazaa?r|lakh|lac|crore";
const DIGITS_RE = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)(?:\\s*(k|${SCALES})s?\\b)?`, "gi");
const WORDS_RE = new RegExp(
  `\\b(?:(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -])?(${Object.keys(NUMBER_WORDS).join("|")})(?:\\s+(${SCALES})s?)?\\b`,
  "gi",
);

/** Numbers in a text: "50k", "₹50,000", "50000" and "fifty thousand" all come out as 50000. */
export function numbersIn(s: string): number[] {
  const out: number[] = [];
  for (const m of normalize(s).matchAll(DIGITS_RE)) {
    const n = Number(m[1].replace(/,/g, ""));
    out.push(Math.round(n * (m[2] ? SCALE[m[2].toLowerCase()] : 1) * 100) / 100);
  }
  for (const [, tens, word, scale] of normalize(s).toLowerCase().matchAll(WORDS_RE)) {
    out.push(((tens ? NUMBER_WORDS[tens] : 0) + NUMBER_WORDS[word]) * (scale ? SCALE[scale] : 1));
  }
  return out;
}

const FILLER = new Set(
  "a an the and or of for to in on by is are be with our we i my your you it its has have need needs want wants this that already will should can let please us client site website".split(" "),
);
const contentWords = (s: string) =>
  (normalize(s).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !FILLER.has(w));
const sameWord = (a: string, b: string) =>
  a === b || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4));

const YES_RE = /^\W*(?:\d+[.)]\s*)?(?:yes|yep|yeah|yup|ok|okay|sure|correct|right|confirmed|haan|ji|theek)\b/i;

export type GuardInput = {
  slot: Slot;
  value: string;
  message: string;
  start: number;
  end: number;
  /** The question a "yes" is answering. Only used when the quote is a yes. */
  context?: string;
};

/** Returns the reasons this fact cannot be Confirmed. An empty list means it passed. */
export function guard({ slot, value, message, start, end, context }: GuardInput): string[] {
  const text = normalize(message);
  const quote = text.slice(start, end);
  const reasons: string[] = [];

  // Work out the part of the sentence the quote belongs to.
  const breaks = /[;!?()]|\.(?!\d)|,(?!\d)|\s-\s(?!\d)|\s(?=(?:but|however|lekin|magar)\b)| {2,}/gi;
  const rawMessage = message.replace(/\r?\n/g, (m) => ";".repeat(m.length)); // a new line ends a thought
  const clauseText = normalize(rawMessage);
  const clauseStart = lastEnd(breaks, clauseText.slice(0, start));
  const nextBreak = clauseText.slice(end).search(breaks);
  const clauseEnd = nextBreak < 0 ? text.length : end + nextBreak;

  const lead = text.slice(clauseStart, start);
  const before = lead.slice(lastEnd(FRESH_START, lead));
  const after = text.slice(end, clauseEnd).split(/\s(?:and|aur)\s/i)[0];
  const restOfText = clauseText.slice(end);

  // 1. Hedge words: "maybe", "ideally", "shayad"
  const hedge =
    (before + quote).match(HEDGE_RE)?.[0] ??
    after.match(HEDGE_RE)?.[0] ??
    text.slice(end, clauseEnd).match(/\band see$/i)?.[0] ??
    restOfText.match(HEDGE_ALONE_AFTER)?.[1] ??
    restOfText.match(DOUBT_AFTER_BUT)?.[1] ??
    clauseText.slice(0, clauseStart).match(HEDGE_ALONE_BEFORE)?.[1] ??
    secondThought(slot, restOfText);
  const namesASite = slot === "design" && /^something like$/i.test(hedge ?? "") && SITE_RE.test(quote);
  if (hedge && !namesASite) reasons.push(`unsure word: "${hedge.trim()}"`);

  // 2. Negation the AI dropped: "no booking needed" read as "booking"
  const valueSaysNo = NEGATION_RE.test(normalize(value));
  const clean = (s: string) => s.replace(NOT_REALLY_NEGATION, "");
  const negation = clean(before + quote).match(NEGATION_RE)?.[0] ?? clean(after).match(NEGATION_AFTER)?.[0];
  if (negation && !valueSaysNo && !hedge) reasons.push(`the client said "${negation.trim()}"`);

  // 3. Vague words with no clear meaning
  const checksQuote = slot === "deadline" || slot === "budget" || slot === "pages" || slot === "done";
  const vagueText = checksQuote ? `${value} ${quote}` : value;
  const vague =
    vagueText.match(VAGUE_RE)?.[0] ??
    `${value} ${quote}`.match(VAGUE_IN_SLOT[slot] ?? /(?!)/)?.[0] ??
    (slot === "pages" || slot === "budget" ? vagueText.match(VAGUE_AMOUNT_RE)?.[0] : undefined) ??
    (slot === "deadline" ? vagueText.match(VAGUE_DATE_RE)?.[0] : undefined);
  if (vague) reasons.push(`vague word: "${vague}"`);

  // 4. A question is not an agreement. "Can you build…" is a polite request, so it is allowed.
  const sentenceEnd = clauseText.slice(end).search(/[.!?;](?!\d)/);
  if (sentenceEnd >= 0 && clauseText[end + sentenceEnd] === "?") {
    const sentenceStart = lastEnd(/[.!?;](?!\d)/g, clauseText.slice(0, start));
    const sentence = clauseText.slice(sentenceStart, end + sentenceEnd).trim();
    const isPolite = /^(?:hi|hey|hello)?\W*(?:can|could|would|will) you (?:please )?(?:build|make|create|design|develop)\b/i.test(sentence);
    const startsAsQuestion = /^(?:can|could|would|will|should|do|does|is|are|what|which|how|when|who)\b/i.test(sentence);
    if (!isPolite && (startsAsQuestion || end + sentenceEnd === clauseEnd)) reasons.push("the client asked this as a question");
  }

  // 5. Two numbers where we need one: "5-7 pages", "3 or 5 pages", "5 pages, maybe 7"
  if (slot === "pages" || slot === "budget") {
    const joined = /\d\s*(?:k|lakhs?)?\s*(?:-|to|or|ya|se)\s*(?:rs\.?|[$₹€£])?\s*\d/i;
    const wholeClause = text.slice(clauseStart, clauseEnd);
    const orElse = /^\s*[,(-]?\s*(?:or|ya|maybe|perhaps|possibly|may be|shayad|up to)\s+(?:even\s+)?(?:rs\.?|[$₹€£])?\s*\d/i;
    const mayChange = /^[^.;!?]{0,20}\b(?:could|might|may) be (?:fewer|more|less)\b/i;
    if (joined.test(wholeClause) || orElse.test(text.slice(end)) || (slot === "budget" && SECOND_AMOUNT.test(text.slice(end))) || mayChange.test(text.slice(end))) reasons.push("the client gave more than one number");
  }

  // 6. "No fixed date" and "budget to be discussed" are firm words, but not an answer
  if (slot !== "features" && slot !== "design" && !/\d/.test(quote) && NO_ANSWER_RE.test(clean(quote))) {
    reasons.push("the client has not decided this yet");
  }

  // 7. The value must come from the client's words, not from the AI
  const support = YES_RE.test(quote) && context ? `${quote} ${context}` : quote;
  const known = numbersIn(support);
  const extra = numbersIn(value.replace(/\bone\b/gi, "")).filter((n) => !known.includes(n));
  if (extra.length) reasons.push(`number not in the client's words: ${extra.join(", ")}`);
  const words = contentWords(value).filter((w) => !/\d/.test(w) && !Object.hasOwn(NUMBER_WORDS, w));
  const supportWords = contentWords(support);
  const matched = words.filter((w) => supportWords.some((s) => sameWord(w, s)));
  if (words.length && matched.length < words.length / 2) reasons.push("the quote does not say this");

  // 8. A firm tone is not an answer: a budget needs an amount and a deadline needs a date
  const missing = reasons.length ? undefined : whatIsMissing(slot, support);
  if (missing) reasons.push(missing);

  return reasons;
}
