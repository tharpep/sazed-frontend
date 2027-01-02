import type { Change, Fact, FactValue, Item, List, Lists } from "@/api/lists";
import { localDay } from "@/features/home/swaps";
import { isLinkOnly, onlyLink } from "@/features/notes/preview";

let made = 0;

function newItem(text: string): Item {
  return {
    id: `new-${++made}`,
    text,
    name: isLinkOnly(text) ? null : text,
    url: isLinkOnly(text) ? onlyLink(text) : null,
    state: isLinkOnly(text) ? "new" : null,
    line: null,
    picture: null,
    has_words: false,
    step: 0,
    on: null,
    saved: localDay(new Date()),
    note: null,
    facts: {},
    looking: [],
  };
}

function withFacts(item: Item, facts: Record<string, FactValue | null>): Item["facts"] {
  const next = { ...item.facts };
  for (const [key, value] of Object.entries(facts)) {
    if (value === null) delete next[key];
    else next[key] = { value, by: "you" };
  }
  return next;
}

const isOut = (list: List, item: Item) => Boolean(list.steps[item.step]?.out);

export function applyChange(list: List, change: Change): List {
  const edit = (id: string, next: (item: Item) => Item) => ({ ...list, items: list.items.map((i) => (i.id === id ? next(i) : i)) });
  const without = (id: string) => ({
    ...list,
    items: list.items.filter((i) => i.id !== id),
    landed: list.landed?.item === id ? null : list.landed,
  });
  switch (change.do) {
    case "add": {
      const text = change.text.replace(/\s+/g, " ").trim();
      return text ? { ...list, items: [...list.items, newItem(text)] } : list;
    }
    case "set":
      return edit(change.item, (item) => ({
        ...item,
        step: change.step ?? item.step,
        on: change.on !== undefined ? change.on : change.step !== undefined && change.step !== item.step ? null : item.on,
        note: change.note !== undefined ? change.note : item.note,
        facts: change.facts ? withFacts(item, change.facts) : item.facts,
      }));
    case "remove":
    case "move":
      return without(change.item);
    case "clear":
      return { ...list, items: list.items.filter((i) => !isOut(list, i)) };
    case "rename":
      return { ...list, name: change.name };
    case "setup": {
      const { do: _, ...setup } = change;
      return { ...list, ...setup };
    }
    case "back":
      return list.landed ? without(list.landed.item) : list;
    case "seen":
      return { ...list, landed: null };
  }
}

export function applyTo(all: Lists, id: string, changes: Change[]): Lists {
  let { lists } = all;
  for (const change of changes) {
    const from = lists.find((l) => l.id === id);
    if (!from) return all;
    const moved = change.do === "move" ? from.items.find((i) => i.id === change.item) : undefined;
    lists = lists.map((l) => {
      if (l.id === id) return applyChange(l, change);
      if (moved && change.do === "move" && l.id === change.to) return { ...l, items: [...l.items, { ...moved, step: 0, on: null }] };
      return l;
    });
  }
  return { ...all, lists };
}

const NUMBER = /-?\d[\d,]*(\.\d+)?/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function typedValue(fact: Fact, typed: string): FactValue | null | undefined {
  const text = typed.replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (fact.kind === "money" || fact.kind === "number") {
    const found = NUMBER.exec(text);
    return found ? Number(found[0].replace(/,/g, "")) : undefined;
  }
  if (fact.kind === "yes") return /^y/i.test(text) ? true : /^n/i.test(text) ? false : undefined;
  if (fact.kind === "date") return DAY.test(text) ? text : undefined;
  return text.slice(0, 80);
}
