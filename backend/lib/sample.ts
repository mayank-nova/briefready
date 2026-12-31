// The dental clinic example. The AI's answers here were written by hand, so this
// works without an API key. Everything after the AI step is the real code.

import { addMessage } from "./merge";
import type { Fact } from "./schema";
import type { Brief } from "./types";

export const SAMPLE_MESSAGE =
  "We need a modern website for our dental clinic quickly, ideally before our new branch opens next month. Let patients book appointments online. We have our logo already.";
export const SAMPLE_REPLY = "15 Feb soft launch. 5 pages. WhatsApp link v1.";

const fact = (f: Pick<Fact, "slot" | "value" | "quote"> & Partial<Fact>): Fact => ({
  status: "confirmed",
  note: null,
  relatesTo: null,
  relation: "none",
  ...f,
});

// These say "confirmed" for "modern" and "ideally… next month" on purpose,
// to show the checker catching an over-confident AI.
export const SAMPLE_FACTS: Fact[] = [
  fact({ slot: "features", value: "patients book appointments online", quote: "Let patients book appointments online" }),
  fact({ slot: "deadline", value: "before new branch opens next month", quote: "before our new branch opens next month" }),
  fact({ slot: "design", value: "modern website", quote: "modern website" }),
  fact({ slot: "design", value: "have our logo", quote: "We have our logo already" }),
];
export const sampleReplyFacts = (brief: Brief): Fact[] => [
  fact({ slot: "deadline", value: "15 Feb soft launch", quote: "15 Feb soft launch" }),
  fact({ slot: "pages", value: "5 pages", quote: "5 pages" }),
  fact({
    slot: "features",
    value: "WhatsApp link v1",
    quote: "WhatsApp link v1",
    relatesTo: brief.items.find((i) => i.slot === "features")?.id ?? null,
    relation: "changes",
  }),
];

export function buildSample(): { brief: Brief; afterReply: Brief } {
  const brief = addMessage(null, SAMPLE_MESSAGE, SAMPLE_FACTS);
  return { brief, afterReply: addMessage(brief, SAMPLE_REPLY, sampleReplyFacts(brief)) };
}
