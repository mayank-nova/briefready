// A second, separate AI looks at every detail the first one called confirmed.
// Its answer can only add a doubt. If it is busy or slow, the brief is built without it.

import type { GoogleGenAI } from "@google/genai";
import type { Fact } from "./schema";
import type { Brief, Slot } from "./types";

const MODEL = "gemini-decision-2";
const TIMEOUT_MS = 4_000;

const ABOUT: Record<Slot, string> = {
  features: "something the website must or must not do",
  pages: "how many pages, or which ones",
  deadline: "the date the website must be live",
  budget: "how much money the client will spend",
  content: "who supplies the text and photos, or what is ready",
  approver: "the one person who gives the final approval",
  done: "what must work for the project to count as finished",
  design: "the look, such as a logo, colours or an example site",
};
const CRITERIA = {
  true_description:
    "The client states it, asks for it or rules it out plainly, and it is specific enough to put in a quote.",
  false_description:
    "The client is unsure, only wishing, still deciding or passing on someone else's idea. Or it depends on something else, is about the past, is a taste word that people read differently, or does not really answer this.",
};

/** These are exact numbers. guard.ts checks them, and this AI often doubted clear ones such as "Six pages". */
const NUMBERS: readonly Slot[] = ["pages", "budget"];

/** Adds `sure`, the chance from 0 to 1 that the client has settled the detail, to each confirmed fact. */
export async function addSecondOpinion(client: GoogleGenAI, text: string, facts: Fact[], current?: Brief): Promise<Fact[]> {
  const asked = facts.map((f, i) => ({ f, key: `f${i}` })).filter(({ f }) => f.status === "confirmed" && !NUMBERS.includes(f.slot));
  if (!asked.length) return facts;
  const before = current?.questions.length
    ? `The web developer had asked:\n${current.questions.map((q) => `- ${q.text}`).join("\n")}\n\nThe client replied:\n`
    : "A client wrote this to a web developer:\n";
  try {
    const { answers } = await client.decisions.create(
      {
        api_version: "v1beta",
        model: MODEL,
        input: before + text,
        questions: Object.fromEntries(
          asked.map(({ f, key }) => [
            key,
            {
              type: "noul" as const,
              instructions: `The client's words "${f.quote}" were noted as ${ABOUT[f.slot]}: "${f.value}". Has the client settled this, so the developer can rely on it without asking again?`,
              criteria: CRITERIA,
            },
          ]),
        ),
      },
      { timeout: TIMEOUT_MS, maxRetries: 0 },
    );
    return facts.map((f, i) => {
      const answer = answers?.[`f${i}`];
      const sure = answer?.type === "noul" ? answer.noul : undefined;
      return typeof sure === "number" && sure >= 0 && sure <= 1 ? { ...f, sure } : f;
    });
  } catch (error) {
    // Log the kind of error only, never the client's message.
    const { status } = (error ?? {}) as { status?: number };
    console.error("Second check skipped:", error instanceof Error ? error.constructor.name : "unknown", status ?? "");
    return facts;
  }
}
