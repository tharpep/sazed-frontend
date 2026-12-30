import { Check, Link2 } from "lucide-react";

import { attachmentUrl, type Note, type SavedLink } from "@/api/notes";
import { Badge } from "@/components/ui/badge";
import { localDay } from "@/features/home/swaps";
import { lower, shortDay } from "@/features/returns/returns";
import { timeLabel } from "./format";
import { itemName, linkName, linkNotice, linkOf, sidePicture } from "./links";
import { cardItems, listTitle } from "./lists";
import {
  domainOf,
  flatten,
  imageTitle,
  isLinkOnly,
  onlyLink,
  sourcesOf,
  titleAndRest,
  withoutImages,
  type Source,
} from "./preview";
import { filedText, isFresh } from "./topics";

const SHOWN_SOURCES = 2;
const FOCUS = "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none";

interface Props {
  note: Note;
  now: Date;
  onOpen: (note: Note) => void;
  onMove: (note: Note) => void;
  selected?: boolean;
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
            className={`text-body min-w-0 break-words ${item.done ? "text-muted-foreground line-through" : "text-ink"}`}
          >
            {itemName(item.text, note.links)}
          </span>
        </span>
      ))}
      {more > 0 && <span className="text-caption text-muted-foreground">+{more} more</span>}
      <span className="text-caption text-muted-foreground">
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
        <span className="text-caption text-muted-foreground">+{sources.length - SHOWN_SOURCES}</span>
      )}
    </span>
  );
}

function TextBody({ excerpt }: { excerpt: string }) {
  if (isLinkOnly(excerpt)) {
    const url = onlyLink(excerpt);
    return (
      <>
        <span className="text-body flex items-center gap-1.5 font-medium text-ink">
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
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

function SelectBox({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-3 ml-2.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${
        selected ? "border-primary bg-primary text-primary-foreground" : "border-line"
      }`}
    >
      {selected && <Check className="size-3" />}
    </span>
  );
}

function More({ count }: { count: number }) {
  if (count < 2) return null;
  return (
    <span className="text-caption absolute right-1 bottom-1 rounded-full bg-ink/70 px-1.5 font-mono text-surface">
      +{count - 1}
    </span>
  );
}

function Meta({ note, showTopic, site }: { note: Note; showTopic: boolean; site?: string }) {
  const lead = site ?? (showTopic ? note.topic : null);
  return (
    <span className="text-caption flex items-baseline gap-2 text-muted-foreground">
      {lead && <span className="min-w-0 truncate">{lead}</span>}
      {note.back_on && <span className="shrink-0 text-ink-2">Back {lower(shortDay(note.back_on, localDay(new Date())))}</span>}
      <time dateTime={note.time} className="ml-auto shrink-0 font-mono">
        {timeLabel(note.time)}
      </time>
    </span>
  );
}

function LinkBody({ note, link, showTopic }: { note: Note; link: SavedLink; showTopic: boolean }) {
  const site = domainOf(link.url);
  const notice = linkNotice(link);
  return (
    <span className="flex flex-col">
      {link.picture && (
        <span className="block aspect-video w-full overflow-hidden rounded-t-[10px] bg-raised">
          <img src={attachmentUrl(link.picture, 1080)} alt="" loading="lazy" className="size-full object-cover" />
        </span>
      )}
      <span className="flex flex-col gap-1.5 p-2.5">
        <span className="text-body line-clamp-3 break-words font-medium text-ink">{linkName(link)}</span>
        <span className={`text-meta ${link.state === "gone" ? "text-warn" : "text-ink-2"}`}>{notice ?? site}</span>
        <Meta note={note} showTopic={showTopic} site={notice ? site : undefined} />
      </span>
    </span>
  );
}

function Body({ note, showTopic }: { note: Note; showTopic: boolean }) {
  const images = note.list ? [] : (note.images ?? []);
  const text = withoutImages(note.excerpt);
  const meta = <Meta note={note} showTopic={showTopic} />;

  if (note.list) {
    return (
      <span className="flex flex-col gap-1.5 p-2.5">
        <ListBody note={note} list={note.list} />
        {meta}
      </span>
    );
  }
  const link = linkOf(note);
  if (link) return <LinkBody note={note} link={link} showTopic={showTopic} />;
  const beside = images[0] ?? sidePicture(note);
  if (!beside) {
    return (
      <span className="flex flex-col gap-1.5 p-2.5">
        <TextBody excerpt={text} />
        {meta}
      </span>
    );
  }
  if (!text) {
    const title = imageTitle(note.image_text);
    return (
      <span className="flex flex-col">
        <span className="relative block h-48 w-full overflow-hidden rounded-t-[10px] bg-raised">
          <img
            src={attachmentUrl(images[0], 1080)}
            alt="Image"
            loading="lazy"
            className="size-full object-cover object-top"
          />
          <More count={images.length} />
        </span>
        <span className="flex flex-col gap-1.5 p-2.5">
          {title && <span className="text-body line-clamp-2 break-words font-medium text-ink">{title}</span>}
          {meta}
        </span>
      </span>
    );
  }
  return (
    <span className="flex gap-2.5 p-2.5">
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <TextBody excerpt={text} />
        {meta}
      </span>
      <span className="relative size-14 shrink-0 overflow-hidden rounded-[8px] border border-line bg-raised">
        <img src={attachmentUrl(beside, 180)} alt="" loading="lazy" className="size-full object-cover object-top" />
        <More count={images.length} />
      </span>
    </span>
  );
}

export function NoteCard({ note, now, onOpen, onMove, selected }: Props) {
  const selecting = selected !== undefined;
  const filed = !selecting && isFresh(note, now) ? filedText(note) : null;

  return (
    <article className={`rounded-[10px] border bg-surface ${selected ? "border-primary" : "border-line"}`}>
      <button
        type="button"
        onClick={() => onOpen(note)}
        aria-pressed={selecting ? selected : undefined}
        className={`flex w-full items-start rounded-[inherit] text-left ${FOCUS}`}
      >
        {selecting && <SelectBox selected={selected} />}
        <span className="block min-w-0 flex-1">
          <Body note={note} showTopic={!filed} />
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
