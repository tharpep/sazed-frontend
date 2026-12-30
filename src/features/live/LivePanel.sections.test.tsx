// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { useNavStore } from "@/store/navStore";

import {
  LETTERS,
  RECIPES,
  SKY,
  TIDE,
  byHand,
  done,
  on,
  openUnit,
  payload,
  planMap,
  project,
  secondsAgo,
  toAnswer,
  toMerge,
  toRead,
  toSay,
} from "./liveFixtures";
import {
  VIEWPORTS,
  advance,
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
import {
  button,
  columnsOf,
  frame,
  mountNow,
  numbersIn,
  panel,
  panelText,
  panelTitle,
  partBox,
  row,
  squares,
  tap,
} from "./nowHarness";

const BOXED = ["Recipe box", "Tide clock", "Night sky"];
const FRONT = on("recipes", "front");
const DISHES = on("recipes", "dishes");
const SHOP = on("recipes", "shop");
const DIAL = on("tide", "dial");
const running = (title: string, project?: string) => openUnit({ id: title, title, project });

describe.each(VIEWPORTS)("the Now map's boxes on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const NEEDS = [
    toRead("p1", "Name the soups", SHOP),
    toRead("p2", "Print the cover", SHOP),
    toMerge("m1", "Sort the suppers", DISHES),
    toMerge("m2", "Fade the photo", FRONT),
    byHand("h1", "Hang the new apron", DISHES),
    toSay("Say which oven to use", "The oven step", DISHES),
    toRead("p3", "Count the spoons", DISHES),
    toAnswer("a1", "Pick a lamp", DIAL),
    toMerge("m3", "Oil the small gear", DIAL),
  ];
  const feed = payload({
    projects: [RECIPES, TIDE, SKY, LETTERS],
    needs_you: NEEDS,
    open: [running("Harbor runner setup", "recipes"), running("Seed list sorter", "sky")],
  });

  it("draws a box for each project with something going on, with how much waits there", async () => {
    serve(feed);
    await mountNow();
    const recipes = frame("Recipe box", BOXED);
    expect(recipes.textContent).toMatch(/4 wait(?!s)/);
    expect(recipes.textContent).not.toContain("7 wait");
    expect(recipes.textContent).toContain("Harbor runner setup");
    expect(frame("Tide clock", BOXED).textContent).toContain("2 wait");
    expect(frame("Night sky", BOXED).textContent).toContain("Seed list sorter");
  });

  it("names a quiet project in one line and gives it no box", async () => {
    serve(feed);
    await mountNow();
    expect(text()).toMatch(/Nothing going on in\s*Old letters/);
  });

  it("gives a project with only running work its box, no count and no parts", async () => {
    serve(feed);
    await mountNow();
    const sky = frame("Night sky", BOXED);
    expect(sky.textContent).toContain("Seed list sorter");
    expect(sky.textContent).not.toMatch(/\d+ waits?/);
    expect(sky.textContent).not.toContain("On no part yet");
    expect(squares(sky)).toBe(0);
    expect(text()).not.toMatch(/Nothing going on in[^.]*Night sky/);
  });

  it("draws the parts as boxes to press, in the map's order, under the running work", async () => {
    serve(feed);
    await mountNow();
    const parts = ["Front page", "Dishes", "Shopping"].map(partBox);
    expect(inOrder(one("Harbor runner setup"), ...parts)).toBe(true);
    for (const part of parts) expect(frame("Recipe box", BOXED).contains(part)).toBe(true);
    expect(text()).not.toContain("Chime");
  });

  it("counts each part with amber squares, writing none of its rows on the page", async () => {
    serve(feed);
    await mountNow();
    expect(numbersIn(partBox("Dishes"), "Dishes")).toEqual(["3"]);
    expect(squares(partBox("Dishes"))).toBe(3);
    expect(numbersIn(partBox("Front page"), "Front page")).toEqual(["1"]);
    expect(squares(partBox("Front page"))).toBe(1);
    for (const said of ["Fade the photo", "Hang the new apron", "Say which oven to use", "Name the soups", "Oil the small gear"]) {
      expect(text()).not.toContain(said);
    }
  });

  it("says a part's plans apart, and keeps a part with only plans quiet", async () => {
    serve(feed);
    await mountNow();
    expect(partBox("Dishes").textContent).toContain("1 plan");
    expect(partBox("Front page").textContent).not.toContain("plan");
    const shop = partBox("Shopping");
    expect(shop.textContent).toContain("2 plans");
    expect(numbersIn(shop, "Shopping")).toEqual([]);
    expect(squares(shop)).toBe(0);
    expect(images(shop)).toEqual([]);
  });

  it("marks the part where something is stopped with the amber glyph, and no other", async () => {
    serve(feed);
    await mountNow();
    expect(images(partBox("Dial"))).toContain("Needs you");
    expect(numbersIn(partBox("Dial"), "Dial")).toEqual(["2"]);
    for (const name of ["Front page", "Dishes", "Shopping"]) expect(images(partBox(name))).not.toContain("Needs you");
  });

  it("gives a project with only plans no waiting count", async () => {
    serve(payload({ projects: [RECIPES, TIDE], needs_you: [toRead("p1", "Name the soups", SHOP), toMerge("m1", "Oil the gear", DIAL)] }));
    await mountNow();
    const recipes = frame("Recipe box", BOXED);
    expect(recipes.textContent).toContain("1 plan");
    expect(recipes.textContent).not.toMatch(/\d+ waits?/);
  });

  it("puts rows on no part, or on a part the map lost, in one last box", async () => {
    const needs = [
      toMerge("m1", "Sort the suppers", on("recipes")),
      toMerge("m2", "Fade the photo", on("recipes", "gone")),
      toMerge("m3", "Oil the small gear", { project: "recipes" }),
      toRead("p1", "Name the soups", on("recipes")),
      toMerge("m4", "Count the spoons", DISHES),
    ];
    serve(payload({ projects: [RECIPES, TIDE], needs_you: needs }));
    await mountNow();
    const loose = partBox("On no part yet");
    expect(inOrder(partBox("Dishes"), loose)).toBe(true);
    expect(numbersIn(loose, "On no part yet")).toEqual(["3"]);
    expect(loose.textContent).toContain("1 plan");
    await tap(loose);
    for (const short of ["Sort the suppers", "Fade the photo", "Oil the small gear", "Name the soups"]) expect(row(short)).toBeTruthy();
    expect(panelText()).not.toContain("Count the spoons");
  });

  it("boxes running work and waiting rows that are on no project", async () => {
    const needs = [toMerge("m1", "Sort the suppers", { project: null }), toMerge("m2", "Fade the photo", DISHES)];
    serve(payload({ projects: [RECIPES, TIDE], needs_you: needs, open: [running("Hallway screen setup")] }));
    await mountNow();
    const nowhere = frame("Not on a project", ["Not on a project", "Recipe box"]);
    expect(nowhere.textContent).toContain("Hallway screen setup");
    expect(nowhere.textContent).toContain("1 waits");
    expect(numbersIn(partBox("On no part yet"), "On no part yet")).toEqual(["1"]);
  });

  it("opens the whole of a project from its name", async () => {
    serve(feed);
    await mountNow();
    await tap(button(/^Recipe box/));
    expect(panelTitle()).toBe("Recipe box");
    for (const said of ["Harbor runner setup", "Fade the photo", "Sort the suppers", "Name the soups"]) {
      expect(panelText()).toContain(said);
    }
    expect(panelText()).not.toContain("Pick a lamp");
    await tap(button("Open the whole project", panel()!));
    const nav = useNavStore.getState();
    expect([nav.hub, nav.view.work]).toEqual(["work", "projects"]);
    expect(nav.open["work:projects"]).toEqual({ kind: "project", id: "recipes" });
  });
});

describe("the Now map between refreshes on a desktop", () => {
  installHarness("desktop");
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
  });

  const merges = (n: number, at: ReturnType<typeof on>) =>
    Array.from({ length: n }, (_, i) => toMerge(`${at.project}-${i}`, `Row ${at.project} ${i}`, at));
  const bikes = project({ slug: "bikes", title: "Bike shed", parts: [] });

  it("keeps each box in its column when the counts change and a project appears", async () => {
    const first = payload({
      projects: [RECIPES, TIDE, SKY],
      needs_you: [...merges(6, DISHES), ...merges(1, DIAL)],
      open: [running("Seed list sorter", "sky")],
    });
    const next = payload({
      projects: [TIDE, SKY, bikes, RECIPES],
      needs_you: [...merges(5, DIAL), ...merges(1, on("sky")), ...merges(2, on("bikes"))],
      open: [running("Harbor runner setup", "recipes")],
    });
    serve(first, next);
    await mountNow();
    const before = columnsOf(BOXED);
    await advance(5000);
    expect(one("8 wait for you")).toBeTruthy();
    expect(one("Bike shed")).toBeTruthy();
    expect(columnsOf(BOXED)).toEqual(before);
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
