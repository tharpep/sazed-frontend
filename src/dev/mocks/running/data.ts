import type { LiveNeed } from "@/api/live";

import type { DataSet } from "../morning/data";
import type { Closed, OpenUnit, RunningPayload, Step } from "./types";

export const RUNNING_FAILS = ["refresh", "steps"] as const;
export type RunningFail = (typeof RUNNING_FAILS)[number];
export const RUNNING_ACTS = ["close", "ask", "asleep"] as const;
export type RunningAct = (typeof RUNNING_ACTS)[number];

const ACT_AFTER_MS = 4000;
const M = 60;
const H = 3600;

const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString();

function unit(id: string, title: string, over: Partial<OpenUnit>): OpenUnit {
  return {
    kind: "session",
    id,
    title,
    state: "working",
    since: ago(5 * M),
    doing: null,
    asks: null,
    last_step_at: ago(6),
    helpers: [],
    pulse: [0, 1, 4, 0, 5, 2, 0, 0, 4, 8, 6, 2],
    computer: "PC",
    ...over,
  };
}

const plan = (title: string): LiveNeed => ({ kind: "plan", title, source: "plan", since: ago(2 * H), ref: { plan_id: "p" }, blocking: false });
const merge = (title: string): LiveNeed => ({ kind: "card", title: "Ready to merge", source: title, since: ago(5 * H), ref: { card_id: `item:${title}` }, blocking: false });

function realOpen(): OpenUnit[] {
  return [
    unit("trail", "Trail map runner setup", { state: "needs_you", since: ago(4 * M), asks: "Wants your OK to go on", doing: "Step 3 of 5: Try it on the phone", last_step_at: ago(4 * M), pulse: [2, 6, 1, 0, 2, 3, 0, 0, 0, 0, 0, 0] }),
    unit("streams", "Open work streams review", { since: ago(12 * M), doing: "Step 2 of 6: See how other tools show running work", helpers: [{ name: "review-deep", since: ago(3 * M) }, { name: "web-fetch", since: ago(40) }] }),
    unit("portfolio", "Portfolio review and audit", { since: ago(66 * M), doing: "Last commit on feature/home-photo", pulse: [0, 1, 4, 0, 5, 2, 0, 0, 4, 7, 5, 0] }),
    unit("handoff", "Recipe app handoff", { state: "your_turn", since: ago(5 * H + 27 * M), doing: "Step 4 of 4: Rewrite the handoff", last_step_at: ago(5 * H + 27 * M), pulse: null }),
  ];
}

const realRecent = (): Closed[] => [
  { kind: "session", id: "widgets", title: "Local models for drawing widgets", outcome: "closed", finished_at: ago(16 * M), project: null },
  { kind: "session", id: "ipad", title: "iPad shortcuts", outcome: "closed", finished_at: ago(2 * H + 6 * M), project: null },
  { kind: "job", id: "j1", title: "Which search engine answers best?", outcome: "done", finished_at: ago(5 * H + 41 * M), project: null },
  { kind: "job", id: "j2", title: "Do instruction files make agents faster?", outcome: "failed", finished_at: ago(6 * H + 22 * M), project: null },
];

function base(over: Partial<RunningPayload>): RunningPayload {
  return {
    now: ago(0),
    pulse_end: ago(0),
    last_event_at: ago(4),
    needs_you: [plan("a"), plan("b"), plan("c"), merge("x"), merge("y")],
    open: [],
    computers: [{ name: "PC", heard_at: ago(3) }],
    recent: [],
    projects: [
      { slug: "board", title: "The board", state: "running", step: { position: 5, title: "Board page with stage columns", done: 5, total: 9 } },
      { slug: "stack", title: "Agent stack", state: "needs_you", step: { position: 5, title: "Attended lane", done: 5, total: 14 } },
      { slug: "chat", title: "Sazed chat", state: "ready", step: { position: 3, title: "Sazed can reach what Claude can", done: 2, total: 10 } },
    ],
    maps: [{ slug: "next", title: "What comes next", updated_at: ago(2 * 86400) }],
    degraded: [],
    ...over,
  };
}

function worstOpen(): OpenUnit[] {
  const long = "Rework the way the console keeps, orders and shows everything that is still waiting across every project";
  return [
    unit("q", long, { state: "needs_you", since: ago(3 * H), asks: "Should the old rows move to the new table now, or should both be kept for a week so that nothing is lost if the new page turns out to be wrong?", last_step_at: ago(3 * H), pulse: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }),
    unit("p", "Trail map runner setup", { state: "needs_you", since: null, asks: "Wants your OK to go on", computer: "Laptop", last_step_at: ago(50 * M) }),
    unit("many", "Read every list from start to end", { since: ago(4 * H + 12 * M), doing: "Step 3 of 12: Read lists 21 to 40", helpers: Array.from({ length: 9 }, (_, i) => ({ name: i % 2 ? "research" : "general-purpose", since: ago((i + 1) * 70) })), pulse: Array(12).fill(8) }),
    unit("stuck", "Nightly import takes too long", { since: ago(2 * H + 40 * M), doing: "Step 2 of 3: Run the whole import", last_step_at: ago(2 * H + 31 * M), pulse: Array(12).fill(0) }),
    unit("still", "Atlas search", { since: ago(31 * M), doing: "Step 1 of 2: Run the full test suite", last_step_at: ago(22 * M), pulse: Array(12).fill(0) }),
    unit("job", "Compare four ways to keep long notes findable a year from now", { kind: "job", since: ago(7 * M), doing: "Reading a page", computer: null }),
    unit("run", "Build the notes search, part 2", { kind: "dispatch", since: ago(19 * M), doing: "Writing the tests", computer: null }),
    unit("auto", "Daily scout", { kind: "automation", since: ago(80), doing: null, pulse: null, computer: null }),
    unit("noname", "New session in Desktop", { since: ago(20), doing: null, pulse: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] }),
    ...["Recipe app handoff", "PC lights", "Moonlight setup", "Kit parts and starters", "Reassess command"].map((title, i) => unit(`t${i}`, title, { state: "your_turn", since: ago((i * 5 + 1) * H), last_step_at: ago((i * 5 + 1) * H), pulse: null, doing: i % 2 ? null : "Step 4 of 4: Write it up" })),
  ];
}

const STEPS: [number, string, boolean][] = [
  [5, "Ran a command", false],
  [19, "Edited RunningNow.tsx", false],
  [47, "Read DESIGN.md", false],
  [80, "Started a helper: review-deep", false],
  [122, "Ran pnpm test", true],
];

function payload(set: DataSet, act: RunningAct | null, startedMs: number): RunningPayload {
  const acted = act !== null && Date.now() - startedMs > ACT_AFTER_MS;
  if (set === "empty") return base({ needs_you: [], recent: [], projects: [], maps: [], last_event_at: null });
  if (set === "worst")
    return base({
      open: worstOpen(),
      computers: [{ name: "PC", heard_at: ago(3) }, { name: "Laptop", heard_at: ago(50 * M) }],
      recent: [...realRecent(), { kind: "automation", id: "a", title: "Weekly idea triage", outcome: "timed_out", finished_at: ago(7 * H), project: null }],
      degraded: ["job_events"],
    });
  if (act === "asleep") return base({ open: realOpen(), recent: realRecent().slice(1), computers: [{ name: "PC", heard_at: ago(47 * M) }] });
  let open = realOpen();
  let recent = realRecent();
  if (acted && act === "close") {
    open = open.filter((u) => u.id !== "portfolio");
    recent = [{ kind: "session", id: "portfolio", title: "Portfolio review and audit", outcome: "closed", finished_at: new Date(startedMs + ACT_AFTER_MS).toISOString(), project: null }, ...recent];
  }
  if (acted && act === "ask")
    open = open.map((u) => (u.id === "streams" ? { ...u, state: "needs_you", since: new Date(startedMs + ACT_AFTER_MS).toISOString(), asks: "Which of the two layouts do you want?", helpers: [] } : u));
  return base({ open, recent });
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function createRunningAnswers(set: DataSet, fail: RunningFail | null, act: RunningAct | null) {
  const startedMs = Date.now();
  return async (url: URL): Promise<Response> => {
    if (url.pathname.includes("/sessions/")) {
      await wait(350);
      if (fail === "steps") return json({ detail: "down" }, 503);
      const rest = act === "asleep" ? 51 * M : url.pathname.endsWith("/trail") ? 4 * M : url.pathname.endsWith("/handoff") ? 5 * H + 27 * M : 0;
      const steps: Step[] = url.pathname.endsWith("/noname") ? [] : STEPS.map(([s, text, failed]) => ({ at: ago(s + rest), text, failed }));
      return json({ steps });
    }
    if (set === "loading") return new Promise(() => {});
    if (set === "error") return json({ detail: "down" }, 503);
    if (fail === "refresh" && Date.now() - startedMs > ACT_AFTER_MS) return json({ detail: "down" }, 503);
    await wait(60);
    return json(payload(set, act, startedMs));
  };
}
