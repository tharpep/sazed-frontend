import { useCallback, useRef, useState } from "react";

import {
  bringBack,
  dropBack,
  getReturns,
  markDone,
  saveRoutine,
  skipBack,
  undoBack,
  type Back,
  type Day,
  type Returns,
  type RoutineDraft,
} from "@/api/returns";
import { giveUp } from "@/features/home/giveUp";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { lower, shortDay } from "./returns";

const REFRESH_MS = 60_000;
const SECOND_TAP_MS = 500;

export const NEW_ROUTINE = "new";

export interface Said {
  key: string;
  text: string;
}

type Problem = Pick<Said, "key" | "text">;

export function useReturns() {
  const [returns, setReturns] = useState<Returns | null>(null);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acted, setActed] = useState<Said[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  const actedAt = useRef({ key: "", at: -SECOND_TAP_MS });
  const asked = useRef(0);

  const load = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const got = await giveUp(getReturns());
      if (mine !== asked.current) return;
      setReturns(got);
      setLoadedAt(new Date().toISOString());
      setFailed(false);
    } catch {
      if (mine === asked.current) setFailed(true);
    }
  }, []);
  const poll = useCallback(() => void load(), [load]);
  useVisiblePoll(poll, REFRESH_MS);

  const act = async (key: string, call: () => Promise<Returns>, text: string | null): Promise<boolean> => {
    const again = actedAt.current.key === key && performance.now() - actedAt.current.at < SECOND_TAP_MS;
    if (busy || again) return false;
    asked.current += 1;
    setBusy(true);
    setProblem(null);
    try {
      setReturns(await giveUp(call()));
      setActed((all) => [...all.filter((s) => s.key !== key), ...(text === null ? [] : [{ key, text }])]);
      return true;
    } catch {
      setProblem({ key, text: "That didn't save. Try it again." });
      return false;
    } finally {
      actedAt.current = { key, at: performance.now() };
      setBusy(false);
    }
  };

  return {
    returns,
    failed,
    loadedAt,
    busy,
    acted,
    problem,
    load,
    forgetProblem: () => setProblem(null),
    done: ({ key, title }: Back) => act(key, () => markDone(key), `Done: ${title}`),
    later: ({ key, title }: Back, on: Day, today: Day) => act(key, () => bringBack(key, on), `Back ${lower(shortDay(on, today))}: ${title}`),
    drop: ({ key, kind, title }: Back) => act(key, () => dropBack(key), `${kind === "note" ? "Dropped" : "Stopped"}: ${title}`),
    skip: ({ key, title }: Back) => act(key, () => skipBack(key), `Skipped once: ${title}`),
    save: (key: string | null, draft: RoutineDraft) => act(key ?? NEW_ROUTINE, () => saveRoutine(key, draft), null),
    undo: (key: string) => act(key, () => undoBack(key), null),
  };
}

export type ReturnsState = ReturnType<typeof useReturns>;
