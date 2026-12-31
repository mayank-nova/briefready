import { describe, expect, it } from "vitest";
import { briefToText, deleteItem, editItem, questionsToText, setLocked } from "@/lib/brief";
import { addMessage } from "@/lib/merge";
import { buildSample } from "@/lib/sample";
import type { Fact } from "@/lib/schema";
import type { Brief, Slot } from "@/lib/types";

const fact = (slot: Slot, value: string, extra: Partial<Fact> = {}): Fact => ({
  slot, value, quote: value, status: "confirmed", note: null, relatesTo: null, relation: "none", ...extra,
});
const get = (b: Brief, slot: Slot) => b.items.filter((i) => i.slot === slot);
const start = (text: string, ...facts: Fact[]) => addMessage(null, text, facts);

describe("first message", () => {
  const { brief } = buildSample();
  it("matches the dental clinic slide", () => {
    expect(get(brief, "features")[0].status).toBe("confirmed");
    expect(get(brief, "deadline")[0].status).toBe("unclear");
    expect(get(brief, "design").map((i) => i.status)).toEqual(["unclear", "confirmed"]);
    for (const s of ["pages", "content", "budget", "approver"] as const) expect(get(brief, s)[0].status).toBe("missing");
  });
  it("asks at most five questions, one per slot", () => {
    expect(brief.questions).toHaveLength(5);
    expect(new Set(brief.questions.map((q) => q.slot)).size).toBe(5);
  });
  it("never has a Confirmed item without the client's exact words", () => {
    for (const b of Object.values(buildSample()))
      for (const i of b.items.filter((i) => i.status === "confirmed")) {
        const text = b.messages.find((m) => m.id === i.source!.messageId)!.text;
        expect(text.slice(i.source!.start, i.source!.end)).toBe(i.source!.quote);
      }
  });
  it("spots two different answers in one message", () => {
    const b = start("5 pages. Total 7 pages.", fact("pages", "5 pages"), fact("pages", "7 pages"));
    expect(get(b, "pages")).toHaveLength(1);
    expect(get(b, "pages")[0].status).toBe("unclear");
    expect(b.conflicts).toHaveLength(1);
  });
  it("keeps a firm date when the client also says soon", () => {
    const b = start("Need it soon. Launch 15 Feb.", fact("deadline", "15 Feb"), fact("deadline", "soon"));
    expect(get(b, "deadline")[0]).toMatchObject({ value: "15 Feb", status: "confirmed" });
  });
});

describe("client replies", () => {
  it("fills the date and pages, and flags the booking conflict", () => {
    const { afterReply: b } = buildSample();
    expect(get(b, "deadline")[0]).toMatchObject({ value: "15 Feb soft launch", status: "confirmed" });
    expect(get(b, "pages")[0]).toMatchObject({ value: "5 pages", status: "confirmed" });
    expect(get(b, "features")[0].status).toBe("unclear");
    expect(b.conflicts).toHaveLength(1);
    expect(b.questions[0].slot).toBe("features");
  });
  it("never changes a locked item, but shows the difference", () => {
    let b = start("5 pages", fact("pages", "5 pages"));
    b = setLocked(b, get(b, "pages")[0].id, true);
    const before = structuredClone(get(b, "pages"));
    b = addMessage(b, "7 pages", [fact("pages", "7 pages")]);
    expect(get(b, "pages")).toEqual(before);
    expect(b.conflicts[0]).toMatchObject({ oldValue: "5 pages", newValue: "7 pages" });
  });
  it("never changes something the freelancer typed in", () => {
    let b = start("hello", fact("features", "hello"));
    b = editItem(b, get(b, "budget")[0].id, "₹60,000");
    b = addMessage(b, "budget 50k", [fact("budget", "50k")]);
    expect(get(b, "budget")).toHaveLength(1);
    expect(get(b, "budget")[0]).toMatchObject({ value: "₹60,000", editedByYou: true });
    expect(b.conflicts).toHaveLength(1);
  });
  it("understands a plain yes to a question", () => {
    let b = start("maybe online booking", fact("features", "online booking"));
    const id = get(b, "features")[0].id;
    expect(get(b, "features")[0].status).toBe("unclear");
    b = addMessage(b, "Yes", [fact("features", "online booking", { quote: "Yes", relatesTo: id, relation: "same" })]);
    expect(get(b, "features")[0]).toMatchObject({ id, status: "confirmed" });
  });
  it("clears a conflict once the client answers it", () => {
    const { afterReply } = buildSample();
    const id = get(afterReply, "features")[0].id;
    const b = addMessage(afterReply, "Go with the WhatsApp link", [
      fact("features", "WhatsApp link", { relatesTo: id, relation: "changes" }),
    ]);
    expect(b.conflicts).toEqual([]);
    expect(get(b, "features")[0]).toMatchObject({ value: "WhatsApp link", status: "confirmed" });
  });
  it("ignores an item id the AI made up", () => {
    const b = addMessage(start("5 pages", fact("pages", "5 pages")), "add a blog", [
      fact("features", "a blog", { relatesTo: "i999", relation: "changes" }),
    ]);
    expect(get(b, "features")[0].status).toBe("confirmed");
  });
  it("does not modify the brief it was given", () => {
    const { brief } = buildSample();
    const copy = structuredClone(brief);
    addMessage(brief, "7 pages", [fact("pages", "7 pages")]);
    expect(brief).toEqual(copy);
  });
});

describe("edit, delete and copy", () => {
  it("puts only confirmed facts in the copied brief", () => {
    const text = briefToText(buildSample().brief);
    expect(text).toContain("Pages: To be confirmed");
    expect(text).toContain("patients book appointments online");
    expect(text).not.toContain("modern");
    expect(text).not.toContain("next month");
  });
  it("numbers the copied questions", () => {
    expect(questionsToText(buildSample().brief)).toMatch(/^1\. .+\n2\. /);
  });
  it("shows a slot as missing again after its item is deleted", () => {
    const b = start("5 pages", fact("pages", "5 pages"));
    expect(get(deleteItem(b, get(b, "pages")[0].id), "pages")[0].status).toBe("missing");
  });
});
