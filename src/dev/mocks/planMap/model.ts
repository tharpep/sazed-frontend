import type { MapCard, MapEdge, MapLane, MapResolved, MapStop, PlanState, ResolvedMap } from "@/api/plans";
import type { StopStatus } from "@/features/plans/map/model";

export interface MockPlan {
  slug: string;
  title: string;
  state: PlanState;
  version: number;
  updated: string;
  sections: Record<string, { title: string; text: string }>;
  map: ResolvedMap | null;
}

export function itemId(short: string): string {
  return `item:${short.padEnd(8, "0")}-0000-4000-8000-000000000000`;
}

export interface DraftStop extends Omit<MapStop, "resolved"> {
  cards?: MapCard[];
  broken?: string[];
}

const DROPPED: MapCard["stage"][] = ["dismissed", "stale"];

function readStop(stop: DraftStop): MapResolved {
  const hand = stop.status;
  const zero = { done: 0, total: 0 };
  const cards = stop.cards ?? [];
  if (!stop.links?.length) return { status: hand ?? "planned", progress: zero, by_hand: true, cards: [] };
  if (!cards.length) {
    const out: MapResolved = { status: hand ?? "planned", progress: zero, by_hand: Boolean(hand), cards: [] };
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

export function serveMap(lanes: MapLane[], drafts: DraftStop[], edges: MapEdge[]): ResolvedMap {
  const stops = drafts.map(({ cards, broken, ...stop }) => ({ ...stop, resolved: readStop({ ...stop, cards, broken }) }));
  const problems = drafts.flatMap((d) => (d.broken ?? []).map((link) => ({ stop: d.id, link })));
  return { lanes, stops, edges, problems };
}
