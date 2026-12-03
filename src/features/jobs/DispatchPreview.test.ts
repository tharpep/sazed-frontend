import { describe, expect, it } from "vitest";

import { fullPlan, readDispatchJob, wallClock } from "./DispatchPreview";

const params = {
  plan_id: "check-additive-v1",
  plan: {
    id: "check-additive-v1",
    tasks: [
      { id: "t1", goal: "Add it", done: "it runs", owns: ["a.py"], depends_on: [], check: "x", profile: "code-small" },
      { id: "t2", goal: "Test it", owns: ["tests/"], depends_on: ["t1"], model: "opus", budget_usd: 2 },
    ],
    check: "plan check",
    regen: "make gen",
    regen_outputs: ["gen/**"],
    interface_files: { "api.py": "x = 1\n" },
  },
  config: { check: "config check", defaults: { effort: "high" } },
  plan_hash: "0123456789abcdef0123",
  repo: "tharpep/sazed-worker",
  base: "main",
  budget_usd: 5,
  task_caps: { t1: 1.5, t2: 2 },
  timeout_s: 7200,
  parallel: 1,
  title: "PR title",
  body: "Preface",
  board_card: "item:1",
};

const withParams = (over: Record<string, unknown>) => readDispatchJob({ params: { ...params, ...over }, meta: {} });

describe("readDispatchJob", () => {
  it("reads everything approved, and a finished job's meta", () => {
    const d = readDispatchJob({ params, meta: { cost_usd: 1.25, tasks: { t1: "landed" } } });
    expect(d).toMatchObject({
      planId: "check-additive-v1",
      repo: "tharpep/sazed-worker",
      base: "main",
      title: "PR title",
      budget: 5,
      capsTotal: 3.5,
      overBudget: false,
      timeout_s: 7200,
      parallel: 1,
      check: { command: "plan check", from: "plan" },
      hash: "0123456789ab",
      spent: 1.25,
      regen: "make gen",
      regenOutputs: ["gen/**"],
      files: [["api.py", "x = 1\n"]],
    });
    expect(JSON.parse(d.config!)).toEqual(params.config);
    expect(d.tasks[0]).toEqual({
      id: "t1",
      goal: "Add it",
      done: "it runs",
      check: { command: "x" },
      profile: "code-small",
      owns: ["a.py"],
      depends_on: [],
      extra: [],
      cap: 1.5,
      state: "landed",
    });
  });

  it("fills a task's profile and keeps its other keys", () => {
    const { tasks } = withParams({});
    expect(tasks[1]).toMatchObject({ profile: "implement", check: null });
    expect(tasks[1].extra).toEqual([["model", "opus"], ["budget_usd", "2"]]);
  });

  it("shows a task's own check and the workstream check that runs after it, as checks_for does", () => {
    const d = withParams({});
    expect(d.tasks[0].check).toEqual({ command: "x" });
    expect(d.check).toEqual({ command: "plan check", from: "plan" });
    const noPlanCheck = withParams({ plan: { ...params.plan, check: undefined } });
    expect(noPlanCheck.check).toEqual({ command: "config check", from: "config" });
    expect(noPlanCheck.tasks[0].check).toEqual({ command: "x" });
    expect(withParams({ plan: { ...params.plan, check: "" }, config: {} }).check).toBeNull();
  });

  it("drops a task check equal to the workstream check, since it runs once", () => {
    const same = withParams({ plan: { ...params.plan, tasks: [{ id: "t1", goal: "g", check: "plan check" }] } });
    expect(same.tasks[0].check).toBeNull();
    expect(same.check).toEqual({ command: "plan check", from: "plan" });
  });

  it("marks a check that is not a string invalid instead of falling back", () => {
    const bad = withParams({ plan: { ...params.plan, tasks: [{ id: "t1", goal: "g", check: ["pytest"] }] } });
    expect(bad.tasks[0].check).toEqual({ invalid: true });
    expect(bad.check).toEqual({ command: "plan check", from: "plan" });
    expect(withParams({ plan: { ...params.plan, check: 3 } }).check).toEqual({ invalid: true, from: "plan" });
    expect(withParams({ plan: { ...params.plan, check: undefined }, config: { check: {} } }).check).toEqual({ invalid: true, from: "config" });
  });

  it("leaves out an empty config", () => {
    expect(withParams({ config: {} }).config).toBeNull();
  });

  it("compares the caps with the budget to 6 decimals", () => {
    expect(withParams({ task_caps: { t1: 1.1, t2: 2.2 }, budget_usd: 3.3 })).toMatchObject({ overBudget: false, capsTotal: 3.3 });
    expect(withParams({ task_caps: { t1: 1.1, t2: 2.200001 }, budget_usd: 3.3 }).overBudget).toBe(true);
  });

  it("survives missing and malformed fields", () => {
    const empty = readDispatchJob({ params: undefined as never, meta: undefined as never });
    expect(empty).toMatchObject({ repo: null, tasks: [], budget: null, capsTotal: null, overBudget: false, hash: null, planId: null, files: [] });
    const odd = withParams({ plan: { tasks: [null, { goal: 3, owns: "a.py" }] }, config: {}, task_caps: [], budget_usd: "5" });
    expect(odd.tasks).toEqual([
      { id: "task 1", goal: null, done: null, check: null, profile: "implement", owns: [], depends_on: [], extra: [], cap: null, state: null },
    ]);
  });
});

describe("fullPlan", () => {
  it("holds the plan, config, body and board card as approved", () => {
    const { plan, config, body, board_card } = params;
    expect(JSON.parse(fullPlan({ params, meta: {} })!)).toEqual({ plan, config, body, board_card });
    expect(fullPlan({ params: undefined as never, meta: {} })).toBeNull();
  });
});

describe("wallClock", () => {
  it("reads a wall-clock cap without rounding it", () => {
    expect(wallClock(7200)).toBe("2h");
    expect(wallClock(5400)).toBe("1h 30m");
    expect(wallClock(600)).toBe("10m");
    expect(wallClock(7229)).toBe("2h 0m 29s");
    expect(wallClock(3599)).toBe("59m 59s");
    expect(wallClock(3660)).toBe("1h 1m");
    expect(wallClock(30)).toBe("30s");
    expect(wallClock(0)).toBe("0s");
  });
});
