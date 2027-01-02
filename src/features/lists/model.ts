import type { Ask, Fact, FactValue, Item, List, Lists, Reading, View } from "@/api/lists";
import { localDay } from "@/features/home/swaps";
import { nameFromAddress } from "@/features/notes/links";
import { domainOf } from "@/features/notes/preview";

export const VIEW_WORD: Record<View, string> = { ticks: "Tick off", cards: "Cards", compare: "Compare", spread: "Chart", days: "By day" };

const MANY = 8;
const LEAST_ON_CHART = 4;

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
export const dayWords = (iso: string) => day.format(new Date(`${iso}T12:00:00Z`));

export function say(fact: Fact, value: FactValue): string {
  const unit = Number(value) === 1 && fact.one ? fact.one : fact.unit;
  if (fact.kind === "money") return `$${Number(value).toLocaleString("en-US")}${unit ? ` ${unit}` : ""}`;
  if (fact.kind === "number") return `${Number(value).toLocaleString("en-US")}${unit ? ` ${unit}` : ""}`;
  if (fact.kind === "date") return dayWords(String(value));
  if (fact.kind === "yes") return value ? "Yes" : "No";
  return String(value);
}

export function inShort(fact: Fact, value: FactValue): string {
  if (fact.kind === "yes") return value ? fact.label : (fact.no ?? `${fact.label}: no`);
  return fact.kind === "words" || fact.kind === "money" || fact.unit ? say(fact, value) : `${fact.label} ${say(fact, value)}`;
}

export const isBlocked = (item: Item) => (item.state === "unknown" || item.state === "gone") && !item.has_words;
export const isReading = (item: Item) => (item.state === "new" && item.url !== null) || item.looking.length > 0;
export const isPending = (item: Item) => item.id.startsWith("new-");
export const titleOf = (item: Pick<Item, "name" | "url"> & { text?: string }) => item.name ?? (item.url ? nameFromAddress(item.url) : (item.text ?? ""));
export const siteOf = (item: { url: string | null }) => (item.url ? domainOf(item.url) : null);

export const kept = (list: List) => list.facts.filter((f) => !f.off);
export const isOut = (list: List, item: Item) => Boolean(list.steps[item.step]?.out);
export const standing = (list: List) => list.items.filter((i) => !isOut(list, i));
export const isNumber = (fact: Fact) => fact.kind === "money" || fact.kind === "number";
export const ticks = (list: List) => list.steps.length === 2 && Boolean(list.steps[1].out);
export const isMany = (items: Item[]) => items.length > MANY;

const filled = (list: List, fact: Fact) => list.items.filter((i) => i.facts[fact.key]).length;
export const held = (list: List, fact: Fact) => `${filled(list, fact)} of ${list.items.length}`;

const numbers = (items: Item[], fact: Fact) => items.flatMap((i) => (i.facts[fact.key] ? [Number(i.facts[fact.key].value)] : []));
const kinds = (list: List, fact: Fact) => new Set(numbers(standing(list), fact)).size;

export function spreadable(list: List): Fact[] {
  const facts = kept(list).filter((f) => isNumber(f) && kinds(list, f) >= 3);
  const [first, ...rest] = facts;
  return first ? [first, ...rest.sort((a, b) => kinds(list, b) - kinds(list, a))] : [];
}

export function viewsFor(list: List): View[] {
  const facts = kept(list);
  const chart = spreadable(list);
  const views: View[] = [];
  if (ticks(list)) views.push("ticks");
  if (facts.length > 0) views.push("cards");
  if (facts.length > 1 && standing(list).filter((i) => !isBlocked(i)).length > 1) views.push("compare");
  if (chart.length > 1 && standing(list).filter((i) => i.facts[chart[0].key] && i.facts[chart[1].key]).length >= LEAST_ON_CHART) views.push("spread");
  if (facts.some((f) => f.event && filled(list, f) > 1)) views.push("days");
  return views.length ? views : ["ticks"];
}

export function best(items: Item[], fact: Fact): FactValue | undefined {
  if (!fact.better || !isNumber(fact)) return undefined;
  const values = numbers(items, fact);
  if (new Set(values).size < 2) return undefined;
  return fact.better === "low" ? Math.min(...values) : Math.max(...values);
}

export function amount(list: List): string | null {
  const fact = kept(list).find(isNumber);
  if (!fact) return null;
  const values = numbers(standing(list), fact);
  if (!values.length) return null;
  if (ticks(list)) return fact.kind === "money" ? `${say(fact, values.reduce((a, b) => a + b, 0))} in all` : null;
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return low === high ? say(fact, low) : `${say({ ...fact, unit: undefined }, low)} to ${say(fact, high)}`;
}

export const howMany = (list: List, n: number) => `${n} ${n === 1 ? list.one : list.many}`;

export const stands = (list: List, item: Item) => `${list.steps[item.step].name}${item.on ? ` · ${dayWords(item.on)}` : ""}`;

export function stepCounts(list: List): string[] {
  if (ticks(list)) {
    const done = list.items.filter((i) => isOut(list, i)).length;
    return done ? [`${done} ${list.steps[1].name.toLowerCase()}`] : [];
  }
  return list.steps.slice(1).flatMap((s, n) => {
    const count = list.items.filter((i) => i.step === n + 1).length;
    return count ? [`${count} ${s.name.toLowerCase()}`] : [];
  });
}

export const NEWEST = "newest";
export const sortable = (list: List) => kept(list).filter((f) => isNumber(f) || f.kind === "date");

export function sorted(list: List, items: Item[], by: string): Item[] {
  const fact = sortable(list).find((f) => f.key === by);
  if (!fact) return items;
  const turn = fact.better === "high" ? -1 : 1;
  const has = items.filter((i) => i.facts[fact.key]);
  const order = (a: Item, b: Item) => {
    const [x, y] = [a.facts[fact.key].value, b.facts[fact.key].value];
    return turn * (isNumber(fact) ? Number(x) - Number(y) : String(x).localeCompare(String(y)));
  };
  return [...[...has].sort(order), ...items.filter((i) => !i.facts[fact.key])];
}

export const sortWord = (fact: Fact) => `${fact.label}, ${fact.kind === "date" ? "soonest" : fact.better === "high" ? "highest" : "lowest"} first`;

const DAY_MS = 24 * 60 * 60_000;
const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function savedWords(saved: string, now: Date): string {
  const today = localDay(now);
  if (saved >= today) return "today";
  return saved === localDay(new Date(now.getTime() - DAY_MS)) ? "yesterday" : short.format(new Date(`${saved}T12:00:00Z`));
}


export type Notice = { at: string } & ({ kind: "reading"; reading: Reading } | { kind: "ask"; ask: Ask } | { kind: "landed"; list: List; item: Item } | { kind: "started"; list: List; count: number });

export function noticeOf(all: Lists, now: number): Notice | null {
  const landed = all.lists.flatMap((list): Notice[] => {
    const item = list.items.find((i) => i.id === list.landed?.item);
    return item && list.landed && now - Date.parse(list.landed.at) < DAY_MS ? [{ kind: "landed", at: list.landed.at, list, item }] : [];
  });
  const started = all.lists.flatMap((list): Notice[] =>
    list.started && now - Date.parse(list.started.at) < DAY_MS ? [{ kind: "started", at: list.started.at, list, count: list.started.count }] : [],
  );
  const found: Notice[] = [
    ...all.reading.map((reading): Notice => ({ kind: "reading", at: reading.at, reading })),
    ...all.asks.map((ask): Notice => ({ kind: "ask", at: ask.at, ask })),
    ...landed,
    ...started,
  ];
  return found.sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
}

export const working = (all: Lists) =>
  [...all.reading.map((r) => r.note), ...all.lists.filter((l) => !l.away).flatMap((l) => l.items.filter(isReading).map((i) => `${i.id}:${i.state}:${i.looking.length}`))].join(" ");

export const isWorking = (all: Lists) => working(all) !== "";

const bySaved = (a: Item, b: Item) => (b.saved ?? "").localeCompare(a.saved ?? "");

export function shownIn(view: View, list: List): Item[] {
  if (view === "ticks") return [...standing(list), ...list.items.filter((i) => isOut(list, i))];
  return [...standing(list)].reverse().sort(bySaved);
}

export function summary(list: List, whole: boolean): string {
  const left = standing(list).length;
  if (!list.items.length) return "Nothing on it yet";
  const first = ticks(list) ? (left ? `${left} left` : "All done") : howMany(list, left);
  return [first, amount(list), ...(whole ? stepCounts(list) : [])].filter(Boolean).join(" · ");
}
