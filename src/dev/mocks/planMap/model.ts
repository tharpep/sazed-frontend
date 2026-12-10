import type { PlanState } from "@/api/plans";
import type { CardStage, WorkstreamStatus } from "@/api/projects";

export type StopStatus = WorkstreamStatus;

export interface MapCard {
  id: string;
  title: string;
  stage: CardStage | "dropped";
  ready?: boolean;
  next?: string;
  pr?: string;
}

export interface MapAsk {
  question: string;
  options: string[];
}

export interface MapLane {
  id: string;
  name: string;
  sub?: string;
}

export interface MapEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DraftStop {
  id: string;
  lane: string;
  title: string;
  sub?: string;
  note?: string;
  links?: string[];
  status?: StopStatus;
  ask?: MapAsk;
  cards?: MapCard[];
  closed?: "done" | "dropped";
  blocked?: boolean;
  dangling?: string[];
}

export interface Resolved {
  status: StopStatus;
  progress: { done: number; going: number; total: number };
  current: boolean;
  byHand: boolean;
  noCards: boolean;
}

export interface MapStop extends DraftStop {
  resolved: Resolved;
}

export interface MapProblem {
  stop: string;
  link: string;
  text: string;
}

export interface PlanMap {
  lanes: MapLane[];
  stops: MapStop[];
  edges: MapEdge[];
  problems: MapProblem[];
}

export interface MockPlan {
  slug: string;
  title: string;
  state: PlanState;
  version: number;
  updated: string;
  sections: Record<string, { title: string; text: string }>;
  map: PlanMap | null;
}

export const STATUS_WORD: Record<StopStatus, string> = {
  done: "Done",
  in_flight: "In flight",
  needs_me: "Needs you",
  blocked: "Blocked",
  next: "Next",
  planned: "Planned",
  dropped: "Dropped",
};

export const STATUS_ORDER: StopStatus[] = ["needs_me", "in_flight", "blocked", "next", "planned", "done", "dropped"];

function fromCards(stop: DraftStop): Omit<Resolved, "current" | "byHand"> {
  const cards = stop.cards ?? [];
  const live = cards.filter((c) => c.stage !== "dropped");
  const done = live.filter((c) => c.stage === "done").length;
  const going = live.filter((c) => c.stage === "doing").length;
  const progress = { done, going, total: live.length };
  if (stop.closed) return { status: stop.closed, progress, noCards: false };
  if (cards.length > 0 && live.length === 0) return { status: "dropped", progress, noCards: false };
  if (live.length === 0) return { status: stop.blocked ? "blocked" : "planned", progress, noCards: true };
  if (done === live.length) return { status: "done", progress, noCards: false };
  if (live.some((c) => c.stage === "needs_me")) return { status: "needs_me", progress, noCards: false };
  if (live.some((c) => c.stage === "doing")) return { status: "in_flight", progress, noCards: false };
  if (stop.blocked) return { status: "blocked", progress, noCards: false };
  if (live.some((c) => c.stage === "next" && c.ready)) return { status: "next", progress, noCards: false };
  return { status: "planned", progress, noCards: false };
}

export function resolveMap(lanes: MapLane[], drafts: DraftStop[], edges: MapEdge[]): PlanMap {
  const stops: MapStop[] = drafts.map((d) => {
    const live = (d.links ?? []).filter((l) => !d.dangling?.includes(l));
    const sectionOnly = live.every((l) => l.startsWith("section:")) && !d.cards?.length;
    const byHand = live.length === 0 || (sectionOnly && d.status !== undefined);
    const resolved: Resolved = byHand
      ? { status: d.status ?? "planned", progress: { done: 0, going: 0, total: 0 }, current: false, byHand: true, noCards: false }
      : { ...fromCards(d), current: false, byHand: false };
    if (d.ask) resolved.status = "needs_me";
    return { ...d, resolved };
  });
  for (const lane of lanes) {
    const inLane = stops.filter((s) => s.lane === lane.id);
    const now =
      inLane.find((s) => s.resolved.status === "needs_me" || s.resolved.status === "in_flight") ??
      inLane.find((s) => s.resolved.status === "blocked") ??
      inLane.find((s) => s.resolved.status === "next");
    if (now) now.resolved.current = true;
  }
  const problems = drafts.flatMap((d) =>
    (d.dangling ?? []).map((link) => ({
      stop: d.id,
      link,
      text: `${link} points at nothing, so the stop's status leaves it out.`,
    }))
  );
  return { lanes, stops, edges, problems };
}

export function countByStatus(stops: MapStop[]): Partial<Record<StopStatus, number>> {
  const out: Partial<Record<StopStatus, number>> = {};
  for (const s of stops) out[s.resolved.status] = (out[s.resolved.status] ?? 0) + 1;
  return out;
}

export function needYou(n: number): string {
  return `${n} ${n === 1 ? "needs" : "need"} you`;
}

const COUNT_WORD: Record<StopStatus, string> = {
  done: "done",
  in_flight: "in flight",
  needs_me: "need you",
  blocked: "blocked",
  next: "next",
  planned: "planned",
  dropped: "dropped",
};

export function countsLine(stops: MapStop[]): string {
  const counts = countByStatus(stops);
  const parts = STATUS_ORDER.filter((s) => counts[s]).map((s) => (s === "needs_me" ? needYou(counts[s]!) : `${counts[s]} ${COUNT_WORD[s]}`));
  return [`${stops.length} stops`, ...parts].join(" · ");
}

export function laneSummary(stops: MapStop[]): { done: string; needs: string | null; now: string | null } {
  const done = stops.filter((s) => s.resolved.status === "done").length;
  const needs = stops.filter((s) => s.resolved.status === "needs_me").length;
  const now = stops.find((s) => s.resolved.current);
  return { done: `${done} of ${stops.length} done`, needs: needs ? needYou(needs) : null, now: now ? now.title : null };
}

export function waitingStops(map: PlanMap): MapStop[] {
  return map.lanes.flatMap((lane) => map.stops.filter((s) => s.lane === lane.id && s.resolved.status === "needs_me"));
}

export function progressText(r: Resolved): string | null {
  if (r.byHand) return null;
  if (r.noCards) return "no cards yet";
  const { done, going, total } = r.progress;
  if (!total) return "every card dropped";
  return going ? `${done} of ${total} done · ${going} going` : `${done} of ${total} done`;
}
