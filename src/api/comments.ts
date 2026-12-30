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

export function postComment(slug: string, comment: NewComment): Promise<Comment> {
  return apiFetch(listOf(slug), { method: "POST", body: JSON.stringify(comment) }) as Promise<Comment>;
}

export function patchComment(id: string, patch: CommentPatch): Promise<Comment> {
  return apiFetch(one(id), { method: "PATCH", body: JSON.stringify(patch) }) as Promise<Comment>;
}

export function undoComment(id: string): Promise<Comment> {
  return apiFetch(`${one(id)}/undo`, { method: "POST" }) as Promise<Comment>;
}
