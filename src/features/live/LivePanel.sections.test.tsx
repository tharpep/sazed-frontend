// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));

import { useNavStore } from "@/store/navStore";

import { done, payload, planMap, project, secondsAgo, unit } from "./liveFixtures";
import {
  VIEWPORTS,
  headings,
  images,
  inOrder,
  installHarness,
  mount,
  one,
  press,
  rowOf,
  serve,
  tappable,
  text,
  type Viewport,
} from "./liveHarness";

describe.each(VIEWPORTS)("LivePanel running now on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const UNITS = [
    unit({ id: "u1", title: "Wire the live feed", doing: "Editing live.py", elapsed_s: 725 }),
    unit({ id: "u2", kind: "job", title: "Review the plan", doing: "Reading plan.md", elapsed_s: 45 }),
    unit({ id: "u3", kind: "dispatch", title: "Build the panel", doing: "Running the tests", elapsed_s: 3900 }),
  ];
  const TITLES = UNITS.map((u) => u.title);

  it("shows each unit's title, doing line and elapsed time, in the feed's order", async () => {
    serve(payload({ running: UNITS }));
    await mount();
    expect(headings()).toContain("Running now");
    const [first, second, third] = TITLES.map((title) => rowOf(title, TITLES));
    expect(first.textContent).toContain("Editing live.py");
    expect(first.textContent).toContain("12m");
    expect(second.textContent).toContain("Reading plan.md");
    expect(second.textContent).toContain("45s");
    expect(third.textContent).toContain("Running the tests");
    expect(third.textContent).toContain("1h 5m");
    expect(inOrder(first, second, third)).toBe(true);
  });

  it("marks a quiet unit with how long it has been quiet and that it may be stuck", async () => {
    serve(payload({ running: [UNITS[0], { ...UNITS[1], quiet: true, quiet_s: 360 }] }));
    await mount();
    const quiet = rowOf("Review the plan", ["Wire the live feed", "Review the plan"]);
    const active = rowOf("Wire the live feed", ["Wire the live feed", "Review the plan"]);
    expect(quiet.textContent).toContain("Quiet 6m · may be stuck");
    expect(active.textContent).not.toContain("Quiet");
    expect(active.textContent).not.toContain("may be stuck");
  });

  it("marks a unit with no activity data and gives the others a pulse that counts their events", async () => {
    serve(payload({ running: [UNITS[0], { ...UNITS[1], has_activity_data: false, pulse: Array(12).fill(0) }] }));
    await mount();
    const bare = rowOf("Review the plan", ["Wire the live feed", "Review the plan"]);
    const live = rowOf("Wire the live feed", ["Wire the live feed", "Review the plan"]);
    expect(images(bare)).toContain("no step data");
    expect(images(live)).not.toContain("no step data");
    expect(images(live)).toContain("18 events in the last 5 minutes");
  });

  it.each([
    [3, "3 sessions paused"],
    [1, "1 session paused"],
  ])("says how many sessions are paused when there are %i", async (paused_sessions, line) => {
    serve(payload({ running: UNITS, paused_sessions }));
    await mount();
    expect(text()).toContain(line);
  });

  it("leaves the paused line out when no session is paused", async () => {
    serve(payload({ running: UNITS, paused_sessions: 0 }));
    await mount();
    expect(text()).not.toContain("paused");
  });

  it("shows a calm empty line when nothing is running, and not otherwise", async () => {
    serve(payload({ running: [] }));
    await mount();
    expect(text()).toMatch(/nothing (is )?running/i);
  });

  it("does not show the empty line while something runs", async () => {
    serve(payload({ running: [UNITS[0]] }));
    await mount();
    expect(text()).not.toMatch(/nothing (is )?running/i);
  });
});

describe.each(VIEWPORTS)("LivePanel recent on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const ROWS = [
    done({ id: "j1", title: "Backfill the digest", finished_at: secondsAgo(300) }),
    done({ id: "j2", title: "Rebuild the index", outcome: "failed", finished_at: secondsAgo(1800) }),
    done({ id: "j3", title: "Sweep the inbox", finished_at: secondsAgo(7200) }),
  ];
  const TITLES = ROWS.map((r) => r.title);

  it("lists the rows newest first, as the feed gives them, each with its time", async () => {
    serve(payload({ recent: ROWS }));
    await mount();
    expect(headings()).toContain("Recent");
    const [a, b, c] = TITLES.map((title) => rowOf(title, TITLES));
    expect(inOrder(a, b, c)).toBe(true);
    expect(a.textContent).toContain("5m ago");
    expect(b.textContent).toContain("30m ago");
    expect(c.textContent).toContain("2h ago");
  });

  it("marks a failed row and no other", async () => {
    serve(payload({ recent: ROWS }));
    await mount();
    const [a, b, c] = TITLES.map((title) => rowOf(title, TITLES));
    expect(images(b)).toContain("Failed");
    expect(images(a)).not.toContain("Failed");
    expect(images(c)).not.toContain("Failed");
  });
});

describe.each(VIEWPORTS)("LivePanel projects on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const TILES = [
    project({ slug: "agent-stack", title: "Agent stack", state: "running", step: { position: 2, title: "Live panel", done: 3, total: 5 } }),
    project({ slug: "console", title: "Console rework", state: "needs_you", step: { position: 4, title: "Review", done: 1, total: 6 } }),
    project({ slug: "homelab", title: "Homelab upkeep", state: "quiet", step: null }),
  ];
  const TITLES = TILES.map((t) => t.title);

  it("shows step n of m from the step, under the section's heading", async () => {
    serve(payload({ projects: TILES }));
    await mount();
    expect(headings()).toContain("Projects");
    const tile = rowOf("Agent stack", TITLES);
    expect(tile.textContent).toContain("Step 2");
    expect(tile.textContent).toContain("3 of 5");
    const other = rowOf("Console rework", TITLES);
    expect(other.textContent).toContain("1 of 6");
  });

  it("marks a tile in the needs_you state and no other", async () => {
    serve(payload({ projects: TILES }));
    await mount();
    expect(images(rowOf("Console rework", TITLES))).toContain("needs you");
    expect(images(rowOf("Agent stack", TITLES))).not.toContain("needs you");
    expect(images(rowOf("Homelab upkeep", TITLES))).not.toContain("needs you");
  });

  it("says there is no step in progress for a project without a step, and only for it", async () => {
    serve(payload({ projects: TILES }));
    await mount();
    expect(rowOf("Homelab upkeep", TITLES).textContent).toContain("No step in progress");
    expect(rowOf("Agent stack", TITLES).textContent).not.toContain("No step in progress");
    expect(rowOf("Console rework", TITLES).textContent).not.toContain("No step in progress");
  });

  it("opens the project when its tile is tapped", async () => {
    serve(payload({ projects: TILES }));
    await mount();
    expect(tappable(one("Agent stack"))).not.toBeNull();
    press(one("Agent stack"));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "projects"]);
    expect(nav.open["work:projects"]).toEqual({ kind: "project", id: "agent-stack" });
  });
});

describe.each(VIEWPORTS)("LivePanel maps on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const MAPS = [
    planMap({ slug: "live-board", title: "Live board map", updated_at: secondsAgo(3 * 86400) }),
    planMap({ slug: "agent-stack", title: "Agent stack map", updated_at: secondsAgo(2 * 3600) }),
  ];
  const TITLES = MAPS.map((m) => m.title);

  it("shows how long ago each map was saved", async () => {
    serve(payload({ maps: MAPS }));
    await mount();
    expect(headings()).toContain("Maps");
    expect(rowOf("Live board map", TITLES).textContent).toContain("saved 3d ago");
    expect(rowOf("Agent stack map", TITLES).textContent).toContain("saved 2h ago");
  });

  it("opens the plan when its row is tapped", async () => {
    serve(payload({ maps: MAPS }));
    await mount();
    expect(tappable(one("Live board map"))).not.toBeNull();
    press(one("Live board map"));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "plans"]);
    expect(nav.read["work:plans"]).toEqual({ kind: "plan", id: "live-board" });
  });
});
