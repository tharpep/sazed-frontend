import type { LiveNeed, LivePayload } from "@/api/live";
import type { WaitKind } from "@/api/projects";

import { plural } from "./format";

const ACTS: readonly string[] = ["merge", "hand", "answer", "say", "plan"];

export const shownNeeds = (payload: LivePayload) =>
  payload.needs_you.filter((need) => need.kind !== "question" || payload.degraded.includes("open_sessions"));

export function actReader(needs: readonly LiveNeed[]): (need: LiveNeed) => WaitKind | null {
  const acted = needs.some((n) => n.act);
  return (need) => {
    if (need.act && ACTS.includes(need.act)) return need.act;
    if (need.kind === "plan") return "plan";
    if (need.kind !== "card") return null;
    return acted || need.blocking ? "answer" : "merge";
  };
}

export interface ActCount {
  act: WaitKind;
  label: string;
  rows: LiveNeed[];
}

type Words = [WaitKind, (n: number) => string];

const ACT_WORDS: Words[] = [
  ["merge", (n) => `${n} to merge`],
  ["hand", (n) => `${n} by hand`],
  ["answer", (n) => `${n} to answer`],
  ["say", (n) => `${n} to say`],
  ["plan", (n) => `${plural(n, "plan", "plans")} to read`],
];

const UNACTED_WORDS: Words[] = [
  ["plan", (n) => `${plural(n, "plan", "plans")} to approve`],
  ["merge", (n) => `${n} ready to merge`],
];

export function actCounts(needs: readonly LiveNeed[]): ActCount[] {
  const read = actReader(needs);
  const waiting = needs.filter((n) => !n.blocking);
  const words = needs.some((n) => n.act) ? ACT_WORDS : UNACTED_WORDS;
  return words.flatMap(([act, label]) => {
    const rows = waiting.filter((n) => read(n) === act);
    return rows.length ? [{ act, label: label(rows.length), rows }] : [];
  });
}
