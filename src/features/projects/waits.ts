import type { Wait } from "@/api/projects";

import { dayWithYear } from "./map/words";

const WORDS: Record<string, string> = {
  merge: "Merge it",
  answer: "Answer it",
  hand: "By hand, nobody else can",
  plan: "Read the plan and say yes",
};

export function waitWords(wait: Pick<Wait, "kind" | "text" | "look">): string {
  if (wait.look?.includes("not_live")) return "It did not go live";
  return Object.prototype.hasOwnProperty.call(WORDS, wait.kind) ? WORDS[wait.kind] : (wait.text ?? "");
}

export const waitName = (wait: Wait) => wait.short ?? wait.title;

export const waitSince = (wait: Pick<Wait, "since">) => (wait.since ? `since ${dayWithYear(wait.since)}` : "");

export function splitWaits(all: readonly Wait[] = []) {
  const waits = all.filter((w) => w.kind !== "plan");
  const plans = all.filter((w) => w.kind === "plan");
  const since =
    waits.flatMap((w) => (w.since ? [w.since] : [])).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
  return { waits, plans, since };
}
