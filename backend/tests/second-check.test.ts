import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Brief, Item } from "@/lib/types";

// Stand in for Google's two AIs: `create` reads the message, `decide` is the second check.
const { create, decide } = vi.hoisted(() => ({ create: vi.fn(), decide: vi.fn() }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create };
    decisions = { create: decide };
  },
}));
const { POST: analyze } = await import("@/app/api/analyze/route");
const { POST: reply } = await import("@/app/api/reply/route");

let ip = 0;
const post = (body: unknown) =>
  new Request("http://localhost/api", { method: "POST", headers: { "x-forwarded-for": `10.1.0.${++ip}` }, body: JSON.stringify(body) });
const fact = (slot: string, quote: string, more = {}) => ({
  slot, value: quote, quote, status: "confirmed", note: null, relatesTo: null, relation: "none", ...more,
});
const read = (...facts: unknown[]) => create.mockResolvedValueOnce({ status: "completed", output_text: JSON.stringify({ facts }) });
/** Answers every question with the same chance that the detail is settled. */
const sure = (chance: number) =>
  decide.mockImplementation(async ({ questions }: { questions: object }) => ({
    answers: Object.fromEntries(Object.keys(questions).map((k) => [k, { type: "noul", noul: chance, confidence: 0.9 }])),
  }));
const TEXT = "We need a blog. Budget is 45,000 all in.";
const first = async (): Promise<Brief> => (await analyze(post({ text: TEXT }))).json();
const get = (brief: Brief, slot: string) => brief.items.find((i) => i.slot === slot) as Item;

beforeEach(() => {
  create.mockReset();
  decide.mockReset();
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the second AI check", () => {
  it("turns a detail it doubts into a question", async () => {
    read(fact("features", "a blog"));
    sure(0.02);
    const item = get(await first(), "features");
    expect(item.aiStatus).toBe("confirmed");
    expect(item.status).toBe("unclear");
    expect(item.reasons.join()).toContain("second AI");
    expect(item.sure).toBe(0.02);
  });
  it("leaves a detail confirmed when both agree", async () => {
    read(fact("features", "a blog"));
    sure(0.97);
    expect(get(await first(), "features")).toMatchObject({ status: "confirmed", sure: 0.97, reasons: [] });
  });
  it("can never turn an unclear detail into a confirmed one", async () => {
    read(fact("features", "a blog", { status: "unclear", note: "a wish" }));
    sure(1);
    expect(get(await first(), "features").status).toBe("unclear");
    expect(decide).not.toHaveBeenCalled(); // nothing confirmed, so nothing to ask
  });
  it.each([Object.assign(new Error("busy"), { status: 429 }), new Error("timeout")])("works without it when it fails: %o", async (error) => {
    read(fact("features", "a blog"));
    decide.mockRejectedValue(error);
    const item = get(await first(), "features");
    expect(item.status).toBe("confirmed");
    expect(item.sure).toBeUndefined();
  });
  it.each([{}, { answers: {} }, { answers: { f0: { type: "noul", noul: "yes" } } }, { answers: { f0: { type: "noul", noul: 7 } } }])(
    "ignores an answer it cannot use: %o",
    async (answer) => {
      read(fact("features", "a blog"));
      decide.mockResolvedValue(answer);
      expect(get(await first(), "features")).toMatchObject({ status: "confirmed" });
    },
  );
  it("is not asked about numbers, which our own code checks", async () => {
    read(fact("budget", "45,000"), fact("pages", "a blog"));
    sure(0.02);
    expect(get(await first(), "budget")).toMatchObject({ status: "confirmed", reasons: [] });
    expect(decide).not.toHaveBeenCalled();
  });
  it("does not put the client's text in the logs", async () => {
    read(fact("features", "a blog"));
    decide.mockRejectedValue(new Error(TEXT));
    await first();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("blog");
  });
  it("shows it the question a short reply is answering, and the brief survives the trip", async () => {
    read(fact("features", "a blog"));
    sure(0.97);
    const brief = await first();
    read(fact("content", "Yes, we will", { value: "client provides the text and photos" }));
    const res = await reply(post({ brief, reply: "Yes, we will" }));
    expect(res.status).toBe(200);
    expect(decide.mock.calls[1][0].input).toContain("Who will provide the text and photos");
    expect(get(await res.json(), "features").sure).toBe(0.97);
  });
});

describe("the backup models", () => {
  it("tries every model, each with its own free limit, before giving up", async () => {
    create.mockRejectedValue(Object.assign(new Error("limit"), { status: 429 }));
    expect((await analyze(post({ text: "hi" }))).status).toBe(429);
    const models = create.mock.calls.map((c) => c[0].model);
    expect(models.length).toBe(3);
    expect(new Set(models).size).toBe(3);
  });
});
