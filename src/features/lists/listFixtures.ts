import type { Ask, Fact, FactValue, Held, Item, List, Lists } from "@/api/lists";

export const NOW = new Date("2027-01-10T12:00:00Z");
export const HOUR = 60 * 60_000;
export const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString().replace(".000Z", "Z");

export const item = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  text: id,
  name: id,
  url: null,
  state: null,
  line: null,
  picture: null,
  has_words: false,
  step: 0,
  on: null,
  saved: "2027-01-05",
  note: null,
  facts: {},
  looking: [],
  ...over,
});

export const linked = (id: string, name: string, over: Partial<Item> = {}): Item =>
  item(id, { text: `https://homes.example/${id}`, url: `https://homes.example/${id}`, name, state: "ok", has_words: true, ...over });

export const onPage = (value: FactValue): Held => ({ value, by: "page" });
export const typed = (value: FactValue): Held => ({ value, by: "you" });

export const RENT: Fact = { key: "rent", label: "Rent", kind: "money", unit: "a month", better: "low" };
export const SIZE: Fact = { key: "size", label: "Size", kind: "number", unit: "sq ft", better: "high" };
export const AREA: Fact = { key: "area", label: "Area", kind: "words" };
export const FREE: Fact = { key: "free", label: "Free from", kind: "date" };

export const list = (id: string, name: string, over: Partial<List> = {}): List => ({
  id,
  path: `notes/home/${id}.md`,
  topic: "home",
  name,
  captured: "2027-01-01T20:00:00Z",
  one: "thing",
  many: "things",
  facts: [],
  steps: [{ name: "To do" }, { name: "Ticked", out: true }],
  view: null,
  away: false,
  set_up: false,
  landed: null,
  items: [],
  ...over,
});

export const errands = (over: Partial<List> = {}): List =>
  list("aaaaaaaaaaaa", "Errands", { items: [item("stamps", { name: "Buy stamps", text: "Buy stamps" }), item("bike", { name: "Fix the bike", text: "Fix the bike" })], ...over });

export const places = (over: Partial<List> = {}): List =>
  list("bbbbbbbbbbbb", "Places to rent", {
    one: "place",
    many: "places",
    facts: [RENT, SIZE, AREA],
    steps: [{ name: "Saved" }, { name: "Visit set" }, { name: "Seen" }, { name: "Ruled out", out: true }],
    view: "cards",
    set_up: true,
    items: [
      linked("maple", "Maple Court", { saved: "2027-01-03", facts: { rent: onPage(1450), size: onPage(910), area: onPage("Northside") } }),
      linked("willow", "Willow Duplex", { saved: "2027-01-08", facts: { rent: onPage(1290), size: onPage(840) } }),
    ],
    ...over,
  });

export const ask = (over: Partial<Ask> = {}): Ask => ({
  note: "inbox/2027-01-10-link.md",
  url: "https://flats.example/harbor",
  name: "Harbor Row",
  picture: null,
  line: null,
  lists: ["bbbbbbbbbbbb"],
  at: ago(HOUR),
  ...over,
});

export const all = (lists: List[], over: Partial<Lists> = {}): Lists => ({ lists, asks: [], reading: [], ...over });
