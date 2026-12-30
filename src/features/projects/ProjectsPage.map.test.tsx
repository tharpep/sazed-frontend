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
import { getProject } from "@/api/projects";
import { useNavStore } from "@/store/navStore";

import { PROJECT, WHAT, trail, unmapped } from "./map/mapFixtures";
import {
  WIDTHS,
  box,
  button,
  buttons,
  hasBox,
  installHarness,
  nameOf,
  pageText,
  press,
  render,
  road,
  roadStep,
  row,
  useWidth,
} from "./map/mapHarness";
import { ProjectsPage } from "./ProjectsPage";

installHarness();

beforeEach(async () => {
  vi.mocked(getProject).mockReset().mockResolvedValue(PROJECT);
  vi.mocked(getProjectMap).mockReset().mockResolvedValue(trail());
  vi.mocked(getBacklogItem).mockClear();
  useNavStore.setState({ open: { "work:projects": { kind: "project", id: "trail-map" } } });
});

describe.each(WIDTHS)("a project's page at %i px", (width) => {
  useWidth(width);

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

  it("comes back to the drawing by As map", async () => {
    await open();
    await press(button("As lists"));
    await press(button("As map"));

    expect(box(WHAT.place)).toBeTruthy();
  });

  it("is today's page, with no As map, for a project with no map", async () => {
    vi.mocked(getProjectMap).mockResolvedValue(unmapped());
    await open();

    expect(pageText()).toContain("Paint the waymarks");
    expect(road()).toBeNull();
    expect(hasBox(WHAT.place)).toBe(false);
    expect(buttons().map(nameOf)).not.toContain("As map");
    expect(buttons().map(nameOf)).toContain("Edit");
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
