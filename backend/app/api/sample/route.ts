import { buildSample } from "@/lib/sample";

/** GET -> { brief, afterReply }. The dental example, with no AI call and no key needed. */
export function GET() {
  return Response.json(buildSample());
}
