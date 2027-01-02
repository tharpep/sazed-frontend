// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/lists", () => ({
  getLists: vi.fn(),
  newList: vi.fn(),
  changeList: vi.fn(),
  answerAsk: vi.fn(),
  askFact: vi.fn(),
  tryAgain: vi.fn(),
  pasteWords: vi.fn(),
  lookSoon: vi.fn(),
  takeBackList: vi.fn(),
}));

import { act } from "react";

import { changeList, getLists, newList, type Lists } from "@/api/lists";
import { useNoteRequest } from "@/features/notes/noteRequest";
import { advance, button, buttons, deferred, nameOf, pageText, panel, panelTitle, phoneBack, press, render, tab } from "@/features/projects/map/mapHarness";
import { useNavStore } from "@/store/navStore";

import { all, errands, item, linked, places } from "./listFixtures";
import { alerts, byLabel, hasButton, hasLabel, installLists, sent, serve, tap, type } from "./listsHarness";
import { ListsPage } from "./ListsPage";
import { loadLists } from "./store";

const ERRANDS = "aaaaaaaaaaaa";
const PLACES = "bbbbbbbbbbbb";

installLists();

const heading = () => document.querySelector("h1")?.textContent ?? null;
const boxes = () => [...document.querySelectorAll<HTMLElement>('[role="checkbox"]')];
const checked = () => boxes().map((b) => b.getAttribute("aria-checked") === "true");
const names = () => [...document.querySelectorAll("ul li")].map((li) => li.textContent);
const words = (text: string) => [...document.querySelectorAll<HTMLElement>("label span")].find((el) => el.textContent === text)!;

async function page(data = all([errands(), places()])) {
  serve(data);
  await render(<ListsPage />);
}

async function openList(name: RegExp, data = all([errands(), places()])) {
  await page(data);
  await tap(name);
}

describe("the lists", () => {
  it("shows each list with what is on it", async () => {
    await page();
    expect(pageText()).toContain("Errands2 left");
    expect(pageText()).toContain("Buy stamps, Fix the bike");
    expect(pageText()).toContain("Places to rent2 places · $1,290 to $1,450 a month");
  });

  it("opens a list and goes back with the arrow or the browser", async () => {
    await openList(/^Places to rent/);
    expect(heading()).toBe("Places to rent");
    expect(useNavStore.getState().open["library:lists"]).toEqual({ kind: "list", id: PLACES });
    await tap("Back to lists");
    expect(heading()).toBeNull();
    await tap(/^Errands/);
    expect(heading()).toBe("Errands");
    await phoneBack();
    expect(heading()).toBeNull();
    expect(pageText()).toContain("Places to rent");
  });

  it("shows the newest saved card first", async () => {
    await openList(/^Places to rent/);
    expect(names()[0]).toContain("Willow Duplex");
    expect(names()[1]).toContain("Maple Court");
  });

  it("finds a list made since the lists were last read", async () => {
    await loadLists();
    serve(all([errands({ id: PLACES, name: "Books" })]));
    const slow = deferred<Lists>();
    vi.mocked(getLists).mockReturnValue(slow.promise);
    useNavStore.getState().openItem({ kind: "list", id: PLACES });
    await render(<ListsPage />);
    expect(pageText()).not.toContain("isn't here");
    await act(async () => slow.resolve(all([errands({ id: PLACES, name: "Books" })])));
    expect(heading()).toBe("Books");
  });

  it("says the lists did not load when a missing list cannot be looked for", async () => {
    await loadLists();
    vi.mocked(getLists).mockRejectedValue(new Error("offline"));
    useNavStore.getState().openItem({ kind: "list", id: "ffffffffffff" });
    await page();
    expect(pageText()).toContain("Couldn't load your lists.");
  });

  it("lets a list with steps be opened, not ticked, once no fact is on", async () => {
    await openList(/^Places to rent/, all([places({ facts: [] })]));
    expect(document.querySelector('[role="checkbox"]')).toBeNull();
    await tap(/^Maple Court/);
    expect(panelTitle()).toBe("Maple Court");
  });

  it("says a list that does not exist is not here, and leads back", async () => {
    useNavStore.getState().openItem({ kind: "list", id: "ffffffffffff" });
    await page();
    expect(pageText()).toContain("That list isn't here");
    await tap("See your lists");
    expect(pageText()).toContain("Errands");
    expect(pageText()).not.toContain("isn't here");
  });

  it("says there are none yet and offers to make one", async () => {
    await page(all([]));
    expect(pageText()).toContain("No lists yet");
    expect(buttons().filter((b) => nameOf(b) === "New list").length).toBeGreaterThan(0);
  });
});

describe("loading", () => {
  it("says it is loading", async () => {
    vi.mocked(getLists).mockReturnValueOnce(new Promise(() => undefined));
    await page();
    expect(hasLabel("Loading your lists")).toBe(true);
  });

  it("says the first load failed and tries again", async () => {
    vi.mocked(getLists).mockRejectedValueOnce(new Error("offline"));
    await page();
    expect(alerts().join()).toContain("Couldn't load your lists.");
    await tap("Try again");
    expect(pageText()).toContain("Errands");
    expect(alerts()).toEqual([]);
  });

  it("reads again on coming back, and keeps the lists when that fails", async () => {
    await page();
    await tab("hidden");
    vi.mocked(getLists).mockRejectedValueOnce(new Error("offline"));
    await tab("visible");
    expect(getLists).toHaveBeenCalledTimes(2);
    expect(pageText()).toContain("Couldn't refresh. These are your lists as they last loaded.");
    expect(pageText()).toContain("Errands2 left");
    await tab("hidden");
    await tab("visible");
    expect(pageText()).not.toContain("Couldn't refresh");
  });

  it.each([
    ["a page is being read", all([errands()], { reading: [{ note: "inbox/r.md", url: "https://homes.example/r", at: "2027-01-10T11:59:00Z" }] })],
    ["a fact is being looked for", all([places({ items: [linked("a", "Ash Yard", { looking: ["rent"] })] })])],
  ])("reads every 3 seconds while %s, for 2 minutes at most", async (_, data) => {
    await page(data);
    await advance(3000);
    await advance(3000);
    expect(getLists).toHaveBeenCalledTimes(3);
    await advance(180_000);
    const done = vi.mocked(getLists).mock.calls.length;
    expect(done).toBeGreaterThan(30);
    expect(done).toBeLessThan(43);
    await advance(30_000);
    expect(getLists).toHaveBeenCalledTimes(done);
  });

  it("does not poll when nothing is being worked on", async () => {
    await page();
    await advance(30_000);
    expect(getLists).toHaveBeenCalledTimes(1);
  });
});

describe("ticking and adding", () => {
  it("ticks an item, then clears the ticked ones", async () => {
    await openList(/^Errands/);
    expect(hasButton(/^Clear/)).toBe(false);
    await press(words("Buy stamps"));
    expect(sent()).toEqual([[ERRANDS, [{ do: "set", item: "stamps", step: 1 }]]]);
    expect(checked()).toEqual([false, true]);
    expect(names()[1]).toContain("Buy stamps");
    expect(pageText()).toContain("1 left · 1 ticked");
    await tap("Clear 1 ticked");
    expect(sent()[1]).toEqual([ERRANDS, [{ do: "clear" }]]);
    expect(pageText()).not.toContain("Buy stamps");
  });

  it("unticks an item", async () => {
    await openList(/^Errands/, all([errands({ items: [item("stamps", { step: 1 })] })]));
    await press(words("stamps"));
    expect(sent()).toEqual([[ERRANDS, [{ do: "set", item: "stamps", step: 0 }]]]);
    expect(checked()).toEqual([false]);
  });

  it("puts the tick back and says so in one line when it does not save", async () => {
    await openList(/^Errands/);
    vi.mocked(changeList).mockRejectedValueOnce(new Error('{"detail":"The note moved"}'));
    await press(words("Buy stamps"));
    expect(checked()).toEqual([false, false]);
    expect(alerts()).toEqual(["That didn't save. The note moved"]);
  });

  it("gives back a line that did not save once the box is free", async () => {
    await openList(/^Errands/);
    const slow = deferred<void>();
    vi.mocked(changeList).mockImplementationOnce(() => slow.promise.then(() => Promise.reject(new Error("offline"))));
    await type(byLabel("Add to this list"), "Milk");
    await tap("Add");
    await type(byLabel("Add to this list"), "Eggs");
    await act(async () => slow.resolve());
    expect(byLabel("Add to this list").value).toBe("Eggs");
    await tap("Add");
    expect(byLabel("Add to this list").value).toBe("Milk");
  });

  it("adds what is typed and empties the box", async () => {
    await openList(/^Errands/);
    expect(button("Add").hasAttribute("disabled")).toBe(true);
    await type(byLabel("Add to this list"), "  Oat milk  ");
    await tap("Add");
    expect(sent()).toEqual([[ERRANDS, [{ do: "add", text: "Oat milk" }]]]);
    expect(names()[2]).toContain("Oat milk");
    expect(byLabel("Add to this list").value).toBe("");
  });
});

describe("making and putting away", () => {
  it("makes a list and lands on it", async () => {
    await page();
    await tap("New list");
    await type(byLabel("Name this list"), " Gifts ");
    await tap("Make it");
    expect(newList).toHaveBeenCalledWith("Gifts");
    expect(heading()).toBe("Gifts");
    await tap("Back to lists");
    expect(pageText()).toContain("Gifts");
    expect(hasLabel("Name this list")).toBe(false);
  });

  it("keeps the name and says why when the list is not made", async () => {
    await page();
    await tap("New list");
    await type(byLabel("Name this list"), "Gifts");
    vi.mocked(newList).mockRejectedValueOnce(new Error("no connection"));
    await tap("Make it");
    expect(byLabel("Name this list").value).toBe("Gifts");
    expect(alerts()).toEqual(["The list wasn't made. no connection"]);
  });

  it("cancels without making anything", async () => {
    await page();
    await tap("New list");
    await tap("Cancel");
    expect(newList).not.toHaveBeenCalled();
    expect(pageText()).toContain("Errands");
  });

  it("puts a list away and brings it back", async () => {
    await openList(/^Errands/);
    await tap("Set up this list");
    await tap("Put this list away");
    expect(sent()).toEqual([[ERRANDS, [{ do: "setup", away: true }]]]);
    expect(panel()).toBeNull();
    expect(heading()).toBeNull();
    expect(hasButton(/^Errands/)).toBe(false);
    await tap(/^Put away/);
    await tap("Bring back Errands");
    expect(sent()[1]).toEqual([ERRANDS, [{ do: "setup", away: false }]]);
    expect(hasButton(/^Errands/)).toBe(true);
    expect(hasButton(/^Put away/)).toBe(false);
  });

  it("opens the list's note from set up", async () => {
    await openList(/^Errands/);
    await tap("Set up this list");
    await tap("Open the note");
    expect(useNoteRequest.getState().path).toBe("notes/home/aaaaaaaaaaaa.md");
    expect(useNavStore.getState().view.library).toBe("notes");
  });
});
