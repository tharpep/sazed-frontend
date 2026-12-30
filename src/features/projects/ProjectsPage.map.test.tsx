// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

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

import { PROJECT, WHAT, moved, stirred, trail, unmapped, wait, type Body, type Moved } from "./map/mapFixtures";
import {
  PHONE,
  WIDTHS,
  advance,
  backButton,
  escape,
  inOrder,
  openPanel,
  panel,
  panelTitle,
  phoneBack,
  poll,
  reload,
  sectionNames,
  sheet,
  tab,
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
import {
  ON,
  action,
  amber,
  click,
  commented,
  commentsButton,
  commentsButtons,
  down,
  enter,
  field,
  fieldName,
  hang,
  hasField,
  hasNote,
  leaf,
  missing,
  note,
  offers,
  openComments,
  pass,
  refused,
  said,
  sazed,
  tap,
  typeIn,
  writes,
  type Call,
  type Route,
  type Said,
} from "./map/sayHarness";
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

describe("comments on the page", () => {
  const WORDS = { kind: "words", part: "signs", field: "what", from: "Boards on posts", to: WHAT.signs };
  const ASKS: Partial<Said> = { state: "asks", answer: "Which boards?", choices: ["The old ones", "All of them"] };
  const CLAUDES: Partial<Said> = { reader: "claude", state: "kept" };
  const C1 = "Words of c1.";
  const C2 = "Words of c2.";

  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  const visit = async (...start: Said[]) => {
    const server = sazed(...start);
    await render(<ProjectsPage />);
    return server;
  };
  const under = async (over: Partial<Said> = {}) => {
    const server = await visit(said("c1", ON.signs, over));
    await press(box(WHAT.signs));
    return server;
  };
  const revisit = async () => {
    reload();
    useNavStore.setState({ open: { "work:projects": { kind: "project", id: "trail-map" } } });
    await render(<ProjectsPage />);
  };
  const choose = (name: string) =>
    press([...document.querySelectorAll('[role="menuitem"]')].find((item) => clean(item).includes(name))!);
  const pickClaude = async () => {
    await press(button(/Sazed reads it and answers here/));
    await choose("The next Claude session");
  };
  const exactly = (within: Element, words: string) => [...within.querySelectorAll("*")].some((el) => clean(el) === words);
  const maps = () => vi.mocked(getProjectMap).mock.calls.length;
  const projects = () => vi.mocked(getProject).mock.calls.length;

  describe("what shows", () => {
    it("asks for the comments with the map, and again when the map is refreshed", async () => {
      const server = await visit(said("c1", ON.signs));
      const first = server.count("list");
      expect(first).toBeGreaterThanOrEqual(1);
      await poll();

      expect(server.count("list")).toBeGreaterThan(first);
    });

    it("counts the open ones in the header and marks the box, step and stop each is on", async () => {
      await visit(said("c1", ON.signs), said("c2", ON.gate), said("c3", ON.parking), said("c4", ON.places, { closed: true }));

      expect(nameOf(commentsButton())).toBe("Comments, 3 open");
      expect([box(WHAT.signs), roadStep("Open the gate"), roadStep("Somewhere to park")].map(commented)).toEqual([true, true, true]);
      expect([box(WHAT.place), box(WHAT.weather), roadStep("Mend the stile")].map(commented)).toEqual([false, false, false]);
      expect(clean(box(WHAT.signs))).toContain("Signs");
      expect(clean(document.querySelector('[aria-label="Key"]'))).toContain("comment");
    });

    it("marks the earlier stop for a comment on a past entry folded into it", async () => {
      await visit(said("c1", ON.sketches));

      expect(commented(roadStep("2 earlier"))).toBe(true);
      expect(commented(roadStep("Names on the ridge"))).toBe(false);
    });

    it("has the header button with nothing said, and a panel that says so and takes a comment", async () => {
      await visit();
      expect(nameOf(commentsButton())).toBe("Comments");
      await openComments();

      expect(panelTitle()).toBe("Comments");
      expect(clean(openPanel())).toContain("Nothing open.");
      expect(fieldName()).toBe("Say something about Trail map");
    });

    it("reads a comment with every empty field, and says how old it is", async () => {
      await under({ state: "sent" });
      const words = clean(note(C1));

      expect(words).toContain("12 min ago");
      expect(words).toContain("Sent to Sazed");
      expect(words).not.toMatch(/null|undefined|Invalid|NaN/);
    });

    it("says what a box was called when the comment was made", async () => {
      await visit(said("c1", { ...ON.signs, name: "Notices" }));
      await press(box(WHAT.signs));

      expect(clean(note(C1))).toContain("the box was called Notices then");
    });

    it("draws the card a press names, and pressing it opens the card and approves nothing", async () => {
      await under({ answer: "A comment can't approve anything.", press: "item:aaaa0001" });
      await press(action(C1, /Draw the gate hinge/));

      expect(sheet()).toEqual({ kind: "backlog", id: "aaaa0001" });
      expect(writes()).toEqual([]);
    });

    it("has no field on the panels that are not a box, a step or a finished step", async () => {
      await visit();
      expect(nameOf(commentsButton())).toBe("Comments");
      await press(button("4 cards not planned yet"));

      expect(hasField()).toBe(false);
    });
  });

  describe("each kind of change", () => {
    const moveTo = (to: string | null, toName: string | null) => ({
      kind: "moved",
      part: "signs",
      name: "Signs",
      from: "trail",
      fromName: "A trail",
      at: to ? null : "right",
      to,
      toName,
    });
    const placedFrom = (from: string | null) => ({
      kind: "placed",
      card: "item:aaaa0013",
      title: "Cut a new key",
      from,
      to: "signs",
      toName: "Signs",
    });
    const CHANGES: [string, Record<string, unknown>, RegExp[], RegExp][] = [
      [
        "a new name",
        { kind: "words", part: "signs", field: "name", from: "Notices", to: "Signs" },
        [/Name/, /“Notices” is now “Signs”/],
        /It says “Notices” again\./,
      ],
      [
        "new words",
        WORDS,
        [/What it says/, /“Boards on posts” is now “What is posted along the way”/],
        /It says “Boards on posts” again\./,
      ],
      [
        "a new box",
        { kind: "box", part: { id: "daylight", name: "Daylight", what: "When it gets dark", in: "trail" } },
        [/New box/, /Daylight: When it gets dark/],
        /The box Daylight is gone again\./,
      ],
      ["a box moved into another", moveTo("place", "Places"), [/Box moved:? ?Signs is now in Places/], /Signs\b.*\b(back|again)\b/],
      ["a box moved out on its own", moveTo(null, null), [/Box moved:? ?Signs now stands on its own/], /Signs\b.*\b(back|again)\b/],
      ["a card put on a box", placedFrom("weather"), [/Card moved:? ?Cut a new key/], /(The card is|The cards are) back on Weather\./],
      [
        "a card filed",
        { kind: "card", card: { id: "item:aaaa0007", title: "Sketch a tide table", part: null } },
        [/Sketch a tide table/],
        /The card is gone from the board\./,
      ],
    ];

    it.each(CHANGES)("says what %s did, as Done, with Undo", async (_what, change, forward) => {
      await under({ answer: "Changed.", changes: [change] });
      const words = clean(note(C1));

      expect(exactly(note(C1), "Done")).toBe(true);
      for (const line of forward) expect(words).toMatch(line);
      expect(words).not.toMatch(/null|undefined/);
      expect(offers(C1)).toContain("Undo");
    });

    it.each(CHANGES)("says the undone line of %s, and offers no second Undo", async (_what, change, forward, back) => {
      await under({ answer: "Changed.", changes: [change], undone: true });
      const words = clean(note(C1));

      expect(exactly(note(C1), "Undone")).toBe(true);
      expect(words).toMatch(back);
      expect(words).not.toMatch(forward[forward.length - 1]);
      expect(words).not.toMatch(/null|undefined/);
      expect(offers(C1)).not.toContain("Undo");
    });

    it.each([
      ["no part", null],
      ["a part that is gone", "ferry"],
    ])("says on no part when an undone card came from %s", async (_what, from) => {
      await under({ changes: [placedFrom(from)], undone: true });
      const words = clean(note(C1));

      expect(words).toMatch(/\bon no part\b/);
      expect(words).not.toMatch(/ferry|null|on on /i);
    });

    it("keeps the drawing's words when more than one card goes back", async () => {
      await under({ changes: [placedFrom("weather"), { ...placedFrom("weather"), card: "item:aaaa0003", title: "Add a picnic spot" }], undone: true });

      expect(clean(note(C1))).toContain("The cards are back on Weather.");
    });

    it("draws a filed card as a row only when the map has it", async () => {
      const filed = (id: string, title: string) => ({ changes: [{ kind: "card", card: { id, title, part: null } }] });
      await visit(
        said("c1", ON.signs, filed("item:aaaa0007", "Sketch a tide table")),
        said("c2", ON.signs, filed("item:ffff0001", "Not on the map yet")),
      );
      await press(box(WHAT.signs));
      expect(offers(C2)).toEqual(["Close", "Undo"]);
      await press(action(C1, /Sketch a tide table/));

      expect(sheet()).toEqual({ kind: "backlog", id: "aaaa0007" });
    });
  });

  describe("a list that fails or is missing", () => {
    it("leaves the map alone, says so in the panel, and loads on Try again", async () => {
      const server = sazed(said("c1", ON.signs));
      server.on.list = () => Promise.reject(down());
      await render(<ProjectsPage />);
      expect(commented(box(WHAT.signs))).toBe(false);
      expect(nameOf(commentsButton())).toBe("Comments");

      await openComments();
      expect(clean(openPanel())).toMatch(/couldn't load/i);
      expect(clean(openPanel())).not.toContain("Nothing open");

      delete server.on.list;
      await press(button("Try again"));
      expect(hasNote(C1)).toBe(true);
      expect(commented(box(WHAT.signs))).toBe(true);
    });

    it("keeps the comments already shown when a refresh fails", async () => {
      const server = await visit(said("c1", ON.signs));
      server.on.list = () => Promise.reject(down());
      await poll();
      expect(server.count("list")).toBeGreaterThan(1);
      expect(commented(box(WHAT.signs))).toBe(true);

      await press(box(WHAT.signs));
      expect(hasNote(C1)).toBe(true);
      expect(pageText()).not.toMatch(/couldn't load/i);
    });

    it("is today's page against an older Sazed: no button, no marks, no field", async () => {
      const server = sazed();
      server.on.list = () => Promise.reject(missing());
      await render(<ProjectsPage />);
      await poll();
      expect(server.count("list")).toBeGreaterThan(0);
      expect(commentsButtons()).toEqual([]);
      expect(commented(box(WHAT.signs))).toBe(false);
      expect(pageText()).not.toMatch(/comment|couldn't load/i);

      await press(box(WHAT.signs));
      expect(hasField()).toBe(false);
      expect(clean(openPanel())).not.toContain("You said");
      await press(closeButton());
      await press(roadStep("Open the gate"));
      expect(hasField()).toBe(false);
    });
  });

  describe("following an answer", () => {
    it("asks every 2 seconds while Sazed reads and works, and stops at the answer", async () => {
      const server = await under({ state: "sent" });
      expect(server.count("list")).toBe(1);

      server.set("c1", { state: "reading" });
      await pass(1_600);
      expect(server.count("list")).toBe(2);
      expect(exactly(note(C1), "Sazed is reading")).toBe(true);

      server.set("c1", { state: "working" });
      await pass(2_000);
      expect(server.count("list")).toBe(3);
      expect(exactly(note(C1), "Sazed is working on it")).toBe(true);

      server.set("c1", { state: "done", answer: "Nothing to change." });
      await pass(2_000);
      expect(server.count("list")).toBe(4);
      expect(exactly(note(C1), "Sazed answered")).toBe(true);
      expect(clean(note(C1))).toContain("Nothing to change.");

      await pass(3_500);
      expect(server.count("list")).toBe(4);
    });

    it.each([
      ["kept for Claude", CLAUDES],
      ["a Claude session has", { reader: "claude", state: "reading" }],
      ["Claude asks about", { reader: "claude", state: "asks", answer: "Which?" }],
      ["Sazed asks about", ASKS],
      ["Sazed answered", { state: "done" }],
      ["Sazed couldn't answer", { state: "failed" }],
      ["closed while still sent", { state: "sent", closed: true }],
    ] as [string, Partial<Said>][])("does not ask every 2 seconds for one that is %s", async (_what, over) => {
      const server = await visit(said("c1", ON.signs, over));
      await pass(9_000);

      expect(server.count("list")).toBe(1);
      expect(maps()).toBe(1);
    });

    it("stops while the tab is hidden, and asks again when it is back", async () => {
      const server = await visit(said("c1", ON.signs, { state: "working" }));
      await pass(4_100);
      expect(server.count("list")).toBe(3);
      await tab("hidden");
      await pass(30_000);
      expect(server.count("list")).toBe(3);

      await tab("visible");
      const back = server.count("list");
      expect(back).toBeGreaterThan(3);
      await pass(2_100);
      expect(server.count("list")).toBeGreaterThan(back);
    });

    it("stops asking every 2 seconds after 3 minutes, and goes back to the map's own rhythm", async () => {
      const server = await visit(said("c1", ON.signs, { state: "working" }));
      await pass(120_000);
      const early = server.count("list");
      await pass(40_000);
      expect(server.count("list") - early).toBeGreaterThanOrEqual(19);

      await pass(35_000);
      const late = server.count("list");
      await pass(60_000);
      expect(server.count("list") - late).toBeGreaterThanOrEqual(5);
      expect(server.count("list") - late).toBeLessThanOrEqual(7);
    });

    it("never has two requests for the list out at once", async () => {
      const server = await visit(said("c1", ON.signs, { state: "sent" }));
      const held = deferred<unknown>();
      server.on.list = () => held.promise;
      await pass(2_100);
      await pass(25_000);
      await tab("visible");
      expect(server.count("list")).toBe(2);

      delete server.on.list;
      await act(async () => held.resolve({ comments: [server.view("c1")] }));
      await pass(2_100);
      expect(server.count("list")).toBeGreaterThan(2);
    });

    it("asks for the map and the project again when the answer changed something", async () => {
      const server = await visit(said("c1", ON.signs, { state: "working" }));
      await pass(2_100);
      const before = [maps(), projects()];
      const next = trail();
      next.map!.parts = next.map!.parts.map((p) => (p.id === "signs" ? { ...p, what: "Boards at every fork" } : p));
      vi.mocked(getProjectMap).mockResolvedValue(next);
      server.set("c1", { state: "done", answer: "Changed.", changes: [{ ...WORDS, to: "Boards at every fork" }] });
      await pass(2_000);

      expect(maps()).toBeGreaterThan(before[0]);
      expect(projects()).toBeGreaterThan(before[1]);
      expect(box("Boards at every fork")).toBeTruthy();
    });

    it("asks for the map and the project again when a comment comes back undone", async () => {
      const server = await visit(said("c1", ON.signs, { state: "working" }), said("c2", ON.gate, { changes: [WORDS] }));
      await pass(2_100);
      const before = [maps(), projects()];
      server.set("c2", { undone: true });
      await pass(2_000);

      expect(maps()).toBeGreaterThan(before[0]);
      expect(projects()).toBeGreaterThan(before[1]);
    });
  });

  describe.each([PHONE, 1440])("saying something at %i px", (width) => {
    useWidth(width);

    it("sends from a box, and shows what the route answered", async () => {
      const server = await visit();
      await press(box(WHAT.signs));
      expect(fieldName()).toBe("Say something about Signs");
      server.on.list = hang;
      await typeIn("  Say where the forks are.  ");
      expect(clean(openPanel())).toContain("Sazed reads it and answers here");
      await press(button("Send"));

      expect(server.bodies("post")).toEqual([{ id: expect.any(String), on: ON.signs, text: "Say where the forks are.", reader: "sazed" }]);
      expect(field().value).toBe("");
      expect(exactly(note("Say where the forks are."), "Sent to Sazed")).toBe(true);
      expect(commented(box(WHAT.signs))).toBe(true);
    });
  });

  describe("saying something", () => {
    it.each([
      ["a step", () => roadStep("Open the gate"), ON.gate],
      ["a finished step", () => roadStep("Somewhere to park"), ON.parking],
      ["the whole project", () => commentsButton(), ON.project],
    ])("sends what it is on for %s", async (_what, find, on) => {
      const server = await visit();
      await press(find());
      expect(fieldName()).toBe(`Say something about ${on.name}`);
      await typeIn("A word about this.");
      await press(button("Send"));

      expect(server.bodies("post")).toEqual([{ id: expect.any(String), on, text: "A word about this.", reader: "sazed" }]);
      expect(hasNote("A word about this.")).toBe(true);
    });

    it("keeps it for the next Claude session when he picks that, and does not follow it", async () => {
      const server = await visit();
      await press(box(WHAT.signs));
      await typeIn("Count the boards.");
      await pickClaude();
      await press(button("Send"));
      await pass(6_000);

      expect(server.bodies("post")).toEqual([{ id: expect.any(String), on: ON.signs, text: "Count the boards.", reader: "claude" }]);
      expect(exactly(note("Count the boards."), "Kept for the next Claude session")).toBe(true);
      expect(server.count("list")).toBeLessThanOrEqual(2);
    });

    it("follows the one he has just sent", async () => {
      const server = await visit();
      await press(box(WHAT.signs));
      await typeIn("Read this now.");
      await press(button("Send"));
      server.set(server.comments[0].id, { state: "reading" });
      await pass(2_100);

      expect(exactly(note("Read this now."), "Sazed is reading")).toBe(true);
    });

    it("follows a new one after an older one ran past 3 minutes", async () => {
      const server = await visit(said("c1", ON.gate, { state: "working" }));
      await pass(200_000);
      await press(box(WHAT.signs));
      await typeIn("And this one.");
      await press(button("Send"));
      server.set(server.comments[0].id, { state: "done", answer: "Answered at once." });
      await pass(2_100);

      expect(clean(note("And this one."))).toContain("Answered at once.");
    });

    it("keeps his words when a send fails, and sends them on Try again", async () => {
      const server = await visit();
      server.on.post = () => Promise.reject(new TypeError("Failed to fetch"));
      await press(box(WHAT.signs));
      await typeIn("Do not lose this.");
      await press(button("Send"));
      expect(clean(openPanel())).toContain("Couldn't send it. Your words are still here.");
      expect(field().value).toBe("Do not lose this.");
      expect(hasNote("Do not lose this.")).toBe(false);

      delete server.on.post;
      await advance(100);
      await press(button("Try again"));
      expect(server.count("post")).toBe(2);
      expect(field().value).toBe("");
      expect(hasNote("Do not lose this.")).toBe(true);
      expect(clean(openPanel())).not.toContain("Couldn't send it");
    });

    it("sends once for two taps on Send", async () => {
      const server = await visit();
      server.on.post = hang;
      await press(box(WHAT.signs));
      await typeIn("Once.");
      const send = button("Send");
      await click(send);
      await advance(100);
      await click(send);
      await advance(600);
      await click(send);

      expect(server.count("post")).toBe(1);
      expect(field().value).toBe("Once.");
    });

    it("sends on Enter on a desktop, once for two presses", async () => {
      const server = await visit();
      server.on.post = hang;
      await press(box(WHAT.signs));
      await typeIn("By the key.");
      await enter();
      await enter();

      expect(server.count("post")).toBe(1);
    });
  });

  describe("on a phone", () => {
    useWidth(PHONE);

    it("does not send on Enter", async () => {
      const server = await visit();
      await press(box(WHAT.signs));
      await typeIn("A second line comes.");
      await enter();

      expect(server.count("post")).toBe(0);
      expect(field().value).toBe("A second line comes.");
    });

    it("holds the field above the keyboard the way the capture sheet does", async () => {
      await visit();
      await press(box(WHAT.signs));

      expect(field().closest('[class*="--app-offset-top"], [style*="--app-offset-top"]')).not.toBeNull();
    });
  });

  describe("state words", () => {
    it.each([
      ["sazed", { state: "sent" }, "Sent to Sazed"],
      ["sazed", { state: "reading" }, "Sazed is reading"],
      ["sazed", { state: "working" }, "Sazed is working on it"],
      ["sazed", ASKS, "Sazed asks you"],
      ["sazed", { state: "done" }, "Sazed answered"],
      ["sazed", { state: "done", changes: [WORDS] }, "Done"],
      ["sazed", { state: "failed" }, "Sazed couldn't"],
      ["sazed", { state: "done", changes: [WORDS], undone: true }, "Undone"],
      ["claude", { state: "kept" }, "Kept for the next Claude session"],
      ["claude", { state: "reading" }, "A Claude session has it"],
      ["claude", ASKS, "Claude asks you"],
      ["claude", { state: "done" }, "Claude answered"],
      ["claude", { state: "failed" }, "Claude couldn't"],
    ] as [Said["reader"], Partial<Said>, string][])("for %s, %j reads right", async (reader, over, words) => {
      await under({ ...over, reader });

      expect(exactly(note(C1), words)).toBe(true);
      expect(clean(note(C1))).not.toContain("null");
    });

    it("names the Claude session that has it", async () => {
      await under({ reader: "claude", state: "reading", by: "planner-2" });

      expect(clean(note(C1))).toMatch(/A Claude session has it\W{0,4}planner-2/);
    });
  });

  describe("what he can press under a comment", () => {
    it.each([
      ["sent to Sazed", { state: "sent" }, []],
      ["Sazed is reading", { state: "reading" }, []],
      ["Sazed is working on", { state: "working" }, []],
      ["Sazed asks about", ASKS, ["All of them", "Answer in words", "Close", "The old ones"]],
      ["Sazed answered", { state: "done" }, ["Close"]],
      ["Sazed couldn't answer", { state: "failed" }, ["Close", "Keep for Claude", "Try again"]],
      ["kept for Claude", CLAUDES, ["Ask Sazed now", "Close"]],
      ["Claude answered", { reader: "claude", state: "done" }, ["Close"]],
    ] as [string, Partial<Said>, string[]][])("offers only what fits one that is %s", async (_what, over, names) => {
      await under(over);

      expect(offers(C1)).toEqual(names);
    });

    it("offers no handing over once a Claude session has it", async () => {
      await under({ reader: "claude", state: "reading" });

      expect(offers(C1)).not.toContain("Ask Sazed now");
      expect(offers(C1)).not.toContain("Keep for Claude");
    });

    it("offers no handing over on a closed one", async () => {
      await under({ ...CLAUDES, closed: true });
      await press(button("Closed comments · 1"));

      expect(offers(C1)).toEqual(["Open again"]);
    });

    it("answers a question with a choice, and shows what the route answered", async () => {
      const server = await under(ASKS);
      server.on.list = hang;
      await press(action(C1, "All of them"));

      expect(server.bodies("patch")).toEqual([{ picked: "All of them" }]);
      expect(server.calls.find((c) => c.route === "patch")!.id).toBe("c1");
      expect(clean(note(C1))).toContain("You answered: All of them");
      expect(exactly(note(C1), "Sent to Sazed")).toBe(true);
      expect(offers(C1)).toEqual([]);
    });

    it("answers a question in his own words", async () => {
      const server = await under(ASKS);
      await press(action(C1, "Answer in words"));
      expect(fieldName()).toBe("Answer Sazed");
      await typeIn("Only those by water.");
      await press(button("Send"));

      expect(server.bodies("patch")).toEqual([{ picked: "Only those by water." }]);
      expect(server.count("post")).toBe(0);
      expect(clean(note(C1))).toContain("You answered: Only those by water.");
      expect(fieldName()).toBe("Say something about Signs");
      expect(field().value).toBe("");
    });

    it("answers Claude's question, which goes back to being kept", async () => {
      const server = await under({ ...ASKS, reader: "claude" });
      await press(action(C1, "The old ones"));

      expect(server.bodies("patch")).toEqual([{ picked: "The old ones" }]);
      expect(exactly(note(C1), "Kept for the next Claude session")).toBe(true);
    });

    it.each([
      ["Try again", { state: "failed" }, "sazed", "Sent to Sazed"],
      ["Keep for Claude", { state: "failed" }, "claude", "Kept for the next Claude session"],
      ["Ask Sazed now", CLAUDES, "sazed", "Sent to Sazed"],
    ] as [string, Partial<Said>, string, string][])("hands over by %s", async (name, over, reader, words) => {
      const server = await under(over);
      server.on.list = hang;
      await press(action(C1, name));

      expect(server.bodies("patch")).toEqual([{ reader }]);
      expect(exactly(note(C1), words)).toBe(true);
    });

    it("undoes, says so, and asks for the map and the project again at once", async () => {
      const server = await under({ answer: "Changed.", changes: [WORDS] });
      server.on.list = hang;
      const before = [maps(), projects()];
      await press(action(C1, "Undo"));

      expect(server.calls.filter((c) => c.route === "undo").map((c) => c.id)).toEqual(["c1"]);
      expect(exactly(note(C1), "Undone")).toBe(true);
      expect(clean(note(C1))).toContain("It says “Boards on posts” again.");
      expect(maps()).toBeGreaterThan(before[0]);
      expect(projects()).toBeGreaterThan(before[1]);
    });

    it("closes and opens again, the mark and the count following", async () => {
      const server = await visit(said("c1", ON.signs), said("c2", ON.gate));
      await press(box(WHAT.signs));
      await press(action(C1, "Close"));
      expect(server.bodies("patch")).toEqual([{ closed: true }]);
      expect(hasNote(C1)).toBe(false);
      expect(commented(box(WHAT.signs))).toBe(false);
      expect(nameOf(commentsButton())).toBe("Comments, 1 open");

      await press(button("Closed comments · 1"));
      await press(action(C1, "Open again"));
      expect(server.bodies("patch")).toEqual([{ closed: true }, { closed: false }]);
      expect(commented(box(WHAT.signs))).toBe(true);
      expect(nameOf(commentsButton())).toBe("Comments, 2 open");
    });

    const TAPS: [string, Partial<Said>, string, Route][] = [
      ["Undo", { changes: [WORDS] }, "Undo", "undo"],
      ["Close", {}, "Close", "patch"],
      ["Try again", { state: "failed" }, "Try again", "patch"],
      ["Keep for Claude", { state: "failed" }, "Keep for Claude", "patch"],
      ["Ask Sazed now", CLAUDES, "Ask Sazed now", "patch"],
      ["a choice", ASKS, "All of them", "patch"],
    ];

    it.each(TAPS)("sends %s once while the first tap is under way", async (_what, over, name, route) => {
      const server = await under(over);
      server.on[route] = hang;
      const pressed = action(C1, name);
      await click(pressed);
      await advance(100);
      await click(pressed);
      await advance(600);
      await click(pressed);

      expect(server.count(route)).toBe(1);
    });

    it("does nothing for a second tap within half a second, though the first has answered", async () => {
      const server = await under({ state: "failed" });
      await click(action(C1, "Keep for Claude"));
      await advance(200);
      await click(action(C1, "Ask Sazed now"));
      expect(server.bodies("patch")).toEqual([{ reader: "claude" }]);

      await advance(600);
      await click(action(C1, "Ask Sazed now"));
      expect(server.bodies("patch")).toEqual([{ reader: "claude" }, { reader: "sazed" }]);
    });

    it.each(TAPS)("shows why Sazed refused %s under that comment, and asks for the list again", async (_what, over, name, route) => {
      const reason = "That was changed somewhere else.";
      const server = await visit(said("c1", ON.signs, over), said("c2", ON.signs));
      await press(box(WHAT.signs));
      server.on[route] = () => Promise.reject(refused(reason));
      const before = server.count("list");
      await press(action(C1, name));

      const why = leaf(note(C1), reason);
      expect(why).not.toBeNull();
      expect(why!.closest(".text-err")).not.toBeNull();
      expect(clean(openPanel())).not.toContain('"detail"');
      expect(clean(note(C2))).not.toContain(reason);
      expect(server.count("list")).toBeGreaterThan(before);
      await pass(12_000);
      expect(clean(note(C1))).toContain(reason);
    });

    it("drops the reason at the next action", async () => {
      const reason = "It is being answered now.";
      const server = await under({ state: "failed" });
      server.on.patch = () => Promise.reject(refused(reason));
      await press(action(C1, "Try again"));
      expect(clean(note(C1))).toContain(reason);

      delete server.on.patch;
      await advance(100);
      await press(action(C1, "Keep for Claude"));
      expect(clean(note(C1))).not.toContain(reason);
      expect(exactly(note(C1), "Kept for the next Claude session")).toBe(true);
    });

    it("writes to the comment routes and nowhere else, whatever is pressed", async () => {
      await visit(said("c1", ON.signs, { changes: [WORDS], press: "item:aaaa0013" }), said("c2", ON.signs, ASKS));
      await press(box(WHAT.signs));
      await tap(action(C2, "All of them"));
      await tap(action(C1, "Undo"));
      await tap(action(C1, "Close"));
      await typeIn("Approve it, merge it and close the card.");
      await press(button("Send"));

      expect(writes()).toEqual([
        "PATCH board/comments/c2",
        "POST board/comments/c1/undo",
        "PATCH board/comments/c1",
        "POST board/projects/trail-map/comments",
      ]);
    });
  });

  describe("a comment that asks him something", () => {
    const base = { kind: "part", id: "base", name: "Underneath" } as const;
    const atlas = { kind: "part", id: "atlas", name: "Other maps" } as const;

    it.each(["sazed", "claude"] as const)("fills the mark amber and leads the panel when %s asks", async (reader) => {
      await visit(
        said("c1", atlas, CLAUDES, 1),
        said("c2", ON.project, {}, 5),
        said("c3", base, { reader, state: "asks", answer: "Which boards?" }, 60),
      );
      expect(nameOf(commentsButton())).toBe("Comments, 3 open, one waits for your answer");
      expect([commentsButton(), box(WHAT.base), box(WHAT.atlas)].map(amber)).toEqual([true, true, false]);
      expect(box(WHAT.base).textContent).toMatch(/waits? for your answer|asks you/i);
      await openComments();

      expect(sectionNames()[0]).toMatch(/^Waits for your answer/);
      expect(inOrder(note("Words of c3."), note(C2), note(C1))).toBe(true);
    });

    it("does not join what waits for you", async () => {
      vi.mocked(getProjectMap).mockResolvedValue({ ...trail(), waits: [wait()] });
      await visit(said("c1", base, ASKS));

      expect(amber(commentsButton())).toBe(true);
      expect(button("Waits for you: Cut a new key")).toBeTruthy();
    });

    it("puts up no waiting pill of its own", async () => {
      vi.mocked(getProjectMap).mockResolvedValue({ ...trail(), waits: [] });
      await visit(said("c1", base, ASKS));

      expect(amber(commentsButton())).toBe(true);
      expect(buttons().map(nameOf).filter((name) => /^(Waits for you|Needs you|\d+ wait)/.test(name))).toEqual([]);
    });
  });

  describe("the Comments panel", () => {
    it("keeps a comment on a box that is gone, under its old name, and lets him close it", async () => {
      const server = await visit(said("c1", ON.ferry));
      expect(nameOf(commentsButton())).toBe("Comments, 1 open");
      expect(Object.values(WHAT).map((what) => commented(box(what)))).not.toContain(true);
      await openComments();
      expect(sectionNames()).toContain("On a box that is gone · 1");
      expect(clean(note(C1))).toContain("was on: Ferry");
      await press(action(C1, "Close"));

      expect(server.bodies("patch")).toEqual([{ closed: true }]);
      expect(nameOf(commentsButton())).toBe("Comments");
      expect(sectionNames()).toContain("Closed comments · 1");
    });
  });

  describe("words he has typed", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      ["Close", () => press(closeButton())],
      ["Escape", escape],
      ["the phone's Back", phoneBack],
    ])("are kept when the panel goes by %s, and nothing asks", async (_how, leave) => {
      const ask = vi.fn(() => false);
      vi.stubGlobal("confirm", ask);
      const server = await visit();
      await press(box(WHAT.signs));
      await typeIn("Half a thought");
      await leave();
      expect(panel()).toBeNull();
      expect(document.querySelector('[role="alertdialog"]')).toBeNull();
      expect(ask).not.toHaveBeenCalled();

      await press(box(WHAT.signs));
      expect(field().value).toBe("Half a thought");
      expect(server.count("post")).toBe(0);
    });

    it("are each place's own, through the panel's Back and a reload", async () => {
      await visit();
      await press(box(WHAT.place));
      await typeIn("About the places");
      await press(row("Open the gate"));
      expect(field().value).toBe("");
      await typeIn("About the gate");
      await press(backButton()!);
      expect(field().value).toBe("About the places");

      await revisit();
      await press(box(WHAT.place));
      expect(field().value).toBe("About the places");
      await press(closeButton());
      await press(roadStep("Open the gate"));
      expect(field().value).toBe("About the gate");
    });

    it("are each project's own", async () => {
      vi.mocked(getProjectMap).mockImplementation((slug) => Promise.resolve({ ...trail(), slug }));
      vi.mocked(getProject).mockImplementation((slug) => Promise.resolve({ ...PROJECT, slug }));
      await visit();
      await press(box(WHAT.place));
      await typeIn("Only for this project");
      await press(closeButton());
      await act(async () => useNavStore.getState().openItem({ kind: "project", id: "harbour-map" }));
      await advance(500);
      await press(box(WHAT.place));

      expect(field().value).toBe("");
    });

    it("come back with the reader he last picked", async () => {
      await visit();
      await press(box(WHAT.signs));
      await typeIn("For later.");
      await pickClaude();
      await revisit();
      await press(box(WHAT.signs));

      expect(clean(openPanel())).toContain("Kept for the next Claude session");
      expect(clean(openPanel())).not.toContain("Sazed reads it and answers here");
    });

    it("can still be typed and sent where storage is unavailable", async () => {
      const blocked = () => {
        throw new DOMException("blocked", "SecurityError");
      };
      for (const storage of [localStorage, sessionStorage]) {
        for (const method of ["getItem", "setItem", "removeItem"] as const) vi.spyOn(storage, method).mockImplementation(blocked);
      }
      expect(() => localStorage.getItem("any")).toThrow();
      const server = await visit();
      await press(box(WHAT.signs));
      await typeIn("With no storage.");
      await press(button("Send"));

      expect(server.count("post")).toBe(1);
      expect(hasNote("With no storage.")).toBe(true);
    });
  });

  describe("words from a comment or an answer", () => {
    const MARKUP = '<b>bold</b> <img src=x onerror=alert(1)> [a link](https://example.com/a) https://example.com/b';
    const asMarkup = () => openPanel().querySelectorAll("a, b, u, em, img, script, i:not([class])");

    it("are shown as they are, never as markup or a link", async () => {
      await visit(
        said("c1", ON.signs, { text: MARKUP, state: "asks", answer: `So: ${MARKUP}`, choices: ["<i>yes</i>"], picked: "<u>no</u>" }),
        said("c2", ON.signs, {
          changes: [
            { kind: "moved", part: "signs", name: "<em>Signs</em>", from: null, fromName: null, at: "left", to: "place", toName: "<a>Places</a>" },
          ],
        }),
      );
      await press(box(WHAT.signs));
      for (const words of [MARKUP, `So: ${MARKUP}`, "<i>yes</i>", "<u>no</u>", "<em>Signs</em> is now in <a>Places</a>"]) {
        expect(clean(openPanel())).toContain(words);
      }
      expect(asMarkup()).toHaveLength(0);
      await escape();
      await openComments();

      expect(clean(openPanel())).toContain(MARKUP);
      expect(asMarkup()).toHaveLength(0);
    });
  });

  describe("beside what moved since the last visit", () => {
    const stir = async (...start: Said[]) => {
      vi.mocked(getProjectMap).mockResolvedValue(stirred());
      const server = sazed(...start);
      server.look = (opened) => ({ moved: opened ? { ...stirred().moved!, opened: [opened] } : stirred().moved });
      await render(<ProjectsPage />);
      return server;
    };
    const marks = () => [dotted(box(WHAT.place)), commented(box(WHAT.place))];

    it("shows both marks on one box, and opening it drops only the dot", async () => {
      const server = await stir(said("c1", ON.places));
      expect(marks()).toEqual([true, true]);
      expect(clean(box(WHAT.place))).toContain("Places");
      await press(box(WHAT.place));
      expect(server.opened).toEqual(["part:place"]);
      await escape();

      expect(marks()).toEqual([false, true]);
    });

    it("counts opening a comment's box from the Comments panel as opening the box", async () => {
      const server = await stir(said("c1", ON.places));
      await openComments();
      await press(row(C1));

      expect(panelTitle()).toBe("Places");
      expect(server.opened).toEqual(["part:place"]);
    });
  });

  const SEND = /^(Send|Try again)$/;
  const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const NOT_SENT = "Couldn't send it. Your words are still here.";
  const ids = (server: ReturnType<typeof sazed>) => server.bodies("post").map((body) => body.id);
  const disabled = (el: Element) => el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true";
  const send = async (words: string, post?: (server: ReturnType<typeof sazed>) => (call: Call) => unknown) => {
    const server = await visit();
    if (post) server.on.post = post(server);
    await press(box(WHAT.signs));
    await typeIn(words);
    await press(button("Send"));
    return server;
  };

  describe("the words of an answer", () => {
    const answering = async () => {
      const server = await under(ASKS);
      await typeIn("Half a comment.");
      await press(action(C1, "Answer in words"));
      return server;
    };

    it("are typed apart from the comment half typed there, and each comes back", async () => {
      const server = await answering();
      expect(field().value).toBe("");
      await typeIn("Half an answer");
      await press(button("Not now"));
      expect(field().value).toBe("Half a comment.");
      expect(writes()).toEqual([]);

      await press(action(C1, "Answer in words"));
      expect(field().value).toBe("Half an answer");
      await press(button("Send"));
      expect(server.bodies("patch")).toEqual([{ picked: "Half an answer" }]);
      expect(field().value).toBe("Half a comment.");
    });

    it("never post as a comment once the question is answered elsewhere", async () => {
      const server = await answering();
      await typeIn("Half an answer");
      server.set("c1", { state: "done", picked: "All of them", choices: null });
      await poll();
      expect(fieldName()).toBe("Say something about Signs");
      expect(field().value).toBe("Half a comment.");
      await press(button("Send"));

      expect(server.bodies("post").map((body) => body.text)).toEqual(["Half a comment."]);
    });

    it.each(["no longer asks", "is gone"])("are dropped when the question's comment %s", async (how) => {
      const server = await answering();
      await typeIn("Half an answer");
      const asked = server.view("c1");
      if (how === "is gone") server.comments = [];
      else server.set("c1", { state: "done", choices: null });
      await poll();
      server.comments = [asked];
      await poll();
      await press(action(C1, "Answer in words"));

      expect(field().value).toBe("");
    });
  });

  describe("a comment stored once", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const refusing = () => () => Promise.reject(down());
    const storedThen = (answer: () => Promise<never>) => (server: ReturnType<typeof sazed>) => (call: Call) => {
      server.handle(call);
      return answer();
    };

    it("is posted with an id that every retry of the same words keeps, a reload between", async () => {
      const server = await send("Only once.", refusing);
      await advance(100);
      await press(button("Try again"));
      await revisit();
      await press(box(WHAT.signs));
      await press(button(SEND));

      expect(ids(server)).toHaveLength(3);
      expect(ids(server)[0]).toMatch(UUID);
      expect(new Set(ids(server)).size).toBe(1);
    });

    it.each([
      ["the words", () => typeIn("Other words.")],
      ["the reader", pickClaude],
      [
        "the place",
        async () => {
          await press(box(WHAT.place));
          await typeIn("Only once.");
        },
      ],
    ] as [string, () => Promise<void>][])("gets a new id when %s changed", async (_what, change) => {
      const server = await send("Only once.", refusing);
      await change();
      await press(button(SEND));

      expect(ids(server)).toHaveLength(2);
      expect(ids(server)[1]).toMatch(UUID);
      expect(ids(server)[1]).not.toBe(ids(server)[0]);
    });

    it("gives the same words a new id once they are stored", async () => {
      const server = await send("Again.");
      await typeIn("Again.");
      await press(button("Send"));

      expect(new Set(ids(server)).size).toBe(2);
      expect(ids(server)[1]).toMatch(UUID);
    });

    it("has an id on plain http, where crypto.randomUUID is missing", async () => {
      const real = globalThis.crypto;
      vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
      const server = await send("Over plain http.");

      expect(ids(server)[0]).toMatch(UUID);
    });

    it("counts as sent when the reply is lost and the list holds it", async () => {
      const server = await send("Only once.", storedThen(() => Promise.reject(new TypeError("Failed to fetch"))));

      expect(field().value).toBe("");
      expect(clean(openPanel())).not.toContain("Couldn't send it");
      expect(hasNote("Only once.")).toBe(true);
      expect(server.count("post")).toBe(1);
    });

    it("clears the draft and the error when a later list holds it", async () => {
      const server = await send("Only once.", refusing);
      expect(clean(openPanel())).toContain(NOT_SENT);
      server.handle(server.calls.find((c) => c.route === "post")!);
      await poll();

      expect(field().value).toBe("");
      expect(clean(openPanel())).not.toContain("Couldn't send it");
    });

    it("keeps its id when he leaves the page mid-send and sends again", async () => {
      const server = await send("Only once.", () => hang);
      await revisit();
      await press(box(WHAT.signs));
      expect(field().value).toBe("Only once.");
      await press(button(SEND));

      expect(ids(server)).toHaveLength(2);
      expect(ids(server)[0]).toMatch(UUID);
      expect(ids(server)[1]).toBe(ids(server)[0]);
    });

    it("has its draft cleared when the send finished after he left", async () => {
      const server = await send("Only once.", storedThen(hang));
      await revisit();
      await press(box(WHAT.signs));

      expect(field().value).toBe("");
      expect(hasNote("Only once.")).toBe(true);
      expect(server.count("post")).toBe(1);
    });
  });

  describe("a write that never answers", () => {
    it("ends a send after 30 seconds, keeps his words and reads the list again", async () => {
      const server = await send("Still here.", () => hang);
      await pass(25_000);
      expect(clean(openPanel())).not.toContain("Couldn't send it");
      const lists = server.count("list");
      await pass(6_000);

      expect(clean(openPanel())).toContain(NOT_SENT);
      expect(field().value).toBe("Still here.");
      expect(server.count("list")).toBeGreaterThan(lists);
      expect(disabled(button("Try again"))).toBe(false);
      await press(button("Try again"));
      expect(server.count("post")).toBe(2);
    });

    it.each([
      ["Close", {}, "Close", "patch"],
      ["Undo", { changes: [WORDS] }, "Undo", "undo"],
      ["a choice", ASKS, "All of them", "patch"],
    ] as [string, Partial<Said>, string, Route][])("ends %s after 30 seconds, and every button works again", async (_what, over, name, route) => {
      const server = await under(over);
      server.on[route] = hang;
      await press(action(C1, name));
      await pass(25_000);
      expect(clean(note(C1))).not.toContain("Couldn't do that");
      const lists = server.count("list");
      await pass(6_000);

      expect(clean(note(C1))).toContain("Couldn't do that. Try again.");
      expect(server.count("list")).toBeGreaterThan(lists);
      expect(buttons(note(C1)).filter(disabled)).toEqual([]);
      await press(action(C1, name));
      expect(server.count(route)).toBe(2);
    });
  });

  describe("an action under way", () => {
    it.each([
      ["Undo", { changes: [WORDS] }, "Undo", "undo", "Undoing…"],
      ["Close", {}, "Close", "patch", "Closing…"],
      ["Open again", { closed: true }, "Open again", "patch", "Opening…"],
      ["Try again", { state: "failed" }, "Try again", "patch", "Trying…"],
      ["Keep for Claude", { state: "failed" }, "Keep for Claude", "patch", "Sending…"],
      ["Ask Sazed now", CLAUDES, "Ask Sazed now", "patch", "Sending…"],
      ["a choice", ASKS, "All of them", "patch", "Sending…"],
    ] as [string, Partial<Said>, string, Route, string][])("says so on %s, and disables the comment's buttons", async (_what, over, name, route, word) => {
      const server = await under(over);
      if (over.closed) await press(button("Closed comments · 1"));
      server.on[route] = hang;
      await press(action(C1, name));
      const all = buttons(note(C1));

      expect(all.filter((b) => nameOf(b).includes(word))).toHaveLength(1);
      expect(all.filter((b) => !disabled(b)).map(nameOf)).toEqual([]);
    });

    it("is not undone by a list asked for before it that arrives after", async () => {
      const server = await visit(said("c1", ON.signs, { state: "sent" }), said("c2", ON.signs));
      await press(box(WHAT.signs));
      const stale = { comments: [server.view("c1"), server.view("c2")] };
      const held = deferred<unknown>();
      server.on.list = () => held.promise;
      await pass(2_100);
      delete server.on.list;
      await press(action(C2, "Close"));
      await act(async () => held.resolve(stale));
      await advance(0);

      expect(hasNote(C2)).toBe(false);
    });
  });

  describe("a comment on a step that has finished", () => {
    const AS_STEP = { kind: "step", id: "ws-3", name: "Somewhere to park" } as const;

    it.each([
      ["its own stop", AS_STEP, "Somewhere to park"],
      ["the earlier stop it is folded into", { kind: "step", id: "ws-0", name: "Paper sketches" } as const, "2 earlier"],
    ])("marks %s", async (_what, on, stop) => {
      await visit(said("c1", on));

      expect(commented(roadStep(stop))).toBe(true);
    });

    it("shows in that entry's panel, and a new one there is posted as past", async () => {
      const server = await visit(said("c1", AS_STEP));
      await press(roadStep("Somewhere to park"));
      expect(hasNote(C1)).toBe(true);
      await typeIn("And another.");
      await press(button("Send"));

      expect(server.bodies("post").map((body) => body.on)).toEqual([ON.parking]);
    });

    it("keeps its name in All comments, not among the boxes that are gone", async () => {
      await visit(said("c1", AS_STEP));
      await openComments();

      expect(sectionNames().filter((name) => /gone/.test(name))).toEqual([]);
      expect(clean(note(C1))).toContain("Somewhere to park");
      expect(clean(note(C1))).not.toContain("was on");
    });
  });

  describe("the first list", () => {
    it("has not come yet: the Comments panel stays open over a reload", async () => {
      const server = await visit(said("c1", ON.signs));
      await openComments();
      const held = deferred<unknown>();
      server.on.list = () => held.promise;
      await revisit();
      await advance(500);
      await act(async () => held.resolve({ comments: [server.view("c1")] }));
      await advance(500);

      expect(panel()).not.toBeNull();
      expect(panelTitle()).toBe("Comments");
      expect(hasNote(C1)).toBe(true);
    });

    it("moves nothing in the header when it comes", async () => {
      const server = sazed(said("c1", ON.signs));
      const held = deferred<unknown>();
      server.on.list = () => held.promise;
      await render(<ProjectsPage />);
      const around = (el: Element) => {
        const found: string[] = [];
        for (let up = el.parentElement; up; up = up.parentElement) {
          found.push(`${up.tagName} ${up.className} ${up.childElementCount}`);
          if (up.tagName === "HEADER") break;
        }
        return found;
      };
      const shape = () => [around(document.querySelector("header h2")!), around(button("As lists"))];
      const before = shape();
      await act(async () => held.resolve({ comments: [server.view("c1")] }));
      await advance(500);

      expect(nameOf(commentsButton())).toBe("Comments, 1 open");
      expect(shape()).toEqual(before);
    });
  });

  describe("two tabs", () => {
    it("keep each other's drafts", async () => {
      await visit();
      await press(roadStep("Open the gate"));
      await typeIn("From the other tab");
      const theirs = Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)!]);
      localStorage.clear();
      await revisit();
      await press(box(WHAT.signs));
      for (const [key, value] of theirs) localStorage.setItem(key, value);
      await typeIn("From this tab");
      await revisit();
      await press(box(WHAT.signs));
      expect(field().value).toBe("From this tab");
      await press(closeButton());
      await press(roadStep("Open the gate"));

      expect(field().value).toBe("From the other tab");
    });
  });

  describe("a send that ends after he moved on", () => {
    it("leaves the focus in the field he is in", async () => {
      const held = deferred<unknown>();
      const server = await send("Slow one.", (fake) => (call) => held.promise.then(() => fake.handle(call)));
      await press(box(WHAT.place));
      await typeIn("Now writing here.");
      const here = field();
      expect(document.activeElement).toBe(here);
      await act(async () => held.resolve(null));
      await advance(500);

      expect(server.comments).toHaveLength(1);
      expect(document.activeElement).toBe(here);
    });
  });
});

describe("the say mock's stand-in for Sazed", () => {
  let Mock: () => React.ReactNode;
  const KEYS = ["answer", "at", "by", "changes", "choices", "closed", "id", "on", "picked", "press", "project", "reader", "state", "text", "undone", "updated_at"];

  beforeAll(async () => {
    Mock = (await import("@/dev/mocks/project-map.say.page")).default;
  }, 60_000);

  beforeEach(async () => {
    const client = await vi.importActual<typeof import("@/api/client")>("@/api/client");
    const maps = await vi.importActual<typeof import("@/api/projectMap")>("@/api/projectMap");
    const projects = await vi.importActual<typeof import("@/api/projects")>("@/api/projects");
    vi.mocked(apiFetch).mockImplementation(client.apiFetch);
    vi.mocked(getProjectMap).mockImplementation(maps.getProjectMap);
    vi.mocked(getProject).mockImplementation(projects.getProject);
  });

  const show = async (data: string) => {
    await render(
      <MemoryRouter initialEntries={[`/?data=${data}`]}>
        <Mock />
      </MemoryRouter>,
    );
    await advance(1_000);
  };

  it.each(["none", "one", "many", "long", "failed"])("answers the list route with the real shape, with the %s data", async (data) => {
    await show(data);
    const client = await vi.importActual<typeof import("@/api/client")>("@/api/client");
    const asked = client.apiFetch("/board/projects/fernway/comments") as Promise<{ comments: Record<string, unknown>[] }>;
    asked.catch(() => undefined);
    await pass(2_000);
    const { comments } = await asked;

    if (data === "many" || data === "long" || data === "one") expect(comments.length).toBeGreaterThan(0);
    for (const c of comments) {
      expect(Object.keys(c).sort()).toEqual(KEYS);
      expect([typeof c.at, typeof c.updated_at, typeof c.undone, typeof c.closed]).toEqual(["string", "string", "boolean", "boolean"]);
      expect(Number.isFinite(Date.parse(String(c.at)))).toBe(true);
      expect(Array.isArray(c.changes)).toBe(true);
    }
  });

  it("fails a first send with the failed data, and takes the second", async () => {
    await show("failed");
    await openComments();
    await typeIn("A first try.");
    await press(button("Send"));
    await advance(1_000);
    expect(clean(openPanel())).toContain("Couldn't send it");
    await press(button("Try again"));
    await advance(1_000);

    expect(hasNote("A first try.")).toBe(true);
  });
});
