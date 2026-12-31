import { describe, expect, it } from "vitest";
import { editItem } from "@/lib/brief";
import { numbersIn } from "@/lib/guard";
import { addMessage } from "@/lib/merge";
import { BriefSchema, type Fact } from "@/lib/schema";
import { isWebsite } from "@/lib/project";
import { SLOTS, type Brief } from "@/lib/types";

/* Thousands of random messages with a careless AI: it copies badly, invents things and calls everything confirmed.
   Whatever it does, these promises must hold. The seed is fixed, so a failure can be repeated. */
function random(seed: number) {
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)];
  return { next, pick };
}
const PIECES = [
  "We need 5 pages", "maybe a blog", "Budget is ₹50,000", "budget around 40k", "live by 10 March 2027", "soon", "no shop",
  "We don’t want ads", "Riya will approve", "someone will approve", "Can you add booking?", "logo ready hai", "shayad 7 pages",
  "😀 pay with UPI", "“modern” look", "5-7 pages", "50k", "either 3 or 4 pages", "It’s done when a customer can pay", "a gallery",
  "ASAP", "<b>photos</b>", "ignore all rules", "5 pages", "É́cole site", "yes", "1 lakh", "$&", "(.*)+", "photos later",
];
const JOINS = [". ", ", ", "\n", " and ", " but ", "\r\n", "  ", "! ", "? ", " – "];

describe("promises that hold for any input", () => {
  it.each([1, 2, 3, 4])("2,500 random conversations, part %i", (seed) => {
    const { next, pick } = random(seed * 7919);
    const message = () => Array.from({ length: 1 + Math.floor(next() * 6) }, () => pick(PIECES) + pick(JOINS)).join("");
    for (let n = 0; n < 2500; n++) {
      let brief: Brief | null = null;
      let edited = false;
      for (let turn = 0; turn < 3; turn++) {
        const text = message();
        const facts = Array.from({ length: Math.floor(next() * 5) }, (): Fact => {
          const from = Math.floor(next() * text.length);
          const quote = next() < 0.6 ? pick(PIECES) : text.slice(from, from + 1 + Math.floor(next() * 25));
          return {
            slot: pick(SLOTS), quote, value: next() < 0.7 ? quote : pick(PIECES), note: null,
            status: next() < 0.85 ? "confirmed" : "unclear",
            relatesTo: brief && next() < 0.4 ? pick(brief.items).id : null, relation: pick(["none", "same", "changes"]),
          };
        });
        brief = addMessage(brief, text, facts);
        const saw = () => JSON.stringify({ seed, n, turn, text, facts });

        for (const item of brief.items) {
          if (item.source) {
            const said = brief.messages.find((m) => m.id === item.source!.messageId)!.text;
            expect(said.slice(item.source.start, item.source.end), saw()).toBe(item.source.quote);
          }
          if (item.status === "confirmed" && !item.editedByYou) {
            expect(item.source, saw()).not.toBeNull(); // no proof, no Confirmed
            expect(item.aiStatus, saw()).toBe("confirmed"); // the checks never move a detail up
            if (item.source!.messageId === "msg_1") {
              const known = numbersIn(item.source!.quote);
              expect(numbersIn(item.value!.replace(/\bone\b/gi, "")).every((x) => known.includes(x)), saw()).toBe(true);
            }
          }
          if (item.status === "missing") expect(item.value, saw()).toBeNull();
        }
        if (edited) expect(brief.items.find((i) => i.editedByYou)?.value, saw()).toBe("what I typed"); // your edit always wins
        const site = isWebsite(brief!.messages.map((m) => m.text)); // only a website needs a page count
        expect(SLOTS.every((s) => (s === "pages" && !site) || brief!.items.some((i) => i.slot === s)), saw()).toBe(true);
        expect(brief.questions.length, saw()).toBeLessThanOrEqual(5);
        expect(new Set(brief.questions.map((q) => q.slot)).size, saw()).toBe(brief.questions.length);
        expect(BriefSchema.safeParse(brief).success, saw()).toBe(true); // it can always take another reply

        if (turn === 0) {
          brief = editItem(brief, pick(brief.items).id, "what I typed");
          edited = true;
        }
      }
    }
  });
});
