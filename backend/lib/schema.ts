import { z } from "zod";
import { SLOTS } from "./types";

export const MAX_MESSAGE_LENGTH = 8000;

/** What the AI must return. Our code checks every one of these. */
export const FactSchema = z.object({
  slot: z.enum(SLOTS),
  value: z.string().describe("Short phrase in the client's own words"),
  quote: z.string().describe("Copied character for character from the message"),
  status: z.enum(["confirmed", "unclear"]),
  note: z.string().nullable().describe("If unclear, a few words on why. Otherwise null"),
  relatesTo: z.string().nullable().describe("Id of the existing item this is about, or null"),
  relation: z.enum(["none", "same", "changes"]),
});
export const ExtractionSchema = z.object({ facts: z.array(FactSchema) });
/** `sure` comes from the second AI check, never from the first AI. See second.ts. */
export type Fact = z.infer<typeof FactSchema> & { sure?: number };

const status = z.enum(["confirmed", "unclear", "missing"]);
const text = z.string().max(MAX_MESSAGE_LENGTH);

export const MessageText = z
  .string()
  .max(MAX_MESSAGE_LENGTH, `Please keep it under ${MAX_MESSAGE_LENGTH} characters.`)
  .refine((s) => s.trim().length > 0, "Please paste a message first.");

export const BriefSchema = z.object({
  messages: z.array(z.object({ id: z.string().max(40), text })).min(1).max(20),
  items: z
    .array(
      z.object({
        id: z.string().max(40),
        slot: z.enum(SLOTS),
        value: text.nullable(),
        aiStatus: status,
        status,
        reasons: z.array(text).max(50),
        source: z
          .object({
            messageId: z.string().max(40),
            quote: text,
            start: z.number().int().nonnegative(),
            end: z.number().int().nonnegative(),
          })
          .nullable(),
        locked: z.boolean(),
        editedByYou: z.boolean(),
        sure: z.number().min(0).max(1).optional(),
      }),
    )
    .max(200),
  questions: z.array(z.object({ slot: z.enum(SLOTS), text })).max(20),
  conflicts: z
    .array(z.object({ itemId: z.string().max(40), slot: z.enum(SLOTS), oldValue: text, newValue: text }))
    .max(200),
});

export const AnalyzeRequest = z.object({ text: MessageText });
export const ReplyRequest = z.object({ brief: BriefSchema, reply: MessageText });
