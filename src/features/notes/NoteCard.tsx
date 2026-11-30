import { Check } from "lucide-react";

import type { Note } from "@/api/notes";
import { cardText, timeLabel } from "./format";
import { cardItems, listTitle } from "./lists";
import { filedText, isFresh } from "./topics";

const LEADING_HEADING_MARK = /^#{1,6}\s+/;
const FOCUS = "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none";

interface Props {
  note: Note;
  now: Date;
  onOpen: (note: Note) => void;
  onMove: (note: Note) => void;
}

function ListBody({ note, list }: { note: Note; list: NonNullable<Note["list"]> }) {
  const { items } = cardItems(note.excerpt);
  const more = Math.max(0, list.total - items.length);
  return (
    <span className="flex flex-col gap-1">
      <span className="text-body block break-words font-medium text-ink">{listTitle(note.excerpt)}</span>
      {items.map((item) => (
        <span key={item.line} className="flex items-start gap-2">
          <span
            aria-hidden="true"
            className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${
              item.done ? "border-line bg-raised text-ink-2" : "border-line"
            }`}
          >
            {item.done && <Check className="size-3" />}
          </span>
          <span
            className={`text-body min-w-0 break-words ${item.done ? "text-muted line-through" : "text-ink"}`}
          >
            {item.text}
          </span>
        </span>
      ))}
      {more > 0 && <span className="text-caption text-muted">+{more} more</span>}
      <span className="text-caption text-muted">
        {list.done} of {list.total} done
      </span>
    </span>
  );
}

export function NoteCard({ note, now, onOpen, onMove }: Props) {
  const text = cardText(note).replace(LEADING_HEADING_MARK, "");
  const firstLine = text.split("\n")[0].trim();
  const filed = isFresh(note, now) ? filedText(note) : null;

  return (
    <article className="rounded-[10px] border border-line bg-surface">
      <button
        type="button"
        onClick={() => onOpen(note)}
        className={`block w-full rounded-[inherit] p-2.5 text-left ${FOCUS}`}
      >
        <span className="mb-1 flex items-baseline gap-2">
          {note.topic && !filed && (
            <span className="min-w-0 truncate text-caption font-normal text-muted">{note.topic}</span>
          )}
          {!firstLine.startsWith(note.title.trim()) && (
            <span className="min-w-0 truncate text-caption font-normal text-muted">{note.title}</span>
          )}
          <time dateTime={note.time} className="ml-auto shrink-0 font-mono text-[11px] text-muted">
            {timeLabel(note.time)}
          </time>
        </span>
        {note.list ? (
          <ListBody note={note} list={note.list} />
        ) : (
          <span className="text-body block break-words whitespace-pre-line text-ink">{text}</span>
        )}
      </button>
      {filed && (
        <button
          type="button"
          onClick={() => onMove(note)}
          className={`block min-h-11 w-full rounded-b-[inherit] border-t border-line px-2.5 py-2 text-left text-caption text-ink-2 sm:min-h-0 ${FOCUS}`}
        >
          {filed.lead}
          <strong className="font-semibold text-ink">{filed.topic}</strong>
          {filed.tail} <span className="text-primary">Move</span>
        </button>
      )}
    </article>
  );
}
