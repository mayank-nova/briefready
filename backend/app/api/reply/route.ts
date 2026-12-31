import { extractWithAI } from "@/lib/extract";
import { handle } from "@/lib/http";
import { addMessage } from "@/lib/merge";
import { ReplyRequest } from "@/lib/schema";

export const maxDuration = 60;

/** POST { brief, reply } -> Brief */
export async function POST(request: Request) {
  return handle(request, ReplyRequest, async ({ brief, reply }) =>
    addMessage(brief, reply, await extractWithAI(reply, brief)),
  );
}
