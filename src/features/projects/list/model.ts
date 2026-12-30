import type { HalfLine, LandedLine, LineAct, LineGroup, NextLine, Project } from "@/api/projects";

import { count, day } from "../map/words";

export const GROUPS: readonly { id: LineGroup; title: string }[] = [
  { id: "you", title: "Waiting for you" },
  { id: "moving", title: "Moving" },
  { id: "stopped", title: "Stopped half way" },
  { id: "open", title: "Nothing started" },
  { id: "rest", title: "Paused or parked" },
];

export type Grouped = Record<LineGroup, Project[]>;

const MINE: ReadonlySet<string> = new Set<LineAct>(["merge", "answer", "hand"]);
const PLAIN: ReadonlySet<string> = new Set<LineAct>(["wait", "finish"]);

export const isMine = (next: NextLine) => MINE.has(next.act);

export const waitsForYou = (project: Project) => !!project.lines && isMine(project.lines.next);

export const isPlain = (next: NextLine) => PLAIN.has(next.act);

const byRank = (a: Project, b: Project) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER);

const activity = (project: Project) => (project.last_activity_at ? Date.parse(project.last_activity_at) : 0);

export function groupProjects(projects: readonly Project[]): Grouped {
  const grouped: Grouped = { you: [], moving: [], stopped: [], open: [], rest: [] };
  const listed = projects.filter((p) => p.state !== "done" && p.state !== "dropped").sort(byRank);
  for (const project of listed) {
    const group = project.lines?.group;
    (group && Object.prototype.hasOwnProperty.call(grouped, group) ? grouped[group] : grouped.open).push(project);
  }
  grouped.rest.sort((a, b) => Number(waitsForYou(b)) - Number(waitsForYou(a)) || activity(b) - activity(a));
  return grouped;
}

export function summaryLine(grouped: Grouped): string | null {
  if (!Object.values(grouped).some((list) => list.some((p) => p.lines))) return null;
  const you = grouped.you.length;
  const waiting = you ? `${count(you, "waits", "wait")} for you` : "None wait for you";
  return `${waiting}, ${count(grouped.moving.length, "is", "are")} moving.`;
}

const dated = (words: string, iso: string | null) => (iso ? `${words} since ${day(iso)}` : words);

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
  return [earlier, day(landed.to)].filter(Boolean).join(" · ");
}

export type HalfTone = "moving" | "yours" | "stopped";

export function halfTone(half: HalfLine): HalfTone {
  if (half.moving > 0) return "moving";
  return half.state === "yours" ? "yours" : "stopped";
}

export function halfNote(half: HalfLine, phone: boolean): string {
  const more = half.count - 1;
  if (phone) return more > 0 ? `+${more}` : "";
  const state = {
    moving: half.moving === half.count ? "moving" : `${half.moving} moving`,
    yours: "also waits for you",
    stopped: half.since ? `stopped ${day(half.since)}` : "stopped",
  }[halfTone(half)];
  return [more > 0 ? `and ${more} more` : "", state].filter(Boolean).join(" · ");
}

export type SquareLook = "done" | "yours" | "moving" | "open";

export function stepSquares(project: Project): { id: string; look: SquareLook }[] {
  const moving = (project.lines?.half?.moving ?? 0) > 0;
  return project.workstreams
    .filter((w) => w.state !== "dropped" && w.status !== "dropped")
    .sort((a, b) => Number(a.status !== "done") - Number(b.status !== "done") || a.position - b.position)
    .map((w) => ({
      id: w.id,
      look:
        w.status === "done" ? "done" : w.status === "needs_me" ? "yours" : w.status === "in_flight" && moving ? "moving" : "open",
    }));
}
