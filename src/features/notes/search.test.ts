import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { listNotes, type NotesQuery } from "@/api/notes";
import { MEANING_DELAY_MS, searchNotes } from "./search";

vi.mock("@/api/notes", () => ({ listNotes: vi.fn() }));

const list = vi.mocked(listNotes);
const MINE: NotesQuery = { folders: ["inbox", "notes"], q: "luggage" };

async function run(query: NotesQuery, meaningKnown = false, wanted = () => true): Promise<boolean[]> {
  const seen: boolean[] = [];
  const done = (async () => {
    for await (const step of searchNotes(query, { meaningKnown, wanted })) seen.push(step.meaning);
  })();
  await vi.advanceTimersByTimeAsync(MEANING_DELAY_MS);
  await done;
  return seen;
}

const asked = () => list.mock.calls.map(([query]) => query?.meaning ?? false);

describe("searchNotes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    list.mockReset().mockResolvedValue({ notes: [], total: 0 });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the words first, then the meaning", async () => {
    expect(await run(MINE)).toEqual([false, true]);
    expect(asked()).toEqual([false, true]);
  });

  it("asks once, with meaning, when the same search is loaded again", async () => {
    expect(await run(MINE, true)).toEqual([true]);
    expect(asked()).toEqual([true]);
  });

  it("does not ask for meaning when more was typed meanwhile", async () => {
    expect(await run(MINE, false, () => false)).toEqual([false]);
    expect(asked()).toEqual([false]);
  });

  it("keeps the words when meaning fails", async () => {
    list.mockResolvedValueOnce({ notes: [], total: 0 }).mockRejectedValueOnce(new Error("down"));
    expect(await run(MINE)).toEqual([false]);
  });

  it("passes on a failed search by words", async () => {
    list.mockRejectedValueOnce(new Error("down"));
    const steps = searchNotes(MINE, { meaningKnown: false, wanted: () => true });
    await expect(steps.next()).rejects.toThrow("down");
  });

  it.each([{ folders: MINE.folders, q: "" }, { folders: ["claude" as const], q: "luggage" }])(
    "never asks for meaning without a search of the user's notes: %o",
    async (query) => {
      expect(await run(query)).toEqual([false]);
      expect(await run(query, true)).toEqual([false]);
      expect(asked()).toEqual([false, false]);
    }
  );
});
