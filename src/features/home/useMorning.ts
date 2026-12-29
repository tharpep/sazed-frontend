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
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { giveUp } from "./giveUp";
import { heldRows } from "./held";
import { linesOf, type Sources, type Waiting } from "./morning";
import { shownAt } from "./phoneBrief";
import { projectsByRank } from "./summary";
import { arrange, localDay, PRIORITIES } from "./swaps";
import { useLastLooked } from "./useLastLooked";
import { useSwaps } from "./useSwaps";

const REFRESH_MS = 60_000;
const SECOND_TAP_MS = 500;
const NOTES_SHOWN = 3;

type Key = keyof Sources;

const FETCH: { [K in Key]: () => Promise<NonNullable<Sources[K]>> } = {
  command: getCommand,
  held: () => listPendingApprovals().then(heldRows),
  cards: () => getBoard().then((r) => r.cards),
  events: () => fetchCalendarToday().then((r) => r.events),
  tasks: () => fetchTasksDueToday().then((r) => r.tasks),
  services: () => fetchServices().then((r) => r.services),
  notes: () => listNotes({ limit: NOTES_SHOWN }).then((r) => r.notes),
  jobs: listJobs,
  projects: () => listProjects().then((all) => projectsByRank(all)),
  confirmations: () => getActivitySummary().then((s) => s.now.confirmations_pending ?? 0),
};

const QUICK: readonly Key[] = ["command", "held"];
const SLOW: readonly Key[] = ["cards", "events", "tasks", "services", "notes", "jobs", "projects", "confirmations"];
const EVERY: readonly Key[] = [...QUICK, ...SLOW];
const CORE: readonly Key[] = ["command", "cards", "events", "tasks"];

const NOTHING = Object.fromEntries(EVERY.map((key) => [key, null])) as unknown as Sources;

interface Loaded {
  data: Sources;
  answered: Partial<Record<Key, number>>;
  askedAt: Partial<Record<Key, number>>;
  failed: Partial<Record<Key, boolean>>;
  now: Date;
}

function applied(prev: Loaded, results: [Key, unknown][], seq: number, askedAt: number, now: Date): Loaded {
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
    Object.assign(next.data, { [key]: value });
    next.askedAt[key] = askedAt;
  }
  return next;
}

const wallClock = () => new Date();

export function useMorning(clock: () => Date = wallClock) {
  const [loaded, setLoaded] = useState<Loaded>(() => ({ data: NOTHING, answered: {}, askedAt: {}, failed: {}, now: clock() }));
  const [trying, setTrying] = useState(false);
  const sent = useRef(0);
  const swappedAt = useRef(-SECOND_TAP_MS);
  const swaps = useSwaps(REFRESH_MS);
  const { data, now } = loaded;
  const settled = swaps.settled && EVERY.every((key) => loaded.answered[key] !== undefined);
  const status: "loading" | "error" | "ready" = !settled ? "loading" : CORE.every((key) => data[key] === null) ? "error" : "ready";
  const { since, marked } = useSince(status === "ready" ? loaded.askedAt : {});

  const load = useCallback(
    async (keys: readonly Key[]) => {
      const seq = ++sent.current;
      const askedAt = Date.now();
      const results = await Promise.all(
        keys.map(async (key): Promise<[Key, unknown]> => [key, await giveUp<unknown>(FETCH[key]()).catch(() => null)])
      );
      const now = clock();
      setLoaded((prev) => applied(prev, results, seq, askedAt, now));
    },
    [clock]
  );
  const loadQuick = useCallback(() => void load(QUICK), [load]);
  const loadSlow = useCallback(() => void load(SLOW), [load]);
  useVisiblePoll(loadQuick, COMMAND_POLL_MS);
  useVisiblePoll(loadSlow, REFRESH_MS);

  const lines = useMemo(() => (status === "ready" ? linesOf(data, now, since) : null), [status, data, now, since]);

  const stale = EVERY.filter((key) => loaded.failed[key] && data[key] !== null);
  const staleSince = stale.length ? new Date(Math.min(...stale.map((key) => loaded.askedAt[key]!))).toISOString() : null;

  const today = swaps.loaded?.day === localDay(now) ? swaps.loaded.swaps : null;
  const candidates = lines?.candidates ?? [];
  const arranged = arrange(candidates, today ?? []);
  const used = new Set((today ?? []).flatMap((s) => [s.out_key, s.in_key]));
  const next = today && lines?.complete ? (arranged.slice(PRIORITIES).find((c) => !used.has(c.key)) ?? null) : null;
  const last = today?.[today.length - 1];
  const lastSwap = last ? { title: candidates.find((c) => c.key === last.out_key)?.title ?? null } : null;

  const swap = (key: string) => {
    if (!next || performance.now() - swappedAt.current < SECOND_TAP_MS) return;
    swappedAt.current = performance.now();
    swaps.add(key, next.key);
  };

  const retry = async () => {
    setTrying(true);
    await Promise.all([load(EVERY), swaps.load()]);
    setTrying(false);
  };

  const answer = async (waiting: Waiting, text: string) => {
    await runAction(waiting.id, "answer", text);
    await load(QUICK);
  };

  return {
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

function useSince(askedAt: Loaded["askedAt"]) {
  const { sinceEpochMs, marked } = useLastLooked(shownAt(askedAt.command ?? null, askedAt.cards ?? null));
  const since = useMemo(() => new Date(sinceEpochMs), [sinceEpochMs]);
  return { since, marked };
}

export type Morning = ReturnType<typeof useMorning>;
