import { apiFetch } from "./client";

export type Reader = "sazed" | "claude";
export type CommentState = "sent" | "reading" | "working" | "asks" | "done" | "kept" | "failed";

export interface Place {
  kind: "part" | "step" | "past" | "project";
  id: string;
  name: string;
}

export type Change =
  | { kind: "words"; part: string; field: "name" | "what"; from: string; to: string }
  | { kind: "box"; part: { id: string; name: string; what: string; in?: string | null; at?: string | null } }
  | {
      kind: "moved";
      part: string;
      name: string;
      from: string | null;
      fromName: string | null;
      at: string | null;
      to: string | null;
      toName: string | null;
      links?: string[];
    }
  | { kind: "placed"; card: string; title: string; from: string | null; to: string; toName: string }
  | { kind: "card"; card: { id: string; title: string; part: string | null } };

export interface Comment {
  id: string;
  project: string;
  on: Place;
  text: string;
  reader: Reader;
  state: CommentState;
  answer: string | null;
  choices: string[] | null;
  picked: string | null;
  changes: Change[];
  press: string | null;
  by: string | null;
  undone: boolean;
  closed: boolean;
  at: string;
  updated_at: string;
}

export interface NewComment {
  id: string;
  on: Place;
  text: string;
  reader: Reader;
}

export interface CommentPatch {
  closed?: boolean;
  picked?: string;
  reader?: Reader;
}

const listOf = (slug: string) => `/board/projects/${encodeURIComponent(slug)}/comments`;
const one = (id: string) => `/board/comments/${encodeURIComponent(id)}`;

export async function listComments(slug: string, signal?: AbortSignal): Promise<Comment[]> {
  const answer = (await apiFetch(listOf(slug), { signal })) as { comments: Comment[] };
  if (!Array.isArray(answer?.comments)) throw new Error("no comments in the answer");
  return answer.comments;
}

const WRITE_LIMIT_MS = 30_000;

export function newCommentId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function write(path: string, init: RequestInit): Promise<Comment> {
  const stop = new AbortController();
  let limit: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    limit = setTimeout(() => {
      stop.abort();
      reject(new Error("no answer in time"));
    }, WRITE_LIMIT_MS);
  });
  try {
    return (await Promise.race([apiFetch(path, { ...init, signal: stop.signal }), late])) as Comment;
  } finally {
    clearTimeout(limit);
  }
}

export function postComment(slug: string, comment: NewComment): Promise<Comment> {
  return write(listOf(slug), { method: "POST", body: JSON.stringify(comment) });
}

export function patchComment(id: string, patch: CommentPatch): Promise<Comment> {
  return write(one(id), { method: "PATCH", body: JSON.stringify(patch) });
}

export function undoComment(id: string): Promise<Comment> {
  return write(`${one(id)}/undo`, { method: "POST" });
}
