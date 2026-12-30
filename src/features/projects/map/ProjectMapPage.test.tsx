// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/projectMap", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projectMap")>()),
  getProjectMap: vi.fn(),
}));

vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(() => new Promise(() => undefined)),
  getItemCard: vi.fn(() => new Promise(() => undefined)),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));

import { attachmentUrl } from "@/api/notes";
import { getProjectMap } from "@/api/projectMap";

import { PICTURE, WHAT, body, card, trail, unmapped, type Body } from "./mapFixtures";
import {
  VIEWPORTS,
  advance,
  backButton,
  box,
  button,
  buttons,
  clean,
  closeButton,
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
  press,
  render,
  road,
  roadButtons,
  roadStep,
  row,
  rows,
  section,
  sectionNames,
  sheet,
  texts,
  useViewport,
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

async function refresh() {
  await advance(60_000);
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  await advance(500);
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

describe.each(VIEWPORTS)("panels on a %s", (viewport) => {
  useViewport(viewport);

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

describe.each(VIEWPORTS)("pictures and cards on a %s", (viewport) => {
  useViewport(viewport);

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
  ])("opens the card sheet for a card pressed in %s", async (_where, open, title, id) => {
    await mount();
    await open();
    await press(row(title));

    expect(sheet()).toEqual({ kind: "backlog", id });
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
    await refresh();

    expect(roadStep("Oil the gate")).toBeTruthy();
  });

  it("keeps the page when a refresh fails", async () => {
    await mount(trail(), new Error("offline"));
    await refresh();

    expect(vi.mocked(getProjectMap).mock.calls.length).toBeGreaterThan(1);
    expect(roadStep("Open the gate")).toBeTruthy();
    expect(box(WHAT.place)).toBeTruthy();
    expect(pageText()).not.toContain("Try again");
  });
});
