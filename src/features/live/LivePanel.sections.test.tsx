// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));

import { useNavStore } from "@/store/navStore";

import { done, payload, planMap, project, secondsAgo } from "./liveFixtures";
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
  type Viewport,
} from "./liveHarness";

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

  it("says how each one ended and how long ago", async () => {
    const rows = [...ROWS, done({ id: "a1", kind: "automation", title: "Weekly tidy", outcome: "timed_out", finished_at: secondsAgo(10_800) })];
    const titles = rows.map((r) => r.title);
    serve(payload({ recent: rows }));
    await mount();
    const [a, b, , d] = titles.map((title) => rowOf(title, titles));
    expect(a.textContent).toContain("Done 5m ago");
    expect(b.textContent).toContain("Failed 30m ago");
    expect(a.textContent).not.toContain("Failed");
    expect(d.textContent).toContain("Timed out 3h ago");
  });

  it("calls a session's row closed, with the grey dot, whatever its outcome word", async () => {
    const rows = [done({ id: "s1", kind: "session", title: "Seed catalogue sorter", finished_at: secondsAgo(16 * 60) }), ROWS[1]];
    const titles = rows.map((r) => r.title);
    serve(payload({ recent: rows }));
    await mount();
    const [session, job] = titles.map((title) => rowOf(title, titles));
    expect(session.textContent).toContain("Closed 16m ago");
    expect(session.textContent).not.toContain("Done");
    expect(session.querySelector(".bg-muted-foreground")).not.toBeNull();
    expect(job.querySelector(".bg-muted-foreground")).toBeNull();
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
