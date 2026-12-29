import { apiFetch } from "./client";
import type { CardStage, ProjectCard } from "./projects";

export interface BoardCard extends ProjectCard {
  about?: string | null;
}

export interface Board {
  stages: CardStage[];
  counts: Record<CardStage, number>;
  cards: BoardCard[];
  next_ready?: number;
}

/** Every card with its computed stage; done cards only from the last 14 days. */
export async function getBoard(): Promise<Board> {
  return apiFetch("/board") as Promise<Board>;
}
