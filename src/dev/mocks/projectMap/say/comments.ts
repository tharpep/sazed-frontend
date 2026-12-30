import type { MapCard, MapPart, ProjectMap } from "@/api/projectMap";
import type { Target } from "@/features/projects/map/usePanelTrail";
import type { Look } from "@/features/projects/map/words";

export type Reader = "sazed" | "claude";
export type SayState = "sent" | "reading" | "working" | "asks" | "done" | "kept" | "failed";

export interface Place {
  kind: "part" | "step" | "past" | "project";
  id: string;
  name: string;
}

export type Change =
  | { kind: "words"; part: string; field: "name" | "what"; from: string; to: string }
  | { kind: "box"; part: MapPart }
  | { kind: "placed"; card: string; title: string; from: string; to: string; toName: string }
  | { kind: "card"; card: MapCard };

export interface Comment {
  id: string;
  on: Place;
  text: string;
  at: number;
  state: SayState;
  answer?: string;
  choices?: string[];
  picked?: string;
  changes?: Change[];
  undone?: boolean;
  press?: string;
  closed?: boolean;
}

export const STATE_WORDS: Record<SayState, string> = {
  sent: "Sent to Sazed",
  reading: "Sazed is reading",
  working: "Sazed is working on it",
  asks: "Sazed asks you",
  done: "Sazed answered",
  kept: "Kept for the next Claude session",
  failed: "Sazed couldn't",
};

export const STATE_LOOK: Record<SayState, Look> = {
  sent: "next",
  reading: "in_flight",
  working: "in_flight",
  asks: "needs_me",
  done: "done",
  kept: "next",
  failed: "blocked",
};

export const stateWords = (c: Comment) => (c.undone ? "Undone" : c.state === "done" && c.changes?.length ? "Done" : STATE_WORDS[c.state]);

export const placeKey = (place: Pick<Place, "kind" | "id">) => `${place.kind}:${place.id}`;

export function placeOf(data: ProjectMap, target: Target): Place | null {
  const project: Place = { kind: "project", id: data.slug, name: data.title };
  if (target.kind === "comments") return project;
  if (!("id" in target)) return null;
  const name = nameNow(data, { ...target, name: "" });
  return name === null ? null : { ...target, name };
}

export function nameNow(data: ProjectMap, on: Place): string | null {
  if (on.kind === "project") return data.title;
  if (on.kind === "part") return data.map?.parts.find((p) => p.id === on.id)?.name ?? null;
  if (on.kind === "step") return data.road.steps.find((s) => s.id === on.id)?.title ?? null;
  return data.past.find((e) => e.id === on.id)?.title ?? null;
}

export function calledThen(data: ProjectMap, c: Comment): string | null {
  const now = nameNow(data, c.on);
  const renamedHere = c.changes?.some((change) => change.kind === "words" && change.field === "name");
  return now !== null && now !== c.on.name && !renamedHere ? c.on.name : null;
}

export function applyChanges(map: ProjectMap, comments: Comment[]): ProjectMap {
  const made = [...comments].sort((a, b) => a.at - b.at).flatMap((c) => (c.undone ? [] : (c.changes ?? [])));
  return made.reduce<ProjectMap>((data, change) => {
    if (!data.map) return data;
    switch (change.kind) {
      case "words":
        return { ...data, map: { ...data.map, parts: data.map.parts.map((p) => (p.id === change.part ? { ...p, [change.field]: change.to } : p)) } };
      case "box":
        return { ...data, map: { ...data.map, parts: [...data.map.parts, change.part] } };
      case "placed":
        return { ...data, cards: data.cards.map((c) => (c.id === change.card ? { ...c, part: change.to } : c)) };
      case "card":
        return { ...data, cards: [...data.cards, change.card] };
    }
  }, map);
}
