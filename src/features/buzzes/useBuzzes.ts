import { useCallback, useRef, useState } from "react";

import { changeKind, correctBuzz, getBuzzes, undoCorrection, type Buzz, type Buzzes, type KindChange } from "@/api/buzzes";
import { giveUp, wasRefused } from "@/features/home/giveUp";
import { parseOpenLink } from "@/nav/deepLinks";
import { followOpenLink } from "@/nav/openLink";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

const REFRESH_MS = 60_000;

export function useBuzzes() {
  const [buzzes, setBuzzes] = useState<Buzzes | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [problem, setProblem] = useState<{ key: string; text: string } | null>(null);
  const asked = useRef(0);
  const saving = useRef(false);

  const take = (now: Buzzes) => {
    setBuzzes(now);
    setFailed(false);
    setLoadedAt(new Date().toISOString());
  };

  const load = useCallback(async () => {
    if (saving.current) return;
    const mine = ++asked.current;
    try {
      const now = await giveUp(getBuzzes());
      if (mine === asked.current) take(now);
    } catch {
      if (mine === asked.current) setFailed(true);
    }
  }, []);
  const poll = useCallback(() => void load(), [load]);
  useVisiblePoll(poll, REFRESH_MS);

  const settle = async (key: string) => {
    try {
      take(await giveUp(getBuzzes()));
      setProblem({ key, text: "Sazed was slow to answer. This is how it stands now." });
    } catch {
      setFailed(true);
      setProblem({ key, text: "Sazed didn't answer, so this may not have saved." });
    }
  };

  const save = async (key: string, call: () => Promise<Buzzes>) => {
    if (saving.current) return;
    saving.current = true;
    asked.current += 1;
    setBusy(true);
    setProblem(null);
    try {
      take(await giveUp(call()));
    } catch (error) {
      if (wasRefused(error)) setProblem({ key, text: "That didn't save. Try it again." });
      else await settle(key);
    }
    saving.current = false;
    setBusy(false);
  };

  return {
    buzzes,
    failed,
    loadedAt,
    busy,
    problem,
    refreshing,
    load,
    refresh: async () => {
      setRefreshing(true);
      await load();
      setRefreshing(false);
    },
    forgetProblem: () => setProblem(null),
    open: async (buzz: Buzz) => {
      const link = parseOpenLink(`?open=${buzz.open}`);
      if (!link || !(await followOpenLink(link))) setProblem({ key: buzz.id, text: "It's gone, or Sazed didn't answer." });
    },
    correct: (buzz: Buzz) => save(buzz.id, () => correctBuzz(buzz.id)),
    undo: (buzz: Buzz) => save(buzz.id, () => undoCorrection(buzz.id)),
    change: async (kind: string, change: KindChange) => save(kind, () => changeKind(kind, change)),
  };
}

export type BuzzesState = ReturnType<typeof useBuzzes>;
