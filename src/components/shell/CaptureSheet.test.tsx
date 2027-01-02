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

import { changeList, type List } from "@/api/lists";
import { all, errands } from "@/features/lists/listFixtures";
import { byLabel, enter, hasButton, hasLabel, installLists, sent, serve, tap, type } from "@/features/lists/listsHarness";
import { loadLists } from "@/features/lists/store";
import { advance, deferred, openPanel, render } from "@/features/projects/map/mapHarness";
import { useNavStore } from "@/store/navStore";

import { CaptureSheet } from "./CaptureSheet";

const ERRANDS = "aaaaaaaaaaaa";

installLists();

const closed = vi.fn();
const title = () => openPanel().querySelector("h2")?.textContent;
const box = () => byLabel<HTMLTextAreaElement>("Add to this list");
const adds = (...texts: string[]) => [[ERRANDS, ...[texts.map((text) => ({ do: "add", text }))]]];

async function sheet(open = true) {
  closed.mockReset();
  serve(all([errands()]));
  await loadLists();
  if (open) useNavStore.getState().openItem({ kind: "list", id: ERRANDS });
  await render(<CaptureSheet open onOpenChange={closed} />);
  await advance(500);
}

describe("with a list open", () => {
  it("says it adds to that list", async () => {
    await sheet();
    expect(title()).toBe("Add to Errands");
    expect(hasLabel("Note")).toBe(false);
  });

  it("adds a line to it and closes", async () => {
    await sheet();
    await type(box(), "Oat milk");
    await tap("Add");
    expect(sent()).toEqual(adds("Oat milk"));
    expect(closed).toHaveBeenCalledWith(false);
  });

  it("adds each line that says something, in one go", async () => {
    await sheet();
    await type(box(), "Oat milk\n\n  https://shop.example/lamp  \n   \nStamps");
    await tap("Add 3");
    expect(sent()).toEqual(adds("Oat milk", "https://shop.example/lamp", "Stamps"));
  });

  it("adds on Ctrl and Enter, not on Enter alone", async () => {
    await sheet();
    await type(box(), "Oat milk");
    await enter(box());
    expect(sent()).toEqual([]);
    await enter(box(), { ctrlKey: true });
    expect(sent()).toEqual(adds("Oat milk"));
  });

  it("takes 50 lines at most", async () => {
    await sheet();
    const lines = Array.from({ length: 51 }, (_, n) => `thing ${n}`);
    await type(box(), lines.join("\n"));
    expect(openPanel().textContent).toContain("Up to 50 at a time.");
    await enter(box(), { ctrlKey: true });
    expect(sent()).toEqual([]);
    await type(box(), lines.slice(1).join("\n"));
    await tap("Add 50");
    expect(sent()[0][1]).toHaveLength(50);
  });

  it("stays open with what was typed when it does not save", async () => {
    await sheet();
    await type(box(), "Oat milk");
    vi.mocked(changeList).mockRejectedValueOnce(new Error("offline"));
    await tap("Add");
    expect(closed).not.toHaveBeenCalled();
    expect(box().value).toBe("Oat milk");
    expect(openPanel().textContent).toContain("That didn't save.");
  });

  it("does not close a later sheet when an earlier save ends", async () => {
    await sheet();
    await type(box(), "Oat milk");
    const slow = deferred<List>();
    vi.mocked(changeList).mockReturnValueOnce(slow.promise);
    await tap("Add");
    expect(box().readOnly).toBe(true);
    await render(<CaptureSheet key="later" open onOpenChange={closed} />);
    await advance(500);
    await act(async () => slow.resolve(errands()));
    expect(closed).not.toHaveBeenCalled();
  });

  it("refuses a line too long for a list", async () => {
    await sheet();
    await type(box(), "x".repeat(2001));
    expect(openPanel().textContent).toContain("One line is too long.");
    await enter(box(), { ctrlKey: true });
    expect(sent()).toEqual([]);
  });

  it("keeps its list and its words when the page beneath moves on", async () => {
    await sheet();
    await type(box(), "Oat milk");
    await act(async () => useNavStore.getState().closeItem("list"));
    expect(title()).toBe("Add to Errands");
    expect(box().value).toBe("Oat milk");
  });

  it("switches to writing a note, only while nothing is typed", async () => {
    await sheet();
    await type(box(), "x");
    expect(hasButton("Write a note instead")).toBe(false);
    await type(box(), "");
    await tap("Write a note instead");
    expect(title()).toBe("Capture");
    expect(hasLabel("Note")).toBe(true);
    expect(hasLabel("Add to this list")).toBe(false);
    expect(sent()).toEqual([]);
  });
});

describe("without a list open", () => {
  it("is the note capture box", async () => {
    await sheet(false);
    expect(title()).toBe("Capture");
    expect(hasLabel("Note")).toBe(true);
    expect(hasLabel("Add to this list")).toBe(false);
  });

  it("is the note capture box on another view, though a list was left open", async () => {
    useNavStore.getState().openItem({ kind: "list", id: ERRANDS });
    useNavStore.getState().go("library", "notes");
    await sheet(false);
    expect(title()).toBe("Capture");
    expect(hasLabel("Note")).toBe(true);
  });
});
