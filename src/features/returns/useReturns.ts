import { useCallback, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { listNotes, markNote } from "@/api/notes";
import {
  getRoutines,
  putOffRoutine,
  saveRoutine,
  tapRoutine,
  undoRoutine,
  type Back,
  type Day,
  type NoteBack,
  type Returns,
  type Routine,
  type RoutineDraft,
} from "@/api/returns";
import { giveUp } from "@/features/home/giveUp";
import { localDay } from "@/features/home/swaps";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { notesBack } from "./notesBack";
import { lower, sameTiming, shortDay } from "./returns";

const REFRESH_MS = 60_000;
const SECOND_TAP_MS = 500;
const MOST_NOTES = 200;

const CHANGED = "This changed somewhere else, so nothing was saved.";
const FAILED = "That didn't save. Try it again.";
const UNSURE = "No answer, so this may not have saved.";
const NOT_TAKEN = "That can't be saved as it is.";

export const NEW_ROUTINE = "new";

export interface Said {
  key: string;
  text: string;
  before: Back;
  rev: number;
}

interface Problem {
  key: string;
  text: string;
}

export type Half = keyof Returns;
type Halves = { [K in Half]: { items: Returns[K] | null; at: number | null; failed: boolean } };
type Fresh = { [K in Half]: Returns[K] | null };

interface Change {
  key: string;
  send: () => Promise<() => void>;
  landed: (now: Fresh, refused: boolean) => boolean;
  said?: Pick<Said, "text" | "before">;
  changedText?: string;
}

const NOTHING = { items: null, at: null, failed: false };
const HALVES: Half[] = ["notes", "routines"];

const loadNotes = async () => notesBack((await listNotes({ folders: ["inbox", "notes"], back: true, limit: MOST_NOTES })).notes);
const today = () => localDay(new Date());

function taken<T>(was: { items: T | null; at: number | null }, got: PromiseSettledResult<T>) {
  return got.status === "fulfilled" ? { items: got.value, at: Date.now(), failed: false } : { ...was, failed: true };
}

const got = <T>(result: PromiseSettledResult<T>) => (result.status === "fulfilled" ? result.value : null);

type Failure = "changed" | "not taken" | "no answer";

function failureOf(err: unknown): Failure {
  if (!(err instanceof ApiError) || err.status >= 500) return "no answer";
  return err.status === 400 || err.status === 422 ? "not taken" : "changed";
}

const sameState = (a: Routine, b: Routine) => a.next === b.next && a.last_done === b.last_done;

export function useReturns() {
  const [halves, setHalves] = useState<Halves>({ notes: NOTHING, routines: NOTHING });
  const [busy, setBusy] = useState(false);
  const [acted, setActed] = useState<Said[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  const actedAt = useRef({ key: "", at: -SECOND_TAP_MS });
  const asked = useRef(0);
  const acting = useRef(false);
  const wanted = useRef(false);
  const created = useRef<{ id: string; draft: string } | null>(null);

  const read = useCallback(async (): Promise<Fresh | null> => {
    const mine = ++asked.current;
    const [notes, routines] = await Promise.allSettled([giveUp(loadNotes()), giveUp(getRoutines(today()))]);
    if (mine !== asked.current) return null;
    wanted.current = false;
    setHalves((was) => ({ notes: taken(was.notes, notes), routines: taken(was.routines, routines) }));
    return { notes: got(notes), routines: got(routines) };
  }, []);
  const load = useCallback(async () => {
    wanted.current = true;
    if (!acting.current) await read();
  }, [read]);
  const poll = useCallback(() => void load(), [load]);
  useVisiblePoll(poll, REFRESH_MS);

  const setNotes = (change: (notes: NoteBack[]) => NoteBack[]) =>
    setHalves((was) => ({ ...was, notes: { ...was.notes, items: was.notes.items && change(was.notes.items) } }));
  const setRoutines = (routines: Routine[]) => setHalves((was) => ({ ...was, routines: { items: routines, at: Date.now(), failed: false } }));

  const settle = async ({ send, landed, changedText = CHANGED }: Change): Promise<string | null> => {
    try {
      const show = await giveUp(send());
      show();
      return null;
    } catch (err) {
      const failure = failureOf(err);
      if (failure === "not taken") return NOT_TAKEN;
      const now = await read();
      if (now && landed(now, failure === "changed")) return null;
      if (failure === "changed") return changedText;
      return now?.notes && now.routines ? FAILED : UNSURE;
    }
  };

  const act = async (change: Change): Promise<boolean> => {
    const { key, said } = change;
    const again = actedAt.current.key === key && performance.now() - actedAt.current.at < SECOND_TAP_MS;
    if (acting.current || again) return false;
    acting.current = true;
    asked.current += 1;
    setBusy(true);
    setProblem(null);
    const text = await settle(change);
    if (text !== null) setProblem({ key, text });
    if (text === null || text === CHANGED) {
      const kept = text === null && said ? [{ key, ...said, rev: said.before.kind === "routine" ? said.before.rev + 1 : 0 }] : [];
      setActed((all) => [...all.filter((s) => s.key !== key), ...kept]);
    }
    actedAt.current = { key, at: performance.now() };
    acting.current = false;
    setBusy(false);
    if (wanted.current) void read();
    return text === null;
  };

  const bringNote = (note: NoteBack, on: Day | null, text?: string) =>
    act({
      key: note.key,
      send: async () => {
        await markNote(note.path, { back_on: on ?? "" });
        return () => setNotes((all) => [...all.filter((n) => n.key !== note.key), ...(on ? [{ ...note, on }] : [])]);
      },
      landed: ({ notes }, refused) => !refused && notes !== null && (notes.find((n) => n.key === note.key)?.on ?? null) === on,
      said: text === undefined ? undefined : { text, before: note },
    });

  const change = (
    { key, rev }: Pick<Routine, "key" | "rev">,
    send: () => Promise<Routine[]>,
    isIn: (now: Routine | undefined) => boolean,
    more: Pick<Change, "said" | "changedText"> = {}
  ) =>
    act({
      key,
      send: async () => {
        const routines = await send();
        return () => setRoutines(routines);
      },
      landed: ({ routines }) => {
        const now = routines?.find((r) => r.key === key);
        return routines !== null && (now === undefined || now.rev === rev + 1) && isIn(now);
      },
      ...more,
    });

  const { notes, routines } = halves;
  const stale = HALVES.filter((half) => halves[half].failed && halves[half].at !== null).map((half) => halves[half].at!);

  return {
    returns: notes.items || routines.items ? { notes: notes.items ?? [], routines: routines.items ?? [] } : null,
    missing: HALVES.filter((half) => halves[half].items === null && halves[half].failed),
    loading: HALVES.filter((half) => halves[half].items === null && !halves[half].failed),
    failed: notes.failed || routines.failed,
    loadedAt: stale.length ? new Date(Math.min(...stale)).toISOString() : null,
    busy,
    acted,
    problem,
    load,
    forgetProblem: () => setProblem(null),
    done: (back: Back) => {
      const text = `Done: ${back.title}`;
      if (back.kind === "note") return bringNote(back, null, text);
      return change(back, () => tapRoutine(back, "done", today()), (now) => now?.ticked_today === true, { said: { text, before: back } });
    },
    later: (back: Back, on: Day) => {
      const text = `Back ${lower(shortDay(on, today()))}: ${back.title}`;
      if (back.kind === "note") return bringNote(back, on, text);
      return change(back, () => putOffRoutine(back, on, today()), (now) => now?.next === on, { said: { text, before: back } });
    },
    drop: (note: NoteBack) => bringNote(note, null, `Dropped: ${note.title}`),
    skip: (routine: Routine) =>
      change(
        routine,
        () => tapRoutine(routine, "skip", today()),
        (now) => now !== undefined && now.next > routine.next && sameTiming(now, routine),
        { said: { text: `Skipped once: ${routine.title}`, before: routine } }
      ),
    stop: (routine: Routine) =>
      change(routine, () => tapRoutine(routine, "stop", today()), (now) => now === undefined, { said: { text: `Stopped: ${routine.title}`, before: routine } }),
    edit: (routine: Pick<Routine, "key" | "rev">, draft: RoutineDraft) =>
      change(routine, () => saveRoutine(routine.key, routine.rev, draft, today()), (now) => now?.title === draft.title && sameTiming(now, draft), {
        changedText: `${CHANGED} Close it and open it again.`,
      }),
    create: async (draft: RoutineDraft) => {
      const words = JSON.stringify(draft);
      if (created.current?.draft !== words) created.current = { id: crypto.randomUUID(), draft: words };
      const { id } = created.current;
      const ok = await act({
        key: NEW_ROUTINE,
        send: async () => {
          const all = await saveRoutine(id, null, draft, today());
          return () => setRoutines(all);
        },
        landed: ({ routines: now }) => now?.some((r) => r.key === id) ?? false,
      });
      if (ok) created.current = null;
      return ok;
    },
    undo: ({ key, before, rev }: Said) => {
      if (before.kind === "note") return bringNote(before, before.on);
      return change({ key, rev }, () => undoRoutine(key, rev, today()), (now) => now !== undefined && sameState(now, before));
    },
    untick: (routine: Routine) => change(routine, () => undoRoutine(routine.key, routine.rev, today()), (now) => now !== undefined && now.last_done !== routine.last_done && sameTiming({ ...now, last_done: null }, { ...routine, last_done: null })),
  };
}

export type ReturnsState = ReturnType<typeof useReturns>;
