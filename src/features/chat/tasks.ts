import type { CommandSummary, NeedsCard, WorkingJob } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import { dispatchPlan, failed } from "@/features/home/NeedsYou";
import { clock, stepParts } from "@/features/home/steps";
import { ago } from "@/features/home/summary";
import type { Message } from "@/mock/data";

export type TaskTarget =
  | { kind: "job"; jobId: string }
  | { kind: "card"; card: Pick<ProjectCard, "id" | "job_id"> & { kind: string } }
  | { kind: "dispatch"; plan: string };

export interface TaskRow {
  key: string;
  title: string;
  line: string;
  meta: string;
  target: TaskTarget | null;
}

export interface TaskGroups {
  waiting: TaskRow[];
  running: TaskRow[];
  failed: TaskRow[];
}

/** A ConfirmCard the open conversation is still waiting on. */
export interface PendingApproval {
  key: string;
  props: Record<string, unknown>;
}

const NO_GROUPS: TaskGroups = { waiting: [], running: [], failed: [] };

function needsTarget(card: NeedsCard): TaskTarget {
  if (card.job_id) return { kind: "job", jobId: card.job_id };
  const plan = dispatchPlan(card);
  return plan ? { kind: "dispatch", plan } : { kind: "card", card };
}

function needsRow(card: NeedsCard, now: Date): TaskRow {
  return {
    key: card.id,
    title: card.title,
    line: card.question ?? (card.next || "Waiting on you"),
    meta: ago(card.updated_at, now),
    target: needsTarget(card),
  };
}

function planRow(card: ProjectCard, now: Date): TaskRow {
  return {
    key: `plan:${card.id}`,
    title: `Approve the plan: ${card.title}`,
    line: "Approving does not start it.",
    meta: ago(card.updated_at, now),
    target: { kind: "card", card },
  };
}

function runningLine(job: WorkingJob): string {
  if (job.status === "queued") return "Waiting to start";
  const last = job.steps[job.steps.length - 1];
  if (last) return stepParts(last).detail;
  return job.line || "Starting";
}

function runningRow(job: WorkingJob): TaskRow {
  return {
    key: job.job_id ?? `${job.plan}:${job.task}`,
    title: job.title,
    line: runningLine(job),
    meta: job.status === "queued" ? "queued" : clock(job.elapsed_s),
    target: job.job_id ? { kind: "job", jobId: job.job_id } : job.plan ? { kind: "dispatch", plan: job.plan } : null,
  };
}

/** The rail's three groups from the board's command view: what waits on Pryce, what runs, and what
 * failed among the failed cards and the command's newest finished jobs (Sazed sends five). A failed
 * card that waits on him counts once, as failed. */
export function taskGroups(command: CommandSummary | null, now = new Date()): TaskGroups {
  if (!command) return NO_GROUPS;
  const failedCards = command.needs.filter(failed);
  const failedJobs = new Set(failedCards.map((c) => c.job_id).filter(Boolean));
  const failedDone = command.done.latest.filter(
    (j) => (j.status === "failed" || j.status === "timed_out") && !failedJobs.has(j.job_id)
  );
  return {
    waiting: [
      ...command.needs.filter((c) => !failed(c)).map((c) => needsRow(c, now)),
      ...(command.plans_to_approve ?? []).map((c) => planRow(c, now)),
    ],
    running: command.working.map(runningRow),
    failed: [
      ...failedCards.map((c) => needsRow(c, now)),
      ...failedDone.map((j) => ({
        key: `done:${j.job_id}`,
        title: j.title,
        line: j.status === "timed_out" ? "Timed out" : "Failed",
        meta: ago(j.finished_at, now),
        target: { kind: "job", jobId: j.job_id } as const,
      })),
    ],
  };
}

/** The approval the open conversation ends on, unless it was answered or has expired. Answering
 * sends a message, so an answered card is never in the last message. */
export function pendingApproval(messages: Message[], now = Date.now()): PendingApproval | null {
  const at = messages.length - 1;
  const last = messages[at];
  if (!last || last.role !== "assistant") return null;
  const blocks = last.blocks ?? [];
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i];
    if (block.type !== "ui" || block.component !== "ConfirmCard") continue;
    const expires = block.props.expires_at;
    if (typeof expires === "string" && Date.parse(expires) <= now) return null;
    return { key: `${at}:${i}`, props: block.props };
  }
  return null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The phone's Tasks button: how many tasks, and how many wait on Pryce. */
export function tasksLabel(groups: TaskGroups, approvals: number): string {
  const waiting = groups.waiting.length + approvals;
  const total = waiting + groups.running.length + groups.failed.length;
  if (total === 0) return "No tasks";
  const tasks = plural(total, "task", "tasks");
  return waiting > 0 ? `${tasks}, ${plural(waiting, "needs", "need")} you` : tasks;
}
