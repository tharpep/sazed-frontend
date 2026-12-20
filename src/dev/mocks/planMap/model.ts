import type { PlanState } from "@/api/plans";
import type { CardStage, WorkstreamStatus } from "@/api/projects";

export type StopStatus = WorkstreamStatus;

export type MapCardStage = CardStage | "dismissed" | "stale" | "parked";

export interface MapCard {
  id: string;
  title: string;
  stage: MapCardStage;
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

export interface Resolved {
  status: StopStatus;
  progress: { done: number; total: number };
  by_hand: boolean;
  cards: MapCard[];
  note?: string;
}

export interface ApiStop {
  id: string;
  lane: string;
  title: string;
  sub?: string;
  note?: string;
  links?: string[];
  status?: StopStatus;
  resolved: Resolved;
}

export interface MapProblem {
  stop: string;
  link: string;
}

export interface ApiMap {
  lanes: MapLane[];
  stops: ApiStop[];
  edges: MapEdge[];
  problems: MapProblem[];
}

export interface StopView {
  current: boolean;
  going: number;
  broken: string[];
}

export interface MapStop extends ApiStop {
  view: StopView;
}

export interface PlanMap extends Omit<ApiMap, "stops"> {
  stops: MapStop[];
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

export function itemId(short: string): string {
  return `item:${short.padEnd(8, "0")}-0000-4000-8000-000000000000`;
}

export interface DraftStop extends Omit<ApiStop, "resolved"> {
  cards?: MapCard[];
  broken?: string[];
}

const DROPPED: MapCardStage[] = ["dismissed", "stale"];

function readStop(stop: DraftStop): Resolved {
  const hand = stop.status;
  const zero = { done: 0, total: 0 };
  const cards = stop.cards ?? [];
  if (!stop.links?.length) return { status: hand ?? "planned", progress: zero, by_hand: true, cards: [] };
  if (!cards.length) {
    const out: Resolved = { status: hand ?? "planned", progress: zero, by_hand: Boolean(hand), cards: [] };
    if (!stop.broken?.length) out.note = "no cards yet";
    return out;
  }
  const live = cards.map((c) => c.stage).filter((s) => !DROPPED.includes(s));
  const done = live.filter((s) => s === "done").length;
  const progress = { done, total: live.length };
  let status: StopStatus = "planned";
  if (!live.length) status = "dropped";
  else if (done === live.length) status = "done";
  else if (live.includes("needs_me")) status = "needs_me";
  else if (live.includes("doing")) status = "in_flight";
  else if (live.includes("next")) status = "next";
  return { status, progress, by_hand: false, cards };
}

export function serveMap(lanes: MapLane[], drafts: DraftStop[], edges: MapEdge[]): ApiMap {
  const stops = drafts.map(({ cards, broken, ...stop }) => ({ ...stop, resolved: readStop({ ...stop, cards, broken }) }));
  const problems = drafts.flatMap((d) => (d.broken ?? []).map((link) => ({ stop: d.id, link })));
  return { lanes, stops, edges, problems };
}

export function viewMap(api: ApiMap): PlanMap {
  const stops: MapStop[] = api.stops.map((s) => ({
    ...s,
    view: {
      current: false,
      going: s.resolved.cards.filter((c) => c.stage === "doing").length,
      broken: api.problems.filter((p) => p.stop === s.id).map((p) => p.link),
    },
  }));
  for (const lane of api.lanes) {
    const inLane = stops.filter((s) => s.lane === lane.id);
    const now =
      inLane.find((s) => s.resolved.status === "needs_me" || s.resolved.status === "in_flight") ??
      inLane.find((s) => s.resolved.status === "blocked") ??
      inLane.find((s) => s.resolved.status === "next");
    if (now) now.view.current = true;
  }
  return { ...api, stops };
}

export function resolveMap(lanes: MapLane[], drafts: DraftStop[], edges: MapEdge[]): PlanMap {
  return viewMap(serveMap(lanes, drafts, edges));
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
  const now = stops.find((s) => s.view.current);
  return { done: `${done} of ${stops.length} done`, needs: needs ? needYou(needs) : null, now: now ? now.title : null };
}

export function waitingStops(map: PlanMap): MapStop[] {
  return map.lanes.flatMap((lane) => map.stops.filter((s) => s.lane === lane.id && s.resolved.status === "needs_me"));
}

export function progressText(stop: MapStop): string | null {
  const r = stop.resolved;
  if (r.note) return r.note;
  if (!r.cards.length) return null;
  const { done, total } = r.progress;
  if (!total) return "every card dropped";
  const going = stop.view.going;
  return going ? `${done} of ${total} done · ${going} going` : `${done} of ${total} done`;
}
