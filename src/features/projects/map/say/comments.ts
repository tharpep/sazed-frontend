import type { Change, Comment, CommentState, Place, Reader } from "@/api/comments";
import type { ProjectMap } from "@/api/projectMap";

import type { Target } from "../usePanelTrail";
import type { Look } from "../words";

export const READER_NAME: Record<Reader, string> = { sazed: "Sazed", claude: "Claude" };

const SAZED_WORDS: Record<CommentState, string> = {
  sent: "Sent to Sazed",
  reading: "Sazed is reading",
  working: "Sazed is working on it",
  asks: "Sazed asks you",
  done: "Sazed answered",
  kept: "Kept for the next Claude session",
  failed: "Sazed couldn't",
};

const CLAUDE_WORDS: Record<CommentState, string> = {
  sent: "Kept for the next Claude session",
  reading: "A Claude session has it",
  working: "A Claude session has it",
  asks: "Claude asks you",
  done: "Claude answered",
  kept: "Kept for the next Claude session",
  failed: "Claude couldn't",
};

export const STATE_LOOK: Record<CommentState, Look> = {
  sent: "next",
  reading: "in_flight",
  working: "in_flight",
  asks: "needs_me",
  done: "done",
  kept: "next",
  failed: "blocked",
};

export function stateWords(c: Comment): string {
  if (c.undone) return "Undone";
  if (c.state === "done" && c.changes.length) return "Done";
  if (c.reader === "sazed") return SAZED_WORDS[c.state];
  return c.state === "reading" && c.by ? `${CLAUDE_WORDS.reading} · ${c.by}` : CLAUDE_WORDS[c.state];
}

const unread = (c: Comment) => c.state === "kept" || c.state === "sent" || c.state === "reading" || c.state === "working";

export const withSazed = (c: Comment) => c.reader === "sazed" && c.state !== "kept" && unread(c);

export const answerOf = (c: Comment) => (unread(c) && c.picked === null ? null : c.answer);

export const placeKey = (place: Pick<Place, "kind" | "id">) => `${place.kind}:${place.id}`;

export const answerKey = (id: string) => `answer:${id}`;

export const isAnswerKey = (key: string) => key.startsWith(answerKey(""));

const partName = (data: ProjectMap, id: string | null) => data.map?.parts.find((p) => p.id === id)?.name ?? null;

export function nowAt(data: ProjectMap, on: Place): Place {
  const finished = on.kind === "step" && !data.road.steps.some((s) => s.id === on.id) && data.past.some((e) => e.id === on.id);
  return finished ? { ...on, kind: "past" } : on;
}

export function nameNow(data: ProjectMap, place: Place): string | null {
  const on = nowAt(data, place);
  if (on.kind === "project") return data.title;
  if (on.kind === "part") return partName(data, on.id);
  if (on.kind === "step") return data.road.steps.find((s) => s.id === on.id)?.title ?? null;
  return data.past.find((e) => e.id === on.id)?.title ?? null;
}

export function placeOf(data: ProjectMap, target: Target): Place | null {
  if (target.kind === "comments") return { kind: "project", id: data.slug, name: data.title };
  if (!("id" in target)) return null;
  const name = nameNow(data, { ...target, name: "" });
  return name === null ? null : { ...target, name };
}

export function calledThen(data: ProjectMap, c: Comment): string | null {
  const now = nameNow(data, c.on);
  const renamedHere = c.changes.some((change) => change.kind === "words" && change.field === "name");
  return c.on.kind !== "project" && now !== null && now !== c.on.name && !renamedHere ? c.on.name : null;
}

export function changeLine(change: Change): [string, string] | null {
  if (change.kind === "words") return [change.field === "name" ? "Name" : "What it says", `“${change.from}” is now “${change.to}”`];
  if (change.kind === "box") return ["New box", `${change.part.name}: ${change.part.what}`];
  if (change.kind === "placed") return ["Card moved", change.title];
  if (change.kind === "moved")
    return ["Box moved", change.to === null ? `${change.name} now stands on its own` : `${change.name} is now in ${change.toName}`];
  return null;
}

function cardsBack(data: ProjectMap, changes: Change[]): string {
  const placed = changes.flatMap((c) => (c.kind === "placed" ? [c] : []));
  const names = [...new Set(placed.map((c) => partName(data, c.from) ?? "no part"))];
  const where = names.length === 1 ? `on ${names[0]}` : "where they were";
  return placed.length === 1 ? `The card is back ${where}.` : `The cards are back ${where}.`;
}

export function backLine(data: ProjectMap, changes: Change[]): string {
  const lines = changes.map((change) => {
    if (change.kind === "words") return `It says “${change.from}” again.`;
    if (change.kind === "box") return `The box ${change.part.name} is gone again.`;
    if (change.kind === "moved")
      return change.from === null ? `${change.name} stands on its own again.` : `${change.name} is back in ${change.fromName}.`;
    if (change.kind === "placed") return cardsBack(data, changes);
    return "The card is gone from the board.";
  });
  return [...new Set(lines)].join(" ");
}
