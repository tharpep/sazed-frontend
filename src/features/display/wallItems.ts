import { missedLine, sinceText, staleText, waitingCount, waitingTitle, type Lines, type Priority } from "@/features/home/morning";
import type { Morning } from "@/features/home/useMorning";

import { localDay } from "@/features/home/swaps";
import { backToday, dayWord } from "@/features/returns/returns";

import type { Item } from "./items";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const priorityItem = (priority: Priority, index: number): Item => ({
  key: priority.key,
  when: index === 0 ? "First" : "Then",
  title: priority.title,
  meta: priority.due ?? undefined,
  tone: "normal",
});

function datedItem(lines: Lines): Item | null {
  const [next] = lines.dated;
  if (lines.missing.dated) return { key: "dated", when: "Check", title: lines.missing.dated, tone: "attention" };
  if (!next) return null;
  return { key: next.id, when: next.clock, title: next.title, meta: next.place ?? undefined, tone: "normal" };
}

function downItem(lines: Lines): Item | null {
  if (lines.missing.services) return { key: "down", when: "Check", title: lines.missing.services, tone: "attention" };
  if (lines.down.length === 0) return null;
  return { key: "down", when: "Down", title: lines.down.map((s) => s.name).join(", "), tone: "problem" };
}

function unloadedItem({ missing }: Lines): Item | null {
  return missing.priorities ? { key: "priorities", when: "Check", title: missing.priorities, tone: "attention" } : null;
}

function waitingItem(lines: Lines): Item | null {
  const { waiting, missing } = lines;
  if (waiting.length === 0) {
    return missing.waiting ? { key: "waiting", when: "Check", title: missing.waiting, tone: "attention" } : null;
  }
  const count = waitingCount(waiting);
  return {
    key: "waiting",
    when: "Answer",
    title: count === 1 ? waitingTitle(waiting[0]) : `${count} things wait for you`,
    tone: "attention",
  };
}

function farAlert(lines: Lines): Item | null {
  const down = downItem(lines);
  const waiting = waitingItem(lines);
  if (!down || !waiting) return down ?? waiting;
  const names = lines.down.length > 1 ? `${lines.down.length} services` : down.title;
  const rest = lines.waiting.length ? `${plural(waitingCount(lines.waiting), "thing waits", "things wait")} for you` : waiting.title;
  return { ...down, title: `${names}. ${rest}` };
}

function backItem({ back, now }: Pick<Morning, "back" | "now">): Item | null {
  const today = localDay(now);
  const [first, ...more] = back.returns ? backToday(back.returns, today) : [];
  if (!first) return back.missing.length > 0 ? { key: "back", when: "Check", title: "Couldn't load what comes back", tone: "attention" } : null;
  return {
    key: "back",
    when: first.kind === "note" ? "Back" : "Due",
    title: first.title,
    meta: [dayWord(first, today), more.length > 0 && `${more.length} more`, back.missing.length > 0 && "Some didn't load"].filter(Boolean).join(" · ") || undefined,
    tone: "normal",
  };
}

const present = (items: (Item | null | undefined)[]) => items.filter((item): item is Item => Boolean(item));

export function nearItems({ lines, priorities, back, now }: Morning): Item[] {
  if (!lines) return [];
  return present([
    downItem(lines),
    waitingItem(lines),
    ...priorities.map(priorityItem),
    priorities.length === 0 ? unloadedItem(lines) : null,
    datedItem(lines),
    backItem({ back, now }),
  ]);
}

const FAR_LINES = 3;

export function farItems({ lines, priorities, back, now }: Morning): Item[] {
  if (!lines) return [];
  const [first, second] = priorities.map(priorityItem);
  const items = present([first ?? unloadedItem(lines), datedItem(lines), farAlert(lines) ?? second]);
  return items.length < FAR_LINES ? present([...items, backItem({ back, now })]) : items;
}

export const EMPTY_WALL = { ready: "Nothing is lined up for today.", loading: "Loading…", error: "Couldn't load today." };

type Loaded = Pick<Morning, "priorities" | "lines" | "since" | "marked" | "now" | "staleSince">;

export function warning({ priorities, lines, now, staleSince }: Loaded): string | null {
  const said = [
    staleSince && staleText(staleSince, now),
    lines?.missing.priorities && priorities.length > 0 && `${lines.missing.priorities}.`,
    lines?.missing.waiting && lines.waiting.length > 0 && `${lines.missing.waiting}.`,
  ].filter(Boolean);
  return said.join(" ") || null;
}

export const isIncomplete = ({ lines }: Pick<Morning, "lines">) =>
  Boolean(lines && (lines.missing.priorities ?? lines.missing.dated ?? lines.missing.waiting));

export function lastLine(morning: Loaded): { text: string; warn: boolean } | null {
  const { lines, since, marked, now } = morning;
  if (!lines) return null;
  const text = warning(morning);
  return text ? { text, warn: true } : { text: changes(lines, since, marked, now), warn: false };
}

function changes(lines: Lines, since: Date, marked: boolean, now: Date): string {
  if (lines.missing.since) return "Couldn't load the last 24 hours.";
  return `${sinceText(since, marked, now)}: ${missedLine(lines.brief).title.replace(/^N/, "n")}`;
}
