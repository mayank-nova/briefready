// Finds the AI's quote inside the client's real message.
// The AI never gives us positions. We work them out here.

/** Swaps look-alike characters one for one, so positions stay the same. */
export function normalize(s: string): string {
  return s
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s/g, " ");
}

const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);

/** Every place the quote appears. "5 pages" does not match inside "15 pages". */
export function findQuote(message: string, quote: string): { start: number; end: number }[] {
  // The AI often includes the full stop. Leave it out, so the checker knows the
  // sentence ends here and does not read on into the next one.
  const needle = normalize(quote).replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, "");
  if (!needle) return [];
  const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  const spans: { start: number; end: number }[] = [];
  for (const m of normalize(message).matchAll(pattern)) {
    const start = m.index;
    const end = start + m[0].length;
    const cutsFront = isWordChar(message[start]) && isWordChar(message[start - 1]);
    const cutsBack = isWordChar(message[end - 1]) && isWordChar(message[end]);
    if (!cutsFront && !cutsBack) spans.push({ start, end });
  }
  return spans;
}
