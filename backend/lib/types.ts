// The shared data shape. Tell the team before changing anything here.

export const SLOTS = [
  "features",
  "pages",
  "deadline",
  "budget",
  "content",
  "approver",
  "done",
  "design",
] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_LABELS: Record<Slot, string> = {
  features: "What it must do",
  pages: "Pages",
  deadline: "Deadline",
  budget: "Budget",
  content: "Content (text and photos)",
  approver: "Who approves",
  done: "What counts as finished",
  design: "Design and branding",
};

/** These can only have one answer. The others can hold a list. */
export const SINGLE_SLOTS: readonly Slot[] = ["pages", "deadline", "budget", "approver"];

export type Status = "confirmed" | "unclear" | "missing";

/** Where in the client's message a fact came from. `end` is exclusive. */
export type Source = { messageId: string; quote: string; start: number; end: number };

export type Item = {
  id: string;
  slot: Slot;
  value: string | null;
  /** What the AI said, before our checks. */
  aiStatus: Status;
  /** The final status, after our checks. */
  status: Status;
  /** Why it is not confirmed, in plain words. */
  reasons: string[];
  source: Source | null;
  /** Locked items are never changed by a client reply. */
  locked: boolean;
  /** True when the freelancer typed this in, so it has no client quote. */
  editedByYou: boolean;
  /** How sure the second AI is that the client settled this, from 0 to 1. Not set if it did not run. */
  sure?: number;
};

export type Conflict = { itemId: string; slot: Slot; oldValue: string; newValue: string };
export type Question = { slot: Slot; text: string };
export type Message = { id: string; text: string };

export type Brief = {
  messages: Message[];
  items: Item[];
  questions: Question[];
  conflicts: Conflict[];
};
