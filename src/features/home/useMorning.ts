import { useCallback, useMemo, useRef, useState } from "react";

import { getActivitySummary } from "@/api/activity";
import { listPendingApprovals } from "@/api/approvals";
import { getBoard } from "@/api/board";
import { COMMAND_POLL_MS, getCommand, runAction } from "@/api/command";
import { fetchCalendarToday, fetchTasksDueToday } from "@/api/display";
import { fetchServices } from "@/api/homelab";
import { listJobs } from "@/api/jobs";
import { listNotes } from "@/api/notes";
import { listProjects } from "@/api/projects";
import { useLiveLoad } from "@/hooks/useLiveLoad";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import type { News } from "@/lib/liveStream";

import { giveUp } from "./giveUp";
import { heldRows } from "./held";
import { linesOf, type Sources, type Waiting } from "./morning";
import { shownAt } from "./phoneBrief";
import { projectsByRank } from "./summary";
import { arrange, localDay, nextIn, PRIORITIES } from "./swaps";
import { useDigest } from "./useDigest";
import { useLastLooked } from "./useLastLooked";
import { useReturns } from "@/features/returns/useReturns";
import { useSwaps } from "./useSwaps";

const REFRESH_MS = 60_000;
const SECOND_TAP_MS = 500;
const NOTES_SHOWN = 3;
const CONNECTED_MS = 20_000;

const hears = (news: News) => news.kind === "activity" || news.kind === "sessions";

type Key = Exclude<keyof Sources, "tasksPartial">;

const FETCH: Record<Key, () => Promise<Partial<Sources>>> = {
  command: () => getCommand().then((command) => ({ command })),
  held: () => listPendingApprovals().then((all) => ({ held: heldRows(all) })),
  cards: () => getBoard().then((r) => ({ cards: r.cards })),
  events: () => fetchCalendarToday().then((r) => ({ events: r.events })),
  tasks: () => fetchTasksDueToday().then((r) => ({ tasks: r.tasks, tasksPartial: r.partial })),
  services: () => fetchServices().then((r) => ({ services: r.services })),
  notes: () => listNotes({ limit: NOTES_SHOWN }).then((r) => ({ notes: r.notes })),
  jobs: () => listJobs().then((jobs) => ({ jobs })),
  projects: () => listProjects().then((all) => ({ projects: projectsByRank(all) })),
  confirmations: () => getActivitySummary().then((s) => ({ confirmations: s.now.confirmations_pending ?? 0 })),
};

const CORE: readonly Key[] = ["command", "cards", "events", "tasks"];
const NOTHING = Object.fromEntries(Object.keys(FETCH).map((key) => [key, null])) as unknown as Sources;
const DAY_MS = 86_400_000;

interface Place {
  quick: readonly Key[];
  slow: readonly Key[];
  quickMs: number;
  someoneLooks: boolean;
}

const HOME: Place = {
  quick: ["command", "held"],
  slow: ["cards", "events", "tasks", "services", "notes", "jobs", "projects", "confirmations"],
  quickMs: COMMAND_POLL_MS,
  someoneLooks: true,
};

export const WALL: Place = {
  quick: ["command", "held"],
  slow: ["cards", "events", "tasks", "services", "confirmations"],
  quickMs: REFRESH_MS,
  someoneLooks: false,
};

interface Loaded {
  data: Sources;
  answered: Partial<Record<Key, number>>;
  askedAt: Partial<Record<Key, number>>;
  failed: Partial<Record<Key, boolean>>;
  now: Date;
}

type Result = [Key, Partial<Sources> | null];

function applied(prev: Loaded, results: Result[], seq: number, askedAt: number, now: Date): Loaded {
  const next = {
    data: { ...prev.data },
    answered: { ...prev.answered },
    askedAt: { ...prev.askedAt },
    failed: { ...prev.failed },
    now,
  };
  for (const [key, value] of results) {
    if ((next.answered[key] ?? 0) > seq) continue;
    next.answered[key] = seq;
    next.failed[key] = value === null;
    if (value === null) continue;
    Object.assign(next.data, value);
    next.askedAt[key] = askedAt;
  }
  return next;
}

export function useMorning({ quick, slow, quickMs, someoneLooks }: Place = HOME) {
  const every = useMemo(() => [...quick, ...slow], [quick, slow]);
  const [loaded, setLoaded] = useState<Loaded>(() => ({ data: NOTHING, answered: {}, askedAt: {}, failed: {}, now: new Date() }));
  const [trying, setTrying] = useState(false);
  const sent = useRef(0);
  const swappedAt = useRef(-SECOND_TAP_MS);
  const swaps = useSwaps(REFRESH_MS);
  const record = useDigest(someoneLooks);
  const back = useReturns();
  const { data, now } = loaded;
  const settled = swaps.settled && (back.returns !== null || back.failed) && every.every((key) => loaded.answered[key] !== undefined);
  const status: "loading" | "error" | "ready" = !settled ? "loading" : CORE.every((key) => data[key] === null) ? "error" : "ready";
  const { since, marked } = useSince(status === "ready" ? loaded.askedAt : {}, someoneLooks, now);

  const load = useCallback(
    async (keys: readonly Key[]) => {
      const seq = ++sent.current;
      const askedAt = Date.now();
      const results = await Promise.all(
        keys.map(async (key): Promise<Result> => [key, await giveUp(FETCH[key]()).catch(() => null)])
      );
      setLoaded((prev) => applied(prev, results, seq, askedAt, new Date()));
    },
    []
  );
  const loadQuick = useCallback(() => void load(quick), [load, quick]);
  const loadSlow = useCallback(() => void load(slow), [load, slow]);
  useLiveLoad(loadQuick, { hears, quickMs, slowMs: Math.max(CONNECTED_MS, quickMs) });
  useVisiblePoll(loadSlow, REFRESH_MS);

  const lines = useMemo(() => (status === "ready" ? linesOf(data, now, since) : null), [status, data, now, since]);

  const stale = every.filter((key) => loaded.failed[key] && data[key] !== null);
  const staleTimes = stale.map((key) => loaded.askedAt[key]!);
  if (back.failed && back.loadedAt) staleTimes.push(Date.parse(back.loadedAt));
  const staleSince = staleTimes.length ? new Date(Math.min(...staleTimes)).toISOString() : null;

  const today = swaps.loaded?.day === localDay(now) ? swaps.loaded.swaps : null;
  const candidates = lines?.candidates ?? [];
  const arranged = arrange(candidates, today ?? []);
  const next = today && lines?.complete ? nextIn(candidates, today) : null;
  const last = today?.[today.length - 1];
  const lastSwap = last ? { title: candidates.find((c) => c.key === last.out_key)?.title ?? null } : null;

  const swap = (key: string) => {
    if (!next || performance.now() - swappedAt.current < SECOND_TAP_MS) return;
    swappedAt.current = performance.now();
    swaps.add(key, next.key);
  };

  const retry = async () => {
    setTrying(true);
    await Promise.all([load(every), swaps.load(), back.load()]);
    setTrying(false);
  };

  const answer = async (waiting: Waiting, text: string, onSent: () => void) => {
    await giveUp(runAction(waiting.id, "answer", text));
    onSent();
    await load(quick);
  };

  return {
    back,
    record,
    lines,
    now,
    since,
    marked,
    status,
    staleSince,
    trying,
    priorities: arranged.slice(0, PRIORITIES),
    next,
    lastSwap,
    swapping: swaps.saving,
    swapProblem: swaps.problem,
    swap,
    undo: swaps.undo,
    plansToApprove: data.command?.plans_to_approve ?? [],
    working: data.command?.working ?? [],
    sessions: data.command?.sessions ?? [],
    sessionHealth: data.command?.session_health ?? null,
    runningKnown: data.command !== null,
    notes: data.notes,
    projects: data.projects,
    cards: data.cards,
    failReasons: new Map((data.jobs ?? []).map((job) => [job.id, job.error])),
    load: retry,
    refresh: loadQuick,
    answer,
  };
}

function useSince(askedAt: Loaded["askedAt"], someoneLooks: boolean, now: Date) {
  const looked = useLastLooked(someoneLooks ? shownAt(askedAt.command ?? null, askedAt.cards ?? null) : null);
  const sinceEpochMs = someoneLooks ? looked.sinceEpochMs : now.getTime() - DAY_MS;
  const since = useMemo(() => new Date(sinceEpochMs), [sinceEpochMs]);
  return { since, marked: someoneLooks && looked.marked };
}

export type Morning = ReturnType<typeof useMorning>;
