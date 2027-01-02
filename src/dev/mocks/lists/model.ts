export type FactKind = "money" | "number" | "words" | "date" | "yes";
export type FactValue = string | number | boolean;

export interface Fact {
  key: string;
  label: string;
  kind: FactKind;
  unit?: string;
  one?: string;
  no?: string;
  better?: "low" | "high";
  event?: boolean;
  off?: boolean;
  looking?: boolean;
}

export interface Held {
  value: FactValue;
  by: "page" | "you";
}

export interface Stage {
  name: string;
  out?: boolean;
}

export interface Item {
  id: string;
  title: string;
  site?: string;
  url?: string;
  picture?: string;
  facts: Record<string, Held>;
  stage: number;
  on?: string;
  note?: string;
  saved: string;
  blocked?: boolean;
}

export type View = "ticks" | "cards" | "compare" | "spread" | "days";

export interface List {
  id: string;
  name: string;
  one: string;
  many: string;
  facts: Fact[];
  stages: Stage[];
  items: Item[];
  view?: View;
  away?: boolean;
}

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

export const kept = (list: List) => list.facts.filter((f) => !f.off);
export const isOut = (list: List, item: Item) => Boolean(list.stages[item.stage]?.out);
export const standing = (list: List) => list.items.filter((i) => !isOut(list, i));
export const isNumber = (fact: Fact) => fact.kind === "money" || fact.kind === "number";
export const ticks = (list: List) => list.stages.length === 2 && Boolean(list.stages[1].out);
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
  if (facts.length > 1 && standing(list).filter((i) => !i.blocked).length > 1) views.push("compare");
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

export const stands = (list: List, item: Item) => `${list.stages[item.stage].name}${item.on ? ` · ${dayWords(item.on)}` : ""}`;

export function stageCounts(list: List): string[] {
  if (ticks(list)) {
    const done = list.items.filter((i) => isOut(list, i)).length;
    return done ? [`${done} ${list.stages[1].name.toLowerCase()}`] : [];
  }
  return list.stages.slice(1).flatMap((s, n) => {
    const count = list.items.filter((i) => i.stage === n + 1).length;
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
