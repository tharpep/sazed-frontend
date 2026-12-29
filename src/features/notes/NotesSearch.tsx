import { useEffect, useState } from "react";

import type { Note } from "@/api/notes";
import { field } from "@/features/kb/format";
import { cn } from "@/lib/utils";
import { groupByDay, hitText, splitMatch } from "./format";

const DEBOUNCE_MS = 250;

export function NotesSearch({ onQuery }: { onQuery: (q: string) => void }) {
  const [value, setValue] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => onQuery(value.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, onQuery]);

  return (
    <input
      type="search"
      enterKeyHint="search"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      placeholder="Search notes"
      aria-label="Search notes"
      className={cn(field, "min-h-11 text-base sm:min-h-0 sm:text-sm")}
    />
  );
}

function Marked({ text, marks }: { text: string; marks: string[] }) {
  return splitMatch(text, marks).map((piece, i) =>
    piece.hit ? (
      <mark key={i} className="rounded-[2px] bg-primary/20 text-ink">
        {piece.text}
      </mark>
    ) : (
      piece.text
    )
  );
}

interface HitsProps {
  q: string;
  notes: Note[];
  total: number;
  close: boolean;
  onOpen: (note: Note) => void;
}

export function NoteHits({ q, notes, total, close, onOpen }: HitsProps) {
  if (notes.length === 0) return <p className="text-meta text-muted-foreground">No notes of yours match {q}.</p>;

  const now = new Date();
  const byMeaning = notes.some((note) => note.near);
  return (
    <section aria-label="Matches" className="flex flex-col gap-2">
      <p className="text-meta break-words text-muted-foreground">
        {close ? (
          <>
            No note here has every word of <span className="text-ink">{q}</span>. {total === 1 ? "This is" : "These are"} the
            closest.
          </>
        ) : byMeaning ? (
          <>
            {total} {total === 1 ? "note" : "notes, best match first"}.
          </>
        ) : (
          <>
            {total} of your notes {total === 1 ? "matches" : "match"} <span className="text-ink">{q}</span>
            {total > 1 && notes[0].marks && ", best match first"}.
          </>
        )}
      </p>
      <ul className="divide-y divide-line overflow-hidden rounded-[10px] border border-line">
        {notes.map((note) => {
          const { title, line } = hitText(note);
          const marks = note.marks ?? [q];
          return (
            <li key={note.path} className="bg-surface">
              <button
                type="button"
                onClick={() => onOpen(note)}
                className="flex min-h-11 w-full flex-col gap-0.5 px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
              >
                <span className="text-body block break-words whitespace-pre-line text-ink">
                  <Marked text={title ?? line} marks={marks} />
                </span>
                {title && (
                  <span className="text-meta block break-words whitespace-pre-line text-muted-foreground">
                    <Marked text={line} marks={marks} />
                  </span>
                )}
                <span className="text-caption block text-muted-foreground">
                  {groupByDay([note], now)[0].label} · {note.topic ?? note.folder}
                  {note.near ? (
                    <>
                      {" · "}
                      <span className="text-primary">close in meaning</span>
                    </>
                  ) : (
                    note.match_from_page && " · on the page it links to"
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
