import type { MapList, MapPart, ProjectMap, RoadStep } from "@/api/projectMap";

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

export function waitsOnYou(step: RoadStep): boolean {
  return step.status === "needs_me" && !step.later;
}

export function partState(data: ProjectMap, id: string): PartState {
  const steps = stepsOn(data, id);
  if (steps.some(waitsOnYou)) return "needs_me";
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
