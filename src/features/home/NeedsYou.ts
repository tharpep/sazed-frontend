import type { NeedsCard } from "@/api/command";

export function failed(card: NeedsCard): boolean {
  if (card.kind === "dispatch") return !card.question;
  return card.job_status === "failed" || card.job_status === "timed_out" || card.ci_state === "failure";
}

const DISPATCH_ID = /^dispatch:([^:]+):/;

export function dispatchPlan(card: NeedsCard): string | null {
  return card.kind === "dispatch" ? (DISPATCH_ID.exec(card.id)?.[1] ?? null) : null;
}

export function readyText(count: number | undefined): string | null {
  if (!count) return null;
  return count === 1 ? "Ready to start: 1 card with an approved plan." : `Ready to start: ${count} cards with approved plans.`;
}
