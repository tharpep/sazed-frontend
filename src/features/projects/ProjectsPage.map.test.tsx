// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/projects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projects")>()),
  getProject: vi.fn(),
  listProjects: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/api/projectMap", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projectMap")>()),
  getProjectMap: vi.fn(),
}));

vi.mock("@/api/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/plans")>()),
  listPlans: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(() => new Promise(() => undefined)),
  getItemCard: vi.fn(() => new Promise(() => undefined)),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));

import { getBacklogItem } from "@/api/backlog";
import { getProjectMap } from "@/api/projectMap";
import { getProject, type Project } from "@/api/projects";
import { useNavStore } from "@/store/navStore";

import { WHAT, trail } from "./map/mapFixtures";
import { VIEWPORTS, box, button, installHarness, pageText, press, render, road, roadStep, row, useViewport } from "./map/mapHarness";
import { ProjectsPage } from "./ProjectsPage";

const none = { done: 0, in_flight: 0, needs_me: 0, next: 0 };

const PROJECT: Project = {
  id: "p-trail",
  slug: "trail-map",
  title: "Trail map",
  summary: "Walks that warn you before you set out.",
  state: "active",
  rank: 1,
  repos: [],
  plan: null,
  latest_update: null,
  latest_update_at: null,
  updated_at: "2026-12-28T12:00:00Z",
  headline: "",
  progress: { ...none, total: 0 },
  bar: none,
  steps_done: 0,
  steps_total: 1,
  current: { id: "w1", title: "Paint the waymarks", status: "next" },
  workstreams: [
    {
      id: "w1",
      title: "Paint the waymarks",
      summary: "",
      position: 1,
      state: "open",
      status: "next",
      depends_on: [],
      progress: { ...none, total: 0 },
      bar: none,
      cards: [],
    },
  ],
};

installHarness();

beforeEach(async () => {
  vi.mocked(getProject).mockReset().mockResolvedValue(PROJECT);
  vi.mocked(getProjectMap).mockReset().mockResolvedValue(trail());
  vi.mocked(getBacklogItem).mockClear();
  useNavStore.setState({ open: { "work:projects": { kind: "project", id: "trail-map" } } });
});

describe.each(VIEWPORTS)("a project's page on a %s", (viewport) => {
  useViewport(viewport);

  const open = () => render(<ProjectsPage />);

  it("is the drawing, with the lists put away", async () => {
    await open();

    expect(getProjectMap).toHaveBeenCalledWith("trail-map");
    expect(roadStep("Open the gate")).toBeTruthy();
    expect(box(WHAT.place)).toBeTruthy();
    expect(pageText()).not.toContain("Paint the waymarks");
  });

  it("shows the lists of today behind As lists", async () => {
    await open();
    await press(button("As lists"));

    expect(pageText()).toContain("Paint the waymarks");
    expect(road()).toBeNull();
  });

  it("still edits the project", async () => {
    await open();
    await press(button("Edit"));

    expect(document.querySelector('section[aria-label="Project details"]')).not.toBeNull();
  });

  it("opens the existing card sheet over the drawing", async () => {
    await open();
    await press(roadStep("Somewhere to park"));
    await press(row("Pin the car park"));

    expect(getBacklogItem).toHaveBeenCalledWith("aaaa0005");
    expect(useNavStore.getState().sheet["work:projects"]).toEqual({ kind: "backlog", id: "aaaa0005" });
  });
});
