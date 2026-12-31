import { describe, expect, it } from "vitest";
import { checkFact } from "@/lib/merge";
import type { Slot } from "@/lib/types";
import { findQuote } from "@/lib/verify";

/** An over-confident AI: always says "confirmed". The checker has to catch it. */
const check = (text: string, slot: Slot, quote: string, value = quote) =>
  checkFact(
    { slot, value, quote, status: "confirmed", note: null, relatesTo: null, relation: "none" },
    { id: "msg_1", text },
    "i1",
  );

describe("finding quotes", () => {
  it("returns exact positions", () => {
    const text = "Hi! We need 5 pages.";
    const { source } = check(text, "pages", "5 pages");
    expect(text.slice(source!.start, source!.end)).toBe("5 pages");
  });
  it("does not match inside a bigger number or word", () => {
    expect(findQuote("We need 15 pages", "5 pages")).toEqual([]);
    expect(findQuote("rebooking", "booking")).toEqual([]);
  });
  it("copes with curly quotes, line breaks and emoji before the quote", () => {
    const text = "😀 We don’t need\na blog";
    const [span] = findQuote(text, "don't need a blog");
    expect(text.slice(span.start, span.end)).toBe("don’t need\na blog");
  });
  it("never confirms a quote the client did not write", () => {
    const item = check("We need a site", "budget", "budget is 50k");
    expect(item.status).toBe("unclear");
    expect(item.source).toBeNull();
  });
});

const downgraded: [string, Slot, string, string?][] = [
  ["Build it, maybe Meta ads", "features", "Meta ads"],
  ["I need a website, 5 pages, maybe with online booking.", "features", "online booking"],
  ["5 pages maybe", "pages", "5 pages"],
  ["5 pages, if possible", "pages", "5 pages"],
  ["Ideally, 5 pages", "pages", "5 pages"],
  ["5 pages, maybe 7", "pages", "5 pages"],
  ["3 or 5 pages", "pages", "5 pages"],
  ["We want 5-7 pages", "pages", "5-7 pages"],
  ["We want 5 – 7 pages", "pages", "5 – 7 pages"],
  ["around 5 pages", "pages", "5 pages"],
  ["budget is around ₹50k", "budget", "₹50k"],
  ["shayad 5 pages chahiye", "pages", "5 pages"],
  ["No online booking needed", "features", "online booking"],
  ["We don’t want a blog", "features", "blog"],
  ["Online booking is not needed", "features", "Online booking"],
  ["blog nahi chahiye", "features", "blog"],
  ["Budget isn't 50k", "budget", "50k"],
  ["Make it modern", "design", "modern"],
  ["We need it soon", "deadline", "soon"],
  ["No fixed date in mind.", "deadline", "No fixed date in mind", "No fixed date"],
  ["Budget to be discussed.", "budget", "Budget to be discussed"],
  ["We haven't set a budget", "budget", "haven't set a budget", "no budget set"],
  ["koi deadline nahi hai", "deadline", "koi deadline nahi hai", "koi deadline nahi"],
  ["Can you add online booking?", "features", "Can you add online booking?", "online booking"],
  ["Launch next month", "deadline", "next month"],
  ["a few pages", "pages", "a few pages"],
  ["Can you add online booking?", "features", "online booking"],
  ["We need a few pages", "pages", "a few pages", "3 pages"],
  ["launch 15 Feb", "deadline", "15 Feb", "15 Feb 2027"],
  ["We need a shop", "features", "a shop", "Stripe payments"],
  ["Need booking. Actually maybe booking later.", "features", "booking"],
  ["Would love a blog someday","features","a blog","blog"],
  ["We were thinking a shop, but let's see","features","a shop","shop"],
  ["Budget 20k to 30k","budget","Budget 20k to 30k","20k to 30k"],
  ["can stretch to 40k if needed","budget","40k","40k"],
  ["by Diwali hopefully","deadline","by Diwali","by Diwali"],
  ["5 pages? not sure yet","pages","5 pages","5 pages"],
  ["5ish pages","pages","5ish pages","5 pages"],
  ["Skip the blog for now","features","the blog","blog"],
  ["We decided against a shop","features","a shop","shop"],
  ["My partner wants a chatbot but I am not convinced","features","a chatbot","chatbot"],
  ["blog baad mein dekhenge","features","blog","blog"],
  ["ASAP please, 10 Jan latest if you can","deadline","10 Jan","10 Jan"],
  ["payment gateway abhi nahi","features","payment gateway","payment gateway"],
  ["Not a priority but a newsletter signup could be cool","features","a newsletter signup","newsletter signup"],
  ["my budget was 25k last time","budget","25k","25k"],
  ["We'd prefer 1 March","deadline","1 March","1 March"],
  ["Let's start with 3 pages and see","pages","3 pages","3 pages"],
  ["Do we need a login page?","features","a login page","login page"],
  ["chat support? not now","features","chat support","chat support"],
  ["50k ke aas paas","budget","50k","50k"],
  ["We will not be selling online","features","selling online","selling online"],
  ["Either me or my brother will approve","approver","Either me or my brother will approve","client's brother approves"],
  ["Sometime in March","deadline","in March","March"],
  ["A blog is optional","features","A blog","blog"],
  ["10 pages max, could be fewer","pages","10 pages","10 pages"],
];
describe("downgrades a real quote that is not a firm yes", () => {
  it.each(downgraded)("%s", (text, slot, quote, value) => {
    const item = check(text, slot, quote, value);
    expect(item.status).toBe("unclear");
    expect(item.reasons.length).toBeGreaterThan(0);
  });
});

const kept: [string, Slot, string, string?][] = [
  ["Can't go above 50k","budget","50k","50k"],
  ["We have a logo, maybe Meta ads", "design", "We have a logo", "logo"],
  ["We have a logo and maybe want Meta ads", "design", "We have a logo", "logo"],
  ["Maybe a blog and we need 5 pages", "pages", "5 pages"],
  ["Maybe a blog. 5 pages.", "pages", "5 pages"],
  ["I will not write the text, you do it", "content", "I will not write the text, you do it", "client will not write the text"],
  ["Date is fixed: 15 Feb, not a day later", "deadline", "15 Feb, not a day later", "15 Feb"],
  ["UPI payment must. Blog optional hai", "features", "UPI payment must.", "UPI payment"],
  ["chat support abhi nahi. Budget was 25k", "features", "chat support abhi nahi.", "chat support abhi nahi"],
  ["Maybe a blog\n5 pages\nno shop", "pages", "5 pages"],
  ["5 pages, no blog", "pages", "5 pages"],
  ["5 pages, no blog", "features", "no blog"],
  ["We don't have photos but need online booking", "features", "online booking"],
  ["No more than 5 pages", "pages", "No more than 5 pages", "5 pages"],
  ["Launch no later than 15 Feb", "deadline", "15 Feb"],
  ["It must go live in May", "deadline", "in May"],
  ["Budget is ₹50,000", "budget", "₹50,000", "50k"],
  ["budget 1.5 lakh", "budget", "1.5 lakh", "₹150000"],
  ["We need five pages", "pages", "five pages", "5 pages"],
  ["Can you build a 5 page website?", "pages", "5 page website", "5 pages"],
  ["We need an about page with 3 photos", "content", "3 photos"],
  ["Let patients book appointments online", "features", "Let patients book appointments online", "online appointment booking"],
  ["We need it live by 10 January 2027.","deadline","live by 10 January 2027","10 January 2027"],
  ["Customers must be able to pay with UPI and cards","features","pay with UPI and cards","pay with UPI and cards"],
  ["My wife Neha will approve everything","approver","My wife Neha will approve everything","Neha approves"],
  ["I'll send all the text and photos","content","I'll send all the text and photos","client sends text and photos"],
  ["Total budget: Rs. 45,000/-","budget","Rs. 45,000/-","Rs. 45,000"],
  ["Home, About, Services, Contact - 4 pages","pages","4 pages","4 pages"],
  ["No problem, add the booking form","features","add the booking form","booking form"],
  ["It should work well on mobile","features","work well on mobile","works on mobile"],
  ["There is no booking system today so we need one: online booking","features","online booking","online booking"],
  ["We don't have a copywriter, please write the text for us","content","please write the text for us","freelancer writes the text"],
  ["logo ready hai, WhatsApp button chahiye","features","WhatsApp button chahiye","WhatsApp button"],
  ["Our brand colour is dark green like our clinic","design","brand colour is dark green","dark green brand colour"],
  ["We definitely need a gallery","features","a gallery","gallery"],
  ["Site must be ready before 20 Jan","deadline","before 20 Jan","before 20 Jan"],
  ["We can pay 30000 rupees","budget","30000 rupees","30000 rupees"],
  ["It will have six pages in total","pages","six pages","6 pages"],
  ["Without fail add Google Maps","features","add Google Maps","Google Maps"],
  ["I am the only one who approves","approver","I am the only one who approves","client approves"],
  ["Photos are ready, text I will send Monday","content","Photos are ready","photos ready"],
  ["Hindi aur English dono language chahiye","features","Hindi aur English dono language chahiye","Hindi and English"],
  ["It is finished when a customer can place an order","done","finished when a customer can place an order","customer can place an order"],
  ["Don't worry about SEO, just give us a contact form","features","a contact form","contact form"],
  ["Use the same colours as our Instagram","design","same colours as our Instagram","same colours as Instagram"],
  ["I think you got it right: we need a menu page","features","a menu page","menu page"],
];
describe("keeps a firm fact confirmed", () => {
  it.each(kept)("%s -> %s", (text, slot, quote, value) => {
    expect(check(text, slot, quote, value).reasons).toEqual([]);
  });
});

describe("sites named as an answer about the look", () => {
  it("is a clear answer, even with 'something like' in front", () => {
    const text = "Something like stripe.com and linear.app";
    expect(check(text, "design", text).status).toBe("confirmed");
  });
  it("stays doubtful without a site, with a real maybe, or about anything else", () => {
    expect(check("Something like a warm feel", "design", "Something like a warm feel").status).toBe("unclear");
    expect(check("Maybe stripe.com", "design", "stripe.com").status).toBe("unclear");
    expect(check("Something like stripe.com checkout", "features", "Something like stripe.com checkout").status).toBe("unclear");
  });
});

describe("a firm upper limit is an answer", () => {
  it.each([
    ["We can't go over 1.5 lakh including GST", "1.5 lakh including GST"],
    ["It cannot exceed 50,000 rupees", "50,000 rupees"],
    ["We don't want to spend more than 40k", "40k"],
  ])("%s", (text, quote) => expect(check(text, "budget", quote).status).toBe("confirmed"));
  it("still sees a real no", () => {
    expect(check("We can't pay 50k", "budget", "50k").status).toBe("unclear");
    expect(check("People can't pay online", "features", "pay online").status).toBe("unclear");
  });
});

describe("a second thought after the answer", () => {
  it.each<[string, Slot, string]>([
    ["Budget 50k, ideally less.", "budget", "50k"],
    ["Budget is 50k (preferably lower)", "budget", "50k"],
    ["Budget is 50k. We can stretch a bit.", "budget", "Budget is 50k"],
    ["Budget 50k but we could go a bit higher", "budget", "Budget 50k"],
    ["Budget 2 lakh, max 2.5 if it is really good.", "budget", "Budget 2 lakh"],
    ["Budget is 50k, negotiable", "budget", "50k"],
    ["Text will come from each department, hopefully by end of the month.", "content", "Text will come from each department"],
    ["Launch on 1 March 2027 but it can slip a week.", "deadline", "Launch on 1 March 2027"],
    ["Launch on 5 May, could move.", "deadline", "5 May"],
    ["We open on 5 May. It might be delayed.", "deadline", "We open on 5 May"],
    ["Live by 1 March, but flexible", "deadline", "Live by 1 March"],
  ])("%s", (text, slot, quote) => expect(check(text, slot, quote).status).toBe("unclear"));
  it.each<[string, Slot, string]>([
    ["Budget is 50k, max 3 rounds of changes.", "budget", "50k"],
    ["Budget is 50k. Ideally the site feels calm.", "budget", "50k"],
    ["We need 5 pages, maybe a blog later.", "pages", "5 pages"],
    ["Launch on 1 March 2027, the blog can wait.", "deadline", "Launch on 1 March 2027"],
    ["Launch on 1 March 2027. People can move bookings.", "deadline", "Launch on 1 March 2027"],
    ["Online booking, hopefully a shop.", "features", "Online booking"],
    ["Our budget is 40k. We can pay half now.", "budget", "Our budget is 40k"],
  ])("still confirms: %s", (text, slot, quote) => expect(check(text, slot, quote).status).toBe("confirmed"));
});
