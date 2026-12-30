import type { LiveDone, LivePayload, LiveUnitKind } from "@/api/live";

export type OpenState = "needs_you" | "working" | "your_turn";

export interface Helper {
  name: string;
  since: string;
}

export interface OpenUnit {
  kind: LiveUnitKind;
  id: string;
  title: string;
  state: OpenState;
  since: string | null;
  doing: string | null;
  asks: string | null;
  last_step_at: string | null;
  helpers: Helper[];
  pulse: number[] | null;
  computer: string | null;
}

export interface Computer {
  name: string;
  heard_at: string;
}

export interface Closed extends Omit<LiveDone, "outcome"> {
  outcome: LiveDone["outcome"] | "closed";
}

export interface RunningPayload extends Omit<LivePayload, "running" | "paused_sessions" | "recent"> {
  open: OpenUnit[];
  computers: Computer[];
  recent: Closed[];
}

export interface Step {
  at: string;
  text: string;
  failed: boolean;
}
