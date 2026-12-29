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

const conflicts = (err: unknown, ...statuses: number[]) => err instanceof ApiError && statuses.includes(err.status);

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
    } catch {
      return;
    } finally {
      setSettled(true);
    }
  }, []);
  useVisiblePoll(load, pollMs);

  const save = async (before: Day, after: Swap[], send: () => Promise<Swap[]>, failed: string, stale: number[]) => {
    busy.current = true;
    version.current += 1;
    setSaving(true);
    setProblem(null);
    setLoaded({ day: before.day, swaps: after });
    let reload = false;
    try {
      setLoaded({ day: before.day, swaps: await giveUp(send()) });
    } catch (err) {
      const conflict = conflicts(err, ...stale);
      const refused = wasRefused(err);
      reload = conflict || !refused;
      setLoaded(before);
      setProblem(conflict ? ELSEWHERE : refused ? failed : UNANSWERED);
    } finally {
      version.current += 1;
      busy.current = false;
      setSaving(false);
    }
    if (reload) await load();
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
    void save(loaded, [...swaps, unsaved], send, UNSAVED, [409]);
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
    void save(loaded, rest, send, NOT_UNDONE, [409]);
  };

  return { loaded, settled, saving, problem, load, add, undo };
}
