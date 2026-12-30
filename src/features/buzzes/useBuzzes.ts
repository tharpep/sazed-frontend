import { useCallback, useEffect, useRef, useState } from "react";

import { changeKind, correctBuzz, getBuzzes, openedBuzz, undoCorrection, type Buzz, type Buzzes, type KindChange } from "@/api/buzzes";
import { ApiError } from "@/api/client";
import { giveUp, wasRefused } from "@/features/home/giveUp";
import { parseOpenLink } from "@/nav/deepLinks";
import { followOpenLink } from "@/nav/openLink";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

const REFRESH_MS = 60_000;
const HOLD_MS = 600;
const CHANGED = "This had already changed.";
const REFUSED = "That didn't save. Try it again.";

interface Problem {
  text: string;
  asked: number;
  card: boolean;
}

interface Told {
  tell?: (now: Buzzes) => string;
  card?: boolean;
}

const hadChanged = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 409);
const keep = (all: Record<string, Problem>, wanted: (key: string, problem: Problem) => boolean) =>
  Object.fromEntries(Object.entries(all).filter(([key, problem]) => wanted(key, problem)));

export function useBuzzes() {
  const [buzzes, setBuzzes] = useState<Buzzes | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [problems, setProblems] = useState<Record<string, Problem>>({});
  const [said, setSaid] = useState("");
  const [opening, setOpening] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const asked = useRef(0);
  const saving = useRef(false);
  const answered = useRef<Record<string, number>>({});
  const wanted = useRef<{ id: string } | null>(null);
  const here = useRef(true);

  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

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
      if (mine !== asked.current) return;
      take(now);
      setProblems((all) => keep(all, (_, problem) => problem.asked >= mine || problem.text === REFUSED));
      setSaid("");
    } catch {
      if (mine === asked.current) setFailed(true);
    }
  }, []);
  const poll = useCallback(() => {
    setTick((tick) => tick + 1);
    void load();
  }, [load]);
  useVisiblePoll(poll, REFRESH_MS);

  const forget = (gone: string) => setProblems((all) => keep(all, (key) => key !== gone));
  const fail = (key: string, text: string, card = false) => {
    setProblems((all) => ({ ...all, [key]: { text, asked: asked.current, card } }));
    setSaid(text);
  };

  const settle = async (key: string, loaded: string, unloaded: string, card?: boolean) => {
    try {
      take(await giveUp(getBuzzes()));
      fail(key, loaded, card);
    } catch {
      setFailed(true);
      fail(key, unloaded, card);
    }
  };

  const save = async (key: string, call: () => Promise<Buzzes>, { tell, card }: Told = {}) => {
    if (saving.current) return;
    saving.current = true;
    asked.current += 1;
    setBusy(true);
    forget(key);
    setSaid("");
    let rejected = false;
    const request = call();
    request.catch(() => (rejected = true));
    try {
      const now = await giveUp(request);
      take(now);
      setSaid(tell?.(now) ?? "");
    } catch (error) {
      if (hadChanged(error)) await settle(key, CHANGED, CHANGED, card);
      else if (wasRefused(error)) fail(key, REFUSED, card);
      else {
        const how = rejected ? "Sazed didn't answer." : "Sazed was slow to answer.";
        await settle(key, `${how} This is how it stands now.`, "Sazed didn't answer, so this may not have saved.", card);
      }
    }
    answered.current[key] = Date.now();
    saving.current = false;
    setBusy(false);
  };

  const justAnswered = (key: string) => Date.now() - (answered.current[key] ?? -HOLD_MS) < HOLD_MS;
  const fix = (buzz: Buzz, call: () => Promise<Buzzes>) => {
    if (justAnswered(buzz.id)) return;
    const tell = (now: Buzzes) => [...now.waiting, ...now.held, ...now.buzzed].find((b) => b.id === buzz.id)?.corrected ?? "";
    return save(buzz.id, call, { tell });
  };

  const open = async (buzz: Buzz): Promise<"opened" | "failed" | "dropped"> => {
    if (wanted.current?.id === buzz.id) return "dropped";
    const mine = { id: buzz.id };
    wanted.current = mine;
    setOpening(buzz.id);
    forget(buzz.id);
    setSaid("");
    const onPage = () => here.current && wanted.current === mine;
    let late = false;
    let moved = false;
    const link = parseOpenLink(`?open=${buzz.open}`);
    const found =
      link !== null &&
      (await giveUp(followOpenLink(link, () => (moved = onPage() && !late))).catch(() => {
        late = true;
        return false;
      }));
    const outcome = moved || (found && onPage()) ? "opened" : onPage() ? "failed" : "dropped";
    if (outcome === "failed") fail(buzz.id, "It's gone, or Sazed didn't answer.");
    if (wanted.current === mine) {
      wanted.current = null;
      setOpening(null);
    }
    return outcome;
  };

  return {
    buzzes,
    failed,
    loadedAt,
    busy,
    problems,
    said,
    opening,
    refreshing,
    load,
    refresh: async () => {
      setRefreshing(true);
      await load();
      setRefreshing(false);
    },
    forget,
    open,
    opened: (buzz: Buzz) => void openedBuzz(buzz.id).catch(() => {}),
    correct: (buzz: Buzz) => fix(buzz, () => correctBuzz(buzz.id, buzz.state)),
    undo: (buzz: Buzz) => fix(buzz, () => undoCorrection(buzz.id)),
    change: (kind: string, change: KindChange) => save(kind, () => changeKind(kind, change)),
    changeFromCard: (kind: string, change: KindChange, tell: (now: Buzzes) => string) => {
      if (justAnswered(kind)) return;
      return save(kind, () => changeKind(kind, change), { tell, card: true });
    },
  };
}

export type BuzzesState = ReturnType<typeof useBuzzes>;
