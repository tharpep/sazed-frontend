import type { Automation, AutomationRun } from "@/api/automations";
import type { DoneJob, NeedsYouItem, WorkingJob } from "@/api/command";
import type { JobSummary } from "@/api/jobs";
import type { PlanSummary } from "@/api/plans";
import type { Project, Workstream } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { DISPATCH_STALE_AFTER_S, JOB_STALE_AFTER_S } from "@/features/home/heard";

export const START_MS = Date.now();
const iso = (agoS: number) => new Date(START_MS - agoS * 1000).toISOString();

export const PULSE_BUCKETS = 12;
export const BUCKET_S = 25;
export const PULSE_CAP = 8;

export const SESSIONS_ENDPOINT_SILENT_AFTER_S = 900;

export const QUIET_AFTER_S = {
  session: SESSIONS_ENDPOINT_SILENT_AFTER_S,
  job: JOB_STALE_AFTER_S,
  dispatch: DISPATCH_STALE_AFTER_S,
} as const;

export type GetSessionsRow = Pick<
  Session,
  "session_id" | "repo" | "branch" | "state" | "doing" | "question" | "last_heard_at" | "started_at"
> & { card: Pick<NonNullable<Session["card"]>, "id" | "title"> | null };

export interface GetSessionStepEvent {
  ts: number;
  kind: string;
}

export type GetCommandWorkingRow = Pick<WorkingJob, "kind" | "title" | "status" | "plan" | "task" | "steps" | "elapsed_s" | "heartbeat_at">;

export type GetJobsApprovalRow = Pick<JobSummary, "id" | "title" | "status" | "created_at">;

export type GetCommandNeedsRow = Pick<NeedsYouItem, "id" | "title" | "kind" | "updated_at">;

export interface GetAutomationsRow {
  automation: Pick<Automation, "id" | "name">;
  run: Pick<AutomationRun, "id" | "status" | "started_at" | "triggered_by">;
}

export type GetBoardProjectsRow = Pick<Project, "slug" | "title" | "tier"> & {
  step: Pick<Workstream, "position" | "status" | "progress"> | null;
};

export type GetPlansRow = Pick<PlanSummary, "id" | "title" | "last_saved_at">;

export type UnitSource =
  | { kind: "session"; row: GetSessionsRow }
  | { kind: "job"; row: GetCommandWorkingRow }
  | { kind: "dispatch"; row: GetCommandWorkingRow }
  | { kind: "automation"; row: GetAutomationsRow };

const session = (
  id: string,
  repo: string,
  branch: string,
  card: GetSessionsRow["card"],
  doing: string,
  startedAgoS: number,
  lastHeardAgoS: number
): UnitSource => ({
  kind: "session",
  row: {
    session_id: id,
    repo,
    branch,
    state: "running",
    doing,
    question: null,
    started_at: iso(startedAgoS),
    last_heard_at: iso(lastHeardAgoS),
    card,
  },
});

export const SESSIONS: UnitSource[] = [
  session("s-4f2a", "sazed", "feature/79b9a354-plan-map-s4", { id: "79b9a354", title: "Design maps S4: plan map over MCP" }, "editing plan_map.py", 42 * 60, 3),
  session("s-91c0", "sazed", "feature/79b9a354-plan-carries-map", { id: "79b9a354", title: "Design maps S2: plan carries its map" }, "running tests", 38 * 60, 22 * 60),
];

export const ASKING: GetSessionsRow = {
  session_id: "s-c7d3",
  repo: "sazed-worker",
  branch: "feature/b1e4d2aa-sandbox-slice-1",
  state: "running",
  doing: null,
  question: { text: "Sandbox slice 1 wants a command approved", agent_id: null, asked_at: iso(3 * 60) },
  started_at: iso(51 * 60),
  last_heard_at: iso(3 * 60),
  card: { id: "b1e4d2aa", title: "Sandbox slice 1" },
};

export const PAUSED_SESSIONS: GetSessionsRow[] = [
  { ...ASKING, session_id: "s-0a19", question: null, state: "idle", branch: "feature/fd9825bf-work-page-mockups", card: null, last_heard_at: iso(11 * 60) },
  { ...ASKING, session_id: "s-7be2", question: null, state: "idle", branch: "feature/c41d0e77-undo-toast", card: null, last_heard_at: iso(26 * 60) },
];

const work = (kind: GetCommandWorkingRow["kind"], title: string, status: GetCommandWorkingRow["status"], step: string, elapsedS: number, extra: Partial<GetCommandWorkingRow> = {}): GetCommandWorkingRow => ({
  kind,
  title,
  status,
  steps: [step],
  elapsed_s: elapsedS,
  heartbeat_at: null,
  ...extra,
});

export const JOBS: UnitSource[] = [
  { kind: "job", row: work("job", "Research: sandbox options", "running", "reading three write-ups", 18 * 60) },
];

export const DISPATCH: UnitSource[] = [
  { kind: "dispatch", row: work("dispatch", "p31 Design maps", "running", "task 3: render the map", 14 * 60, { plan: "p31", task: "t3", heartbeat_at: iso(4) }) },
];

export const AUTOMATIONS: UnitSource[] = [
  {
    kind: "automation",
    row: {
      automation: { id: "a-vault", name: "Nightly vault filing" },
      run: { id: "r-1", status: "running", started_at: iso(6 * 60), triggered_by: "schedule" },
    },
  },
];

export const SOURCES: UnitSource[] = [...SESSIONS, ...DISPATCH, ...JOBS, ...AUTOMATIONS];

export const sourceId = (s: UnitSource) =>
  s.kind === "session" ? s.row.session_id : s.kind === "automation" ? s.row.automation.id : `${s.kind}-${s.row.plan ?? s.row.title}`;

export type BlockingKind = "question" | "approval" | "held";

export interface Blocking {
  id: string;
  kind: BlockingKind;
  text: string;
  source: string;
  waitedS: number;
}

const APPROVAL: GetJobsApprovalRow = { id: "j-35", title: "Review job: knowledge-base#35", status: "needs_approval", created_at: iso(9 * 60) };
const HELD: GetCommandNeedsRow = { id: "n-212", title: "Merge of api-gateway#212 is held", kind: "held_action", updated_at: iso(14 * 60) };

const secondsSince = (stamp: string, nowMs: number) => Math.max(0, Math.round((nowMs - Date.parse(stamp)) / 1000));

export function blockingItems(nowMs: number): Blocking[] {
  const asked = ASKING.question;
  return [
    asked && { id: ASKING.session_id, kind: "question" as const, text: asked.text, source: "Claude session", waitedS: secondsSince(asked.asked_at, nowMs) },
    { id: APPROVAL.id, kind: "approval" as const, text: `${APPROVAL.title} awaits approval`, source: "Worker job", waitedS: secondsSince(APPROVAL.created_at, nowMs) },
    HELD.updated_at ? { id: HELD.id, kind: "held" as const, text: HELD.title, source: "Held action", waitedS: secondsSince(HELD.updated_at, nowMs) } : null,
  ]
    .filter((b): b is Blocking => Boolean(b))
    .sort((a, b) => b.waitedS - a.waitedS);
}

export interface GuessedNotBlocking {
  plans: number;
  readyToMerge: number;
  confirmations: number;
}

export const GUESSED_NOT_BLOCKING: GuessedNotBlocking = { plans: 2, readyToMerge: 1, confirmations: 1 };

export type NeedsMode = "none" | "quiet" | "blocking" | "both" | "three";

export const NEEDS_MODES: NeedsMode[] = ["none", "quiet", "blocking", "both", "three"];

export function needsFor(mode: NeedsMode, nowMs: number): { blocking: Blocking[]; notBlocking: GuessedNotBlocking | null } {
  const all = blockingItems(nowMs);
  const blocking = mode === "blocking" || mode === "both" ? all.slice(-1) : mode === "three" ? all : [];
  const quiet = mode === "quiet" || mode === "both" || mode === "three";
  return { blocking, notBlocking: quiet ? GUESSED_NOT_BLOCKING : null };
}

export const DONE: { succeeded: number; failed: number; latest: DoneJob[] } = {
  succeeded: 7,
  failed: 2,
  latest: [
    { job_id: "j-41", title: "Review job: api-gateway#212", status: "succeeded", repo: "api-gateway", finished_at: iso(12 * 60) },
    { job_id: "j-40", title: "Dispatch p31: task 2, map data", status: "failed", repo: "sazed", finished_at: iso(31 * 60) },
    { job_id: "j-39", title: "Research: map layout prior art", status: "succeeded", repo: null, finished_at: iso(58 * 60) },
    { job_id: "j-38", title: "Second opinion: board panel", status: "succeeded", repo: "sazed-frontend", finished_at: iso(80 * 60) },
    { job_id: "j-37", title: "Code task: undo toast", status: "timed_out", repo: "sazed-frontend", finished_at: iso(120 * 60) },
  ],
};

export const RECENT_SHOWN = 4;

const step = (position: number, status: Workstream["status"], done: number, total: number, needsMe = 0): GetBoardProjectsRow["step"] => ({
  position,
  status,
  progress: { done, total, in_flight: status === "in_flight" ? 1 : 0, needs_me: needsMe, next: 0 },
});

const project = (slug: string, title: string, tier: GetBoardProjectsRow["tier"], current: GetBoardProjectsRow["step"]): GetBoardProjectsRow => ({ slug, title, tier, step: current });

export const PROJECTS: GetBoardProjectsRow[] = [
  project("the-board", "The board", "active", step(7, "in_flight", 11, 26)),
  project("agent-stack", "Agent stack", "active", step(7, "in_flight", 4, 9, 1)),
  project("sazed-chat", "Sazed chat", "active", step(3, "next", 0, 12)),
  project("vault", "Vault", "active", step(3, "in_flight", 3, 5)),
  project("chat-engine", "Chat engine", "active", step(6, "next", 2, 8)),
  project("home-watch", "Home watch", "active", null),
  project("knowledge-base", "Knowledge base", "parked", step(5, "next", 1, 6)),
  project("display", "Display", "parked", step(4, "next", 0, 4)),
  project("journal", "Journal", "parked", step(3, "next", 1, 3)),
  project("finance", "Finance", "parked", step(2, "next", 0, 5)),
  project("desktop-app", "Desktop app", "parked", step(2, "next", 0, 6)),
];

export type ProjectState = "needs_you" | "running" | "ready" | "none";

export function projectState(p: GetBoardProjectsRow): ProjectState {
  if (!p.step) return "none";
  if (p.step.progress.needs_me > 0) return "needs_you";
  return p.step.status === "in_flight" ? "running" : "ready";
}

const STATE_ORDER: Record<ProjectState, number> = { needs_you: 0, running: 1, ready: 2, none: 3 };

export const activeProjects = () => PROJECTS.filter((p) => p.tier !== "parked").sort((a, b) => STATE_ORDER[projectState(a)] - STATE_ORDER[projectState(b)]);
export const parkedProjects = () => PROJECTS.filter((p) => p.tier === "parked");

export const PLANS: GetPlansRow[] = [
  { id: "p31", title: "p31 Design maps", last_saved_at: iso(2 * 86400) },
  { id: "p32", title: "p32 Undo", last_saved_at: iso(5 * 86400) },
  { id: "p26", title: "p26 Home watch", last_saved_at: iso(6 * 86400) },
];

export interface Unit {
  id: string;
  kind: UnitSource["kind"];
  title: string;
  source: string;
  step: string;
  elapsedS: number;
  quietS: number | null;
  counts: number[] | null;
}

const SOURCE_WORD: Record<UnitSource["kind"], string> = { session: "Claude session", job: "Worker job", dispatch: "Dispatch", automation: "Automation" };

export function toUnit(source: UnitSource, nowMs: number, counts: number[] | null, silentS: number | null): Unit {
  const base = { id: sourceId(source), kind: source.kind, source: SOURCE_WORD[source.kind], counts };
  if (source.kind === "automation") {
    const { row } = source;
    return {
      ...base,
      title: row.automation.name,
      step: row.run.triggered_by === "schedule" ? "scheduled run" : "manual run",
      elapsedS: secondsSince(row.run.started_at, nowMs),
      quietS: null,
    };
  }
  const quiet = silentS !== null && silentS > QUIET_AFTER_S[source.kind] ? silentS : null;
  if (source.kind === "session") {
    const { row } = source;
    return {
      ...base,
      title: row.card?.title ?? row.branch ?? row.session_id,
      step: row.doing ?? "working",
      elapsedS: secondsSince(row.started_at, nowMs),
      quietS: quiet,
    };
  }
  const { row } = source;
  return {
    ...base,
    title: row.title,
    step: row.status === "queued" ? "queued" : (row.steps[row.steps.length - 1] ?? "running"),
    elapsedS: row.elapsed_s + Math.round((nowMs - START_MS) / 1000),
    quietS: quiet,
  };
}

export function pulse(events: GetSessionStepEvent[], nowS: number): number[] {
  const counts = Array<number>(PULSE_BUCKETS).fill(0);
  const current = Math.floor(nowS / BUCKET_S);
  for (const e of events) {
    const back = current - Math.floor(e.ts / BUCKET_S);
    if (back < 0 || back >= PULSE_BUCKETS) continue;
    counts[PULSE_BUCKETS - 1 - back] += 1;
  }
  return counts;
}

export function span(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m < 1) return `${seconds}s`;
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

export function agoText(stamp: string, nowMs: number): string {
  const s = secondsSince(stamp, nowMs);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
