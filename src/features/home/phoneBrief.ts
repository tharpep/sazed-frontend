import type { CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";

import { buildBrief, type Ask, type Brief, type Waiting } from "./brief";

export type AskSheet = "answer" | "plan" | "approve" | "job" | "session";
export type StuckTarget = "job" | "plan" | "card";

export function askTotal(brief: Pick<Brief, "askCount">, confirmations: number, held: number): number {
  return brief.askCount + confirmations + held;
}

export function badgeCount(command: CommandSummary, confirmations: number, held: number): number {
  return askTotal(buildBrief(command, [], 0), confirmations, held);
}

export function shownAt(commandAskedAt: number | null, cardsAskedAt: number | null): number | null {
  return commandAskedAt === null || cardsAskedAt === null ? null : Math.min(commandAskedAt, cardsAskedAt);
}

export function countsLine(running: number, asks: number): string {
  return asks > 0 ? `${running} running · ${asks} asks you` : `${running} running`;
}

export function jobLine(job: WorkingJob): string {
  if (job.kind === "dispatch" && job.line) return job.line;
  return job.steps[0] ?? [job.repo, job.plan && `plan ${job.plan}`].filter(Boolean).join(" · ");
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function waitingLine(waiting: Waiting): string {
  return [
    waiting.readyToMerge.length > 0 && plural(waiting.readyToMerge.length, "pull request", "pull requests"),
    waiting.plansToApprove.length > 0 && plural(waiting.plansToApprove.length, "plan", "plans"),
    waiting.readyToStart > 0 && `${waiting.readyToStart} ready to start`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function confirmationsTitle(pending: number): string {
  return pending === 1 ? "1 confirmation waits in chat" : `${pending} confirmations wait in chat`;
}

export const ASK_NOTE: Record<AskSheet, string> = {
  answer: "Waits for your answer",
  plan: "Answered in its plan",
  approve: "Waits for your approval",
  job: "Waits for your approval",
  session: "Asked in a Claude Code session",
};

export function askSheet(ask: Ask): AskSheet {
  if (ask.reply === "session") return "session";
  if (ask.reply === "answer") return ask.card.kind === "dispatch" ? "plan" : "answer";
  if (ask.card.actions.some((a) => a.id === "approve")) return "approve";
  return ask.card.job_id ? "job" : "approve";
}

export function askBody(ask: Ask): string {
  if (ask.reply === "session") return ask.question || "A question is waiting in the terminal.";
  return ask.question ?? (ask.card.next || ASK_NOTE[askSheet(ask)]);
}

export function stuckTarget(card: Pick<NeedsCard, "job_id" | "kind">): StuckTarget {
  if (card.job_id) return "job";
  return card.kind === "dispatch" ? "plan" : "card";
}

export function failedWord(job: Pick<DoneJob, "status" | "repo">): string {
  return [job.status === "timed_out" ? "Timed out" : "Failed", job.repo].filter(Boolean).join(" · ");
}

export function prLink(card: Pick<NeedsCard, "pr_url" | "pr">): string | null {
  return card.pr_url ?? card.pr?.url ?? null;
}
