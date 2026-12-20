import type { LivePayload } from "@/api/live";

type Needs = LivePayload["needs_you"][number];
type Unit = LivePayload["running"][number];
type Done = LivePayload["recent"][number];
type Project = LivePayload["projects"][number];
type PlanMap = LivePayload["maps"][number];

export const NOW = "2026-12-19T15:00:00+00:00";
export const NOW_MS = Date.parse(NOW);

export const secondsAgo = (s: number) => new Date(NOW_MS - s * 1000).toISOString();

export function payload(over: Partial<LivePayload> = {}): LivePayload {
  return {
    now: NOW,
    pulse_end: "2026-12-19T15:00:00+00:00",
    last_event_at: secondsAgo(4),
    needs_you: [],
    running: [],
    paused_sessions: 0,
    recent: [],
    projects: [],
    maps: [],
    degraded: [],
    ...over,
  };
}

export function need(over: Partial<Needs> = {}): Needs {
  return {
    kind: "question",
    title: "Which branch should I use?",
    source: "sazed",
    since: secondsAgo(720),
    ref: { session_id: "s1", agent_id: null },
    blocking: true,
    ...over,
  };
}

export function unit(over: Partial<Unit> = {}): Unit {
  return {
    kind: "session",
    id: "u1",
    title: "Wire the live feed",
    project: "board",
    doing: "Editing live.py",
    elapsed_s: 725,
    quiet: false,
    quiet_s: 8,
    status: "working",
    pulse: [0, 0, 1, 0, 2, 3, 0, 1, 4, 2, 0, 5],
    has_activity_data: true,
    ...over,
  };
}

export function done(over: Partial<Done> = {}): Done {
  return {
    kind: "job",
    id: "j1",
    title: "Backfill the digest",
    outcome: "done",
    finished_at: secondsAgo(300),
    project: null,
    ...over,
  };
}

export function project(over: Partial<Project> = {}): Project {
  return {
    slug: "board",
    title: "Board",
    state: "running",
    step: { position: 2, title: "Live panel", done: 3, total: 5 },
    ...over,
  };
}

export function planMap(over: Partial<PlanMap> = {}): PlanMap {
  return { slug: "live-board", title: "Live board", updated_at: secondsAgo(3 * 86400), ...over };
}
