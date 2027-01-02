export type FactKind = "money" | "number" | "words" | "date" | "yes";
export type FactValue = string | number | boolean;

export interface Fact {
  key: string;
  label: string;
  kind: FactKind;
  unit?: string;
  better?: "low" | "high";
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

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
export const dayWords = (iso: string) => day.format(new Date(`${iso}T12:00:00Z`));

export function say(fact: Fact, value: FactValue): string {
  if (fact.kind === "money") return `$${Number(value).toLocaleString("en-US")}${fact.unit ? ` ${fact.unit}` : ""}`;
  if (fact.kind === "number") return `${Number(value).toLocaleString("en-US")}${fact.unit ? ` ${Number(value) === 1 && fact.unit === "beds" ? "bed" : fact.unit}` : ""}`;
  if (fact.kind === "date") return dayWords(String(value));
  if (fact.kind === "yes") return value ? "Yes" : "No";
  return String(value);
}

export const inShort = (fact: Fact, value: FactValue) =>
  fact.kind === "yes" ? (value ? fact.label : `${fact.label}: no`) : fact.kind === "words" || fact.kind === "money" || fact.unit ? say(fact, value) : `${fact.label} ${say(fact, value)}`;

export const kept = (list: List) => list.facts.filter((f) => !f.off);
export const isOut = (list: List, item: Item) => Boolean(list.stages[item.stage]?.out);
export const standing = (list: List) => list.items.filter((i) => !isOut(list, i));
export const isNumber = (fact: Fact) => fact.kind === "money" || fact.kind === "number";
export const ticks = (list: List) => list.stages.length === 2 && Boolean(list.stages[1].out);

const filled = (list: List, fact: Fact) => list.items.filter((i) => i.facts[fact.key]).length;
export const held = (list: List, fact: Fact) => `${filled(list, fact)} of ${list.items.length}`;

export function spreadable(list: List): Fact[] {
  return kept(list).filter((f) => isNumber(f) && new Set(standing(list).flatMap((i) => (i.facts[f.key] ? [i.facts[f.key].value] : []))).size >= 3);
}

export function viewsFor(list: List): View[] {
  const facts = kept(list);
  const views: View[] = [];
  if (ticks(list)) views.push("ticks");
  if (facts.length > 0) views.push("cards");
  if (facts.length > 1 && standing(list).length > 1) views.push("compare");
  if (spreadable(list).length > 1) views.push("spread");
  if (facts.some((f) => f.kind === "date" && filled(list, f) > 1)) views.push("days");
  return views.length ? views : ["ticks"];
}

export function best(list: List, fact: Fact): FactValue | undefined {
  if (!fact.better || !isNumber(fact)) return undefined;
  const values = standing(list).flatMap((i) => (i.facts[fact.key] ? [Number(i.facts[fact.key].value)] : []));
  if (new Set(values).size < 2) return undefined;
  return fact.better === "low" ? Math.min(...values) : Math.max(...values);
}

export function range(list: List): string | null {
  const fact = kept(list).find(isNumber);
  if (!fact) return null;
  const values = standing(list).flatMap((i) => (i.facts[fact.key] ? [Number(i.facts[fact.key].value)] : []));
  if (!values.length) return null;
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return low === high ? say(fact, low) : `${say({ ...fact, unit: undefined }, low)} to ${say(fact, high)}`;
}

export const howMany = (list: List, n: number) => `${n} ${n === 1 ? list.one : list.many}`;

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
