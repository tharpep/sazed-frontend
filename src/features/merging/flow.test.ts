import { describe, expect, it } from "vitest";

import type { MergeRefusal, MergeView } from "@/api/merging";

import { flowReducer, FRESH, phaseOf, pollEvery, type Flow, type FlowEvent } from "./flow";
import { HEAD, mergedView, mergeView, NEWER, undoFirstView } from "./mergeFixtures";

const run = (flow: Flow, ...events: FlowEvent[]) => events.reduce(flowReducer, flow);
const read = (view: MergeView, at = 0): FlowEvent => ({ type: "read", view, at });
const press = (head = HEAD) => ({ type: "merge", head, at: 0 }) as FlowEvent;
const failed = (refusal: MergeRefusal | null, at = 0): FlowEvent => ({ type: "mergeFailed", refusal, at });

const opened = run(FRESH, read(mergeView()));
const merging = run(opened, { type: "ask" }, press());
const sending = mergeView({ can_merge: false, blocked: "sending" });
const unreadable = (flow: Flow, from: number, to: number): Flow =>
  from > to ? flow : unreadable(run(flow, { type: "readFailed", at: from }), from + 5_000, to);
const newer = mergeView({ head_sha: NEWER, changes: ["The front page opens with the soup.", "The old photos are gone."] });

describe("a press on its way", () => {
  it.each([
    ["merging", merging],
    ["looking", run(merging, failed(null))],
    ["undoing", run(FRESH, read(mergedView()), { type: "askUndo" }, { type: "undo" })],
  ])("is not sent again while %s", (_name, busy) => {
    for (const event of [{ type: "ask" }, press(), { type: "undo" }, { type: "askUndo" }, { type: "leave" }] as FlowEvent[]) {
      if (event.type === "leave" && busy.press === "looking") continue;
      expect(flowReducer(busy, event)).toBe(busy);
    }
  });
});

describe("the commit that is sent", () => {
  it("is the one on screen when Merge was asked, and a newer one needs asking again", () => {
    const asked = run(opened, { type: "ask" });
    expect(run(asked, press()).sent).toBe(HEAD);

    const moved = run(asked, read(newer));
    expect(phaseOf(moved)).toBe("ready");
    for (const head of [HEAD, NEWER]) expect(flowReducer(moved, press(head))).toBe(moved);
    expect(run(moved, { type: "ask" }, press(NEWER)).sent).toBe(NEWER);
  });

  it("stays what was sent when a newer view arrives during the merge", () => {
    const after = run(merging, read(newer));
    expect([after.press, after.sent, after.view?.head_sha]).toEqual(["merging", HEAD, HEAD]);
  });

  it("is not sent by Try again once the head moved", () => {
    const offline = run(merging, failed({ code: "not_merged" }));
    expect(run(offline, press()).press).toBe("merging");
    const moved = run(offline, read(newer));
    for (const head of [HEAD, NEWER]) expect(flowReducer(moved, press(head))).toBe(moved);
  });

  it("shows another head as changed, with what is new and the old review marked", () => {
    const after = run(opened, read(newer));
    expect(after.outcome).toEqual({ kind: "changed", overtaken: false });
    expect(after.changed).toEqual({ fresh: ["The old photos are gone."], reviewStale: true });
  });
});

describe("merged", () => {
  const merged = run(merging, { type: "merged", view: mergedView(), at: 1 });

  it("never goes back to open on a later read", () => {
    for (const view of [mergeView(), sending, newer]) {
      const after = run(merged, read(view, 2));
      expect(after.view?.state).toBe("merged");
      expect(phaseOf(after)).toBe("waiting");
    }
  });

  it.each<[string, MergeRefusal]>([
    ["blocked", { code: "blocked", reason: "sending", view: sending }],
    ["refused", { code: "refused", reason: "Merge already in progress", view: mergeView() }],
    ["changed", { code: "changed", view: newer }],
  ])("never goes back to open on a %s answer that comes after a read said merged", (_name, refusal) => {
    const after = run(merging, read(mergedView(), 1), failed(refusal, 2));
    expect(after.view?.state).toBe("merged");
  });

  it("is not claimed by an answer to the press that does not say merged", () => {
    const after = run(merging, { type: "merged", view: mergeView(), at: 1 });
    expect(phaseOf(after)).toBe("looking");
  });
});

describe("a merge that was not answered with merged", () => {
  it.each<[string, MergeRefusal | null, string, boolean]>([
    ["changed", { code: "changed", view: newer }, "ready", false],
    ["blocked by checks", { code: "blocked", reason: "failing", view: mergeView({ can_merge: false, blocked: "failing" }) }, "failing", false],
    ["blocked by a conflict", { code: "blocked", reason: "conflict", view: mergeView({ can_merge: false, blocked: "conflict" }) }, "conflict", false],
    ["blocked by another send", { code: "blocked", reason: "sending", view: sending }, "looking", true],
    ["refused", { code: "refused", reason: "Not up to date", view: mergeView() }, "refused", false],
    ["not_merged", { code: "not_merged" }, "offline", false],
    ["unknown", { code: "unknown" }, "looking", true],
    ["a timeout or no connection", null, "looking", true],
  ])("%s", (_name, refusal, phase, looks) => {
    const after = run(merging, failed(refusal));
    expect(phaseOf(after)).toBe(phase);
    expect(pollEvery(after) === 5_000).toBe(looks);
    if (phase !== "offline" && phase !== "refused") expect(flowReducer(after, press())).toBe(after);
  });

  it.each([
    ["GitHub's answer", run(merging, failed({ code: "refused", reason: "Not up to date", view: mergeView() }))],
    ["a later read", run(FRESH, read(mergeView({ refused: "Not up to date" })))],
  ])("sends the head on screen at once on Try again after a refusal from %s", (_name, refused) => {
    expect(phaseOf(refused)).toBe("refused");
    expect(flowReducer(refused, press(NEWER))).toBe(refused);
    const again = run(refused, press());
    expect([again.press, again.sent]).toEqual(["merging", HEAD]);
  });

  it("asks first when the refused commit is new on this screen", () => {
    const changed = run(opened, read({ ...newer, refused: "Not up to date" }));
    expect([phaseOf(changed), changed.outcome?.kind]).toEqual(["ready", "changed"]);
    expect(flowReducer(changed, press(NEWER))).toBe(changed);
    const again = run(changed, { type: "ask" }, read({ ...newer, refused: "Not up to date" }, 1), press(NEWER));
    expect([again.press, again.sent]).toEqual(["merging", NEWER]);
  });

  it("does not try a refused one again when it can't be merged", () => {
    const refused = run(FRESH, read(mergeView({ refused: "Not up to date", can_merge: false })));
    expect(flowReducer(refused, press())).toBe(refused);
  });

  it("has Merge off with no head", () => {
    const headless = run(FRESH, read(undoFirstView({ checks: mergeView().checks, blocked: null })));
    expect(flowReducer(headless, { type: "ask" })).toBe(headless);
  });

  it("says a changed refusal overtook the press", () => {
    expect(run(merging, failed({ code: "changed", view: newer })).outcome).toEqual({ kind: "changed", overtaken: true });
  });

  it("keeps GitHub's reason when the view does not carry it", () => {
    const after = run(merging, failed({ code: "refused", reason: "Not up to date", view: mergeView() }));
    expect(after.view?.refused).toBe("Not up to date");
  });
});

describe("looking whether it was merged", () => {
  const looking = run(merging, failed(null, 1_000));

  it("starts from the server's sending on a fresh card", () => {
    const fresh = run(FRESH, read(sending));
    expect(phaseOf(fresh)).toBe("looking");
    expect(pollEvery(fresh)).toBe(5_000);
    expect(flowReducer(fresh, { type: "ask" })).toBe(fresh);
  });

  it("says nothing was merged once the pull request is open and no longer sending", () => {
    const after = run(looking, read(sending, 2_000), read(mergeView(), 30_000));
    expect(phaseOf(after)).toBe("offline");
    expect(after.outcome).toEqual({ kind: "offline", answering: true });
  });

  it("says it was merged when the read says so", () => {
    const after = run(looking, read(mergedView(), 2_000));
    expect(after.outcome).toEqual({ kind: "lost" });
    expect(phaseOf(after)).toBe("waiting");
  });

  it("gives up after 90 s without a readable view, and allows no press", () => {
    expect(phaseOf(unreadable(looking, 6_000, 86_000))).toBe("looking");
    const gone = unreadable(looking, 6_000, 101_000);
    expect(phaseOf(gone)).toBe("unknown");
    for (const event of [{ type: "ask" }, press()] as FlowEvent[]) expect(flowReducer(gone, event)).toBe(gone);
  });

  it("counts the 90 s from the last readable view", () => {
    const heard = run(unreadable(looking, 6_000, 56_000), read(sending, 60_000));
    expect(phaseOf(unreadable(heard, 65_000, 145_000))).toBe("looking");
    expect(phaseOf(unreadable(heard, 65_000, 165_000))).toBe("unknown");
  });
});

describe("how often the view is read", () => {
  const live = { state: "live" as const, at: null, url: null };

  it.each<[string, Flow, number | null]>([
    ["ready", opened, null],
    ["merging", merging, null],
    ["checks running", run(FRESH, read(mergeView({ checks: { state: "running", passed: 0, total: 1, failed: [] } }))), 15_000],
    ["waiting to go live", run(FRESH, read(mergedView())), 10_000],
    ["live", run(FRESH, read(mergedView({ live }))), null],
    ["closed", run(FRESH, read(mergeView({ state: "closed", can_merge: false }))), null],
  ])("%s", (_name, flow, every) => {
    expect(pollEvery(flow)).toBe(every);
  });
});

describe("after the merge", () => {
  const waiting = run(FRESH, read(mergedView()));
  const followed = (state: "live" | "failed" | "none"): FlowEvent => ({
    type: "followed",
    live: { state, at: null, url: null },
    undo: null,
    at: 1,
  });

  it.each([
    ["live", "live"],
    ["failed", "stuck"],
    ["none", "merged"],
  ] as const)("follows to %s", (state, phase) => {
    const after = run(waiting, followed(state));
    expect(phaseOf(after)).toBe(phase);
    expect(pollEvery(after)).toBeNull();
    expect(flowReducer(opened, followed(state))).toBe(opened);
  });

  it("takes it back once, after asking", () => {
    expect(flowReducer(waiting, { type: "undo" })).toBe(waiting);
    const undone = run(waiting, { type: "askUndo" }, { type: "undo" }, { type: "undone", card: "item:card-2" });
    expect(undone.view?.undo).toBe("item:card-2");
    expect(flowReducer(undone, { type: "askUndo" })).toBe(undone);
  });
});
