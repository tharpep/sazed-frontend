// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const readNote = vi.fn();
const listNotes = vi.fn();
vi.mock("@/api/notes", () => ({
  readNote: (path: string) => readNote(path),
  listNotes: (query: unknown) => listNotes(query),
}));

import { useNavStore } from "@/store/navStore";
import { clearNoteRequest, readFiled, requestNote, useNoteRequest } from "./noteRequest";

beforeEach(() => {
  readNote.mockReset();
  listNotes.mockReset();
  clearNoteRequest();
});

describe("requestNote", () => {
  it("goes to Notes and holds the path until it is cleared, so the same note can be asked for again", () => {
    useNavStore.getState().go("home");
    requestNote("notes/a.md");
    expect([useNavStore.getState().hub, useNavStore.getState().view.library]).toEqual(["library", "notes"]);
    expect(useNoteRequest.getState().path).toBe("notes/a.md");
    clearNoteRequest();
    requestNote("notes/a.md");
    expect(useNoteRequest.getState().path).toBe("notes/a.md");
  });
});

describe("readFiled", () => {
  it("follows a note that was filed since", async () => {
    readNote.mockImplementation(async (path: string) => {
      if (path.startsWith("inbox/")) throw new Error("no such note");
      return { path };
    });
    listNotes.mockResolvedValue({ notes: [{ path: "notes/x.md" }, { path: "notes/Games list/a.md" }] });
    expect(await readFiled("inbox/a.md")).toEqual({ path: "notes/Games list/a.md" });
  });

  it("gives the first error for a note that is nowhere", async () => {
    readNote.mockRejectedValue(new Error("no such note"));
    listNotes.mockResolvedValue({ notes: [] });
    await expect(readFiled("inbox/a.md")).rejects.toThrow("no such note");
  });
});
