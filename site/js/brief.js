/* Made by tests/bundle.mjs from backend/lib. Do not edit here. */
// backend/lib/project.ts
const SITE = /\b(?:web ?sites?|web ?pages?|web ?apps?|web ?shops?|site|pages?|e-?commerce|online (?:store|shop|booking|ordering)|portal|blog|wordpress|shopify|(?:need|want) an? (?:\w+ )?(?:shop|store))\b/i;
const THING = "(?:logos?|reels?|videos?|posters?|flyers?|brochures?|banners?|packaging|illustrations?|business cards?|animations?|branding|brand identity|thumbnails?|apps?)";
/** The thing has to be asked for. "We have our logo" is not a request for a logo. */
const OTHER_WORK = new RegExp(`(?<!n[o'’]t )\\b(?:need|want|make|design|create|edit|build|looking for|require)\\b(?:(?!\\b(?:have|has|our|ready)\\b)[^.!?,;:–\\n]){0,40}\\b${THING}\\b(?! (?:is |are )?(?:ready|done|hai|already))|\\b${THING}\\b[^.!?\\n]{0,20}\\bchahiye\\b`, "i");
/** False only when the client asks for something else and never mentions a website. */
const isWebsite = (texts) => {
	const all = texts.join("\n");
	return SITE.test(all) || !OTHER_WORK.test(all);
};
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
const DAY = "\\d{1,2}(?:st|nd|rd|th)?";
const EXACT_DATE = new RegExp(`\\b(?:${DAY}(?: of)? ${MONTH}|${MONTH}\\.? ${DAY}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4})\\b`, "i");
/** "Launch on 15 March, but it can slip" has a date, so the question is whether it is fixed. */
const hasExactDate = (text) => EXACT_DATE.test(text);
/** "Like Nykaa" and "something like stripe.com" already name an example. */
const namesExample = (text) => /\blike (?:the )?[A-Z]\w+|(?<![\w@.])[\w-]+\.(?:com|in|io|app|org|net|co|design|dev|studio)\b/.test(text);
// backend/lib/types.ts
const SLOTS = [
	"features",
	"pages",
	"deadline",
	"budget",
	"content",
	"approver",
	"done",
	"design"
];
/** These can only have one answer. The others can hold a list. */
const SINGLE_SLOTS = [
	"pages",
	"deadline",
	"budget",
	"approver"
];
const ASK_MISSING = {
	features: "What should visitors be able to do on the site? For example book, buy or contact you.",
	pages: "How many pages do you need, and which ones?",
	deadline: "What date does this need to be live by?",
	budget: "What budget have you set aside for this?",
	content: "Who will provide the text and photos for the site?",
	approver: "Who gives the final approval on your side?",
	done: "What needs to be in place for you to call this finished?",
	design: "Do you have a logo, brand colours, or any websites you like the look of?"
};
/** For a logo, a video or an app. */
const ASK_OTHER_WORK = {
	features: "What exactly should I make, and what must it include?",
	deadline: "What date do you need this by?",
	content: "Who will provide the text, photos or other material?",
	design: "Do you have brand colours, or any examples you like the look of?"
};
const ASK_UNCLEAR = {
	features: "is that definitely part of this project?",
	pages: "how many pages should I plan for exactly?",
	deadline: "what exact date should I plan for?",
	budget: "what figure should I plan around?",
	content: "can you confirm who will provide this, and when?",
	approver: "can you confirm who gives the final approval?",
	done: "can you tell me exactly what that should include?",
	design: "could you share one or two websites that have the look you want?"
};
const askUnclear = (slot, said, website) => slot === "deadline" && hasExactDate(said) ? "is that date fixed?" : slot === "design" && namesExample(said) ? "what do you like most about it?" : slot === "design" && !website ? "could you share one or two examples that have the look you want?" : ASK_UNCLEAR[slot];
const short = (s) => s.length > 80 ? `${s.slice(0, 77).trimEnd()}...` : s;
/** Adds a "missing" item for every slot with nothing in it, and removes stale ones. */
function fillGaps(items, website = true) {
	const slots = SLOTS.filter((s) => s !== "pages" || website);
	const filled = new Set(items.filter((i) => i.status !== "missing").map((i) => i.slot));
	const kept = items.filter((i) => i.status !== "missing" || i.locked || !filled.has(i.slot) && slots.includes(i.slot));
	const present = new Set(kept.map((i) => i.slot));
	const gaps = slots.filter((s) => !present.has(s)).map((slot) => ({
		id: `missing_${slot}`,
		slot,
		value: null,
		aiStatus: "missing",
		status: "missing",
		reasons: ["the client has not mentioned this"],
		source: null,
		locked: false,
		editedByYou: false
	}));
	return [...kept, ...gaps].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
}
/** At most five questions, one per slot. Contradictions first, then the biggest blockers. */
function writeQuestions({ items, conflicts }, website = true) {
	const questions = [];
	const asked = /* @__PURE__ */ new Set();
	const ask = (slot, text) => {
		if (asked.has(slot)) return;
		asked.add(slot);
		questions.push({
			slot,
			text
		});
	};
	for (const c of conflicts) ask(c.slot, `I have "${short(c.oldValue)}" noted, but also "${short(c.newValue)}". Which one should I go with?`);
	for (const slot of SLOTS) {
		const open = items.find((i) => i.slot === slot && i.status !== "confirmed" && !i.locked);
		if (!open) continue;
		ask(slot, open.value === null ? !website && ASK_OTHER_WORK[slot] || ASK_MISSING[slot] : `You mentioned "${short(open.source?.quote ?? open.value)}": ${askUnclear(slot, open.source?.quote ?? open.value, website)}`);
	}
	return questions.slice(0, 5);
}
// backend/lib/verify.ts
/** Swaps look-alike characters one for one, so positions stay the same. */
function normalize(s) {
	return s.replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, "\"").replace(/[\u2013\u2014]/g, "-").replace(/\s/g, " ");
}
const isWordChar = (c) => c !== void 0 && /[\p{L}\p{N}]/u.test(c);
/** Every place the quote appears. "5 pages" does not match inside "15 pages". */
function findQuote(message, quote) {
	const needle = normalize(quote).replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, "");
	if (!needle) return [];
	const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
	const spans = [];
	for (const m of normalize(message).matchAll(pattern)) {
		const start = m.index;
		const end = start + m[0].length;
		const cutsFront = isWordChar(message[start]) && isWordChar(message[start - 1]);
		const cutsBack = isWordChar(message[end - 1]) && isWordChar(message[end]);
		if (!cutsFront && !cutsBack) spans.push({
			start,
			end
		});
	}
	return spans;
}
// backend/lib/guard.ts
const HEDGE = [
	"maybe",
	"may be",
	"perhaps",
	"possibly",
	"probably",
	"ideally",
	"hopefully",
	"preferably",
	"might",
	"tentative(?:ly)?",
	"i think",
	"i guess",
	"we think",
	"not sure",
	"unsure",
	"not decided",
	"undecided",
	"don'?t know",
	"thinking (?:about|of)",
	"considering",
	"would be nice",
	"nice to have",
	"if possible",
	"if (?:the )?budget allows",
	"depends",
	"or so",
	"tbd",
	"later on",
	"in (?:the )?future",
	"may(?= (?:need|want|add|have|also|not|require|get|go|use)\\b)",
	"(?:around|about|approx(?:imately)?\\.?|roughly|nearly|almost|like|lagbhag|kareeb)(?= ?(?:rs\\.? ?|inr ?|[$₹€£] ?)?\\d)",
	"would love",
	"some ?day",
	"one day",
	"eventually",
	"at some point",
	"(?:was|were|are|been|just) thinking",
	"wondering",
	"let'?s see",
	"we'?ll see",
	"if (?:needed|required|you can|we can|there'?s time|time allows)",
	"can stretch",
	"open to",
	"not (?:convinced|certain|final|fixed)",
	"optional(?:ly)?",
	"sometime",
	"something like",
	"some kind of",
	"sort of",
	"would prefer",
	"we'd prefer",
	"i'd prefer",
	"either",
	"could (?:be|have)",
	"not a priority",
	"(?:budget|deadline) was",
	"and see",
	"aa?s ?paa?s",
	"shayad",
	"ho sakta",
	"dekhte",
	"dekhenge",
	"dekhna",
	"sochte",
	"sochenge",
	"soch rahe",
	"pata nahi",
	"baad mein",
	"baad me"
].join("|");
const HEDGE_RE = new RegExp(`(?<![\\w'])(?:${HEDGE})(?![\\w'])|\\d ?-?ish\\b`, "i");
const HEDGE_ALONE_AFTER = new RegExp(`^\\s*[,(-]\\s*(${HEDGE})\\s*(?:[.,;!?)\\n]|$)`, "i");
const HEDGE_ALONE_BEFORE = new RegExp(`(?:^|[.,;!?\\n])\\s*(${HEDGE})\\s*,\\s*$`, "i");
const NEGATION_RE = /(?<![\w'])(?:no|not|without|never|none|except|excluding|instead of|skip|drop|avoid|remove|leave out|against|no longer|nahi|nahin|bina|cannot|(?:do|does|did|is|are|was|wo|ca|would|should)n'?t)(?![\w'])/i;
const NOT_REALLY_NEGATION = /\b(?:(?:no|not)\s+(?:later|more|less|fewer|longer|only|just|problem)|not\s+(?:a|one)\s+(?:single\s+)?(?:day|page|rupee)|without\s+(?:fail|delay)|(?:can(?:no|')?t|can not|must not|should ?n[o']t|will not|won't|do(?:n't| not) want to)\s+(?:exceed|cross|(?:go|spend|pay|be)\s+(?:over|above|beyond|past|more than|higher than)))\b/gi;
const NEGATION_AFTER = /\bnahin?\b|(?:not|n'?t|nahi|nahin)\s+(?:be\s+)?(?:needed|required|necessary|important|confirmed|final(?:ised|ized)?|decided|ready|chahiye)\b/i;
const VAGUE_RE = /\b(?:modern|quick(?:ly)?|fast|soon|asap|urgent(?:ly)?|nice|clean|professional|simple|premium|cheap|affordable|reasonable|good|great|cool|attractive|unique|jaldi|accha|achha|sasta|user[- ]?friendly|high[- ]quality|eye[- ]?catching|stunning|beautiful|sleek|elegant|stand out|make it pop)\b/i;
const VAGUE_AMOUNT_RE = /\b(?:few|some|several|couple|many|multiple|low|small|tight|flexible|kuch)\b/i;
const VAGUE_DATE_RE = /\b(?:(?:next|this|coming|end of(?: the)?) (?:week|month|quarter|year)|month end|year end)\b/i;
/** Words that name no one person, or that nobody can check. */
const VAGUE_IN_SLOT = {
	approver: /\b(?:some(?:one|body)|any(?:one|body)|every(?:one|body)|koi|we all|committee|board|(?:the|our) (?:whole |entire )?team(?! lead))\b/i,
	done: /\b(?:happy|satisfied)\b/i,
	content: /\blater\b/i
};
/** "Something like stripe.com" answers our question about the look, so it is not a doubt there. */
const SITE_RE = /(?<![\w@.])[\w-]+\.(?:com|in|io|app|org|net|co|design|dev|studio)\b/i;
const MONTH_RE = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;
/** "10 days" and "Q2" have a number in them, but they are not a date. */
const NOT_A_DATE = /\b\d+\s*-?\s*(?:hours?|days?|din|weeks?|haft[ae]|months?|mahin[ae])\b|\bq[1-4]\b/gi;
const LISTS_PAGES = /\b(?:home|about|contact|services?|menu|gallery|shop|blog|faqs?|pricing|team)\b/i;
/** "The budget is fixed" sounds firm, but it does not say how much. */
function whatIsMissing(slot, said) {
	const sums = said.replace(/\bone\b(?!\s+(?:thousand|hazaa?r|lakh|lac|crore))/gi, "");
	if (slot === "budget" && !numbersIn(sums).length) return "there is no amount";
	if (slot === "pages" && !numbersIn(said).length && !LISTS_PAGES.test(said)) return "there is no page count";
	const dated = said.replace(NOT_A_DATE, "");
	if (slot === "deadline" && !/\d/.test(dated) && !MONTH_RE.test(dated)) return "there is no exact date";
}
/** "I want a chatbot but I am not convinced" */
const DOUBT_AFTER_BUT = /^[^.;!?]{0,40}?\b(?:but|lekin|magar)\b[^.;!?]*?\b(not (?:sure|convinced|certain|decided|final)|let'?s see|we'?ll see|depends|no budget)\b/i;
/** A second thought right after the answer: "50k, ideally less", "1 March, but it can slip", "2 lakh. We can stretch a bit". */
const SOFTER_AFTER = /^[^.;!?\d]{0,24}?[,(-]\s*(?:but |and )?(hopefully|ideally|preferably)\b/i;
const NEGOTIABLE = /^\s*(?:[,(-]\s*)?(?:but |and |though )?(?:(?:it'?s|that'?s|is|a|bit|little|somewhat|quite|slightly) )*(flexible|negotiable)\b/i;
const CAN = "(?:can|could|may|might)";
const SLIPS = new RegExp(`^(?:[^.;!?]*?(?:[,(-]|\\b(?:but|and|though|lekin)\\b)\\s*(?:but |and )?(?:(?:it|this|that|we|the date) )?|[^.;!?]*[.;!]\\s*(?:but )?(?:it|this|that|the date) )(${CAN} (?:also )?(?:slip|shift|wait|move|be (?:later|pushed|moved|extended|delayed|flexible)))\\b`, "i");
const STRETCHES = new RegExp(`^[^.;!?]*[.;!,(-]?\\s*(?:but |and |though )?(?:we|i|it) (${CAN} (?:also )?(?:stretch|increase (?:it|that|this|the budget)|spend more|go (?:a (?:bit|little) |slightly )?(?:higher|up|over|above|more)|be (?:more|less|higher|lower|negotiated)))\\b`, "i");
/** "2 lakh, max 2.5 if it is really good" is two amounts. "50k, max 3 rounds" is one. */
const SECOND_AMOUNT = /^[^.;!?\d]{0,12}[,(-]\s*(?:but |and |or )?(?:max(?:imum)?|at most|up ?to)\s+(?:rs\.? ?|inr ?|[$₹€£] ?)?\d[\d,.]*\s*(?:k|lakhs?|lacs?|crores?)?\b(?!\s*(?:pages?|rounds?|revisions?|changes|days?|weeks?|months?|products?|people|users?))/i;
const ANSWERS = [
	"deadline",
	"budget",
	"pages",
	"content",
	"approver"
];
const secondThought = (slot, rest) => !ANSWERS.includes(slot) ? void 0 : rest.match(SOFTER_AFTER)?.[1] ?? (slot === "deadline" ? rest.match(SLIPS)?.[1] : void 0) ?? (slot === "budget" ? rest.match(STRETCHES)?.[1] : void 0) ?? (slot === "deadline" || slot === "budget" ? rest.match(NEGOTIABLE)?.[1] : void 0);
const NO_ANSWER_RE = /\b(?:no|not|without|don'?t|haven'?t|hasn'?t|nahi|koi)\b.*\b(?:date|deadline|budget|limit|idea|figure|number|fixed|set|decided|decide|final|sure)\b|\b(?:date|deadline|budget)\b.*\bnahi\b|\b(?:to be|will be|yet to|need to|still) (?:be )?(?:discuss|decide|agree|confirm|final)/i;
/** "and we need…" starts a fresh commitment, so an earlier "maybe" stops there. */
const FRESH_START = /(?:\b(?:and|aur|so)\s+|:\s*)(?=(?:we|i|it|please|pls|must|need|want|have|let)\b)/gi;
const lastEnd = (re, s) => {
	let end = 0;
	for (const m of s.matchAll(re)) end = m.index + m[0].length;
	return end;
};
const NUMBER_WORDS = {
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	seven: 7,
	eight: 8,
	nine: 9,
	ten: 10,
	eleven: 11,
	twelve: 12,
	fifteen: 15,
	twenty: 20,
	thirty: 30,
	forty: 40,
	fifty: 50,
	sixty: 60,
	seventy: 70,
	eighty: 80,
	ninety: 90
};
const SCALE = {
	k: 1e3,
	thousand: 1e3,
	hazar: 1e3,
	hazaar: 1e3,
	lakh: 1e5,
	lac: 1e5,
	crore: 1e7
};
const SCALES = "thousand|hazaa?r|lakh|lac|crore";
const DIGITS_RE = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)(?:\\s*(k|${SCALES})s?\\b)?`, "gi");
const WORDS_RE = new RegExp(`\\b(?:(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -])?(${Object.keys(NUMBER_WORDS).join("|")})(?:\\s+(${SCALES})s?)?\\b`, "gi");
/** Numbers in a text: "50k", "₹50,000", "50000" and "fifty thousand" all come out as 50000. */
function numbersIn(s) {
	const out = [];
	for (const m of normalize(s).matchAll(DIGITS_RE)) {
		const n = Number(m[1].replace(/,/g, ""));
		out.push(Math.round(n * (m[2] ? SCALE[m[2].toLowerCase()] : 1) * 100) / 100);
	}
	for (const [, tens, word, scale] of normalize(s).toLowerCase().matchAll(WORDS_RE)) out.push(((tens ? NUMBER_WORDS[tens] : 0) + NUMBER_WORDS[word]) * (scale ? SCALE[scale] : 1));
	return out;
}
const FILLER = new Set("a an the and or of for to in on by is are be with our we i my your you it its has have need needs want wants this that already will should can let please us client site website".split(" "));
const contentWords = (s) => (normalize(s).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !FILLER.has(w));
const sameWord = (a, b) => a === b || a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4);
const YES_RE = /^\W*(?:\d+[.)]\s*)?(?:yes|yep|yeah|yup|ok|okay|sure|correct|right|confirmed|haan|ji|theek)\b/i;
/** Returns the reasons this fact cannot be Confirmed. An empty list means it passed. */
function guard({ slot, value, message, start, end, context }) {
	const text = normalize(message);
	const quote = text.slice(start, end);
	const reasons = [];
	const breaks = /[;!?()]|\.(?!\d)|,(?!\d)|\s-\s(?!\d)|\s(?=(?:but|however|lekin|magar)\b)| {2,}/gi;
	const clauseText = normalize(message.replace(/\r?\n/g, (m) => ";".repeat(m.length)));
	const clauseStart = lastEnd(breaks, clauseText.slice(0, start));
	const nextBreak = clauseText.slice(end).search(breaks);
	const clauseEnd = nextBreak < 0 ? text.length : end + nextBreak;
	const lead = text.slice(clauseStart, start);
	const before = lead.slice(lastEnd(FRESH_START, lead));
	const after = text.slice(end, clauseEnd).split(/\s(?:and|aur)\s/i)[0];
	const restOfText = clauseText.slice(end);
	const hedge = (before + quote).match(HEDGE_RE)?.[0] ?? after.match(HEDGE_RE)?.[0] ?? text.slice(end, clauseEnd).match(/\band see$/i)?.[0] ?? restOfText.match(HEDGE_ALONE_AFTER)?.[1] ?? restOfText.match(DOUBT_AFTER_BUT)?.[1] ?? clauseText.slice(0, clauseStart).match(HEDGE_ALONE_BEFORE)?.[1] ?? secondThought(slot, restOfText);
	const namesASite = slot === "design" && /^something like$/i.test(hedge ?? "") && SITE_RE.test(quote);
	if (hedge && !namesASite) reasons.push(`unsure word: "${hedge.trim()}"`);
	const valueSaysNo = NEGATION_RE.test(normalize(value));
	const clean = (s) => s.replace(NOT_REALLY_NEGATION, "");
	const negation = clean(before + quote).match(NEGATION_RE)?.[0] ?? clean(after).match(NEGATION_AFTER)?.[0];
	if (negation && !valueSaysNo && !hedge) reasons.push(`the client said "${negation.trim()}"`);
	const vagueText = slot === "deadline" || slot === "budget" || slot === "pages" || slot === "done" ? `${value} ${quote}` : value;
	const vague = vagueText.match(VAGUE_RE)?.[0] ?? `${value} ${quote}`.match(VAGUE_IN_SLOT[slot] ?? /(?!)/)?.[0] ?? (slot === "pages" || slot === "budget" ? vagueText.match(VAGUE_AMOUNT_RE)?.[0] : void 0) ?? (slot === "deadline" ? vagueText.match(VAGUE_DATE_RE)?.[0] : void 0);
	if (vague) reasons.push(`vague word: "${vague}"`);
	const sentenceEnd = clauseText.slice(end).search(/[.!?;](?!\d)/);
	if (sentenceEnd >= 0 && clauseText[end + sentenceEnd] === "?") {
		const sentenceStart = lastEnd(/[.!?;](?!\d)/g, clauseText.slice(0, start));
		const sentence = clauseText.slice(sentenceStart, end + sentenceEnd).trim();
		const isPolite = /^(?:hi|hey|hello)?\W*(?:can|could|would|will) you (?:please )?(?:build|make|create|design|develop)\b/i.test(sentence);
		const startsAsQuestion = /^(?:can|could|would|will|should|do|does|is|are|what|which|how|when|who)\b/i.test(sentence);
		if (!isPolite && (startsAsQuestion || end + sentenceEnd === clauseEnd)) reasons.push("the client asked this as a question");
	}
	if (slot === "pages" || slot === "budget") {
		const joined = /\d\s*(?:k|lakhs?)?\s*(?:-|to|or|ya|se)\s*(?:rs\.?|[$₹€£])?\s*\d/i;
		const wholeClause = text.slice(clauseStart, clauseEnd);
		if (joined.test(wholeClause) || /^\s*[,(-]?\s*(?:or|ya|maybe|perhaps|possibly|may be|shayad|up to)\s+(?:even\s+)?(?:rs\.?|[$₹€£])?\s*\d/i.test(text.slice(end)) || slot === "budget" && SECOND_AMOUNT.test(text.slice(end)) || /^[^.;!?]{0,20}\b(?:could|might|may) be (?:fewer|more|less)\b/i.test(text.slice(end))) reasons.push("the client gave more than one number");
	}
	if (slot !== "features" && slot !== "design" && !/\d/.test(quote) && NO_ANSWER_RE.test(clean(quote))) reasons.push("the client has not decided this yet");
	const support = YES_RE.test(quote) && context ? `${quote} ${context}` : quote;
	const known = numbersIn(support);
	const extra = numbersIn(value.replace(/\bone\b/gi, "")).filter((n) => !known.includes(n));
	if (extra.length) reasons.push(`number not in the client's words: ${extra.join(", ")}`);
	const words = contentWords(value).filter((w) => !/\d/.test(w) && !Object.hasOwn(NUMBER_WORDS, w));
	const supportWords = contentWords(support);
	const matched = words.filter((w) => supportWords.some((s) => sameWord(w, s)));
	if (words.length && matched.length < words.length / 2) reasons.push("the quote does not say this");
	const missing = reasons.length ? void 0 : whatIsMissing(slot, support);
	if (missing) reasons.push(missing);
	return reasons;
}
// backend/lib/merge.ts
/** Words repeated more often than this are not checked one by one. It keeps odd input fast. */
const MAX_USES = 40;
/** Keeps a brief inside the limits in schema.ts, so a reply can always be added. */
const MAX_FACTS = 150;
/** "Two rounds of changes is fine" limits the changes. It does not say what counts as finished. */
const onlyRounds = (fact) => fact.slot === "done" && /\b(?:rounds?|revisions?)\b/i.test(fact.quote) && !/\b(?:live|work(?:s|ing)?|test(?:s|ed)?|launch(?:ed)?|ready|finished|complete[d]?|approve[sd]?)\b/i.test(fact.quote);
const tidy = (s) => normalize(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function sameValue(slot, a, b) {
	if (tidy(a) === tidy(b)) return true;
	if (slot !== "pages" && slot !== "budget") return false;
	const [x, y] = [numbersIn(a), numbersIn(b)];
	return x.length > 0 && x.length === y.length && x.every((n) => y.includes(n));
}
const SECOND_DOUBT = "a second AI thinks the client may not have settled this";
/** Checks one AI fact against the real message. Only a fact with no reasons stays Confirmed. */
function checkFact(fact, message, id, context) {
	const spans = findQuote(message.text, fact.quote);
	const reasons = [];
	if (fact.status === "unclear") reasons.push(fact.note?.trim() || "the AI was not sure about this");
	if (spans.length === 0) reasons.push("this quote is not in the client's message");
	else if (spans.length > MAX_USES) reasons.push("these words are repeated too many times to check");
	else for (const span of spans) reasons.push(...guard({
		slot: fact.slot,
		value: fact.value,
		message: message.text,
		...span,
		context
	}));
	if (!reasons.length && fact.sure !== void 0 && fact.sure < .4) reasons.push(SECOND_DOUBT);
	const span = spans[0];
	return {
		id,
		slot: fact.slot,
		value: fact.value.trim(),
		aiStatus: fact.status,
		status: reasons.length ? "unclear" : "confirmed",
		reasons: [...new Set(reasons)],
		source: span ? {
			messageId: message.id,
			quote: message.text.slice(span.start, span.end),
			...span
		} : null,
		locked: false,
		editedByYou: false,
		...fact.sure !== void 0 && { sure: fact.sure }
	};
}
/** Adds one message's facts to a brief and returns a new brief. */
function addMessage(current, text, facts) {
	const messages = current?.messages ?? [];
	const message = {
		id: `msg_${messages.length + 1}`,
		text
	};
	const items = (current?.items ?? []).map((i) => ({ ...i }));
	let conflicts = [...current?.conflicts ?? []];
	let nextId = 1 + Math.max(0, ...items.map((i) => Number(/^i(\d+)$/.exec(i.id)?.[1] ?? 0)));
	for (const fact of facts.slice(0, MAX_FACTS)) {
		if (!fact.value.trim() || onlyRounds(fact)) continue;
		const linked = items.find((i) => i.id === fact.relatesTo && i.slot === fact.slot);
		const question = current?.questions.find((q) => q.slot === fact.slot)?.text;
		const context = [linked?.value, question].filter(Boolean).join(" ") || void 0;
		const incoming = checkFact(fact, message, `i${nextId}`, context);
		const value = incoming.value;
		const target = linked ?? items.find((i) => i.slot === fact.slot && i.value !== null && sameValue(i.slot, i.value, value)) ?? (SINGLE_SLOTS.includes(fact.slot) ? items.find((i) => i.slot === fact.slot && (i.status !== "missing" || i.locked)) : void 0);
		if (!target) {
			items.push(incoming);
			nextId++;
			continue;
		}
		const agrees = target.value !== null && (sameValue(target.slot, target.value, value) || fact.relation === "same" && target === linked && !numbersIn(value).some((n) => !numbersIn(target.value).includes(n)));
		const clash = () => {
			conflicts = conflicts.filter((c) => c.itemId !== target.id);
			conflicts.push({
				itemId: target.id,
				slot: target.slot,
				oldValue: target.value ?? "To be confirmed",
				newValue: value
			});
		};
		const settle = () => {
			conflicts = conflicts.filter((c) => c.itemId !== target.id);
		};
		if (target.locked) {
			if (agrees) settle();
			else clash();
		} else if (agrees) {
			if (incoming.status === "confirmed") {
				if (target.status !== "confirmed") {
					Object.assign(target, incoming, {
						id: target.id,
						value: target.value
					});
					settle();
				}
			} else if (target.status === "confirmed" && incoming.source) {
				target.status = "unclear";
				target.aiStatus = incoming.aiStatus;
				target.reasons = incoming.reasons;
			}
		} else if (target.status !== "confirmed") {
			if (incoming.status === "confirmed" || target.status === "missing" || fact.relation === "changes") {
				Object.assign(target, incoming, { id: target.id });
				settle();
			} else target.reasons = [.../* @__PURE__ */ new Set([...target.reasons, `also said: "${value}"`])];
		} else if (incoming.status === "confirmed" || fact.relation === "changes" || numbersIn(value).length > 0) {
			clash();
			if (target.source?.messageId !== message.id) target.aiStatus = "unclear";
			target.status = "unclear";
			target.reasons = [`the client said "${target.value}" and also "${value}"`];
		} else target.reasons = [.../* @__PURE__ */ new Set([...target.reasons, `also said: "${value}"`])];
	}
	return refresh({
		messages: [...messages, message],
		items,
		conflicts,
		questions: []
	});
}
/** Recalculates the gaps and questions. Call it after any change to the items. */
function refresh(brief) {
	const website = isWebsite(brief.messages.map((m) => m.text));
	const items = fillGaps(brief.items, website);
	const conflicts = brief.conflicts.filter((c) => items.some((i) => i.id === c.itemId));
	return {
		...brief,
		items,
		conflicts,
		questions: writeQuestions({
			items,
			conflicts
		}, website)
	};
}
// backend/lib/brief.ts
/** The freelancer types in the right answer. It is locked so replies cannot change it. */
function editItem(brief, id, value) {
	if (!value.trim()) return brief;
	return refresh({
		...brief,
		conflicts: brief.conflicts.filter((c) => c.itemId !== id),
		items: brief.items.map((i) => i.id === id ? {
			...i,
			id: i.id.startsWith("missing_") ? `you_${i.slot}` : i.id,
			value: value.trim(),
			status: "confirmed",
			reasons: ["added by you"],
			source: null,
			locked: true,
			editedByYou: true,
			sure: void 0
		} : i)
	});
}
export { SINGLE_SLOTS, addMessage, editItem, hasExactDate, isWebsite, namesExample };
