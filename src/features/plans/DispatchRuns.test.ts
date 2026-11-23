import { describe, expect, it } from "vitest";

import type { DispatchPhase, DispatchPlan, DispatchPlanSummary, DispatchRow, DispatchTask } from "@/api/dispatch";
import type { JobStatus, RunState } from "@/api/jobs";
import { counts, countsAreThisRun } from "./DispatchRuns";
import { columnOf, costOf, currentRun, integNote, isSettled, isWorking, outcomeOf, runPill, runPr, stateOf, stateWord, toneOf } from "./dispatchRun";

function plan(states: Record<string, number>, phases: Record<string, number>, tasks_total = 2): DispatchPlanSummary {
  return {
    plan: "example",
    repo: "owner/repo",
    base: "main",
    host: "runner",
    updated_at: "",
    tasks_total,
    states,
    phases,
  };
}

function row(state: RunState, phase: DispatchPhase, ts: number): DispatchRow {
  return {
    plan: "example",
    task: "t1",
    ts,
    state,
    phase,
    line: "",
    ref: null,
    cost_usd: null,
    session: null,
    meta: {},
    received_at: new Date(ts * 1000).toISOString(),
  };
}

function task(rows: DispatchRow[]): DispatchTask {
  return { id: "t1", goal: "", owns: [], depends_on: [], profile: "implement", model: "sonnet", latest: rows[rows.length - 1] ?? null, rows };
}

describe("outcomeOf", () => {
  it("gives running work precedence over failures and finished tasks", () => {
    expect(outcomeOf(plan({ running: 1, failed: 1, succeeded: 2 }, { running: 1, failed: 1, landed: 2 }, 4))).toBe("Running");
    expect(outcomeOf(plan({ needs_input: 1, succeeded: 1 }, { waiting: 1, landed: 1 }))).toBe("Running");
  });

  it("gives failures, timeouts and skipped tasks precedence over landed tasks", () => {
    expect(outcomeOf(plan({ failed: 1, succeeded: 1 }, { conflict: 1, landed: 1 }))).toBe("Failed");
    expect(outcomeOf(plan({ timed_out: 1, succeeded: 1 }, { failed: 1, landed: 1 }))).toBe("Failed");
    expect(outcomeOf(plan({ skipped: 1, succeeded: 1 }, { blocked: 1, landed: 1 }))).toBe("Failed");
  });

  it("is done once every task has landed or been cleaned", () => {
    expect(outcomeOf(plan({ succeeded: 2 }, { landed: 2 }))).toBe("Done");
    expect(outcomeOf(plan({ succeeded: 1, cancelled: 1 }, { landed: 1, cleaned: 1 }))).toBe("Done");
  });

  it("keeps a plan whose finished tasks have not landed under Running", () => {
    expect(outcomeOf(plan({ succeeded: 2 }, { done: 2 }))).toBe("Running");
    expect(outcomeOf(plan({ succeeded: 3 }, { landed: 2, done: 1 }, 3))).toBe("Running");
  });

  it("counts a plan cleaned up after a failure as done", () => {
    expect(outcomeOf(plan({ failed: 2 }, { cleaned: 2 }))).toBe("Done");
  });

  it("keeps a plan with tasks still planned under Running", () => {
    expect(outcomeOf(plan({ succeeded: 1, planned: 2 }, { landed: 1, planned: 2 }, 3))).toBe("Running");
  });
});

describe("counts", () => {
  it("names run states with the job words, in order", () => {
    expect(counts({ succeeded: 2, planned: 1, timed_out: 1, running: 1 })).toBe(
      "1 running · 1 timed out · 2 done · 1 not started"
    );
  });

  it("keeps a state it doesn't know as its raw word", () => {
    expect(counts({ succeeded: 1, held: 2 })).toBe("1 done · 2 held");
  });
});

describe("stateOf", () => {
  it("keeps the integration word for the card", () => {
    expect(stateOf(task([row("running", "running", 1), row("succeeded", "landed", 2)]))).toBe("landed");
    expect(stateOf(task([row("running", "running", 1), row("failed", "conflict", 2)]))).toBe("conflict");
  });

  it("reads a reaped task as timed out", () => {
    const reaped = task([row("running", "running", 1), row("timed_out", "failed", 2)]);
    expect(stateOf(reaped)).toBe("timed_out");
    expect(stateWord(stateOf(reaped))).toBe("timed out");
    expect(toneOf(stateOf(reaped))).toBe("err");
    expect(columnOf(reaped)).toBe("working");
    expect(isWorking(reaped)).toBe(false);
  });

  it("counts only running and asking tasks as working", () => {
    expect(isWorking(task([row("running", "running", 1)]))).toBe(true);
    expect(isWorking(task([row("running", "running", 1), row("needs_input", "waiting", 2)]))).toBe(true);
    expect(isWorking(task([row("running", "running", 1), row("failed", "failed", 2)]))).toBe(false);
  });

  it("shows a phase it doesn't know as its raw word, neutral, among started tasks", () => {
    const odd = task([row("running", "running", 1), row("succeeded", "parked" as DispatchPhase, 2)]);
    expect(stateWord(stateOf(odd))).toBe("parked");
    expect(toneOf(stateOf(odd))).toBe("neutral");
    expect(columnOf(odd)).toBe("working");
  });

  it("reads a task cleaned while running as cancelled", () => {
    const cleaned = task([row("running", "running", 1), row("cancelled", "cleaned", 2)]);
    expect(stateOf(cleaned)).toBe("cancelled");
    expect(stateWord(stateOf(cleaned))).toBe("cancelled");
    expect(columnOf(cleaned)).toBe("working");
  });

  it("starts over after a task is cleaned once it landed", () => {
    const rerun = task([row("succeeded", "landed", 1), row("succeeded", "cleaned", 2)]);
    expect(stateOf(rerun)).toBe("next");
    expect(stateWord("next")).toBe("not started");
  });
});

const CREATED = 10_000;
const iso = (ts: number) => new Date(ts * 1000).toISOString();

function jobPlan(status: JobStatus | null, tasks: DispatchTask[], extra: Partial<DispatchPlan> = {}): DispatchPlan {
  const job = status && { job_id: "job-1", job_status: status, job_created_at: iso(CREATED) };
  return { ...plan({ succeeded: tasks.length }, { landed: tasks.length }, tasks.length), ...job, ...extra, tasks };
}

const landedRow = (ts: number) => ({ ...row("succeeded", "landed", ts), cost_usd: 2 });

describe("a plan with a dispatch job", () => {
  it("groups by the job's status, not by rows left from an earlier run", () => {
    const outcome = (s: JobStatus) => outcomeOf(jobPlan(s, [task([landedRow(1)])]));
    expect((["needs_approval", "queued", "running"] as const).map(outcome)).toEqual(["Running", "Running", "Running"]);
    expect((["succeeded", "cancelled"] as const).map(outcome)).toEqual(["Done", "Done"]);
    expect((["failed", "timed_out"] as const).map(outcome)).toEqual(["Failed", "Failed"]);
  });

  it("words the pill from the job's status", () => {
    const pill = (s: JobStatus | null) => runPill(jobPlan(s, [task([landedRow(CREATED + 1)])]));
    expect(pill("needs_approval")).toEqual({ word: "needs approval", tone: "warn", pulse: false });
    expect(pill("queued")).toEqual({ word: "queued", tone: "neutral", pulse: false });
    expect(pill("running")).toEqual({ word: "running", tone: "accent", pulse: true });
    expect(pill("cancelled")).toEqual({ word: "cancelled", tone: "neutral", pulse: false });
    expect(pill("failed")).toEqual({ word: "failed", tone: "err", pulse: false });
    expect(pill("succeeded")).toEqual({ word: "done", tone: "ok", pulse: false });
    expect(pill(null)).toEqual({ word: "all landed", tone: "ok", pulse: false });
  });

  it("settles only when the job is final", () => {
    const all = [task([landedRow(CREATED + 1)])];
    expect(isSettled(jobPlan("running", all), 0)).toBe(false);
    expect(isSettled(jobPlan("needs_approval", [task([])]), 0)).toBe(false);
    expect(isSettled(jobPlan("failed", all), 0)).toBe(true);
    expect(isSettled(jobPlan("cancelled", [task([])]), 0)).toBe(true);
    expect(isSettled(jobPlan(null, all), 0)).toBe(true);
    expect(isSettled(jobPlan(null, [task([])]), 0)).toBe(false);
  });

  it("waits a bounded time for the last rows of a task still running when the job ended", () => {
    const stopped = jobPlan("cancelled", [task([row("running", "running", CREATED + 1)])]);
    expect(isSettled(stopped, 0)).toBe(false);
    expect(isSettled(stopped, 5 * 60_000)).toBe(true);
  });

  it("drops an earlier run's rows, steps and cost, with a minute's slack between clocks", () => {
    const step = (ts: number) => ({ ts, seq: 0, kind: "text" as const, tool: null, text: "", error: false, received_at: iso(ts) });
    const old = { ...task([landedRow(CREATED - 61)]), steps: [step(CREATED - 61)], tools: 4 };
    const mixed = { ...task([landedRow(CREATED - 61), landedRow(CREATED - 59)]), tools: 4 };
    const run = currentRun(jobPlan("needs_approval", [old, mixed]));
    expect(run.tasks[0]).toMatchObject({ rows: [], latest: null, steps: [], tools: 0 });
    expect([stateOf(run.tasks[0]), costOf(run.tasks[0])]).toEqual(["next", 0]);
    expect([run.tasks[1].rows.length, costOf(run.tasks[1]), run.tasks[1].tools]).toEqual([1, 2, 4]);
    const hand = jobPlan(null, [old]);
    expect(currentRun(hand)).toBe(hand);
  });

  it("shows a PR only when this run exported it", () => {
    const pr = { pr_url: "https://x/9", pr_number: 9 };
    const at = (exported: number | null) => runPr(jobPlan("running", [], { ...pr, exported_at: exported === null ? null : iso(exported) }));
    expect(at(CREATED - 1)).toBeNull();
    expect(at(null)).toBeNull();
    expect(at(CREATED + 1)).toEqual({ url: "https://x/9", label: "PR #9" });
    expect(runPr(jobPlan(null, [], { ...pr, exported_at: null }))).toEqual({ url: "https://x/9", label: "PR #9" });
  });

  it("says what came of the PR", () => {
    const all = [task([landedRow(CREATED + 1)])];
    const exported = { pr_url: "https://x/9", pr_number: 9, exported_at: iso(CREATED + 2) };
    expect(integNote(jobPlan("running", all))).toBe("1 landed. Draft PR opens on export.");
    expect(integNote(jobPlan("failed", all))).toBe("1 landed. No PR from this run.");
    expect(integNote(jobPlan("succeeded", all, exported))).toBe("1 landed. Opened as draft PR #9.");
  });

  it("shows the list's counts only when they can be this run's", () => {
    expect(countsAreThisRun(jobPlan("needs_approval", []))).toBe(false);
    expect(countsAreThisRun(jobPlan("cancelled", []))).toBe(false);
    expect(countsAreThisRun(jobPlan("succeeded", []))).toBe(true);
    expect(countsAreThisRun(jobPlan(null, []))).toBe(true);
  });
});
