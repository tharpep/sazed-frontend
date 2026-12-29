import { useEffect, useState } from "react";

import { errorText } from "@/api/homelab";
import { listNotes, readNote, type FullNote, type Note, type NotesQuery } from "@/api/notes";

const PAGE = 200;

/** Every note a query matches, with its whole body, paging past the listing's 200-note cap. */
export async function loadFullNotes(query: NotesQuery): Promise<Note[]> {
  const out: Note[] = [];
  for (;;) {
    const page = await listNotes({ ...query, full: true, limit: PAGE, offset: out.length });
    out.push(...page.notes);
    if (page.notes.length === 0 || out.length >= page.total) return out;
  }
}

function asCard(full: FullNote): Note {
  return { ...full, excerpt: full.text, match: null, body: full.text };
}

/** Just the picked notes, read one by one, so Select never loads a whole wall's bodies. */
export async function loadPicked(paths: Iterable<string>): Promise<Note[]> {
  return Promise.all([...paths].map((path) => readNote(path).then(asCard)));
}

interface Loaded {
  key: string;
  notes: Note[] | null;
  error: string | null;
}

/** Loads full bodies ahead of a tap, so Copy can write to the clipboard inside the tap itself.
 * A reload drops what was loaded, so nothing reads a body a merge has since archived. */
export function useFullNotes(query: NotesQuery, enabled: boolean, reloads: number) {
  const key = JSON.stringify([query, reloads]);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    loadFullNotes((JSON.parse(key) as [NotesQuery, number])[0]).then(
      (notes) => {
        if (current) setLoaded({ key, notes, error: null });
      },
      (err) => {
        if (current) setLoaded({ key, notes: null, error: errorText(err) });
      }
    );
    return () => {
      current = false;
    };
  }, [key, enabled]);

  const mine = enabled && loaded?.key === key ? loaded : null;
  return { notes: mine?.notes ?? null, error: mine?.error ?? null };
}
