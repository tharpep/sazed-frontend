// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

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

import { act } from "react";
import { MemoryRouter } from "react-router-dom";

import { getBacklogItem } from "@/api/backlog";
import { apiFetch } from "@/api/client";
import { getProjectMap } from "@/api/projectMap";
import { getProject, type Project } from "@/api/projects";
import { useNavStore } from "@/store/navStore";
import { ProjectsWidget } from "@/widgets/ProjectsWidget";

import { PROJECT, WHAT, moved, stirred, trail, unmapped, type Body, type Moved } from "./map/mapFixtures";
import {
  WIDTHS,
  advance,
  box,
  button,
  buttons,
  clean,
  closeButton,
  deferred,
  dotted,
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
  vi.mocked(apiFetch).mockReset().mockImplementation(() => new Promise(() => undefined));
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

describe("a note's date", () => {
  const NOTE = "The gate is hung.";
  const ANY_DATE = /\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/;
  const noted = (at: string | null, over: Partial<Project> = {}): Project => ({
    ...PROJECT,
    latest_update: NOTE,
    latest_update_at: at,
    ...over,
  });

  const holding = (words: string) =>
    [...document.body.querySelectorAll("*")].filter(
      (el) => clean(el).includes(words) && ![...el.children].some((child) => clean(child).includes(words)),
    );

  const lists = async (project: Project) => {
    vi.mocked(getProject).mockResolvedValue(project);
    await render(<ProjectsPage />);
    await press(button("As lists"));
  };

  const places: [string, (project: Project) => Promise<unknown>][] = [
    ["the project's card", lists],
    [
      "the editor",
      async (project) => {
        await lists(project);
        await press(button("Edit"));
      },
    ],
    [
      "the projects card",
      (project) => render(<ProjectsWidget projects={[{ ...project, workstreams: [], current: null, steps_total: 0 }]} />),
    ],
  ];

  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  describe.each(places)("on %s", (_where, show) => {
    it("goes with the note, quietly, with no year when recent", async () => {
      await show(noted("2026-12-09T12:00:00Z"));

      const [date] = holding("9 Dec");
      expect(date).toBeDefined();
      expect(date.closest(".text-muted-foreground, .text-card-ink-3")).not.toBeNull();
      expect(pageText()).not.toContain("9 Dec 2026");
    });

    it("has its year when over half a year old", async () => {
      await show(noted("2026-05-09T12:00:00Z"));

      expect(pageText()).toMatch(/9 May,? 2026/);
    });

    it("is not there when the note has none", async () => {
      await show(noted(null));

      expect(pageText()).not.toMatch(ANY_DATE);
    });

    it("is not there when there is no note", async () => {
      await show(noted("2026-12-09T12:00:00Z", { latest_update: null, headline: "Waymarks are next." }));

      expect(pageText()).not.toMatch(ANY_DATE);
    });
  });
});

describe("one visit", () => {
  const sent = () =>
    vi.mocked(apiFetch).mock.calls.flatMap(([path, init]) =>
      path.endsWith("/look") ? [{ path, body: JSON.parse(String(init?.body)) as { opened?: string } }] : [],
    );
  const looks = () => sent().filter((s) => s.body.opened === undefined);

  function sazed(...answers: (Moved | Promise<Moved>)[]) {
    let at = 0;
    vi.mocked(apiFetch).mockImplementation(async (path, init) => {
      if (!path.endsWith("/look")) return new Promise(() => undefined);
      const { opened } = JSON.parse(String(init?.body)) as { opened?: string };
      if (opened !== undefined) return { moved: { ...stirred().moved!, opened: [opened] } };
      return { moved: await answers[Math.min(at++, answers.length - 1)] };
    });
  }

  const marks = () => [WHAT.place, WHAT.signs].map((what) => dotted(box(what)));
  const openPlace = async () => {
    await press(box(WHAT.place));
    await press(closeButton());
  };
  const goTo = (slug: string) => act(async () => useNavStore.getState().openItem({ kind: "project", id: slug }));
  const leave = () => act(async () => useNavStore.getState().closeItem("project"));

  beforeEach(async () => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
    vi.mocked(getProjectMap).mockImplementation((slug) => Promise.resolve({ ...stirred(), slug } as Body));
    vi.mocked(getProject).mockImplementation((slug) => Promise.resolve({ ...PROJECT, slug }));
  });

  it.each([
    ["As lists", async () => {
      await press(button("As lists"));
      await press(button("As map"));
    }],
    ["Edit", async () => {
      await press(button("Edit"));
      await press(button("Done editing"));
    }],
  ])("is not ended by %s: no new look, and what was opened stays without its dot", async (_view, away) => {
    sazed(stirred().moved!);
    await render(<ProjectsPage />);
    await openPlace();
    expect(marks()).toEqual([false, true]);
    await away();
    await advance(500);

    expect(marks()).toEqual([false, true]);
    expect(looks()).toHaveLength(1);
    expect(sent()).toHaveLength(2);
  });

  it("ends when the project is left, and the next opening shows no mark until its look answers", async () => {
    const next = deferred<Moved>();
    sazed(stirred().moved!, next.promise);
    await render(<ProjectsPage />);
    expect(marks()).toEqual([true, true]);
    await leave();
    await advance(500);
    await goTo("trail-map");
    await advance(500);

    expect(looks()).toHaveLength(2);
    expect(marks()).toEqual([false, false]);
    await act(async () => next.resolve(moved({ cards: ["item:aaaa0004"] })));
    expect(marks()).toEqual([true, false]);
  });

  it("starts afresh on another project", async () => {
    const next = deferred<Moved>();
    sazed(stirred().moved!, next.promise);
    await render(<ProjectsPage />);
    await goTo("harbour-map");
    await advance(500);

    expect(looks().map((s) => s.path.split("/").slice(-2)[0])).toEqual(["trail-map", "harbour-map"]);
    expect(marks()).toEqual([false, false]);
    await act(async () => next.resolve(moved()));
    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
  });
});

describe("the mock's stand-in for Sazed", () => {
  let Mock: () => React.ReactNode;

  beforeAll(async () => {
    Mock = (await import("@/dev/mocks/project-map.moved")).default;
  }, 60_000);

  beforeEach(async () => {
    const client = await vi.importActual<typeof import("@/api/client")>("@/api/client");
    const maps = await vi.importActual<typeof import("@/api/projectMap")>("@/api/projectMap");
    const projects = await vi.importActual<typeof import("@/api/projects")>("@/api/projects");
    vi.mocked(apiFetch).mockImplementation(client.apiFetch);
    vi.mocked(getProjectMap).mockImplementation(maps.getProjectMap);
    vi.mocked(getProject).mockImplementation(projects.getProject);
  });

  it.each([
    ["many", /cards moved since/],
    ["first", /Your first look\. What moves next gets a dot\./],
    ["none", /Nothing moved since/],
  ])("answers a look as Sazed does, with the %s data", async (data, line) => {
    await render(
      <MemoryRouter initialEntries={[`/?data=${data}`]}>
        <Mock />
      </MemoryRouter>,
    );
    await advance(1_000);

    expect(pageText()).toMatch(line);
  });
});
