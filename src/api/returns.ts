import { apiFetch } from "./client";

export type Unit = "days" | "weeks" | "months";

export type Day = string;

export interface NoteBack {
  kind: "note";
  key: string;
  path: string;
  title: string;
  excerpt: string;
  saved: Day;
  on: Day;
}

export type Rhythm =
  | { from: "done"; every: number; unit: Unit }
  | { from: "weekday"; weekday: number }
  | { from: "monthday"; day: number };

interface StoredRoutine {
  id: string;
  title: string;
  rhythm: Rhythm;
  last_done: Day | null;
  next: Day;
  gaps: number[];
  ticked_today: boolean;
  rev: number;
}

export interface Routine extends Omit<StoredRoutine, "id"> {
  kind: "routine";
  key: string;
}

export type Back = NoteBack | Routine;

export interface Returns {
  notes: NoteBack[];
  routines: Routine[];
}

export type RoutineDraft = Pick<Routine, "title" | "rhythm" | "last_done">;

async function ask(path: string, method = "GET", body?: unknown): Promise<Routine[]> {
  const { routines } = (await apiFetch(`/routines${path}`, body === undefined ? undefined : { method, body: JSON.stringify(body) })) as {
    routines: StoredRoutine[];
  };
  return routines.map(({ id, ...routine }) => ({ kind: "routine", key: id, ...routine }));
}

export const getRoutines = (day: Day) => ask(`?day=${day}`);
export const saveRoutine = (id: string, rev: number | null, draft: RoutineDraft, day: Day) => ask(`/${id}`, "PUT", { day, rev, ...draft });
export const undoRoutine = (id: string, rev: number, day: Day) => ask(`/${id}/undo`, "POST", { day, rev });

export const tapRoutine = ({ key, rev, next }: Routine, verb: "done" | "skip" | "stop", day: Day) => ask(`/${key}/${verb}`, "POST", { day, rev, next });
export const putOffRoutine = ({ key, rev, next }: Routine, on: Day, day: Day) => ask(`/${key}/later`, "POST", { day, rev, next, on });
