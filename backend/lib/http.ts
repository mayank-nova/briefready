// Shared by the API routes: size limit, rate limit and clean error messages.

import type { ZodType } from "zod";
import { ExtractError } from "./extract";

const MAX_BODY = 300_000;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

// Counts live in this server's memory, so on Vercel each server copy counts
// separately. It only slows down casual abuse.
function tooMany(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function handle<T>(
  request: Request,
  schema: ZodType<T>,
  run: (input: T) => Promise<unknown>,
): Promise<Response> {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (tooMany(ip)) return fail("Too many requests. Please wait a minute.", 429);

  const body = await request.text();
  if (body.length > MAX_BODY) return fail("That is too much text.", 413);
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return fail("The request was not valid JSON.", 400);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.code === "too_big" && issue.path.join() === "brief,messages") {
      return fail("This brief is full. Start a new message.", 413);
    }
    if (issue?.path[0] === "brief") return fail("The saved brief is damaged. Please start again.", 400);
    return fail(issue?.message ?? "Invalid request.", 400);
  }

  try {
    return Response.json(await run(parsed.data));
  } catch (error) {
    if (error instanceof ExtractError) return fail(error.message, error.httpStatus);
    console.error("Unexpected error:", error instanceof Error ? error.constructor.name : "unknown");
    return fail("Something went wrong. Please try again.", 500);
  }
}
