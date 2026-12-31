// Safe to use in the browser: edit, lock, delete and copy.
// Every function returns a new brief with fresh questions.

import { refresh } from "./merge";
import { SLOTS, SLOT_LABELS, type Brief } from "./types";

/** The freelancer types in the right answer. It is locked so replies cannot change it. */
export function editItem(brief: Brief, id: string, value: string): Brief {
  if (!value.trim()) return brief;
  return refresh({
    ...brief,
    conflicts: brief.conflicts.filter((c) => c.itemId !== id),
    items: brief.items.map((i) =>
      i.id === id
        ? {
            ...i,
            id: i.id.startsWith("missing_") ? `you_${i.slot}` : i.id,
            value: value.trim(),
            status: "confirmed",
            reasons: ["added by you"],
            source: null,
            locked: true,
            editedByYou: true,
            sure: undefined,
          }
        : i,
    ),
  });
}

export function setLocked(brief: Brief, id: string, locked: boolean): Brief {
  return refresh({ ...brief, items: brief.items.map((i) => (i.id === id ? { ...i, locked } : i)) });
}

export function deleteItem(brief: Brief, id: string): Brief {
  return refresh({ ...brief, items: brief.items.filter((i) => i.id !== id) });
}

/** Text for the "Copy brief" button. Only confirmed facts appear. */
export function briefToText(brief: Brief): string {
  const lines = SLOTS.map((slot) => {
    const items = brief.items.filter((i) => i.slot === slot);
    const facts = items.filter((i) => i.status === "confirmed").map((i) => i.value);
    if (facts.length === 0 || items.some((i) => i.status === "unclear")) facts.push("To be confirmed");
    return `${SLOT_LABELS[slot]}: ${facts.join("; ")}`;
  });
  return ["PROJECT BRIEF", ...lines].join("\n");
}

/** Text for the "Copy questions" button. */
export function questionsToText(brief: Brief): string {
  return brief.questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
}
