// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));
vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(() => new Promise(() => undefined)),
  getItemCard: vi.fn(() => new Promise(() => undefined)),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/api/merging", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/merging")>()),
  getMergeView: vi.fn(),
  getMergeLive: vi.fn(),
  mergeCard: vi.fn(),
}));
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { getBacklogItem, getItemCard, type BacklogItem } from "@/api/backlog";
import { getMergeLive, getMergeView, mergeCard, type MergeView } from "@/api/merging";
import type { ProjectCard } from "@/api/projects";
import { HEAD, mergedView, mergeView, undoFirstView } from "@/features/merging/mergeFixtures";
import { useFlows } from "@/features/merging/useMerging";
import { itemView, useNavStore } from "@/store/navStore";

import {
  LETTERS,
  RECIPES,
  TIDE,
  byHand,
  need,
  on,
  openUnit,
  payload,
  project,
  toAnswer,
  toMerge,
  toRead,
  toSay,
} from "./liveFixtures";
import {
  VIEWPORTS,
  advance,
  byText,
  commonAncestor,
  images,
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
import {
  button,
  clean,
  counted,
  mountNow,
  numbersIn,
  openPanel,
  panel,
  panelText,
  panelTitle,
  partBox,
  row,
  saidInOrder,
  tap,
} from "./nowHarness";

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

const BOTH = [RECIPES, TIDE];
const FRONT = on("recipes", "front");
const DISHES = on("recipes", "dishes");
const DIAL = on("tide", "dial");

const MIXED = [
  toRead("p1", "Name the soups", DISHES),
  toSay("Say which oven to use", "The oven step", DIAL),
  byHand("h1", "Hang the new apron", DISHES),
  toMerge("m1", "Sort the suppers", DISHES),
  toRead("p2", "Draw the hour marks", DIAL),
  toMerge("m2", "Oil the small gear", DIAL),
  toAnswer("a1", "Pick a lamp", FRONT),
  toRead("p3", "Print the cover", FRONT),
];

const WORKING = [
  openUnit({ id: "w1", title: "Harbor runner setup", project: "recipes" }),
  openUnit({ id: "w2", title: "Seed list sorter", project: "tide" }),
  openUnit({ id: "w3", title: "Old notes tidy", state: "your_turn", project: "tide" }),
];

describe.each(VIEWPORTS)("the Now map's top on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  it("says how many wait for you and how many work, leaving plans and idle sessions out", async () => {
    serve(payload({ projects: BOTH, needs_you: MIXED, open: WORKING }));
    await mountNow();
    expect(one("5 wait for you")).toBeTruthy();
    expect(one("2 working")).toBeTruthy();
  });

  it("puts what is stopped first, then to merge, by hand, to say and the plans to read", async () => {
    serve(payload({ projects: BOTH, needs_you: MIXED }));
    await mountNow();
    const pills = [/^Answer first: Pick a lamp/, /^2 to merge$/, /^1 by hand$/, /^1 to say$/, /^3 plans to read$/];
    expect(inOrder(...pills.map((words) => button(words)))).toBe(true);
    expect(text()).not.toMatch(/ready to merge|to approve|to answer/);
  });

  it("says one thing waits in the singular, with no pill to answer when nothing is stopped", async () => {
    serve(payload({ projects: BOTH, needs_you: [toMerge("m1", "Sort the suppers", DISHES)] }));
    await mountNow();
    expect(one("1 waits for you")).toBeTruthy();
    expect(text()).not.toContain("Answer first");
  });

  it("says nothing waits when only plans do, and still offers them", async () => {
    serve(payload({ projects: BOTH, needs_you: [toRead("p1", "Name the soups", DISHES), toRead("p2", "Draw the hour marks", DIAL)] }));
    await mountNow();
    expect(one("Nothing waits for you")).toBeTruthy();
    expect(counted()).toEqual(["2 plans to read"]);
    expect(text()).not.toContain("Answer first");
  });

  it("says all is quiet when there is nothing at all", async () => {
    serve(payload({ projects: [LETTERS] }));
    await mountNow();
    expect(one("Nothing waits for you")).toBeTruthy();
    expect(one("Nothing is running")).toBeTruthy();
    expect(text()).toContain("All quiet");
  });

  it("cannot tell what waits when the list of it failed to load", async () => {
    serve(payload({ projects: BOTH, degraded: ["command"] }));
    await mountNow();
    expect(one("Can't tell what waits")).toBeTruthy();
    expect(text()).toContain("Couldn't load running work and what needs you.");
    expect(text()).not.toMatch(/Nothing waits|All quiet/);
  });

  it("counts an asking session once, its question row not on top", async () => {
    const asking = openUnit({ id: "u9", title: "Seed list sorter", state: "needs_you", asks: "Which shelf first?", project: "tide" });
    const question = need({ kind: "question", title: "Which shelf first?", ref: { session_id: "u9" }, ...on("tide") });
    serve(payload({ projects: BOTH, needs_you: [question], open: [asking] }));
    await mountNow();
    expect(one("1 waits for you")).toBeTruthy();
    expect(button(/^Answer first: Which shelf first\?/)).toBeTruthy();
  });

  it("counts the question row itself when which sessions are open failed to load", async () => {
    const question = need({ kind: "question", title: "Which shelf first?", ...on("tide") });
    serve(payload({ projects: BOTH, needs_you: [question], degraded: ["open_sessions"] }));
    await mountNow();
    expect(one("1 waits for you")).toBeTruthy();
    expect(button(/^Answer first: Which shelf first\?/)).toBeTruthy();
  });

  it("counts held actions, stopped runs and the confirmations row as the drawing does, on no project", async () => {
    serve(payload({ projects: BOTH, needs_you: [HELD, DISPATCH, CONFIRMATIONS] }));
    await mountNow();
    expect(one("3 wait for you")).toBeTruthy();
    expect(one("Not on a project")).toBeTruthy();
    expect(numbersIn(partBox("On no part yet"), "On no part yet")).toEqual(["3"]);
  });
});

const UNNAMED = { act: undefined };
const PAYLOADS = [
  {
    name: "every row carries its act",
    needs: [
      toMerge("m1", "Sort the suppers", DISHES),
      toMerge("m2", "Oil the small gear", DIAL),
      byHand("h1", "Hang the new apron", DISHES),
      toSay("Say which oven to use", "The oven step", DIAL),
      toAnswer("a1", "Pick a lamp", { ...FRONT, blocking: false }),
      toAnswer("a2", "Choose a bell", { ...DIAL, blocking: false }),
      toRead("p1", "Name the soups", DISHES),
    ],
    total: "6 wait for you",
    said: ["2 to merge", "1 by hand", "1 to say", "1 plan to read"],
  },
  {
    name: "some rows carry no act, or one nobody knows",
    needs: [
      toMerge("m1", "Sort the suppers", DISHES),
      toMerge("m2", "Oil the small gear", { ...DIAL, ...UNNAMED }),
      toMerge("m3", "Fade the photo", { ...FRONT, act: "rehearse" as never }),
      toRead("p1", "Name the soups", { ...DISHES, act: null }),
      toRead("p2", "Draw the hour marks", { ...DIAL, ...UNNAMED }),
    ],
    total: "3 wait for you",
    said: ["1 to merge", "2 plans to read"],
  },
  {
    name: "no row carries an act",
    needs: [...READY, ...PLANS],
    total: "2 wait for you",
    said: ["2 ready to merge", "2 plans to approve"],
  },
];

describe.each(VIEWPORTS)("the Now map and the needs line on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  it.each(PAYLOADS)("count the same when $name", async ({ needs, total, said }) => {
    serve(payload({ projects: BOTH, needs_you: needs }));
    await mount();
    expect(counted().sort()).toEqual([...said].sort());
    await mountNow();
    expect(one(total)).toBeTruthy();
    expect(counted().sort()).toEqual([...said].sort());
  });
});

describe.each(VIEWPORTS)("the Now map on an older Sazed on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const OLD = [CARD, ...READY, ...PLANS];
  const OLD_PROJECT = project({ slug: "board", title: "Board" });

  it("sits rows with no project on no part, and opens all of them", async () => {
    serve(payload({ projects: [OLD_PROJECT], needs_you: OLD }));
    await mountNow();
    expect(one("3 wait for you")).toBeTruthy();
    expect(button(/^Answer first: Fix the login redirect/)).toBeTruthy();
    expect(numbersIn(partBox("On no part yet"), "On no part yet")).toEqual(["3"]);
    await tap(partBox("On no part yet"));
    for (const said of ["Fix the login redirect", "Add dark mode", "Cache the board", "Plan one title", "Plan two title"]) {
      expect(panelText()).toContain(said);
    }
  });

  it("sits a row on no part of its project when the project names no parts", async () => {
    serve(payload({ projects: [OLD_PROJECT], needs_you: [toMerge("m1", "Sort the suppers", on("board", "dishes"))] }));
    await mountNow();
    expect(one("Board")).toBeTruthy();
    expect(numbersIn(partBox("On no part yet"), "On no part yet")).toEqual(["1"]);
    expect(text()).not.toContain("Dishes");
  });
});

describe.each(VIEWPORTS)("the Now map's pills on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const feed = payload({ projects: BOTH, needs_you: MIXED });

  it.each([
    [/^2 to merge$/, ["Recipe box", "Sort the suppers", "Tide clock", "Oil the small gear"]],
    [/^1 by hand$/, ["Recipe box", "Hang the new apron"]],
    [/^1 to say$/, ["Tide clock", "Say which oven to use"]],
    [/^3 plans to read$/, ["Recipe box", "Tide clock", "Draw the hour marks"]],
  ] as const)("open their list by project from %s", async (words, parts) => {
    serve(feed);
    await mountNow();
    expect(panel()).toBeNull();
    await tap(button(words));
    expect(saidInOrder(panelText(), ...parts)).toBe(true);
    for (const short of ["Sort the suppers", "Hang the new apron", "Draw the hour marks", "Pick a lamp"]) {
      expect(panelText().includes(short)).toBe((parts as readonly string[]).includes(short));
    }
  });

  it("lists every plan to read under its project", async () => {
    serve(feed);
    await mountNow();
    await tap(button(/^3 plans to read$/));
    for (const short of ["Name the soups", "Print the cover", "Draw the hour marks"]) expect(row(short)).toBeTruthy();
    expect(saidInOrder(panelText(), "Recipe box", "Name the soups", "Tide clock", "Draw the hour marks")).toBe(true);
  });

  it("opens the one stopped card from Answer first", async () => {
    serve(feed);
    await mountNow();
    await tap(button(/^Answer first: Pick a lamp/));
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "backlog", id: "a1" });
    expect(getBacklogItem).toHaveBeenCalledWith("a1");
  });

  it("lists everything stopped by project when several things are", async () => {
    const needs = [toMerge("m1", "Sort the suppers", DISHES), toAnswer("a1", "Pick a lamp", FRONT), toAnswer("a2", "Choose a bell", DIAL)];
    serve(payload({ projects: BOTH, needs_you: needs }));
    await mountNow();
    await tap(button(/^(Answer first: |2 stopped)/));
    expect(saidInOrder(panelText(), "Recipe box", "Pick a lamp", "Tide clock", "Choose a bell")).toBe(true);
    expect(panelText()).not.toContain("Sort the suppers");
  });
});

describe.each(VIEWPORTS)("a part's panel on the Now map on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const inDishes = [
    toRead("p1", "Name the soups", DISHES),
    toMerge("m1", "Sort the suppers", DISHES),
    byHand("h1", "Hang the new apron", DISHES),
    toSay("Say which oven to use", "The oven step", DISHES),
    toAnswer("a1", "Pick a lamp", DISHES),
    toMerge("m2", "Fade the photo", FRONT),
  ];
  const feed = payload({ projects: BOTH, needs_you: inDishes });

  it("lists that part's rows and no other's", async () => {
    serve(feed);
    await mountNow();
    await tap(partBox("Dishes"));
    expect(panelTitle()).toBe("Dishes");
    expect(panelText()).toContain("Recipe box");
    for (const short of ["Name the soups", "Sort the suppers", "Hang the new apron", "Pick a lamp"]) expect(row(short)).toBeTruthy();
    expect(row("Say which oven to use")).toBeTruthy();
    expect(panelText()).not.toContain("Fade the photo");
  });

  it.each([
    ["Sort the suppers", "Merge it"],
    ["Hang the new apron", "By hand, nobody else can"],
    ["Pick a lamp", "Answer it"],
    ["Name the soups", "Read the plan"],
  ])("says of %j its name first, then %j, and since when", async (short, what) => {
    serve(feed);
    await mountNow();
    await tap(partBox("Dishes"));
    const said = clean(row(short));
    expect(saidInOrder(said, short, what)).toBe(true);
    expect(said).toMatch(/16 Dec|3d/);
  });

  it("says what a say row asks you to say, and what it is about", async () => {
    serve(feed);
    await mountNow();
    await tap(partBox("Dishes"));
    const said = clean(row("Say which oven to use"));
    expect(said).toContain("The oven step");
    expect(said).toMatch(/16 Dec|3d/);
  });

  it("lists what is stopped first", async () => {
    serve(feed);
    await mountNow();
    await tap(partBox("Dishes"));
    expect(inOrder(row("Pick a lamp"), row("Sort the suppers"))).toBe(true);
    expect(inOrder(row("Pick a lamp"), row("Name the soups"))).toBe(true);
    expect(images(row("Pick a lamp"))).toContain("Needs you");
    expect(images(row("Sort the suppers"))).not.toContain("Needs you");
  });

  it("opens even when the part holds one row, and opens nothing else yet", async () => {
    serve(feed);
    await mountNow();
    await tap(partBox("Front page"));
    expect(panelTitle()).toBe("Front page");
    expect(row("Fade the photo")).toBeTruthy();
    expect(useNavStore.getState().sheet["work:now"]).toBeUndefined();
  });

  it.each([
    ["Sort the suppers", "m1"],
    ["Hang the new apron", "h1"],
    ["Pick a lamp", "a1"],
    ["Name the soups", "p1"],
  ])("opens the card of %j over the page", async (short, id) => {
    serve(feed);
    await mountNow();
    await tap(partBox("Dishes"));
    await tap(row(short));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "now"]);
    expect(nav.sheet["work:now"]).toEqual({ kind: "backlog", id });
    expect(getBacklogItem).toHaveBeenCalledWith(id);
  });

  it("goes to the project's page for a say", async () => {
    serve(feed);
    await mountNow();
    await tap(partBox("Dishes"));
    await tap(row("Say which oven to use"));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "projects"]);
    expect(nav.open["work:projects"]).toEqual({ kind: "project", id: "recipes" });
  });
});

describe.each(VIEWPORTS)("rows on no project on the Now map on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const openNowhere = async (needs: ReturnType<typeof need>[]) => {
    serve(payload({ projects: BOTH, needs_you: needs }));
    await mountNow();
    await tap(partBox("On no part yet"));
  };

  it("opens a held action on Home", async () => {
    await openNowhere([HELD]);
    useNavStore.setState({ hub: "work" });
    await tap(row(HELD.title));
    expect(useNavStore.getState().hub).toBe("home");
  });

  it("opens a stopped run on its run", async () => {
    await openNowhere([DISPATCH]);
    await tap(row(DISPATCH.title));
    expect(useNavStore.getState().read[itemView("dispatch")]).toEqual({ kind: "dispatch", id: "p1:t2" });
  });

  it("opens the confirmations in the chat", async () => {
    await openNowhere([CONFIRMATIONS]);
    await tap(row(CONFIRMATIONS.title));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.chat]).toEqual(["chat", "conversation"]);
  });

  it("opens a job's question on its card", async () => {
    await openNowhere([JOB]);
    await tap(row(JOB.title));
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "backlog", id: "card-8" });
  });

  it("keeps every row behind a box, none written on the page", async () => {
    serve(payload({ projects: BOTH, needs_you: [CONFIRMATIONS, DISPATCH] }));
    await mountNow();
    expect(numbersIn(partBox("On no part yet"), "On no part yet")).toEqual(["2"]);
    expect(byText(CONFIRMATIONS.title)).toHaveLength(0);
    expect(panel()).toBeNull();
  });
});

describe.each(VIEWPORTS)("Now's merge list on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const merge = (id: string, short: string, look: string[] | undefined, by_hand = false) =>
    toMerge(id, short, { ...on("recipes"), look, by_hand });
  const stuck = merge("s1", "Fade the photo", ["not_live"]);
  const feed = (...needs: ReturnType<typeof need>[]) => payload({ projects: BOTH, needs_you: needs });

  it("sorts into Look closer and Ready, the one that did not go live first", async () => {
    serve(
      feed(
        merge("r1", "Sort the suppers", []),
        merge("h1", "Hang the apron", [], true),
        merge("c1", "Oil the gear", ["protected", "unreviewed", "no_checks"]),
        stuck,
      ),
    );
    await mountNow();
    await tap(button(/^4 to merge$/));
    expect(saidInOrder(panelText(), "Look closer", "Fade the photo", "Oil the gear", "Ready", "Sort the suppers", "Hang the apron")).toBe(true);
    expect(clean(row("Fade the photo"))).toContain("Merged, but it did not go live");
    expect(clean(row("Oil the gear"))).toContain("Recipe box · Marked as protected · Nobody reviewed it +1");
    expect(clean(row("Oil the gear"))).not.toContain("No checks ran");
    expect(clean(row("Hang the apron"))).toContain("you deploy it");
    expect(clean(row("Sort the suppers"))).not.toContain("you deploy it");
    expect(panelText()).toContain("Reviewed and checked.");
    expect(panelText()).not.toContain("Live by itself once merged");
  });

  it("says Ready goes live by itself only when every row there does", async () => {
    serve(feed(merge("r1", "Sort the suppers", []), merge("h1", "Hang the apron", ["unreviewed"], true)));
    await mountNow();
    await tap(button(/^2 to merge$/));
    expect(panelText()).toContain("Reviewed and checked. Live by itself once merged.");
  });

  it("groups by project as before when Sazed sends no look", async () => {
    serve(feed(merge("r1", "Sort the suppers", undefined), merge("r2", "Hang the apron", undefined)));
    await mountNow();
    await tap(button(/^2 to merge$/));
    expect(panelText()).toContain("by project");
    expect(panelText()).not.toContain("Look closer");
    expect(panelText()).not.toContain("Reviewed and checked");
  });

  it("opens the card of the one that did not go live", async () => {
    serve(feed(stuck, merge("r1", "Sort the suppers", [])));
    await mountNow();
    await tap(button("1 did not go live"));
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "backlog", id: "s1" });
  });

  it("opens the list when two did not go live", async () => {
    serve(feed(stuck, merge("s2", "Choose a bell", ["not_live"])));
    await mountNow();
    await tap(button("2 did not go live"));
    expect(useNavStore.getState().sheet["work:now"]).toBeUndefined();
    expect(saidInOrder(panelText(), "Look closer", "Fade the photo", "Choose a bell")).toBe(true);
  });

  it("folds a long group behind how many more there are", async () => {
    serve(feed(...[1, 2, 3, 4, 5, 6, 7].map((n) => merge(`r${n}`, `Change number ${n}`, []))));
    await mountNow();
    await tap(button(/^7 to merge$/));
    expect(panelText()).not.toContain("Change number 6");
    await tap(row("2 more"));
    expect(panelText()).toContain("Change number 7");
    expect(panelText()).not.toContain("2 more");
  });

  it("says nothing is left once the last one is merged", async () => {
    serve(feed(merge("r1", "Sort the suppers", [])), feed());
    await mountNow();
    await tap(button(/^1 to merge$/));
    await advance(6000);
    expect(panelText()).toContain("Nothing left to merge");
  });
});

describe.each(VIEWPORTS)("a card's sheet on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const NEXT = { card_id: "item:card-2", title: "Dishes sort by season", left: 1 };
  const views: Record<string, MergeView> = {
    "item:card-1": mergeView({ next: NEXT, left: 1 }),
    "item:card-2": mergeView({ card_id: "item:card-2", number: 215, title: NEXT.title }),
  };
  const holds = (merges: boolean) =>
    vi.mocked(getItemCard).mockImplementation((id) =>
      Promise.resolve({ id: `item:${id}`, kind: "item", title: "Show the soup", merges } as ProjectCard),
    );
  const openCard = async (first: MergeView = views["item:card-1"]) => {
    vi.mocked(getMergeView)
      .mockReset()
      .mockImplementation((id) => Promise.resolve(id === "item:card-1" ? first : views[id]));
    vi.mocked(getMergeLive).mockReset().mockResolvedValue({ live: { state: "waiting", at: null, url: null }, undo: null });
    vi.mocked(mergeCard).mockReset();
    await mountNow();
    await act(async () => useNavStore.getState().openSheet({ kind: "backlog", id: "card-1" }));
    await advance(500);
  };

  const footer = () => openPanel().querySelector<HTMLElement>("footer")!;
  const hide = async (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  };
  const lost = () => Promise.reject(new TypeError("Failed to fetch"));
  const pressBoth = async () => {
    await tap(button("Merge", openPanel()));
    await tap(button("Merge now", openPanel()));
  };

  beforeEach(() => useFlows.setState({ flows: {} }));
  afterEach(() => {
    Reflect.deleteProperty(document, "hidden");
    vi.mocked(getItemCard).mockImplementation(() => new Promise(() => undefined));
    vi.mocked(getBacklogItem).mockImplementation(() => new Promise(() => undefined));
  });

  it("is the backlog sheet for a card that does not merge", async () => {
    holds(false);
    vi.mocked(getBacklogItem).mockResolvedValue({
      id: "card-1",
      type: "idea",
      status: "approved",
      title: "Show the soup",
      summary: "The front page shows it.",
      why: "",
      repos: [],
      sources: [],
      source: "console",
    } as unknown as BacklogItem);
    serve(payload());
    await openCard();
    expect(panelText()).toContain("The front page shows it.");
    expect(getMergeView).not.toHaveBeenCalled();
    expect(() => button("Merge", openPanel())).toThrow();
  });

  it("says Merged only once answered, stays open, and Next opens the next card", async () => {
    holds(true);
    const wait = toMerge("card-1", "Show the soup", { look: [], by_hand: false });
    serve(payload({ needs_you: [wait] }), payload());
    await openCard();
    let answer: (view: MergeView) => void = () => undefined;
    vi.mocked(mergeCard).mockImplementation(() => new Promise((done) => (answer = done)));

    await tap(button("Merge", openPanel()));
    await tap(button("Merge now", openPanel()));
    expect(mergeCard).toHaveBeenCalledExactlyOnceWith("item:card-1", HEAD);
    expect(panelText()).not.toMatch(/Merged|It was merged/);

    await act(async () => answer(mergedView({ next: NEXT, left: 1, merged_at: "2030-06-01T00:00:00Z" })));
    await advance(6000);
    expect(panelText()).toContain("Merged.");

    await tap(button(/^Next to merge/, openPanel()));
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "backlog", id: "card-2" });
    expect(panelText()).toContain("Dishes sort by season");
    expect(button("Merge", openPanel())).toBeTruthy();
  });

  it("draws the undo's first view with Merge off", async () => {
    holds(true);
    serve(payload());
    await openCard(undoFirstView({ card_id: "item:card-1" }));
    expect(panelText()).toContain("Only this change is removed.");
    expect(panelText()).not.toMatch(/null|undefined|NaN|added|removed,/);
    expect(button("Merge", footer()).hasAttribute("disabled")).toBe(true);
  });

  it("offers Try again after a refusal, which sends the head on screen", async () => {
    holds(true);
    serve(payload());
    const refused = mergeView({ refused: "The branch must be up to date." });
    await openCard(refused);
    vi.mocked(mergeCard).mockImplementation(lost);
    expect(panelText()).toContain("The branch must be up to date.");
    expect(button("Ask Claude to fix it", footer())).toBeTruthy();
    expect(openPanel().querySelector(`a[href="${refused.url}"]`)).not.toBeNull();
    await tap(button("Try again", footer()));
    expect(mergeCard).toHaveBeenCalledExactlyOnceWith("item:card-1", HEAD);
  });

  it("offers no Try again after a refusal when it can't be merged", async () => {
    holds(true);
    serve(payload());
    await openCard(mergeView({ refused: "The branch must be up to date.", can_merge: false }));
    expect(panelText()).toContain("The branch must be up to date.");
    expect(() => button("Try again", footer())).toThrow();
  });

  it("keeps focus on the footer's words, held by one status element", async () => {
    holds(true);
    serve(payload());
    await openCard();
    const status = () => {
      const found = footer().querySelectorAll('[role="status"]');
      expect(found).toHaveLength(1);
      return found[0];
    };
    const first = status();
    const onWords = () => {
      const at = document.activeElement!;
      expect([footer().contains(at), at.getAttribute("tabindex")]).toEqual([true, "-1"]);
      expect(status()).toBe(first);
    };
    let lose: (err: Error) => void = () => undefined;
    vi.mocked(mergeCard).mockImplementation(() => new Promise((_, reject) => (lose = reject)));

    await tap(button("Merge", openPanel()));
    onWords();
    await tap(button("Merge now", openPanel()));
    onWords();
    expect(clean(status())).toContain("Merging");

    vi.mocked(getMergeView).mockResolvedValue(mergeView({ can_merge: false, blocked: "sending" }));
    await act(async () => lose(new TypeError("Failed to fetch")));
    await advance(6000);
    onWords();
    expect(clean(status())).toContain("Looking");

    vi.mocked(getMergeView).mockResolvedValue(mergedView({ merged_at: "2030-06-01T00:00:00Z" }));
    await advance(6000);
    onWords();
    expect(clean(status())).toContain("It was merged.");
  });

  it("counts no hidden time towards giving up, and Look again looks again", async () => {
    holds(true);
    serve(payload());
    await openCard();
    vi.mocked(getMergeView).mockImplementation(lost);
    vi.mocked(mergeCard).mockImplementation(lost);
    await pressBoth();
    await advance(10_000);

    await hide(true);
    await advance(200_000);
    await hide(false);
    await advance(500);
    expect(panelText()).not.toContain("Still can't tell");
    await advance(60_000);
    expect(panelText()).not.toContain("Still can't tell");
    await advance(45_000);
    expect(panelText()).toContain("Still can't tell");
    expect(footer().querySelector("a")?.textContent).toBe("On GitHub");

    const reads = vi.mocked(getMergeView).mock.calls.length;
    await tap(button("Look again", footer()));
    await advance(6000);
    expect(vi.mocked(getMergeView).mock.calls.length).toBeGreaterThan(reads);
    expect(panelText()).not.toContain("Still can't tell");
  });

  it("reads once at a time, and not while hidden", async () => {
    holds(true);
    serve(payload());
    const running = mergeView({ can_merge: false, blocked: "running", checks: { state: "running", passed: 0, total: 1, failed: [] } });
    await openCard(running);
    let answer: (view: MergeView) => void = () => undefined;
    vi.mocked(getMergeView).mockImplementation(() => new Promise((done) => (answer = done)));
    const before = vi.mocked(getMergeView).mock.calls.length;
    const reads = () => vi.mocked(getMergeView).mock.calls.length - before;

    await advance(60_000);
    expect(reads()).toBe(1);
    await act(async () => answer(running));
    await advance(15_000);
    expect(reads()).toBe(2);
    await act(async () => answer(running));

    await hide(true);
    await advance(60_000);
    expect(reads()).toBe(2);
    await hide(false);
    expect(reads()).toBe(3);
    await act(async () => answer(running));
  });

  it("stops promising a time, then stops following after 15 minutes", async () => {
    holds(true);
    serve(payload());
    await openCard(mergedView({ merged_at: "2030-06-01T00:00:00Z" }));
    expect(panelText()).toContain("It goes live in about 2 minutes");
    await advance(3 * 60_000);
    expect(panelText()).toContain("Going live. This is taking longer than usual.");
    await advance(14 * 60_000);
    expect(panelText()).toContain("Merged. Not seen live yet.");
    const asked = vi.mocked(getMergeLive).mock.calls.length;
    await advance(60_000);
    expect(getMergeLive).toHaveBeenCalledTimes(asked);
  });
});
