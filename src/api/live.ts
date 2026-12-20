import { apiFetch } from "./client";

export type LiveNeedKind = "question" | "held" | "job" | "card" | "dispatch" | "plan" | "confirmations";
export type LiveUnitKind = "session" | "job" | "dispatch" | "automation";
export type LiveOutcome = "done" | "failed" | "timed_out";
export type LiveProjectState = "needs_you" | "running" | "ready" | "quiet";

export interface LiveNeed {
  kind: LiveNeedKind;
  title: string;
  source: string;
  since: string | null;
  ref: Record<string, string | null | undefined>;
  blocking: boolean;
}

export interface LiveUnit {
  kind: LiveUnitKind;
  id: string;
  title: string;
  project: string | null;
  doing: string | null;
  elapsed_s: number;
  quiet: boolean;
  quiet_s: number;
  status: string;
  pulse: number[];
  has_activity_data: boolean;
}

export interface LiveDone {
  kind: LiveUnitKind;
  id: string;
  title: string;
  outcome: LiveOutcome;
  finished_at: string;
  project: string | null;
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
  running: LiveUnit[];
  paused_sessions: number;
  recent: LiveDone[];
  projects: LiveProject[];
  maps: LiveMap[];
  degraded: string[];
}

export async function getLive(): Promise<LivePayload> {
  try {
    return (await apiFetch("/board/live")) as LivePayload;
  } catch (err) {
    if (!import.meta.env.DEV) throw err;
    return (await import("@/mock/live")).mockLive();
  }
}
