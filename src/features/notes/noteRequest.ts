import { create } from "zustand";

import { listNotes, readNote, type FullNote } from "@/api/notes";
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
    const name = path.split("/").pop();
    const { notes } = await listNotes({ folders: ["inbox", "notes"], limit: 100 });
    const moved = notes.find((note) => note.path !== path && note.path.split("/").pop() === name);
    if (!moved) throw err;
    return readNote(moved.path);
  }
}
