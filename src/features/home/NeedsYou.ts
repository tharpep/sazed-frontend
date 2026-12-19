import type { NeedsCard } from "@/api/command";

export function failed(card: NeedsCard): boolean {
  if (card.kind === "dispatch") return !card.question;
  return card.job_status === "failed" || card.job_status === "timed_out" || card.ci_state === "failure";
}

const DISPATCH_ID = /^dispatch:([^:]+):/;

export function dispatchPlan(card: NeedsCard): string | null {
  return card.kind === "dispatch" ? (DISPATCH_ID.exec(card.id)?.[1] ?? null) : null;
}
