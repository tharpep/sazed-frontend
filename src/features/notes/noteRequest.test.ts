// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Note } from "@/api/notes";

const readNote = vi.fn();
const listNotes = vi.fn();
vi.mock("@/api/notes", () => ({
  readNote: (path: string) => readNote(path),
  listNotes: (query: unknown) => listNotes(query),
}));

import { ApiError } from "@/api/client";
import { useNavStore } from "@/store/navStore";
import { clearNoteRequest, filedCopy, readFiled, requestNote, useNoteRequest } from "./noteRequest";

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
      if (path.startsWith("inbox/")) throw new ApiError("no such note", 403);
      return { path };
    });
    listNotes.mockResolvedValue({
      notes: [
        { path: "notes/x.md", folder: "notes" },
        { path: "notes/Games list/a.md", folder: "notes" },
      ],
    });
    expect(await readFiled("inbox/a.md")).toEqual({ path: "notes/Games list/a.md" });
  });

  it("gives the first error for a note that is nowhere", async () => {
    readNote.mockRejectedValue(new ApiError("no such note", 403));
    listNotes.mockResolvedValueOnce({ notes: [] }).mockRejectedValueOnce(new Error("down"));
    await expect(readFiled("inbox/a.md")).rejects.toThrow("no such note");
    await expect(readFiled("inbox/a.md")).rejects.toThrow("no such note");
  });

  it("looks for no other note when the service is down or the note was already filed", async () => {
    readNote.mockRejectedValueOnce(new ApiError("down", 502)).mockRejectedValueOnce(new ApiError("gone", 403));
    await expect(readFiled("inbox/a.md")).rejects.toThrow("down");
    await expect(readFiled("notes/x/a.md")).rejects.toThrow("gone");
    expect(listNotes).not.toHaveBeenCalled();
  });
});

describe("filedCopy", () => {
  it("prefers the same path, and follows only a note that was in the inbox", () => {
    const at = (path: string) => ({ path, folder: path.split("/")[0] }) as Note;
    const list = [at("notes/x/a.md"), at("notes/y/b.md")];
    expect(filedCopy("notes/y/b.md", list)?.path).toBe("notes/y/b.md");
    expect(filedCopy("inbox/a.md", list)?.path).toBe("notes/x/a.md");
    expect(filedCopy("notes/z/a.md", list)).toBeUndefined();
    expect(filedCopy("inbox/c.md", list)).toBeUndefined();
  });
});
