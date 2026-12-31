import type { MapCard, RoadStep } from "@/api/projectMap";

export type Look = "done" | "in_flight" | "next" | "planned" | "needs_me" | "later" | "stalled" | "blocked";

export const LOOK_WORD: Record<Look, string> = {
  done: "Done",
  in_flight: "In flight",
  next: "Next",
  planned: "Next",
  needs_me: "Needs you",
  later: "Needs you later",
  stalled: "Started, not moving",
  blocked: "Blocked",
};

export function stepLook(step: RoadStep): Look {
  if (step.status === "needs_me") return step.later ? "later" : "needs_me";
  return step.status === "dropped" ? "planned" : step.status;
}

export const cardLook = (card: MapCard): Look => card.status;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function day(iso: string | null): string {
  if (!iso) return "";
  if (iso.length === 10) return `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
  const date = new Date(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

const HALF_YEAR_MS = 183 * 86_400_000;

export function dayWithYear(iso: string | null): string {
  if (!iso) return "";
  const recent = Date.now() - Date.parse(iso) < HALF_YEAR_MS;
  return recent ? day(iso) : `${day(iso)} ${iso.slice(0, 4)}`;
}

export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export const listed = (words: (string | number)[]) =>
  words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : String(words[0]);

export function waitsFor(step: RoadStep, steps: RoadStep[]): RoadStep[] {
  return steps.filter((s) => step.waits_for.includes(s.id));
}

export function progress(step: RoadStep): string {
  return step.total > 1 && step.done < step.total ? `${step.done} of ${step.total} done` : "";
}

export function waitText(step: RoadStep, steps: RoadStep[]): string {
  if (step.needs) return step.later ? step.needs : `needs ${step.needs}`;
  const before = waitsFor(step, steps);
  const after = before.length ? `after ${listed(before.map((s) => s.n))}` : "";
  if (step.status === "blocked") return after ? `blocked, ${after}` : "blocked";
  if (after) return after;
  if (step.status === "needs_me") return "needs you";
  const counted = step.done > 0 ? progress(step) : "";
  if (counted) return counted;
  return step.status === "in_flight" ? "being built" : "";
}

export function sentence(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}
