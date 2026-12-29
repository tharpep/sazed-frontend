import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { approveApproval, denyApproval, listPendingApprovals } from "@/api/approvals";
import { getBoard } from "@/api/board";
import { apiFetch, gatewayFetch } from "@/api/client";
import { getCommand, runAction } from "@/api/command";
import { fetchCalendarToday, fetchTasksDueToday } from "@/api/display";
import { fetchServices } from "@/api/homelab";
import { listJobs } from "@/api/jobs";
import { listNotes } from "@/api/notes";
import type { Project } from "@/api/projects";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { at, lastLooked, type DataSet, type PlannedDayNote } from "./data";
import { firstPicks, linesOf, nextCandidate, swapPick, undoSwap, type Picks, type Sources, type Waiting } from "./model";

const POLL_MS = 60_000;
const SECOND_TAP_MS = 500;

const picksKey = (set: DataSet) => `mock-morning-2-${set}-${new Date().toDateString()}`;

function readPicks(set: DataSet): Picks | null {
  try {
    return JSON.parse(localStorage.getItem(picksKey(set)) ?? "null") as Picks | null;
  } catch {
    return null;
  }
}


export type Reply = { kind: "answer"; text: string } | { kind: "approve" } | { kind: "decline" };

function send(waiting: Waiting, reply: Reply): Promise<unknown> {
  if (waiting.kind === "held") return reply.kind === "decline" ? denyApproval(waiting.id) : approveApproval(waiting.id);
  if (reply.kind === "answer") return runAction(waiting.id, "answer", reply.text);
  return runAction(waiting.id, reply.kind);
}

async function loadSources(): Promise<Sources> {
  const orNull = <T,>(request: Promise<T>): Promise<T | null> => request.catch(() => null);
  const [command, cards, events, tasks, dayNotes, services, held, notes, jobs, projects] = await Promise.all([
    orNull(getCommand()),
    orNull(getBoard().then((r) => r.cards)),
    orNull(fetchCalendarToday().then((r) => r.events)),
    orNull(fetchTasksDueToday().then((r) => r.tasks)),
    orNull(gatewayFetch("/planned/day-notes").then((r) => (r as { notes: PlannedDayNote[] }).notes)),
    orNull(fetchServices().then((r) => r.services)),
    orNull(listPendingApprovals()),
    orNull(listNotes({ limit: 3 }).then((r) => r.notes)),
    orNull(listJobs()),
    orNull(apiFetch("/board/projects").then((r) => (r as { projects: Project[] }).projects)),
  ]);
  return { command, cards, events, tasks, dayNotes, services, held, notes, jobs, projects };
}

const keys = (sources: Sources) => Object.keys(sources) as (keyof Sources)[];

const keepOld = (fresh: Sources, old: Sources | null): Sources =>
  old ? (Object.fromEntries(keys(fresh).map((key) => [key, fresh[key] ?? old[key]])) as unknown as Sources) : fresh;

export function useMorning(set: DataSet, startClock: string) {
  const [sources, setSources] = useState<Sources | null>(null);
  const [failed, setFailed] = useState(false);
  const [stale, setStale] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [trying, setTrying] = useState(false);
  const [picks, setPicks] = useState<Picks | null>(() => readPicks(set));
  const swappedAt = useRef(0);
  const held = useRef<Sources | null>(null);
  const [openedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => new Date(at(0, startClock)));
  const [since] = useState(lastLooked);

  const load = useCallback(async () => {
    setTrying(true);
    const fresh = await loadSources();
    const time = new Date(Date.parse(at(0, startClock)) + Date.now() - openedAt);
    const old = held.current;
    const kept = keys(fresh).some((key) => fresh[key] === null && old !== null && old[key] !== null);
    setTrying(false);
    setNow(time);
    setStale(kept);
    if (!kept) setRefreshedAt(time.toISOString());
    const nothing = [fresh.command, fresh.cards, fresh.events, fresh.tasks].every((source) => source === null);
    setFailed(nothing && old === null);
    if (nothing && old === null) return;
    held.current = keepOld(fresh, old);
    setSources(held.current);
  }, [startClock, openedAt]);
  useVisiblePoll(load, POLL_MS);

  const lines = useMemo(() => (sources ? linesOf(sources, now, since) : null), [sources, now, since]);
  const candidates = lines?.candidates;
  const shown = useMemo(() => picks ?? (candidates ? firstPicks(candidates) : null), [picks, candidates]);

  const complete = lines?.complete ?? false;

  useEffect(() => {
    if (!shown || !complete) return;
    setPicks(shown);
    localStorage.setItem(picksKey(set), JSON.stringify(shown));
  }, [shown, complete, set]);

  const swap = (index: number, othersMoveUp = false) => {
    if (!shown || !candidates || !complete || performance.now() - swappedAt.current < SECOND_TAP_MS) return;
    swappedAt.current = performance.now();
    setPicks(swapPick(shown, candidates, index, othersMoveUp));
  };
  const undo = () => shown && setPicks(undoSwap(shown));

  const answer = async (waiting: Waiting, reply: Reply) => {
    await send(waiting, reply);
    await load();
  };

  return {
    lines,
    now,
    since,
    status: lines ? ("ready" as const) : failed ? ("error" as const) : ("loading" as const),
    staleSince: stale ? refreshedAt : null,
    trying,
    priorities: shown?.shown ?? [],
    lastSwap: shown?.last ?? null,
    next: shown && candidates && complete ? nextCandidate(shown, candidates) : null,
    plansToApprove: sources?.command?.plans_to_approve ?? [],
    working: sources?.command?.working ?? [],
    sessions: sources?.command?.sessions ?? [],
    notes: sources?.notes ?? null,
    projects: sources?.projects ?? null,
    cards: sources?.cards ?? null,
    sessionHealth: sources?.command?.session_health ?? null,
    runningKnown: sources?.command != null,
    failReasons: new Map((sources?.jobs ?? []).map((job) => [job.id, job.error])),
    load,
    swap,
    undo,
    answer,
  };
}

export type Morning = ReturnType<typeof useMorning>;
