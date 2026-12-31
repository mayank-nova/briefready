import { describe, expect, it } from "vitest";
import { addMessage, checkFact } from "@/lib/merge";
import type { Fact } from "@/lib/schema";
import { BriefSchema } from "@/lib/schema";
import type { Slot } from "@/lib/types";

/** An over-confident AI: always says "confirmed". */
const fact = (slot: Slot, quote: string, value = quote): Fact => ({
  slot, value, quote, status: "confirmed", note: null, relatesTo: null, relation: "none",
});
const check = (text: string, slot: Slot, quote: string, value = quote) =>
  checkFact(fact(slot, quote, value), { id: "msg_1", text }, "i1");

const firmButNotExact: [string, Slot, string][] = [
  ["Go live as early as possible", "deadline", "as early as possible"],
  ["Ready by summer", "deadline", "by summer"],
  ["Launch in Q2", "deadline", "in Q2"],
  ["Launch before Diwali", "deadline", "before Diwali"],
  ["It has to be ready before our new branch opens", "deadline", "before our new branch opens"],
  ["We need it in two weeks", "deadline", "in two weeks"],
  ["We need it within 10 days", "deadline", "within 10 days"],
  ["Need it by Friday", "deadline", "by Friday"],
  ["The budget is fixed", "budget", "The budget is fixed"],
  ["We have a decent budget", "budget", "a decent budget"],
  ["Same budget as last year", "budget", "Same budget as last year"],
  ["Budget is not an issue", "budget", "Budget is not an issue"],
  ["The budget is the one we discussed", "budget", "The budget is the one we discussed"],
  ["We need the standard pages", "pages", "the standard pages"],
  ["Same pages as our old site", "pages", "Same pages as our old site"],
  ["Someone from our team will approve", "approver", "Someone from our team will approve"],
  ["The committee will approve it at the end", "approver", "The committee will approve it"],
  ["Our team will approve it", "approver", "Our team will approve it"],
  ["It is done when everyone is happy", "done", "when everyone is happy"],
  ["Content will come later", "content", "Content will come later"],
  ["It should be user friendly", "features", "user friendly"],
  ["Make it pop", "design", "Make it pop"],
  ["Something like Apple", "design", "Something like Apple"],
];
describe("a firm tone is not an exact answer", () => {
  it.each(firmButNotExact)("%s", (text, slot, quote) => {
    const item = check(text, slot, quote);
    expect(item.status).toBe("unclear");
    expect(item.reasons.length).toBeGreaterThan(0);
  });
});

const exact: [string, Slot, string, string?][] = [
  ["Launch on 12/03/2027", "deadline", "12/03/2027"],
  ["It must be live by 1st April", "deadline", "by 1st April"],
  ["Live by the end of March", "deadline", "by the end of March"],
  ["Budget max 50k", "budget", "max 50k"],
  ["We can pay fifty thousand rupees", "budget", "fifty thousand rupees", "50,000 rupees"],
  ["Budget 50 hazar hai", "budget", "50 hazar", "50,000"],
  ["Budget is one lakh", "budget", "one lakh", "1 lakh"],
  ["A one-page site", "pages", "one-page site", "1 page"],
  ["Home, About and Contact pages", "pages", "Home, About and Contact pages"],
  ["We need 5 standard pages", "pages", "5 standard pages"],
  ["My sister Meera will approve the design", "approver", "My sister Meera will approve the design"],
  ["Our team lead Raj approves it", "approver", "Our team lead Raj approves it"],
  ["A pop-up for the newsletter", "features", "pop-up for the newsletter"],
];
describe("keeps an exact answer confirmed", () => {
  it.each(exact)("%s", (text, slot, quote, value) => {
    const item = check(text, slot, quote, value);
    expect(item.reasons).toEqual([]);
    expect(item.status).toBe("confirmed");
  });
});

describe("very long or repeated text", () => {
  it("asks instead of confirming when the same words repeat too often to check", () => {
    const item = check("5 pages ".repeat(1000).trim(), "pages", "5 pages");
    expect(item.status).toBe("unclear");
    expect(item.reasons.join()).toContain("too many times");
  });
  it("never builds a brief that is too big to add a reply to", () => {
    const text = Array.from({ length: 260 }, (_, i) => `f${i}`).join(" ");
    const brief = addMessage(null, text, Array.from({ length: 260 }, (_, i) => fact("features", `f${i}`)));
    expect(BriefSchema.safeParse(brief).success).toBe(true);
  });
});
