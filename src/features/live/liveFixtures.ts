import type { LivePayload } from "@/api/live";

type Needs = LivePayload["needs_you"][number];
type OpenUnit = LivePayload["open"][number];
type Computer = LivePayload["computers"][number];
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
    open: [],
    computers: [computer()],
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

export function openUnit(over: Partial<OpenUnit> = {}): OpenUnit {
  return {
    kind: "session",
    id: "u1",
    title: "Trail map runner setup",
    state: "working",
    since: secondsAgo(725),
    doing: "Step 2 of 7: Try it",
    asks: null,
    last_step_at: secondsAgo(8),
    helpers: [],
    pulse: [0, 0, 1, 0, 2, 3, 0, 1, 4, 2, 0, 5],
    computer: "PC",
    ...over,
  };
}

export function computer(over: Partial<Computer> = {}): Computer {
  return { name: "PC", heard_at: secondsAgo(3), ...over };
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
