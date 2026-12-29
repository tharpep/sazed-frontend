import { apiFetch, gatewayFetch, gatewayUrl } from "./client";

export type NoteFolder = "inbox" | "notes" | "claude";

export interface Filed {
  by: string;
  at: string | null;
  reason: string | null;
  kind: string | null;
  filer: string | null;
}

export interface ListCount {
  done: number;
  total: number;
}

/** What is known of a page a note links to; `new` until Sazed has looked at it. */
export interface SavedLink {
  url: string;
  state: "new" | "ok" | "unknown" | "gone";
  title: string | null;
  line: string | null;
  picture: string | null;
  has_words: boolean;
  words?: string | null;
}

export interface Note {
  path: string;
  folder: NoteFolder;
  title: string;
  time: string;
  source: string | null;
  excerpt: string;
  match: string | null;
  marks?: string[];
  match_from_page?: boolean;
  /** Found because it means the same, not because it holds the words. */
  near?: boolean;
  topic: string | null;
  filed: Filed | null;
  pinned: boolean;
  list: ListCount | null;
  images?: string[];
  image_text?: string | null;
  links?: SavedLink[];
  back_on?: string | null;
  version?: string;
  body?: string;
}

export interface NotesResult {
  notes: Note[];
  total: number;
  close?: boolean;
}

export interface NotesQuery {
  folders?: NoteFolder[];
  q?: string;
  limit?: number;
  offset?: number;
  topic?: string;
  pinned?: boolean;
  full?: boolean;
  meaning?: boolean;
}

export interface CaptureResult {
  path: string;
  captured: string;
  repeat?: boolean;
  topic?: string | null;
}

export async function listNotes(query: NotesQuery = {}): Promise<NotesResult> {
  const params = new URLSearchParams();
  for (const folder of query.folders ?? []) params.append("folder", folder);
  if (query.q) params.set("q", query.q);
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.topic) params.set("topic", query.topic);
  if (query.pinned) params.set("pinned", "true");
  if (query.full) params.set("full", "true");
  if (query.meaning) params.set("meaning", "true");
  const qs = params.toString();
  return gatewayFetch(`/vault/notes${qs ? `?${qs}` : ""}`) as Promise<NotesResult>;
}

export async function captureNote(content: string, captureId?: string): Promise<CaptureResult> {
  return gatewayFetch("/vault/capture", {
    method: "POST",
    body: JSON.stringify({ content, source: "console", ...(captureId ? { capture_id: captureId } : {}) }),
  }) as Promise<CaptureResult>;
}

export interface Attachment {
  path: string;
  type: string;
  bytes: number;
}

export async function uploadAttachment(captureId: string, n: number, base64: string): Promise<Attachment> {
  return gatewayFetch("/vault/attachments", {
    method: "POST",
    body: JSON.stringify({ capture_id: captureId, n, data: base64 }),
  }) as Promise<Attachment>;
}

/** The widths the notes service makes card copies at: the small thumbnail and the cover. */
export type CardWidth = 180 | 1080;

/** An `<img>` can't send the API key, so images show only where the proxy adds it (the tailnet console). */
export function attachmentUrl(path: string, width?: CardWidth): string {
  const query = `path=${encodeURIComponent(path.replace(/^\//, ""))}${width ? `&w=${width}` : ""}`;
  return gatewayUrl(`/vault/attachment?${query}`);
}

export interface FullNote {
  path: string;
  folder: NoteFolder;
  title: string;
  time: string;
  source: string | null;
  text: string;
  version: string;
  topic: string | null;
  filed: Filed | null;
  pinned: boolean;
  list: ListCount | null;
  images?: string[];
  image_text?: string | null;
  links?: SavedLink[];
  back_on?: string | null;
}

export interface SavedNote {
  path: string;
  version: string;
}

export async function readNote(path: string): Promise<FullNote> {
  return gatewayFetch(`/vault/note?path=${encodeURIComponent(path)}`) as Promise<FullNote>;
}

export async function saveNote(path: string, content: string, version: string): Promise<SavedNote> {
  return gatewayFetch("/vault/note", {
    method: "PUT",
    body: JSON.stringify({ path, content, version }),
  }) as Promise<SavedNote>;
}

export async function deleteNote(path: string): Promise<void> {
  await gatewayFetch(`/vault/note?path=${encodeURIComponent(path)}`, { method: "DELETE" });
}

export async function setNoteBack(path: string, on: string | null): Promise<{ path: string; back_on: string | null; version: string }> {
  return gatewayFetch("/vault/back", { method: "POST", body: JSON.stringify({ path, on }) }) as Promise<{
    path: string;
    back_on: string | null;
    version: string;
  }>;
}

export interface Topic {
  name: string;
  count: number;
}

export interface TopicsResult {
  topics: Topic[];
  unfiled: number;
}

export interface MovedNote {
  path: string;
  topic: string;
  from: string;
}

export interface FiledNote extends MovedNote {
  new_topic: boolean;
  reason: string;
  by_tag: boolean;
}

export async function listTopics(): Promise<TopicsResult> {
  return gatewayFetch("/vault/topics") as Promise<TopicsResult>;
}

export async function moveNote(path: string, topic: string): Promise<MovedNote> {
  return gatewayFetch("/vault/move", {
    method: "POST",
    body: JSON.stringify({ path, topic }),
  }) as Promise<MovedNote>;
}

export async function fileNote(path: string): Promise<FiledNote> {
  return apiFetch("/notes/file", {
    method: "POST",
    body: JSON.stringify({ path }),
  }) as Promise<FiledNote>;
}

export interface MarkedNote {
  path: string;
  pinned: boolean;
  list: ListCount | null;
  version: string;
}

export async function markNote(
  path: string,
  marks: { pinned?: boolean; list?: boolean }
): Promise<MarkedNote> {
  return gatewayFetch("/vault/mark", {
    method: "POST",
    body: JSON.stringify({ path, ...marks }),
  }) as Promise<MarkedNote>;
}

export interface MergedFrom {
  path: string;
  archive: string | null;
}

export interface MergedNote {
  path: string;
  version: string;
  merged_from: MergedFrom[];
}

export async function mergeNotes(
  paths: string[],
  versions: string[],
  title: string,
  keepOriginals: boolean
): Promise<MergedNote> {
  return gatewayFetch("/vault/merge", {
    method: "POST",
    body: JSON.stringify({ paths, versions, title, keep_originals: keepOriginals }),
  }) as Promise<MergedNote>;
}

export async function unmergeNote(path: string, version: string): Promise<{ path: string; restored: string[] }> {
  return gatewayFetch("/vault/unmerge", {
    method: "POST",
    body: JSON.stringify({ path, version }),
  }) as Promise<{ path: string; restored: string[] }>;
}
