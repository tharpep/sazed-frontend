// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));

import { useNavStore } from "@/store/navStore";

import { need, payload } from "./liveFixtures";
import {
  VIEWPORTS,
  byText,
  commonAncestor,
  inOrder,
  installHarness,
  mount,
  one,
  pill,
  press,
  serve,
  tappable,
  text,
  type Viewport,
} from "./liveHarness";

const ASK = need({ kind: "question", title: "Which branch should I use?", source: "sazed" });
const HELD = need({ kind: "held", title: "Restart the proxy", source: "Held action", ref: { approval_id: "a1" } });
const CARD = need({ kind: "card", title: "Approve the job", source: "Fix the login redirect", ref: { card_id: "item:card-7" } });
const JOB = need({ kind: "job", title: "Merge or squash?", source: "Tidy the digest", ref: { card_id: "item:card-8", job_id: "job-8" } });
const DISPATCH = need({ kind: "dispatch", title: "Fix the dispatch plan", source: "sazed-worker", ref: { id: "p1:t2" } });
const PLAN_ROW = need({ kind: "plan", title: "Rework the board plan", source: "sazed", ref: { card_id: "item:card-9", plan_id: "plan-9" } });

const READY = [
  need({ kind: "card", title: "Ready to merge", source: "Add dark mode", blocking: false, ref: { card_id: "item:card-1" } }),
  need({ kind: "card", title: "Ready to merge", source: "Cache the board", blocking: false, ref: { card_id: "item:card-2" } }),
];
const PLANS = [
  need({ kind: "plan", title: "Plan one title", source: "sazed", blocking: false, ref: { card_id: "item:card-3", plan_id: "plan-1" } }),
  need({ kind: "plan", title: "Plan two title", source: "sazed-frontend", blocking: false, ref: { card_id: "item:card-4", plan_id: "plan-2" } }),
];
const CONFIRMATIONS = need({
  kind: "confirmations",
  title: "3 confirmations wait in chat",
  source: "Chat",
  since: null,
  ref: {},
  blocking: false,
});
const NOT_BLOCKING = [...READY, ...PLANS, CONFIRMATIONS];
const LINE_PARTS = ["2 plans to approve", "2 ready to merge", "3 confirmations"];
const lineParts = () => LINE_PARTS.map((part) => one(new RegExp(part)));

describe.each(VIEWPORTS)("LivePanel needs you on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  it("lists the blocking entries as rows, in the order the feed gives them", async () => {
    serve(payload({ needs_you: [HELD, CARD, DISPATCH] }));
    await mount();
    const rows = [HELD, CARD, DISPATCH].map((entry) => one(entry.title));
    expect(inOrder(...rows)).toBe(true);
    expect(text()).toContain("sazed-worker");
    expect(text()).toContain("Fix the login redirect");
  });

  it("puts the pill in the Running now head, off the needs line", async () => {
    serve(payload({ needs_you: NOT_BLOCKING }));
    await mount();
    expect(inOrder(one(/2 plans to approve/), one("Running now"), pill())).toBe(true);
  });

  it("leaves a question out of the top box, which is for everything else", async () => {
    serve(payload({ needs_you: [ASK, HELD, JOB, DISPATCH] }));
    await mount();
    expect(text()).not.toContain(ASK.title);
    for (const entry of [HELD, JOB, DISPATCH]) expect(text()).toContain(entry.title);
  });

  it("shows no question when questions are all that wait", async () => {
    serve(payload({ needs_you: [ASK] }));
    await mount();
    expect(text()).toContain("Running now");
    expect(text()).not.toContain(ASK.title);
  });

  it("collapses the entries that do not block into one line that counts them by kind", async () => {
    serve(payload({ needs_you: [HELD, ...NOT_BLOCKING] }));
    await mount();
    const line = commonAncestor(lineParts());
    expect(line.textContent).not.toContain(HELD.title);
    for (const hidden of ["Add dark mode", "Cache the board", "Plan one title", "Plan two title", "sazed-frontend"]) {
      expect(text()).not.toContain(hidden);
    }
  });

  it("counts a single entry of a kind in the singular", async () => {
    serve(payload({ needs_you: [READY[0], PLANS[0]] }));
    await mount();
    expect(byText(/1 plan to approve/)).toHaveLength(1);
    expect(byText(/1 ready to merge/)).toHaveLength(1);
  });

  it("shows the line alone when nothing blocks", async () => {
    serve(payload({ needs_you: NOT_BLOCKING }));
    await mount();
    expect(lineParts()).toHaveLength(3);
  });

  it("shows only the rows when nothing else is waiting", async () => {
    serve(payload({ needs_you: [JOB, HELD] }));
    await mount();
    expect(text()).toContain(JOB.title);
    expect(text()).not.toMatch(/to approve|ready to merge|confirmation/);
  });

  it("shows neither the rows nor the line when nothing needs you", async () => {
    serve(payload({ needs_you: [] }));
    await mount();
    expect(text()).not.toContain("Needs you");
    expect(text()).not.toMatch(/to approve|ready to merge|confirmation/);
  });
});

const acting = (act: NonNullable<Parameters<typeof need>[0]>["act"], n: number) =>
  Array.from({ length: n }, (_, i) =>
    need({
      kind: act === "plan" ? "plan" : "card",
      act,
      title: `${act} title ${i}`,
      blocking: false,
      ref: act === "say" ? {} : { card_id: `item:${act}-${i}` },
    }),
  );

describe.each(VIEWPORTS)("LivePanel needs you, counted by act, on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  it("counts to merge, by hand, to answer and to say, then the plans to read", async () => {
    const needs = [
      ...acting("plan", 12),
      ...acting("say", 1),
      ...acting("answer", 2),
      ...acting("hand", 1),
      ...acting("merge", 8),
      CONFIRMATIONS,
    ];
    serve(payload({ needs_you: needs }));
    await mount();

    const counts = ["8 to merge", "1 by hand", "2 to answer", "1 to say", "12 plans to read"].map((part) => one(part));
    expect(inOrder(...counts)).toBe(true);
    expect(one(/3 confirmations/)).toBeTruthy();
    expect(text()).not.toMatch(/ready to merge|to approve|title \d/);
  });

  it("counts a row with no act it knows by its kind, once any row carries an act", async () => {
    const quiet = { blocking: false, ref: {} };
    const needs = [
      need({ kind: "card", act: "answer", title: "Pick a colour", ref: { card_id: "item:card-9" } }),
      need({ ...quiet, kind: "card" }),
      need({ ...quiet, kind: "card", act: "rehearse" as never }),
      need({ ...quiet, kind: "plan", act: null }),
    ];
    serve(payload({ needs_you: needs }));
    await mount();
    expect(one("2 to answer")).toBeTruthy();
    expect(one("1 plan to read")).toBeTruthy();
    expect(text()).not.toMatch(/ready to merge|to approve/);
  });

  it("counts one plan in the singular", async () => {
    serve(payload({ needs_you: acting("plan", 1) }));
    await mount();
    expect(one("1 plan to read")).toBeTruthy();
  });

  it("keeps a blocking entry in its row, out of the counts", async () => {
    const row = need({ kind: "card", act: "answer", title: "Pick a colour", ref: { card_id: "item:card-9" } });
    serve(payload({ needs_you: [row, ...acting("answer", 2)] }));
    await mount();
    expect(one("Pick a colour")).toBeTruthy();
    expect(one("2 to answer")).toBeTruthy();
  });

  it.each([
    ["merge", "1 to merge"],
    ["hand", "1 by hand"],
    ["answer", "1 to answer"],
  ] as const)("opens the one card to %s", async (act, label) => {
    serve(payload({ needs_you: acting(act, 1) }));
    await mount();
    press(one(label));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "board"]);
    expect(nav.open["work:board"]).toEqual({ kind: "backlog", id: `${act}-0` });
  });

  it.each([
    ["merge", 2, "2 to merge"],
    ["hand", 2, "2 by hand"],
    ["answer", 2, "2 to answer"],
    ["say", 2, "2 to say"],
    ["say", 1, "1 to say"],
  ] as const)("opens the board for %s when there is no one card (%i)", async (act, n, label) => {
    serve(payload({ needs_you: acting(act, n) }));
    await mount();
    press(one(label));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "board"]);
    expect(nav.open["work:board"]).toBeUndefined();
  });

  it("opens the plans view from the plans to read", async () => {
    serve(payload({ needs_you: acting("plan", 2) }));
    await mount();
    press(one("2 plans to read"));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "plans"]);
  });
});

describe.each(VIEWPORTS)("LivePanel needs you links on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  it("opens a card entry on its board item", async () => {
    serve(payload({ needs_you: [CARD] }));
    await mount();
    expect(tappable(one(CARD.title))).not.toBeNull();
    press(one(CARD.title));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "board"]);
    expect(nav.open["work:board"]).toEqual({ kind: "backlog", id: "card-7" });
  });

  it("opens the one card that is ready to merge on its board item", async () => {
    serve(payload({ needs_you: [READY[0]] }));
    await mount();
    press(one(/1 ready to merge/));
    expect(useNavStore.getState().open["work:board"]).toEqual({ kind: "backlog", id: "card-1" });
  });

  it("opens a card that is a job on its job", async () => {
    serve(payload({ needs_you: [need({ kind: "card", title: "Approve the job", ref: { card_id: "job:j-5" } })] }));
    await mount();
    press(one("Approve the job"));
    const nav = useNavStore.getState();
    expect(nav.hub).toBe("agents");
    expect(nav.open["agents:runs"]).toEqual({ kind: "job", id: "j-5" });
  });

  it("opens a plan entry on the plans view", async () => {
    serve(payload({ needs_you: [PLAN_ROW] }));
    await mount();
    expect(tappable(one(PLAN_ROW.title))).not.toBeNull();
    press(one(PLAN_ROW.title));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "plans"]);
  });

  it("opens the plans view from the plans to approve in the collapsed line", async () => {
    serve(payload({ needs_you: [CARD, ...PLANS] }));
    await mount();
    const part = one(/2 plans to approve/);
    expect(tappable(part)).not.toBeNull();
    press(part);
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "plans"]);
  });

  it.each([
    ["held action", HELD],
    ["job", JOB],
    ["dispatch", DISPATCH],
  ])("leaves a %s entry untappable", async (_name, entry) => {
    serve(payload({ needs_you: [entry] }));
    await mount();
    const title = one(entry.title);
    expect(tappable(title)).toBeNull();
    press(title);
    expect(useNavStore.getState().hub).toBe("home");
  });
});
