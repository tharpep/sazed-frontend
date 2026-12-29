import type { NoteFolder, SavedLink } from "@/api/notes";
import { noteTitle } from "./links";

/** The notes service refuses a merged note longer than this, the same cap a rewrite has. */
export const MERGE_MAX_CHARS = 100_000;

/** The gateway takes at most this many notes in one merge, the listing's page size. */
export const MERGE_MAX_NOTES = 200;

const IMAGE_LINE = /^\s*!\[[^\]]*\]\(\/?(attachments\/[^)\s]+)\)\s*$/;

export interface DocNote {
  path: string;
  folder: NoteFolder;
  title: string;
  time: string;
  body?: string;
  excerpt?: string;
  version?: string;
  image_text?: string | null;
  images?: string[];
  links?: SavedLink[];
}

export function oldestFirst<T extends DocNote>(notes: T[]): T[] {
  return [...notes].sort((a, b) => a.time.localeCompare(b.time) || a.path.localeCompare(b.path));
}

/** An `/attachments/` link means nothing in another app or to Sazed, so it becomes words. */
function imageWords(note: DocNote): string {
  const first = (note.image_text ?? "").split("\n").find((line) => line.trim())?.trim();
  return first ? `[Image: ${first}]` : "[Image]";
}

function bodyOf(note: DocNote, keepImages: boolean): string {
  const body = (note.body ?? note.excerpt ?? "").trim();
  if (keepImages) return body;
  const words = imageWords(note);
  return body
    .split("\n")
    .map((line) => (IMAGE_LINE.test(line) ? words : line))
    .join("\n");
}

function section(note: DocNote, keepImages: boolean): string {
  return `## ${note.title}\n_${note.time.slice(0, 10)}_\n\n${bodyOf(note, keepImages)}`;
}

/** The one document Copy, Copy all, Ask Sazed and the merge preview share. Matches the notes
 * service's merged text when `keepImages` is on, so the preview shows exactly what is written. */
export function noteDocument(heading: string, notes: DocNote[], keepImages = false): string {
  const sections = notes.map((note) => section(note, keepImages)).join("\n\n---\n\n");
  return `# ${heading}\n\n${sections}`;
}

/** One opened note as plain text for Copy, Share and Ask Sazed: its own text, images as words. */
export function noteText(note: DocNote): string {
  return bodyOf(note, false);
}

export function askText(topic: string | null, document: string): string {
  return `${topic ? `Here are my notes on ${topic}:` : "Here are my notes:"}\n\n${document}`;
}

export function mergeTitle(topic: string | null, notes: DocNote[]): string {
  return topic ?? (notes[0] ? noteTitle(notes[0]) : "");
}

export function canMerge(notes: DocNote[]): boolean {
  return notes.length >= 2 && notes.every((note) => note.folder !== "claude");
}

export function copiedText(count: number): string {
  return `Copied ${count} ${count === 1 ? "note" : "notes"}`;
}

const TITLE_MAX = 120;

/** The title the notes service will write: spaces collapsed, cut to its 120-character cap. */
export function cleanTitle(title: string): string {
  return title.split(/\s+/).filter(Boolean).join(" ").slice(0, TITLE_MAX);
}
