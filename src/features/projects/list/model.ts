import type { HalfLine, LandedLine, LineAct, LineGroup, NextLine, Project } from "@/api/projects";

import { count, dayWithYear } from "../map/words";
import { splitWaits } from "../waits";

export type ListGroup = LineGroup | "plain";

export const GROUPS: readonly { id: ListGroup; title: string }[] = [
  { id: "you", title: "Waiting for you" },
  { id: "moving", title: "Moving" },
  { id: "stopped", title: "Stopped half way" },
  { id: "open", title: "Nothing started" },
  { id: "plain", title: "Other projects" },
  { id: "rest", title: "Paused or parked" },
];

export type Grouped = Record<ListGroup, Project[]>;

const MINE: ReadonlySet<string> = new Set<LineAct>(["merge", "answer", "hand"]);

export const isMine = (next: NextLine) => MINE.has(next.act);

export function thingsWaiting(project: Project): number {
  if (project.waits) return splitWaits(project.waits).waits.length;
  return project.lines && isMine(project.lines.next) ? 1 : 0;
}

export function moreWaiting(project: Project): number {
  if (!project.waits || !project.lines || !isMine(project.lines.next)) return 0;
  return Math.max(0, thingsWaiting(project) - 1);
}

export function waitingElsewhere(project: Project): string | null {
  if (!project.waits || !project.lines || isMine(project.lines.next)) return null;
  const things = thingsWaiting(project);
  return things ? count(things, "thing waits for you", "things wait for you") : null;
}

export function datedNext(project: Project, next: NextLine): NextLine {
  const named = project.waits?.find((w) => w.card_id !== null && w.card_id === next.card_id);
  return named?.since ? { ...next, since: named.since } : next;
}

export const isPlain = (next: NextLine) => next.act === "wait";

const byRank = (a: Project, b: Project) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER);

const activity = (project: Project) => (project.last_activity_at ? Date.parse(project.last_activity_at) : 0);

export function groupProjects(projects: readonly Project[]): Grouped {
  const grouped: Grouped = { you: [], moving: [], stopped: [], open: [], plain: [], rest: [] };
  const listed = projects.filter((p) => p.state !== "done" && p.state !== "dropped").sort(byRank);
  for (const project of listed) {
    const group = project.lines?.group;
    if (group && Object.prototype.hasOwnProperty.call(grouped, group)) grouped[group].push(project);
    else grouped[project.state === "paused" || project.tier === "parked" ? "rest" : "plain"].push(project);
  }
  grouped.rest.sort((a, b) => Number(thingsWaiting(b) > 0) - Number(thingsWaiting(a) > 0) || activity(b) - activity(a));
  return grouped;
}

function thingsLine(grouped: Grouped): string {
  const outside = GROUPS.flatMap(({ id }) => (id === "rest" ? [] : grouped[id]));
  const things = outside.reduce((n, p) => n + thingsWaiting(p), 0);
  const inProjects = outside.filter((p) => thingsWaiting(p) > 0).length;
  const plans = outside.reduce((n, p) => n + splitWaits(p.waits).plans.length, 0);
  const waiting = things
    ? `${count(things, "thing waits", "things wait")} for you in ${count(inProjects, "project")}`
    : "Nothing waits for you";
  const moving = count(grouped.moving.length, "project is", "projects are");
  return `${waiting}, ${moving} moving.${plans ? ` ${count(plans, "plan")} to read.` : ""}`;
}

export function summaryLine(grouped: Grouped): string | null {
  const all = Object.values(grouped).flat();
  if (!all.some((p) => p.lines)) return null;
  if (all.some((p) => p.waits)) return thingsLine(grouped);
  const you = grouped.you.length;
  const waiting = you ? `${count(you, "waits", "wait")} for you` : "None wait for you";
  return `${waiting}, ${count(grouped.moving.length, "is", "are")} moving.`;
}

const dated = (words: string, iso: string | null) => (iso ? `${words} since ${dayWithYear(iso)}` : words);

const ACT_WORDS: Record<LineAct, (next: NextLine) => string> = {
  merge: (n) => dated("Merge it, waiting", n.since),
  answer: () => "Answer it",
  fix: (n) => dated("Fix it, stopped", n.since),
  resume: (n) => dated("Pick it up, stopped", n.since),
  hand: () => "By hand, nobody else can",
  start: () => "Start it, the plan has your yes",
  plan: () => "Read the plan",
  ask: () => "Ask for a plan",
  close: () => "Close it, its pull request is finished",
  close_step: () => "Close the step, its cards are done",
  split: (n) => (n.workstream_id ? "Split it into cards" : "Add its first steps"),
  wait: () => "Nothing to tap, it is moving",
  unpark: () => "Bring them back or drop them",
  finish: () => "Everything is done",
};

export function actWords(next: NextLine): string | null {
  return Object.prototype.hasOwnProperty.call(ACT_WORDS, next.act) ? ACT_WORDS[next.act as LineAct](next) : null;
}

export function landedNote(landed: LandedLine, phone: boolean): string {
  if (landed.count === 0) return phone ? "step" : "A step, no date kept";
  const more = landed.count - 1;
  const earlier = more > 0 ? (phone ? `+${more}` : `and ${more} more`) : "";
  return [earlier, dayWithYear(landed.to)].filter(Boolean).join(" · ");
}

export type HalfTone = "moving" | "yours" | "stopped";

export function halfTone(half: HalfLine): HalfTone {
  if (half.moving > 0) return "moving";
  return half.state === "yours" ? "yours" : "stopped";
}

const movingWords = (half: HalfLine) => (half.moving === half.count ? "moving" : `${half.moving} moving`);

export function halfNote(half: HalfLine, phone: boolean): string {
  const more = half.count - 1;
  if (phone) return more > 0 ? `+${more}` : "";
  const state = {
    moving: movingWords(half),
    yours: "also waits for you",
    stopped: half.since ? `stopped ${dayWithYear(half.since)}` : "stopped",
  }[halfTone(half)];
  return [more > 0 ? `and ${more} more` : "", state].filter(Boolean).join(" · ");
}

export function halfSaid(half: HalfLine): string {
  return { moving: movingWords(half), yours: "waits for you", stopped: dated("stopped", half.since) }[halfTone(half)];
}

export type SquareLook = "done" | "yours" | "moving" | "open";

export function stepSquares(project: Project): { id: string; look: SquareLook }[] {
  const steps = project.workstreams.filter((w) => w.state !== "dropped" && w.status !== "dropped");
  const begun = steps.filter((w) => w.status === "in_flight" || w.status === "needs_me").length;
  const oneMoves = (project.lines?.half?.moving ?? 0) > 0 && begun === 1;
  return steps
    .sort((a, b) => Number(a.status !== "done") - Number(b.status !== "done") || a.position - b.position)
    .map((w) => ({
      id: w.id,
      look:
        w.status === "done" ? "done" : w.status === "needs_me" ? "yours" : w.status === "in_flight" && oneMoves ? "moving" : "open",
    }));
}
