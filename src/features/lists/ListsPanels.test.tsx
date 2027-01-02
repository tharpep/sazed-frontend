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

import { askFact, changeList, getLists, pasteWords, tryAgain } from "@/api/lists";
import { deferred, nameOf, pageText, panel, panelTitle, phoneBack, press, render } from "@/features/projects/map/mapHarness";

import { all, errands, linked, onPage, places, typed } from "./listFixtures";
import { alerts, byLabel, enter, hasLabel, installLists, leave, pick, sent, serve, server, tap, type } from "./listsHarness";
import { ListsPage } from "./ListsPage";

const ERRANDS = "aaaaaaaaaaaa";
const PLACES = "bbbbbbbbbbbb";

installLists();

const inPanel = () => panel()?.textContent ?? "";
const change = (item: string, next: object) => [PLACES, [{ do: "set", item, ...next }]];
const setup = () => sent().map(([, changes]) => changes[0]);
const yes = { key: "pets", label: "Pets", kind: "yes" as const };
const free = { key: "free", label: "Free from", kind: "date" as const };

async function openList(data = all([places(), errands()])) {
  serve(data);
  await render(<ListsPage />);
  await tap(new RegExp(`^${data.lists[0].name}`));
}

async function openItem(name = "Maple Court", data = all([places(), errands()])) {
  await openList(data);
  await tap(new RegExp(name));
}

const shut = (state: "unknown" | "gone" = "unknown") => all([places({ items: [linked("harbor", "Harbor Row", { state, has_words: false })] })]);

describe("an item's facts", () => {
  it("is changed, sent once, and marked as yours", async () => {
    await openItem();
    expect(panelTitle()).toBe("Maple Court");
    await tap("Change rent");
    expect(byLabel("Rent").value).toBe("1450");
    await type(byLabel("Rent"), "$1,500");
    await enter(byLabel("Rent"));
    await leave(document.body);
    expect(sent()).toEqual([change("maple", { facts: { rent: 1500 } })]);
    expect(inPanel()).toContain("$1,500 a monthyours");
  });

  it("is saved on leaving the box", async () => {
    await openItem();
    await tap("Change area");
    await type(byLabel("Area"), "Eastgate");
    await leave(byLabel("Area"));
    expect(sent()).toEqual([change("maple", { facts: { area: "Eastgate" } })]);
  });

  it("is saved when the panel closes under it", async () => {
    await openItem();
    await tap("Change area");
    await type(byLabel("Area"), "Eastgate");
    await phoneBack();
    expect(panel()).toBeNull();
    expect(sent()).toEqual([change("maple", { facts: { area: "Eastgate" } })]);
  });

  it("stays in the box when it does not save", async () => {
    await openItem();
    await tap("Change area");
    await type(byLabel("Area"), "Eastgate");
    vi.mocked(changeList).mockRejectedValueOnce(new Error("offline"));
    await enter(byLabel("Area"));
    expect(byLabel("Area").value).toBe("Eastgate");
    expect(alerts().join()).toContain("That didn't save.");
  });

  it("comes back when it did not save after the panel closed", async () => {
    await openItem();
    await tap("Change area");
    await type(byLabel("Area"), "Eastgate");
    vi.mocked(changeList).mockRejectedValueOnce(new Error("offline"));
    await phoneBack();
    await tap(/Maple Court/);
    expect(byLabel("Area").value).toBe("Eastgate");
    await enter(byLabel("Area"));
    expect(inPanel()).toContain("Eastgateyours");
  });

  it("sends nothing when left as it was", async () => {
    await openItem();
    await tap("Change rent");
    await enter(byLabel("Rent"));
    expect(sent()).toEqual([]);
    expect(hasLabel("Change rent")).toBe(true);
  });

  it("refuses words for a price, and keeps them to correct", async () => {
    await openItem();
    await tap("Change rent");
    await type(byLabel("Rent"), "ask the agent");
    await enter(byLabel("Rent"));
    expect(alerts()).toEqual(["Type a number."]);
    expect(byLabel("Rent").value).toBe("ask the agent");
    expect(sent()).toEqual([]);
    await type(byLabel("Rent"), "1600");
    expect(alerts()).toEqual([]);
    await enter(byLabel("Rent"));
    expect(sent()).toEqual([change("maple", { facts: { rent: 1600 } })]);
  });

  it("asks for yes or no, and for a day as a day", async () => {
    await openItem("Maple Court", all([places({ facts: [yes, free] })]));
    await tap("Change pets");
    await type(byLabel("Pets"), "sometimes");
    await enter(byLabel("Pets"));
    expect(alerts()).toEqual(["Type yes or no."]);
    await tap("Change free from");
    expect(byLabel("Free from").type).toBe("date");
  });

  it("takes your own value away when emptied, and leaves the page's", async () => {
    const mine = linked("maple", "Maple Court", { facts: { rent: typed(1500), size: onPage(910) } });
    await openItem("Maple Court", all([places({ items: [mine] })]));
    await tap("Change size");
    await type(byLabel("Size"), "");
    await enter(byLabel("Size"));
    expect(sent()).toEqual([]);
    await tap("Change rent");
    await type(byLabel("Rent"), "");
    await enter(byLabel("Rent"));
    expect(sent()).toEqual([change("maple", { facts: { rent: null } })]);
  });

  it("says why there is no value", async () => {
    const bare = linked("maple", "Maple Court", { looking: ["rent"] });
    await openItem("Maple Court", all([places({ items: [bare] })]));
    expect(inPanel()).toContain("RentLooking…");
    expect(inPanel()).toContain("SizeThe page doesn't say");
  });
});

describe("the rest of an item", () => {
  it("saves a note on leaving it", async () => {
    await openItem();
    await type(byLabel("Your note"), "Ask about noise");
    await leave(byLabel("Your note"));
    expect(sent()).toEqual([change("maple", { note: "Ask about noise" })]);
  });

  it("keeps a note typed just before the panel is closed", async () => {
    await openItem();
    await type(byLabel("Your note"), "Top floor");
    await tap("Close");
    expect(sent()).toEqual([change("maple", { note: "Top floor" })]);
  });

  it("brings a note back when it did not save after the panel closed", async () => {
    await openItem();
    await type(byLabel("Your note"), "Quiet street");
    vi.mocked(changeList).mockRejectedValueOnce(new Error("offline"));
    await phoneBack();
    await tap(/Maple Court/);
    expect(byLabel("Your note").value).toBe("Quiet street");
  });

  it("lets a newer note stand when an older save fails late", async () => {
    await openItem();
    const slow = deferred<void>();
    vi.mocked(changeList).mockImplementationOnce(() => slow.promise.then(() => Promise.reject(new Error("offline"))));
    for (const text of ["Quiet", "Quiet street"]) {
      await type(byLabel("Your note"), text);
      await leave(byLabel("Your note"));
    }
    await act(async () => slow.resolve());
    expect(byLabel("Your note").value).toBe("Quiet street");
    await tap("Close");
    expect(server.lists[0].items.find((i) => i.id === "maple")!.note).toBe("Quiet street");
    expect(sent()).toHaveLength(2);
  });

  it("shows a note that fails to save after its panel was opened again", async () => {
    await openItem();
    const slow = deferred<void>();
    vi.mocked(changeList).mockImplementationOnce(() => slow.promise.then(() => Promise.reject(new Error("offline"))));
    await type(byLabel("Your note"), "Quiet");
    await phoneBack();
    await tap(/Maple Court/);
    await act(async () => slow.resolve());
    expect(byLabel("Your note").value).toBe("Quiet");
    await tap("Close");
    expect(server.lists[0].items.find((i) => i.id === "maple")!.note).toBe("Quiet");
  });

  it("keeps all of a note too long to save, and says so", async () => {
    await openItem();
    await type(byLabel("Your note"), "x".repeat(2001));
    await leave(byLabel("Your note"));
    expect(sent()).toEqual([]);
    expect(byLabel("Your note").value).toHaveLength(2001);
    expect(alerts().join()).toContain("2,000 characters");
  });

  it("changes where it stands, and asks the day for a step on the way", async () => {
    await openItem();
    await tap("Visit set");
    expect(sent()).toEqual([change("maple", { step: 1 })]);
    const day = panel()!.querySelector<HTMLInputElement>('input[type="date"]')!;
    await type(day, "2027-01-20");
    expect(sent()[1]).toEqual(change("maple", { on: "2027-01-20" }));
    await tap("Ruled out");
    expect(panel()!.querySelector('input[type="date"]')).toBeNull();
  });

  it("is taken off the list", async () => {
    await openItem();
    await tap("Take off the list");
    expect(sent()).toEqual([[PLACES, [{ do: "remove", item: "maple" }]]]);
    expect(panel()).toBeNull();
    expect(pageText()).not.toContain("Maple Court");
  });

  it("is moved to another list", async () => {
    await openItem();
    await tap("Move to…");
    await pick("Errands");
    expect(sent()).toEqual([[PLACES, [{ do: "move", item: "maple", to: ERRANDS }]]]);
    expect(panel()).toBeNull();
    expect(pageText()).not.toContain("Maple Court");
  });
});

describe("a page that would not open", () => {
  it.each([
    ["unknown", "Sazed couldn't open this page."],
    ["gone", "This page is gone."],
  ] as const)("says so when it is %s", async (state, words) => {
    await openItem("Harbor Row", shut(state));
    expect(inPanel()).toContain(words);
  });

  it("is tried again", async () => {
    await openItem("Harbor Row", shut());
    vi.mocked(tryAgain).mockResolvedValue({ state: "blocked" });
    await tap("Try again");
    expect(tryAgain).toHaveBeenCalledWith(PLACES, "harbor");
    expect(inPanel()).toContain("Still shut. Some sites let only people in.");
  });

  it("says when trying did not work", async () => {
    await openItem("Harbor Row", shut());
    vi.mocked(tryAgain).mockRejectedValue(new Error('{"detail":"no connection"}'));
    await tap("Try again");
    expect(inPanel()).toContain("That didn't work. no connection");
  });

  it("takes the page's words pasted in, then reads the lists again", async () => {
    await openItem("Harbor Row", shut());
    vi.mocked(pasteWords).mockImplementation(async () => {
      server.lists[0].items[0] = linked("harbor", "Harbor Row", { state: "unknown", facts: { rent: onPage(1800) } });
    });
    const before = vi.mocked(getLists).mock.calls.length;
    await tap("Paste the page instead");
    await type(byLabel("The page's words"), "  Rent is 1800 a month  ");
    await tap("Pick out the facts");
    expect(pasteWords).toHaveBeenCalledWith(PLACES, "harbor", "Rent is 1800 a month");
    expect(vi.mocked(getLists).mock.calls.length).toBeGreaterThan(before);
    expect(inPanel()).toContain("$1,800 a month");
    expect(inPanel()).not.toContain("couldn't open");
  });
});

describe("setting up a list", () => {
  const openSetup = async (data = all([places()])) => {
    await openList(data);
    await tap("Set up this list");
  };
  const toggles = () => [...panel()!.querySelectorAll<HTMLElement>('[role="switch"]')];
  const factName = (words: string) => [...panel()!.querySelectorAll<HTMLElement>("label span")].find((el) => el.textContent === words)!;
  const add = () => press([...panel()!.querySelectorAll("button")].find((b) => nameOf(b) === "Add")!);

  it("turns a fact off, and on again", async () => {
    await openSetup();
    expect(pageText()).toContain("Northside");
    await press(factName("Area"));
    expect(setup()).toHaveLength(1);
    expect(setup()[0]).toMatchObject({ do: "setup", facts: [{ key: "rent" }, { key: "size" }, { key: "area", off: true }] });
    expect(toggles()[2].getAttribute("aria-checked")).toBe("false");
    expect(pageText()).not.toContain("Northside");
    await press(factName("Area"));
    expect((setup()[1] as { facts: { off?: boolean }[] }).facts[2].off).toBeUndefined();
    expect(pageText()).toContain("Northside");
  });

  it("asks for a fact and empties the box once it is there", async () => {
    await openSetup();
    const answer = deferred<ReturnType<typeof places>>();
    vi.mocked(askFact).mockReturnValue(answer.promise);
    await type(byLabel("Also keep"), " Parking ");
    await add();
    expect(askFact).toHaveBeenCalledWith(PLACES, "Parking");
    const busy = [...panel()!.querySelectorAll("button")].find((b) => nameOf(b) === "Adding…")!;
    expect(busy.hasAttribute("disabled")).toBe(true);
    const base = places();
    answer.resolve(places({ facts: [...base.facts, { key: "parking", label: "Parking", kind: "words" }] }));
    await leave(document.body);
    expect(inPanel()).toContain("Parking0 of 2");
    expect(byLabel("Also keep").value).toBe("");
  });

  it("keeps the words and says why when a fact is not added", async () => {
    await openSetup();
    vi.mocked(askFact).mockRejectedValue(new Error('{"detail":"There are 12 already"}'));
    await type(byLabel("Also keep"), "Parking");
    await add();
    expect(byLabel("Also keep").value).toBe("Parking");
    expect(alerts()).toContain('Couldn\'t add "Parking". There are 12 already');
  });

  it("renames the list", async () => {
    await openSetup();
    await type(byLabel("Name"), "Flats");
    await enter(byLabel("Name"));
    expect(sent()).toEqual([[PLACES, [{ do: "rename", name: "Flats" }]]]);
    expect(document.querySelector("h1")?.textContent).toBe("Flats");
  });

  it("renames a step, but not to another step's name", async () => {
    await openSetup();
    await tap(/^Steps/);
    await type(byLabel("Step 2"), "SEEN");
    await leave(byLabel("Step 2"));
    expect(sent()).toEqual([]);
    await type(byLabel("Step 2"), "Viewing");
    await leave(byLabel("Step 2"));
    expect(setup()).toEqual([{ do: "setup", steps: [{ name: "Saved" }, { name: "Viewing" }, { name: "Seen" }, { name: "Ruled out", out: true }] }]);
  });

  it("shows another view and remembers it", async () => {
    await openList(all([places()]));
    await tap("Compare");
    expect(sent()).toEqual([[PLACES, [{ do: "setup", view: "compare" }]]]);
    expect(panel()).toBeNull();
    expect(document.querySelector('[aria-label="Places to rent, side by side"]')?.textContent).toContain("Lowest");
  });
});
