import { apiFetch } from "./client";

// --- Types (mirror sazed app/jobs + routers/jobs.py) ---

export type JobStatus =
  | "queued"
  | "needs_approval"
  | "needs_input"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "timed_out"
  /** A change job stopped by its timeout, tool cap or a worker restart; its work is on a draft PR. */
  | "paused";

/** Every run row's state, jobs and dispatch tasks alike (migration 017); only dispatch skips. */
export type RunState = JobStatus | "skipped";

export type JobKind = "research" | "second_opinion" | "code_task" | "dispatch";

export interface JobSummary {
  id: string;
  kind: JobKind;
  agent: "agy" | "claude";
  model: string;
  profile: string;
  title: string;
  status: JobStatus;
  requested_by: string;
  parent_id: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  result_preview: string | null;
  error: string | null;
}

export interface JobEvent {
  at: string;
  event: Record<string, unknown>;
}

export interface TimelineStep {
  at: string;
  text: string;
}

export interface JobDetail extends Omit<JobSummary, "result_preview"> {
  prompt: string;
  params: Record<string, unknown>;
  result: string | null;
  meta: {
    tool_calls?: number;
    tools_used?: string[];
    duration_seconds?: number;
    usage?: Record<string, number>;
    changed_files?: string[];
    pr_url?: string;
    pr_number?: number;
    pr_error?: string;
    pr_updated?: boolean;
    pr_draft?: boolean;
    pause_reason?: "timed_out" | "tool_cap" | "shutdown";
    ci_state?: "success" | "failure" | "fixing" | "no_ci" | "closed" | "merged";
    ci_fix_job?: string;
    lint_found?: number;
    question?: string;
    cost_usd?: number;
    tasks?: Record<string, string>;
  };
  events?: JobEvent[];
  /** When the worker last reported in for this job; only GET /jobs/{id} returns it. */
  heartbeat_at?: string | null;
  /** Set while the job is waiting on Pryce (status needs_input). */
  question?: string | null;
  choices?: string[];
  timeline?: TimelineStep[];
}

export async function listJobs(): Promise<JobSummary[]> {
  const data = (await apiFetch("/jobs?limit=50")) as { jobs: JobSummary[] };
  return data.jobs;
}

/** Jobs waiting on Pryce: an approval to start, or an answer to a question. */
export async function listWaitingJobs(): Promise<JobSummary[]> {
  const [approval, input] = await Promise.all(
    (["needs_approval", "needs_input"] as const).map(
      (status) => apiFetch(`/jobs?status=${status}`) as Promise<{ jobs: JobSummary[] }>
    )
  );
  return [...approval.jobs, ...input.jobs].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Without events the reply is a few hundred bytes, for callers that only need status fields. */
export async function getJob(id: string, events = true): Promise<JobDetail> {
  return apiFetch(`/jobs/${encodeURIComponent(id)}${events ? "" : "?events=false"}`) as Promise<JobDetail>;
}

export async function startResearch(
  question: string,
  depth: "quick" | "deep",
  saveToKb: boolean,
  model?: string
): Promise<JobDetail> {
  return apiFetch("/jobs/research", {
    method: "POST",
    body: JSON.stringify({ question, depth, save_to_kb: saveToKb, model }),
  }) as Promise<JobDetail>;
}

export async function startSecondOpinion(subject: string): Promise<JobDetail> {
  return apiFetch("/jobs/second-opinion", {
    method: "POST",
    body: JSON.stringify({ subject }),
  }) as Promise<JobDetail>;
}

export async function cancelJob(id: string): Promise<JobDetail> {
  return apiFetch(`/jobs/${encodeURIComponent(id)}/cancel`, { method: "POST" }) as Promise<JobDetail>;
}

export const ACTIVE_STATUSES: JobStatus[] = ["queued", "running", "needs_approval", "needs_input"];

/** Jobs that can take a follow-up: finished, waiting on an answer, or stopped (to redirect). */
export const CONTINUABLE_STATUSES: JobStatus[] = ["succeeded", "needs_input", "cancelled", "timed_out", "paused"];

export async function startCodeTask(
  repo: string,
  instruction: string,
  mode: "review" | "change",
  by: Partial<Pick<JobDetail, "agent" | "model">> = {}
): Promise<JobDetail> {
  return apiFetch("/jobs/code-task", {
    method: "POST",
    body: JSON.stringify({ repo, instruction, mode, ...by }),
  }) as Promise<JobDetail>;
}

export async function approveJob(id: string): Promise<JobDetail> {
  return apiFetch(`/jobs/${encodeURIComponent(id)}/approve`, { method: "POST" }) as Promise<JobDetail>;
}

/** Carry on with a paused job where it stopped; it queues without approval. */
export async function resumeJob(id: string): Promise<JobDetail> {
  return apiFetch(`/jobs/${encodeURIComponent(id)}/resume`, { method: "POST" }) as Promise<JobDetail>;
}

export async function continueJob(id: string, instruction: string): Promise<JobDetail> {
  return apiFetch(`/jobs/${encodeURIComponent(id)}/continue`, {
    method: "POST",
    body: JSON.stringify({ instruction }),
  }) as Promise<JobDetail>;
}
