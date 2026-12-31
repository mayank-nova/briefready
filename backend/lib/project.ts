// What kind of work the client wants, in plain rules. "How many pages?" makes no sense for a logo or a video.

const SITE =
  /\b(?:web ?sites?|web ?pages?|web ?apps?|web ?shops?|site|pages?|e-?commerce|online (?:store|shop|booking|ordering)|portal|blog|wordpress|shopify|(?:need|want) an? (?:\w+ )?(?:shop|store))\b/i;
const THING =
  "(?:logos?|reels?|videos?|posters?|flyers?|brochures?|banners?|packaging|illustrations?|business cards?|animations?|branding|brand identity|thumbnails?|apps?)";
/** The thing has to be asked for. "We have our logo" is not a request for a logo. */
const OTHER_WORK = new RegExp(
  `(?<!n[o'’]t )\\b(?:need|want|make|design|create|edit|build|looking for|require)\\b(?:(?!\\b(?:have|has|our|ready)\\b)[^.!?,;:–\\n]){0,40}\\b${THING}\\b(?! (?:is |are )?(?:ready|done|hai|already))|\\b${THING}\\b[^.!?\\n]{0,20}\\bchahiye\\b`,
  "i",
);

/** False only when the client asks for something else and never mentions a website. */
export const isWebsite = (texts: string[]): boolean => {
  const all = texts.join("\n");
  return SITE.test(all) || !OTHER_WORK.test(all);
};

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
const DAY = "\\d{1,2}(?:st|nd|rd|th)?";
const EXACT_DATE = new RegExp(`\\b(?:${DAY}(?: of)? ${MONTH}|${MONTH}\\.? ${DAY}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4})\\b`, "i");
/** "Launch on 15 March, but it can slip" has a date, so the question is whether it is fixed. */
export const hasExactDate = (text: string): boolean => EXACT_DATE.test(text);

/** "Like Nykaa" and "something like stripe.com" already name an example. */
export const namesExample = (text: string): boolean =>
  /\blike (?:the )?[A-Z]\w+|(?<![\w@.])[\w-]+\.(?:com|in|io|app|org|net|co|design|dev|studio)\b/.test(text);
