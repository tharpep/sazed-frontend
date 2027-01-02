// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("@/api/jobs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/jobs")>()),
  getJob: vi.fn(() => new Promise(() => undefined)),
}));
vi.mock("@/lib/liveStream", () => ({ listen: () => () => undefined, isConnected: () => false }));
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { getBacklogItem, getItemCard } from "@/api/backlog";
import { useNavStore } from "@/store/navStore";

import { done, payload } from "./liveFixtures";
import { VIEWPORTS, installHarness, mount, one, press, rowOf, serve, tappable, type Viewport } from "./liveHarness";
import { button, mountNow, tap } from "./nowHarness";

const RESULT = { changed: "The list sorts by date.", checks: [], before: null, after: null, at: "2030-06-01T00:00:00Z" };

const CARD_ROWS = [
  done({ id: "j1", kind: "job", title: "Backfill the digest", card: "c-1", result: RESULT }),
  done({ id: "s1", kind: "session", title: "Seed catalogue sorter", card: "c-2", result: RESULT }),
  done({ id: "c-3", kind: "card", title: "Sort the jars", card: "c-3", result: RESULT }),
];
const JOB_ROWS = [
  done({ id: "j2", title: "Rebuild the index" }),
  done({ id: "j3", title: "Sweep the inbox", card: "c-4" }),
  done({ id: "j4", title: "Tidy the seed list", card: "c-5", result: null }),
  done({ id: "j5", title: "Compare note tools", card: null, result: RESULT }),
  done({ id: "j6", title: "Press the flowers", card: "c-6", result: RESULT, outcome: "failed" }),
];
const PLAIN_ROWS = [
  done({ id: "s2", kind: "session", title: "Trail map runner" }),
  done({ id: "s3", kind: "session", title: "Label maker fixes", card: null, result: null }),
  done({ id: "a1", kind: "automation", title: "Weekly tidy" }),
  done({ id: "d1", kind: "dispatch", title: "Four small fixes" }),
];
const ROWS = [...CARD_ROWS, ...JOB_ROWS, ...PLAIN_ROWS];
const TITLES = ROWS.map((r) => r.title);

const opened = () => {
  const nav = useNavStore.getState();
  return [...Object.values(nav.sheet), ...Object.values(nav.open)].filter(Boolean);
};

function expectPlain(title: string) {
  expect(tappable(one(title))).toBeNull();
  const row = rowOf(title, TITLES);
  expect(row.querySelector("svg, button, a")).toBeNull();
  press(one(title));
  expect(opened()).toEqual([]);
}

describe.each(VIEWPORTS)("finished rows in LivePanel on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const start = async () => {
    serve(payload({ recent: ROWS }));
    await mount();
  };

  it.each(CARD_ROWS.map((r) => [r.kind, r.title, r.card] as const))("opens the card of a %s row that has a result", async (_, title, card) => {
    await start();
    press(tappable(one(title))!);
    expect(opened()).toEqual([{ kind: "backlog", id: card }]);
  });

  it.each(JOB_ROWS.map((r) => [r.title, r.id] as const))("opens the job of %s, which lacks a card or a result, or failed", async (title, id) => {
    await start();
    press(tappable(one(title))!);
    expect(opened()).toEqual([{ kind: "job", id }]);
  });

  it("leaves a row with nothing to open as plain text", async () => {
    await start();
    for (const { title } of PLAIN_ROWS) expectPlain(title);
  });
});

describe.each(VIEWPORTS)("finished rows on Now on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  beforeEach(() => {
    vi.mocked(getItemCard).mockClear();
    vi.mocked(getBacklogItem).mockClear();
  });

  const start = async () => {
    serve(payload({ recent: ROWS }));
    await mountNow();
    const fold = button(/Finished lately/);
    if (fold.getAttribute("aria-expanded") !== "true") await tap(fold);
  };
  const press_ = async (title: string) => {
    const target = tappable(one(title)) as HTMLElement | null;
    expect(target, `${title} can be pressed`).not.toBeNull();
    await tap(target!);
  };

  it.each(CARD_ROWS.map((r) => [r.kind, r.title, r.card] as const))("opens a %s row's card over the page", async (_, title, card) => {
    await start();
    await press_(title);
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "backlog", id: card });
    expect(useNavStore.getState().view.work).toBe("now");
    expect(getItemCard).toHaveBeenCalledWith(card);
    expect(getBacklogItem).toHaveBeenCalledWith(card);
  });

  it("opens a job row with no result on its job", async () => {
    await start();
    await press_("Sweep the inbox");
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "job", id: "j3" });
  });

  it("leaves a session row with no card as plain text", async () => {
    await start();
    expectPlain("Trail map runner");
  });
});
