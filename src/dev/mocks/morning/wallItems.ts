import type { Item } from "@/features/display/items";

import { missedLine, waitingTitle, type Lines, type Priority } from "./model";
import type { Morning } from "./useMorning";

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
  return { key: next.id, when: next.clock, title: next.title, meta: next.leave ? `Leave by ${next.leave}` : undefined, tone: "normal" };
}

function downItem(lines: Lines): Item | null {
  if (lines.missing.services) return { key: "down", when: "Check", title: lines.missing.services, tone: "attention" };
  if (lines.down.length === 0) return null;
  return { key: "down", when: "Down", title: lines.down.map((s) => s.name).join(", "), tone: "problem" };
}

function waitingItem(lines: Lines): Item | null {
  const { waiting, missing } = lines;
  if (missing.waiting) return { key: "waiting", when: "Check", title: missing.waiting, tone: "attention" };
  if (waiting.length === 0) return null;
  return {
    key: "waiting",
    when: "Answer",
    title: waiting.length === 1 ? waitingTitle(waiting[0]) : `${waiting.length} things wait for you`,
    tone: "attention",
  };
}

function farAlert(lines: Lines): Item | null {
  const down = downItem(lines);
  const waiting = waitingItem(lines);
  if (!down || !waiting || lines.waiting.length === 0) return down ?? waiting;
  const names = lines.down.length > 1 ? `${lines.down.length} services` : down.title;
  return { ...down, title: `${names}. ${plural(lines.waiting.length, "thing waits", "things wait")} for you` };
}

const present = (items: (Item | null | undefined)[]) => items.filter((item): item is Item => Boolean(item));

export function nearItems({ lines, priorities }: Morning): Item[] {
  if (!lines) return [];
  return present([
    downItem(lines),
    waitingItem(lines),
    ...priorities.map(priorityItem),
    lines.missing.priorities ? { key: "priorities", when: "Check", title: lines.missing.priorities, tone: "attention" } : null,
    datedItem(lines),
  ]);
}

export function farItems({ lines, priorities }: Morning): Item[] {
  if (!lines) return [];
  const [first, second] = priorities.map(priorityItem);
  const dated = datedItem(lines);
  const appointment = dated?.meta ? { ...dated, title: `${dated.title}, ${dated.meta.toLowerCase()}` } : dated;
  return present([first, appointment, farAlert(lines) ?? second]);
}

export const wallSince = ({ missing, brief }: Lines) => missing.since ?? `Since you last looked: ${missedLine(brief).title.replace(/^N/, "n")}`;
