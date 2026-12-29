import { useCallback, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { addSwap, deleteSwap, listSwaps, type Swap } from "@/api/home";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { giveUp, wasRefused } from "./giveUp";
import { localDay } from "./swaps";

interface Day {
  day: string;
  swaps: Swap[];
}

const UNSAVED = "Couldn't save that swap, so it was put back.";
const ELSEWHERE = "Your swaps changed on another device. This is the latest.";
const NOT_UNDONE = "Couldn't undo that swap. It is still in place.";
const UNANSWERED = "Sazed didn't answer, so that change may or may not be saved.";

const conflicts = (err: unknown, status: number) => err instanceof ApiError && err.status === status;

export function useSwaps(pollMs: number) {
  const [loaded, setLoaded] = useState<Day | null>(null);
  const [settled, setSettled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = useRef(false);
  const version = useRef(0);

  const load = useCallback(async () => {
    const sent = ++version.current;
    const day = localDay(new Date());
    try {
      const swaps = await giveUp(listSwaps(day));
      if (sent === version.current && !busy.current) setLoaded({ day, swaps });
      return swaps;
    } catch {
      return null;
    } finally {
      setSettled(true);
    }
  }, []);
  const refresh = useCallback(async () => {
    if (await load()) setProblem((shown) => (shown === UNANSWERED ? null : shown));
  }, [load]);
  useVisiblePoll(refresh, pollMs);

  const save = async (
    before: Day,
    after: Swap[],
    send: () => Promise<Swap[]>,
    failed: string,
    isSaved: (swaps: Swap[]) => boolean
  ) => {
    busy.current = true;
    version.current += 1;
    setSaving(true);
    setProblem(null);
    setLoaded({ day: before.day, swaps: after });
    let conflict = false;
    let unanswered = false;
    try {
      setLoaded({ day: before.day, swaps: await giveUp(send()) });
    } catch (err) {
      conflict = conflicts(err, 409);
      unanswered = !wasRefused(err);
      setLoaded(before);
      setProblem(conflict ? ELSEWHERE : unanswered ? UNANSWERED : failed);
    } finally {
      version.current += 1;
      busy.current = false;
      setSaving(false);
    }
    if (!conflict && !unanswered) return;
    const swaps = await load();
    if (conflict && !swaps) setProblem((shown) => (shown === ELSEWHERE ? failed : shown));
    if (unanswered && swaps) setProblem((shown) => (shown !== UNANSWERED ? shown : isSaved(swaps) ? null : failed));
  };

  const add = (out_key: string, in_key: string) => {
    if (!loaded || busy.current) return;
    const { day, swaps } = loaded;
    if (day !== localDay(new Date())) return void load();
    const unsaved: Swap = { id: "unsaved", out_key, in_key, at: new Date().toISOString() };
    const send = async () => {
      const stored = await addSwap(day, out_key, in_key);
      return [...swaps.filter((s) => s.id !== stored.id), stored];
    };
    void save(loaded, [...swaps, unsaved], send, UNSAVED, (now) => now.some((s) => s.out_key === out_key && s.in_key === in_key));
  };

  const undo = () => {
    const last = loaded?.swaps[loaded.swaps.length - 1];
    if (!loaded || !last || busy.current) return;
    const rest = loaded.swaps.slice(0, -1);
    const send = async () => {
      await deleteSwap(last.id).catch((err: unknown) => {
        if (!conflicts(err, 404)) throw err;
      });
      return rest;
    };
    void save(loaded, rest, send, NOT_UNDONE, (now) => now.every((s) => s.id !== last.id));
  };

  return { loaded, settled, saving, problem, load, add, undo };
}
