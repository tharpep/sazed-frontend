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

import { answerAsk, takeBackList } from "@/api/lists";
import { nameOf, pageText, panel, panelTitle, press, render } from "@/features/projects/map/mapHarness";

import { HOUR, ago, all, ask, errands, list, places } from "./listFixtures";
import { alerts, hasButton, installLists, menuItems, pick, sent, serve, server, tap } from "./listsHarness";
import { ListsPage } from "./ListsPage";

const ERRANDS = "aaaaaaaaaaaa";
const PLACES = "bbbbbbbbbbbb";
const GIFTS = "cccccccccccc";

installLists();

const lists = (hours = 1) => [places({ landed: { item: "maple", at: ago(hours * HOUR), reason: "Because it is a place to rent" } }), errands(), list(GIFTS, "Gifts")];
const notice = () => document.querySelector<HTMLElement>('div[role="status"]');
const inNotice = () => [...(notice()?.querySelectorAll("button") ?? [])].map(nameOf);
const menu = () => menuItems().map((el) => el.textContent);

async function page(data = all(lists())) {
  serve(data);
  await render(<ListsPage />);
}

describe("a link being read", () => {
  it("says the page is being read, and from which site", async () => {
    await page(all([errands()], { reading: [{ note: "inbox/r.md", url: "https://homes.example/birch", at: ago(0) }] }));
    expect(notice()?.textContent).toContain("Reading the page…");
    expect(notice()?.textContent).toContain("homes.example");
  });
});

describe("a landed link", () => {
  it("names the link and the list it is on", async () => {
    await page();
    expect(notice()?.textContent).toContain("Maple Court");
    expect(inNotice()).toEqual(["On Places to rent", "Undo", "Open"]);
  });

  it("is not shown once it is more than 24 hours old", async () => {
    await page(all(lists(25)));
    expect(notice()).toBeNull();
  });

  it("is undone", async () => {
    await page();
    await tap("Undo");
    expect(sent()).toEqual([[PLACES, [{ do: "back", item: "maple" }]]]);
    expect(notice()).toBeNull();
    expect(pageText()).toContain("1 place · $1,290 a month");
  });

  it("opens the item and is marked seen", async () => {
    await page();
    await tap("Open");
    expect(panelTitle()).toBe("Maple Court");
    expect(document.querySelector("h1")?.textContent).toBe("Places to rent");
    expect(sent()).toEqual([[PLACES, [{ do: "seen" }]]]);
    await tap("Close");
    expect(panel()).toBeNull();
    await tap("Back to lists");
    expect(notice()).toBeNull();
  });

  it("moves to another list that is picked", async () => {
    await page();
    await tap("On Places to rent");
    expect(menu()).toEqual(["Places to rent", "Errands", "Gifts"]);
    await pick("Errands");
    expect(sent()).toEqual([[PLACES, [{ do: "move", item: "maple", to: ERRANDS }]]]);
    expect(notice()).toBeNull();
    expect(pageText()).toContain("Buy stamps, Fix the bike, Maple Court");
  });

  it("stays put when the list it is on is picked", async () => {
    await page();
    await tap("On Places to rent");
    await pick("Places to rent");
    expect(sent()).toEqual([]);
    expect(notice()?.textContent).toContain("Maple Court");
  });

  it("does not offer a list that is put away", async () => {
    const [first, second, third] = lists();
    await page(all([first, second, { ...third, away: true }]));
    await tap("On Places to rent");
    expect(menu()).toEqual(["Places to rent", "Errands"]);
  });
});

describe("a list Sazed started", () => {
  const begun = (hours = 1) => all([places({ started: { at: ago(hours * HOUR), reason: "Because all are places to rent", count: 3 } }), errands()]);

  it("is named, with how many saved links it came from", async () => {
    await page(begun());
    expect(notice()?.textContent).toContain("Started a list: Places to rent");
    expect(notice()?.textContent).toContain("From 3 links you saved");
    expect(inNotice()).toEqual(["Undo", "Open"]);
  });

  it("is not shown once it is more than 24 hours old", async () => {
    await page(begun(25));
    expect(notice()).toBeNull();
  });

  it("is taken back whole", async () => {
    await page(begun());
    await tap("Undo");
    expect(vi.mocked(takeBackList).mock.calls).toEqual([[PLACES]]);
    expect(notice()).toBeNull();
    expect(pageText()).not.toContain("Places to rent");
    expect(pageText()).toContain("Errands");
  });

  it("stays and says why when it cannot be taken back", async () => {
    await page(begun());
    vi.mocked(takeBackList).mockRejectedValueOnce(new Error("the list was changed since Sazed started it, so it stays"));
    await tap("Undo");
    expect(alerts().join(" ")).toContain("That couldn't be undone.");
    expect(pageText()).toContain("Places to rent");
  });

  it("says nothing when the answer was lost but the list did go", async () => {
    await page(begun());
    vi.mocked(takeBackList).mockImplementationOnce(async (id) => {
      server.lists = server.lists.filter((l) => l.id !== id);
      throw new Error("Gateway timeout");
    });
    await tap("Undo");
    expect(alerts()).toEqual([]);
    expect(pageText()).not.toContain("Places to rent");
  });

  it("can still be undone after it was opened", async () => {
    await page(begun());
    await tap("Open");
    expect(document.querySelector("h1")?.textContent).toBe("Places to rent");
    await tap("Back to lists");
    expect(inNotice()).toEqual(["Undo", "Open"]);
    expect(sent()).toEqual([]);
  });
});

describe("a link that asks which list", () => {
  const asking = () => all([places(), errands(), list(GIFTS, "Gifts")], { asks: [ask({ lists: [PLACES, GIFTS] })] });

  it("offers its likely lists, the others, and none", async () => {
    await page(asking());
    expect(notice()?.textContent).toContain("Harbor Row");
    expect(notice()?.textContent).toContain("Which list?");
    expect(inNotice().sort()).toEqual(["Another", "Gifts", "None", "Places to rent"]);
    await tap("Another");
    expect(menu()).toEqual(["Errands"]);
  });

  it.each([
    ["a likely list", "Gifts", GIFTS],
    ["none of them", "None", null],
  ])("is answered with %s", async (_, name, id) => {
    await page(asking());
    await press([...notice()!.querySelectorAll("button")].find((b) => nameOf(b) === name)!);
    expect(answerAsk).toHaveBeenCalledWith(ask().note, id);
    expect(notice()).toBeNull();
    expect(sent()).toEqual([]);
  });

  it("is answered with another list", async () => {
    await page(asking());
    await tap("Another");
    await pick("Errands");
    expect(answerAsk).toHaveBeenCalledWith(ask().note, ERRANDS);
    expect(notice()).toBeNull();
    expect(pageText()).toContain("Fix the bike, Harbor Row");
  });

  it("offers nothing more when every list is likely", async () => {
    await page(all([places()], { asks: [ask()] }));
    expect(hasButton("Another")).toBe(false);
  });
});
