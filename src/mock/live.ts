import type { LivePayload } from "@/api/live";

const BUCKETS = 12;
const ago = (seconds: number, now: number) => new Date(now - seconds * 1000).toISOString();

export function mockLive(now = Date.now()): LivePayload {
  return {
    now: new Date(now).toISOString(),
    pulse_end: new Date(Math.ceil(now / 25_000) * 25_000).toISOString(),
    last_event_at: ago(4, now),
    needs_you: [
      {
        kind: "question",
        title: "Should the panel poll every 5 seconds or every 10?",
        source: "sazed-frontend",
        since: ago(720, now),
        ref: { session_id: "mock-session", agent_id: null },
        blocking: true,
      },
      {
        kind: "held",
        title: "Restart the proxy container",
        source: "Held action",
        since: ago(180, now),
        ref: { approval_id: "mock-held" },
        blocking: true,
      },
      {
        kind: "plan",
        title: "Rework the board plan",
        source: "sazed",
        since: ago(5400, now),
        ref: { card_id: "mock-card-1", plan_id: "mock-plan-1" },
        blocking: false,
      },
      {
        kind: "card",
        title: "Ready to merge",
        source: "Add dark mode",
        since: ago(3600, now),
        ref: { card_id: "mock-card-2" },
        blocking: false,
      },
      {
        kind: "confirmations",
        title: "2 confirmations wait in chat",
        source: "Chat",
        since: null,
        ref: {},
        blocking: false,
      },
    ],
    running: [
      {
        kind: "session",
        id: "mock-run-1",
        title: "Build the live board panel",
        project: "the-board",
        doing: "Editing LivePanel.tsx",
        elapsed_s: 2520,
        quiet: false,
        quiet_s: 6,
        status: "working",
        pulse: [1, 0, 2, 3, 1, 0, 4, 5, 2, 3, 6, 4],
        has_activity_data: true,
      },
      {
        kind: "dispatch",
        id: "mock-plan:t2",
        title: "Port the display layout",
        project: "display",
        doing: "Running the tests",
        elapsed_s: 3900,
        quiet: true,
        quiet_s: 840,
        status: "running",
        pulse: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        has_activity_data: true,
      },
      {
        kind: "automation",
        id: "mock-auto-1",
        title: "Morning digest",
        project: null,
        doing: "Scheduled run",
        elapsed_s: 45,
        quiet: false,
        quiet_s: 45,
        status: "running",
        pulse: Array<number>(BUCKETS).fill(0),
        has_activity_data: false,
      },
    ],
    paused_sessions: 2,
    recent: [
      { kind: "job", id: "mock-job-1", title: "Backfill the digest", outcome: "done", finished_at: ago(300, now), project: null },
      { kind: "job", id: "mock-job-2", title: "Rebuild the search index", outcome: "failed", finished_at: ago(1800, now), project: null },
      { kind: "dispatch", id: "mock-plan:t1", title: "Wire the feed", outcome: "timed_out", finished_at: ago(7200, now), project: "the-board" },
    ],
    projects: [
      { slug: "agent-stack", title: "Agent stack", state: "needs_you", step: { position: 7, title: "Review", done: 4, total: 9 } },
      { slug: "the-board", title: "The board", state: "running", step: { position: 7, title: "Live panel", done: 11, total: 26 } },
      { slug: "vault", title: "Vault", state: "ready", step: { position: 3, title: "Search", done: 0, total: 5 } },
      { slug: "home-watch", title: "Home watch", state: "quiet", step: null },
    ],
    maps: [
      { slug: "p31-design-maps", title: "p31 Design maps", updated_at: ago(2 * 86400, now) },
      { slug: "p32-undo", title: "p32 Undo", updated_at: ago(5 * 86400, now) },
    ],
    degraded: [],
  };
}
