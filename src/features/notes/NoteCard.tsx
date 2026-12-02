import { Check, Link2 } from "lucide-react";

import type { Note } from "@/api/notes";
import { Badge } from "@/components/ui/badge";
import { timeLabel } from "./format";
import { cardItems, listTitle } from "./lists";
import { domainOf, flatten, isLinkOnly, sourcesOf, titleAndRest, type Source } from "./preview";
import { filedText, isFresh } from "./topics";

const SHOWN_SOURCES = 2;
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

function SourceTags({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {sources.slice(0, SHOWN_SOURCES).map((s) => (
        <Badge key={s.url} variant="tag">
          {s.domain}
        </Badge>
      ))}
      {sources.length > SHOWN_SOURCES && (
        <span className="text-caption text-muted">+{sources.length - SHOWN_SOURCES}</span>
      )}
    </span>
  );
}

function TextBody({ excerpt }: { excerpt: string }) {
  if (isLinkOnly(excerpt)) {
    const url = excerpt.trim();
    return (
      <>
        <span className="text-body flex items-center gap-1.5 font-medium text-ink">
          <Link2 className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="min-w-0 truncate">{domainOf(url)}</span>
        </span>
        <span className="text-meta line-clamp-2 break-all text-ink-2">{url.replace(/^https?:\/\/[^/]+\/?/, "")}</span>
      </>
    );
  }
  const { title, rest } = titleAndRest(excerpt);
  return (
    <>
      <span className="text-body line-clamp-2 break-words font-medium text-ink">{title}</span>
      {rest && (
        <span className="text-meta line-clamp-2 break-words whitespace-pre-line text-ink-2">{flatten(rest)}</span>
      )}
      <SourceTags sources={sourcesOf(excerpt)} />
    </>
  );
}

export function NoteCard({ note, now, onOpen, onMove }: Props) {
  const filed = isFresh(note, now) ? filedText(note) : null;

  return (
    <article className="rounded-[10px] border border-line bg-surface">
      <button
        type="button"
        onClick={() => onOpen(note)}
        className={`flex w-full flex-col gap-1.5 rounded-[inherit] p-2.5 text-left ${FOCUS}`}
      >
        {note.list ? <ListBody note={note} list={note.list} /> : <TextBody excerpt={note.excerpt} />}
        <span className="text-caption flex items-baseline gap-2 text-muted">
          {note.topic && !filed && <span className="min-w-0 truncate">{note.topic}</span>}
          <time dateTime={note.time} className="ml-auto shrink-0 font-mono">
            {timeLabel(note.time)}
          </time>
        </span>
      </button>
      {filed && (
        <button
          type="button"
          onClick={() => onMove(note)}
          className={`line-clamp-2 min-h-11 w-full rounded-b-[inherit] border-t border-line px-2.5 py-2 text-left text-caption text-ink-2 sm:min-h-0 ${FOCUS}`}
        >
          {filed.lead}
          <strong className="font-semibold text-ink">{filed.topic}</strong>
          {filed.tail} <span className="text-primary">Move</span>
        </button>
      )}
    </article>
  );
}
