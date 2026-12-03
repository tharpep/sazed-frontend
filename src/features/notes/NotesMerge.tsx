import { useCallback, useEffect, useState } from "react";

import { errorText } from "@/api/homelab";
import { unmergeNote, type MergedNote, type Note, type NotesQuery } from "@/api/notes";
import { copiedText, noteDocument, oldestFirst } from "./document";
import { loadFullNotes, loadPicked, useFullNotes } from "./fullNotes";
import { undoError } from "./mergeErrors";
import { MergeSheet, type MergeRequest } from "./MergeSheet";
import { NotesToast, type Toast } from "./NotesToast";
import { SelectBar } from "./SelectBar";
import { askSazed, copyText } from "./share";

interface Options {
  query: NotesQuery;
  topic: string | null;
  searching: boolean;
  total: number;
  reloads: number;
  onReload: () => void;
}

const NO_SELECTION: ReadonlySet<string> = new Set();

/** Copy, Ask Sazed and Merge for a topic's wall (the topic bar) and for picked notes (Select). */
export function useNotesMerge({ query, topic, searching, total, reloads, onReload }: Options) {
  const queryKey = JSON.stringify(query);
  // Select belongs to the wall it was turned on for, so a new chip or a search leaves it.
  const [selectKey, setSelectKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(NO_SELECTION);
  const [request, setRequest] = useState<MergeRequest | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const selecting = selectKey === queryKey && !searching;
  const showBar = topic !== null && !searching;
  const full = useFullNotes(query, showBar, reloads);
  const heading = topic ?? "Notes";

  useEffect(() => {
    if (!selecting) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectKey(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting]);

  const clearToast = useCallback(() => setToast(null), []);

  function say(text: string, action?: Toast["action"]) {
    setToast({ text, action });
  }

  // An array when the bodies are already here, so Copy writes plain text inside the tap.
  function topicNotes(): Note[] | Promise<Note[]> {
    return full.notes ? oldestFirst(full.notes) : loadFullNotes(query).then(oldestFirst);
  }

  function pickedNotes(): Promise<Note[]> {
    return loadPicked(selected).then(oldestFirst);
  }

  function copy(notes: Note[] | Promise<Note[]>) {
    let count = Array.isArray(notes) ? notes.length : 0;
    const text = Array.isArray(notes)
      ? noteDocument(heading, notes)
      : notes.then((list) => {
          count = list.length;
          return noteDocument(heading, list);
        });
    copyText(text).then(
      () => say(copiedText(count)),
      (err) => say(`Couldn't copy: ${errorText(err)}`)
    );
  }

  function whenLoaded(notes: Note[] | Promise<Note[]>, act: (list: Note[]) => void) {
    Promise.resolve(notes).then(act, (err) => say(`Couldn't load the notes: ${errorText(err)}`));
  }

  const ask = (notes: Note[] | Promise<Note[]>) =>
    whenLoaded(notes, (list) => askSazed(topic, noteDocument(heading, list)));
  const openMerge = (notes: Note[] | Promise<Note[]>) => whenLoaded(notes, (list) => setRequest({ notes: list, topic }));

  function undo(merged: MergedNote) {
    unmergeNote(merged.path, merged.version).then(
      () => {
        onReload();
        say("Merge undone");
      },
      (err) => say(undoError(err))
    );
  }

  function merged(result: MergedNote, title: string, count: number) {
    setRequest(null);
    setSelectKey(null);
    onReload();
    say(`Merged ${count} notes into “${title}”.`, { label: "Undo", run: () => undo(result) });
  }

  return {
    canSelect: !searching,
    selecting,
    selected: selecting ? selected : undefined,
    toggleSelect() {
      setSelected(NO_SELECTION);
      setSelectKey(selecting ? null : queryKey);
    },
    toggle(note: Note) {
      setSelected((now) => {
        const next = new Set(now);
        if (next.has(note.path)) next.delete(note.path);
        else next.add(note.path);
        return next;
      });
    },
    topicBar: showBar
      ? {
          topic: heading,
          count: full.notes?.length ?? total,
          error: full.error,
          onCopy: () => copy(topicNotes()),
          onAsk: () => ask(topicNotes()),
          onMerge: () => openMerge(topicNotes()),
        }
      : null,
    selectBar: selecting
      ? {
          count: selected.size,
          mergeable: selected.size >= 2 && [...selected].every((path) => !path.startsWith("claude/")),
          onCopy: () => copy(pickedNotes()),
          onAsk: () => ask(pickedNotes()),
          onMerge: () => openMerge(pickedNotes()),
          onDone: () => setSelectKey(null),
        }
      : null,
    request,
    closeMerge: () => setRequest(null),
    merged,
    toast,
    clearToast,
  };
}

export type NotesMergeState = ReturnType<typeof useNotesMerge>;

/** What floats over the Notes page: the Select bar, the merge sheet and the toast. */
export function NotesMerge({ merge }: { merge: NotesMergeState }) {
  return (
    <>
      {merge.selectBar && <SelectBar {...merge.selectBar} />}
      <MergeSheet request={merge.request} onClose={merge.closeMerge} onMerged={merge.merged} />
      <NotesToast toast={merge.toast} onDone={merge.clearToast} />
    </>
  );
}
