import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { approveApproval, denyApproval, listPendingApprovals } from "@/api/approvals";
import { getBoard } from "@/api/board";
import { gatewayFetch } from "@/api/client";
import { getCommand, runAction } from "@/api/command";
import { fetchCalendarToday, fetchTasksDueToday } from "@/api/display";
import { fetchServices } from "@/api/homelab";
import { listNotes } from "@/api/notes";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { lastLooked, morningNow, type DataSet, type PlannedDayNote } from "./data";
import { firstPicks, linesOf, nextCandidate, swapPick, undoSwap, type Picks, type Sources, type Waiting } from "./model";

const POLL_MS = 60_000;
const SECOND_TAP_MS = 500;

const picksKey = (set: DataSet) => `mock-morning-${set}-${morningNow().toDateString()}`;

function readPicks(set: DataSet): Picks | null {
  try {
    return JSON.parse(localStorage.getItem(picksKey(set)) ?? "null") as Picks | null;
  } catch {
    return null;
  }
}

const settled = <T,>(result: PromiseSettledResult<T>): T | null => (result.status === "fulfilled" ? result.value : null);

export type Reply = { kind: "answer"; text: string } | { kind: "approve" } | { kind: "decline" };

function send(waiting: Waiting, reply: Reply): Promise<unknown> {
  if (waiting.kind === "held") return reply.kind === "decline" ? denyApproval(waiting.id) : approveApproval(waiting.id);
  if (reply.kind === "answer") return runAction(waiting.id, "answer", reply.text);
  return runAction(waiting.id, reply.kind);
}

export function useMorning(set: DataSet) {
  const [sources, setSources] = useState<Sources | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [trying, setTrying] = useState(false);
  const [picks, setPicks] = useState<Picks | null>(() => readPicks(set));
  const swappedAt = useRef(0);
  const [now] = useState(morningNow);
  const [since] = useState(lastLooked);

  const load = useCallback(async () => {
    setTrying(true);
    const [command, board, calendar, tasks, dayNotes, services, held, notes] = await Promise.allSettled([
      getCommand(),
      getBoard(),
      fetchCalendarToday(),
      fetchTasksDueToday(),
      gatewayFetch("/planned/day-notes") as Promise<{ notes: PlannedDayNote[] }>,
      fetchServices(),
      listPendingApprovals(),
      listNotes({ limit: 3 }),
    ]);
    setTrying(false);
    const essential = command.status === "fulfilled" && board.status === "fulfilled" && held.status === "fulfilled";
    setFailed(!essential);
    if (!essential) return;
    setLoadedAt(new Date().toISOString());
    setSources((prev) => ({
      command: command.value,
      cards: board.value.cards,
      held: held.value,
      events: settled(calendar)?.events ?? prev?.events ?? null,
      tasks: settled(tasks)?.tasks ?? prev?.tasks ?? null,
      dayNotes: settled(dayNotes)?.notes ?? prev?.dayNotes ?? [],
      services: settled(services)?.services ?? null,
      notes: settled(notes)?.notes ?? prev?.notes ?? [],
    }));
  }, []);
  useVisiblePoll(load, POLL_MS);

  const lines = useMemo(() => (sources ? linesOf(sources, now, since) : null), [sources, now, since]);
  const candidates = lines?.candidates;
  const shown = useMemo(() => picks ?? (candidates ? firstPicks(candidates) : null), [picks, candidates]);

  useEffect(() => {
    if (shown && lines) localStorage.setItem(picksKey(set), JSON.stringify(shown));
  }, [shown, lines, set]);

  const swap = (index: number, othersMoveUp = false) => {
    if (!shown || !candidates || performance.now() - swappedAt.current < SECOND_TAP_MS) return;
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
    stale: failed && loadedAt !== null ? loadedAt : null,
    trying,
    priorities: shown?.shown ?? [],
    lastSwap: shown?.last ?? null,
    next: shown && candidates ? nextCandidate(shown, candidates) : null,
    plansToApprove: sources?.command.plans_to_approve ?? [],
    working: sources?.command.working ?? [],
    sessions: sources?.command.sessions ?? [],
    notes: sources?.notes ?? [],
    load,
    swap,
    undo,
    answer,
  };
}

export type Morning = ReturnType<typeof useMorning>;
