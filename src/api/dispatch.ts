import { apiFetch } from "./client";
import type { JobStatus, RunState } from "./jobs";

/** The integration word dispatch wrote; Sazed maps it to a run state in one place. */
export type DispatchPhase =
  | "running"
  | "done"
  | "waiting"
  | "failed"
  | "landed"
  | "conflict"
  | "blocked"
  | "cleaned"
  | "timed_out";

export interface DispatchRow {
  plan: string;
  task: string;
  ts: number;
  state: RunState;
  phase: DispatchPhase;
  line: string;
  ref: string | null;
  cost_usd: number | null;
  session: string | null;
  meta: unknown;
  received_at: string;
}

export interface DispatchPlanSummary {
  plan: string;
  repo: string;
  base: string;
  host: string;
  updated_at: string;
  tasks_total: number;
  /** Tasks per run state, and per phase; a task with no rows yet counts as planned in both. */
  states: Record<string, number>;
  phases: Record<string, number>;
  project?: string | null;
  board_plan?: string | null;
  job_id?: string | null;
  job_status?: JobStatus | null;
  job_created_at?: string | null;
  pr_url?: string | null;
  pr_number?: number | null;
  pr_head_sha?: string | null;
  exported_at?: string | null;
}

export interface DispatchStep {
  ts: number;
  seq: number;
  kind: "tool" | "result" | "text";
  tool: string | null;
  text: string;
  error: boolean;
  received_at: string;
}

export interface DispatchTask {
  id: string;
  goal: string;
  owns: string[];
  depends_on: string[];
  profile: string;
  model: string;
  latest: DispatchRow | null;
  rows: DispatchRow[];
  steps?: DispatchStep[];
  tools?: number;
}

export interface DispatchPlan extends DispatchPlanSummary {
  now?: string;
  tasks: DispatchTask[];
}

// The dispatch_status card's view of a plan. State and phase are plain strings, so a new word from
// dispatch draws as text instead of failing the card; the raw plan detail fits the same shape.

/** One task as the card carries it: latest is the current run's newest row, null before it starts. */
export interface DispatchCardTask extends Pick<DispatchTask, "id" | "goal" | "depends_on"> {
  latest?: { state: string; phase: string; line: string; received_at?: string | null } | null;
  question?: string | null;
  step?: string | null;
  tools?: number | null;
  elapsed_s?: number | null;
}

/** The dispatch_status tool's trimmed plan: what the Dispatch run card draws. */
export interface DispatchRunView extends Pick<DispatchPlanSummary, "plan" | "repo" | "tasks_total"> {
  updated_at?: string | null;
  now?: string | null;
  last_heard_at?: string | null;
  tasks: DispatchCardTask[];
  open_url?: string | null;
}

export function listDispatchPlans(): Promise<DispatchPlanSummary[]> {
  return apiFetch("/dispatch/plans") as Promise<DispatchPlanSummary[]>;
}

export function getDispatchPlan(plan: string): Promise<DispatchPlan> {
  return apiFetch(`/dispatch/plans/${encodeURIComponent(plan)}`) as Promise<DispatchPlan>;
}
