import { describe, expect, it } from "vitest";

import type { BacklogItem } from "@/api/backlog";
import type { CardAction, CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";

import { buildBrief } from "./brief";
import {
  buildSections,
  desktopCounts,
  jobKey,
  neighbourKey,
  nothingNew,
  resolveKey,
  PLANS_SHOWN,
  rowsOf,
  selectedRow,
  SHIPPED_SHOWN,
  type Section,
  type SectionId,
} from "./desktopList";

const SINCE = Date.parse("2026-12-05T08:00:00Z");
const AFTER = "2026-12-05T10:00:00Z";

const action = (id: CardAction["id"]): CardAction => ({ id, label: id, takes_text: id === "answer" || id === "steer" });

function needs(id: string, over: Partial<NeedsCard> = {}): NeedsCard {
  return { id, kind: "job", title: id, stage: "needs_me", next: "", actions: [], question: null, job_status: null, ...over } as NeedsCard;
}

const asking = (id: string) => needs(id, { question: "Which branch?", actions: [action("answer")] });
const stuckCard = (id: string) => needs(id, { next: "Waiting on CI" });
const mergeCard = (id: string) => needs(id, { actions: [action("merge")], next: "Ready to merge" });

function session(id: string, over: Partial<Session> = {}): Session {
  return { session_id: id, repo: "sazed", branch: "main", card: null, question: null, status: "running", started_at: AFTER, ...over } as Session;
}

function working(id: string, over: Partial<WorkingJob> = {}): WorkingJob {
  return { kind: "job", job_id: id, title: id, status: "running", agent: "claude", steps: [], ...over } as WorkingJob;
}

function doneJob(id: string, status: DoneJob["status"] = "succeeded", finishedAt = AFTER): DoneJob {
  return { job_id: id, title: id, status, repo: "tharpep/sazed", finished_at: finishedAt };
}

function shipped(id: string, doneAt = AFTER): ProjectCard {
  return { id, title: id, stage: "done", done_at: doneAt } as ProjectCard;
}

const plan = (id: string) => ({ id, title: id, stage: "needs_me" }) as ProjectCard;

function item(id: string, rank: number | null, status: BacklogItem["status"] = "new"): BacklogItem {
  return { id, title: id, status, rank, repos: [], type: "idea" } as unknown as BacklogItem;
}

function command(over: Partial<CommandSummary> = {}): CommandSummary {
  return { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, ...over };
}

interface Opts {
  cards?: ProjectCard[];
  confirmationsPending?: number;
  heldPending?: number;
  backlog?: BacklogItem[] | null;
  shippedOpen?: boolean;
  plansOpen?: boolean;
}

function sectionsFor(
  cmd: CommandSummary,
  { cards = [], confirmationsPending = 0, heldPending = 0, backlog = null, shippedOpen = false, plansOpen = false }: Opts = {},
): Section[] {
  return buildSections({ command: cmd, brief: buildBrief(cmd, cards, SINCE), confirmationsPending, heldPending, backlog, shippedOpen, plansOpen });
}

const ids = (sections: Section[]): SectionId[] => sections.map((s) => s.id);
const keys = (section: Section | undefined): string[] => (section?.rows ?? []).map((r) => r.key);
const byId = (sections: Section[], id: SectionId) => sections.find((s) => s.id === id);

const everything = (): { cmd: CommandSummary; opts: Opts } => ({
  cmd: command({
    needs: [asking("ask1"), stuckCard("stuck1"), mergeCard("merge1")],
    working: [working("run1")],
    sessions: [session("s1")],
    plans_to_approve: [plan("plan1")],
    ready_to_start: 2,
    done: { succeeded: 1, failed: 1, latest: [doneJob("ok1"), doneJob("bad1", "failed")], window_hours: 24 },
  }),
  opts: { cards: [shipped("ship1")], confirmationsPending: 1, backlog: [item("r1", 1)] },
});

describe("buildSections order", () => {
  it("lists Asks you, Failed or stuck, Shipped, Waiting, Running, Ready, Done in that order", () => {
    const { cmd, opts } = everything();
    const sections = sectionsFor(cmd, opts);
    expect(ids(sections)).toEqual(["asks", "stuck", "shipped", "waiting", "running", "ready", "done"]);
    expect(sections.map((s) => s.title)).toEqual(["Asks you", "Failed or stuck", "Shipped", "Waiting", "Running", "Ready", "Done"]);
  });

  it("puts card asks before session asks, and failed jobs after stuck cards", () => {
    const cmd = command({
      needs: [asking("a1"), stuckCard("st1")],
      sessions: [session("s1", { question: { text: "Allow Bash?", agent_id: null, asked_at: AFTER } })],
      done: { succeeded: 0, failed: 1, latest: [doneJob("bad1", "failed")], window_hours: 24 },
    });
    const sections = sectionsFor(cmd);
    expect(keys(byId(sections, "asks"))).toEqual(["ask:a1", "ask:session:s1"]);
    expect(keys(byId(sections, "stuck"))).toEqual(["stuck:st1", "failed:bad1"]);
  });
});

describe("empty sections", () => {
  it("hides every section when there is nothing", () => {
    expect(sectionsFor(command())).toEqual([]);
  });

  it("keeps only the sections that hold something", () => {
    expect(ids(sectionsFor(command({ working: [working("run1")] })))).toEqual(["running"]);
    expect(ids(sectionsFor(command({ needs: [asking("a1")] }), { backlog: [item("r1", 1)] }))).toEqual(["asks", "ready"]);
  });

  it("leaves Ready out until the backlog has loaded", () => {
    expect(ids(sectionsFor(command(), { backlog: null }))).toEqual([]);
    expect(ids(sectionsFor(command(), { backlog: [item("r1", 1)] }))).toEqual(["ready"]);
  });

  it("leaves a failed job that is already a card on the board out of Failed or stuck", () => {
    const cmd = command({
      needs: [needs("c1", { job_id: "bad1", job_status: "failed" })],
      done: { succeeded: 0, failed: 1, latest: [doneJob("bad1", "failed")], window_hours: 24 },
    });
    const sections = sectionsFor(cmd);
    expect(keys(byId(sections, "stuck"))).toEqual(["stuck:c1"]);
    expect(ids(sections)).not.toContain("done");
  });

  it("moves a failed job from before the marker to Done instead of Failed or stuck", () => {
    const cmd = command({ done: { succeeded: 0, failed: 1, latest: [doneJob("old", "failed", "2026-12-05T07:00:00Z")], window_hours: 24 } });
    const sections = sectionsFor(cmd);
    expect(ids(sections)).toEqual(["done"]);
    expect(byId(sections, "done")?.rows.map((r) => [r.key, r.tone, r.state])).toEqual([["failed:old", "err", "Failed"]]);
  });

  it("leaves a succeeded job out of Done while its card waits or has shipped", () => {
    const cmd = command({
      needs: [needs("m1", { job_id: "ok1" })],
      done: { succeeded: 3, failed: 0, latest: [doneJob("ok1"), doneJob("ok2"), doneJob("ok3")], window_hours: 24 },
    });
    const sections = sectionsFor(cmd, { cards: [{ ...shipped("s1"), job_id: "ok2" }] });
    expect(keys(byId(sections, "done"))).toEqual(["done:ok3"]);
  });

  it("shows a failed job after the marker once, under Failed or stuck", () => {
    const cmd = command({ done: { succeeded: 0, failed: 1, latest: [doneJob("bad1", "failed")], window_hours: 24 } });
    expect(ids(sectionsFor(cmd))).toEqual(["stuck"]);
  });
});

describe("the confirmations row", () => {
  it("is present only when approvals are pending", () => {
    const cmd = command({ needs: [asking("a1")] });
    expect(byId(sectionsFor(cmd, { confirmationsPending: 0 }), "asks")?.extras).toEqual([]);
    const pending = byId(sectionsFor(cmd, { confirmationsPending: 3 }), "asks");
    expect(pending?.extras).toEqual([{ key: "extra:confirmations", kind: "confirmations", count: 3 }]);
  });

  it("counts asks and confirmations together, and keeps Asks you when only confirmations wait", () => {
    const sections = sectionsFor(command({ needs: [asking("a1")] }), { confirmationsPending: 2 });
    expect(byId(sections, "asks")?.count).toBe(3);
    const only = sectionsFor(command(), { confirmationsPending: 2 });
    expect(ids(only)).toEqual(["asks"]);
    expect(only[0].rows).toEqual([]);
    expect(only[0].count).toBe(2);
  });

  it("counts a held action once in Asks you and draws no confirmations row for it", () => {
    const cmd = command({ needs: [asking("a1")] });
    const without = byId(sectionsFor(cmd), "asks");
    const held = byId(sectionsFor(cmd, { heldPending: 1 }), "asks");
    expect(held?.count).toBe((without?.count ?? 0) + 1);
    expect(held?.extras).toEqual([]);
  });

  it("counts held actions beside confirmations, with the row showing the confirmations alone", () => {
    const sections = sectionsFor(command({ needs: [asking("a1")] }), { confirmationsPending: 2, heldPending: 3 });
    const asks = byId(sections, "asks");
    expect(asks?.count).toBe(6);
    expect(asks?.extras).toEqual([{ key: "extra:confirmations", kind: "confirmations", count: 2 }]);
  });
});

describe("Shipped", () => {
  const cards = (n: number) => Array.from({ length: n }, (_, i) => shipped(`s${i}`, `2026-12-05T${String(10 + i).padStart(2, "0")}:00:00Z`));

  it("shows five, newest first, then a N more row", () => {
    expect(SHIPPED_SHOWN).toBe(5);
    const section = byId(sectionsFor(command(), { cards: cards(8) }), "shipped")!;
    expect(keys(section)).toEqual(["shipped:s7", "shipped:s6", "shipped:s5", "shipped:s4", "shipped:s3"]);
    expect(section.extras).toEqual([{ key: "extra:moreShipped", kind: "moreShipped", count: 3 }]);
    expect(section.count).toBe(8);
  });

  it("expands to every card and drops the more row", () => {
    const section = byId(sectionsFor(command(), { cards: cards(8), shippedOpen: true }), "shipped")!;
    expect(section.rows).toHaveLength(8);
    expect(section.extras).toEqual([]);
  });

  it("has no more row at five or fewer", () => {
    expect(byId(sectionsFor(command(), { cards: cards(5) }), "shipped")?.extras).toEqual([]);
    expect(byId(sectionsFor(command(), { cards: cards(2) }), "shipped")?.rows).toHaveLength(2);
  });

  it("leaves out cards done before the marker", () => {
    expect(sectionsFor(command(), { cards: [shipped("old", "2026-12-05T07:00:00Z")] })).toEqual([]);
  });
});

describe("Waiting", () => {
  it("holds merge cards, then plans, then one ready-to-start row", () => {
    const cmd = command({ needs: [mergeCard("m1"), mergeCard("m2")], plans_to_approve: [plan("p1")], ready_to_start: 4 });
    const waiting = byId(sectionsFor(cmd), "waiting")!;
    expect(keys(waiting)).toEqual(["merge:m1", "merge:m2", "plan:p1"]);
    expect(waiting.extras).toEqual([{ key: "extra:readyToStart", kind: "readyToStart", count: 4 }]);
    expect(waiting.count).toBe(7);
  });

  it("shows the ready-to-start row alone, and no row when none are ready", () => {
    const alone = byId(sectionsFor(command({ ready_to_start: 1 })), "waiting")!;
    expect(alone.rows).toEqual([]);
    expect(alone.extras).toHaveLength(1);
    expect(byId(sectionsFor(command({ plans_to_approve: [plan("p1")] })), "waiting")?.extras).toEqual([]);
  });
});

describe("Waiting plan cap", () => {
  const plans = (n: number) => Array.from({ length: n }, (_, i) => plan(`p${i + 1}`));
  const five = () => command({ needs: [mergeCard("m1"), mergeCard("m2")], plans_to_approve: plans(5), ready_to_start: 4 });

  it("shows the merge cards then three plans, with a morePlans row before readyToStart", () => {
    expect(PLANS_SHOWN).toBe(3);
    const waiting = byId(sectionsFor(five()), "waiting")!;
    expect(keys(waiting)).toEqual(["merge:m1", "merge:m2", "plan:p1", "plan:p2", "plan:p3"]);
    expect(waiting.extras).toEqual([
      { key: "extra:morePlans", kind: "morePlans", count: 2 },
      { key: "extra:readyToStart", kind: "readyToStart", count: 4 },
    ]);
  });

  it("shows every plan and no morePlans row when plansOpen is true", () => {
    const waiting = byId(sectionsFor(five(), { plansOpen: true }), "waiting")!;
    expect(keys(waiting)).toEqual(["merge:m1", "merge:m2", "plan:p1", "plan:p2", "plan:p3", "plan:p4", "plan:p5"]);
    expect(waiting.extras).toEqual([{ key: "extra:readyToStart", kind: "readyToStart", count: 4 }]);
  });

  it.each([0, 1, 2, 3])("has no morePlans row with %i plans", (n) => {
    const waiting = byId(sectionsFor(command({ plans_to_approve: plans(n) })), "waiting");
    expect(keys(waiting)).toEqual(plans(n).map((p) => `plan:${p.id}`));
    expect((waiting?.extras ?? []).map((e) => e.kind)).not.toContain("morePlans");
  });

  it("shows a morePlans row alone with a single hidden plan beyond the cap", () => {
    const waiting = byId(sectionsFor(command({ plans_to_approve: plans(4) })), "waiting")!;
    expect(keys(waiting)).toHaveLength(3);
    expect(waiting.extras).toEqual([{ key: "extra:morePlans", kind: "morePlans", count: 1 }]);
  });

  it("never caps the merge cards", () => {
    const cmd = command({ needs: [mergeCard("m1"), mergeCard("m2"), mergeCard("m3"), mergeCard("m4"), mergeCard("m5")], plans_to_approve: plans(5) });
    const waiting = byId(sectionsFor(cmd), "waiting")!;
    expect(keys(waiting).filter((k) => k.startsWith("merge:"))).toHaveLength(5);
    expect(keys(waiting).filter((k) => k.startsWith("plan:"))).toHaveLength(3);
  });

  it("keeps the Waiting count at the full total whether or not plans are open", () => {
    const closed = byId(sectionsFor(five()), "waiting")!;
    const open = byId(sectionsFor(five(), { plansOpen: true }), "waiting")!;
    expect(closed.count).toBe(11);
    expect(open.count).toBe(11);
  });

  it("is never the target of neighbourKey", () => {
    const sections = sectionsFor(five());
    const all = rowsOf(sections).map((r) => r.key);
    expect(sections.flatMap((s) => s.extras.map((e) => e.key))).toContain("extra:morePlans");
    for (const key of all) {
      expect(neighbourKey(sections, key, 1)).not.toBe("extra:morePlans");
      expect(neighbourKey(sections, key, -1)).not.toBe("extra:morePlans");
    }
    expect(neighbourKey(sections, "plan:p3", 1)).toBe(all[all.indexOf("plan:p3") + 1] ?? "plan:p3");
  });
});

describe("Running", () => {
  it("lists jobs, then sessions, and keys a job without an id by its plan and task", () => {
    const cmd = command({
      working: [working("j1"), working("", { job_id: undefined, kind: "dispatch", plan: "p26", task: "t1" })],
      sessions: [session("s1")],
    });
    expect(keys(byId(sectionsFor(cmd), "running"))).toEqual(["job:j1", "job:p26:t1", "session:s1"]);
    expect(jobKey({ job_id: undefined, plan: "p26", task: "t1" })).toBe("job:p26:t1");
    expect(jobKey({ job_id: "j1", plan: "p26", task: "t1" })).toBe("job:j1");
  });
});

describe("Ready and Done", () => {
  it("shows the top three ranked and links the rest as a more row", () => {
    const backlog = [item("r5", 5), item("r1", 1), item("r3", 3), item("r2", 2), item("r4", 4), item("unranked", null)];
    const ready = byId(sectionsFor(command(), { backlog }), "ready")!;
    expect(keys(ready)).toEqual(["ready:r1", "ready:r2", "ready:r3"]);
    expect(ready.count).toBe(6);
    expect(ready.extras).toEqual([{ key: "extra:moreReady", kind: "moreReady", count: 3 }]);
  });

  it("counts only open items and has no more row when all are shown", () => {
    const ready = byId(sectionsFor(command(), { backlog: [item("r1", 1), item("gone", 2, "dismissed")] }), "ready")!;
    expect(ready.count).toBe(1);
    expect(ready.extras).toEqual([]);
  });

  it("keeps the day's failed jobs beside succeeded ones, in the command's order", () => {
    const cmd = command({ done: { succeeded: 2, failed: 1, latest: [doneJob("ok1"), doneJob("bad1", "timed_out", "2026-12-05T07:00:00Z"), doneJob("ok2")], window_hours: 24 } });
    const done = byId(sectionsFor(cmd), "done");
    expect(keys(done)).toEqual(["done:ok1", "failed:bad1", "done:ok2"]);
    expect(done?.rows[1].state).toBe("Timed out");
  });
});

describe("row states", () => {
  it("names the state each kind of row shows", () => {
    const cmd = command({
      needs: [asking("a1"), stuckCard("st1"), needs("st2", { job_status: "failed" }), mergeCard("m1")],
      working: [working("j1"), working("j2", { status: "queued" })],
      sessions: [session("s1"), session("s2", { status: "idle" }), session("s3", { status: "not_heard_from" })],
      plans_to_approve: [plan("p1")],
      done: {
        succeeded: 1,
        failed: 2,
        latest: [doneJob("ok1"), doneJob("f1", "failed"), doneJob("f2", "timed_out")],
        window_hours: 24,
      },
    });
    const state = Object.fromEntries(rowsOf(sectionsFor(cmd, { cards: [shipped("sh1")], backlog: [item("r1", 1)] })).map((r) => [r.key, r.state]));
    expect(state).toEqual({
      "ask:a1": "Asks you",
      "stuck:st1": "Stuck",
      "stuck:st2": "Failed",
      "failed:f1": "Failed",
      "failed:f2": "Timed out",
      "shipped:sh1": "Shipped",
      "merge:m1": "Ready to merge",
      "plan:p1": "Plan to approve",
      "job:j1": "Running",
      "job:j2": "Queued",
      "session:s1": "Running",
      "session:s3": "Not heard from",
      "session:s2": "Idle",
      "ready:r1": "Ready",
      "done:ok1": "Done",
    });
  });
});

describe("nothingNew", () => {
  it("is true when Asks you, Failed or stuck, Shipped and Waiting are all empty", () => {
    const quiet = sectionsFor(command({ working: [working("j1")], done: { succeeded: 1, failed: 0, latest: [doneJob("ok1")], window_hours: 24 } }), {
      backlog: [item("r1", 1)],
    });
    expect(ids(quiet)).toEqual(["running", "ready", "done"]);
    expect(nothingNew(quiet)).toBe(true);
    expect(nothingNew([])).toBe(true);
  });

  it.each<[string, CommandSummary, Opts]>([
    ["an ask", command({ needs: [asking("a1")] }), {}],
    ["a confirmation", command(), { confirmationsPending: 1 }],
    ["a stuck card", command({ needs: [stuckCard("st1")] }), {}],
    ["a shipped card", command(), { cards: [shipped("sh1")] }],
    ["a card ready to merge", command({ needs: [mergeCard("m1")] }), {}],
    ["a plan to approve", command({ plans_to_approve: [plan("p1")] }), {}],
    ["a card ready to start", command({ ready_to_start: 1 }), {}],
  ])("is false with %s", (_name, cmd, opts) => {
    expect(nothingNew(sectionsFor({ ...cmd, working: [working("j1")] }, opts))).toBe(false);
  });
});

describe("selection", () => {
  const { cmd, opts } = everything();
  const sections = sectionsFor(cmd, opts);
  const all = rowsOf(sections).map((r) => r.key);

  it("defaults to the first row of the first non-empty section", () => {
    expect(resolveKey(sections, null)).toBe(all[0]);
    expect(all[0]).toBe("ask:ask1");
  });

  it("skips a leading section that holds only link rows", () => {
    const linkOnly = sectionsFor(command({ working: [working("j1")] }), { confirmationsPending: 2 });
    expect(ids(linkOnly)).toEqual(["asks", "running"]);
    expect(resolveKey(linkOnly, null)).toBe("job:j1");
  });

  it("keeps a selected key that is still listed", () => {
    expect(resolveKey(sections, "merge:merge1")).toBe("merge:merge1");
  });

  it("falls back to the first row when the selected key has left", () => {
    expect(resolveKey(sections, "ask:gone")).toBe("ask:ask1");
    const without = sectionsFor(command({ working: [working("j1")] }));
    expect(resolveKey(without, "ask:ask1")).toBe("job:j1");
  });

  it("selects nothing when there are no rows", () => {
    expect(resolveKey([], null)).toBeNull();
    expect(resolveKey([], "ask:ask1")).toBeNull();
    expect(selectedRow([], null)).toBeNull();
  });

  it("returns the row for the resolved key", () => {
    expect(selectedRow(sections, "done:ok1")?.source.kind).toBe("done");
    expect(selectedRow(sections, "nope")?.key).toBe("ask:ask1");
  });
});

describe("neighbourKey", () => {
  const { cmd, opts } = everything();
  const sections = sectionsFor(cmd, opts);
  const all = rowsOf(sections).map((r) => r.key);

  it("steps down and up through rows across sections", () => {
    expect(neighbourKey(sections, all[0], 1)).toBe(all[1]);
    expect(neighbourKey(sections, all[3], -1)).toBe(all[2]);
    expect(neighbourKey(sections, "ask:ask1", 1)).toBe("stuck:stuck1");
  });

  it("walks every row once in order", () => {
    const walked = [all[0]];
    for (let i = 1; i < all.length; i++) walked.push(neighbourKey(sections, walked[i - 1], 1)!);
    expect(walked).toEqual(all);
  });

  it("stops at the first and last rows", () => {
    expect(neighbourKey(sections, all[0], -1)).toBe(all[0]);
    expect(neighbourKey(sections, all[all.length - 1], 1)).toBe(all[all.length - 1]);
  });

  it("never lands on a link row", () => {
    const linkKeys = sections.flatMap((s) => s.extras.map((e) => e.key));
    expect(linkKeys.length).toBeGreaterThan(0);
    for (const key of all) {
      expect(linkKeys).not.toContain(neighbourKey(sections, key, 1));
      expect(linkKeys).not.toContain(neighbourKey(sections, key, -1));
    }
  });

  it("steps over the link rows between two sections", () => {
    const cmd = command({ needs: [mergeCard("m1")], ready_to_start: 2, working: [working("j1")] });
    const waiting = sectionsFor(cmd);
    expect(neighbourKey(waiting, "merge:m1", 1)).toBe("job:j1");
    expect(neighbourKey(waiting, "job:j1", -1)).toBe("merge:m1");
  });

  it("goes to the first row from a key that is gone, and to null with no rows", () => {
    expect(neighbourKey(sections, "gone", 1)).toBe(all[0]);
    expect(neighbourKey(sections, null, -1)).toBe(all[0]);
    expect(neighbourKey([], null, 1)).toBeNull();
  });
});

describe("row keys", () => {
  it("are unique across rows and link rows, even where one id shows in two places", () => {
    const cmd = command({
      needs: [asking("x"), stuckCard("y"), mergeCard("z")],
      working: [working("x"), working("", { job_id: undefined, kind: "dispatch", plan: "p26", task: "t1" })],
      sessions: [session("x", { question: { text: "Allow Bash?", agent_id: null, asked_at: AFTER } })],
      plans_to_approve: [plan("x")],
      ready_to_start: 1,
      done: { succeeded: 1, failed: 1, latest: [doneJob("x"), doneJob("w", "failed")], window_hours: 24 },
    });
    const sections = sectionsFor(cmd, {
      cards: [shipped("x")],
      confirmationsPending: 1,
      backlog: [item("x", 1), item("r2", 2), item("r3", 3), item("r4", 4)],
    });
    const all = [...rowsOf(sections).map((r) => r.key), ...sections.flatMap((s) => s.extras.map((e) => e.key))];
    expect(all.length).toBeGreaterThan(10);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("desktopCounts", () => {
  it("reads asks, running and ready, leaving out ready until the backlog loads", () => {
    expect(desktopCounts(2, 1, 3)).toBe("2 asks you · 1 running · 3 ready");
    expect(desktopCounts(0, 0, null)).toBe("0 asks you · 0 running");
  });
});
