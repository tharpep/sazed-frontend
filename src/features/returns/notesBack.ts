import type { Note } from "@/api/notes";
import type { NoteBack } from "@/api/returns";
import { localDay } from "@/features/home/swaps";
import { noteTitle } from "@/features/notes/links";
import { flatten, imageTitle, isLinkOnly, titleAndRest } from "@/features/notes/preview";

const LONGEST = 80;

function titleOf(note: Note): string {
  if (note.excerpt.trim() === "") return imageTitle(note.image_text) || (note.images?.length ? "A photo" : note.title);
  if (isLinkOnly(note.excerpt)) return noteTitle(note);
  const { title } = titleAndRest(note.excerpt);
  return title.length > LONGEST ? note.title : title;
}

export function notesBack(notes: Note[]): NoteBack[] {
  return notes.flatMap((note) =>
    note.back_on
      ? {
          kind: "note" as const,
          key: `note:${note.path}`,
          path: note.path,
          title: titleOf(note),
          excerpt: isLinkOnly(note.excerpt) ? "" : flatten(titleAndRest(note.excerpt).rest),
          saved: localDay(new Date(note.time)),
          on: note.back_on,
        }
      : []
  );
}
