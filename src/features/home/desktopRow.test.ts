import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BacklogItem } from "@/api/backlog";
import type { CardAction, CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";
import type { PrSnapshot, ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";

import { buildBrief } from "./brief";
import { buildSections, rowsOf, type Row, type RowKind } from "./desktopList";
import { rowView } from "./desktopRow";

const NOW = "2026-12-08T12:00:00Z";
const SINCE = Date.parse("2026-12-05T08:00:00Z");
const RECENT = "2026-12-08T09:00:00Z";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
});

afterEach(() => {
  vi.useRealTimers();
});

const action = (id: CardAction["id"]): CardAction => ({ id, label: id, takes_text: id === "answer" || id === "steer" });

function needs(id: string, over: Partial<NeedsCard> = {}): NeedsCard {
  return {
    id,
    kind: "job",
    title: id,
    stage: "needs_me",
    next: "",
    actions: [],
    question: null,
    job_status: null,
    updated_at: RECENT,
    repo: null,
    workstream_id: null,
    job_id: null,
    pr: null,
    pr_number: null,
    ...over,
  } as NeedsCard;
}

function pr(over: Partial<PrSnapshot> = {}): PrSnapshot {
  return {
    repo: "tharpep/sazed",
    number: 12,
    url: "https://github.com/tharpep/sazed/pull/12",
    state: "open",
    checks: { state: "success", passed: 3, total: 4, runs: [] },
    review: null,
    additions: null,
    deletions: null,
    merged_at: null,
    fetched_at: null,
    ...over,
  };
}

function session(id: string, over: Partial<Session> = {}): Session {
  return {
    session_id: id,
    repo: "tharpep/sazed",
    branch: "feature/x",
    card: null,
    project: null,
    question: null,
    status: "running",
    doing: null,
    started_at: "2026-12-08T10:00:00Z",
    last_heard_at: "2026-12-08T11:58:00Z",
    ...over,
  } as Session;
}

function working(id: string, over: Partial<WorkingJob> = {}): WorkingJob {
  return {
    kind: "job",
    job_id: id,
    title: id,
    status: "running",
    agent: "claude",
    model: "opus",
    repo: "tharpep/sazed",
    plan: undefined,
    steps: ["Reading the diff"],
    elapsed_s: 125,
    ...over,
  } as WorkingJob;
}

const doneJob = (id: string, status: DoneJob["status"] = "succeeded"): DoneJob => ({
  job_id: id,
  title: id,
  status,
  repo: "tharpep/sazed",
  finished_at: "2026-12-08T10:30:00Z",
});

const projectCard = (id: string, over: Partial<ProjectCard> = {}): ProjectCard =>
  ({
    id,
    title: id,
    stage: "done",
    next: "",
    updated_at: RECENT,
    done_at: RECENT,
    repo: null,
    workstream_id: null,
    job_id: null,
    pr: null,
    pr_number: null,
    plan_section: null,
    plan_version: null,
    ...over,
  }) as ProjectCard;

const readyItem = (over: Partial<BacklogItem> = {}): BacklogItem =>
  ({ id: "r1", title: "r1", status: "new", rank: 2, repos: ["tharpep/sazed"], type: "bug", effort: "M", impact: "high", why: "", summary: "", ...over }) as BacklogItem;

function command(over: Partial<CommandSummary> = {}): CommandSummary {
  return { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, ...over };
}

function rowFor(cmd: CommandSummary, key: string, opts: { cards?: ProjectCard[]; backlog?: BacklogItem[] } = {}): Row {
  const brief = buildBrief(cmd, opts.cards ?? [], SINCE);
  const sections = buildSections({ command: cmd, brief, confirmationsPending: 0, heldPending: 0, backlog: opts.backlog ?? null, shippedOpen: false, plansOpen: false });
  const found = rowsOf(sections).find((r) => r.key === key);
  if (!found) throw new Error(`no row ${key}`);
  return found;
}

const noProjects: ReadonlyMap<string, string> = new Map();
const view = (cmd: CommandSummary, key: string, opts: Parameters<typeof rowFor>[2] = {}, projects = noProjects) =>
  rowView(rowFor(cmd, key, opts), projects);
const factsOf = (v: ReturnType<typeof rowView>) => Object.fromEntries(v.facts);

describe("row tone", () => {
  it("is warn for asks, err for failed and stuck, ok for shipped and done, accent for running, neutral for waiting and ready", () => {
    const cmd = command({
      needs: [needs("ask1", { question: "Which?", actions: [action("answer")] }), needs("stuck1", { next: "Waiting" }), needs("merge1", { actions: [action("merge")] })],
      working: [working("j1")],
      sessions: [session("s1")],
      plans_to_approve: [projectCard("p1", { stage: "needs_me" })],
      done: { succeeded: 1, failed: 1, latest: [doneJob("ok1"), doneJob("bad1", "failed")], window_hours: 24 },
    });
    const brief = buildBrief(cmd, [projectCard("sh1")], SINCE);
    const rows = rowsOf(buildSections({ command: cmd, brief, confirmationsPending: 0, heldPending: 0, backlog: [readyItem()], shippedOpen: false, plansOpen: false }));
    const toneOf = Object.fromEntries(rows.map((r) => [r.kind, r.tone])) as Record<RowKind, string>;
    expect(toneOf).toEqual({
      ask: "warn",
      stuck: "err",
      failed: "err",
      shipped: "ok",
      merge: "neutral",
      plan: "neutral",
      job: "accent",
      session: "accent",
      ready: "neutral",
      done: "ok",
    });
  });

  it("is warn for a session that asks, and accent for a quiet session", () => {
    const asking = session("s1", { question: { text: "Allow Bash?", agent_id: null, asked_at: RECENT } });
    const cmd = command({ sessions: [asking, session("s2", { status: "not_heard_from" })] });
    expect(rowFor(cmd, "ask:session:s1").tone).toBe("warn");
    expect(rowFor(cmd, "session:s2").tone).toBe("accent");
  });
});

describe("a card ask", () => {
  const cmd = command({ needs: [needs("a1", { title: "Pick a branch", question: "Which branch?", actions: [action("answer")], repo: "tharpep/sazed", job_id: "job-9" })] });

  it("shows the question as the line and the body, with the age as the meta", () => {
    const v = view(cmd, "ask:a1");
    expect(v.title).toBe("Pick a branch");
    expect(v.line).toBe("Which branch?");
    expect(v.body).toBe("Which branch?");
    expect(v.meta).toBe("3h");
    expect(v.tag).toBe("tharpep/sazed");
  });

  it("lists repo, update age and job id as facts", () => {
    expect(view(cmd, "ask:a1").facts).toEqual([
      ["Repo", "tharpep/sazed"],
      ["Updated", "3h ago"],
      ["Job", "job-9"],
    ]);
  });

  it("tags with the project title when the card belongs to one", () => {
    const owned = command({ needs: [needs("a1", { question: "Which?", actions: [action("answer")], workstream_id: "w1", repo: "tharpep/sazed" })] });
    expect(view(owned, "ask:a1", {}, new Map([["w1", "Home watch"]])).tag).toBe("Home watch");
  });

  it("falls back to the card's next line, then to the note for its reply", () => {
    const next = command({ needs: [needs("a1", { job_status: "needs_input", next: "Pick one" })] });
    expect(view(next, "ask:a1").body).toBe("Pick one");
    const bare = command({ needs: [needs("a1", { job_status: "needs_input" })] });
    expect(view(bare, "ask:a1").body).toBe("Waits for your answer");
    const approve = command({ needs: [needs("a1", { actions: [action("approve")] })] });
    expect(view(approve, "ask:a1").body).toBe("Waits for your approval");
  });

  it("says a dispatch ask is answered in its plan, and names the plan", () => {
    const dispatch = command({ needs: [needs("dispatch:p26:t1:q", { kind: "dispatch", question: null, next: "", actions: [], job_status: "needs_input" })] });
    const v = view(dispatch, "ask:dispatch:p26:t1:q");
    expect(v.body).toBe("Answered in its plan");
    expect(factsOf(v).Plan).toBe("p26");
  });
});

describe("a session ask", () => {
  const asking = session("7c0e5a7e-2b1f-4f57-9a43-3d0f2f1a9c11", {
    card: { id: "item:1", title: "Session events", stage: "doing", next: "" },
    question: { text: "Allow Bash?", agent_id: null, asked_at: "2026-12-08T11:30:00Z" },
    project: { slug: "board", title: "The board" },
  });
  const cmd = command({ sessions: [asking] });

  it("shows the question with the time since it was asked", () => {
    const v = view(cmd, `ask:session:${asking.session_id}`);
    expect(v.title).toBe("Session events");
    expect(v.body).toBe("Allow Bash?");
    expect(v.line).toBe("Allow Bash?");
    expect(v.meta).toBe("30m");
    expect(v.tag).toBe("The board");
  });

  it("lists repo, branch, age, last heard and the short session id as facts", () => {
    expect(view(cmd, `ask:session:${asking.session_id}`).facts).toEqual([
      ["Repo", "tharpep/sazed"],
      ["Branch", "feature/x"],
      ["Started", "2h 00m ago"],
      ["Last heard", "last heard 2 min ago"],
      ["Session", "7c0e5a7e"],
    ]);
  });

  it("says a question is waiting in the terminal when its text is empty, and tags by repo without a project", () => {
    const blank = session("s2", { question: { text: "", agent_id: null, asked_at: RECENT } });
    const v = view(command({ sessions: [blank] }), "ask:session:s2");
    expect(v.body).toBe("A question is waiting in the terminal.");
    expect(v.tag).toBe("sazed");
  });
});

describe("a failed job", () => {
  it("says Failed with its repo, and shows the job in its facts", () => {
    const cmd = command({ done: { succeeded: 0, failed: 1, latest: [doneJob("bad1", "failed")], window_hours: 24 } });
    const v = view(cmd, "failed:bad1");
    expect(v.title).toBe("bad1");
    expect(v.line).toBe("Failed · tharpep/sazed");
    expect(v.body).toBe("Failed · tharpep/sazed");
    expect(v.meta).toBe("2h");
    expect(v.tag).toBe("tharpep/sazed");
    expect(v.facts.map(([label]) => label)).toEqual(["Repo", "Finished", "Job"]);
    expect(factsOf(v).Repo).toBe("tharpep/sazed");
    expect(factsOf(v).Finished).toMatch(/^\d\d:\d\d$/);
    expect(factsOf(v).Job).toBe("bad1");
  });

  it("says Timed out for a job that ran out of time", () => {
    const cmd = command({ done: { succeeded: 0, failed: 1, latest: [doneJob("slow1", "timed_out")], window_hours: 24 } });
    expect(view(cmd, "failed:slow1").line).toBe("Timed out · tharpep/sazed");
  });
});

describe("a done job", () => {
  it("shows its repo as the line and has no body", () => {
    const cmd = command({ done: { succeeded: 1, failed: 0, latest: [doneJob("ok1")], window_hours: 24 } });
    const v = view(cmd, "done:ok1");
    expect(v.line).toBe("tharpep/sazed");
    expect(v.body).toBeNull();
    expect(v.tag).toBe("tharpep/sazed");
  });
});

describe("the facts rows when a PR is present", () => {
  const withPr = command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed", pr: pr() })] });

  it("names the pull request and how many checks passed", () => {
    const facts = factsOf(view(withPr, "merge:m1"));
    expect(facts["Pull request"]).toBe("sazed#12");
    expect(facts.Checks).toBe("3 of 4 passed");
  });

  it("puts the pull request after the repo and before the checks and update time", () => {
    expect(view(withPr, "merge:m1").facts.map(([label]) => label)).toEqual(["Repo", "Pull request", "Checks", "Updated"]);
  });

  it("uses the merge call as the body of a ready-to-merge card", () => {
    const v = view(withPr, "merge:m1");
    expect(v.body).toBe("No review. Checks 3 of 4 passed.");
    expect(v.line).toBe("No review. Checks 3 of 4 passed.");
  });

  it("leaves checks out when none are reported", () => {
    const none = command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed", pr: pr({ checks: null }) })] });
    expect(factsOf(view(none, "merge:m1"))).not.toHaveProperty("Checks");
    const zero = command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed", pr: pr({ checks: { state: "none", passed: 0, total: 0, runs: [] } }) })] });
    expect(factsOf(view(zero, "merge:m1"))).not.toHaveProperty("Checks");
  });

  it("names the pull request from the card's number when no snapshot has arrived", () => {
    const bare = command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed", pr: null, pr_number: 7, next: "Ready to merge" })] });
    const v = view(bare, "merge:m1");
    expect(factsOf(v)["Pull request"]).toBe("sazed#7");
    expect(v.body).toBe("Ready to merge");
  });

  it("has no pull request row without a PR", () => {
    const none = command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed" })] });
    expect(factsOf(view(none, "merge:m1"))).not.toHaveProperty("Pull request");
  });

  it("names the pull request on a shipped card", () => {
    const shipped = projectCard("sh1", { repo: "tharpep/sazed", pr: pr(), job_id: "job-3" });
    const v = view(command(), "shipped:sh1", { cards: [shipped] });
    expect(v.line).toBe("sazed#12");
    expect(v.meta).toBe("3h");
    expect(v.facts.map(([label]) => label)).toEqual(["Repo", "Pull request", "Shipped", "Job"]);
    expect(factsOf(v)["Pull request"]).toBe("sazed#12");
  });

  it("says Marked done for a shipped card with no pull request", () => {
    const v = view(command(), "shipped:sh1", { cards: [projectCard("sh1", { next: "Wrapped up" })] });
    expect(v.line).toBe("Marked done");
    expect(v.body).toBe("Wrapped up");
  });
});

describe("a ready-to-merge card's label and snapshot warning", () => {
  const passing = { state: "passing", passed: 4, total: 4, runs: [] };
  const mergeView = (over: Partial<PrSnapshot>, card: Partial<NeedsCard> = {}) =>
    view(command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed", pr: pr({ checks: passing, ...over }), ...card })] }), "merge:m1");

  it("labels a reviewed PR and names it", () => {
    const v = mergeView({ review: { verdict: "approve", source: null, url: "" } });
    expect(v.mergeLabel).toEqual({ label: "Ready to merge · reviewed", pr: "sazed#12" });
  });

  it("labels a PR with no review", () => {
    expect(mergeView({}).mergeLabel).toEqual({ label: "Ready to merge · no review", pr: "sazed#12" });
  });

  it("warns that the snapshot is old once it passes the limit", () => {
    expect(mergeView({ fetched_at: "2026-12-08T11:40:00Z" }).snapshotWarn).toBe("snapshot 20 min old");
    expect(mergeView({ fetched_at: "2026-12-08T09:00:00Z" }).snapshotWarn).toBe("snapshot 3h old");
  });

  it("has no warning for a fresh snapshot or one never fetched", () => {
    expect(mergeView({ fetched_at: "2026-12-08T11:58:00Z" })).not.toHaveProperty("snapshotWarn");
    expect(mergeView({ fetched_at: null })).not.toHaveProperty("snapshotWarn");
  });

  it("has neither label nor warning for a card with no PR", () => {
    const v = view(command({ needs: [needs("m1", { actions: [action("merge")], repo: "tharpep/sazed", pr: null, pr_number: 7, next: "Ready to merge" })] }), "merge:m1");
    expect(v).not.toHaveProperty("mergeLabel");
    expect(v).not.toHaveProperty("snapshotWarn");
  });

  it("has neither label nor warning when the PR is not ready to merge", () => {
    const v = mergeView({ checks: { state: "failing", passed: 1, total: 4, runs: [] }, fetched_at: "2026-12-08T09:00:00Z" });
    expect(v).not.toHaveProperty("mergeLabel");
    expect(v).not.toHaveProperty("snapshotWarn");
  });
});

describe("a plan to approve", () => {
  it("says where the plan is and that approving starts nothing", () => {
    const cmd = command({ plans_to_approve: [projectCard("p1", { stage: "needs_me", plan_section: "4", plan_version: 3, repo: "tharpep/sazed" })] });
    const v = view(cmd, "plan:p1");
    expect(v.body).toBe("Section 4, v3. Approving does not start it.");
    expect(v.facts).toEqual([
      ["Repo", "tharpep/sazed"],
      ["Plan section", "4"],
      ["Plan version", "v3"],
      ["Updated", "3h ago"],
    ]);
  });

  it("drops the place when the card has none", () => {
    const v = view(command({ plans_to_approve: [projectCard("p1", { stage: "needs_me" })] }), "plan:p1");
    expect(v.body).toBe("Approving does not start it.");
  });
});

describe("a running job", () => {
  it("shows the first step, the elapsed time and the agent", () => {
    const v = view(command({ working: [working("j1")] }), "job:j1");
    expect(v.line).toBe("Reading the diff");
    expect(v.body).toBe("Reading the diff");
    expect(v.meta).toBe("2m05s");
    expect(v.tag).toBe("tharpep/sazed");
    expect(v.facts).toEqual([
      ["Repo", "tharpep/sazed"],
      ["Agent", "Claude Code · opus"],
      ["Running for", "2m05s"],
      ["Job", "j1"],
    ]);
  });

  it("says Queued for a queued job and tags a repoless one by its plan", () => {
    const queued = working("j2", { status: "queued", repo: null, plan: "p26", steps: [] });
    const v = view(command({ working: [queued] }), "job:j2");
    expect(v.meta).toBe("queued");
    expect(v.tag).toBe("plan p26");
    expect(factsOf(v).Status).toBe("Queued");
    expect(factsOf(v)).not.toHaveProperty("Running for");
  });
});

describe("a session", () => {
  it("shows what it is doing, falling back to when it was last heard", () => {
    const doing = view(command({ sessions: [session("s1", { doing: "Fixing the tests" })] }), "session:s1");
    expect(doing.body).toBe("Fixing the tests");
    expect(doing.title).toBe("feature/x");
    expect(doing.meta).toBe("2h 00m");
    const idle = view(command({ sessions: [session("s2")] }), "session:s2");
    expect(idle.body).toBe("last heard 2 min ago");
  });

  it("shows the warning line for a quiet session", () => {
    const v = view(command({ sessions: [session("s1", { status: "not_heard_from", doing: "Fixing the tests" })] }), "session:s1");
    expect(v.body).toBe("not heard from · last heard 2 min ago");
  });
});

describe("a ready item", () => {
  it("shows its type, repo and effort, with the rank as the meta", () => {
    const v = view(command(), "ready:r1", { backlog: [readyItem({ why: "It blocks the board" })] });
    expect(v.line).toBe("Bug · sazed · M");
    expect(v.meta).toBe("#2");
    expect(v.tag).toBe("sazed");
    expect(v.body).toBe("It blocks the board");
    expect(v.facts).toEqual([
      ["Type", "Bug"],
      ["Repo", "sazed"],
      ["Effort", "M"],
      ["Impact", "high"],
    ]);
  });

  it("uses the summary when there is no reason", () => {
    expect(view(command(), "ready:r1", { backlog: [readyItem({ summary: "A short summary" })] }).body).toBe("A short summary");
  });
});
