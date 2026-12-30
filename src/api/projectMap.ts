import type { CardStage, Wait, WorkstreamStatus } from "./projects";
import { apiFetch } from "./client";

export interface MapPart {
  id: string;
  name: string;
  what: string;
  at?: "left" | "right" | "below" | null;
  in?: string | null;
  now?: string[] | null;
  picture?: { src: string; caption?: string | null } | null;
  quote?: { text: string; from?: string | null } | null;
}

export interface MapList {
  road?: string | null;
  parts: MapPart[];
  links: string[];
}

export interface RoadStep {
  id: string;
  n: number;
  title: string;
  sub: string;
  note: string;
  status: WorkstreamStatus;
  needs: string | null;
  later: boolean;
  waits_for: string[];
  parts: string[];
  cards: string[];
  done: number;
  total: number;
}

export interface PastEntry {
  id: string;
  title: string;
  date: string | null;
  cards: string[];
}

export type MapCardStatus = "done" | "needs_me" | "in_flight" | "next" | "stalled";

export interface MapCard {
  id: string;
  title: string;
  stage: CardStage;
  status: MapCardStatus;
  done_at: string | null;
  part: string | null;
  step: string | null;
}

export interface ProjectMap {
  slug: string;
  title: string;
  summary: string;
  version: number;
  saved_at: string | null;
  map: MapList | null;
  road: { plan: string | null; steps: RoadStep[] };
  past: PastEntry[];
  cards: MapCard[];
  problems: string[];
  waits?: Wait[];
}

export function getProjectMap(slug: string): Promise<ProjectMap> {
  return apiFetch(`/board/projects/${encodeURIComponent(slug)}/map`) as Promise<ProjectMap>;
}
