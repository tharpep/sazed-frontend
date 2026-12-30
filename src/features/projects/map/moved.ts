import type { MapCard, Moved, ProjectMap } from "@/api/projectMap";
import { dayOf } from "@/features/home/morning";
import { clockOf } from "@/features/home/shipped";

import { refOf, type Target } from "./usePanelTrail";
import { count } from "./words";

export function sinceWords(moved: Moved, now = new Date()): string {
  return `${dayOf(new Date(moved.since), now)} ${clockOf(moved.since)}`;
}

const ORDER = ["needs_me", "done", "in_flight", "next", "stalled"];

const PAST_SHOWN = 2;

export const foldedPast = (data: ProjectMap) => data.past.slice(0, Math.max(0, data.past.length - PAST_SHOWN));

export function movedAt(data: ProjectMap, target: Target): MapCard[] {
  const { moved } = data;
  if (!moved) return [];
  const past = target.kind === "past" ? data.past.find((e) => e.id === target.id)?.cards : null;
  const here = (c: MapCard) => {
    if (target.kind === "part") return c.part === target.id;
    if (target.kind === "step") return c.step === target.id;
    if (target.kind === "loose") return !c.part && !c.step && c.status !== "done";
    if (target.kind === "earlier") return !c.part && !c.step && c.status === "done";
    return !!past?.includes(c.id);
  };
  return data.cards
    .filter((c) => moved.cards.includes(c.id) && here(c))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (b.done_at ?? "").localeCompare(a.done_at ?? ""));
}

function hasMoved(data: ProjectMap, target: Target): boolean {
  if (!data.moved) return false;
  if (target.kind === "earlier") return movedAt(data, target).length > 0 || data.past.some((e) => data.moved!.steps.includes(e.id));
  if (target.kind === "past") return data.moved.steps.includes(target.id);
  if (target.kind === "part" && data.moved.parts.includes(target.id)) return true;
  if (target.kind === "step" && data.moved.steps.includes(target.id)) return true;
  return movedAt(data, target).length > 0;
}

export function isMarked(data: ProjectMap, target: Target): boolean {
  if (!data.moved || data.moved.opened.includes(refOf(target))) return false;
  const seenInFold = target.kind === "past" && data.moved.opened.includes("earlier") && foldedPast(data).some((e) => e.id === target.id);
  return !seenInFold && hasMoved(data, target);
}

export interface Place {
  target: Target;
  name: string;
}

export function movedOnRoad(data: ProjectMap): Place[] {
  return [
    ...data.past.map((e): Place => ({ target: { kind: "past", id: e.id }, name: e.title })),
    ...data.road.steps.map((s): Place => ({ target: { kind: "step", id: s.id }, name: s.title })),
  ].filter((p) => hasMoved(data, p.target));
}

export function movedOnMap(data: ProjectMap): Place[] {
  const parts = (data.map?.parts ?? [])
    .map((p): Place => ({ target: { kind: "part", id: p.id }, name: p.name }))
    .filter((p) => hasMoved(data, p.target));
  const waits = (p: Place) => movedAt(data, p.target).filter((c) => c.status === "needs_me").length;
  const loose: Place[] = [
    { target: { kind: "loose" }, name: "Not planned yet" },
    { target: { kind: "earlier" }, name: "Finished, on no part" },
  ];
  return [
    ...parts.sort((a, b) => waits(b) - waits(a) || movedAt(data, b.target).length - movedAt(data, a.target).length),
    ...loose.filter((p) => movedAt(data, p.target).length > 0),
  ];
}

export function anyMarked(data: ProjectMap): boolean {
  return [...movedOnRoad(data), ...movedOnMap(data)].some((p) => isMarked(data, p.target));
}

export function movedWords(data: ProjectMap, target: Target): string {
  const { moved } = data;
  if (!moved) return "";
  if (target.kind === "past") return "Finished";
  const cards = movedAt(data, target);
  const of = (status: MapCard["status"]) => cards.filter((c) => c.status === status).length;
  const step = target.kind === "step" && moved.steps.includes(target.id) ? data.road.steps.find((s) => s.id === target.id) : null;
  if (step?.status === "needs_me") return "Now waits for you";
  if (step?.status === "in_flight") return "Started";
  const changed = cards.length - of("needs_me") - of("done") - of("in_flight");
  const words = [
    target.kind === "part" && moved.parts.includes(target.id) && "new on the map",
    of("needs_me") > 0 && (of("needs_me") === 1 ? "1 waits for you" : `${of("needs_me")} wait for you`),
    of("done") > 0 && `${of("done")} finished`,
    of("in_flight") > 0 && `${of("in_flight")} started`,
    changed > 0 && `${changed} changed`,
  ].filter(Boolean);
  const text = words.join(", ");
  if (!text) return step?.status === "done" ? "Finished" : "Changed";
  return text[0].toUpperCase() + text.slice(1);
}

export function movedTotal(data: ProjectMap): string {
  const { cards, steps, parts } = data.moved!;
  if (cards.length) return `${count(cards.length, "card")} moved`;
  if (steps.length) return `${count(steps.length, "step")} moved`;
  return parts.length ? `${count(parts.length, "part")} added` : "";
}
