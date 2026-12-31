// Finds what the client has not told us, and writes the questions to ask.

import { SLOTS, type Brief, type Item, type Question, type Slot } from "./types";

export const MAX_QUESTIONS = 5;

const ASK_MISSING: Record<Slot, string> = {
  features: "What should visitors be able to do on the site? For example book, buy or contact you.",
  pages: "How many pages do you need, and which ones?",
  deadline: "What date does this need to be live by?",
  budget: "What budget have you set aside for this?",
  content: "Who will provide the text and photos for the site?",
  approver: "Who gives the final approval on your side?",
  done: "What needs to be in place for you to call this finished?",
  design: "Do you have a logo, brand colours, or any websites you like the look of?",
};

const ASK_UNCLEAR: Record<Slot, string> = {
  features: "is that definitely part of this project?",
  pages: "how many pages should I plan for exactly?",
  deadline: "what exact date should I plan for?",
  budget: "what figure should I plan around?",
  content: "can you confirm who will provide this, and when?",
  approver: "can you confirm who gives the final approval?",
  done: "can you tell me exactly what that should include?",
  design: "could you share one or two websites that have the look you want?",
};

const short = (s: string) => (s.length > 80 ? `${s.slice(0, 77).trimEnd()}...` : s);

/** Adds a "missing" item for every slot with nothing in it, and removes stale ones. */
export function fillGaps(items: Item[]): Item[] {
  const filled = new Set(items.filter((i) => i.status !== "missing").map((i) => i.slot));
  const kept = items.filter((i) => i.status !== "missing" || i.locked || !filled.has(i.slot));
  const present = new Set(kept.map((i) => i.slot));
  const gaps = SLOTS.filter((s) => !present.has(s)).map(
    (slot): Item => ({
      id: `missing_${slot}`,
      slot,
      value: null,
      aiStatus: "missing",
      status: "missing",
      reasons: ["the client has not mentioned this"],
      source: null,
      locked: false,
      editedByYou: false,
    }),
  );
  return [...kept, ...gaps].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
}

/** At most five questions, one per slot. Contradictions first, then the biggest blockers. */
export function writeQuestions({ items, conflicts }: Pick<Brief, "items" | "conflicts">): Question[] {
  const questions: Question[] = [];
  const asked = new Set<Slot>();
  const ask = (slot: Slot, text: string) => {
    if (asked.has(slot)) return;
    asked.add(slot);
    questions.push({ slot, text });
  };

  for (const c of conflicts) {
    ask(c.slot, `I have "${short(c.oldValue)}" noted, but also "${short(c.newValue)}". Which one should I go with?`);
  }
  for (const slot of SLOTS) {
    const open = items.find((i) => i.slot === slot && i.status !== "confirmed" && !i.locked);
    if (!open) continue;
    ask(
      slot,
      open.value === null
        ? ASK_MISSING[slot]
        : `You mentioned "${short(open.source?.quote ?? open.value)}": ${ASK_UNCLEAR[slot]}`,
    );
  }
  return questions.slice(0, MAX_QUESTIONS);
}
