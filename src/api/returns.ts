import { apiFetch } from "./client";

export type Unit = "days" | "weeks" | "months";

export type Day = string;

export interface NoteBack {
  kind: "note";
  key: string;
  path: string;
  title: string;
  excerpt: string;
  saved: string;
  on: Day;
}

export type Rhythm =
  | { from: "done"; every: number; unit: Unit }
  | { from: "weekday"; weekday: number }
  | { from: "monthday"; day: number };

export interface Routine {
  kind: "routine";
  key: string;
  title: string;
  rhythm: Rhythm;
  last_done: Day | null;
  next: Day;
  gaps: number[];
  can_undo: boolean;
}

export type Back = NoteBack | Routine;

export interface Returns {
  notes: NoteBack[];
  routines: Routine[];
}

export type RoutineDraft = Pick<Routine, "title" | "rhythm" | "last_done">;

const post = (path: string, body: unknown = {}) => apiFetch(path, { method: "POST", body: JSON.stringify(body) }) as Promise<Returns>;

export const getReturns = () => apiFetch("/returns") as Promise<Returns>;
export const markDone = (key: string) => post(`/returns/${encodeURIComponent(key)}/done`);
export const bringBack = (key: string, on: Day) => post(`/returns/${encodeURIComponent(key)}/later`, { on });
export const dropBack = (key: string) => post(`/returns/${encodeURIComponent(key)}/drop`);
export const skipBack = (key: string) => post(`/returns/${encodeURIComponent(key)}/skip`);
export const undoBack = (key: string) => post(`/returns/${encodeURIComponent(key)}/undo`);
export const saveRoutine = (key: string | null, draft: RoutineDraft) =>
  post(key ? `/returns/routines/${encodeURIComponent(key)}` : "/returns/routines", draft);
