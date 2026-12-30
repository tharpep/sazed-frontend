import { useCallback, useRef, useState } from "react";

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
import { giveUp, wasRefused } from "@/features/home/giveUp";
import { localDay } from "@/features/home/swaps";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { notesBack } from "./notesBack";
import { lower, shortDay } from "./returns";

const REFRESH_MS = 60_000;
const SECOND_TAP_MS = 500;
const MOST_NOTES = 200;

const REFUSED = "This changed somewhere else, so nothing was saved.";

export const NEW_ROUTINE = "new";

export interface Said {
  key: string;
  text: string;
  note?: NoteBack;
  rev?: number;
}

type Problem = Pick<Said, "key" | "text">;
type Half = keyof Returns;
type Halves = { [K in Half]: { items: Returns[K] | null; at: number | null; failed: boolean } };

const NOTHING = { items: null, at: null, failed: false };
const HALVES: Half[] = ["notes", "routines"];

const loadNotes = async () => notesBack((await listNotes({ folders: ["inbox", "notes"], back: true, limit: MOST_NOTES })).notes);
const today = () => localDay(new Date());

function taken<T>(was: { items: T | null; at: number | null }, got: PromiseSettledResult<T>) {
  return got.status === "fulfilled" ? { items: got.value, at: Date.now(), failed: false } : { ...was, failed: true };
}

export function useReturns() {
  const [halves, setHalves] = useState<Halves>({ notes: NOTHING, routines: NOTHING });
  const [busy, setBusy] = useState(false);
  const [acted, setActed] = useState<Said[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  const actedAt = useRef({ key: "", at: -SECOND_TAP_MS });
  const asked = useRef(0);
  const newId = useRef<string | null>(null);

  const load = useCallback(async () => {
    const mine = ++asked.current;
    const [notes, routines] = await Promise.allSettled([giveUp(loadNotes()), giveUp(getRoutines(today()))]);
    if (mine !== asked.current) return;
    setHalves((was) => ({ notes: taken(was.notes, notes), routines: taken(was.routines, routines) }));
  }, []);
  const poll = useCallback(() => void load(), [load]);
  useVisiblePoll(poll, REFRESH_MS);

  const setNotes = (change: (notes: NoteBack[]) => NoteBack[]) =>
    setHalves((was) => ({ ...was, notes: { ...was.notes, items: change(was.notes.items ?? []) } }));
  const setRoutines = (routines: Routine[]) => setHalves((was) => ({ ...was, routines: { items: routines, at: Date.now(), failed: false } }));

  const act = async (key: string, call: () => Promise<void>, said: Omit<Said, "key"> | null, refusedText = REFUSED): Promise<boolean> => {
    const again = actedAt.current.key === key && performance.now() - actedAt.current.at < SECOND_TAP_MS;
    if (busy || again) return false;
    asked.current += 1;
    setBusy(true);
    setProblem(null);
    try {
      await giveUp(call());
      setActed((all) => [...all.filter((s) => s.key !== key), ...(said ? [{ key, ...said }] : [])]);
      return true;
    } catch (err) {
      const refused = wasRefused(err);
      setProblem({ key, text: refused ? refusedText : "That didn't save. Try it again." });
      if (refused) void load();
      return false;
    } finally {
      actedAt.current = { key, at: performance.now() };
      setBusy(false);
    }
  };

  const bringNote = async (note: NoteBack, on: Day | null) => {
    await markNote(note.path, { back_on: on ?? "" });
    setNotes((all) => [...all.filter((n) => n.key !== note.key), ...(on ? [{ ...note, on }] : [])]);
  };

  const actNote = (note: NoteBack, on: Day | null, text: string) => act(note.key, () => bringNote(note, on), { text, note });
  const actRoutine = ({ key, rev }: Routine, call: () => Promise<Routine[]>, text: string) =>
    act(key, async () => setRoutines(await call()), { text, rev: rev + 1 });

  const { notes, routines } = halves;
  const stale = HALVES.filter((half) => halves[half].failed && halves[half].at !== null).map((half) => halves[half].at!);

  return {
    returns: notes.items || routines.items ? { notes: notes.items ?? [], routines: routines.items ?? [] } : null,
    missing: HALVES.filter((half) => halves[half].items === null && halves[half].failed),
    failed: notes.failed || routines.failed,
    loadedAt: stale.length ? new Date(Math.min(...stale)).toISOString() : null,
    busy,
    acted,
    problem,
    load,
    forgetProblem: () => setProblem(null),
    done: (back: Back) => {
      const text = `Done: ${back.title}`;
      return back.kind === "note" ? actNote(back, null, text) : actRoutine(back, () => tapRoutine(back, "done", today()), text);
    },
    later: (back: Back, on: Day) => {
      const text = `Back ${lower(shortDay(on, today()))}: ${back.title}`;
      return back.kind === "note" ? actNote(back, on, text) : actRoutine(back, () => putOffRoutine(back, on, today()), text);
    },
    drop: (note: NoteBack) => actNote(note, null, `Dropped: ${note.title}`),
    skip: (routine: Routine) => actRoutine(routine, () => tapRoutine(routine, "skip", today()), `Skipped once: ${routine.title}`),
    stop: (routine: Routine) => actRoutine(routine, () => tapRoutine(routine, "stop", today()), `Stopped: ${routine.title}`),
    save: (routine: Pick<Routine, "key" | "rev"> | null, draft: RoutineDraft) =>
      act(
        routine?.key ?? NEW_ROUTINE,
        async () => {
          newId.current ??= crypto.randomUUID();
          setRoutines(await saveRoutine(routine?.key ?? newId.current, routine?.rev ?? null, draft, today()));
          if (routine === null) newId.current = null;
        },
        null,
        routine ? `${REFUSED} Close it and open it again.` : REFUSED
      ),
    undo: (key: string, shownRev?: number) => {
      const said = acted.find((s) => s.key === key);
      const note = said?.note;
      const rev = shownRev ?? said?.rev ?? 0;
      return act(key, note ? () => bringNote(note, note.on) : async () => setRoutines(await undoRoutine(key, rev, today())), null);
    },
  };
}

export type ReturnsState = ReturnType<typeof useReturns>;
