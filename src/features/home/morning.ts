import type { Approval } from "@/api/approvals";
import type { BoardCard } from "@/api/board";
import type { CommandSummary } from "@/api/command";
import type { CalendarEvent, Task } from "@/api/display";
import type { Service } from "@/api/homelab";
import type { JobSummary } from "@/api/jobs";
import type { Note } from "@/api/notes";
import type { Project } from "@/api/projects";
import type { Digest } from "@/api/record";
import { statusOf } from "@/features/homelab/format";
import { calendarDay } from "@/lib/calendarDay";

import { buildBrief, type Ask, type Brief } from "./brief";
import { unreviewedLines } from "./digest";
import { askBody, askTotal, confirmationsTitle } from "./phoneBrief";
import { listSome } from "./sessions";

export interface Sources {
  command: CommandSummary | null;
  cards: BoardCard[] | null;
  tasks: Task[] | null;
  tasksPartial?: boolean;
  events: CalendarEvent[] | null;
  services: Service[] | null;
  held: Approval[] | null;
  notes: Note[] | null;
  projects: Project[] | null;
  jobs: Pick<JobSummary, "id" | "error">[] | null;
  confirmations: number | null;
}

export interface Priority {
  key: string;
  kind: "task" | "event" | "card";
  title: string;
  due: string | null;
  why: string;
  nextStep: string | null;
  about?: string | null;
  card?: BoardCard;
}

export type Waiting =
  | { kind: "question"; id: string; ask: Ask }
  | { kind: "held"; id: string; held: Approval }
  | { kind: "confirmations"; id: string; count: number };

export interface DatedEvent {
  id: string;
  title: string;
  clock: string;
  place: string | null;
}

export interface Missing {
  services: string | null;
  waiting: string | null;
  priorities: string | null;
  dated: string | null;
  since: string | null;
}

export interface Lines {
  candidates: Priority[];
  brief: Brief;
  waiting: Waiting[];
  dated: DatedEvent[];
  down: Service[];
  complete: boolean;
  missing: Missing;
}

export const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const startOfDay = (d: Date) => new Date(d).setHours(0, 0, 0, 0);

const READY = "Ready to start";

const plain = (text: string) => text.trim().toLowerCase().replace(/[.!?]+$/, "");

function stepUnlessRepeated(step: string | null | undefined, title: string): string | null {
  return step?.trim() && plain(step) !== plain(title) ? step.trim() : null;
}

export const secondLine = ({ due, why, nextStep, about }: Priority) =>
  due ? [due, nextStep].filter(Boolean).join(". ") : ((about && nextStep === READY ? null : nextStep) ?? about ?? why);

function taskPriority(task: Task, now: Date): Priority {
  const due = calendarDay(task.due!) ?? now;
  const late = startOfDay(due) < startOfDay(now);
  const dueText = late ? `Was due on ${due.toLocaleDateString("en-GB", { weekday: "long" })}` : "Due today";
  return {
    key: `task:${task.id}`,
    kind: "task",
    title: task.title,
    due: dueText,
    why: dueText,
    nextStep: stepUnlessRepeated(task.notes, task.title),
  };
}

const eventPriority = (event: CalendarEvent): Priority => ({
  key: `event:${event.id}`,
  kind: "event",
  title: event.title,
  due: null,
  why: "On your calendar for today",
  nextStep: null,
});

const cardPriority = (card: BoardCard): Priority => ({
  key: card.id,
  kind: "card",
  card,
  title: card.title,
  due: null,
  why: card.rank === 1 ? "Top of your board" : `Number ${card.rank} on your board`,
  nextStep: card.next === "Plan to approve" ? null : stepUnlessRepeated(card.next, card.title),
  about: stepUnlessRepeated(card.about, card.title),
});

function isOver(event: CalendarEvent, now: Date): boolean {
  const today = startOfDay(now);
  return (calendarDay(event.start)?.getTime() ?? today) < today && (calendarDay(event.end)?.getTime() ?? 0) <= today;
}

function candidatesOf({ command, cards, tasks, events }: Sources, now: Date): Priority[] {
  const waiting = new Set((command?.needs ?? []).map((n) => n.id));
  const ranked = (cards ?? [])
    .filter((c) => c.rank !== null && c.tier !== "parked" && !waiting.has(c.id) && (c.stage === "next" || c.stage === "needs_me"))
    .sort((a, b) => a.rank! - b.rank!);
  return [
    ...[...(tasks ?? [])].sort((a, b) => a.due!.localeCompare(b.due!) || a.id.localeCompare(b.id)).map((t) => taskPriority(t, now)),
    ...(events ?? []).filter((e) => e.all_day && !isOver(e, now)).map(eventPriority),
    ...ranked.map(cardPriority),
  ];
}

function datedOf(events: CalendarEvent[], now: Date): DatedEvent[] {
  return events
    .filter((e) => !e.all_day && Date.parse(e.end) > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((e) => ({ id: e.id, title: e.title, clock: hhmm(e.start), place: e.location?.trim() || null }));
}

const both = (first: boolean, second: boolean, words: [string, string, string]) =>
  first && second ? words[2] : first ? words[0] : second ? words[1] : null;

function waitingMissing({ command, held, confirmations }: Sources): string | null {
  const unloaded = [command === null && "questions", held === null && "approvals", confirmations === null && "chat confirmations"].filter(
    (name): name is string => name !== false
  );
  if (unloaded.length === 0) return null;
  return command === null && unloaded.length === 1 ? "Couldn't load questions for you" : `Couldn't load ${listSome(unloaded)}`;
}

function missingOf(sources: Sources): Missing {
  const { command, cards, tasks, tasksPartial, events, services } = sources;
  return {
    services: services === null ? "Couldn't check your services" : null,
    waiting: waitingMissing(sources),
    priorities: both(cards === null, tasks === null || !!tasksPartial, [
      "Couldn't load your board",
      "Couldn't load your tasks",
      "Couldn't load your priorities",
    ]),
    dated: events === null ? "Couldn't load today's appointments" : null,
    since: command === null || cards === null ? "Couldn't load what happened since you last looked" : null,
  };
}

const NO_COMMAND: CommandSummary = { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 } };

export function linesOf(sources: Sources, now: Date, since: Date): Lines {
  const brief = buildBrief(sources.command ?? NO_COMMAND, sources.cards ?? [], since.getTime());
  return {
    candidates: candidatesOf(sources, now),
    brief,
    waiting: [
      ...brief.asks.map((ask): Waiting => ({ kind: "question", id: ask.id, ask })),
      ...(sources.held ?? []).map((held): Waiting => ({ kind: "held", id: held.id, held })),
      ...(sources.confirmations
        ? [{ kind: "confirmations", id: "confirmations", count: sources.confirmations } as const]
        : []),
    ],
    dated: datedOf(sources.events ?? [], now),
    down: (sources.services ?? []).filter((s) => !s.private && statusOf(s) === "down"),
    complete:
      sources.command !== null && sources.cards !== null && sources.tasks !== null && !sources.tasksPartial && sources.events !== null,
    missing: missingOf(sources),
  };
}

export function waitingTitle(w: Waiting): string {
  if (w.kind === "confirmations") return confirmationsTitle(w.count);
  return w.kind === "held" ? `${w.held.title}?` : askBody(w.ask);
}

export function waitingFrom(w: Waiting): string {
  if (w.kind === "confirmations") return "Chat";
  return w.kind === "held" ? "Sazed asks before it does this" : w.ask.title;
}

export function waitingCount(waiting: Waiting[]): number {
  const confirmations = waiting.reduce((sum, w) => sum + (w.kind === "confirmations" ? w.count : 0), 0);
  const askCount = waiting.filter((w) => w.kind === "question").length;
  const held = waiting.filter((w) => w.kind === "held").length;
  return askTotal({ askCount }, confirmations, held);
}

export function waitingLine(waiting: Waiting[]): { title: string; description: string } {
  const [first] = waiting;
  const count = waitingCount(waiting);
  if (count === 1) return { title: waitingTitle(first), description: `Waiting for your answer: ${waitingFrom(first)}` };
  return { title: `${count} things wait for your answer`, description: `First: ${waitingTitle(first)}` };
}

export function downLine(down: Service[]): { title: string; description: string } {
  const [first] = down;
  if (down.length > 1) return { title: `${down.length} services are down`, description: down.map((s) => s.name).join(", ") };
  const since = first.state?.since ? `Since ${hhmm(first.state.since)}. ` : "";
  return { title: `${first.name} is down`, description: `${since}${first.live?.detail ?? ""}` };
}

export function missedLine(brief: Brief, digest: Digest | null = null): { title: string; failed: number; any: boolean; ownOnly: boolean } {
  const jobs = brief.stuck.length + brief.failedWithoutCard.length;
  const parts = [
    brief.shipped.length > 0 && plural(brief.shipped.length, "change went live", "changes went live"),
    jobs > 0 && plural(jobs, "job failed", "jobs failed"),
  ].filter(Boolean);
  const ownFailed = unreviewedLines(digest?.lines ?? []).filter((l) => l.kind === "failed").length;
  const unreviewed = digest?.unreviewed ?? 0;
  const ownOnly = parts.length === 0 && unreviewed > 0;
  const own = `Sazed did ${plural(unreviewed, "thing", "things")} on its own${ownFailed > 0 ? `, ${ownFailed} failed` : ""}`;
  return {
    title: ownOnly ? own : parts.join(", ") || "Nothing new",
    failed: jobs + ownFailed,
    any: parts.length > 0 || (digest?.lines.length ?? 0) > 0,
    ownOnly,
  };
}

export function missedSince(brief: Brief, digest: Digest | null, since: Date, marked: boolean, now: Date): string {
  if (digest && missedLine(brief, digest).ownOnly) {
    const open = unreviewedLines(digest.lines);
    const allSince = open.length >= digest.unreviewed && open.every((l) => Date.parse(l.at) >= since.getTime());
    if (!allSince) return "Today and yesterday";
  }
  return sinceText(since, marked, now);
}

export function dayOf(d: Date, now: Date): string {
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days < 2) return days < 1 ? "today" : "yesterday";
  return d.toLocaleDateString("en-GB", days < 7 ? { weekday: "long" } : { day: "numeric", month: "long" });
}

export function sinceText(since: Date, marked: boolean, now: Date): string {
  if (!marked) return "In the last 24 hours";
  return `Since you last looked, ${dayOf(since, now)} at ${hhmm(since.toISOString())}`;
}

export function staleText(from: string, now: Date): string {
  const day = dayOf(new Date(from), now);
  return `Couldn't refresh. Some lines are from ${day === "today" ? "" : `${day} at `}${hhmm(from)}.`;
}
