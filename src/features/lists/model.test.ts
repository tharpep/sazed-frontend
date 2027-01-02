import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Fact, List } from "@/api/lists";

import { amount, best, isWorking, noticeOf, savedWords, shownIn, sorted, summary, viewsFor } from "./model";
import { AREA, FREE, HOUR, NOW, RENT, SIZE, ago, all, ask, errands, item, linked, list, onPage, places } from "./listFixtures";

beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => vi.useRealTimers());

const priced = (id: string, rent: number, size: number, more = {}) => linked(id, id, { facts: { rent: onPage(rent), size: onPage(size) }, ...more });
const four = [priced("a", 1000, 700), priced("b", 1100, 800), priced("c", 1200, 900), priced("d", 1300, 950)];
const WHEN: Fact = { key: "when", label: "When", kind: "date", event: true };

describe("viewsFor", () => {
  const tickList = (facts: Fact[], over: Partial<List> = {}) => list("cccccccccccc", "Bag", { facts, ...over });

  it("offers only ticking on a plain tick list", () => {
    expect(viewsFor(errands())).toEqual(["ticks"]);
  });

  it("offers cards once a fact is kept, beside ticking on a tick list", () => {
    expect(viewsFor(tickList([RENT]))).toEqual(["ticks", "cards"]);
    expect(viewsFor(places({ facts: [RENT], items: [] }))).toEqual(["cards"]);
  });

  it("does not count a fact that is turned off", () => {
    expect(viewsFor(tickList([{ ...RENT, off: true }]))).toEqual(["ticks"]);
  });

  it("offers compare with two facts and two standing items whose pages can be read", () => {
    expect(viewsFor(places())).toEqual(["cards", "compare"]);
    expect(viewsFor(places({ facts: [RENT] }))).toEqual(["cards"]);
    const [first, second] = places().items;
    expect(viewsFor(places({ items: [first] }))).toEqual(["cards"]);
    expect(viewsFor(places({ items: [first, { ...second, step: 3 }] }))).toEqual(["cards"]);
    expect(viewsFor(places({ items: [first, { ...second, state: "unknown", has_words: false }] }))).toEqual(["cards"]);
  });

  it("offers the chart with four items holding two numbers that differ enough", () => {
    expect(viewsFor(places({ items: four }))).toContain("spread");
    expect(viewsFor(places({ items: four.slice(0, 3) }))).not.toContain("spread");
    const flat = four.map((i) => ({ ...i, facts: { ...i.facts, size: onPage(700) } }));
    expect(viewsFor(places({ items: flat }))).not.toContain("spread");
    expect(viewsFor(places({ items: four, facts: [RENT, AREA] }))).not.toContain("spread");
  });

  it("offers days when two items say when an event is", () => {
    const show = (id: string, when?: string) => linked(id, id, { facts: when ? { when: onPage(when) } : {} });
    expect(viewsFor(places({ facts: [WHEN], items: [show("a", "2027-02-01"), show("b", "2027-02-02")] }))).toContain("days");
    expect(viewsFor(places({ facts: [WHEN], items: [show("a", "2027-02-01"), show("b")] }))).not.toContain("days");
    const plain = [show("a", "2027-02-01"), show("b", "2027-02-02")];
    expect(viewsFor(places({ facts: [{ ...WHEN, event: false }], items: plain }))).not.toContain("days");
  });
});

describe("best", () => {
  const items = [priced("a", 1450, 910), priced("b", 1290, 840), linked("c", "c")];

  it("is the lowest or highest, by what the fact says is better", () => {
    expect(best(items, RENT)).toBe(1290);
    expect(best(items, SIZE)).toBe(910);
  });

  it("is nothing when no way is better, when all are equal, or for words", () => {
    expect(best(items, { ...RENT, better: undefined })).toBeUndefined();
    expect(best([items[0], priced("d", 1450, 1)], RENT)).toBeUndefined();
    expect(best([items[0], items[2]], RENT)).toBeUndefined();
    expect(best(items, { ...AREA, better: "low" })).toBeUndefined();
  });
});

describe("amount", () => {
  it("is the range of the first number among the items still standing", () => {
    const ruled = priced("c", 5000, 1, { step: 3 });
    expect(amount(places({ items: [...places().items, ruled] }))).toBe("$1,290 to $1,450 a month");
  });

  it("is one amount when they agree", () => {
    expect(amount(places({ items: [priced("a", 1450, 1), priced("b", 1450, 2)] }))).toBe("$1,450 a month");
  });

  it("adds money up on a tick list, and gives no total for other numbers", () => {
    const price: Fact = { key: "price", label: "Price", kind: "money" };
    const items = [item("a", { facts: { price: onPage(64) } }), item("b", { facts: { price: onPage(39) } }), item("c", { step: 1, facts: { price: onPage(500) } })];
    expect(amount(list("c", "Desk", { facts: [price], items }))).toBe("$103 in all");
    expect(amount(list("c", "Desk", { facts: [{ ...price, kind: "number" }], items }))).toBeNull();
  });

  it("is nothing without a number fact or a value", () => {
    expect(amount(places({ facts: [AREA] }))).toBeNull();
    expect(amount(places({ items: [linked("a", "a")] }))).toBeNull();
    expect(amount(places({ facts: [{ ...RENT, off: true }] }))).toBeNull();
  });
});

describe("summary", () => {
  it("counts what is left on a tick list, and says when all are done", () => {
    const [a, b] = errands().items;
    expect(summary(errands(), true)).toBe("2 left");
    expect(summary(errands({ items: [a, { ...b, step: 1 }] }), true)).toBe("1 left · 1 ticked");
    expect(summary(errands({ items: [{ ...a, step: 1 }] }), false)).toBe("All done");
    expect(summary(errands({ items: [] }), false)).toBe("0 left");
  });

  it("counts things by the list's own word, with the amount, and the steps only when asked", () => {
    const [a, b] = places().items;
    const full = places({ items: [{ ...a, step: 1 }, b, priced("c", 2000, 1, { step: 3 })] });
    expect(summary(full, false)).toBe("2 places · $1,290 to $1,450 a month");
    expect(summary(full, true)).toBe("2 places · $1,290 to $1,450 a month · 1 visit set · 1 ruled out");
    expect(summary(places({ items: [a] }), false)).toBe("1 place · $1,450 a month");
  });
});

describe("order", () => {
  const ids = (items: { id: string }[]) => items.map((i) => i.id);
  const home = places({
    facts: [RENT, SIZE, FREE],
    items: [
      linked("none", "none", { saved: "2027-01-01" }),
      linked("dear", "dear", { saved: "2027-01-04", facts: { rent: onPage(1900), size: onPage(1200), free: onPage("2027-03-01") } }),
      linked("cheap", "cheap", { saved: "2027-01-02", facts: { rent: onPage(900), size: onPage(600), free: onPage("2027-02-01") } }),
      linked("ruled", "ruled", { saved: "2027-01-09", step: 3 }),
    ],
  });

  it("sorts lowest, highest or soonest first, with items missing the fact at the end", () => {
    const items = home.items.slice(0, 3);
    expect(ids(sorted(home, items, "rent"))).toEqual(["cheap", "dear", "none"]);
    expect(ids(sorted(home, items, "size"))).toEqual(["dear", "cheap", "none"]);
    expect(ids(sorted(home, items, "free"))).toEqual(["cheap", "dear", "none"]);
    expect(ids(sorted(home, items, "newest"))).toEqual(["none", "dear", "cheap"]);
  });

  it("shows the newest saved first, without the ones ruled out", () => {
    expect(ids(shownIn("cards", home))).toEqual(["dear", "cheap", "none"]);
    expect(ids(shownIn("compare", home))).toEqual(["dear", "cheap", "none"]);
  });

  it("keeps the note's order on a tick list, ticked ones last", () => {
    const bag = errands({ items: [item("a", { saved: "2027-01-01" }), item("b", { step: 1 }), item("c", { saved: "2027-01-09" })] });
    expect(ids(shownIn("ticks", bag))).toEqual(["a", "c", "b"]);
  });
});

describe("noticeOf", () => {
  const landedAt = (at: string, id = "aaaaaaaaaaaa", on = "stamps") => errands({ id, landed: { item: on, at, reason: null } });
  const reading = (at: string) => ({ note: "inbox/r.md", url: "https://homes.example/r", at });
  const kind = (data: Parameters<typeof noticeOf>[0]) => noticeOf(data, NOW.getTime())?.kind;

  it("is nothing when nothing is being read, asked or just landed", () => {
    expect(noticeOf(all([errands()]), NOW.getTime())).toBeNull();
  });

  it("is the newest of a reading, an ask and a landing", () => {
    const data = (r: number, a: number, l: number) => all([landedAt(ago(l * HOUR))], { reading: [reading(ago(r * HOUR))], asks: [ask({ at: ago(a * HOUR) })] });
    expect(kind(data(1, 2, 3))).toBe("reading");
    expect(kind(data(3, 1, 2))).toBe("ask");
    expect(kind(data(3, 2, 1))).toBe("landed");
  });

  it("takes the newest landing of all lists", () => {
    const data = all([landedAt(ago(5 * HOUR)), landedAt(ago(2 * HOUR), "dddddddddddd", "bike")]);
    expect(noticeOf(data, NOW.getTime())).toMatchObject({ list: { id: "dddddddddddd" }, item: { id: "bike" } });
  });

  it("drops a landing 24 hours old, even when it is all there is", () => {
    expect(kind(all([landedAt(ago(23 * HOUR))]))).toBe("landed");
    expect(kind(all([landedAt(ago(24 * HOUR))]))).toBeUndefined();
    expect(kind(all([landedAt(ago(25 * HOUR))], { asks: [ask({ at: ago(48 * HOUR) })] }))).toBe("ask");
  });

  it("drops a landing whose item is gone", () => {
    expect(kind(all([landedAt(ago(HOUR), "aaaaaaaaaaaa", "sold")]))).toBeUndefined();
  });
});

describe("savedWords", () => {
  const now = new Date(2027, 0, 10, 15, 0);

  it.each([
    ["2027-01-10", "today"],
    ["2027-01-11", "today"],
    ["2027-01-09", "yesterday"],
    ["2027-01-08", "Jan 8"],
    ["2026-12-30", "Dec 30"],
  ])("says %s as %s", (saved, words) => {
    expect(savedWords(saved, now)).toBe(words);
  });
});

describe("isWorking", () => {
  const looking = (over = {}) => places({ items: [linked("a", "a", { looking: ["rent"] })], ...over });

  it("is true while a page is being read or a fact looked for, and not for a list put away", () => {
    expect(isWorking(all([places()]))).toBe(false);
    expect(isWorking(all([looking()]))).toBe(true);
    expect(isWorking(all([looking({ away: true })]))).toBe(false);
    expect(isWorking(all([], { reading: [{ note: "inbox/r.md", url: "https://homes.example/r", at: ago(0) }] }))).toBe(true);
  });
});
