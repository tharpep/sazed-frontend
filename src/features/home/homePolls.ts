import { useCallback, useRef, useState } from "react";

import { getBoard } from "@/api/board";
import { fetchCalendarToday, fetchTasksDueToday } from "@/api/display";
import type { ProjectCard } from "@/api/projects";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { NO_TODAY, nextToday, type Today } from "./summary";

const TODAY_POLL_MS = 5 * 60_000;
const SHIPPED_EVERY_MS = 5 * 60_000;
const SHIPPED_CHECK_MS = 60_000;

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
