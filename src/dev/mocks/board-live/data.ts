import type { Automation, AutomationRun } from "@/api/automations";
import type { JobSummary } from "@/api/jobs";
import type { Project, Workstream } from "@/api/projects";
import type { Session } from "@/api/sessions";

export const START_MS = Date.now();
const iso = (agoS: number) => new Date(START_MS - agoS * 1000).toISOString();

export const PULSE_BUCKETS = 12;
export const BUCKET_S = 25;
/** The event count that fills a pulse bar. */
export const PULSE_CAP = 8;
/** How long a unit may stay silent before the panel calls it quiet. A guess: sessions carry silent_after_s, jobs and automations carry none. */
export const QUIET_AFTER_S = 15 * 60;

/** A row of GET /sessions (Session in api/sessions.ts), the fields the panel reads. */
export type SessionRow = Pick<
  Session,
  "session_id" | "repo" | "branch" | "state" | "doing" | "question" | "last_heard_at" | "started_at"
> & { card: Pick<NonNullable<Session["card"]>, "id" | "title"> | null };

/** One hook event of a session: GET /sessions/{id} gives them as agents[].steps with ts (unix seconds) and kind. The pulse buckets ts. */
export interface ActivityEvent {
  ts: number;
  kind: string;
}

/** A worker job from GET /jobs (JobSummary in api/jobs.ts). */
export type JobRow = Pick<JobSummary, "id" | "kind" | "title" | "status" | "created_at" | "started_at">;

/** An automation from GET /automations with its newest run from GET /automations/{id}/runs. `doing` is a guess: runs report no step text. */
export interface AutomationRow {
  automation: Pick<Automation, "id" | "name">;
  run: Pick<AutomationRun, "id" | "status" | "started_at">;
  doing: string;
}

/** A project from GET /board/projects (Project in api/projects.ts) with its current step's progress from the workstreams list. */
export type ProjectRow = Pick<Project, "slug" | "title" | "steps_done" | "steps_total" | "last_activity_at"> & {
  step: Pick<Workstream, "position" | "status" | "progress"> | null;
};

/** A map thumbnail. No endpoint yet: the plan's map arrives with Design maps S4 (plan_map over MCP). */
export interface MapRow {
  id: "system" | "agent-stack" | "board-plan";
  title: string;
  updatedAgoD: number;
}

export type UnitSource =
  | { kind: "session"; row: SessionRow }
  | { kind: "job"; row: JobRow }
  | { kind: "automation"; row: AutomationRow };

const session = (
  id: string,
  repo: string,
  branch: string,
  card: SessionRow["card"],
  doing: string,
  startedAgoS: number,
  question: SessionRow["question"] = null
): UnitSource => ({
  kind: "session",
  row: {
    session_id: id,
    repo,
    branch,
    state: "running",
    doing,
    question,
    started_at: iso(startedAgoS),
    last_heard_at: iso(3),
    card,
  },
});

export const SESSIONS: UnitSource[] = [
  session(
    "s-4f2a",
    "sazed",
    "feature/79b9a354-plan-map-s4",
    { id: "79b9a354", title: "Design maps S4: plan map over MCP" },
    "editing plan_map.py",
    42 * 60
  ),
  session(
    "s-91c0",
    "sazed",
    "feature/79b9a354-plan-carries-map",
    { id: "79b9a354", title: "Design maps S2: plan carries its map" },
    "running tests",
    38 * 60
  ),
];

/** A session holding an open question. It shows in the needs-you strip and not in Running now. */
export const ASKING: SessionRow = {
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

export const JOBS: UnitSource[] = [
  {
    kind: "job",
    row: {
      id: "j-35",
      kind: "second_opinion",
      title: "Review job: knowledge-base#35",
      status: "needs_approval",
      created_at: iso(64 * 60),
      started_at: null,
    },
  },
];

export const AUTOMATIONS: UnitSource[] = [
  {
    kind: "automation",
    row: {
      automation: { id: "a-vault", name: "Nightly vault filing" },
      run: { id: "r-1", status: "running", started_at: iso(6 * 60) },
      doing: "14 of 22 notes",
    },
  },
  {
    kind: "automation",
    row: {
      automation: { id: "a-backup", name: "Homelab backup check" },
      run: { id: "r-2", status: "running", started_at: iso(31 * 60) },
      doing: "checking snapshots",
    },
  },
];

export const SOURCES: UnitSource[] = [...SESSIONS, ...JOBS, AUTOMATIONS[0], AUTOMATIONS[1]];

export const sourceId = (s: UnitSource) => (s.kind === "session" ? s.row.session_id : s.kind === "job" ? s.row.id : s.row.automation.id);

const step = (position: number, status: Workstream["status"], done: number, total: number): ProjectRow["step"] => ({
  position,
  status,
  progress: { done, total, in_flight: status === "in_flight" ? 1 : 0, needs_me: 0, next: 0 },
});

const project = (slug: string, title: string, stepsDone: number, stepsTotal: number, activeAgoD: number, current: ProjectRow["step"]): ProjectRow => ({
  slug,
  title,
  steps_done: stepsDone,
  steps_total: stepsTotal,
  last_activity_at: iso(activeAgoD * 86400),
  step: current,
});

export const PROJECTS: ProjectRow[] = [
  project("the-board", "The board", 6, 11, 0, step(7, "in_flight", 11, 26)),
  project("agent-stack", "Agent stack", 6, 9, 0, step(7, "in_flight", 4, 9)),
  project("sazed-chat", "Sazed chat", 2, 6, 1, step(3, "next", 0, 12)),
  project("vault", "Vault", 2, 5, 0, step(3, "in_flight", 3, 5)),
  project("chat-engine", "Chat engine", 5, 7, 12, step(6, "next", 2, 8)),
  project("knowledge-base", "Knowledge base", 4, 6, 9, step(5, "next", 1, 6)),
  project("display", "Display", 3, 5, 16, step(4, "next", 0, 4)),
  project("journal", "Journal", 2, 4, 21, step(3, "next", 1, 3)),
  project("finance", "Finance", 1, 6, 30, step(2, "next", 0, 5)),
  project("desktop-app", "Desktop app", 1, 5, 34, step(2, "next", 0, 6)),
];

/** A project is quiet after this many days without activity. A guess: the board has no such field. */
export const QUIET_AFTER_D = 7;

export const MAPS: MapRow[] = [
  { id: "system", title: "System", updatedAgoD: 2 },
  { id: "agent-stack", title: "Agent stack", updatedAgoD: 2 },
  { id: "board-plan", title: "Board plan", updatedAgoD: 2 },
];

export interface Unit {
  id: string;
  kind: UnitSource["kind"];
  title: string;
  source: string;
  step: string;
  elapsedS: number;
  waiting: boolean;
  quietS: number | null;
  counts: number[];
}

const JOB_STEP: Partial<Record<JobSummary["status"], string>> = {
  needs_approval: "waiting on approval",
  needs_input: "waiting on you",
  queued: "queued",
  running: "running",
};

const SOURCE_WORD: Record<UnitSource["kind"], string> = { session: "Claude session", job: "Worker", automation: "Automation" };

const secondsSince = (stamp: string, nowMs: number) => Math.max(0, Math.round((nowMs - Date.parse(stamp)) / 1000));

/** quietS is how long the unit has gone without an event, or null while it is still talking. */
export function toUnit(source: UnitSource, nowMs: number, counts: number[], quietS: number | null): Unit {
  const base = { id: sourceId(source), kind: source.kind, source: SOURCE_WORD[source.kind], counts };
  const quiet = quietS !== null && quietS > QUIET_AFTER_S ? quietS : null;
  if (source.kind === "session") {
    const { row } = source;
    return {
      ...base,
      title: row.card?.title ?? row.branch ?? row.session_id,
      step: row.doing ?? "working",
      elapsedS: secondsSince(row.started_at, nowMs),
      waiting: false,
      quietS: quiet,
    };
  }
  if (source.kind === "job") {
    const { row } = source;
    return {
      ...base,
      title: row.title,
      step: JOB_STEP[row.status] ?? row.status,
      elapsedS: secondsSince(row.started_at ?? row.created_at, nowMs),
      waiting: row.status === "needs_approval" || row.status === "needs_input",
      quietS: quiet,
    };
  }
  const { row } = source;
  return {
    ...base,
    title: row.automation.name,
    step: row.doing,
    elapsedS: secondsSince(row.run.started_at, nowMs),
    waiting: false,
    quietS: quiet,
  };
}

/** Events per bucket, oldest first: the last twelve 25-second buckets before nowS. */
export function pulse(events: ActivityEvent[], nowS: number): number[] {
  const counts = Array<number>(PULSE_BUCKETS).fill(0);
  for (const e of events) {
    const age = nowS - e.ts;
    if (age < 0 || age >= PULSE_BUCKETS * BUCKET_S) continue;
    counts[PULSE_BUCKETS - 1 - Math.floor(age / BUCKET_S)] += 1;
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

export const isQuietProject = (p: ProjectRow, nowMs: number) =>
  p.last_activity_at != null && secondsSince(p.last_activity_at, nowMs) > QUIET_AFTER_D * 86400;

export const askingFor = (row: SessionRow, nowMs: number) => (row.question ? { text: row.question.text, waitedS: secondsSince(row.question.asked_at, nowMs) } : null);
