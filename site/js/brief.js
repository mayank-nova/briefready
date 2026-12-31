/* Made by tests/bundle.mjs from backend/lib. Do not edit here. */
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
const short = (s) => s.length > 80 ? `${s.slice(0, 77).trimEnd()}...` : s;
/** Adds a "missing" item for every slot with nothing in it, and removes stale ones. */
function fillGaps(items) {
	const filled = new Set(items.filter((i) => i.status !== "missing").map((i) => i.slot));
	const kept = items.filter((i) => i.status !== "missing" || i.locked || !filled.has(i.slot));
	const present = new Set(kept.map((i) => i.slot));
	const gaps = SLOTS.filter((s) => !present.has(s)).map((slot) => ({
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
function writeQuestions({ items, conflicts }) {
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
		ask(slot, open.value === null ? ASK_MISSING[slot] : `You mentioned "${short(open.source?.quote ?? open.value)}": ${ASK_UNCLEAR[slot]}`);
	}
	return questions.slice(0, 5);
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
new RegExp(`(?<![\\w'])(?:${HEDGE})(?![\\w'])|\\d ?-?ish\\b`, "i");
new RegExp(`^\\s*[,(-]\\s*(${HEDGE})\\s*(?:[.,;!?)\\n]|$)`, "i");
new RegExp(`(?:^|[.,;!?\\n])\\s*(${HEDGE})\\s*,\\s*$`, "i");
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
const SCALES = "thousand|hazaa?r|lakh|lac|crore";
new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)(?:\\s*(k|${SCALES})s?\\b)?`, "gi");
new RegExp(`\\b(?:(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -])?(${Object.keys(NUMBER_WORDS).join("|")})(?:\\s+(${SCALES})s?)?\\b`, "gi");
new Set("a an the and or of for to in on by is are be with our we i my your you it its has have need needs want wants this that already will should can let please us client site website".split(" "));
// backend/lib/merge.ts
/** Recalculates the gaps and questions. Call it after any change to the items. */
function refresh(brief) {
	const items = fillGaps(brief.items);
	const conflicts = brief.conflicts.filter((c) => items.some((i) => i.id === c.itemId));
	return {
		...brief,
		items,
		conflicts,
		questions: writeQuestions({
			items,
			conflicts
		})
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
export { SINGLE_SLOTS, editItem };
