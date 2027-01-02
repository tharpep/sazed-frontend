import type { Fact, FactValue, Held, Item, List } from "./model";

export const DATA_SETS = ["real", "worst", "empty", "error", "loading"] as const;
export type DataSet = (typeof DATA_SETS)[number];

const art = (sky: string, shapes: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice"><rect width="320" height="200" fill="${sky}"/>${shapes}</svg>`)}`;

const windows = (x: number, y: number, cols: number, rows: number, fill: string) =>
  Array.from({ length: cols * rows }, (_, n) => `<rect x="${x + (n % cols) * 26}" y="${y + Math.floor(n / cols) * 30}" width="14" height="18" fill="${fill}"/>`).join("");

const block = (sky: string, wall: string, light: string, x: number, w: number, h: number) =>
  art(sky, `<rect y="172" width="320" height="28" fill="#7d8a6a"/><rect x="${x}" y="${172 - h}" width="${w}" height="${h}" fill="${wall}"/>${windows(x + 14, 172 - h + 14, Math.floor((w - 16) / 26), Math.floor((h - 20) / 30), light)}<circle cx="${x > 120 ? 60 : 275}" cy="152" r="26" fill="#5f7a55"/><rect x="${x > 120 ? 56 : 271}" y="160" width="8" height="16" fill="#5b4636"/>`);

const lamp = (bg: string, c: string) => art(bg, `<rect y="160" width="320" height="40" fill="#b9946b"/><path d="M150 160 L170 84 L214 60" stroke="${c}" stroke-width="8" fill="none"/><path d="M196 42 L246 62 L222 92 L186 72Z" fill="${c}"/><ellipse cx="150" cy="160" rx="36" ry="7" fill="${c}"/>`);
const chair = (bg: string, c: string) => art(bg, `<rect y="168" width="320" height="32" fill="#c8bba6"/><rect x="118" y="36" width="76" height="76" rx="14" fill="${c}"/><rect x="108" y="116" width="100" height="18" rx="9" fill="${c}"/><rect x="154" y="134" width="8" height="28" fill="#4a4a4a"/><path d="M118 170 L158 158 L198 170" stroke="#4a4a4a" stroke-width="7" fill="none"/>`);
const poster = (a: string, b: string) => art(a, `<circle cx="210" cy="84" r="52" fill="${b}"/><path d="M0 200 L110 92 L200 200Z" fill="#00000033"/><path d="M110 200 L220 120 L320 200Z" fill="#00000055"/>`);

const PLACE = [
  block("#bcd3df", "#b5654a", "#f4e3b2", 70, 130, 118),
  block("#d7dfe2", "#8d99a3", "#f7f1dc", 120, 168, 142),
  block("#e6d3bd", "#d9c7a8", "#6f8796", 46, 180, 88),
  block("#aebfd0", "#5d6b7c", "#ffd98a", 140, 104, 148),
  block("#cfdccf", "#eee6d6", "#7f97a5", 60, 156, 112),
  block("#dcd3df", "#9c6f63", "#f0dfba", 130, 156, 84),
];

const page = (values: Record<string, FactValue>, you: Record<string, FactValue> = {}): Record<string, Held> => ({
  ...Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value, by: "page" } as const])),
  ...Object.fromEntries(Object.entries(you).map(([k, value]) => [k, { value, by: "you" } as const])),
});

const link = (id: string, title: string, site: string, picture: string | undefined, stage: number, saved: string, facts: Item["facts"], more: Partial<Item> = {}): Item => ({ id, title, site, url: `https://${site}/${id}`, picture, stage, saved, facts, ...more });

const HOME_FACTS: Fact[] = [
  { key: "rent", label: "Rent", kind: "money", unit: "a month", better: "low" },
  { key: "beds", label: "Beds", kind: "number", unit: "beds", one: "bed" },
  { key: "size", label: "Size", kind: "number", unit: "sq ft", better: "high" },
  { key: "area", label: "Area", kind: "words" },
  { key: "pets", label: "Pets", kind: "words" },
  { key: "free", label: "Free from", kind: "date" },
  { key: "drive", label: "Drive to work", kind: "number", unit: "min drive", better: "low" },
];

export const PARKING: Fact = { key: "parking", label: "Parking", kind: "words" };
export const PARKING_FOUND: Record<string, FactValue> = { maple: "Garage, $60", foundry: "Street only", willow: "One spot", station: "Garage, $95" };

const apartments: List = {
  id: "apartments",
  name: "Apartments",
  one: "place",
  many: "places",
  facts: HOME_FACTS,
  stages: [{ name: "Saved" }, { name: "Visit set" }, { name: "Seen" }, { name: "Ruled out", out: true }],
  items: [
    link("maple", "Maple Court, unit 12", "homes.example", PLACE[0], 1, "Today", page({ rent: 1450, beds: 2, size: 910, area: "Northside", pets: "Cats only", free: "2027-02-01" }, { drive: 14 }), { on: "2027-01-09", note: "At 11. Ask about the noise." }),
    link("foundry", "The Foundry Lofts", "rentals.example", PLACE[1], 2, "Yesterday", page({ rent: 1725, beds: 2, size: 1080, area: "Old Mill", pets: "Cats and dogs", free: "2027-01-15" }, { drive: 9 })),
    link("willow", "Willow Street duplex", "homes.example", PLACE[2], 0, "Yesterday", page({ rent: 1290, beds: 2, size: 840, area: "Eastgate", free: "2027-03-01" }, { drive: 22 })),
    link("station", "Station House 4B", "rentals.example", PLACE[3], 1, "Dec 30", page({ rent: 1580, beds: 1, size: 760, area: "Old Mill", pets: "No pets", free: "2027-01-20" }, { drive: 7 }), { on: "2027-01-12" }),
    link("harbor", "Harbor Row", "flats.example", undefined, 0, "Dec 30", {}, { blocked: true }),
    link("elm", "Elm Terrace", "homes.example", PLACE[4], 3, "Dec 29", page({ rent: 1995, beds: 3, size: 1240, area: "Northside", pets: "Cats and dogs", free: "2027-02-15" }, { drive: 16 }), { note: "Over budget" }),
  ],
};

const desk: List = {
  id: "desk",
  name: "Desk setup",
  one: "thing",
  many: "things",
  facts: [
    { key: "price", label: "Price", kind: "money", better: "low" },
    { key: "rating", label: "Rating", kind: "number", unit: "of 5", better: "high" },
    { key: "stock", label: "In stock", kind: "yes", no: "Out of stock" },
  ],
  stages: [{ name: "Wanted" }, { name: "Bought", out: true }],
  view: "cards",
  items: [
    link("lamp", "Arc desk lamp, black", "shop.example", lamp("#e8dfcf", "#2e2e2e"), 0, "Dec 28", page({ price: 64, rating: 4.6, stock: true })),
    link("lamp2", "Folding task lamp", "lights.example", lamp("#d6dfdd", "#b5522e"), 0, "Dec 28", page({ price: 39, rating: 4.1, stock: true })),
    link("chair", "Mesh chair with arms", "office.example", chair("#dfe3e6", "#3f5566"), 0, "Dec 27", page({ price: 245, rating: 4.4, stock: false })),
    link("mat", "Felt desk mat", "shop.example", undefined, 1, "Dec 26", page({ price: 22, rating: 4.8, stock: true })),
  ],
};

const shows: List = {
  id: "shows",
  name: "Shows to catch",
  one: "show",
  many: "shows",
  facts: [
    { key: "when", label: "When", kind: "date", event: true },
    { key: "where", label: "Where", kind: "words" },
    { key: "price", label: "Tickets", kind: "money", better: "low" },
  ],
  stages: [{ name: "Maybe" }, { name: "Got tickets" }, { name: "Passed", out: true }],
  view: "days",
  items: [
    link("night", "Night Ferry", "tickets.example", poster("#31475e", "#e7b25c"), 1, "Dec 30", page({ when: "2027-01-16", where: "The Annex", price: 28 })),
    link("paper", "Paper Lanterns", "tickets.example", poster("#7b3f4c", "#f0d2a8"), 0, "Dec 29", page({ when: "2027-01-16", where: "Union Hall", price: 35 })),
    link("slow", "Slow Orchard", "venue.example", poster("#4b5f47", "#e9e0b7"), 0, "Dec 29", page({ when: "2027-02-06", where: "The Annex", price: 22 })),
  ],
};

const plain = (id: string, name: string, lines: string[], done: number): List => ({
  id,
  name,
  one: "thing",
  many: "things",
  facts: [],
  stages: [{ name: "To do" }, { name: "Ticked", out: true }],
  items: lines.map((title, n) => ({ id: `${id}-${n}`, title, facts: {}, stage: n >= lines.length - done ? 1 : 0, saved: "Dec 28" })),
});

const packing = plain("packing", "Weekend bag", ["Phone charger", "Rain jacket", "Book for the train", "Toothbrush", "Two shirts", "Running shoes"], 2);

const LONG = "Three-bedroom townhouse with a shared courtyard, a covered balcony and a view over the old railway yard";
const crowd: List = {
  ...apartments,
  name: "Apartments and short lets within half an hour of work, for the spring",
  facts: [...HOME_FACTS, { key: "deposit", label: "Deposit and fees before moving in", kind: "money", better: "low" }, PARKING, { key: "laundry", label: "Laundry", kind: "words" }, { key: "heat", label: "Heating included", kind: "yes" }],
  stages: [{ name: "Saved" }, { name: "Waiting for a reply" }, { name: "Visit set" }, { name: "Seen" }, { name: "Ruled out", out: true }],
  items: [
    ...apartments.items.map((i) => (i.stage === 3 ? { ...i, stage: 4 } : i)),
    ...Array.from({ length: 16 }, (_, n) =>
      link(`more-${n}`, n % 5 === 0 ? LONG : `${["Cedar", "Linden", "Quarry", "Bridge", "Chapel"][n % 5]} ${["Yard", "Place", "Walk", "Mews"][n % 4]}`, n % 3 ? "homes.example" : "a-very-long-rental-listings-site.example", n % 4 === 3 ? undefined : PLACE[n % 6], n % 5, "Dec 28",
        page({ rent: 1180 + ((n * 137) % 900), beds: 1 + (n % 3), size: 600 + ((n * 91) % 700), area: n % 5 ? "Eastgate" : "Between the old mill and the northern ring road", deposit: 1200 + n * 90, parking: n % 2 ? "Garage" : "Street only, with a permit from the city", heat: n % 2 === 0 }), n % 7 === 3 ? { blocked: true, facts: {} } : {}),
    ),
  ],
};

const shut: List = { ...apartments, id: "shut", name: "Apartments", items: apartments.items.slice(0, 3).map((i) => ({ ...i, facts: {}, picture: undefined, stage: 0, on: undefined, blocked: true })) };
const fresh: List = { ...plain("fresh", "", [], 0), name: "" };

export function listsFor(set: DataSet, open: string | null): List[] {
  if (open === "shut") return structuredClone([shut]);
  if (open === "fresh") return structuredClone([fresh, apartments]);
  if (set === "empty") return [];
  const all = [apartments, shows, desk, packing];
  return structuredClone(set === "worst" ? [crowd, ...all.slice(1), ...["Groceries", "Hardware store", "Gifts", "Ask the dentist", "Films from Sam", "Recipes that take more than one day to make"].map((name, n) => plain(`p${n}`, name, ["One thing", "Another thing with a rather long line that has to wrap on a phone", "A third"], n % 3))] : all);
}
