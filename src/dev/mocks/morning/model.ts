import type { Approval } from "@/api/approvals";
import type { CommandSummary } from "@/api/command";
import type { CalendarEvent, Task } from "@/api/display";
import type { Service } from "@/api/homelab";
import type { Note } from "@/api/notes";
import type { ProjectCard } from "@/api/projects";
import { buildBrief, type Ask, type Brief } from "@/features/home/brief";
import { askBody } from "@/features/home/phoneBrief";
import { statusOf } from "@/features/homelab/format";

import type { PlannedDayNote } from "./data";

const PRIORITIES = 3;

export interface Sources {
  command: CommandSummary;
  cards: ProjectCard[];
  tasks: Task[] | null;
  events: CalendarEvent[] | null;
  dayNotes: PlannedDayNote[];
  services: Service[] | null;
  held: Approval[];
  notes: Note[];
}

export interface Priority {
  key: string;
  kind: "task" | "event" | "card";
  title: string;
  why: string;
  nextStep: string | null;
}

export type Waiting = { kind: "question"; id: string; ask: Ask } | { kind: "held"; id: string; held: Approval };

export interface DatedEvent {
  id: string;
  title: string;
  clock: string;
  line: string;
  note: string | null;
}

export interface Lines {
  candidates: Priority[];
  brief: Brief;
  waiting: Waiting[];
  dated: DatedEvent[];
  down: Service[];
  unknown: string | null;
}

export const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const startOfDay = (d: Date) => new Date(d).setHours(0, 0, 0, 0);

const NEXT_STEP: Record<string, string> = {
  "Plan to approve": "Read its plan and approve it.",
  "Checks failing": "Its checks fail. Open it and choose a fix.",
};

function taskPriority(task: Task, now: Date): Priority {
  const due = new Date(task.due!);
  const late = startOfDay(due) < startOfDay(now);
  return {
    key: `task:${task.id}`,
    kind: "task",
    title: task.title,
    why: late ? `Was due on ${due.toLocaleDateString("en-GB", { weekday: "long" })}` : "Due today",
    nextStep: task.notes?.trim() || null,
  };
}

const eventPriority = (event: CalendarEvent): Priority => ({
  key: `event:${event.id}`,
  kind: "event",
  title: event.title,
  why: "On your calendar for today",
  nextStep: null,
});

const cardPriority = (card: ProjectCard): Priority => ({
  key: card.id,
  kind: "card",
  title: card.title,
  why: card.rank === 1 ? "Top of your board" : `Number ${card.rank} on your board`,
  nextStep: NEXT_STEP[card.next] ?? card.next,
});

function candidatesOf({ command, cards, tasks, events }: Sources, now: Date): Priority[] {
  const waiting = new Set(command.needs.map((n) => n.id));
  const ranked = cards
    .filter((c) => c.rank !== null && c.tier !== "parked" && !waiting.has(c.id) && (c.stage === "next" || c.stage === "needs_me"))
    .sort((a, b) => a.rank! - b.rank!);
  return [
    ...[...(tasks ?? [])].sort((a, b) => a.due!.localeCompare(b.due!)).map((t) => taskPriority(t, now)),
    ...(events ?? []).filter((e) => e.all_day).map(eventPriority),
    ...ranked.map(cardPriority),
  ];
}

function datedOf(events: CalendarEvent[], notes: PlannedDayNote[], now: Date): DatedEvent[] {
  return events
    .filter((e) => !e.all_day && Date.parse(e.end) > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((e) => {
      const prepared = notes.find((n) => n.event_id === e.id);
      const leave = prepared?.leave_by ? `, leave by ${hhmm(prepared.leave_by)}` : "";
      return {
        id: e.id,
        title: e.title,
        clock: hhmm(e.start),
        line: `${e.title} at ${hhmm(e.start)}${leave}`,
        note: prepared?.text ?? null,
      };
    });
}

function unknownOf({ events, tasks, services }: Sources): string | null {
  const missing = [events === null && "your calendar", tasks === null && "your tasks", services === null && "your services"].filter(Boolean);
  return missing.length ? `Couldn't check ${missing.join(" or ")}` : null;
}

export function linesOf(sources: Sources, now: Date, since: Date): Lines {
  const brief = buildBrief(sources.command, sources.cards, since.getTime());
  return {
    candidates: candidatesOf(sources, now),
    brief,
    waiting: [
      ...brief.asks.map((ask): Waiting => ({ kind: "question", id: ask.id, ask })),
      ...sources.held.map((held): Waiting => ({ kind: "held", id: held.id, held })),
    ],
    dated: datedOf(sources.events ?? [], sources.dayNotes, now),
    down: (sources.services ?? []).filter((s) => !s.private && statusOf(s) === "down"),
    unknown: unknownOf(sources),
  };
}

export const waitingTitle = (w: Waiting) => (w.kind === "held" ? `${w.held.title}?` : askBody(w.ask));
export const waitingFrom = (w: Waiting) => (w.kind === "held" ? "Sazed asks before it does this" : w.ask.title);

export function waitingLine(waiting: Waiting[]): { title: string; description: string } {
  const [first] = waiting;
  if (waiting.length === 1) return { title: waitingTitle(first), description: `Waiting for your answer: ${waitingFrom(first)}` };
  return { title: `${waiting.length} things wait for your answer`, description: `First: ${waitingTitle(first)}` };
}

export function downLine(down: Service[]): { title: string; description: string } {
  const [first] = down;
  if (down.length > 1) return { title: `${down.length} services are down`, description: down.map((s) => s.name).join(", ") };
  const since = first.state?.since ? `Since ${hhmm(first.state.since)}. ` : "";
  return { title: `${first.name} is down`, description: `${since}${first.live?.detail ?? ""}` };
}

export function missedLine(brief: Brief): { title: string; failed: number; any: boolean } {
  const failed = brief.stuck.length + brief.failedWithoutCard.length;
  const parts = [
    brief.shipped.length > 0 && plural(brief.shipped.length, "change went live", "changes went live"),
    failed > 0 && plural(failed, "job failed", "jobs failed"),
  ].filter(Boolean);
  return { title: parts.join(", ") || "Nothing new", failed, any: parts.length > 0 };
}

export function sinceText(since: Date, now: Date): string {
  const days = Math.round((startOfDay(now) - startOfDay(since)) / 86_400_000);
  const day = days === 0 ? "today" : days === 1 ? "yesterday" : since.toLocaleDateString("en-GB", { weekday: "long" });
  return `Since you looked ${day} at ${hhmm(since.toISOString())}`;
}

export interface Swap {
  out: Priority;
  before: Priority[];
}

export interface Picks {
  shown: Priority[];
  skipped: string[];
  last: Swap | null;
}

export const firstPicks = (candidates: Priority[]): Picks => ({ shown: candidates.slice(0, PRIORITIES), skipped: [], last: null });

export function nextCandidate(picks: Picks, candidates: Priority[]): Priority | null {
  const used = new Set([...picks.skipped, ...picks.shown.map((p) => p.key)]);
  return candidates.find((c) => !used.has(c.key)) ?? null;
}

export function swapPick(picks: Picks, candidates: Priority[], index: number, othersMoveUp: boolean): Picks {
  const next = nextCandidate(picks, candidates);
  const out = picks.shown[index];
  if (!next || !out) return picks;
  return {
    shown: othersMoveUp ? [...picks.shown.filter((_, i) => i !== index), next] : picks.shown.map((p, i) => (i === index ? next : p)),
    skipped: [...picks.skipped, out.key],
    last: { out, before: picks.shown },
  };
}

export function undoSwap(picks: Picks): Picks {
  const { last } = picks;
  if (!last) return picks;
  return {
    shown: last.before,
    skipped: picks.skipped.filter((key) => key !== last.out.key),
    last: null,
  };
}
