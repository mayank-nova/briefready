import { extractWithAI } from "@/lib/extract";
import { handle } from "@/lib/http";
import { addMessage } from "@/lib/merge";
import { AnalyzeRequest } from "@/lib/schema";

export const maxDuration = 60;

/** POST { text } -> Brief */
export async function POST(request: Request) {
  return handle(request, AnalyzeRequest, async ({ text }) => addMessage(null, text, await extractWithAI(text)));
}
