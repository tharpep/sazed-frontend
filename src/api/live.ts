import { apiFetch } from "./client";
import type { CardResult, WaitKind } from "./projects";

export type LiveNeedKind = "question" | "held" | "job" | "card" | "dispatch" | "plan" | "confirmations";
export type LiveUnitKind = "session" | "job" | "dispatch" | "automation";
export type LiveOpenState = "needs_you" | "working" | "your_turn";
export type LiveOutcome = "done" | "failed" | "timed_out";
export type LiveProjectState = "needs_you" | "running" | "ready" | "quiet";

export interface LiveNeed {
  kind: LiveNeedKind;
  title: string;
  source: string;
  since: string | null;
  ref: Record<string, string | null | undefined>;
  blocking: boolean;
  act?: WaitKind | null;
  project?: string | null;
  part?: string | null;
  short?: string | null;
  source_short?: string | null;
  look?: string[];
  by_hand?: boolean;
}

export interface LiveHelper {
  name: string;
  since: string;
}

export interface LivePlanPart {
  title: string;
  status: "pending" | "in_progress" | "completed";
  began_at?: string | null;
}

export interface LiveOpenUnit {
  kind: LiveUnitKind;
  id: string;
  title: string;
  state: LiveOpenState;
  since: string | null;
  doing: string | null;
  asks: string | null;
  last_step_at: string | null;
  helpers: LiveHelper[];
  pulse: number[] | null;
  computer: string | null;
  project?: string | null;
  plan?: LivePlanPart[] | null;
  trail?: [string, number, number][] | null;
}

export interface LiveComputer {
  name: string;
  heard_at: string;
}

export interface LiveDone {
  kind: LiveUnitKind | "card";
  id: string;
  title: string;
  outcome: LiveOutcome;
  finished_at: string;
  project: string | null;
  card?: string | null;
  pr?: string | null;
  result?: CardResult | null;
}

export interface LiveStep {
  position: number;
  title: string;
  done: number;
  total: number;
}

export interface LiveProject {
  slug: string;
  title: string;
  state: LiveProjectState;
  step: LiveStep | null;
  parts?: LivePart[];
}

export interface LivePart {
  id: string;
  name: string;
}

export interface LiveMap {
  slug: string;
  title: string;
  updated_at: string | null;
}

export interface LivePayload {
  now: string;
  pulse_end: string;
  last_event_at: string | null;
  needs_you: LiveNeed[];
  open: LiveOpenUnit[];
  computers: LiveComputer[];
  recent: LiveDone[];
  projects: LiveProject[];
  maps: LiveMap[];
  degraded: string[];
}

const TIMEOUT_MS = 10_000;

export async function getLive(): Promise<LivePayload> {
  const raw = (await apiFetch("/board/live", { signal: AbortSignal.timeout(TIMEOUT_MS) })) as LivePayload;
  const degraded = raw.open ? raw.degraded : [...raw.degraded, "open_sessions"];
  return { ...raw, open: raw.open ?? [], computers: raw.computers ?? [], degraded };
}
