import { useCallback, useRef, useState } from "react";

import { getActivitySummary } from "@/api/activity";
import { getBoard } from "@/api/board";
import { COMMAND_POLL_MS, getCommand, type CommandSummary } from "@/api/command";
import { fetchCalendarToday, fetchTasksDueToday } from "@/api/display";
import { listNotes, type Note } from "@/api/notes";
import type { ProjectCard } from "@/api/projects";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { shownAt } from "./phoneBrief";
import { NO_TODAY, nextToday, type Today } from "./summary";
import { useLastLooked } from "./useLastLooked";

const TODAY_POLL_MS = 5 * 60_000;
const SHIPPED_EVERY_MS = 5 * 60_000;
const SHIPPED_CHECK_MS = 60_000;
const SIDE_POLL_MS = 60_000;
const NOTES_SHOWN = 3;

export function useToday(): Today {
  const [today, setToday] = useState<Today>(NO_TODAY);
  const loadToday = useCallback(async () => {
    const [calendar, tasks] = await Promise.allSettled([fetchCalendarToday(), fetchTasksDueToday()]);
    setToday((prev) =>
      nextToday(
        prev,
        calendar.status === "fulfilled" ? calendar.value.events : null,
        tasks.status === "fulfilled" ? tasks.value.count : null
      )
    );
  }, []);
  useVisiblePoll(loadToday, TODAY_POLL_MS);
  return today;
}

export function useBoardCards(): [ProjectCard[] | null, () => void, number | null] {
  const [board, setBoard] = useState<{ cards: ProjectCard[]; askedAt: number } | null>(null);
  const fetchedAt = useRef(0);
  const fetchCards = useCallback(() => {
    const askedAt = Date.now();
    fetchedAt.current = askedAt;
    getBoard().then(
      ({ cards }) => setBoard((prev) => (prev && prev.askedAt > askedAt ? prev : { cards, askedAt })),
      () => undefined
    );
  }, []);
  const checkCards = useCallback(() => {
    if (Date.now() - fetchedAt.current >= SHIPPED_EVERY_MS) fetchCards();
  }, [fetchCards]);
  useVisiblePoll(checkCards, SHIPPED_CHECK_MS);
  return [board?.cards ?? null, fetchCards, board?.askedAt ?? null];
}

export function useHeldCount(summaryHeld: number): [number, (listed: number | null) => void] {
  const [listed, setListed] = useState<number | null>(null);
  return [listed ?? summaryHeld, setListed];
}

export interface HomeFeed {
  command: CommandSummary | null;
  commandError: boolean;
  confirmations: number;
  heldPending: number;
  notes: Note[] | null;
  boardCards: ProjectCard[] | null;
  sinceEpochMs: number;
  marked: boolean;
  loadCommand: () => Promise<void>;
  refreshAll: () => void;
}

export function useHomeFeed(): HomeFeed {
  const [loaded, setLoaded] = useState<{ command: CommandSummary; askedAt: number } | null>(null);
  const [commandError, setCommandError] = useState(false);
  const [confirmations, setConfirmations] = useState(0);
  const [heldPending, setHeldPending] = useState(0);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [boardCards, fetchBoardCards, cardsAskedAt] = useBoardCards();
  const { sinceEpochMs, marked } = useLastLooked(shownAt(loaded?.askedAt ?? null, cardsAskedAt));

  const loadCommand = useCallback(() => {
    const askedAt = Date.now();
    return getCommand()
      .then((c) => {
        setLoaded((prev) => (prev && prev.askedAt > askedAt ? prev : { command: c, askedAt }));
        setCommandError(false);
      })
      .catch(() => setCommandError(true));
  }, []);
  const loadPending = useCallback(() => {
    getActivitySummary().then(
      (s) => {
        setConfirmations(s.now.confirmations_pending ?? 0);
        setHeldPending(s.now.held_pending ?? 0);
      },
      () => undefined
    );
  }, []);
  const loadNotes = useCallback(() => {
    listNotes({ limit: NOTES_SHOWN }).then(
      (r) => setNotes(r.notes),
      () => undefined
    );
  }, []);
  const refreshAll = useCallback(() => {
    loadCommand();
    fetchBoardCards();
  }, [loadCommand, fetchBoardCards]);

  useVisiblePoll(loadCommand, COMMAND_POLL_MS);
  useVisiblePoll(loadPending, SIDE_POLL_MS);
  useVisiblePoll(loadNotes, SIDE_POLL_MS);

  return { command: loaded?.command ?? null, commandError, confirmations, heldPending, notes, boardCards, sinceEpochMs, marked, loadCommand, refreshAll };
}
