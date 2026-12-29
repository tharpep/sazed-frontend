import type { Approval } from "@/api/approvals";
import type { CommandSummary } from "@/api/command";
import type { CalendarEvent, Task } from "@/api/display";
import type { Service } from "@/api/homelab";
import type { JobSummary } from "@/api/jobs";
import type { Note } from "@/api/notes";
import type { Project, ProjectCard } from "@/api/projects";
import { statusOf } from "@/features/homelab/format";

import { buildBrief, type Ask, type Brief } from "./brief";
import { askBody, askTotal, confirmationsTitle } from "./phoneBrief";

export interface Sources {
  command: CommandSummary | null;
  cards: ProjectCard[] | null;
  tasks: Task[] | null;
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
  card?: ProjectCard;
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

const NEXT_STEP: Record<string, string> = {
  "Plan to approve": "Read its plan and approve it.",
  "Checks failing": "Its checks fail. Choose a fix.",
};

const plain = (text: string) => text.trim().toLowerCase().replace(/[.!?]+$/, "");

function stepUnlessRepeated(step: string | null | undefined, title: string): string | null {
  return step?.trim() && plain(step) !== plain(title) ? step.trim() : null;
}

export const secondLine = ({ due, why, nextStep }: Priority) =>
  due ? [due, nextStep].filter(Boolean).join(". ") : (nextStep ?? why);

function taskPriority(task: Task, now: Date): Priority {
  const due = new Date(task.due!);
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

const cardPriority = (card: ProjectCard): Priority => ({
  key: card.id,
  kind: "card",
  card,
  title: card.title,
  due: null,
  why: card.rank === 1 ? "Top of your board" : `Number ${card.rank} on your board`,
  nextStep: stepUnlessRepeated(NEXT_STEP[card.next] ?? card.next, card.title),
});

function candidatesOf({ command, cards, tasks, events }: Sources, now: Date): Priority[] {
  const waiting = new Set((command?.needs ?? []).map((n) => n.id));
  const ranked = (cards ?? [])
    .filter((c) => c.rank !== null && c.tier !== "parked" && !waiting.has(c.id) && (c.stage === "next" || c.stage === "needs_me"))
    .sort((a, b) => a.rank! - b.rank!);
  return [
    ...[...(tasks ?? [])].sort((a, b) => a.due!.localeCompare(b.due!)).map((t) => taskPriority(t, now)),
    ...(events ?? []).filter((e) => e.all_day).map(eventPriority),
    ...ranked.map(cardPriority),
  ];
}

function datedOf(events: CalendarEvent[], now: Date): DatedEvent[] {
  return events
    .filter((e) => !e.all_day && Date.parse(e.start) > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((e) => ({ id: e.id, title: e.title, clock: hhmm(e.start), place: e.location?.trim() || null }));
}

const both = (first: boolean, second: boolean, words: [string, string, string]) =>
  first && second ? words[2] : first ? words[0] : second ? words[1] : null;

function missingOf({ command, cards, tasks, events, services, held }: Sources): Missing {
  return {
    services: services === null ? "Couldn't check your services" : null,
    waiting: both(command === null, held === null, [
      "Couldn't load questions for you",
      "Couldn't load approvals",
      "Couldn't load questions and approvals",
    ]),
    priorities: both(cards === null, tasks === null, [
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
    complete: sources.command !== null && sources.cards !== null && sources.tasks !== null && sources.events !== null,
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

export function missedLine(brief: Brief): { title: string; failed: number; any: boolean } {
  const failed = brief.stuck.length + brief.failedWithoutCard.length;
  const parts = [
    brief.shipped.length > 0 && plural(brief.shipped.length, "change went live", "changes went live"),
    failed > 0 && plural(failed, "job failed", "jobs failed"),
  ].filter(Boolean);
  return { title: parts.join(", ") || "Nothing new", failed, any: parts.length > 0 };
}

export function sinceText(since: Date, marked: boolean, now: Date): string {
  if (!marked) return "In the last 24 hours";
  const days = Math.round((startOfDay(now) - startOfDay(since)) / 86_400_000);
  const day = days === 0 ? "today" : days === 1 ? "yesterday" : since.toLocaleDateString("en-GB", { weekday: "long" });
  return `Since you last looked, ${day} at ${hhmm(since.toISOString())}`;
}
