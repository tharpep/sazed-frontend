import type { Note, SavedLink } from "@/api/notes";
import { domainOf, isLinkOnly, onlyLink, withoutImages } from "./preview";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FILL_IN_MS = 3 * 60_000;

export interface Repeat {
  path: string;
  captured: string;
  topic: string | null;
}

type Linked = Pick<Note, "links" | "images"> & { excerpt?: string };

/** The page behind a note that is only a link, once Sazed has looked at it. */
export function linkOf(note: Linked): SavedLink | null {
  const link = note.links?.[0];
  if (!link || link.state === "new" || note.images?.length) return null;
  return isLinkOnly(note.excerpt ?? "") ? link : null;
}

/** The picture beside a note's own words, for one with no photo of its own. */
export function sidePicture(note: Note): string | null {
  if (note.list || note.images?.length || isLinkOnly(note.excerpt)) return null;
  return note.links?.find((link) => link.picture)?.picture ?? null;
}

/** The last readable part of an address, as words: "28l blast travel backpack". */
export function nameFromAddress(url: string): string {
  let parts: string[] = [];
  try {
    parts = new URL(url).pathname.split("/").map(decodeURIComponent);
  } catch {
    return domainOf(url);
  }
  const names = parts.map((part) => part.replace(/\.[a-z]{2,5}$/i, "").replace(/[-_+]+/g, " ").trim());
  const name = names.reverse().find((part) => /\p{L}{3}/u.test(part));
  return name ? name[0].toUpperCase() + name.slice(1) : domainOf(url);
}

export function linkName(link: SavedLink): string {
  return link.title ?? nameFromAddress(link.url);
}

/** The page behind a list item that is only a link, once Sazed has looked at it. */
export function itemLink(text: string, links: SavedLink[] | undefined): SavedLink | null {
  if (!isLinkOnly(text)) return null;
  const url = onlyLink(text);
  return links?.find((link) => link.url === url && link.state !== "new") ?? null;
}

/** What a list item is called: its page's name when it is only a link, else its own words. */
export function itemName(text: string, links: SavedLink[] | undefined): string {
  const link = itemLink(text, links);
  return link ? linkName(link) : text;
}

export function linkNotice(link: SavedLink): string | null {
  if (link.state === "gone") return link.has_words ? "This page is gone. Its words are still here." : "This page is gone.";
  if (link.state === "unknown") return "Couldn't open the page. The name is from its address.";
  return null;
}

export function noteTitle(note: Linked & Pick<Note, "title">): string {
  const link = linkOf(note);
  return link ? linkName(link) : note.title;
}

/** The links a note's text still holds, for one whose text was just changed. */
export function linksLeft(text: string, links: SavedLink[] | undefined): SavedLink[] | undefined {
  return links?.filter((link) => text.includes(link.url));
}

/** What tells two readings of a note's links apart. */
export function linksKey(links: SavedLink[] | undefined): string {
  return (links ?? []).map((link) => `${link.state} ${link.url}`).join("\n");
}

/** The one page an opened note shows: its only link, unless the note is a list. */
export function shownLink(text: string, links: SavedLink[] | undefined, isList: boolean): SavedLink | null {
  if (isList || links?.length !== 1 || links[0].state === "new") return null;
  return links[0].title || isLinkOnly(withoutImages(text)) ? links[0] : null;
}

/** Whether a note saved in the last few minutes still waits for Sazed to open its link. */
export function isFillingIn(note: Note, now: number): boolean {
  if (note.folder === "claude" || now - new Date(note.time).getTime() > FILL_IN_MS) return false;
  return note.links?.some((link) => link.state === "new") ?? false;
}

export function repeatText({ captured, topic }: Repeat, now: Date): string {
  const d = new Date(captured);
  const year = d.getFullYear() === now.getFullYear() ? "" : `, ${d.getFullYear()}`;
  return `Already saved on ${MONTHS[d.getMonth()]} ${d.getDate()}${year}${topic ? `, under ${topic}` : ""}.`;
}
