import { create } from "zustand";

import { ApiError } from "@/api/client";
import { listNotes, readNote, type FullNote, type Note } from "@/api/notes";
import { useNavStore } from "@/store/navStore";

/** A note asked for from elsewhere in the console, until the Notes page has opened it. */
export const useNoteRequest = create<{ path: string | null }>(() => ({ path: null }));

export function requestNote(path: string) {
  useNoteRequest.setState({ path });
  useNavStore.getState().go("library", "notes");
}

export function clearNoteRequest() {
  useNoteRequest.setState({ path: null });
}

/** Reads a note, following it to its topic if it was filed after its path was noted. */
export async function readFiled(path: string): Promise<FullNote> {
  try {
    return await readNote(path);
  } catch (err) {
    if (!path.startsWith("inbox/") || !(err instanceof ApiError) || err.status >= 500) throw err;
    const listed = await listNotes({ folders: ["notes"], limit: 100 }).catch(() => null);
    const filed = listed && filedCopy(path, listed.notes);
    if (!filed) throw err;
    return readNote(filed.path);
  }
}

/** A listed note with the same path, or an inbox note's copy under the topic it was filed to. */
export function filedCopy(path: string, notes: Note[]): Note | undefined {
  const same = notes.find((note) => note.path === path);
  if (same || !path.startsWith("inbox/")) return same;
  const name = path.slice("inbox/".length);
  return notes.find((note) => note.folder === "notes" && note.path.split("/").pop() === name);
}
