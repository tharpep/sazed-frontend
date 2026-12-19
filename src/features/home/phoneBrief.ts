import type { CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";
import type { Session } from "@/api/sessions";

import { buildBrief, type Ask, type Brief, type Waiting } from "./brief";
import { orderSessions } from "./sessions";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const BOARD_KEEPS_DONE_MS = 14 * DAY_MS;

export const ASKS_SHOWN = 2;

export type AskSheet = "answer" | "plan" | "approve" | "job" | "session";
export type StuckTarget = "job" | "plan" | "card";

export function askTotal(brief: Pick<Brief, "askCount">, confirmations: number, held: number): number {
  return brief.askCount + confirmations + held;
}

export function nothingNew(brief: Brief | null, confirmations: number, held: number, unreviewed: number): boolean {
  return (
    brief !== null &&
    askTotal(brief, confirmations, held) === 0 &&
    stuckCount(brief) === 0 &&
    brief.shipped.length === 0 &&
    brief.waitingCount === 0 &&
    unreviewed === 0
  );
}

export function badgeCount(command: CommandSummary, confirmations: number, held: number): number {
  return askTotal(buildBrief(command, [], 0), confirmations, held);
}

export function shownAt(commandAskedAt: number | null, cardsAskedAt: number | null): number | null {
  return commandAskedAt === null || cardsAskedAt === null ? null : Math.min(commandAskedAt, cardsAskedAt);
}

export function steadySessions(sessions: readonly Session[]): Session[] {
  const started = [...sessions].sort(
    (a, b) => b.started_at.localeCompare(a.started_at) || a.session_id.localeCompare(b.session_id)
  );
  return orderSessions(started);
}

export function countsLine(running: number, asks: number): string {
  return asks > 0 ? `${running} running · ${asks} asks you` : `${running} running`;
}

export function jobLine(job: WorkingJob): string {
  if (job.kind === "dispatch" && job.line) return job.line;
  return job.steps[0] ?? [job.repo, job.plan && `plan ${job.plan}`].filter(Boolean).join(" · ");
}

export function agoWords(ms: number): string {
  if (ms < MINUTE_MS) return "just now";
  if (ms < HOUR_MS) return `${Math.floor(ms / MINUTE_MS)}m ago`;
  if (ms < 2 * DAY_MS) return `${Math.floor(ms / HOUR_MS)}h ago`;
  return `${Math.floor(ms / DAY_MS)}d ago`;
}

export function sinceNote(sinceEpochMs: number, marked: boolean, nowEpochMs: number): string {
  return marked ? agoWords(nowEpochMs - sinceEpochMs) : "in the last 24 hours";
}

export function nothingNewLine(sinceEpochMs: number, marked: boolean, nowEpochMs: number): string {
  return marked
    ? `Nothing new since you looked ${agoWords(nowEpochMs - sinceEpochMs)}.`
    : "Nothing new in the last 24 hours.";
}

const beyondBoard = (sinceEpochMs: number, nowEpochMs: number) => nowEpochMs - sinceEpochMs > BOARD_KEEPS_DONE_MS;

export function shippedTitle(count: number, sinceEpochMs: number, nowEpochMs: number): string {
  return beyondBoard(sinceEpochMs, nowEpochMs) ? `${count} shipped in the last 14 days` : `${count} shipped`;
}

export function shippedHead(sinceEpochMs: number, nowEpochMs: number): string {
  return beyondBoard(sinceEpochMs, nowEpochMs) ? "Shipped in the last 14 days" : "Shipped";
}

export function stuckCount(brief: Pick<Brief, "stuck" | "failedWithoutCard">): number {
  return brief.stuck.length + brief.failedWithoutCard.length;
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

export function foldAsks<T>(asks: readonly T[], open: boolean, shown = ASKS_SHOWN): { rows: T[]; hidden: number } {
  if (open || asks.length <= shown) return { rows: [...asks], hidden: 0 };
  return { rows: asks.slice(0, shown), hidden: asks.length - shown };
}
