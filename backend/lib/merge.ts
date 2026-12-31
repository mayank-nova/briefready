// Turns AI facts into checked items, and adds them to the brief.
// Nothing here overwrites a locked item or hides a contradiction.

import { fillGaps, writeQuestions } from "./gaps";
import { guard, numbersIn } from "./guard";
import { isWebsite } from "./project";
import type { Fact } from "./schema";
import { SINGLE_SLOTS, type Brief, type Item, type Message, type Slot } from "./types";
import { findQuote, normalize } from "./verify";

/** Words repeated more often than this are not checked one by one. It keeps odd input fast. */
const MAX_USES = 40;
/** Keeps a brief inside the limits in schema.ts, so a reply can always be added. */
const MAX_FACTS = 150;

/** "Two rounds of changes is fine" limits the changes. It does not say what counts as finished. */
const onlyRounds = (fact: Fact) =>
  fact.slot === "done" && /\b(?:rounds?|revisions?)\b/i.test(fact.quote) && !/\b(?:live|work(?:s|ing)?|test(?:s|ed)?|launch(?:ed)?|ready|finished|complete[d]?|approve[sd]?)\b/i.test(fact.quote);

const tidy = (s: string) =>
  normalize(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function sameValue(slot: Slot, a: string, b: string): boolean {
  if (tidy(a) === tidy(b)) return true;
  if (slot !== "pages" && slot !== "budget") return false;
  const [x, y] = [numbersIn(a), numbersIn(b)];
  return x.length > 0 && x.length === y.length && x.every((n) => y.includes(n));
}

/** Below this, the second AI is doubtful enough to ask the client. Chosen on test set 1, where no firm detail scored under 0.42. */
export const SURE_ENOUGH = 0.4;
export const SECOND_DOUBT = "a second AI thinks the client may not have settled this";

/** Checks one AI fact against the real message. Only a fact with no reasons stays Confirmed. */
export function checkFact(fact: Fact, message: Message, id: string, context?: string): Item {
  const spans = findQuote(message.text, fact.quote);
  const reasons: string[] = [];
  if (fact.status === "unclear") reasons.push(fact.note?.trim() || "the AI was not sure about this");
  if (spans.length === 0) {
    reasons.push("this quote is not in the client's message");
  } else if (spans.length > MAX_USES) {
    reasons.push("these words are repeated too many times to check");
  } else {
    // If the words appear more than once, one doubtful use is enough to ask.
    for (const span of spans) {
      reasons.push(...guard({ slot: fact.slot, value: fact.value, message: message.text, ...span, context }));
    }
  }
  // One clear reason is enough. The second opinion speaks up only where the rules found nothing.
  if (!reasons.length && fact.sure !== undefined && fact.sure < SURE_ENOUGH) reasons.push(SECOND_DOUBT);
  const span = spans[0];
  return {
    id,
    slot: fact.slot,
    value: fact.value.trim(),
    aiStatus: fact.status,
    status: reasons.length ? "unclear" : "confirmed",
    reasons: [...new Set(reasons)],
    source: span
      ? { messageId: message.id, quote: message.text.slice(span.start, span.end), ...span }
      : null,
    locked: false,
    editedByYou: false,
    ...(fact.sure !== undefined && { sure: fact.sure }),
  };
}

/** Adds one message's facts to a brief and returns a new brief. */
export function addMessage(current: Brief | null, text: string, facts: Fact[]): Brief {
  const messages = current?.messages ?? [];
  const message: Message = { id: `msg_${messages.length + 1}`, text };
  const items: Item[] = (current?.items ?? []).map((i) => ({ ...i }));
  let conflicts = [...(current?.conflicts ?? [])];
  let nextId = 1 + Math.max(0, ...items.map((i) => Number(/^i(\d+)$/.exec(i.id)?.[1] ?? 0)));

  for (const fact of facts.slice(0, MAX_FACTS)) {
    if (!fact.value.trim() || onlyRounds(fact)) continue;
    const linked = items.find((i) => i.id === fact.relatesTo && i.slot === fact.slot);
    const question = current?.questions.find((q) => q.slot === fact.slot)?.text;
    const context = [linked?.value, question].filter(Boolean).join(" ") || undefined;
    const incoming = checkFact(fact, message, `i${nextId}`, context);
    const value = incoming.value!;

    const target =
      linked ??
      items.find((i) => i.slot === fact.slot && i.value !== null && sameValue(i.slot, i.value, value)) ??
      (SINGLE_SLOTS.includes(fact.slot)
        ? items.find((i) => i.slot === fact.slot && (i.status !== "missing" || i.locked))
        : undefined);

    if (!target) {
      items.push(incoming);
      nextId++;
      continue;
    }

    const agrees =
      target.value !== null &&
      (sameValue(target.slot, target.value, value) ||
        (fact.relation === "same" && target === linked && !numbersIn(value).some((n) => !numbersIn(target.value!).includes(n))));
    const clash = () => {
      conflicts = conflicts.filter((c) => c.itemId !== target.id);
      conflicts.push({ itemId: target.id, slot: target.slot, oldValue: target.value ?? "To be confirmed", newValue: value });
    };
    const settle = () => {
      conflicts = conflicts.filter((c) => c.itemId !== target.id);
    };

    if (target.locked) {
      // Locked means locked. Show the difference and let the person decide.
      if (agrees) settle();
      else clash();
    } else if (agrees) {
      if (incoming.status === "confirmed") {
        if (target.status !== "confirmed") {
          Object.assign(target, incoming, { id: target.id, value: target.value });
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
      } else {
        target.reasons = [...new Set([...target.reasons, `also said: "${value}"`])];
      }
    } else if (incoming.status === "confirmed" || fact.relation === "changes" || numbersIn(value).length > 0) {
      clash();
      // The client changed their mind in a later message. That is not the AI's mistake.
      if (target.source?.messageId !== message.id) target.aiStatus = "unclear";
      target.status = "unclear";
      target.reasons = [`the client said "${target.value}" and also "${value}"`];
    } else {
      // A vague remark such as "soon" does not undo a firm date, but it stays visible.
      target.reasons = [...new Set([...target.reasons, `also said: "${value}"`])];
    }
  }

  return refresh({ messages: [...messages, message], items, conflicts, questions: [] });
}

/** Recalculates the gaps and questions. Call it after any change to the items. */
export function refresh(brief: Brief): Brief {
  const website = isWebsite(brief.messages.map((m) => m.text));
  const items = fillGaps(brief.items, website);
  const conflicts = brief.conflicts.filter((c) => items.some((i) => i.id === c.itemId));
  return { ...brief, items, conflicts, questions: writeQuestions({ items, conflicts }, website) };
}
