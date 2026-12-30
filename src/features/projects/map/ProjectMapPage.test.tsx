// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { routeLinks } from "./wires";

vi.mock("./wires", async (importOriginal) => {
  const real = await importOriginal<typeof import("./wires")>();
  return { ...real, routeLinks: vi.fn(real.routeLinks) };
});

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@/api/projectMap",async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projectMap")>()),
  getProjectMap: vi.fn(),
}));

vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(),
  getItemCard: vi.fn(() => new Promise(() => undefined)),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/api/projects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projects")>()),
  listProjects: vi.fn(() => Promise.resolve([])),
}));

import { getBacklogItem } from "@/api/backlog";
import { ApiError, apiFetch } from "@/api/client";
import { attachmentUrl } from "@/api/notes";
import { getProjectMap } from "@/api/projectMap";
import type { Wait } from "@/api/projects";
import { useNavStore } from "@/store/navStore";

import { PICTURE, WHAT, backlogItem, body, card, changed, moved, step, stirred, trail, unmapped, wait, without, withoutPart, type Body, type Moved, type Step } from "./mapFixtures";
import {
  PHONE,
  WIDTHS,
  backButton,
  box,
  button,
  buttons,
  cardSheet,
  cardSheetTitle,
  clean,
  closeButton,
  advance,
  coveredBy,
  dashed,
  deferred,
  dotted,
  escape,
  expectTitles,
  glyphs,
  hasBox,
  hasRow,
  inOrder,
  installHarness,
  lines,
  marked,
  nameOf,
  openPanel,
  pageText,
  panel,
  panelTitle,
  poll,
  press,
  render,
  ringed,
  road,
  roadButtons,
  roadStep,
  row,
  rows,
  section,
  sectionNames,
  sheet,
  tab,
  texts,
  useWidth,
} from "./mapHarness";
import { ProjectMapPage } from "./ProjectMapPage";

const onLists = vi.fn();
const onEdit = vi.fn();

function serve(...answers: (Body | Error)[]) {
  let at = 0;
  vi.mocked(getProjectMap).mockImplementation(() => {
    const answer = answers[Math.min(at++, answers.length - 1)];
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(structuredClone(answer));
  });
}

async function mount(...answers: (Body | Error)[]) {
  serve(...(answers.length ? answers : [trail()]));
  await render(<ProjectMapPage slug="trail-map" onLists={onLists} onEdit={onEdit} />);
}

const SECTIONS = {
  now: /^Works today/,
  coming: /^Coming here/,
  inside: /^Inside it/,
  connected: /^Connected to/,
  stalled: /^Started, not moving/,
  waiting: /^Waiting/,
  unplanned: /^Not planned yet/,
  finished: /^Finished/,
  waitsFor: /^Waits for/,
  then: /^Then/,
  lands: /^Where it lands/,
};

const count = (name: RegExp) => clean(section(name).parentElement).match(new RegExp(`${name.source.slice(1)}\\W*(\\d+)`))?.[1];

installHarness();

beforeEach(() => {
  onLists.mockReset();
  onEdit.mockReset();
  vi.mocked(getProjectMap).mockReset();
  vi.mocked(apiFetch).mockReset().mockImplementation(() => new Promise(() => undefined));
  vi.mocked(getBacklogItem).mockImplementation((id) => Promise.resolve(backlogItem(id)));
});

describe("the road", () => {
  it("asks for the project it was given and names it", async () => {
    await mount();
    expect(getProjectMap).toHaveBeenCalledWith("trail-map");
    expect(pageText()).toContain("Trail map");
    expect(pageText()).toContain("Walks that warn you before you set out.");
  });

  it("shows the last two past entries, then Now, then the open steps in order", async () => {
    await mount();
    expectTitles(roadButtons(), [
      "2 earlier",
      "Names on the ridge",
      "Somewhere to park",
      "Open the gate",
      "Mend the stile",
      "Warn about rain",
      "Light the night path",
      "Share a walk",
      "Name the bridges",
      "Mark the wells",
      "Count the stairs",
      "Note the shade",
    ]);
    const now = [...road()!.querySelectorAll("*")].find((el) => !el.children.length && clean(el) === "Now")!;
    expect(inOrder(roadStep("Somewhere to park"), now, roadStep("Open the gate"))).toBe(true);
    expect(clean(roadStep("Names on the ridge"))).toContain("18 Nov");
    expect(clean(roadStep("Somewhere to park"))).toContain("4 Dec");
  });

  it("numbers each step and says its state on the marker", async () => {
    await mount();
    const marker = (title: string) => {
      const img = roadStep(title).querySelector('[role="img"]')!;
      return [clean(img), img.getAttribute("aria-label")];
    };
    expect(marker("Open the gate")).toEqual(["1", "In flight"]);
    expect(marker("Mend the stile")).toEqual(["2", "Needs you"]);
    expect(marker("Warn about rain")).toEqual(["3", "Next"]);
    expect(marker("Light the night path")).toEqual(["4", "Needs you later"]);
  });

  it("says under a step what it waits on", async () => {
    await mount();
    expect(clean(roadStep("Open the gate"))).toContain("being built");
    expect(clean(roadStep("Mend the stile"))).toContain("needs your key");
    expect(clean(roadStep("Warn about rain"))).toContain("after 1");
    expect(clean(roadStep("Name the bridges"))).toContain("after 1 and 3");
    expect(clean(roadStep("Light the night path"))).toContain("your pick of lamp");
    expect(clean(roadStep("Share a walk"))).not.toMatch(/after|needs|being built/);
  });
});

describe("the map", () => {
  it("draws every part, left to right and then underneath", async () => {
    await mount();
    const boxes = Object.values(WHAT).map(box);
    expect(inOrder(...boxes)).toBe(true);
    expect(clean(box(WHAT.walker))).toContain("You");
    expect(clean(box(WHAT.trail))).toContain("A trail");
    expect(clean(box(WHAT.atlas))).toContain("Other maps");
  });

  it("shows at most four steps on a part, then how many more", async () => {
    await mount();
    const places = clean(box(WHAT.place));
    for (const title of ["Open the gate", "Light the night path", "Name the bridges", "Mark the wells"]) expect(places).toContain(title);
    expect(places).not.toContain("Count the stairs");
    expect(places).not.toContain("Note the shade");
    expect(places).toContain("and 2 more");
    expect(places).toContain("your pick of lamp");
  });

  it("shows each part only its own steps", async () => {
    await mount();
    expect(clean(box(WHAT.signs))).toContain("Mend the stile");
    expect(clean(box(WHAT.signs))).toContain("needs your key");
    expect(clean(box(WHAT.weather))).toContain("Warn about rain");
    expect(clean(box(WHAT.weather))).toContain("Share a walk");
    expect(clean(box(WHAT.weather))).not.toMatch(/and \d+ more/);
    expect(clean(box(WHAT.trail))).not.toContain("Open the gate");
  });

  it("counts the cards that are not planned and the ones finished", async () => {
    await mount();
    expect(button("4 cards not planned yet")).toBeTruthy();
    expect(button("4 finished")).toBeTruthy();
  });

  it("hands over to the lists and to editing", async () => {
    await mount();
    await press(button("As lists"));
    expect(onLists).toHaveBeenCalledTimes(1);
    await press(button("Edit"));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("opens no panel until something is pressed", async () => {
    await mount();
    expect(panel()).toBeNull();
    expect(marked()).toEqual([]);
  });
});

describe.each(WIDTHS)("panels at %i px", (width) => {
  useWidth(width);

  it("opens a part with what it has, in order, and marks its box", async () => {
    await mount();
    await press(box(WHAT.place));

    expect(panelTitle()).toBe("Places");
    expect(clean(openPanel())).toContain(WHAT.place);
    expect(lines(SECTIONS.now)).toEqual(["Places show who is there", "A closed path is drawn closed"]);
    expect(clean(openPanel().querySelector("blockquote"))).toContain("The gate is shut.");
    expect(clean(openPanel()).toLowerCase()).toContain("a test walk");
    expectTitles(rows(SECTIONS.coming), [
      "Open the gate",
      "Light the night path",
      "Name the bridges",
      "Mark the wells",
      "Count the stairs",
      "Note the shade",
    ]);
    expectTitles(rows(SECTIONS.connected), ["You"]);
    expect(sectionNames().join(" ")).not.toMatch(/Inside it/);
    expect(
      inOrder(
        section(SECTIONS.now),
        openPanel().querySelector("blockquote")!,
        section(SECTIONS.coming),
        section(SECTIONS.connected),
        section(SECTIONS.stalled),
        section(SECTIONS.unplanned),
        section(SECTIONS.finished),
      ),
    ).toBe(true);
    expect(marked()).toEqual([box(WHAT.place)]);
  });

  it("lists a part's loose cards, and folds the waiting and finished ones", async () => {
    await mount();
    await press(box(WHAT.place));

    expectTitles(rows(SECTIONS.stalled), ["Paint the well covers"]);
    expect(count(SECTIONS.stalled)).toBe("1");
    expect(hasRow("Measure the hinge")).toBe(false);
    expect(clean(section(SECTIONS.unplanned))).toContain("1");
    expect(clean(section(SECTIONS.finished))).toContain("2");
    expect(hasRow("Add a picnic spot")).toBe(false);
    expect(hasRow("Pin the car park")).toBe(false);

    await press(section(SECTIONS.unplanned));
    expectTitles(rows(SECTIONS.unplanned), ["Add a picnic spot"]);
    await press(section(SECTIONS.finished));
    expectTitles(rows(SECTIONS.finished), ["Pin the car park", "Survey the ford"]);
    expect(clean(row("Pin the car park").closest("li") ?? row("Pin the car park"))).toContain("4 Dec");
  });

  it("opens a group with everything inside it", async () => {
    await mount();
    await press(box(WHAT.trail));

    expect(panelTitle()).toBe("A trail");
    expectTitles(rows(SECTIONS.inside), ["Places", "Signs", "Weather"]);
    expectTitles(rows(SECTIONS.connected), ["You", "Other maps"]);
    expectTitles(rows(SECTIONS.coming), [
      "Open the gate",
      "Mend the stile",
      "Warn about rain",
      "Light the night path",
      "Share a walk",
      "Name the bridges",
      "Mark the wells",
      "Count the stairs",
      "Note the shade",
    ]);
    expectTitles(rows(SECTIONS.stalled), ["Paint the well covers"]);
    expect(clean(section(SECTIONS.finished))).toContain("3");
    expect(marked()).toEqual([box(WHAT.trail)]);
  });

  it("marks on a part's row whether something there needs you or is being built", async () => {
    await mount();
    await press(box(WHAT.trail));

    expect(glyphs(row(WHAT.place))).toEqual(["In flight"]);
    expect(glyphs(row(WHAT.signs))).toEqual(["Needs you"]);
    expect(glyphs(row(WHAT.weather))).toEqual([]);
  });

  it("leaves out every section a part has nothing for", async () => {
    await mount();
    await press(box(WHAT.base));

    expect(panelTitle()).toBe("Underneath");
    expect(clean(openPanel())).toContain(WHAT.base);
    expect(sectionNames()).toEqual([]);
    expect(openPanel().querySelector("img, blockquote, li")).toBeNull();
  });

  it("opens a step with what it waits for, what follows, where it lands and its cards", async () => {
    await mount();
    await press(roadStep("Open the gate"));

    expect(panelTitle()).toBe("Open the gate");
    expect(clean(openPanel())).toMatch(/In flight ?· ?number 1 of 9/);
    expect(clean(openPanel())).toContain("The old hinge sticks.");
    expect(clean(openPanel())).toContain("Nothing. It is being built.");
    expect(rows(SECTIONS.waitsFor)).toEqual([]);
    expectTitles(rows(SECTIONS.then), ["Warn about rain", "Light the night path", "Name the bridges"]);
    expectTitles(rows(SECTIONS.lands), ["Places"]);
    expect(hasRow("Draw the gate hinge")).toBe(true);
    expect(hasRow("Measure the hinge")).toBe(true);
    expect(marked()).toEqual([roadStep("Open the gate")]);
  });

  it("lists the open steps a step waits for", async () => {
    await mount();
    await press(roadStep("Light the night path"));

    expect(clean(openPanel())).toMatch(/Needs you later ?· ?number 4 of 9/);
    expectTitles(rows(SECTIONS.waitsFor), ["Open the gate", "Mend the stile"]);
    expect(sectionNames().filter((n) => SECTIONS.then.test(n))).toEqual([]);
  });

  it("says what a step needs from you", async () => {
    await mount();
    await press(roadStep("Mend the stile"));

    expect(clean(openPanel())).toMatch(/Needs you ?· ?number 2 of 9/);
    expect(clean(openPanel())).toContain("You: your key");
    expectTitles(rows(SECTIONS.then), ["Light the night path"]);
  });

  it("leaves out what a step has none of", async () => {
    await mount();
    await press(roadStep("Share a walk"));

    expect(clean(openPanel())).toContain("A link that opens the same walk");
    expect(clean(openPanel())).toContain("Nothing. It can start.");
    expectTitles(rows(SECTIONS.lands), ["Other maps", "Weather"]);
    expect(sectionNames().join(" | ")).not.toMatch(/Then|on the board|In it/);
  });

  it("opens a past entry with what it finished", async () => {
    await mount();
    await press(roadStep("Somewhere to park"));

    expect(panelTitle()).toBe("Somewhere to park");
    expect(clean(openPanel())).toContain("4 Dec");
    expect(count(SECTIONS.finished)).toBe("1");
    expectTitles(rows(SECTIONS.finished), ["Pin the car park"]);
  });

  it.each(["2 earlier", "4 finished"])("opens how it got here from %s, newest first and folded", async (name) => {
    await mount();
    await press(button(name));

    expect(panelTitle()).toBe("How it got here");
    expect(clean(openPanel())).toMatch(/newest first/);
    expect(clean(openPanel())).not.toMatch(/null|Invalid|NaN/);
    expectTitles(
      sectionNames().map((n) => section(new RegExp(`^${n.slice(0, 12)}`))),
      ["Somewhere to park", "Names on the ridge", "A first walk", "Paper sketches"],
    );
    expect(hasRow("Survey the ford")).toBe(false);
    await press(section(/^A first walk/));
    expect(hasRow("Survey the ford")).toBe(true);
    expect(hasRow("Pin the car park")).toBe(false);
  });

  it("opens the cards that are not planned yet, the stalled ones apart", async () => {
    await mount();
    await press(button("4 cards not planned yet"));

    expect(panelTitle()).toBe("Not planned yet");
    expectTitles(rows(SECTIONS.stalled), ["Paint the well covers", "Tidy the legend"]);
    expect(count(SECTIONS.stalled)).toBe("2");
    expectTitles(rows(SECTIONS.waiting), ["Add a picnic spot", "Sketch a tide table"]);
    expect(count(SECTIONS.waiting)).toBe("2");
    expect(hasRow("Draw the gate hinge")).toBe(false);
    expect(hasRow("Buy a compass")).toBe(false);
  });

  it("goes from panel to panel and Back, the mark following", async () => {
    await mount();
    await press(box(WHAT.place));
    expect(backButton()).toBeNull();

    await press(row("Open the gate"));
    expect(panelTitle()).toBe("Open the gate");
    expect(marked()).toEqual([roadStep("Open the gate")]);
    expect(backButton()).not.toBeNull();

    await press(row("Name the bridges"));
    expect(panelTitle()).toBe("Name the bridges");

    await press(backButton()!);
    expect(panelTitle()).toBe("Open the gate");
    await press(backButton()!);
    expect(panelTitle()).toBe("Places");
    expect(marked()).toEqual([box(WHAT.place)]);
    expect(backButton()).toBeNull();
  });

  it("starts a fresh trail after the panel is closed", async () => {
    await mount();
    await press(box(WHAT.place));
    await press(row("Open the gate"));
    await press(closeButton());
    await press(box(WHAT.signs));

    expect(panelTitle()).toBe("Signs");
    expect(backButton()).toBeNull();
  });

  it("moves focus into the panel", async () => {
    await mount();
    await press(box(WHAT.place));

    expect(openPanel().contains(document.activeElement)).toBe(true);
  });

  it.each([
    ["the close button", async () => press(closeButton())],
    ["Escape", escape],
  ])("closes with %s and returns focus to the box that was pressed", async (_how, close) => {
    await mount();
    const pressed = box(WHAT.place);
    await press(pressed);
    await press(row("Open the gate"));
    await close();

    expect(panel()).toBeNull();
    expect(marked()).toEqual([]);
    expect(document.activeElement).toBe(pressed);
  });

  it.each([
    ["a road step", () => roadStep("Mend the stile")],
    ["a past entry", () => roadStep("Somewhere to park")],
    ["the loose cards", () => button("4 cards not planned yet")],
  ])("returns focus to %s after Escape", async (_what, find) => {
    await mount();
    const pressed = find();
    await press(pressed);
    await escape();

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(pressed);
  });
});

describe.each(WIDTHS)("pictures and cards at %i px", (width) => {
  useWidth(width);

  const pictures = () => [...document.querySelectorAll<HTMLImageElement>('img[alt="The ford after rain"]')];

  it("loads a part's picture through the vault attachment address and enlarges it on press", async () => {
    await mount();
    await press(box(WHAT.place));

    expect(openPanel().querySelector("figcaption")!.textContent).toContain("The ford after rain");
    const picture = openPanel().querySelector<HTMLImageElement>('img[alt="The ford after rain"]')!;
    expect(picture.getAttribute("src")!.startsWith(attachmentUrl(PICTURE))).toBe(true);

    const enlarge = picture.closest("button")!;
    const before = pictures().length;
    await press(enlarge);
    const stretched = enlarge.getAttribute("aria-pressed") === "true" || enlarge.getAttribute("aria-expanded") === "true";
    expect(stretched || pictures().length > before).toBe(true);
  });

  it.each([
    ["a finished fold", async () => {
      await press(box(WHAT.place));
      await press(section(SECTIONS.finished));
    }, "Pin the car park", "aaaa0005"],
    ["a step", async () => press(roadStep("Open the gate")), "Draw the gate hinge", "aaaa0001"],
    ["a past entry", async () => press(roadStep("Somewhere to park")), "Pin the car park", "aaaa0005"],
    ["the loose cards", async () => press(button("4 cards not planned yet")), "Tidy the legend", "aaaa0008"],
  ])("shows the card sheet on top for a card pressed in %s", async (_where, open, title, id) => {
    await mount();
    await open();
    await press(row(title));

    expect(sheet()).toEqual({ kind: "backlog", id });
    expect(cardSheetTitle()).toBe(`Sheet for ${id}`);
    expect(coveredBy(cardSheet()!)).toEqual([]);
  });
});

describe("loose cards", () => {
  it("counts and lists unfinished cards on no step, whatever their state", async () => {
    const data = trail();
    data.cards.push(
      card("aaaa0021", "Ask about the bridge", { stage: "needs_me", status: "needs_me" }),
      card("aaaa0022", "Plant the waymarks", { stage: "doing", status: "in_flight" }),
    );
    await mount(data);
    await press(button("6 cards not planned yet"));

    expect(hasRow("Ask about the bridge")).toBe(true);
    expect(hasRow("Plant the waymarks")).toBe(true);
  });
});

describe("a project with no map", () => {
  it("shows the road alone", async () => {
    await mount(unmapped());

    expect(roadStep("Open the gate")).toBeTruthy();
    expect(roadStep("Somewhere to park")).toBeTruthy();
    for (const what of Object.values(WHAT)) expect(hasBox(what)).toBe(false);
    expect(button("As lists")).toBeTruthy();
    expect(button("Edit")).toBeTruthy();
  });

  it("still opens a step, with no part to land on", async () => {
    await mount(unmapped());
    await press(roadStep("Open the gate"));

    expect(panelTitle()).toBe("Open the gate");
    expect(sectionNames().filter((n) => SECTIONS.lands.test(n))).toEqual([]);
    expect(hasRow("Draw the gate hinge")).toBe(true);
  });
});

describe("a project with nothing yet", () => {
  it("says so in a line, and offers no empty panels", async () => {
    await mount(body());

    expect(texts().filter((t) => /\b(no|nothing)\b/i.test(t))).toHaveLength(1);
    expect(buttons().map(nameOf).filter((n) => /earlier|finished|not planned/i.test(n))).toEqual([]);
    expect(button("As lists")).toBeTruthy();
    expect(button("Edit")).toBeTruthy();
  });
});

describe("loading", () => {
  it("says a first load failed, and Try again loads the page", async () => {
    await mount(new Error("offline"), trail());

    expect(pageText()).toMatch(/couldn't|could not|can't|failed/i);
    expect(road()).toBeNull();
    await press(button("Try again"));
    expect(roadStep("Open the gate")).toBeTruthy();
    expect(pageText()).not.toContain("Try again");
  });

  it("picks up what changed on a refresh", async () => {
    const later = trail();
    later.road.steps[0] = { ...later.road.steps[0], title: "Oil the gate" };
    await mount(trail(), later);
    await poll();

    expect(roadStep("Oil the gate")).toBeTruthy();
  });

  it("keeps the page when a refresh fails", async () => {
    await mount(trail(), new Error("offline"));
    await poll();

    expect(vi.mocked(getProjectMap).mock.calls.length).toBeGreaterThan(1);
    expect(roadStep("Open the gate")).toBeTruthy();
    expect(box(WHAT.place)).toBeTruthy();
    expect(pageText()).not.toContain("Try again");
  });
});

describe.each([PHONE, 1440])("what a poll takes away at %i px", (width) => {
  useWidth(width);

  async function now(data: Body) {
    serve(data);
    await poll();
  }

  it("steps back to the panel the gone step was opened from", async () => {
    await mount();
    await press(box(WHAT.place));
    await press(row("Open the gate"));
    await now(without("gate"));

    expect(panelTitle()).toBe("Places");
    expect(backButton()).toBeNull();
  });

  it("steps back over every gone step, to what is left", async () => {
    await mount();
    await press(box(WHAT.place));
    await press(row("Open the gate"));
    await press(row("Name the bridges"));
    await now(without("gate", "bridges"));

    expect(panelTitle()).toBe("Places");
    expect(backButton()).toBeNull();
  });

  it("goes Back past a step that went while another was open over it", async () => {
    await mount();
    await press(box(WHAT.place));
    await press(row("Open the gate"));
    await press(row("Name the bridges"));
    await now(without("gate"));
    expect(panelTitle()).toBe("Name the bridges");

    await press(backButton()!);
    expect(panelTitle()).toBe("Places");
  });

  it("steps back from a part that went to the group it was opened from", async () => {
    await mount();
    await press(box(WHAT.trail));
    await press(row(WHAT.signs));
    await now(withoutPart("signs"));

    expect(panelTitle()).toBe("A trail");
    expect(backButton()).toBeNull();
  });

  it.each([
    ["the gone step was opened from the road", () => roadStep("Open the gate"), () => without("gate")],
    ["the gone part was opened from the map", () => box(WHAT.signs), () => withoutPart("signs")],
  ])("closes when %s", async (_why, find, next) => {
    await mount();
    await press(find());
    await now(next());

    expect(panel()).toBeNull();
    expect(marked()).toEqual([]);
  });
});

describe("a card on a step", () => {
  it("never shows as not planned in a part, wherever its step lands", async () => {
    const data = trail();
    data.road.steps.push(step(10, "naming", "Name the trail"));
    data.cards.push(
      card("aaaa0031", "Order new posts", { part: "place", step: "stile" }),
      card("aaaa0032", "Choose a trail name", { part: "place", step: "naming" }),
    );
    await mount(data);
    await press(box(WHAT.place));
    expect(clean(section(SECTIONS.unplanned))).toMatch(/1$/);
    await press(section(SECTIONS.unplanned));

    expectTitles(rows(SECTIONS.unplanned), ["Add a picnic spot"]);
  });
});

describe("a step's words", () => {
  it("says blocked on the road for a blocked step with some cards done", async () => {
    await mount(changed({ rain: { status: "blocked", waits_for: [], done: 1, total: 3 } }));

    expect(clean(roadStep("Warn about rain"))).toMatch(/blocked/i);
  });

  it.each(["in_flight", "next"] as const)("does not read all done on an open %s step", async (status) => {
    await mount(changed({ wells: { status, done: 2, total: 2 } }));
    expect(clean(roadStep("Mark the wells"))).not.toMatch(/2 of 2 done/);

    await press(box(WHAT.place));
    expect(clean(row("Mark the wells"))).not.toMatch(/2 of 2 done/);
  });

  it.each([
    ["in flight", { status: "in_flight" }],
    ["blocked", { status: "blocked" }],
    ["next", { status: "next" }],
    ["waiting on another", { status: "next", waits_for: ["gate"] }],
  ] as [string, Partial<Step>][])("gives the count in the panel of a step that is %s", async (_state, over) => {
    await mount(changed({ share: { ...over, done: 3, total: 7 } }));
    await press(roadStep("Share a walk"));

    expect(clean(openPanel())).toMatch(/3 ?(of|\/) ?7/);
  });

  it.each([
    ["has a card done and is next", { status: "next", done: 1, total: 3 }],
    ["has a card done and is planned", { status: "planned", done: 1, total: 3 }],
    ["has a card done and is blocked", { status: "blocked", done: 1, total: 3 }],
    ["has every card done", { status: "next", done: 2, total: 2 }],
    ["is being built", { status: "in_flight", done: 0, total: 1 }],
  ] as [string, Partial<Step>][])("does not say a step can start when it %s", async (_state, over) => {
    await mount(changed({ share: over }));
    await press(roadStep("Share a walk"));

    expect(clean(openPanel())).not.toContain("Nothing. It can start.");
  });

  it("does not say a step can start when its card was started and has stalled", async () => {
    const data = changed({ share: { status: "next", total: 1, cards: ["item:aaaa0040"] } });
    data.cards.push(card("aaaa0040", "Draft the share link", { stage: "doing", status: "stalled", step: "share" }));
    await mount(data);
    await press(roadStep("Share a walk"));

    expect(clean(openPanel())).not.toContain("Nothing. It can start.");
  });
});

describe("a part with nothing finished", () => {
  const BARE = "nothing finished yet";
  const open = (part: string) => card("aaaa0050", "Cache the tiles", { part });

  function withBase(over: { now?: string[] }, ...cards: ReturnType<typeof card>[]) {
    const data = trail();
    data.map = { ...data.map!, parts: data.map!.parts.map((p) => (p.id === "base" ? { ...p, ...over } : p)) };
    data.cards.push(...cards);
    return data;
  }

  it("is dashed, and the key says what that means, when it only has open cards", async () => {
    await mount(withBase({}, open("base")));

    expect(dashed(box(WHAT.base))).toBe(true);
    expect(pageText()).toContain(BARE);
  });

  it.each([
    ["has no cards at all", () => withBase({})],
    ["has lines on what works today", () => withBase({ now: ["Walks are kept on the phone"] }, open("base"))],
    ["has a finished card", () => withBase({}, open("base"), card("aaaa0051", "Keep a walk", { stage: "done", status: "done", part: "base" }))],
  ])("is plain, and the key is silent, when it %s", async (_why, data) => {
    await mount(data());

    expect(dashed(box(WHAT.base))).toBe(false);
    expect(Object.values(WHAT).filter((what) => what !== WHAT.trail && dashed(box(what)))).toEqual([]);
    expect(pageText()).not.toContain(BARE);
  });
});

describe("what lights the page", () => {
  useWidth(1280);

  let typed = false;
  const note = (e: Event) => {
    typed = e.type === "keydown";
  };

  beforeEach(() => {
    typed = false;
    for (const type of ["keydown", "pointerdown"]) document.addEventListener(type, note, true);
    const real = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":focus-visible" ? typed && this === document.activeElement : real.call(this, selector);
    });
  });

  afterEach(() => {
    for (const type of ["keydown", "pointerdown"]) document.removeEventListener(type, note, true);
  });

  const faded = (el: Element) => el.classList.contains("opacity-30");
  const anyFaded = () => document.querySelectorAll(".opacity-30").length;
  const mouse = (el: Element, type: string, over: PointerEventInit = {}) =>
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "mouse", ...over }));
  const leave = async (el: Element) => act(async () => void mouse(el, "pointerout", { relatedTarget: document.body }));

  async function click(el: HTMLElement) {
    await act(async () => {
      mouse(el, "pointerover");
      mouse(el, "pointerdown");
      el.focus();
      mouse(el, "pointerup");
    });
    await press(el);
  }

  function expectPlacesLit() {
    expect(faded(roadStep("Mend the stile"))).toBe(true);
    expect(faded(roadStep("Open the gate"))).toBe(false);
  }

  it("is not faded after a box is clicked and its panel closed, though focus is back on the box", async () => {
    await mount();
    const pressed = box(WHAT.place);
    await click(pressed);
    await leave(pressed);
    await click(closeButton());

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(pressed);
    expect(anyFaded()).toBe(0);
  });

  it("lights a box that has the keyboard's focus", async () => {
    await mount();
    await act(async () => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      box(WHAT.place).focus();
    });

    expectPlacesLit();
  });

  it("lights a box under the mouse, and only while it is there", async () => {
    await mount();
    await act(async () => void mouse(box(WHAT.place), "pointerover"));
    expectPlacesLit();

    await leave(box(WHAT.place));
    expect(anyFaded()).toBe(0);
  });
});

describe("link routes", () => {
  function measuredAt(wide: number) {
    const rect = { left: 0, top: 0, x: 0, y: 0, right: wide, bottom: 100, width: wide, height: 100, toJSON: () => ({}) };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(rect as DOMRect);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(wide);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(wide);
    vi.mocked(routeLinks).mockClear();
  }

  describe("on a phone", () => {
    useWidth(PHONE);

    it("are not worked out", async () => {
      measuredAt(358);
      const hidden = document.createElement("style");
      hidden.textContent = "svg { display: none; }";
      document.head.appendChild(hidden);
      await mount();
      hidden.remove();

      expect(box(WHAT.place)).toBeTruthy();
      expect(routeLinks).not.toHaveBeenCalled();
    });
  });

  describe("on a desktop", () => {
    useWidth(1280);

    it("are worked out", async () => {
      measuredAt(1100);
      await mount();

      expect(routeLinks).toHaveBeenCalled();
    });
  });
});

describe("a part's links", () => {
  it("are all named in its panel, however far apart the parts are", async () => {
    const data = trail();
    data.map = { ...data.map!, links: [...data.map!.links, "walker > atlas", "base > walker"] };
    await mount(data);
    await press(box(WHAT.walker));

    const named = rows(SECTIONS.connected).map(clean).join(" | ");
    for (const name of ["A trail", "Places", "Other maps", "Underneath"]) expect(named).toContain(name);
    expect(rows(SECTIONS.connected)).toHaveLength(4);
  });
});

describe("what waits for you, as Sazed sends it", () => {
  const PLANS_HEADING = /^Plans to read/;
  const ANY_PILL = /^(Waits for you|Needs you:)|waits? for you|to read$/;

  function calm(): Body {
    const data = changed({ stile: { status: "next", needs: null } });
    data.cards = data.cards.map((c) => (c.id === "item:aaaa0013" ? { ...c, stage: "next", status: "next" } : c));
    return data;
  }

  const merge = wait({ card_id: "item:aaaa0013", step: "stile", part: "signs", since: "2026-12-24T12:00:00Z" });
  const answer = wait({
    kind: "answer",
    card_id: "item:aaaa0002",
    part: "place",
    title: "Paint the well covers",
    since: "2026-12-26T12:00:00Z",
  });
  const hand = wait({ kind: "hand", card_id: "item:aaaa0003", part: "place", title: "Add a picnic spot" });
  const say = wait({ kind: "say", card_id: null, step: "rain", title: "Warn about rain", text: "a rain gauge" });
  const plan = (ref: string, title: string, over: Partial<Wait> = {}) => wait({ kind: "plan", card_id: `item:${ref}`, title, ...over });
  const tides = plan("aaaa0007", "Sketch a tide table", { since: "2026-05-02T12:00:00Z" });
  const legend = plan("aaaa0008", "Tidy the legend");
  const compass = plan("aaaa0012", "Choose a compass rose");

  const withWaits = (waits: Wait[], data: Body = calm()) => mount({ ...data, waits });
  const pills = () => buttons().map(nameOf).filter((name) => ANY_PILL.test(name));
  const warm = (name: string) => button(name).classList.contains("text-warn");
  const amber = (part: string) => document.querySelector(`[data-part="${part}"]`)!.classList.contains("border-warn");
  const marker = (title: string) => roadStep(title).querySelector('[role="img"]')!.getAttribute("aria-label");
  const key = () => clean(document.querySelector('[aria-label="Key"]'));

  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  describe("from a Sazed that sends no waits", () => {
    it("keeps today's pill, which opens the step, and today's marks", async () => {
      await mount(trail());

      expect(pills()).toEqual(["Needs you: your key"]);
      expect(marker("Mend the stile")).toBe("Needs you");
      expect(marker("Warn about rain")).toBe("Next");
      expect(amber("signs")).toBe(true);
      expect(key()).toContain("needs you now");
      await press(button("Needs you: your key"));
      expect(panelTitle()).toBe("Mend the stile");
    });
  });

  describe("the pill with one thing waiting", () => {
    it("names the card, in amber, and opens it", async () => {
      await withWaits([merge]);

      expect(pills()).toEqual(["Waits for you: Cut a new key"]);
      expect(warm("Waits for you: Cut a new key")).toBe(true);
      await press(button("Waits for you: Cut a new key"));
      expect(sheet()).toEqual({ kind: "backlog", id: "aaaa0013" });
      expect(cardSheetTitle()).toBe("Sheet for aaaa0013");
      expect(panel()).toBeNull();
    });

    it("uses the card's short name when it has one", async () => {
      await withWaits([{ ...merge, short: "New key" }]);

      expect(pills()).toEqual(["Waits for you: New key"]);
    });

    it("opens the step of a say", async () => {
      await withWaits([say]);

      expect(pills()).toEqual(["Waits for you: Warn about rain"]);
      await press(button("Waits for you: Warn about rain"));
      expect(panelTitle()).toBe("Warn about rain");
      expect(sheet()).toBeUndefined();
    });

    it("still names that one thing when there are plans to read too", async () => {
      await withWaits([merge, tides, legend]);

      expect(pills()).toEqual(["Waits for you: Cut a new key"]);
    });
  });

  describe("the pill with several things waiting", () => {
    it("counts them without the plans, in amber, and opens the panel", async () => {
      await withWaits([merge, answer, hand, say, tides, legend]);

      expect(pills()).toEqual(["4 wait for you"]);
      expect(warm("4 wait for you")).toBe(true);
      await press(button("4 wait for you"));
      expect(panelTitle()).toBe("Waits for you");
      expect(useNavStore.getState().panel?.trail).toEqual(["waits"]);
    });
  });

  describe("the pill with only plans", () => {
    it.each<[string, Wait[]]>([
      ["1 plan to read", [tides]],
      ["3 plans to read", [tides, legend, compass]],
    ])("is a plain one that says %s", async (name, waits) => {
      await withWaits(waits);

      expect(pills()).toEqual([name]);
      expect(warm(name)).toBe(false);
      await press(button(name));
      expect(panelTitle()).toBe("Waits for you");
      expectTitles(rows(PLANS_HEADING), waits.map((w) => w.title));
    });
  });

  describe("the pill with nothing waiting", () => {
    it("is not there, whatever the steps say", async () => {
      await withWaits([], trail());

      expect(pills()).toEqual([]);
    });
  });

  describe("the panel of what waits", () => {
    async function opened() {
      await withWaits([{ ...merge, short: "New key" }, answer, hand, say, tides, legend]);
      await press(button("4 wait for you"));
    }

    it("has one row each, with its name, words and date", async () => {
      await opened();

      expect(clean(row("New key"))).toContain("Merge it");
      expect(clean(row("New key"))).toContain("since 24 Dec");
      expect(clean(row("New key"))).not.toContain("Cut a new key");
      expect(clean(row("Paint the well covers"))).toContain("Answer it");
      expect(clean(row("Paint the well covers"))).toContain("since 26 Dec");
      expect(clean(row("Add a picnic spot"))).toContain("By hand, nobody else can");
      expect(clean(row("Warn about rain"))).toContain("a rain gauge");
      expect(clean(row("Sketch a tide table"))).toContain("Read the plan and say yes");
      expect(clean(row("Sketch a tide table"))).toContain("since 2 May 2026");
    });

    it("says no date where there is none", async () => {
      await opened();

      for (const name of ["Add a picnic spot", "Warn about rain", "Tidy the legend"]) expect(clean(row(name))).not.toContain("since");
    });

    it("keeps the plans apart, under Plans to read, after what waits", async () => {
      await opened();

      expectTitles(rows(PLANS_HEADING), ["Sketch a tide table", "Tidy the legend"]);
      expect(
        inOrder(
          row("New key"),
          row("Paint the well covers"),
          row("Add a picnic spot"),
          row("Warn about rain"),
          section(PLANS_HEADING),
          row("Sketch a tide table"),
        ),
      ).toBe(true);
    });

    it("has no Plans to read when there are none", async () => {
      await withWaits([merge, answer]);
      await press(button("2 wait for you"));

      expect(panelTitle()).toBe("Waits for you");
      expect(sectionNames().join(" ")).not.toContain("Plans to read");
    });

    it("opens a row's card", async () => {
      await opened();
      await press(row("Paint the well covers"));

      expect(sheet()).toEqual({ kind: "backlog", id: "aaaa0002" });
    });

    it("opens a say's step, with the way back", async () => {
      await opened();
      await press(row("Warn about rain"));

      expect(panelTitle()).toBe("Warn about rain");
      await press(backButton()!);
      expect(panelTitle()).toBe("Waits for you");
    });
  });

  describe("what shows as waiting", () => {
    it("is the box a wait is on, and the box holding it", async () => {
      await withWaits([wait({ card_id: "item:aaaa0007", part: "weather", title: "Sketch a tide table" })]);

      expect(amber("weather")).toBe(true);
      expect(amber("trail")).toBe(true);
      for (const other of ["signs", "place", "atlas", "walker", "base"]) expect([other, amber(other)]).toEqual([other, false]);
      expect(key()).toContain("needs you now");
    });

    it("is the step a wait is on, and the boxes that step lands in", async () => {
      await withWaits([say]);

      expect(marker("Warn about rain")).toBe("Needs you");
      expect(marker("Open the gate")).toBe("In flight");
      expect(amber("weather")).toBe(true);
      expect(amber("trail")).toBe(true);
      expect(amber("signs")).toBe(false);
      expect(key()).toContain("needs you now");
      await press(roadStep("Warn about rain"));
      expect(clean(openPanel())).toMatch(/Needs you ?· ?number 3 of 9/);
    });

    it("is a later step too, once a wait is on it", async () => {
      await withWaits([wait({ kind: "hand", card_id: "item:aaaa0003", step: "night", part: "place", title: "Add a picnic spot" })]);

      expect(marker("Light the night path")).toBe("Needs you");
      expect(amber("place")).toBe(true);
    });

    it("is nothing for a plan to read", async () => {
      await withWaits([{ ...tides, step: "rain", part: "weather" }]);

      expect(marker("Warn about rain")).toBe("Next");
      expect(amber("weather")).toBe(false);
      expect(amber("trail")).toBe(false);
      expect(key()).not.toContain("needs you now");
    });

    it("is nothing on a step or box that holds no wait, whatever its status", async () => {
      const data = changed({});
      data.cards = data.cards.map((c) => (c.id === "item:aaaa0013" ? { ...c, stage: "next", status: "next" } : c));
      await withWaits([], data);

      expect(marker("Mend the stile")).not.toBe("Needs you");
      expect(amber("signs")).toBe(false);
      expect(amber("trail")).toBe(false);
      expect(key()).not.toContain("needs you now");
    });
  });

  const nowhere = (title: string, text = "a spare key") => wait({ kind: "say", card_id: null, step: null, title, text });
  const item = (title: string) => [...openPanel().querySelectorAll("li")].find((li) => clean(li).includes(title))!;

  describe("a wait with no card and no step", () => {
    it("is opened by the pill as the panel, where its row is plain text", async () => {
      await withWaits([nowhere("Hand over the shed")]);

      expect(pills()).toEqual(["Waits for you: Hand over the shed"]);
      await press(button("Waits for you: Hand over the shed"));
      expect(panelTitle()).toBe("Waits for you");
      expect(clean(item("Hand over the shed"))).toContain("a spare key");
      expect(hasRow("Hand over the shed")).toBe(false);
      expect(item("Hand over the shed").querySelector('button, [role="button"], [class*="chevron"]')).toBeNull();
    });

    it("keeps its own row key beside another such wait", async () => {
      const errors = vi.spyOn(console, "error");
      await withWaits([nowhere("Hand over the shed"), nowhere("Name the new path")]);
      await press(button("2 wait for you"));

      expect(clean(openPanel())).toContain("Hand over the shed");
      expect(clean(openPanel())).toContain("Name the new path");
      expect(errors.mock.calls.filter((call) => String(call[0]).includes("same key"))).toEqual([]);
    });
  });

  describe("a box's panel", () => {
    it("lists under Needs you every wait that made it amber, each card once", async () => {
      await withWaits([
        wait({ card_id: "item:aaaa0007", part: "trail", title: "Sketch a tide table" }),
        merge,
        { ...answer, step: "gate" },
        say,
        { ...legend, part: "weather" },
        wait({ card_id: "item:aaaa0012", part: "atlas", title: "Choose a compass rose" }),
      ]);
      await press(box(WHAT.trail));

      const needs = lines(/^Needs you/);
      expect(needs).toHaveLength(4);
      for (const title of ["Sketch a tide table", "Cut a new key", "Paint the well covers", "Warn about rain"]) {
        expect([title, needs.filter((line) => line.includes(title)).length]).toEqual([title, 1]);
      }
      expect(buttons(openPanel()).filter((b) => clean(b).includes("Paint the well covers"))).toHaveLength(1);
    });
  });

  describe("a later step", () => {
    const onNight = { step: "night", part: "place" };

    it("is amber for a card on it, without saying what it needs", async () => {
      await withWaits([wait({ ...onNight, card_id: "item:aaaa0003", title: "Add a picnic spot" })]);

      expect(marker("Light the night path")).toBe("Needs you");
      expect(clean(roadStep("Light the night path"))).not.toContain("needs");
    });

    it("says what it needs when the wait is its own say", async () => {
      await withWaits([wait({ ...onNight, kind: "say", card_id: null, title: "Light the night path", text: "your pick of lamp" })]);

      expect(clean(roadStep("Light the night path"))).toContain("needs your pick of lamp");
    });
  });
});

const LOOK = /^\/?board\/projects\/([^/]+)\/look$/;
const DOWN = new ApiError("down", 500);
const FIRST = "Your first look. What moves next gets a dot.";
const STIRRED_LINE = "4 cards moved since yesterday 14:10";

function sazed(...answers: (Moved | null | Error | Promise<Moved | null>)[]) {
  let at = 0;
  const known = new Map<string, Moved | null>();
  vi.mocked(apiFetch).mockImplementation(async (path, init) => {
    const slug = LOOK.exec(path)?.[1];
    if (!slug) return new Promise(() => undefined);
    const { opened } = JSON.parse(String(init?.body)) as { opened?: string };
    if (opened !== undefined) {
      const last = known.get(slug) ?? null;
      const next = last && { ...last, opened: [...last.opened, opened] };
      known.set(slug, next);
      return { moved: next };
    }
    const answer = answers[Math.min(at++, answers.length - 1)];
    if (answer instanceof Error) throw answer;
    const said = await answer;
    known.set(slug, said);
    return { moved: structuredClone(said) };
  });
}

const sent = () =>
  vi.mocked(apiFetch).mock.calls.flatMap(([path, init]) => {
    const slug = LOOK.exec(path)?.[1];
    return slug ? [{ slug, method: init?.method, body: JSON.parse(String(init?.body)) as { opened?: string } }] : [];
  });
const looks = () => sent().filter((s) => s.body.opened === undefined);
const openedRefs = () => sent().flatMap((s) => s.body.opened ?? []);

async function visit(data: Body = stirred()) {
  sazed(data.moved ?? null);
  await mount(data);
}

const offPanel = () => buttons().filter((b) => !b.closest('[role="dialog"]'));
const movedLine = () => offPanel().find((b) => / since (today|yesterday) \d\d:\d\d/.test(clean(b))) ?? null;
const looseButton = () => offPanel().find((b) => /not planned yet$/.test(clean(b)))!;
const finishedButton = () => offPanel().find((b) => /\d+ finished$/.test(clean(b)))!;
const earlierStop = () => roadStep("2 earlier");
const keyText = () => clean(document.querySelector('[aria-label="Key"]'));

function expectNoMarks() {
  expect(document.body.textContent).not.toMatch(/since your last visit/i);
  expect(ringed()).toBe(0);
}

function expectAsToday() {
  expectNoMarks();
  expect(pageText()).not.toMatch(/since yesterday|Nothing moved|first look/i);
}

async function shut() {
  if (panel()) await press(closeButton());
}

describe("looking at a project", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("sends one look with nothing in it when the page opens", async () => {
    await visit();

    expect(sent()).toEqual([{ slug: "trail-map", method: "POST", body: {} }]);
  });

  it("sends no other for a refresh, a focus, or a tab that comes straight back", async () => {
    await visit();
    await poll();
    await tab("hidden");
    await advance(60_000);
    await tab("visible");
    await poll();

    expect(sent()).toHaveLength(1);
  });

  it("looks again every 5 minutes while the tab is visible", async () => {
    await visit();
    await advance(4 * 60_000 + 50_000);
    expect(looks()).toHaveLength(1);
    await advance(25_000);
    expect(looks()).toHaveLength(2);
    await advance(4 * 60_000 + 30_000);
    expect(looks()).toHaveLength(2);
    await advance(45_000);
    expect(looks()).toHaveLength(3);
    expect(sent().map((s) => s.body)).toEqual([{}, {}, {}]);
  });

  it("sends nothing while the tab is hidden, and one look when it is back after more than 5 minutes", async () => {
    await visit();
    await tab("hidden");
    await advance(30 * 60_000);
    expect(looks()).toHaveLength(1);

    await tab("visible");
    expect(looks()).toHaveLength(2);
    await tab("hidden");
    await tab("visible");
    expect(looks()).toHaveLength(2);
  });

  it("stops looking once the page is left", async () => {
    await visit();
    expect(looks()).toHaveLength(1);
    await render(<p>Elsewhere</p>);
    await advance(20 * 60_000);
    await tab("hidden");
    await advance(10 * 60_000);
    await tab("visible");

    expect(looks()).toHaveLength(1);
  });

  describe("and then another one", () => {
    const harbour = (): Body => ({ ...stirred(), slug: "harbour-map", title: "Harbour map" });
    const open = (slug: string) => render(<ProjectMapPage key={slug} slug={slug} onLists={onLists} onEdit={onEdit} />);

    beforeEach(() => {
      vi.mocked(getProjectMap).mockImplementation((slug) => Promise.resolve(slug === "harbour-map" ? harbour() : stirred()));
    });

    it("starts afresh: its own look, and no mark until that answers", async () => {
      const next = deferred<Moved | null>();
      sazed(stirred().moved!, next.promise);
      await open("trail-map");
      await open("harbour-map");

      expect(looks().map((s) => s.slug)).toEqual(["trail-map", "harbour-map"]);
      expect(pageText()).toContain("Harbour map");
      expectAsToday();
      await act(async () => next.resolve(moved()));
      expect(pageText()).toContain("Nothing moved since yesterday 14:10");
      expectNoMarks();
    });

    it("drops an answer that arrives for the one that was left", async () => {
      const first = deferred<Moved | null>();
      sazed(first.promise, new Promise<Moved | null>(() => undefined));
      await open("trail-map");
      await open("harbour-map");
      await act(async () => first.resolve(stirred().moved!));

      expect(looks()).toHaveLength(2);
      expectAsToday();
    });

    it("remembers nothing opened on the one that was left, on coming back to it", async () => {
      sazed(stirred().moved!);
      await open("trail-map");
      await press(box(WHAT.place));
      await shut();
      expect(dotted(box(WHAT.place))).toBe(false);
      await open("harbour-map");
      await open("trail-map");

      expect(looks()).toHaveLength(3);
      expect(dotted(box(WHAT.place))).toBe(true);
    });
  });
});

describe("before the first look answers", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("shows no old mark, whatever the map says, also across its refreshes", async () => {
    const answer = deferred<Moved | null>();
    sazed(answer.promise);
    await mount(stirred());
    expect(looks()).toHaveLength(1);
    expectAsToday();
    await poll();
    expectAsToday();

    await act(async () => answer.resolve(stirred().moved!));
    expect(movedLine()).not.toBeNull();
    expect(clean(movedLine())).toContain(STIRRED_LINE);
    expect(dotted(box(WHAT.place))).toBe(true);
    expect(pageText()).not.toContain("Updated");
  });

  it("says nothing about a first visit either", async () => {
    sazed(new Promise<Moved | null>(() => undefined));
    await mount({ ...trail(), moved: null });

    expect(looks()).toHaveLength(1);
    expectAsToday();
  });

  it("sends nothing as opened for a thing pressed, and its panel says nothing moved", async () => {
    sazed(new Promise<Moved | null>(() => undefined));
    await mount(stirred());
    await press(box(WHAT.place));

    expect(sent().map((s) => s.body)).toEqual([{}]);
    expect(sectionNames().join(" | ")).not.toMatch(/Since/);
  });

  it("trusts the answer over marks the map brought first", async () => {
    sazed(moved());
    await mount(stirred());

    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
    expectNoMarks();
  });

  it("trusts the answer over a map that says this is the first visit", async () => {
    sazed(stirred().moved!);
    await mount({ ...stirred(), moved: null });

    expect(pageText()).not.toContain(FIRST);
    expect(clean(movedLine())).toContain(STIRRED_LINE);
    expect(dotted(box(WHAT.signs))).toBe(true);
  });

  it("keeps the answer when the first map arrives after it", async () => {
    const late = deferred<Body>();
    sazed(moved());
    vi.mocked(getProjectMap).mockImplementation(() => late.promise);
    await render(<ProjectMapPage slug="trail-map" onLists={onLists} onEdit={onEdit} />);
    await advance(1_000);
    await act(async () => late.resolve(stirred()));

    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
    expectNoMarks();
  });

  it("keeps the answer over a map asked for before it, and takes what one asked after says", async () => {
    const answer = deferred<Moved | null>();
    const late = deferred<Body>();
    let asked = 0;
    sazed(answer.promise);
    vi.mocked(getProjectMap).mockImplementation(() => {
      asked++;
      if (asked === 1) return Promise.resolve(stirred());
      if (asked === 2) return late.promise;
      return Promise.resolve(stirred({ cards: ["item:aaaa0013"], steps: [], parts: [] }));
    });
    await render(<ProjectMapPage slug="trail-map" onLists={onLists} onEdit={onEdit} />);
    await advance(10_000);
    expect(asked).toBe(2);
    await advance(1_000);
    await act(async () => answer.resolve(moved()));
    expect(pageText()).toContain("Nothing moved since yesterday 14:10");

    await act(async () => late.resolve(stirred()));
    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
    expectNoMarks();

    await advance(10_000);
    expect(clean(movedLine())).toContain("1 card moved since yesterday 14:10");
    expect(dotted(box(WHAT.signs))).toBe(true);
    expect(dotted(box(WHAT.place))).toBe(false);
  });
});

describe("a look that fails", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("shows nothing, and is not tried again before the next one", async () => {
    sazed(DOWN, stirred().moved!);
    await mount(stirred());
    await poll();
    await tab("hidden");
    await tab("visible");

    expect(looks()).toHaveLength(1);
    expectAsToday();
    expect(pageText()).not.toMatch(/couldn't|failed/i);

    await advance(4 * 60_000 + 30_000);
    expect(looks()).toHaveLength(2);
    expect(clean(movedLine())).toContain(STIRRED_LINE);
    expect(dotted(box(WHAT.place))).toBe(true);
  });

  it("leaves the marks as they were when a later one fails", async () => {
    sazed(stirred().moved!, DOWN);
    await mount(stirred());
    await advance(5 * 60_000 + 15_000);
    expect(looks()).toHaveLength(2);

    expect(clean(movedLine())).toContain(STIRRED_LINE);
    expect(dotted(box(WHAT.place))).toBe(true);
    expect(dotted(roadStep("Open the gate"))).toBe(true);
    expect(pageText()).not.toMatch(/couldn't|failed/i);
    await advance(4 * 60_000);
    expect(looks()).toHaveLength(2);
  });

  it("is today's page with a Sazed that knows neither the route nor what moved", async () => {
    sazed(new ApiError("Not Found", 404));
    await mount(trail());

    expect(looks()).toHaveLength(1);
    expectAsToday();
  });
});

describe("the line under the title", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("says a first visit is the first, with no dot and nothing to press", async () => {
    await visit({ ...trail(), moved: null });

    expect(pageText()).toContain(FIRST);
    expect(pageText()).not.toContain("Updated");
    expect(offPanel().map(nameOf).filter((name) => /first look/i.test(name))).toEqual([]);
    expectNoMarks();
  });

  it("says nothing moved, with no dot and nothing to press", async () => {
    await visit({ ...trail(), moved: moved() });

    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
    expect(pageText()).not.toContain("Updated");
    expect(movedLine()).toBeNull();
    expectNoMarks();
    expect(keyText()).not.toContain("moved");
  });

  it.each([
    ["cards", {}, STIRRED_LINE],
    ["one card", { cards: ["item:aaaa0013"], steps: [], parts: [] }, "1 card moved since yesterday 14:10"],
    ["a step only", { cards: [], steps: ["gate"], parts: [] }, "1 step moved since yesterday 14:10"],
    ["a part only", { cards: [], steps: [], parts: ["atlas"] }, "1 part added since yesterday 14:10"],
  ] as [string, Partial<Moved>, string][])("counts %s, in a line to press, in place of when it was saved", async (_what, over, text) => {
    await visit(stirred(over));

    expect(clean(movedLine())).toContain(text);
    expect(pageText()).not.toContain("Updated");
  });

  it.each([
    ["2026-12-30T09:05:00", "today 09:05"],
    ["2026-12-27T21:40:00", "Sunday 21:40"],
    ["2026-12-01T08:00:00", "1 December 08:00"],
  ])("gives the day and time of %s", async (since, words) => {
    await visit({ ...trail(), moved: moved({ since: new Date(since).toISOString() }) });

    expect(pageText()).toContain(`Nothing moved since ${words}`);
  });
});

describe("what is marked as moved", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("dots the boxes with a moved card or new on the map, and rings the moved squares", async () => {
    await visit();

    for (const what of [WHAT.place, WHAT.signs, WHAT.atlas]) expect([what, dotted(box(what))]).toEqual([what, true]);
    for (const what of [WHAT.walker, WHAT.trail, WHAT.weather, WHAT.base]) expect([what, dotted(box(what))]).toEqual([what, false]);
    expect([WHAT.place, WHAT.signs, WHAT.walker].map((what) => ringed(box(what)))).toEqual([1, 1, 0]);
  });

  it("dots a group that is new, and says since when to a screen reader", async () => {
    await visit(stirred({ parts: ["trail"] }));

    expect(dotted(box(WHAT.trail))).toBe(true);
  });

  it("dots the stops that moved, finished and open", async () => {
    await visit();

    for (const title of ["Somewhere to park", "Open the gate", "Mend the stile"]) expect([title, dotted(roadStep(title))]).toEqual([title, true]);
    for (const title of ["2 earlier", "Names on the ridge", "Warn about rain", "Share a walk"]) {
      expect([title, dotted(roadStep(title))]).toEqual([title, false]);
    }
  });

  it("dots the earlier stop and the finished button when an earlier milestone moved", async () => {
    await visit(stirred({ cards: [], steps: ["ws-1"], parts: [] }));

    expect(dotted(earlierStop())).toBe(true);
    expect(dotted(roadStep("Somewhere to park"))).toBe(false);
  });

  it("dots the loose and finished buttons", async () => {
    await visit();

    expect(dotted(looseButton())).toBe(true);
    expect(dotted(finishedButton())).toBe(true);
  });

  it("leaves those two plain when nothing on them moved", async () => {
    await visit(stirred({ cards: ["item:aaaa0013"], steps: [], parts: [] }));

    expect(clean(movedLine())).toContain("1 card moved");
    expect(dotted(looseButton())).toBe(false);
    expect(dotted(finishedButton())).toBe(false);
  });

  it("dots a part's row inside its group's panel", async () => {
    await visit();
    await press(box(WHAT.trail));

    expect(dotted(row(WHAT.signs))).toBe(true);
    expect(dotted(row(WHAT.weather))).toBe(false);
  });

  it("explains the dot in the key, in words about your visit", async () => {
    await visit();

    expect(keyText()).toContain("moved since your last visit");
    expect(pageText()).not.toMatch(/your last look/i);
  });
});

describe.each([PHONE, 1440])("the panel the line opens at %i px", (width) => {
  useWidth(width);

  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  const open = async () => {
    await visit();
    await press(movedLine()!);
  };

  it("is headed by when, and lists what moved on the road and on the map", async () => {
    await open();

    expect(panelTitle()).toBe("Since yesterday 14:10");
    expectTitles(rows(/^On the road/), ["Somewhere to park", "Open the gate", "Mend the stile"]);
    expectTitles(rows(/^On the map/), ["Signs", "Places", "Other maps", "Not planned yet", "Finished, on no part"]);
    expect(rows(/^On the road/).map(dotted)).toEqual([true, true, true]);
  });

  it("says what happened at each", async () => {
    await open();

    const said: [string, RegExp][] = [
      ["Somewhere to park", /Finished/],
      ["Open the gate", /Started/],
      ["Mend the stile", /1 waits for you/],
      ["Signs", /1 waits for you/],
      ["Places", /1 finished/],
      ["Other maps", /New on the map/],
      ["Not planned yet", /1 started/],
    ];
    for (const [title, words] of said) expect([title, words.test(clean(row(title)))]).toEqual([title, true]);
    expect(sent().map((s) => s.body)).toEqual([{}]);
  });

  it("goes on to a thing, which then has no dot, there or on the page", async () => {
    await open();
    await press(row("Places"));
    expect(panelTitle()).toBe("Places");
    expect(openedRefs()).toEqual(["part:place"]);

    await press(backButton()!);
    expect(dotted(row("Places"))).toBe(false);
    expect(dotted(row("Signs"))).toBe(true);
    await shut();
    expect(dotted(box(WHAT.place))).toBe(false);
  });
});

describe("what moved, in a thing's own panel", () => {
  const SINCE_SECTION = /^Since yesterday 14:10/;

  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it.each([
    ["a finished card", () => box(WHAT.place), ["Survey the ford", "Finished yesterday 16:00"]],
    ["a card that waits for you", () => box(WHAT.signs), ["Cut a new key", "Now waits for you"]],
    ["a card that was started", () => looseButton(), ["Sketch a tide table", "Started"]],
  ] as [string, () => HTMLElement, string[]][])("says of %s what happened to it", async (_what, find, words) => {
    await visit();
    await press(find());

    const found = lines(SINCE_SECTION);
    expect(found).toHaveLength(1);
    for (const text of words) expect(found[0]).toContain(text);
  });

  it("opens the card's sheet from there", async () => {
    await visit();
    await press(box(WHAT.place));
    await press(rows(SINCE_SECTION)[0]);

    expect(sheet()).toEqual({ kind: "backlog", id: "aaaa0004" });
  });

  it("says a new part is new, and a step with no moved card what it did", async () => {
    await visit();
    await press(box(WHAT.atlas));
    expect(clean(openPanel())).toContain("This part is new on the map.");

    await shut();
    await press(roadStep("Open the gate"));
    expect(section(SINCE_SECTION)).toBeTruthy();
    expect(clean(openPanel())).toContain("Started.");
  });

  it("folds all but three once there are more than four", async () => {
    const data = stirred();
    const more = [1, 2, 3, 4, 5].map((n) => card(`bbbb000${n}`, `Extra marker ${n}`, { status: "in_flight", stage: "doing", part: "base" }));
    data.cards.push(...more);
    data.moved = moved({ cards: more.map((c) => c.id) });
    await visit(data);
    await press(box(WHAT.base));

    expect(clean(openPanel())).toContain("2 more cards");
    expect([1, 2, 3, 4, 5].filter((n) => lines(SINCE_SECTION).some((line) => line.includes(`Extra marker ${n}`)))).toHaveLength(3);
  });

  it("has no such section on a thing where nothing moved", async () => {
    await visit();
    await press(box(WHAT.walker));

    expect(panelTitle()).toBe("You");
    expect(sectionNames().join(" | ")).not.toMatch(/Since/);
  });

  it("says nothing of what was decided or turned down", async () => {
    const data = stirred();
    data.cards = data.cards.map((c) =>
      c.id === "item:aaaa0004" ? Object.assign({ ...c }, { decided: "Walk round it.", turned_down: "Wade across." }) : c,
    );
    await visit(data);
    await press(box(WHAT.place));

    expect(section(SINCE_SECTION)).toBeTruthy();
    expect(clean(openPanel())).not.toMatch(/Decided|Turned down|Walk round it|Wade across/);
  });
});

describe("opening something marked", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it.each([
    ["part:place", () => box(WHAT.place), {}],
    ["part:atlas", () => box(WHAT.atlas), {}],
    ["step:gate", () => roadStep("Open the gate"), {}],
    ["step:stile", () => roadStep("Mend the stile"), {}],
    ["past:ws-3", () => roadStep("Somewhere to park"), {}],
    ["loose", () => looseButton(), {}],
    ["earlier", () => finishedButton(), {}],
    ["earlier", () => earlierStop(), { steps: ["ws-1"] }],
  ] as [string, () => HTMLElement, Partial<Moved>][])("tells Sazed %s once and drops its dot", async (ref, find, over) => {
    await visit(stirred(over));
    expect(dotted(find())).toBe(true);
    await press(find());

    expect(openedRefs()).toEqual([ref]);
    expect(sent().slice(-1)).toEqual([{ slug: "trail-map", method: "POST", body: { opened: ref } }]);
    await shut();
    expect(dotted(find())).toBe(false);
    await press(find());
    expect(openedRefs()).toEqual([ref]);
  });

  it("tells Sazed nothing for a thing where nothing moved", async () => {
    await visit();
    await press(box(WHAT.walker));
    await shut();
    await press(roadStep("Warn about rain"));

    expect(sent().map((s) => s.body)).toEqual([{}]);
  });

  it("takes the ring off its squares, and leaves the line's count and the other marks", async () => {
    await visit();
    await press(box(WHAT.place));
    await shut();

    expect(ringed(box(WHAT.place))).toBe(0);
    expect(ringed(box(WHAT.signs))).toBe(1);
    expect(dotted(box(WHAT.signs))).toBe(true);
    expect(clean(movedLine())).toContain(STIRRED_LINE);
  });

  it("keeps the dot off when the map refreshes and at the next look, though neither says it was opened", async () => {
    await visit();
    await press(box(WHAT.place));
    await shut();
    await poll();
    expect(dotted(box(WHAT.place))).toBe(false);

    await advance(5 * 60_000);
    expect(looks()).toHaveLength(2);
    expect(dotted(box(WHAT.place))).toBe(false);
    expect(ringed(box(WHAT.place))).toBe(0);
    expect(dotted(box(WHAT.signs))).toBe(true);
    expect(openedRefs()).toEqual(["part:place"]);
  });

  it("keeps the dot off when telling Sazed fails", async () => {
    sazed(stirred().moved!);
    const answer = vi.mocked(apiFetch).getMockImplementation()!;
    vi.mocked(apiFetch).mockImplementation((path, init) => (String(init?.body).includes("opened") ? Promise.reject(DOWN) : answer(path, init)));
    await mount(stirred());
    await press(box(WHAT.place));
    await shut();
    await poll();

    expect(openedRefs()).toEqual(["part:place"]);
    expect(dotted(box(WHAT.place))).toBe(false);
    expect(dotted(box(WHAT.signs))).toBe(true);
  });

  it("has no dot on what Sazed already lists as opened", async () => {
    await visit(stirred({ opened: ["part:place", "loose"] }));

    expect(dotted(box(WHAT.place))).toBe(false);
    expect(dotted(looseButton())).toBe(false);
    expect(dotted(box(WHAT.signs))).toBe(true);
    await press(box(WHAT.place));
    expect(openedRefs()).toEqual([]);
  });
});

describe("what a later answer says", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("shows what a later look answers, before any new map", async () => {
    let asked = 0;
    sazed(moved(), stirred().moved!);
    vi.mocked(getProjectMap).mockImplementation(() =>
      asked++ === 0 ? Promise.resolve({ ...stirred(), moved: moved() }) : new Promise<Body>(() => undefined),
    );
    await render(<ProjectMapPage slug="trail-map" onLists={onLists} onEdit={onEdit} />);
    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
    await advance(5 * 60_000 + 15_000);

    expect(clean(movedLine())).toContain(STIRRED_LINE);
    expect(dotted(box(WHAT.place))).toBe(true);
  });

  it("shows what a later map says moved", async () => {
    sazed(moved());
    await mount({ ...trail(), moved: moved() }, stirred());
    await poll();

    expect(clean(movedLine())).toContain(STIRRED_LINE);
    expect(dotted(box(WHAT.place))).toBe(true);
  });

  it("keeps a newer answer over an older one that lands after it, with the visit shared", async () => {
    const { useVisit } = await import("./useVisit");
    function Shared() {
      const visit = useVisit("trail-map");
      return <ProjectMapPage slug="trail-map" visit={visit} onLists={onLists} onEdit={onEdit} />;
    }
    const older = deferred<Moved | null>();
    sazed(older.promise, moved());
    serve({ ...stirred(), moved: moved() });
    await render(<Shared />);
    await advance(5 * 60_000 + 15_000);
    expect(looks()).toHaveLength(2);
    await act(async () => older.resolve(stirred().moved!));

    expect(pageText()).toContain("Nothing moved since yesterday 14:10");
    expectNoMarks();
  });
});

describe("a card or a step that moved in any other way", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  const latch = (status: string) =>
    card("aaaa0099", "Oil the latch", { status: status as "next", stage: status === "stalled" ? "doing" : "next", part: "base", step: "share" });

  it.each(["next", "stalled", "a word not known yet"])("reads as changed when the only moved card of its box and step is %s", async (status) => {
    const data = trail();
    data.cards.push(latch(status));
    data.moved = moved({ cards: ["item:aaaa0099"] });
    await visit(data);
    await press(movedLine()!);
    expect(clean(row("Underneath"))).toMatch(/1 changed/i);
    expect(clean(row("Share a walk"))).toMatch(/1 changed/i);

    for (const find of [() => box(WHAT.base), () => roadStep("Share a walk")]) {
      await shut();
      await press(find());
      const found = lines(/^Since/);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain("Changed");
      expect(found[0]).not.toMatch(/Finished|Started|waits/);
    }
  });

  it("counts the changed beside the finished", async () => {
    const data = trail();
    const done = card("aaaa0098", "Sand the latch", { status: "done", stage: "done", part: "base", done_at: "2026-12-29T12:00:00Z" });
    data.cards.push(done, latch("next"), { ...latch("stalled"), id: "item:aaaa0097" });
    data.moved = moved({ cards: ["item:aaaa0097", "item:aaaa0098", "item:aaaa0099"] });
    await visit(data);
    await press(movedLine()!);

    expect(clean(row("Underneath"))).toMatch(/1 finished/i);
    expect(clean(row("Underneath"))).toMatch(/2 changed/i);
  });

  it.each([
    ["planned", "Changed"],
    ["next", "Changed"],
    ["blocked", "Changed"],
    ["done", "Finished"],
    ["a word not known yet", "Changed"],
  ])("says of a moved step that is %s, with no moved card, %s", async (status, words) => {
    const data = changed({ share: { status: status as "next" } });
    data.moved = moved({ steps: ["share"] });
    await visit(data);
    await press(movedLine()!);
    expect(clean(row("Share a walk"))).toContain(words);

    await press(row("Share a walk"));
    expect(clean(section(/^Since/).parentElement)).toContain(words);
  });
});

describe("the Since panel once nothing has moved", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("stays open, says so, and offers nothing to press", async () => {
    sazed(stirred().moved!);
    await mount(stirred(), { ...stirred(), moved: moved() });
    await press(movedLine()!);
    await poll();

    expect(panelTitle()).toBe("Since yesterday 14:10");
    expect(clean(openPanel())).toContain("Nothing moved since then.");
    expect(buttons(openPanel()).filter((b) => !/^close/i.test(nameOf(b)))).toEqual([]);
  });
});

describe("opening the earlier milestones", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  const older = (over: Partial<Moved> = {}) => stirred({ cards: [], steps: ["ws-0", "ws-1"], parts: [], ...over });
  const lineDot = () => movedLine()!.querySelector(".rounded-full.bg-ink");

  it.each([
    ["two milestones", {}],
    ["two milestones and a card on no part", { cards: ["item:aaaa0011"] }],
  ] as [string, Partial<Moved>][])("leaves no dot on the line and no key for %s", async (_what, over) => {
    await visit(older(over));
    expect(lineDot()).not.toBeNull();
    expect(keyText()).toContain("moved since your last visit");
    await press(earlierStop());
    await shut();

    expect(dotted(earlierStop())).toBe(false);
    expect(lineDot()).toBeNull();
    expect(keyText()).not.toContain("moved");
    await press(movedLine()!);
    expect(["Paper sketches", "A first walk"].map((title) => dotted(row(title)))).toEqual([false, false]);
  });

  it("has neither when Sazed already lists the fold as opened", async () => {
    await visit(older({ opened: ["earlier"] }));

    expect(dotted(earlierStop())).toBe(false);
    expect(lineDot()).toBeNull();
    expect(keyText()).not.toContain("moved");
  });

  it("keeps both for a milestone the fold does not hold", async () => {
    await visit(older({ steps: ["ws-0", "ws-3"] }));
    await press(earlierStop());
    await shut();

    expect(dotted(roadStep("Somewhere to park"))).toBe(true);
    expect(lineDot()).not.toBeNull();
    expect(keyText()).toContain("moved since your last visit");
  });
});

describe("a page that is not visible", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("sends no first look until it is", async () => {
    await tab("hidden");
    await visit();
    await advance(20 * 60_000);
    expect(sent()).toEqual([]);

    await tab("visible");
    expect(sent().map((s) => s.body)).toEqual([{}]);
    expect(clean(movedLine())).toContain(STIRRED_LINE);
  });
});

describe("two things of the same name", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  it("each get a row of their own in the Since panel", async () => {
    const errors = vi.spyOn(console, "error");
    const data = stirred();
    data.map = { ...data.map!, parts: data.map!.parts.map((p) => (p.id === "signs" ? { ...p, name: "Places" } : p)) };
    data.road.steps = data.road.steps.map((s) => (s.id === "stile" ? { ...s, title: "Open the gate" } : s));
    await visit(data);
    await press(movedLine()!);

    expect(rows(/^On the map/).filter((r) => clean(r).includes("Places"))).toHaveLength(2);
    expect(rows(/^On the road/).filter((r) => clean(r).includes("Open the gate"))).toHaveLength(2);
    expect(errors.mock.calls.filter((call) => String(call[0]).includes("same key"))).toEqual([]);
  });
});

describe("the line's place", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  });

  const updatedShown = () =>
    [...document.querySelectorAll("header *")].some(
      (el) => !el.children.length && /^Updated /.test(clean(el)) && !el.closest('.invisible, .opacity-0, [aria-hidden="true"], [hidden]'),
    );

  it.each([PHONE, 1100, 1440])("never shows Updated first and swaps it for the line, at any width (%i)", async () => {
    const answer = deferred<Moved | null>();
    sazed(answer.promise);
    await mount(stirred());
    expect(updatedShown()).toBe(false);
    await act(async () => answer.resolve(stirred().moved!));

    expect(updatedShown()).toBe(false);
    expect(clean(movedLine())).toContain(STIRRED_LINE);
  });

  it("shows Updated once the first look has failed", async () => {
    sazed(DOWN);
    await mount(stirred());

    expect(updatedShown()).toBe(true);
  });
});
