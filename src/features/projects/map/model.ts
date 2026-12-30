import type { MapList, MapPart, ProjectMap, RoadStep } from "@/api/projectMap";
import type { Wait } from "@/api/projects";

import { splitWaits } from "../waits";

export type Zone = "left" | "middle" | "right" | "below";
export type PartState = "needs_me" | "in_flight" | "none" | "";

export function childrenOf(map: MapList, id: string): MapPart[] {
  return map.parts.filter((p) => p.in === id);
}

export function under(map: MapList, id: string): string[] {
  return [id, ...childrenOf(map, id).flatMap((child) => under(map, child.id))];
}

export function topLevel(map: MapList, zone: Zone): MapPart[] {
  return map.parts.filter((p) => !p.in && (p.at ?? "middle") === zone);
}

export function stepsOn(data: ProjectMap, id: string): RoadStep[] {
  return data.road.steps.filter((s) => s.parts.includes(id));
}

export function waitsOnYou(step: RoadStep, waits?: readonly Wait[]): boolean {
  if (waits) return splitWaits(waits).waits.some((w) => w.step === step.id);
  return step.status === "needs_me" && !step.later;
}

export function withWaits(data: ProjectMap): ProjectMap {
  const { waits } = data;
  if (!waits) return data;
  const steps = data.road.steps.map((step): RoadStep => {
    if (waitsOnYou(step, waits)) {
      const said = waits.some((w) => w.kind === "say" && w.step === step.id);
      return { ...step, status: "needs_me", later: false, needs: step.later && !said ? null : step.needs };
    }
    return step.status === "needs_me" && !step.later ? { ...step, status: "next" } : step;
  });
  return { ...data, road: { ...data.road, steps } };
}

export function waitsIn(data: ProjectMap, id: string): Wait[] {
  const inside = data.map ? under(data.map, id) : [id];
  const onSteps = new Set(inside.flatMap((part) => stepsOn(data, part)).map((s) => s.id));
  return splitWaits(data.waits).waits.filter(
    (w) => (w.part !== null && inside.includes(w.part)) || (w.step !== null && onSteps.has(w.step))
  );
}

export function partState(data: ProjectMap, id: string): PartState {
  const steps = stepsOn(data, id);
  if (data.waits ? waitsIn(data, id).length > 0 : steps.some((s) => waitsOnYou(s))) return "needs_me";
  if (steps.some((s) => s.status === "in_flight")) return "in_flight";
  if (data.map?.parts.find((p) => p.id === id)?.now?.length) return "";
  const cards = data.cards.filter((c) => c.part === id);
  return cards.length && cards.every((c) => c.status !== "done") ? "none" : "";
}

function ends(link: string): [string, string] {
  const [from, to] = link.split(" > ");
  return [from, to];
}

export function neighbours(map: MapList, id: string): string[] {
  const found = map.links
    .map(ends)
    .filter((pair) => pair.includes(id))
    .map(([from, to]) => (from === id ? to : from));
  return [...new Set(found)];
}

function zoneOf(map: MapList, id: string): Zone {
  const part = map.parts.find((p) => p.id === id);
  if (part?.in) return zoneOf(map, part.in);
  return part?.at ?? "middle";
}

export function zoneFlow(map: MapList, from: Zone, to: Zone): "down" | "up" | "both" | null {
  const zones = map.links.map((link) => ends(link).map((id) => zoneOf(map, id)));
  const down = zones.some(([a, b]) => a === from && b === to);
  const up = zones.some(([a, b]) => a === to && b === from);
  if (down && up) return "both";
  return down ? "down" : up ? "up" : null;
}
