import type { MapStop, ResolvedMap } from "@/api/plans";
import type { WorkstreamStatus } from "@/api/projects";

export type StopStatus = WorkstreamStatus;

export interface StopView {
  current: boolean;
  going: number;
  broken: string[];
}

export interface ViewStop extends MapStop {
  view: StopView;
}

export interface ViewMap extends Omit<ResolvedMap, "stops"> {
  stops: ViewStop[];
}

export const STOPS_PER_LANE = 12;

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

const COUNT_WORD: Record<StopStatus, string> = {
  done: "done",
  in_flight: "in flight",
  needs_me: "need you",
  blocked: "blocked",
  next: "next",
  planned: "planned",
  dropped: "dropped",
};

export function viewMap(api: ResolvedMap): ViewMap {
  const stops: ViewStop[] = api.stops.map((s) => ({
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

export function stopsIn(map: ViewMap, lane: string): ViewStop[] {
  return map.stops.filter((s) => s.lane === lane);
}

export function stopOrder(map: ViewMap): ViewStop[] {
  return map.lanes.flatMap((lane) => stopsIn(map, lane.id));
}

export function waitingStops(map: ViewMap): ViewStop[] {
  return stopOrder(map).filter((s) => s.resolved.status === "needs_me");
}

export function needYou(n: number): string {
  return `${n} ${n === 1 ? "needs" : "need"} you`;
}

export function countByStatus(stops: ViewStop[]): Partial<Record<StopStatus, number>> {
  const out: Partial<Record<StopStatus, number>> = {};
  for (const s of stops) out[s.resolved.status] = (out[s.resolved.status] ?? 0) + 1;
  return out;
}

export function countsLine(stops: ViewStop[]): string {
  const counts = countByStatus(stops);
  const parts = STATUS_ORDER.filter((s) => counts[s]).map((s) => (s === "needs_me" ? needYou(counts[s]!) : `${counts[s]} ${COUNT_WORD[s]}`));
  return [`${stops.length} ${stops.length === 1 ? "stop" : "stops"}`, ...parts].join(" · ");
}

export function laneSummary(stops: ViewStop[]): { done: string; needs: string | null; now: string | null } {
  const done = stops.filter((s) => s.resolved.status === "done").length;
  const needs = stops.filter((s) => s.resolved.status === "needs_me").length;
  const now = stops.find((s) => s.view.current);
  return { done: `${done} of ${stops.length} done`, needs: needs ? needYou(needs) : null, now: now ? now.title : null };
}

export function progressText(stop: ViewStop): string | null {
  const r = stop.resolved;
  if (r.note) return r.note;
  if (!r.cards.length) return null;
  const { done, total } = r.progress;
  if (!total) return "every card dropped";
  const going = stop.view.going;
  return going ? `${done} of ${total} done · ${going} going` : `${done} of ${total} done`;
}

export function clampLane<T>(stops: T[], per = STOPS_PER_LANE): { shown: T[]; hidden: number } {
  return { shown: stops.slice(0, per), hidden: Math.max(0, stops.length - per) };
}
